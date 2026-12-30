// Catalogue, bag, wishlist, reviews and the contact form.
import { fail, notifyAdmins, rateLimit, v } from "../lib.js";
import { totals, METHODS } from "../pricing.js";
import { coloursFor, pickColour } from "../options.js";

export const PRODUCT_SELECT = `
  select p.*,
    coalesce((select round(avg(stars), 1) from eshop.reviews r where r.product_id=p.id and not r.hidden), 0) as rating,
    (select count(*)::int from eshop.reviews r where r.product_id=p.id and not r.hidden) as reviews,
    coalesce((select sum(i.quantity)::int from eshop.order_items i join eshop.orders o on o.id=i.order_id
              where i.product_id=p.id and o.status <> 'cancelled'), 0) as sold
  from eshop.products p`;

export const publicProduct = (p) => ({
  id: p.id, name: p.name, price: p.price, original: p.original, category: p.category, badge: p.badge, image: p.image,
  description: p.description, tags: p.tags, features: p.features ? p.features.split("\n") : [], model: p.view3d, colours: coloursFor(p.view3d),
  stock: p.stock, active: p.active, rating: Number(p.rating || 0), reviews: p.reviews || 0, sold: p.sold || 0, createdAt: p.created_at,
});

async function liveProduct(db, id) {
  const [p] = await db.query("select * from eshop.products where id=$1 and active", [v.id(id, "Product")]);
  return p || fail(404, "Product was not found.");
}

export async function findCoupon(q, code, userId, subtotal) {
  const [c] = await q("select * from eshop.coupons where code=$1 and active and (expires_on is null or expires_on >= current_date)", [String(code).trim().toUpperCase()]);
  if (!c) fail(400, "That code is not valid.");
  if (subtotal < c.min_total) fail(400, `That code needs a bag of at least $${(c.min_total / 100).toFixed(2)}.`);
  if (c.first_order && userId) {
    const [o] = await q("select 1 as x from eshop.orders where user_id=$1 and status <> 'cancelled' limit 1", [userId]);
    if (o) fail(400, "That code is for a first order only.");
  }
  return c;
}

const bagRows = (db, userId) => db.query(
  "select product_id as id, quantity, later, option from eshop.cart_items where user_id=$1 order by added_at, product_id", [userId]);
const wishRows = async (db, userId) =>
  (await db.query("select product_id as id from eshop.wishlist_items where user_id=$1 order by added_at desc, product_id", [userId])).map((r) => r.id);

export default [
  ["GET", "/products", async ({ db }) => {
    const rows = await db.query(`${PRODUCT_SELECT} where p.active order by p.id`);
    return { products: rows.map(publicProduct) };
  }, { public: true }],

  ["GET", "/products/:id/reviews", async ({ db, params, me }) => {
    const rows = await db.query(
      `select r.id, r.stars, r.title, r.body, r.verified, r.created_at, r.user_id, u.name from eshop.reviews r
       join eshop.users u on u.id=r.user_id where r.product_id=$1 and not r.hidden order by r.created_at desc`, [v.id(params.id, "Product")]);
    return { reviews: rows.map(({ user_id, name, ...r }) => ({ ...r, mine: user_id === me?.id, name: name.split(" ")[0] })) };
  }, { public: true }],

  ["POST", "/products/:id/reviews", async ({ db, params, me, body }) => {
    await rateLimit(db, `review:${me.id}`, 20, 3600);
    const p = await liveProduct(db, params.id);
    const stars = v.int(body.stars, "Rating", 1, 5);
    const title = v.opt(body.title, "Title", 80);
    const text = v.str(body.body, "Your review", { min: 10, max: 600 });
    const [bought] = await db.query(
      `select 1 as x from eshop.order_items i join eshop.orders o on o.id=i.order_id
       where o.user_id=$1 and i.product_id=$2 and o.status='delivered' limit 1`, [me.id, p.id]);
    await db.query(
      `insert into eshop.reviews (product_id, user_id, stars, title, body, verified) values ($1,$2,$3,$4,$5,$6)
       on conflict (product_id, user_id) do update set stars=excluded.stars, title=excluded.title, body=excluded.body,
       verified=excluded.verified, created_at=now()`, [p.id, me.id, stars, title, text, !!bought]);
  }],

  ["DELETE", "/products/:id/reviews", async ({ db, params, me }) => {
    await db.query("delete from eshop.reviews where product_id=$1 and user_id=$2 and not hidden", [v.id(params.id, "Product"), me.id]);
  }],

  ["POST", "/products/:id/alert", async ({ db, params, me }) => {
    const p = await liveProduct(db, params.id);
    if (p.stock > 0) fail(409, "That product is in stock now.");
    await db.query("insert into eshop.stock_alerts (user_id, product_id) values ($1,$2) on conflict do nothing", [me.id, p.id]);
  }],

  ["GET", "/bag", async ({ db, me }) => ({ items: await bagRows(db, me.id), wishlist: await wishRows(db, me.id) })],

  ["PUT", "/bag/:id", async ({ db, params, me, body }) => {
    const id = v.id(params.id, "Product");
    const quantity = v.int(body.quantity, "Quantity", 0, 20);
    if (!quantity) await db.query("delete from eshop.cart_items where user_id=$1 and product_id=$2", [me.id, id]);
    else {
      const p = await liveProduct(db, id);
      // A change of quantity keeps the colour already chosen.
      const [had] = await db.query("select option from eshop.cart_items where user_id=$1 and product_id=$2", [me.id, id]);
      await db.query(
        `insert into eshop.cart_items (user_id, product_id, quantity, later, option) values ($1,$2,$3,$4,$5)
         on conflict (user_id, product_id) do update set quantity=excluded.quantity, later=excluded.later, option=excluded.option`,
        [me.id, id, quantity, !!body.later, pickColour(p.view3d, body.option ?? had?.option)]);
    }
    return { items: await bagRows(db, me.id) };
  }],

  ["DELETE", "/bag", async ({ db, me }) => {
    await db.query("delete from eshop.cart_items where user_id=$1 and not later", [me.id]);
    return { items: await bagRows(db, me.id) };
  }],

  ["PUT", "/wishlist/:id", async ({ db, params, me, body }) => {
    const id = v.id(params.id, "Product");
    if (body.on) {
      await liveProduct(db, id);
      await db.query("insert into eshop.wishlist_items (user_id, product_id) values ($1,$2) on conflict do nothing", [me.id, id]);
    } else await db.query("delete from eshop.wishlist_items where user_id=$1 and product_id=$2", [me.id, id]);
    return { wishlist: await wishRows(db, me.id) };
  }],

  // Whatever was collected before signing in is added to the account.
  ["POST", "/bag/merge", async ({ db, me, body }) => {
    for (const item of (Array.isArray(body.items) ? body.items : []).slice(0, 50)) {
      const id = Number(item?.id), quantity = Math.min(20, Math.max(1, Math.round(item?.quantity) || 1));
      if (!Number.isInteger(id)) continue;
      const [p] = await db.query("select view3d from eshop.products where id=$1 and active", [id]);
      if (!p) continue;
      await db.query(
        `insert into eshop.cart_items (user_id, product_id, quantity, later, option) values ($1,$2,$3,$4,$5)
         on conflict (user_id, product_id) do nothing`,
        [me.id, id, quantity, !!item.later, pickColour(p.view3d, item.option)]);
    }
    for (const raw of (Array.isArray(body.wishlist) ? body.wishlist : []).slice(0, 100)) {
      if (!Number.isInteger(Number(raw))) continue;
      await db.query(
        `insert into eshop.wishlist_items (user_id, product_id) select $1, id from eshop.products where id=$2 and active
         on conflict do nothing`, [me.id, Number(raw)]);
    }
    return { items: await bagRows(db, me.id), wishlist: await wishRows(db, me.id) };
  }],

  // Prices for a bag, for signed-in shoppers and visitors alike.
  ["POST", "/quote", async ({ db, me, body, ip }) => {
    const items = (Array.isArray(body.items) ? body.items : []).slice(0, 50);
    const method = Object.hasOwn(METHODS, body.method) ? body.method : "standard";
    const lines = [];
    for (const item of items) {
      const [p] = await db.query("select price, stock from eshop.products where id=$1 and active", [v.id(item?.id, "Product")]);
      if (p) lines.push({ price: p.price, quantity: v.int(item.quantity, "Quantity", 1, 20), stock: p.stock });
    }
    let percent = 0, code = "", couponError = "";
    if (body.coupon) {
      await rateLimit(db, `coupon:${me?.id ?? ip}`, 120, 900);
      try {
        const c = await findCoupon(db.query, body.coupon, me?.id, totals(lines).subtotal);
        percent = c.percent; code = c.code;
      } catch (e) { if (!e.status) throw e; couponError = e.message; }
    }
    return { ...totals(lines, method, percent), coupon: code, couponError, options: Object.fromEntries(Object.keys(METHODS).map((m) => [m, totals(lines, m).shipping])) };
  }, { public: true }],

  ["POST", "/messages", async ({ db, me, body, ip }) => {
    await rateLimit(db, `message:${ip}`, 6, 3600);
    const name = v.str(body.name, "Name", { min: 2, max: 80 });
    const email = v.email(body.email);
    const subject = v.oneOf(body.subject, ["Order", "Return or refund", "Product question", "Delivery", "Feedback", "Other"], "Subject");
    const text = v.str(body.body, "Message", { min: 20, max: 1000 });
    await db.query("insert into eshop.messages (user_id, name, email, subject, body) values ($1,$2,$3,$4,$5)", [me?.id ?? null, name, email, subject, text]);
    await notifyAdmins(db.query, "New message", `${name}: ${subject}`, "/admin/messages");
  }, { public: true }],
];
