import { fail, hashPassword, newToken, rateLimit, tokenHash, v, verifyPassword } from "../lib.js";

const DAYS = 30;
export const publicUser = (u) => u && ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, news: u.news, createdAt: u.created_at });

async function startSession(db, userId, setCookie) {
  const token = newToken();
  await db.query("delete from eshop.sessions where expires_at < now()");
  await db.query("insert into eshop.sessions (token_hash, user_id, expires_at) values ($1,$2, now() + interval '30 days')", [tokenHash(token), userId]);
  setCookie(token, DAYS * 86400);
}

export default [
  ["GET", "/me", async ({ db, me }) => {
    if (!me) return { user: null };
    const [n] = await db.query("select count(*)::int as unread from eshop.notifications where user_id=$1 and not read", [me.id]);
    return { user: publicUser(me), unread: n.unread };
  }, { public: true }],

  ["POST", "/register", async ({ db, body, ip, setCookie }) => {
    await rateLimit(db, `register:${ip}`, 10, 3600);
    const name = v.str(body.name, "Name", { min: 2, max: 60 });
    const email = v.email(body.email);
    const hash = await hashPassword(v.password(body.password));
    const [user] = await db.query(
      "insert into eshop.users (name, email, password_hash) values ($1,$2,$3) on conflict (email) do nothing returning *", [name, email, hash]);
    if (!user) fail(409, "That email already has an account. Sign in instead.");
    await startSession(db, user.id, setCookie);
    return { user: publicUser(user) };
  }, { public: true }],

  ["POST", "/signin", async ({ db, body, ip, setCookie }) => {
    const email = v.email(body.email);
    await rateLimit(db, `signin:${ip}:${email}`, 8, 900);
    await rateLimit(db, `signin-ip:${ip}`, 40, 900);
    const [user] = await db.query("select * from eshop.users where email=$1 and status='active'", [email]);
    if (!user || !(await verifyPassword(String(body.password || ""), user.password_hash))) fail(401, "Email or password is not right.");
    await db.query("delete from eshop.rate_limits where key=$1", [`signin:${ip}:${email}`]);
    await startSession(db, user.id, setCookie);
    return { user: publicUser(user) };
  }, { public: true }],

  ["POST", "/signout", async ({ db, token, setCookie }) => {
    if (token) await db.query("delete from eshop.sessions where token_hash=$1", [tokenHash(token)]);
    setCookie("", 0);
  }, { public: true }],

  // Reset links are created by store staff, because the shop sends no email.
  ["POST", "/reset/:token", async ({ db, params, body, ip, setCookie }) => {
    await rateLimit(db, `reset:${ip}`, 10, 900);
    const hash = await hashPassword(v.password(body.password));
    const [row] = await db.query("delete from eshop.reset_tokens where token_hash=$1 and expires_at > now() returning user_id", [tokenHash(params.token)]);
    if (!row) fail(404, "That reset link has expired or was already used.");
    await db.query("update eshop.users set password_hash=$2 where id=$1", [row.user_id, hash]);
    await db.query("delete from eshop.sessions where user_id=$1", [row.user_id]);
    await startSession(db, row.user_id, setCookie);
  }, { public: true }],
];
