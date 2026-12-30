// Store staff only: the router refuses anyone else for every path under /admin.
import { fail, newToken, notify, tokenHash, v } from "../lib.js";
import { orderId, orderNumber, orderView, restock } from "./orders.js";
import { PRODUCT_SELECT, publicProduct } from "./shop.js";
import { MODEL_NAMES } from "../options.js";
import { logStock, tellWaiting } from "../stock.js";

const NEXT = { placed: ["packed", "cancelled"], packed: ["shipped", "cancelled"], shipped: ["delivered", "cancelled"], delivered: [], cancelled: [] };
const CATEGORIES = ["electronics", "fashion", "home", "sports", "beauty"];
const MODELS = ["", ...MODEL_NAMES];
const TEXT = { packed: "is packed", shipped: "is on the way", delivered: "was delivered", cancelled: "was cancelled" };

function product(body) {
  const price = v.int(body.price, "Price in cents", 1);
  const original = body.original ? v.int(body.original, "Previous price in cents", 1) : null;
  if (original && original <= price) fail(400, "The previous price must be higher than the price.");
  const image = v.str(body.image, "Photo link", { max: 500 });
  if (!/^(https:\/\/[^\s"'<>]+|\/products\/[\w-]+\.jpg)$/.test(image)) fail(400, "The photo link must start with https://.");
  return [
    v.str(body.name, "Name", { min: 2, max: 80 }), price, original, v.oneOf(body.category, CATEGORIES, "Department"),
    v.oneOf(body.badge || "", ["", "New", "Sale", "Hot"], "Label"), image, v.str(body.description, "Description", { min: 10, max: 600 }),
    v.opt(body.tags, "Search words", 200), v.opt(body.features, "Features", 600), v.oneOf(body.model || "", MODELS, "3D view"),
    v.int(body.stock, "Stock", 0, 100000), body.active !== false,
  ];
}

export default [
  ["GET", "/admin/overview", async ({ db }) => {
    const [t] = await db.query(
      `select coalesce(sum(total) filter (where status <> 'cancelled'), 0)::int as ordered,
         coalesce(sum(total) filter (where status = 'delivered'), 0)::int as collected,
         count(*) filter (where status <> 'cancelled')::int as orders,
         count(*) filter (where status in ('placed','packed','shipped'))::int as open from eshop.orders`);
    const [c] = await db.query("select count(*)::int as n from eshop.users where role='customer' and status='active'");
    const [m] = await db.query("select count(*)::int as n from eshop.messages where status='open'");
    const [r] = await db.query("select count(*)::int as n from eshop.returns where status in ('requested','approved')");
    const days = await db.query(
      `select to_char(d, 'YYYY-MM-DD') as day, coalesce(sum(o.total), 0)::int as total, count(o.id)::int as orders
       from generate_series(current_date - 13, current_date, interval '1 day') d
       left join eshop.orders o on o.created_at::date = d::date and o.status <> 'cancelled' group by d order by d`);
    const low = await db.query("select id, name, stock from eshop.products where active and stock <= 10 order by stock, name limit 8");
    const top = await db.query(
      `select i.product_id as id, max(i.name) as name, sum(i.quantity)::int as units, sum(i.price * i.quantity)::int as value
       from eshop.order_items i join eshop.orders o on o.id=i.order_id where o.status <> 'cancelled'
       group by i.product_id order by units desc limit 5`);
    return { ...t, customers: c.n, messages: m.n, returns: r.n, days, low, top };
  }],

  ["GET", "/admin/orders", async ({ db }) => {
    const rows = await db.query(
      `select o.id, o.status, o.total, o.name, o.email, o.city, o.created_at, r.status as return_status
       from eshop.orders o left join eshop.returns r on r.order_id=o.id order by o.id desc limit 500`);
    return { orders: rows.map((o) => ({ ...o, number: orderNumber(o.id) })) };
  }],

  ["GET", "/admin/orders/:number", async ({ db, params }) => {
    const [o] = await db.query("select * from eshop.orders where id=$1", [orderId(params.number)]);
    if (!o) fail(404, "Order was not found.");
    return { order: { ...(await orderView(db.query, o)), next: NEXT[o.status] } };
  }],

  ["POST", "/admin/orders/:number/status", async ({ db, params, body }) => {
    const id = orderId(params.number), note = v.opt(body.note, "Note", 200);
    await db.tx(async (q) => {
      const [o] = await q("select * from eshop.orders where id=$1 for update", [id]);
      if (!o) fail(404, "Order was not found.");
      if (!NEXT[o.status].includes(body.status)) fail(409, `An order that is ${o.status} cannot become ${body.status}.`);
      await q("update eshop.orders set status=$2, delivered_at = case when $2='delivered' then now() else delivered_at end where id=$1", [id, body.status]);
      if (body.status === "cancelled") await restock(q, id);
      await q("insert into eshop.order_events (order_id, status, note) values ($1,$2,$3)", [id, body.status, note]);
      await notify(q, o.user_id, `Order ${orderNumber(id)} ${TEXT[body.status]}`, note, `/account/orders/${orderNumber(id)}`);
    });
  }],

  ["POST", "/admin/orders/:number/return", async ({ db, params, body }) => {
    const id = orderId(params.number), reply = v.opt(body.reply, "Reply", 300);
    const status = v.oneOf(body.status, ["approved", "declined", "received"], "Decision");
    await db.tx(async (q) => {
      const [r] = await q("select r.*, o.user_id from eshop.returns r join eshop.orders o on o.id=r.order_id where r.order_id=$1 for update of r", [id]);
      if (!r) fail(404, "There is no return for that order.");
      const allowed = r.status === "requested" ? ["approved", "declined"] : r.status === "approved" ? ["received"] : [];
      if (!allowed.includes(status)) fail(409, `That return is already ${r.status}.`);
      await q("update eshop.returns set status=$2, reply=$3 where order_id=$1", [id, status, reply]);
      if (status === "received") await restock(q, id, `Return received for ${orderNumber(id)}`);
      await notify(q, r.user_id, `Return ${status} for ${orderNumber(id)}`, reply, `/account/orders/${orderNumber(id)}`);
    });
  }],

  ["GET", "/admin/products", async ({ db }) => ({
    products: (await db.query(`${PRODUCT_SELECT} order by p.id`)).map(publicProduct),
  })],

  ["POST", "/admin/products", async ({ db, me, body }) => {
    const values = product(body);
    const [p] = await db.query(
      `insert into eshop.products (name, price, original, category, badge, image, description, tags, features, view3d, stock, active)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id, name, active`, values);
    await logStock(db.query, p.id, values[10], "New product", me.id);
    if (p.active) {
      await db.query(
        `insert into eshop.notifications (user_id, title, body, link)
         select id, 'New in the shop', $1, $2 from eshop.users where news and status='active'`, [p.name, `/product/${p.id}`]);
    }
    return { id: p.id };
  }],

  ["PUT", "/admin/products/:id", async ({ db, me, params, body }) => {
    const id = v.id(params.id, "Product"), values = product(body);
    await db.tx(async (q) => {
      const [was] = await q("select price, stock from eshop.products where id=$1 for update", [id]);
      if (!was) fail(404, "Product was not found.");
      const [p] = await q(
        `update eshop.products set name=$2, price=$3, original=$4, category=$5, badge=$6, image=$7, description=$8, tags=$9,
         features=$10, view3d=$11, stock=$12, active=$13 where id=$1 returning id, name, price, stock, active`, [id, ...values]);
      await logStock(q, id, p.stock - was.stock, "Changed in the product form", me.id);
      await tellWaiting(q, p);
      if (p.active && p.price < was.price) {
        await q(
          `insert into eshop.notifications (user_id, title, body, link)
           select user_id, 'Price drop on your wishlist', $2, $3 from eshop.wishlist_items where product_id=$1`,
          [id, `${p.name} is now $${(p.price / 100).toFixed(2)}, down from $${(was.price / 100).toFixed(2)}.`, `/product/${id}`]);
      }
    });
    return { id };
  }],

  ["GET", "/admin/customers", async ({ db }) => ({
    customers: await db.query(
      `select u.id, u.name, u.email, u.role, u.created_at,
         count(o.id) filter (where o.status <> 'cancelled')::int as orders,
         coalesce(sum(o.total) filter (where o.status <> 'cancelled'), 0)::int as total
       from eshop.users u left join eshop.orders o on o.user_id=u.id where u.status='active' group by u.id order by u.id desc limit 500`),
  })],

  ["POST", "/admin/customers/:id/reset", async ({ db, params }) => {
    const [u] = await db.query("select id from eshop.users where id=$1 and role='customer' and status='active'", [v.id(params.id, "Customer")]);
    if (!u) fail(404, "Customer was not found.");
    const token = newToken();
    await db.query("delete from eshop.reset_tokens where user_id=$1 or expires_at < now()", [u.id]);
    await db.query("insert into eshop.reset_tokens (token_hash, user_id, expires_at) values ($1,$2, now() + interval '1 day')", [tokenHash(token), u.id]);
    return { path: `/reset/${token}` };
  }],

  ["GET", "/admin/coupons", async ({ db }) => ({ coupons: await db.query("select * from eshop.coupons order by code") })],

  ["POST", "/admin/coupons", async ({ db, body }) => {
    const code = v.str(body.code, "Code", { min: 3, max: 24 }).toUpperCase();
    if (!/^[A-Z0-9-]+$/.test(code)) fail(400, "Use letters, numbers and dashes in the code.");
    const expires = body.expires_on ? v.str(body.expires_on, "End date", { max: 10 }) : null;
    if (expires && !/^\d{4}-\d\d-\d\d$/.test(expires)) fail(400, "The end date is not valid.");
    await db.query(
      `insert into eshop.coupons (code, percent, min_total, first_order, active, expires_on) values ($1,$2,$3,$4,$5,$6)
       on conflict (code) do update set percent=excluded.percent, min_total=excluded.min_total, first_order=excluded.first_order,
       active=excluded.active, expires_on=excluded.expires_on`,
      [code, v.int(body.percent, "Discount", 1, 90), v.int(body.min_total || 0, "Minimum in cents"), !!body.first_order, body.active !== false, expires]);
  }],

  ["GET", "/admin/messages", async ({ db }) => ({
    messages: await db.query("select id, user_id, name, email, subject, body, reply, status, created_at from eshop.messages order by (status='open') desc, id desc limit 200"),
  })],

  ["POST", "/admin/messages/:id", async ({ db, params, body }) => {
    const id = v.id(params.id, "Message"), reply = v.opt(body.reply, "Reply", 1000);
    const [m] = await db.query("update eshop.messages set reply=$2, status='closed' where id=$1 returning user_id, subject", [id, reply]);
    if (!m) fail(404, "Message was not found.");
    if (m.user_id && reply) await notify(db.query, m.user_id, "Reply from the shop", m.subject, "/help");
  }],

  ["GET", "/admin/reviews", async ({ db }) => ({
    reviews: await db.query(
      `select r.id, r.stars, r.title, r.body, r.hidden, r.verified, r.created_at, u.name, p.name as product, p.id as product_id
       from eshop.reviews r join eshop.users u on u.id=r.user_id join eshop.products p on p.id=r.product_id order by r.id desc limit 200`),
  })],

  ["POST", "/admin/reviews/:id", async ({ db, params, body }) => {
    const [r] = await db.query("update eshop.reviews set hidden=$2 where id=$1 returning id", [v.id(params.id, "Review"), !!body.hidden]);
    if (!r) fail(404, "Review was not found.");
  }],
];
