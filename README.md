# E-Shop

An online shop with a storefront, customer accounts and a store admin. Payment is cash on delivery only: the shop never asks for card details and sends no email.

![Home page](docs/screenshots/home.jpg)

Full documentation: [docs/E-Shop-Documentation.pdf](docs/E-Shop-Documentation.pdf)

## What it does

**Shoppers**

- Search (Ctrl K) and filters kept in the address (including on sale and 3D view), removable filter chips, grid or list view
- Product pages with stock, reviews, questions and answers, and a 3D view for 16 products, with colour choices for the watch, sneaker and bench
- Booking a delivery day and time at checkout, moving it until the parcel leaves, and adding it to a calendar (.ics file)
- A four-step photo story from order to doorstep on the home page, showing each order where it is
- Bag with save for later and coupons, saved addresses, order tracking, cancel, reorder, returns, printable receipts
- Wishlist with price-drop notices and a read-only share link
- Comparison of up to three products, in-account notifications, light and dark themes

**Store staff**

- Overview with order value and low stock
- Order fulfilment and returns, with a delivery run sheet for each day
- Products, stock changes with a history, CSV export of orders and inventory
- Customer questions, review moderation, customers and password reset links, coupons, messages

| | |
| --- | --- |
| ![Product in 3D](docs/screenshots/product-3d.jpg) | ![Delivery booking](docs/screenshots/delivery-booking.jpg) |
| ![Order tracking](docs/screenshots/order.jpg) | ![Delivery run](docs/screenshots/delivery-run.jpg) |
| ![Order to doorstep](docs/screenshots/delivery-route.jpg) | ![Home](docs/screenshots/home.jpg) |
| ![Inventory](docs/screenshots/inventory.jpg) | ![Shop](docs/screenshots/shop.jpg) |

## Run it

Node 20 or newer.

```
npm install
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=a-long-password npm run dev
```

Without `DATABASE_URL` the API uses an in-memory PGlite database, which starts empty apart from the catalogue each time (set `PGLITE_DIR` to keep it). `npm run build && npm start` serves the built site.

## Configuration

| Variable | Needed | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | In production | Postgres. All tables are created in the `eshop` schema on first request. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | For the admin area | Creates the store admin (password of 10 characters or more). |
| `PGLITE_DIR` | No | Keeps the local database between runs. |

Without a database in production the API answers 503 and the site says so.

## Tests

```
npm test
```

22 tests run against PGlite, including ordering, stock, delivery booking, questions, wishlist sharing and the upgrade of an existing shop.

## Deployment

The repository is set up for Vercel (`vercel.json`): the site is built by Vite and `api/index.js` serves the API. Set the variables above, then deploy.

A shop created by the earlier version upgrades itself on the first request: new columns and tables are added, the new products are inserted, and replaced photos are only changed where staff had not changed them. The upgrade only adds and repoints, so the earlier site keeps working against the same database: its `model` column is untouched (this version uses `view3d`) and the database holds only full web addresses. This version shows its own copy of each of those pictures (`server/options.js`).

## Layout

| Path | Purpose |
| --- | --- |
| `server/` | API routes, schema, pricing, delivery slots, stock and the opening catalogue |
| `api/index.js` | Vercel entry point |
| `src/` | React app; `src/three/` holds the 3D scenes |
| `public/` | 3D models, textures, studio lighting, product photos and renders, delivery photos |
| `tests/` | API tests against PGlite |
| `legacy/` | Early scripts from the first version, not used by the site |

## Limits

- Cash on delivery only; no card payments and no email.
- Delivery windows are fixed (four a day, eight orders each, business days; public holidays are not skipped).
- Tax is a flat 8% and prices are in US dollars.
- 3D needs WebGL; without it the product photo is shown.
- The home page downloads about 4 MB on a first visit, mostly 3D code, lighting and models, then fetches the other featured models in the background while the page is still.
- Preparing 3D models can pause a slower computer for a moment the first time each one is shown.

## Asset credits

Also listed in the site under Help, "Photo and 3D credits".

| Asset | Author | Licence |
| --- | --- | --- |
| Chronograph Watch, Sunglasses | Darmstadt Graphics Group | CC BY 4.0 |
| Materials Variants Shoe | Shopify | CC BY 4.0 |
| Anisotropy Barn Lamp | Wayfair | CC BY 4.0 |
| Sheen Chair | Wayfair | CC0 |
| Camera_01 | Rajil Jose Macatangay | CC0 |
| alarm_clock_01 | Yann Kervran, James Ray Cock | CC0 |
| Ukulele_01 | Joseph Burgan | CC0 |
| desk_lamp_arm_01 | Yann Kervran, Kuutti Siitonen | CC0 |
| ceramic_vase_01, potted_plant_04 | James Ray Cock | CC0 |
| vintage_binocular | Luke | CC0 |
| chess_set | Riley Queen | CC0 |
| boombox | Thomas Paul Mouilleron | CC0 |
| mid_century_lounge_chair | Kuutti Siitonen | CC0 |
| vintage_electric_kettle | SV Garip | CC0 |
| studio_small_09 HDRI, oak_veneer_01 textures | Poly Haven | CC0 |

The first five models are from the Khronos glTF Sample Assets (maker logos removed, files compressed); the rest are from Poly Haven. Other product photos (`public/photos/`) and the delivery photos (`public/story/`) are used under the [Unsplash licence](https://unsplash.com/license). Delivery photos: [order](https://unsplash.com/photos/q8U1YgBaRQk) by NordWood Themes, [pack](https://unsplash.com/photos/V5XaBkW6PO8) by M. Cooper, [travel](https://unsplash.com/photos/KSQgzzn3dW0) by Maarten van den Heuvel, [doorstep](https://unsplash.com/photos/Kd27X69pYyo) by Vitaly Gariev. Product photo sources are the Unsplash image ids listed in `server/options.js`.
