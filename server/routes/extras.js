// Delivery booking, product questions, shared wishlists, the stock ledger and CSV exports.
import { fail, newToken, notify, notifyAdmins, rateLimit, v } from "../lib.js";
import { availability, book, SLOTS } from "../delivery.js";
import { logStock, tellWaiting } from "../stock.js";
import { METHODS } from "../pricing.js";
import { orderId, orderNumber } from "./orders.js";

const isoDay = (value) => (/^\d{4}-\d\d-\d\d$/.test(value || "") ? value : new Date().toISOString().slice(0, 10));

// Spreadsheet programs run cells that start with these characters, so they are quoted as text.
const cell = (value) => {
  let s = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
const csv = (head, rows) => [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
const usd = (cents) => (cents / 100).toFixed(2);

export default [
  ["GET", "/delivery", async ({ db, query }) => ({
    days: await availability(db.query, Object.hasOwn(METHODS, query.method) ? query.method : "standard"),
  }), { public: true }],

  ["POST", "/orders/:number/delivery", async ({ db, me, params, body }) => {
    await rateLimit(db, `reschedule:${me.id}`, 30, 3600);
    const id = orderId(params.number);
    await db.tx(async (q) => {
      const [o] = await q("select * from eshop.orders where id=$1 and user_id=$2 for update", [id, me.id]);
      if (!o) fail(404, "Order was not found.");
      if (!["placed", "packed"].includes(o.status)) fail(409, "The parcel has already left, so the time cannot be changed.");
      if (!body.date || !body.slot) fail(400, "Choose a day and a time.");
      const when = await book(q, o.method, body.date, body.slot, id);
      await q("update eshop.orders set delivery_date=$2, delivery_slot=$3 where id=$1", [id, when.date, when.slot]);
      await q("insert into eshop.order_events (order_id, status, note) values ($1,$2,$3)", [id, o.status, `Delivery moved to ${new Date(`${when.date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}, ${when.slot}`]);
      await notifyAdmins(q, "Delivery time changed", `${orderNumber(id)}: ${when.date}, ${when.slot}`, `/admin/orders/${orderNumber(id)}`);
    });
  }],

  ["GET", "/products/:id/questions", async ({ db, params, me }) => {
    const rows = await db.query(
      `select q.id, q.body, q.answer, q.answered_at, q.created_at, q.user_id, u.name from eshop.questions q
       join eshop.users u on u.id=q.user_id where q.product_id=$1 and (q.answer <> '' or q.user_id=$2) order by q.id desc limit 100`,
      [v.id(params.id, "Product"), me?.id ?? 0]);
    return { questions: rows.map(({ user_id, name, ...q }) => ({ ...q, mine: user_id === me?.id, name: name.split(" ")[0] })) };
  }, { public: true }],

  ["POST", "/products/:id/questions", async ({ db, params, me, body }) => {
    await rateLimit(db, `question:${me.id}`, 10, 3600);
    const [p] = await db.query("select id, name from eshop.products where id=$1 and active", [v.id(params.id, "Product")]);
    if (!p) fail(404, "Product was not found.");
    const text = v.str(body.body, "Your question", { min: 10, max: 300 });
    await db.query("insert into eshop.questions (product_id, user_id, body) values ($1,$2,$3)", [p.id, me.id, text]);
    await notifyAdmins(db.query, "New product question", p.name, "/admin/questions");
  }],

  ["DELETE", "/questions/:id", async ({ db, params, me }) => {
    const [row] = await db.query("delete from eshop.questions where id=$1 and user_id=$2 returning id", [v.id(params.id, "Question"), me.id]);
    if (!row) fail(404, "Question was not found.");
  }],

  ["GET", "/admin/questions", async ({ db }) => ({
    questions: await db.query(
      `select q.id, q.body, q.answer, q.created_at, q.product_id, p.name as product, u.name from eshop.questions q
       join eshop.products p on p.id=q.product_id join eshop.users u on u.id=q.user_id order by (q.answer = '') desc, q.id desc limit 200`),
  })],

  ["POST", "/admin/questions/:id", async ({ db, params, body }) => {
    const id = v.id(params.id, "Question");
    if (body.remove) { await db.query("delete from eshop.questions where id=$1", [id]); return; }
    const answer = v.str(body.answer, "Answer", { min: 2, max: 600 });
    const [q] = await db.query("update eshop.questions set answer=$2, answered_at=now() where id=$1 returning user_id, product_id, body", [id, answer]);
    if (!q) fail(404, "Question was not found.");
    await notify(db.query, q.user_id, "Your question was answered", q.body, `/product/${q.product_id}`);
  }],

  ["GET", "/wishlist/share", async ({ db, me }) => {
    const [row] = await db.query("select token from eshop.wishlist_shares where user_id=$1", [me.id]);
    return { token: row?.token || null };
  }],

  ["POST", "/wishlist/share", async ({ db, me }) => {
    await db.query("insert into eshop.wishlist_shares (user_id, token) values ($1,$2) on conflict (user_id) do nothing", [me.id, newToken().slice(0, 24)]);
    const [row] = await db.query("select token from eshop.wishlist_shares where user_id=$1", [me.id]);
    return { token: row.token };
  }],

  ["DELETE", "/wishlist/share", async ({ db, me }) => {
    await db.query("delete from eshop.wishlist_shares where user_id=$1", [me.id]);
    return { token: null };
  }],

  // Anyone with the link sees the saved products and the owner's first name, nothing else.
  ["GET", "/shared/:token", async ({ db, params }) => {
    const [row] = await db.query(
      `select s.user_id, u.name from eshop.wishlist_shares s join eshop.users u on u.id=s.user_id
       where s.token=$1 and u.status='active'`, [params.token]);
    if (!row) fail(404, "This shared list is no longer available.");
    const items = await db.query("select product_id as id from eshop.wishlist_items where user_id=$1 order by added_at desc, product_id", [row.user_id]);
    return { name: row.name.split(" ")[0], ids: items.map((i) => i.id) };
  }, { public: true }],

  ["GET", "/admin/deliveries", async ({ db, query }) => {
    const date = isoDay(query.date);
    const rows = await db.query(
      `select o.id, o.status, o.total, o.name, o.phone, o.line, o.city, o.zip, o.note, o.delivery_slot as slot,
         (select sum(quantity)::int from eshop.order_items i where i.order_id=o.id) as items
       from eshop.orders o where o.delivery_date=$1 and o.status <> 'cancelled' order by o.delivery_slot, o.zip, o.id`, [date]);
    const upcoming = await db.query(
      `select delivery_date as date, count(*)::int as n from eshop.orders
       where delivery_date >= current_date and status in ('placed','packed','shipped') group by 1 order by 1 limit 14`);
    return { date, slots: SLOTS, upcoming, orders: rows.map((o) => ({ ...o, number: orderNumber(o.id) })) };
  }],

  ["GET", "/admin/stock", async ({ db }) => ({
    products: await db.query(
      `select p.id, p.name, p.image, p.stock, p.active,
         coalesce((select -sum(change)::int from eshop.stock_moves m where m.product_id=p.id and change < 0 and m.at > now() - interval '30 days'), 0) as out30
       from eshop.products p order by p.stock, p.name`),
    moves: await db.query(
      `select m.id, m.product_id, p.name as product, m.change, m.stock_after, m.reason, m.at, u.name as by
       from eshop.stock_moves m join eshop.products p on p.id=m.product_id left join eshop.users u on u.id=m.user_id
       order by m.id desc limit 100`),
  })],

  ["POST", "/admin/products/:id/stock", async ({ db, me, params, body }) => {
    const id = v.id(params.id, "Product");
    const change = v.int(body.change, "Change in units", -100000, 100000);
    if (!change) fail(400, "Enter how many units came in or went out.");
    const reason = v.str(body.reason, "Reason", { min: 3, max: 120 });
    await db.tx(async (q) => {
      const [p] = await q("update eshop.products set stock = stock + $2 where id=$1 and stock + $2 between 0 and 100000 returning id, name, stock, active", [id, change]);
      if (!p) fail(409, "That would take the stock below zero or past the limit.");
      await logStock(q, id, change, reason, me.id);
      await tellWaiting(q, p);
    });
  }],

  ["GET", "/admin/export/orders", async ({ db }) => {
    const rows = await db.query(
      `select o.*, (select string_agg(i.quantity || ' x ' || i.name || case when i.option <> '' then ' (' || i.option || ')' else '' end, '; ' order by i.id)
         from eshop.order_items i where i.order_id=o.id) as items from eshop.orders o order by o.id desc limit 5000`);
    return {
      filename: `orders-${new Date().toISOString().slice(0, 10)}.csv`,
      csv: csv(["Order", "Placed", "Status", "Customer", "Email", "City", "Country", "Delivery day", "Delivery time", "Items", "Coupon", "Subtotal", "Discount", "Delivery", "Tax", "Total"],
        rows.map((o) => [orderNumber(o.id), new Date(o.created_at).toISOString(), o.status, o.name, o.email, o.city, o.country, o.delivery_date || "", o.delivery_slot, o.items, o.coupon,
          usd(o.subtotal), usd(o.discount), usd(o.shipping), usd(o.tax), usd(o.total)])),
    };
  }],

  ["GET", "/admin/export/inventory", async ({ db }) => {
    const rows = await db.query("select id, name, category, price, stock, active from eshop.products order by id");
    return {
      filename: `inventory-${new Date().toISOString().slice(0, 10)}.csv`,
      csv: csv(["Product number", "Name", "Department", "Price", "Stock", "Stock value", "Shown in shop"],
        rows.map((p) => [p.id, p.name, p.category, usd(p.price), p.stock, usd(p.price * p.stock), p.active ? "yes" : "no"])),
    };
  }],
];
