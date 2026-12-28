# E-Shop

An online shop with a storefront, customer accounts and a store admin. Payment is cash on delivery only: the shop never asks for card details and sends no email.

**Shoppers**: search (Ctrl K) and filters kept in the address, product pages with stock, reviews and 3D views, comparison of up to three products, wishlist, bag with save for later and coupons, checkout with saved addresses, order tracking, cancel, reorder, returns, printable receipts, in-account notifications and light and dark themes.

**Store staff**: overview with order value and low stock, order fulfilment and returns, product and stock editing, customers and password reset links, coupons, messages and review moderation.

## Run it

```
npm install
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=a-long-password npm run dev
```

Without `DATABASE_URL` the API uses an in-memory PGlite database, which starts empty apart from the catalogue each time (set `PGLITE_DIR` to keep it). `npm test` runs the API tests; `npm run build && npm start` serves the built site.

## Deploy

| Variable | Needed | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Postgres. All tables are created in the `eshop` schema on first request. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | For the admin area | Creates the store admin (password of 10 characters or more). |

Without a database in production the API answers 503 and the site says so.

## Layout

| Path | Purpose |
| --- | --- |
| `server/` | API routes, schema, pricing and the opening catalogue |
| `api/index.js` | Vercel entry point |
| `src/` | React app; `src/three/` holds the 3D models and scenes |
| `tests/` | API tests against PGlite |
| `legacy/` | Early scripts from the first version, not used by the site |
