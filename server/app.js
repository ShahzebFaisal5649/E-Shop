// A small router over plain request and response objects, shared by Vercel, local dev and tests.
import { getDb } from "./db.js";
import { HttpError, tokenHash } from "./lib.js";
import auth from "./routes/auth.js";
import shop from "./routes/shop.js";
import orders from "./routes/orders.js";
import account from "./routes/account.js";
import admin from "./routes/admin.js";
import extras from "./routes/extras.js";

const routes = [auth, shop, orders, account, admin, extras].flat().map(([method, path, handler, opts = {}]) => ({
  method, handler, public: !!opts.public, admin: path.startsWith("/admin"),
  keys: [...path.matchAll(/:(\w+)/g)].map((m) => m[1]),
  regex: new RegExp(`^${path.replace(/:\w+/g, "([^/]+)")}$`),
}));

const COOKIE = "shop_session";
const readCookie = (header = "") => header.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) || "";

const reply = (status, data, headers = {}) => ({
  status, body: JSON.stringify(data),
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
});

export async function handle({ method, path, query = {}, headers = {}, body = {}, ip = "local" }, db) {
  const cookies = [];
  const secure = headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
  try {
    let route, match;
    for (const r of routes) {
      if (r.method === method && (match = r.regex.exec(path))) { route = r; break; }
    }
    if (!route) return reply(404, { error: "Not found." });
    // Cross-site forms cannot set this header, which blocks request forgery.
    if (method !== "GET" && headers["x-requested-with"] !== "eshop") return reply(403, { error: "Request blocked." });

    db ??= await getDb();
    if (!db) return reply(503, { error: "The shop is not available yet because its database is not connected.", code: "no_database" });

    const token = readCookie(headers.cookie);
    let me = null;
    if (token) {
      [me = null] = await db.query(
        `select u.* from eshop.sessions s join eshop.users u on u.id=s.user_id
         where s.token_hash=$1 and s.expires_at > now() and u.status='active'`, [tokenHash(token)]);
    }
    if (!route.public && !me) return reply(401, { error: "Sign in to continue." });
    if (route.admin && me.role !== "admin") return reply(403, { error: "Only store staff can do that." });

    const params = Object.fromEntries(route.keys.map((k, i) => [k, match[i + 1]]));
    const out = await route.handler({
      db, me, token, ip, params, query, body: body && typeof body === "object" ? body : {},
      setCookie: (value, maxAge) => cookies.push(`${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`),
    });
    return reply(200, out ?? { ok: true }, cookies.length ? { "Set-Cookie": cookies.at(-1) } : {});
  } catch (e) {
    if (e instanceof HttpError) return reply(e.status, { error: e.message });
    console.error("API error:", e.message);
    return reply(500, { error: "Something went wrong on our side. Please try again." });
  }
}

// Node's http request and response, as used by Vercel and the local servers.
export async function nodeHandler(req, res) {
  const url = new URL(req.url, "http://x");
  const query = Object.fromEntries(url.searchParams);
  const path = `/${(query.path ?? url.pathname.replace(/^\/api\/?/, "")).replace(/^\/|\/$/g, "")}`;
  delete query.path;
  let body = req.body;
  if (body === undefined && req.method !== "GET") {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 100 * 1024) { res.statusCode = 413; return res.end('{"error":"That request is too large."}'); }
      chunks.push(chunk);
    }
    body = Buffer.concat(chunks).toString();
  }
  if (typeof body === "string") {
    try { body = body ? JSON.parse(body) : {}; } catch { body = {}; }
  }
  const forwarded = String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  const out = await handle({ method: req.method, path, query, headers: req.headers, body, ip: forwarded || req.socket?.remoteAddress || "local" });
  res.statusCode = out.status;
  for (const [k, value] of Object.entries(out.headers)) res.setHeader(k, value);
  res.end(out.body);
}
