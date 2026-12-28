import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { handle } from "../server/app.js";
import { connectPglite, ensureAdmin, migrate } from "../server/db.js";

let db;
before(async () => {
  db = await migrate(await connectPglite());
  await ensureAdmin(db, "owner@example.com", "owner-password-1");
});
after(() => db.close());

// A tiny client with its own cookie jar.
function client(ip) {
  let cookie = "";
  return async (method, path, body) => {
    const res = await handle({ method, path, body, ip, headers: { cookie, "x-requested-with": "eshop" } }, db);
    if (res.headers["Set-Cookie"]) cookie = res.headers["Set-Cookie"].split(";")[0];
    return { status: res.status, data: JSON.parse(res.body), headers: res.headers };
  };
}

const ann = client("a"), bob = client("b"), admin = client("c"), guest = client("g");
const home = { name: "Ann Buyer", phone: "0300 1234567", line: "12 Garden Road", city: "Lahore", zip: "54000", country: "Pakistan" };
const stock = async (id) => (await db.query("select stock from eshop.products where id=$1", [id]))[0].stock;
let number;

test("tables live in the eshop schema and none in public", async () => {
  const rows = await db.query("select table_schema, count(*)::int as n from information_schema.tables where table_schema in ('public','eshop') group by 1");
  assert.deepEqual(rows.map((r) => r.table_schema), ["eshop"]);
  assert.ok(rows[0].n >= 15);
  await migrate(db);
  assert.equal((await guest("GET", "/products")).data.products.length, 20);
});

test("accounts: salted hash, duplicate refused, wrong password refused, session cookie is HttpOnly", async () => {
  const res = await ann("POST", "/register", { name: "Ann Buyer", email: "Ann@Example.com", password: "ann-password-1" });
  assert.equal(res.status, 200);
  assert.match(res.headers["Set-Cookie"], /HttpOnly; SameSite=Lax/);
  const [u] = await db.query("select password_hash from eshop.users where email='ann@example.com'");
  assert.match(u.password_hash, /^scrypt\$/);
  assert.equal((await guest("POST", "/register", { name: "Again", email: "ann@example.com", password: "another-password" })).status, 409);
  assert.equal((await guest("POST", "/signin", { email: "ann@example.com", password: "nope-nope-1" })).status, 401);
  await bob("POST", "/register", { name: "Bob Other", email: "bob@example.com", password: "bob-password-1" });
});

test("sign in is rate limited", async () => {
  const attacker = client("z");
  let status;
  for (let i = 0; i < 9; i++) status = (await attacker("POST", "/signin", { email: "ann@example.com", password: "guessing-1" })).status;
  assert.equal(status, 429);
});

test("requests without a session, the CSRF header or staff role are refused", async () => {
  assert.equal((await guest("GET", "/orders")).status, 401);
  assert.equal((await handle({ method: "POST", path: "/signin", headers: {}, body: {} }, db)).status, 403);
  assert.equal((await ann("GET", "/admin/orders")).status, 403);
  assert.equal((await ann("POST", "/admin/products", {})).status, 403);
});

test("totals come from the server and coupons are checked there", async () => {
  const q = await guest("POST", "/quote", { items: [{ id: 10, quantity: 1, price: 1 }], coupon: "save10" });
  assert.equal(q.data.subtotal, 8999);
  assert.equal(q.data.discount, 900);
  assert.equal(q.data.shipping, 0);
  assert.equal(q.data.total, 8999 - 900 + 648);
  assert.ok((await guest("POST", "/quote", { items: [], coupon: "FREE100" })).data.couponError);
});

test("an order takes stock, empties the bag and is not duplicated", async () => {
  const before = await stock(10);
  await ann("PUT", "/bag/10", { quantity: 2 });
  await ann("PUT", "/bag/5", { quantity: 1, later: true });
  const order = { ...home, method: "standard", key: "checkout-key-0001", saveAddress: true };
  assert.equal((await ann("POST", "/orders", { ...order, expectedTotal: 1 })).status, 409);
  const res = await ann("POST", "/orders", order);
  assert.equal(res.status, 200);
  number = res.data.number;
  assert.equal((await ann("POST", "/orders", order)).data.number, number);
  assert.equal(await stock(10), before - 2);
  assert.deepEqual((await ann("GET", "/bag")).data.items, [{ id: 5, quantity: 1, later: true }]);
  assert.equal((await ann("GET", "/orders")).data.orders.length, 1);
  assert.equal((await ann("GET", "/addresses")).data.addresses.length, 1);
});

test("a second account cannot see or change the first one's data", async () => {
  assert.equal((await bob("GET", `/orders/${number}`)).status, 404);
  assert.equal((await bob("POST", `/orders/${number}/cancel`)).status, 404);
  assert.equal((await bob("GET", "/orders")).data.orders.length, 0);
  assert.equal((await bob("GET", "/addresses")).data.addresses.length, 0);
  const [a] = (await ann("GET", "/addresses")).data.addresses;
  assert.equal((await bob("DELETE", `/addresses/${a.id}`)).status, 404);
  assert.equal((await bob("POST", "/addresses", { ...home, label: "x", id: a.id })).status, 404);
  assert.equal((await bob("GET", "/bag")).data.items.length, 0);
});

test("stock cannot be oversold and cancelling returns it", async () => {
  await db.query("update eshop.products set stock=1 where id=2");
  await bob("PUT", "/bag/2", { quantity: 2 });
  const res = await bob("POST", "/orders", { ...home, method: "express", key: "checkout-key-bob1" });
  assert.equal(res.status, 409);
  assert.equal(await stock(2), 1);
  await bob("PUT", "/bag/2", { quantity: 1 });
  const ok = await bob("POST", "/orders", { ...home, method: "express", key: "checkout-key-bob2" });
  assert.equal(await stock(2), 0);
  assert.equal((await bob("POST", `/orders/${ok.data.number}/cancel`)).status, 200);
  assert.equal(await stock(2), 1);
  assert.equal((await bob("POST", `/orders/${ok.data.number}/cancel`)).status, 409);
  assert.equal(await stock(2), 1);
});

test("first order code cannot be used twice", async () => {
  assert.ok((await ann("POST", "/quote", { items: [{ id: 1, quantity: 1 }], coupon: "WELCOME15" })).data.couponError);
});

test("staff move an order forward, the customer is told, then returns it", async () => {
  assert.equal((await admin("POST", "/signin", { email: "owner@example.com", password: "owner-password-1" })).data.user.role, "admin");
  assert.equal((await admin("POST", `/admin/orders/${number}/status`, { status: "delivered" })).status, 409);
  for (const status of ["packed", "shipped", "delivered"]) assert.equal((await admin("POST", `/admin/orders/${number}/status`, { status })).status, 200);
  const { order } = (await ann("GET", `/orders/${number}`)).data;
  assert.equal(order.status, "delivered");
  assert.equal(order.returnable, true);
  assert.ok((await ann("GET", "/notifications")).data.notifications.some((n) => n.title.includes("delivered")));
  assert.equal((await ann("POST", `/orders/${number}/return`, { reason: "The strap is the wrong size." })).status, 200);
  assert.equal((await admin("POST", `/admin/orders/${number}/return`, { status: "received" })).status, 409);
  await admin("POST", `/admin/orders/${number}/return`, { status: "approved", reply: "Send it back." });
  const before = await stock(10);
  await admin("POST", `/admin/orders/${number}/return`, { status: "received" });
  assert.equal(await stock(10), before + 2);
});

test("reviews: verified only for buyers, one each, ratings are computed, staff can hide", async () => {
  await ann("POST", "/products/10/reviews", { stars: 4, body: "Keeps good time and looks smart." });
  await ann("POST", "/products/10/reviews", { stars: 5, body: "Keeps good time and looks smart." });
  await bob("POST", "/products/10/reviews", { stars: 1, body: "I have not actually bought it." });
  const { reviews } = (await guest("GET", "/products/10/reviews")).data;
  assert.equal(reviews.length, 2);
  assert.equal(reviews.filter((r) => r.verified).length, 1);
  assert.equal((await guest("GET", "/products")).data.products[9].rating, 3);
  await admin("POST", `/admin/reviews/${reviews.find((r) => !r.verified).id}`, { hidden: true });
  assert.equal((await guest("GET", "/products")).data.products[9].rating, 5);
});

test("staff edit products, and waiting shoppers hear when stock returns", async () => {
  await db.query("update eshop.products set stock=0 where id=3");
  assert.equal((await bob("POST", "/products/3/alert")).status, 200);
  const p = (await admin("GET", "/admin/products")).data.products[2];
  const body = { ...p, features: p.features.join("\n"), stock: 4 };
  assert.equal((await admin("PUT", "/admin/products/3", { ...body, image: "javascript:alert(1)" })).status, 400);
  assert.equal((await admin("PUT", "/admin/products/3", body)).status, 200);
  assert.ok((await bob("GET", "/notifications")).data.notifications.some((n) => n.title === "Back in stock"));
});

test("guest bag merges into the account and reset links work once", async () => {
  const merged = await bob("POST", "/bag/merge", { items: [{ id: 7, quantity: 3 }, { id: 9999, quantity: 1 }], wishlist: [8, 8] });
  assert.ok(merged.data.items.some((i) => i.id === 7 && i.quantity === 3));
  assert.deepEqual(merged.data.wishlist, [8]);
  const [u] = await db.query("select id from eshop.users where email='bob@example.com'");
  const token = (await admin("POST", `/admin/customers/${u.id}/reset`)).data.path.split("/").pop();
  assert.equal((await guest("POST", `/reset/${token}`, { password: "bob-password-2" })).status, 200);
  assert.equal((await client("h")("POST", `/reset/${token}`, { password: "bob-password-3" })).status, 404);
  assert.equal((await bob("GET", "/orders")).status, 401);
});

test("messages, address validation and account closing", async () => {
  assert.equal((await guest("POST", "/messages", { name: "Visitor", email: "v@example.com", subject: "Other", body: "short" })).status, 400);
  assert.equal((await ann("POST", "/messages", { name: "Ann", email: "ann@example.com", subject: "Order", body: "Where can I find my receipt please?" })).status, 200);
  const [m] = (await admin("GET", "/admin/messages")).data.messages;
  await admin("POST", `/admin/messages/${m.id}`, { reply: "It is on the order page." });
  assert.equal((await ann("GET", "/messages")).data.messages[0].reply, "It is on the order page.");
  assert.equal((await ann("POST", "/addresses", { ...home, country: "Mars", label: "x" })).status, 400);
  assert.equal((await ann("POST", "/account/close", { password: "wrong" })).status, 400);
  assert.equal((await ann("POST", "/account/close", { password: "ann-password-1" })).status, 200);
  assert.equal((await ann("GET", "/orders")).status, 401);
});

test("production without a database fails clearly", async () => {
  const saved = { url: process.env.DATABASE_URL, pg: process.env.POSTGRES_URL, env: process.env.NODE_ENV };
  delete process.env.DATABASE_URL; delete process.env.POSTGRES_URL; process.env.NODE_ENV = "production";
  const res = await handle({ method: "GET", path: "/products" });
  assert.equal(res.status, 503);
  process.env.NODE_ENV = saved.env || "test";
  if (saved.url) process.env.DATABASE_URL = saved.url;
  if (saved.pg) process.env.POSTGRES_URL = saved.pg;
});
