// E-Shop: catalogue, browser storage, shared header and footer
const U = id => `https://images.unsplash.com/photo-${id}?w=640&h=520&fit=crop&q=75`;
const P = (id, name, price, original, category, rating, reviews, sold, badge, img, tags, description) =>
  ({ id, name, price, original, category, rating, reviews, sold, badge, image: U(img), tags: tags.split(' '), description });
const PRODUCTS = [
  P(1, 'Car Phone Holder', 19.99, 29.99, 'electronics', 4.5, 128, 342, 'Sale', '1449965408869-eaa3f722e40d', 'car phone holder mount', 'Universal magnetic car mount with 360° rotation and a firm grip for any smartphone.'),
  P(2, 'Ice Skates', 49.99, null, 'sports', 5, 89, 210, null, '1515703407324-5f753afd8be8', 'sports skating winter ice', 'Hockey-style ice skates with reinforced ankle support and stainless blades.'),
  P(3, 'Phone Lens Kit', 39.99, null, 'electronics', 3.5, 64, 185, null, '1516035069371-29a1b244cc32', 'camera lens photography phone', 'Five clip-on lenses: fisheye, macro, wide angle, telephoto and polariser.'),
  P(4, 'Portable Blender', 59.99, 79.99, 'home', 5, 215, 560, 'Hot', '1610970881699-44a5587cabec', 'blender kitchen smoothie portable', 'USB-C rechargeable mini blender with six stainless blades, BPA free.'),
  P(5, 'Scented Candles Set', 19.99, null, 'home', 4.5, 342, 891, null, '1602874801007-bd458bb1b8b6', 'candles home decor aromatherapy', 'Six soy-wax candles in calming scents, around 40 hours of burn each.'),
  P(6, 'Merino Sweater', 39.99, null, 'fashion', 5, 178, 433, null, '1620799140408-edc6dcb6d633', 'sweater clothing winter fashion', 'Soft merino blend crewneck. Breathable, warm and plain in the best way.'),
  P(7, 'Wireless Charger', 29.99, null, 'electronics', 5, 456, 1204, null, '1615526675159-e248c3021d3f', 'charger wireless phone', '15 W Qi charging pad with an LED indicator, for any Qi-enabled device.'),
  P(8, 'Yoga Mat Pro', 24.99, 34.99, 'sports', 4, 293, 748, 'Sale', '1592432678016-e910b452f9a2', 'yoga mat fitness sports', 'Thick non-slip TPE mat with alignment lines and a carrying strap.'),
  P(9, 'Wi-Fi Range Extender', 39.99, null, 'electronics', 5, 167, 392, null, '1606904825846-647eb07f5be2', 'wifi router internet extender', 'Dual-band AC1200 booster that plugs in and pairs in a minute.'),
  P(10, 'Chronograph Wrist Watch', 89.99, null, 'fashion', 5, 523, 1089, null, '1524592094714-0f0654e20314', 'watch fashion accessories', 'Stainless-steel chronograph with sapphire crystal, date display and leather strap.'),
  P(11, 'Noise-Cancelling Headphones', 149.99, 199.99, 'electronics', 4.5, 712, 2341, 'New', '1505740420928-5e560c06d30e', 'headphones audio anc music', 'Over-ear headphones with active noise cancelling and a 30-hour battery.'),
  P(12, 'Woven Door Rug', 24.99, null, 'home', 4, 89, 213, null, '1600166898405-da9535204843', 'doormat rug home decor entrance', 'Hard-wearing anti-slip entrance rug with a geometric border.'),
  P(13, 'Nail Polish Set', 14.99, null, 'beauty', 4.5, 234, 678, null, '1604654894610-df63bc536371', 'nail polish beauty makeup', 'Twelve gel-effect shades that dry quickly and resist chipping.'),
  P(14, 'Smart Fitness Band', 79.99, 99.99, 'electronics', 4.5, 389, 934, 'New', '1575311373937-040b8e1fd5b6', 'smartwatch fitness tracker health', 'Heart rate, SpO2 and sleep tracking with GPS and a 7-day battery.'),
  P(15, 'Bluetooth Speaker', 49.99, null, 'electronics', 5, 621, 1567, null, '1608043152269-423dbba4e7e1', 'speaker bluetooth audio portable', 'IPX7 waterproof speaker with 24 hours of playtime and a built-in microphone.'),
  P(16, 'Laptop Stand', 34.99, null, 'electronics', 4.5, 445, 1123, null, '1623251606108-512c7c4a3507', 'laptop stand desk ergonomic', 'Folding aluminium stand with six height settings.'),
  P(17, 'Polarised Sunglasses', 29.99, 49.99, 'fashion', 4, 156, 445, 'Sale', '1572635196237-14b3f281503f', 'sunglasses fashion uv accessories', 'UV400 polarised lenses in a light TR90 frame.'),
  P(18, 'Travel Backpack 40L', 69.99, null, 'fashion', 5, 334, 789, null, '1553062407-98eeb64c6a62', 'backpack travel bag outdoor', 'Water-resistant 40 litre pack with a laptop sleeve and hidden back pocket.'),
  P(19, 'Coffee Maker Pro', 89.99, null, 'home', 4.5, 278, 634, null, '1608354580875-30bd4168b351', 'coffee maker kitchen brewing', 'Programmable coffee machine with auto-brew and keep-warm.'),
  P(20, 'Resistance Bands Set', 19.99, null, 'sports', 4.5, 512, 1432, null, '1517836357463-d25dfeac3438', 'bands fitness workout sports', 'Five latex bands from light to heavy, with a carry bag.'),
];
const CATEGORIES = { electronics: 'Electronics', fashion: 'Fashion', home: 'Home', sports: 'Sports', beauty: 'Beauty' };
const COUPONS = { SAVE10: 10, WELCOME15: 15, ESHOP20: 20 };
const FREE_FROM = 50, TAX = 0.08;

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const money = n => '$' + Number(n).toFixed(2);
const byId = id => PRODUCTS.find(p => p.id === Number(id));

const paths = {
  bag: '<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  heart: '<path d="M12 20s-8-4.7-8-10.5A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.5C20 15.3 12 20 12 20Z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  truck: '<path d="M2 6h11v10H2zM13 10h5l3 3v3h-8"/><circle cx="6" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  up: '<path d="m6 14 6-6 6 6"/>',
};
const icon = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${paths[n]}</svg>`;

function toast(msg) {
  let box = $('#toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('role', 'status'); document.body.append(box); }
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; box.append(t);
  setTimeout(() => t.remove(), 3200);
}

const Cart = {
  // prices and photos always come from the catalogue, so old saved carts stay correct
  all: () => read('eshop_cart', []).map(i => { const p = byId(i.id); return p && { id: p.id, name: p.name, price: p.price, image: p.image, quantity: Math.min(99, Math.max(1, Math.round(i.quantity) || 1)) }; }).filter(Boolean),
  save(list) { write('eshop_cart', list); badges(); },
  add(id, qty = 1, quiet) {
    const p = byId(id); if (!p) return;
    const list = Cart.all(), row = list.find(i => i.id === p.id);
    if (row) row.quantity = Math.min(99, row.quantity + qty); else list.push({ id: p.id, quantity: qty });
    Cart.save(list);
    if (!quiet) toast(`${p.name} added to your bag`);
  },
  setQty(id, q) { Cart.save(Cart.all().map(i => i.id === id ? { ...i, quantity: q } : i).filter(i => i.quantity > 0)); },
  remove(id) { Cart.save(Cart.all().filter(i => i.id !== id)); },
  count: () => Cart.all().reduce((s, i) => s + i.quantity, 0),
  subtotal: () => Cart.all().reduce((s, i) => s + i.price * i.quantity, 0),
};
function totals(method = 'standard') {
  const subtotal = Cart.subtotal();
  const off = Number(localStorage.getItem('eshop_discount')) || 0;
  const discount = Math.round(subtotal * off) / 100;
  const shipping = method === 'express' ? 9.99 : method === 'overnight' ? 19.99 : subtotal >= FREE_FROM || !subtotal ? 0 : 5.99;
  const tax = Math.round((subtotal - discount) * TAX * 100) / 100;
  return { subtotal, off, discount, shipping, tax, total: subtotal - discount + tax + shipping };
}
const summaryRows = t => `
  <div class="row"><span>Subtotal</span><span>${money(t.subtotal)}</span></div>
  ${t.off ? `<div class="row good"><span>Coupon (${t.off}%)</span><span>-${money(t.discount)}</span></div>` : ''}
  <div class="row"><span>Shipping</span><span>${t.shipping ? money(t.shipping) : 'Free'}</span></div>
  <div class="row"><span>Tax (8%)</span><span>${money(t.tax)}</span></div>
  <div class="row total"><span>Total</span><span>${money(t.total)}</span></div>`;

const Wishlist = {
  all: () => read('eshop_wishlist', []).filter(byId),
  has: id => Wishlist.all().includes(id),
  toggle(id) {
    const list = Wishlist.all(), on = !list.includes(id);
    write('eshop_wishlist', on ? [...list, id] : list.filter(x => x !== id));
    badges(); toast(`${byId(id).name} ${on ? 'saved to' : 'removed from'} your wishlist`);
    return on;
  },
};
const Compare = {
  all: () => read('eshop_compare', []).filter(byId),
  toggle(id) {
    let list = Compare.all();
    if (list.includes(id)) list = list.filter(x => x !== id);
    else if (list.length >= 3) { toast('You can compare three products at a time'); return false; }
    else list.push(id);
    write('eshop_compare', list); compareBar();
    return list.includes(id);
  },
};

// passwords are stored as salted SHA-256, never as typed
const hash = async (email, pw) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`eshop:${email.toLowerCase()}:${pw}`))), b => b.toString(16).padStart(2, '0')).join('');
const Auth = {
  user: () => read('eshop_user', null),
  async register(username, email, password) {
    const users = read('eshop_users', []);
    if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) return 'That email is already registered.';
    if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) return 'That username is taken.';
    users.push({ username, email, password: await hash(email, password), createdAt: Date.now() });
    write('eshop_users', users);
    return '';
  },
  async login(email, password) {
    const h = await hash(email, password);
    const u = read('eshop_users', []).find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === h);
    if (!u) return 'Email or password is not right.';
    write('eshop_user', { username: u.username, email: u.email });
    return '';
  },
  logout() { localStorage.removeItem('eshop_user'); location.href = 'login.html'; },
};
// accounts created by the first version stored the password as typed
(async () => {
  const users = read('eshop_users', []); let changed = false;
  for (const u of users) if (!/^[0-9a-f]{64}$/.test(u.password)) { u.password = await hash(u.email, u.password); changed = true; }
  if (changed) write('eshop_users', users);
})();

const stars = r => `<span class="stars" role="img" aria-label="${r} out of 5"><i style="width:${r * 20}%"></i></span>`;
function card(p) {
  const off = p.original ? Math.round((1 - p.price / p.original) * 100) : 0;
  return `<article class="card">
    <div class="shot">
      <a href="product.html?id=${p.id}" tabindex="-1" aria-hidden="true"><img src="${p.image}" alt="" loading="lazy" width="640" height="520"></a>
      ${off ? `<span class="tag sale">-${off}%</span>` : p.badge ? `<span class="tag">${p.badge}</span>` : ''}
      <button class="icon-btn save" data-wish="${p.id}" aria-pressed="${Wishlist.has(p.id)}" aria-label="Save ${p.name}">${icon('heart')}</button>
      <button class="peek" data-peek="${p.id}">Quick view</button>
    </div>
    <p class="kicker">${CATEGORIES[p.category]}</p>
    <h3><a href="product.html?id=${p.id}">${p.name}</a></h3>
    <p class="desc">${p.description}</p>
    <div class="meta">${stars(p.rating)}<span>${p.reviews}</span></div>
    <div class="buy"><span class="price">${money(p.price)}</span>${p.original ? `<s>${money(p.original)}</s>` : ''}</div>
    <div class="actions"><button class="btn small" data-add="${p.id}">Add to bag</button>
      <label class="cmp"><input type="checkbox" data-compare="${p.id}" ${Compare.all().includes(p.id) ? 'checked' : ''}> Compare</label></div>
  </article>`;
}

function badges() {
  for (const [id, n] of [['cart-badge', Cart.count()], ['wish-badge', Wishlist.all().length]]) {
    const b = document.getElementById(id); if (b) { b.textContent = n; b.hidden = !n; }
  }
}
function compareBar() {
  let bar = $('#cmpbar');
  if (document.body.dataset.page === 'compare') return;
  if (!bar) { bar = document.createElement('div'); bar.id = 'cmpbar'; document.body.append(bar); }
  const list = Compare.all();
  bar.hidden = !list.length;
  bar.innerHTML = `<span>${list.length} of 3 selected to compare</span><a class="btn small" href="compare.html">Compare</a><button class="link" data-cmp-clear>Clear</button>`;
}

const NAV = [['index', 'Home'], ['products', 'Shop'], ['wishlist', 'Wishlist'], ['orders', 'Orders'], ['contact', 'Contact']];
function shell() {
  const page = document.body.dataset.page, user = Auth.user();
  const slim = page === 'checkout';
  document.body.insertAdjacentHTML('afterbegin', `
    <a class="skip" href="#main">Skip to content</a>
    <div class="notice">Demonstration shop. Free standard delivery over $${FREE_FROM}. Code SAVE10 takes 10% off.</div>
    <header class="top"><div class="wrap bar">
      <a class="logo" href="index.html">E-Shop</a>
      ${slim ? '<span class="secure">Checkout (demo, no payment is taken)</span><a class="link" href="cart.html">Back to bag</a>' : `
      <nav id="nav" aria-label="Main">${NAV.map(([k, l]) => `<a href="${k}.html" ${k === page ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
      <form class="find" role="search" action="products.html">${icon('search')}<input id="q" name="q" type="search" placeholder="Search products" autocomplete="off" aria-label="Search products"><div id="hits" hidden></div></form>
      <div class="tools">
        ${user ? `<button class="link who" data-logout title="Sign out">${icon('user')}<span>${esc(user.username)}</span><small>Sign out</small></button>`
               : `<a class="link who" href="login.html">${icon('user')}<span>Sign in</span></a>`}
        <button class="icon-btn" data-theme-toggle aria-label="Switch light or dark">${icon('moon')}</button>
        <a class="icon-btn" href="wishlist.html" aria-label="Wishlist">${icon('heart')}<b id="wish-badge"></b></a>
        <a class="icon-btn" href="cart.html" aria-label="Shopping bag">${icon('bag')}<b id="cart-badge"></b></a>
        <button class="icon-btn menu" aria-label="Menu" aria-expanded="false" aria-controls="nav">${icon('menu')}</button>
      </div>`}
    </div></header>`);
  document.body.insertAdjacentHTML('beforeend', `
    <footer class="foot"><div class="wrap cols">
      <div><p class="logo">E-Shop</p><p>Electronics, clothing, home, sport and beauty. A front-end demonstration: nothing is sold and your data stays in this browser.</p></div>
      <div><h2>Shop</h2><a href="products.html">All products</a>${Object.entries(CATEGORIES).map(([k, v]) => `<a href="products.html?cat=${k}">${v}</a>`).join('')}</div>
      <div><h2>Your account</h2><a href="login.html">Sign in</a><a href="register.html">Create account</a><a href="cart.html">Bag</a><a href="wishlist.html">Wishlist</a><a href="orders.html">Orders</a></div>
      <div><h2>Help</h2><a href="contact.html">Contact</a><a href="contact.html#faq">Shipping and returns</a><a href="contact.html#privacy">Privacy and terms</a><a href="compare.html">Compare products</a></div>
    </div></footer>
    <button class="icon-btn totop" aria-label="Back to top" hidden>${icon('up')}</button>
    <dialog id="peek"></dialog>`);

  $('.menu')?.addEventListener('click', e => { const open = $('#nav').classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', open); });
  const q = $('#q'), hits = $('#hits');
  q?.addEventListener('input', () => {
    const list = search(q.value).slice(0, 6);
    hits.hidden = !q.value.trim();
    hits.innerHTML = list.map(p => `<a href="product.html?id=${p.id}"><img src="${p.image}" alt=""><span>${p.name}<b>${money(p.price)}</b></span></a>`).join('') || '<p>Nothing matches that.</p>';
  });
  document.addEventListener('click', e => { if (hits && !e.target.closest('.find')) hits.hidden = true; });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && q && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); }
    if (e.key === 'Escape' && hits) hits.hidden = true;
  });
  const top = $('.totop');
  addEventListener('scroll', () => top.hidden = scrollY < 500, { passive: true });
  top.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
  badges(); compareBar();
}
function search(text) {
  const q = String(text).trim().toLowerCase();
  return q ? PRODUCTS.filter(p => (p.name + ' ' + p.description + ' ' + p.category + ' ' + p.tags.join(' ')).toLowerCase().includes(q)) : [];
}
function quickView(id) {
  const p = byId(id), d = $('#peek');
  d.innerHTML = `<button class="icon-btn x" data-close aria-label="Close">${icon('close')}</button>
    <img src="${p.image}" alt="${p.name}">
    <div><p class="kicker">${CATEGORIES[p.category]}</p><h2>${p.name}</h2><div class="meta">${stars(p.rating)}<span>${p.reviews} ratings, ${p.sold} sold</span></div>
    <p>${p.description}</p><div class="buy"><span class="price">${money(p.price)}</span>${p.original ? `<s>${money(p.original)}</s>` : ''}</div>
    <div class="actions"><button class="btn" data-add="${p.id}">Add to bag</button><a class="btn ghost" href="product.html?id=${p.id}">Full details</a></div></div>`;
  d.showModal();
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-add],[data-wish],[data-peek],[data-close],[data-logout],[data-theme-toggle],[data-cmp-clear]');
  if (e.target.id === 'peek') e.target.close();
  if (!t) return;
  const d = t.dataset;
  if (d.add) Cart.add(Number(d.add));
  else if (d.wish) { t.setAttribute('aria-pressed', Wishlist.toggle(Number(d.wish))); document.dispatchEvent(new Event('wishlist')); }
  else if (d.peek) quickView(d.peek);
  else if ('close' in d) t.closest('dialog').close();
  else if ('logout' in d) Auth.logout();
  else if ('cmpClear' in d) { write('eshop_compare', []); compareBar(); $$('[data-compare]').forEach(c => c.checked = false); }
  else { const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = n; localStorage.setItem('eshop_theme', n); }
});
document.addEventListener('change', e => { const id = e.target.dataset?.compare; if (id) e.target.checked = Compare.toggle(Number(id)); });
document.documentElement.dataset.theme = localStorage.getItem('eshop_theme') === 'dark' ? 'dark' : 'light';
shell();
