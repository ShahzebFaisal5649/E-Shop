// Postgres access. DATABASE_URL in production; an embedded PGlite for local work and tests.
import { SCHEMA, SCHEMA_VERSION } from "./schema.js";
import { PRODUCTS, COUPONS } from "./catalogue.js";
import { hashPassword } from "./lib.js";
import { photo } from "./catalogue.js";
import { MODEL_NAMES } from "./options.js";

const DATE = 1082, NUMERIC = 1700, INT8 = 20, TIMESTAMPTZ = 1184;
const iso = (v) => new Date(v).toISOString();

async function connectPg(url) {
  const pg = (await import("pg")).default;
  pg.types.setTypeParser(DATE, (v) => v);
  pg.types.setTypeParser(NUMERIC, Number);
  pg.types.setTypeParser(INT8, Number);
  pg.types.setTypeParser(TIMESTAMPTZ, iso);
  const local = /@(localhost|127\.0\.0\.1)/.test(url);
  const pool = new pg.Pool({ connectionString: url, max: 3, ssl: local || /sslmode=/.test(url) ? undefined : { rejectUnauthorized: true } });
  const wrap = (c) => async (sql, params = []) => (await c.query(sql, params)).rows;
  return {
    query: wrap(pool),
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const out = await fn(wrap(client));
        await client.query("commit");
        return out;
      } catch (e) {
        await client.query("rollback");
        throw e;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

export async function connectPglite(dir) {
  // The name is built at run time so the production bundle never includes PGlite.
  const name = ["@electric-sql", "pglite"].join("/");
  const { PGlite } = await import(name);
  const db = new PGlite({ dataDir: dir, parsers: { [DATE]: (v) => v, [NUMERIC]: Number, [INT8]: Number, [TIMESTAMPTZ]: iso } });
  const wrap = (c) => async (sql, params = []) => (await c.query(sql, params)).rows;
  return {
    query: wrap(db),
    tx: (fn) => db.transaction((t) => fn(wrap(t))),
    close: () => db.close(),
  };
}

// A shop opened before version 2: retire the old 3D names, give the two matching products their new
// pictures (only if staff have not changed the photo), and add the products that arrived with them.
async function upgradeCatalogue(q, add) {
  await q(`update eshop.products set model='' where model <> '' and not (model = any($1))`, [MODEL_NAMES]);
  await q("update eshop.products set model='' where model='speaker' and image <> '/products/speaker.jpg'");
  const before = { watch: ["Chronograph Wrist Watch", "1524592094714-0f0654e20314"], sunglasses: ["Polarised Sunglasses", "1572635196237-14b3f281503f"] };
  for (const [model, [name, old]] of Object.entries(before)) {
    const p = PRODUCTS.find((x) => x.name === name);
    await q("update eshop.products set image=$1, model=$2, description=$3, features=$4 where name=$5 and image=$6",
      [p.image, model, p.description, p.features, name, photo(old)]);
    await q("update eshop.products set model='' where name=$1 and model=$2 and image <> $3", [name, model, p.image]);
  }
  // Photos in the first catalogue that did not show the product, or showed another company's brand.
  for (const [name, old] of [["Ice Skates", "1515703407324-5f753afd8be8"], ["Car Phone Holder", "1449965408869-eaa3f722e40d"], ["Bluetooth Speaker", "1608043152269-423dbba4e7e1"],
    ["Travel Backpack 40L", "1553062407-98eeb64c6a62"], ["Coffee Maker Pro", "1608354580875-30bd4168b351"],
    ["Phone Lens Kit", "1516035069371-29a1b244cc32"], ["Resistance Bands Set", "1517836357463-d25dfeac3438"], ["Laptop Stand", "1623251606108-512c7c4a3507"], ["Wi-Fi Range Extender", "1606904825846-647eb07f5be2"]]) {
    const p = PRODUCTS.find((x) => x.name === name);
    await q("update eshop.products set image=$1, description=$2, features=$3 where name=$4 and image=$5", [p.image, p.description, p.features, name, photo(old)]);
  }
  for (const p of PRODUCTS.filter((x) => x.image.startsWith("/products/") && !before[x.model])) {
    const [found] = await q("select 1 as x from eshop.products where name=$1", [p.name]);
    if (!found) await add(p);
  }
}

// Creates or upgrades the schema. Safe to run on every cold start: the version check makes the
// usual case one query, and an advisory lock stops two instances creating tables at once.
export async function migrate(db) {
  const [found] = await db.query("select to_regclass('eshop.meta') is not null as ok");
  if (found.ok) {
    const [row] = await db.query("select version from eshop.meta");
    if (row?.version >= SCHEMA_VERSION) return db;
  }
  await db.tx(async (q) => {
    await q("select pg_advisory_xact_lock(72700231)");
    await q("create schema if not exists eshop");
    for (const statement of SCHEMA) await q(statement);
    const [{ n }] = await q("select count(*)::int as n from eshop.products");
    const add = (p) => q(
      `insert into eshop.products (name, price, original, category, badge, image, model, stock, tags, description, features)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [p.name, p.price, p.original, p.category, p.badge, p.image, p.model, p.stock, p.tags, p.description, p.features]);
    if (!n) {
      for (const p of PRODUCTS) await add(p);
      for (const [code, percent, first] of COUPONS) {
        await q("insert into eshop.coupons (code, percent, first_order) values ($1,$2,$3) on conflict do nothing", [code, percent, first]);
      }
    } else await upgradeCatalogue(q, add);
    await q("insert into eshop.meta (id, version) values (1, $1) on conflict (id) do update set version=excluded.version", [SCHEMA_VERSION]);
  });
  return db;
}

// The store owner's account comes from ADMIN_EMAIL and ADMIN_PASSWORD. If someone had already
// registered that address, the password is replaced and their sessions end, so only the owner gets in.
export async function ensureAdmin(db, email = process.env.ADMIN_EMAIL, password = process.env.ADMIN_PASSWORD) {
  email = String(email || "").trim().toLowerCase();
  if (!email || String(password || "").length < 10) return db;
  const [found] = await db.query("select id, role from eshop.users where email=$1", [email]);
  if (found?.role === "admin") return db;
  const hash = await hashPassword(password);
  if (found) {
    await db.query("update eshop.users set role='admin', password_hash=$2 where id=$1", [found.id, hash]);
    await db.query("delete from eshop.sessions where user_id=$1", [found.id]);
  } else {
    await db.query("insert into eshop.users (name, email, password_hash, role) values ('Store admin', $1, $2, 'admin') on conflict (email) do nothing", [email, hash]);
  }
  return db;
}

let shared;
export function getDb() {
  shared ??= (async () => {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (url) return ensureAdmin(await migrate(await connectPg(url)));
    if (process.env.VERCEL || process.env.NODE_ENV === "production") return null;
    return ensureAdmin(await migrate(await connectPglite(process.env.PGLITE_DIR)));
  })().catch((e) => { shared = undefined; throw e; });
  return shared;
}
