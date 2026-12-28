import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const fail = (status, message) => { throw new HttpError(status, message); };

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password, stored) {
  const [, salt, key] = (stored || "").split("$");
  if (!key) return false;
  const expected = Buffer.from(key, "base64");
  const actual = await scryptAsync(password, Buffer.from(salt, "base64"), expected.length);
  return timingSafeEqual(actual, expected);
}

export const newToken = () => randomBytes(32).toString("base64url");
export const tokenHash = (t) => createHash("sha256").update(t).digest("hex");

export const v = {
  str(value, label, { min = 1, max = 200 } = {}) {
    const s = typeof value === "string" ? value.trim() : "";
    if (s.length < min) fail(400, min > 1 ? `${label} needs at least ${min} characters.` : `${label} is required.`);
    if (s.length > max) fail(400, `${label} is too long (${max} characters at most).`);
    return s;
  },
  opt(value, label, max = 200) { return value == null || value === "" ? "" : v.str(value, label, { max }); },
  email(value) {
    const s = v.str(value, "Email", { max: 120 }).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) fail(400, "Enter a valid email address.");
    return s;
  },
  password(value) {
    if (typeof value !== "string" || value.length < 8) fail(400, "Use a password with at least 8 characters.");
    if (value.length > 128) fail(400, "Password is too long.");
    return value;
  },
  int(value, label, min = 0, max = 1e7) {
    const n = Number(value);
    if (value === "" || value == null || !Number.isInteger(n) || n < min || n > max) fail(400, `${label} must be a whole number between ${min} and ${max}.`);
    return n;
  },
  id(value, label = "Item") {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > 2147483647) fail(404, `${label} was not found.`);
    return n;
  },
  oneOf(value, list, label) {
    if (!list.includes(value)) fail(400, `${label} is not valid.`);
    return value;
  },
};

export async function rateLimit(db, key, limit, seconds) {
  const [row] = await db.query(
    `insert into eshop.rate_limits as r (key, count, reset_at) values ($1, 1, now() + make_interval(secs => $2))
     on conflict (key) do update set
       count = case when r.reset_at < now() then 1 else r.count + 1 end,
       reset_at = case when r.reset_at < now() then excluded.reset_at else r.reset_at end
     returning count`, [key, seconds]);
  if (row.count > limit) fail(429, "Too many attempts. Wait a few minutes and try again.");
}

export const notify = (q, userId, title, body = "", link = "") =>
  q("insert into eshop.notifications (user_id, title, body, link) values ($1,$2,$3,$4)", [userId, title, body, link]);

export const notifyAdmins = (q, title, body, link) =>
  q("insert into eshop.notifications (user_id, title, body, link) select id, $1, $2, $3 from eshop.users where role='admin' and status='active'", [title, body, link]);
