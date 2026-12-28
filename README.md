# E-Shop

A front-end shop covering the whole journey: search and filters kept in the address bar, product pages with reviews, comparison of up to three products, wishlist, bag with coupons and save for later, three-step checkout, order tracking with cancel, reorder and printable receipts, accounts, and light and dark themes. The home page has a 3D wrist watch (three.js) that shows your local time.

Plain HTML, CSS and JavaScript, no build step. Serve the folder, for example `python -m http.server 8000`, and open `index.html`. The 3D model needs a server, not `file://`.

| File | Purpose |
| --- | --- |
| `app.js` | Catalogue, browser storage, pricing rules, shared header and footer |
| `pages.js` | Logic for each page |
| `watch3d.js` | The 3D watch |
| `styles.css` | All styling |
| `legacy/` | Early scripts from the first version, not used by the site |

It is a demonstration. Accounts, orders and reviews stay in your browser, passwords are stored as salted hashes, no payment is taken, and order tracking is worked out from the time since the order.

Coupons: SAVE10, WELCOME15, ESHOP20.
