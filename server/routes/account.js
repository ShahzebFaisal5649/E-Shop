import { fail, hashPassword, tokenHash, v, verifyPassword } from "../lib.js";
import { publicUser } from "./auth.js";
import { address } from "./orders.js";

export default [
  ["PATCH", "/me", async ({ db, me, body }) => {
    const [u] = await db.query("update eshop.users set name=$2, phone=$3, news=$4 where id=$1 returning *",
      [me.id, v.str(body.name ?? me.name, "Name", { min: 2, max: 60 }), v.opt(body.phone ?? me.phone, "Phone", 30), !!(body.news ?? me.news)]);
    return { user: publicUser(u) };
  }],

  ["POST", "/password", async ({ db, me, body, token }) => {
    if (!(await verifyPassword(String(body.current || ""), me.password_hash))) fail(400, "Your current password is not right.");
    await db.query("update eshop.users set password_hash=$2 where id=$1", [me.id, await hashPassword(v.password(body.password))]);
    await db.query("delete from eshop.sessions where user_id=$1 and token_hash<>$2", [me.id, tokenHash(token)]);
  }],

  ["POST", "/account/close", async ({ db, me, body, setCookie }) => {
    if (me.role === "admin") fail(409, "Staff accounts cannot be closed here.");
    if (!(await verifyPassword(String(body.password || ""), me.password_hash))) fail(400, "Your password is not right.");
    const [open] = await db.query("select 1 as x from eshop.orders where user_id=$1 and status in ('placed','packed','shipped') limit 1", [me.id]);
    if (open) fail(409, "You have an order on the way. Close the account after it is delivered or cancelled.");
    await db.tx(async (q) => {
      for (const table of ["sessions", "cart_items", "wishlist_items", "addresses", "notifications", "stock_alerts", "reviews", "questions", "wishlist_shares"]) {
        await q(`delete from eshop.${table} where user_id=$1`, [me.id]);
      }
      await q("update eshop.users set name='Closed account', email=$2, phone='', password_hash='', status='closed' where id=$1", [me.id, `closed-${me.id}`]);
    });
    setCookie("", 0);
  }],

  ["GET", "/addresses", async ({ db, me }) => ({
    addresses: await db.query("select id, label, name, phone, line, city, state, zip, country, is_default from eshop.addresses where user_id=$1 order by is_default desc, id", [me.id]),
  })],

  ["POST", "/addresses", async ({ db, me, body }) => {
    const a = address(body), label = v.str(body.label, "Label", { max: 30 });
    const id = body.id ? v.id(body.id, "Address") : null;
    await db.tx(async (q) => {
      const [n] = await q("select count(*)::int as n from eshop.addresses where user_id=$1", [me.id]);
      if (!id && n.n >= 10) fail(400, "You can keep up to 10 addresses.");
      const makeDefault = !!body.is_default || n.n === 0;
      if (makeDefault) await q("update eshop.addresses set is_default=false where user_id=$1", [me.id]);
      const values = [me.id, label, a.name, a.phone, a.line, a.city, a.state, a.zip, a.country, makeDefault];
      if (id) {
        const [row] = await q(
          `update eshop.addresses set label=$2, name=$3, phone=$4, line=$5, city=$6, state=$7, zip=$8, country=$9, is_default=(is_default or $10)
           where user_id=$1 and id=$11 returning id`, [...values, id]);
        if (!row) fail(404, "Address was not found.");
      } else {
        await q(`insert into eshop.addresses (user_id, label, name, phone, line, city, state, zip, country, is_default)
                 values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, values);
      }
    });
  }],

  ["DELETE", "/addresses/:id", async ({ db, me, params }) => {
    const [row] = await db.query("delete from eshop.addresses where id=$1 and user_id=$2 returning id", [v.id(params.id, "Address"), me.id]);
    if (!row) fail(404, "Address was not found.");
  }],

  ["GET", "/notifications", async ({ db, me }) => ({
    notifications: await db.query("select id, title, body, link, read, created_at from eshop.notifications where user_id=$1 order by id desc limit 50", [me.id]),
  })],

  ["POST", "/notifications/read", async ({ db, me }) => {
    await db.query("update eshop.notifications set read=true where user_id=$1", [me.id]);
  }],

  ["GET", "/messages", async ({ db, me }) => ({
    messages: await db.query("select id, subject, body, reply, status, created_at from eshop.messages where user_id=$1 order by id desc", [me.id]),
  })],
];
