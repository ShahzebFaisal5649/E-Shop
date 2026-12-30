import { fail, notify, notifyAdmins, rateLimit, v } from "../lib.js";
import { totals, METHODS } from "../pricing.js";
import { findCoupon } from "./shop.js";
import { colourImage, pickColour } from "../options.js";
import { book } from "../delivery.js";
import { logStock } from "../stock.js";

export const COUNTRIES = ["United States", "United Kingdom", "Canada", "Australia", "Pakistan", "Other"];
export const RETURN_DAYS = 30;
export const orderNumber = (id) => `ES-${100000 + id}`;
export const orderId = (number) => v.id(Number(String(number).replace(/^ES-/i, "")) - 100000, "Order");

export function address(body) {
  return {
    name: v.str(body.name, "Full name", { min: 2, max: 80 }),
    phone: v.str(body.phone, "Phone number", { min: 6, max: 30 }),
    line: v.str(body.line, "Address", { min: 4, max: 160 }),
    city: v.str(body.city, "City", { max: 60 }),
    state: v.opt(body.state, "State or province", 60),
    zip: v.str(body.zip, "Postal code", { max: 20 }),
    country: v.oneOf(body.country, COUNTRIES, "Country"),
  };
}

export async function orderView(q, order) {
  const items = await q("select product_id, name, image, price, quantity, option from eshop.order_items where order_id=$1 order by id", [order.id]);
  const events = await q("select status, note, at from eshop.order_events where order_id=$1 order by id", [order.id]);
  const [ret] = await q("select reason, status, reply, created_at from eshop.returns where order_id=$1", [order.id]);
  const { user_id, checkout_key, ...o } = order;
  const returnable = order.status === "delivered" && !ret && Date.now() - new Date(order.delivered_at) < RETURN_DAYS * 864e5;
  return {
    ...o, number: orderNumber(order.id), items, events, return: ret || null,
    cancellable: order.status === "placed" || order.status === "packed", returnable,
    reschedulable: order.status === "placed" || order.status === "packed",
  };
}

export async function restock(q, id, reason = `Order ${orderNumber(id)} cancelled`) {
  await q(`update eshop.products p set stock = p.stock + i.quantity from eshop.order_items i where i.order_id=$1 and i.product_id=p.id`, [id]);
  for (const i of await q("select product_id, quantity from eshop.order_items where order_id=$1", [id])) await logStock(q, i.product_id, i.quantity, reason);
}

async function mine(db, me, number) {
  const [o] = await db.query("select * from eshop.orders where id=$1 and user_id=$2", [orderId(number), me.id]);
  return o || fail(404, "Order was not found.");
}

export default [
  ["POST", "/orders", async ({ db, me, body }) => {
    await rateLimit(db, `order:${me.id}`, 20, 3600);
    const key = v.str(body.key, "Checkout reference", { min: 8, max: 64 });
    const existing = async () => (await db.query("select id from eshop.orders where user_id=$1 and checkout_key=$2", [me.id, key]))[0];
    const done = await existing();
    if (done) return { number: orderNumber(done.id) };
    const to = address(body);
    const method = v.oneOf(body.method, Object.keys(METHODS), "Delivery option");
    const note = v.opt(body.note, "Delivery note", 300);

    const id = await db.tx(async (q) => {
      // Locking the bag makes two simultaneous submissions take turns.
      const lines = await q(
        `select c.quantity, c.option, p.id, p.name, p.image, p.view3d as model, p.price, p.stock, p.active from eshop.cart_items c
         join eshop.products p on p.id=c.product_id where c.user_id=$1 and not c.later order by p.id for update of c, p`, [me.id]);
      if (!lines.length) fail(409, "Your bag is empty.");
      for (const l of lines) {
        if (!l.active) fail(409, `${l.name} is no longer sold. Remove it from your bag.`);
        if (l.stock < l.quantity) fail(409, l.stock ? `Only ${l.stock} of ${l.name} left.` : `${l.name} is out of stock.`);
      }
      const coupon = body.coupon ? await findCoupon(q, body.coupon, me.id, totals(lines).subtotal) : null;
      const t = totals(lines, method, coupon?.percent || 0);
      if (body.expectedTotal != null && Number(body.expectedTotal) !== t.total) fail(409, "Prices changed while you were checking out. Review the new total.");
      const when = await book(q, method, body.date, body.slot);
      const [order] = await q(
        `insert into eshop.orders (user_id, checkout_key, method, coupon, subtotal, discount, shipping, tax, total,
           name, email, phone, line, city, state, zip, country, note, delivery_date, delivery_slot)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20) returning id`,
        [me.id, key, method, coupon?.code || "", t.subtotal, t.discount, t.shipping, t.tax, t.total,
          to.name, me.email, to.phone, to.line, to.city, to.state, to.zip, to.country, note, when.date, when.slot]);
      for (const l of lines) {
        const colour = pickColour(l.model, l.option);
        await q("insert into eshop.order_items (order_id, product_id, name, image, price, quantity, option) values ($1,$2,$3,$4,$5,$6,$7)",
          [order.id, l.id, l.name, colourImage(l.image, l.model, colour), l.price, l.quantity, colour]);
        await q("update eshop.products set stock = stock - $2 where id=$1", [l.id, l.quantity]);
        await logStock(q, l.id, -l.quantity, `Order ${orderNumber(order.id)}`);
      }
      await q("insert into eshop.order_events (order_id, status) values ($1,'placed')", [order.id]);
      await q("delete from eshop.cart_items where user_id=$1 and not later", [me.id]);
      if (body.saveAddress) {
        const [n] = await q("select count(*)::int as n from eshop.addresses where user_id=$1", [me.id]);
        if (n.n < 10) {
          await q(`insert into eshop.addresses (user_id, label, name, phone, line, city, state, zip, country, is_default)
                   values ($1,'Home',$2,$3,$4,$5,$6,$7,$8,$9)`,
            [me.id, to.name, to.phone, to.line, to.city, to.state, to.zip, to.country, n.n === 0]);
        }
      }
      await notify(q, me.id, `Order ${orderNumber(order.id)} placed`, "Pay the courier in cash when it arrives.", `/account/orders/${orderNumber(order.id)}`);
      await notifyAdmins(q, "New order", `${orderNumber(order.id)} from ${to.name}`, `/admin/orders/${orderNumber(order.id)}`);
      return order.id;
    }).catch(async (e) => {
      const twin = await existing();
      if (twin) return twin.id;
      throw e;
    });
    return { number: orderNumber(id) };
  }],

  ["GET", "/orders", async ({ db, me }) => {
    const rows = await db.query("select * from eshop.orders where user_id=$1 order by id desc", [me.id]);
    return { orders: await Promise.all(rows.map((o) => orderView(db.query, o))) };
  }],

  ["GET", "/orders/:number", async ({ db, me, params }) => ({ order: await orderView(db.query, await mine(db, me, params.number)) })],

  ["POST", "/orders/:number/cancel", async ({ db, me, params }) => {
    const o = await mine(db, me, params.number);
    await db.tx(async (q) => {
      const [row] = await q("update eshop.orders set status='cancelled' where id=$1 and status in ('placed','packed') returning id", [o.id]);
      if (!row) fail(409, "This order can no longer be cancelled.");
      await restock(q, o.id);
      await q("insert into eshop.order_events (order_id, status, note) values ($1,'cancelled','Cancelled by the customer')", [o.id]);
      await notifyAdmins(q, "Order cancelled", orderNumber(o.id), `/admin/orders/${orderNumber(o.id)}`);
    });
  }],

  ["POST", "/orders/:number/return", async ({ db, me, params, body }) => {
    const o = await mine(db, me, params.number);
    const reason = v.str(body.reason, "Reason", { min: 10, max: 500 });
    if (!(await orderView(db.query, o)).returnable) fail(409, `Returns are open for ${RETURN_DAYS} days after delivery, once per order.`);
    await db.query("insert into eshop.returns (order_id, reason) values ($1,$2) on conflict (order_id) do nothing", [o.id, reason]);
    await notifyAdmins(db.query, "Return requested", orderNumber(o.id), `/admin/orders/${orderNumber(o.id)}`);
  }],
];
