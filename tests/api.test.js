import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { handle } from "../server/app.js";
import { connectPglite, ensureAdmin, migrate } from "../server/db.js";
import { deliveryDays } from "../server/delivery.js";
import { localImage } from "../server/options.js";
import { photo } from "../server/catalogue.js";
import { deliveryEvent } from "../src/calendar.js";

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
  assert.equal((await guest("GET", "/products")).data.products.length, 34);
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
  assert.deepEqual((await ann("GET", "/bag")).data.items, [{ id: 5, quantity: 1, later: true, option: "" }]);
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

test("colours are kept on the bag line and the order, and unknown ones fall back to the default", async () => {
  const cat = client("n");
  await cat("POST", "/register", { name: "Cat Colour", email: "cat@example.com", password: "cat-password-1" });
  const sneaker = (await guest("GET", "/products")).data.products.find((p) => p.model === "sneaker");
  assert.equal(sneaker.colours.length, 3);
  await cat("PUT", `/bag/${sneaker.id}`, { quantity: 1, option: "Street" });
  await cat("PUT", `/bag/${sneaker.id}`, { quantity: 2 });
  assert.equal((await cat("GET", "/bag")).data.items[0].option, "Street");
  await cat("PUT", `/bag/${sneaker.id}`, { quantity: 2, option: "<img>" });
  assert.equal((await cat("GET", "/bag")).data.items[0].option, "Midnight");
  await cat("PUT", `/bag/${sneaker.id}`, { quantity: 1, option: "Beach" });
  const { days } = (await guest("GET", "/delivery")).data;
  assert.equal((await cat("POST", "/orders", { ...home, method: "standard", key: "checkout-cat-0001", date: "2001-01-01", slot: days[0].slots[0].slot })).status, 400);
  const res = await cat("POST", "/orders", { ...home, method: "standard", key: "checkout-cat-0002", date: days[1].date, slot: days[1].slots[2].slot });
  assert.equal(res.status, 200);
  const { order } = (await cat("GET", `/orders/${res.data.number}`)).data;
  assert.equal(order.items[0].option, "Beach");
  assert.equal(localImage(order.items[0].image), "/products/sneaker-1.jpg");
  assert.equal(order.delivery_date, days[1].date);
  // Rescheduling: only the owner, only a real window.
  assert.equal((await bob("POST", `/orders/${res.data.number}/delivery`, { date: days[2].date, slot: days[2].slots[0].slot })).status, 401);
  assert.equal((await cat("POST", `/orders/${res.data.number}/delivery`, { date: days[2].date, slot: "midnight" })).status, 400);
  assert.equal((await cat("POST", `/orders/${res.data.number}/delivery`, { date: days[2].date, slot: days[2].slots[0].slot })).status, 200);
  const run = (await admin("GET", `/admin/deliveries`)).data;
  assert.ok(run.upcoming.some((u) => u.date === days[2].date));
});

test("a full delivery window is refused", async () => {
  const days = deliveryDays("express").map((date) => ({ date }));
  const slot = "09:00 to 12:00";
  const [u] = await db.query("select id from eshop.users where role='admin'");
  for (let i = 0; i < 8; i++) {
    await db.query(`insert into eshop.orders (user_id, checkout_key, method, subtotal, discount, shipping, tax, total, name, email, phone, line, city, zip, country, delivery_date, delivery_slot)
      values ($1,$2,'express',1,0,0,0,1,'x','x@example.com','123456','line','c','1','Other',$3,$4)`, [u.id, `fill-${i}-key`, days[0].date, slot]);
  }
  const dee = client("d");
  await dee("POST", "/register", { name: "Dee Late", email: "dee@example.com", password: "dee-password-1" });
  await dee("PUT", "/bag/1", { quantity: 1 });
  assert.equal((await dee("POST", "/orders", { ...home, method: "express", key: "checkout-dee-0001", date: days[0].date, slot })).status, 409);
});

test("questions are private until answered, and only staff answer", async () => {
  const eve = client("e");
  await eve("POST", "/register", { name: "Eve Asker", email: "eve@example.com", password: "eve-password-1" });
  assert.equal((await eve("POST", "/products/10/questions", { body: "Is the strap adjustable?" })).status, 200);
  assert.equal((await guest("GET", "/products/10/questions")).data.questions.length, 0);
  assert.equal((await eve("GET", "/products/10/questions")).data.questions.length, 1);
  assert.equal((await eve("GET", "/admin/questions")).status, 403);
  const [q] = (await admin("GET", "/admin/questions")).data.questions;
  assert.equal((await admin("POST", `/admin/questions/${q.id}`, { answer: "Yes, it is." })).status, 200);
  assert.equal((await guest("GET", "/products/10/questions")).data.questions[0].answer, "Yes, it is.");
  assert.ok((await eve("GET", "/notifications")).data.notifications.some((n) => n.title === "Your question was answered"));
});

test("shared wishlists show saved products only, price drops are announced, sharing can stop", async () => {
  const fay = client("f");
  await fay("POST", "/register", { name: "Fay Saver", email: "fay@example.com", password: "fay-password-1" });
  await fay("PUT", "/wishlist/4", { on: true });
  const { token } = (await fay("POST", "/wishlist/share")).data;
  const shared = (await guest("GET", `/shared/${token}`)).data;
  assert.deepEqual(shared, { name: "Fay", ids: [4] });
  const p = (await admin("GET", "/admin/products")).data.products[3];
  assert.equal((await admin("PUT", "/admin/products/4", { ...p, features: p.features.join("\n"), price: p.price - 500 })).status, 200);
  assert.ok((await fay("GET", "/notifications")).data.notifications.some((n) => n.title === "Price drop on your wishlist"));
  await fay("DELETE", "/wishlist/share");
  assert.equal((await guest("GET", `/shared/${token}`)).status, 404);
});

test("stock changes are logged, cannot go negative, and exports are safe to open", async () => {
  assert.equal((await admin("POST", "/admin/products/6/stock", { change: -100000, reason: "Stock count" })).status, 409);
  assert.equal((await admin("POST", "/admin/products/6/stock", { change: 5, reason: "=HYPERLINK(1)" })).status, 200);
  const { moves } = (await admin("GET", "/admin/stock")).data;
  assert.equal(moves[0].change, 5);
  assert.ok(moves.some((m) => m.reason.startsWith("Order ES-")));
  const file = (await admin("GET", "/admin/export/orders")).data;
  assert.match(file.filename, /\.csv$/);
  assert.match(file.csv, /^Order,Placed/);
  assert.equal((await bob("GET", "/admin/export/inventory")).status, 401);
});

test("a shop from version 1 is upgraded without breaking the earlier site", async () => {
  const old = await migrate(await connectPglite());
  // Put the catalogue back the way version 1 left it: twenty products, old model names, no 3D column values.
  await old.query("delete from eshop.products where id > 20");
  await old.query("update eshop.products set view3d=''");
  await old.query("update eshop.products set model='headphones' where name='Noise-Cancelling Headphones'");
  await old.query("update eshop.products set image='https://example.com/mine.jpg' where name='Ice Skates'");
  await old.query("update eshop.products set image=$1 where name='Chronograph Wrist Watch'", [photo("1524592094714-0f0654e20314")]);
  await old.query("update eshop.meta set version=1");
  await migrate(old);
  const rows = await old.query("select name, model, view3d, image from eshop.products order by id");
  const by = (name) => rows.find((r) => r.name === name);
  assert.equal(rows.length, 34);
  assert.ok(rows.every((r) => r.image.startsWith("https://")));
  assert.equal(by("Noise-Cancelling Headphones").model, "headphones");
  assert.ok(rows.slice(20).every((r) => r.model === ""));
  assert.equal(by("Ice Skates").image, "https://example.com/mine.jpg");
  assert.equal(by("Chronograph Wrist Watch").view3d, "watch");
  assert.equal(localImage(by("Chronograph Wrist Watch").image), "/products/watch.jpg");
  await old.close();
});

test("a booked delivery becomes a calendar file", () => {
  const file = deliveryEvent({ number: "ES-100001", delivery_date: "2027-01-08", delivery_slot: "12:00 to 15:00", line: "14 Orchard Lane; Block B", city: "Lahore", total: 16738 }, new Date("2026-12-30T08:00:00Z"));
  assert.match(file, /DTSTART:20270108T120000\r\nDTEND:20270108T150000/);
  assert.ok(file.includes("LOCATION:14 Orchard Lane\\; Block B\\, Lahore"));
  assert.match(file, /\$167\.38 ready in cash/);
});
