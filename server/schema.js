// Every table lives in the "eshop" schema because the database is shared with other apps.
export const SCHEMA_VERSION = 3;

export const SCHEMA = [
  `create table if not exists eshop.meta (id int primary key, version int not null)`,
  `create table if not exists eshop.users (
    id serial primary key, name text not null, email text not null unique, password_hash text not null,
    role text not null default 'customer', status text not null default 'active', phone text not null default '',
    news boolean not null default false, created_at timestamptz not null default now())`,
  `create table if not exists eshop.sessions (
    token_hash text primary key, user_id int not null references eshop.users(id) on delete cascade, expires_at timestamptz not null)`,
  `create table if not exists eshop.reset_tokens (
    token_hash text primary key, user_id int not null references eshop.users(id) on delete cascade, expires_at timestamptz not null)`,
  `create table if not exists eshop.rate_limits (key text primary key, count int not null, reset_at timestamptz not null)`,
  `create table if not exists eshop.products (
    id serial primary key, name text not null, price int not null check (price > 0), original int,
    category text not null, badge text not null default '', image text not null, description text not null,
    tags text not null default '', features text not null default '', model text not null default '',
    stock int not null default 0 check (stock >= 0), active boolean not null default true,
    created_at timestamptz not null default now())`,
  `create table if not exists eshop.cart_items (
    user_id int not null references eshop.users(id) on delete cascade, product_id int not null references eshop.products(id),
    quantity int not null, later boolean not null default false, added_at timestamptz not null default now(),
    primary key (user_id, product_id))`,
  `create table if not exists eshop.wishlist_items (
    user_id int not null references eshop.users(id) on delete cascade, product_id int not null references eshop.products(id),
    added_at timestamptz not null default now(), primary key (user_id, product_id))`,
  `create table if not exists eshop.addresses (
    id serial primary key, user_id int not null references eshop.users(id) on delete cascade, label text not null,
    name text not null, phone text not null, line text not null, city text not null, state text not null default '',
    zip text not null, country text not null, is_default boolean not null default false)`,
  `create table if not exists eshop.coupons (
    code text primary key, percent int not null check (percent between 1 and 90), min_total int not null default 0,
    first_order boolean not null default false, active boolean not null default true, expires_on date)`,
  `create table if not exists eshop.orders (
    id serial primary key, user_id int not null references eshop.users(id), checkout_key text not null,
    status text not null default 'placed', method text not null, coupon text not null default '',
    subtotal int not null, discount int not null, shipping int not null, tax int not null, total int not null,
    name text not null, email text not null, phone text not null, line text not null, city text not null,
    state text not null default '', zip text not null, country text not null, note text not null default '',
    created_at timestamptz not null default now(), delivered_at timestamptz, unique (user_id, checkout_key))`,
  `create table if not exists eshop.order_items (
    id serial primary key, order_id int not null references eshop.orders(id) on delete cascade,
    product_id int not null references eshop.products(id), name text not null, image text not null,
    price int not null, quantity int not null)`,
  `create table if not exists eshop.order_events (
    id serial primary key, order_id int not null references eshop.orders(id) on delete cascade,
    status text not null, note text not null default '', at timestamptz not null default now())`,
  `create table if not exists eshop.returns (
    id serial primary key, order_id int not null unique references eshop.orders(id) on delete cascade,
    reason text not null, status text not null default 'requested', reply text not null default '',
    created_at timestamptz not null default now())`,
  `create table if not exists eshop.reviews (
    id serial primary key, product_id int not null references eshop.products(id), user_id int not null references eshop.users(id),
    stars int not null check (stars between 1 and 5), title text not null default '', body text not null,
    verified boolean not null default false, hidden boolean not null default false,
    created_at timestamptz not null default now(), unique (product_id, user_id))`,
  `create table if not exists eshop.messages (
    id serial primary key, user_id int references eshop.users(id) on delete set null, name text not null, email text not null,
    subject text not null, body text not null, reply text not null default '', status text not null default 'open',
    created_at timestamptz not null default now())`,
  `create table if not exists eshop.notifications (
    id serial primary key, user_id int not null references eshop.users(id) on delete cascade, title text not null,
    body text not null default '', link text not null default '', read boolean not null default false,
    created_at timestamptz not null default now())`,
  `create table if not exists eshop.stock_alerts (
    user_id int not null references eshop.users(id) on delete cascade,
    product_id int not null references eshop.products(id), primary key (user_id, product_id))`,
  // Version 2: colours, delivery booking, questions, the stock ledger and shared wishlists.
  `alter table eshop.cart_items add column if not exists option text not null default ''`,
  `alter table eshop.order_items add column if not exists option text not null default ''`,
  `alter table eshop.orders add column if not exists delivery_date date`,
  `alter table eshop.orders add column if not exists delivery_slot text not null default ''`,
  // Which 3D model this build shows. The older `model` column is left as it was for a shop still on version 1.
  `alter table eshop.products add column if not exists view3d text not null default ''`,
  `create table if not exists eshop.questions (
    id serial primary key, product_id int not null references eshop.products(id), user_id int not null references eshop.users(id),
    body text not null, answer text not null default '', answered_at timestamptz, created_at timestamptz not null default now())`,
  `create table if not exists eshop.stock_moves (
    id serial primary key, product_id int not null references eshop.products(id), change int not null, stock_after int not null,
    reason text not null, user_id int references eshop.users(id) on delete set null, at timestamptz not null default now())`,
  `create table if not exists eshop.wishlist_shares (
    user_id int primary key references eshop.users(id) on delete cascade, token text not null unique,
    created_at timestamptz not null default now())`,
  `create index if not exists questions_product on eshop.questions (product_id)`,
  `create index if not exists stock_moves_product on eshop.stock_moves (product_id, id)`,
  `create index if not exists orders_delivery on eshop.orders (delivery_date)`,
  `create index if not exists orders_user on eshop.orders (user_id)`,
  `create index if not exists order_items_product on eshop.order_items (product_id)`,
  `create index if not exists notifications_user on eshop.notifications (user_id, read)`,
];
