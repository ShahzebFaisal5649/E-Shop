// ============================================================
// E-Shop | Centralized App Logic
// Products data, Cart, Wishlist, Auth, Utilities
// ============================================================

// ── Product Catalog ─────────────────────────────────────────
const PRODUCTS = [
  { id: 1,  name: 'Car Phone Holder',         price: 19.99, original: 29.99, category: 'electronics', rating: 4.5, reviews: 128, sold: 342,  description: 'Universal magnetic car mount with 360° rotation and strong grip for all smartphones.',         image: 'images/Car-Phone-Holder.jpg',                    badge: 'Sale',  tags: ['car','phone','holder','mount'] },
  { id: 2,  name: 'Ice Skates',               price: 49.99, original: null,  category: 'sports',      rating: 5.0, reviews: 89,  sold: 210,  description: 'Professional hockey-style ice skates with reinforced ankle support and stainless blades.',     image: 'images/Ice-Skates.jpg',                          badge: null,    tags: ['sports','skating','winter','ice'] },
  { id: 3,  name: 'Phone Lens Kit',           price: 39.99, original: null,  category: 'electronics', rating: 3.5, reviews: 64,  sold: 185,  description: 'Pro 5-in-1 clip-on camera lens set: fisheye, macro, wide-angle, telephoto & CPL.',            image: 'images/Phone-Lenses.jpg',                        badge: null,    tags: ['camera','lens','photography','phone'] },
  { id: 4,  name: 'Portable Blender',         price: 59.99, original: 79.99, category: 'home',        rating: 5.0, reviews: 215, sold: 560,  description: 'USB-C rechargeable mini blender. 6 stainless blades, BPA-free, perfect for smoothies.',        image: 'images/portable-blender.jpg',                    badge: 'Hot',   tags: ['blender','kitchen','smoothie','portable'] },
  { id: 5,  name: 'Scented Candles Set',      price: 19.99, original: null,  category: 'home',        rating: 4.5, reviews: 342, sold: 891,  description: 'Luxury soy-wax aromatherapy candle set. 6 calming scents. 40-hour burn time each.',           image: 'images/Scented-Candles.jpg',                     badge: null,    tags: ['candles','home','decor','aromatherapy'] },
  { id: 6,  name: 'Premium Sweater',          price: 39.99, original: null,  category: 'fashion',     rating: 5.0, reviews: 178, sold: 433,  description: 'Ultra-soft merino wool blend crewneck sweater. Breathable, warm, and timeless style.',         image: 'images/Sweaters.jpg',                            badge: null,    tags: ['sweater','clothing','winter','fashion'] },
  { id: 7,  name: 'Wireless Charger',         price: 29.99, original: null,  category: 'electronics', rating: 5.0, reviews: 456, sold: 1204, description: '15W Qi fast-wireless charging pad. Compatible with all Qi-enabled devices. LED indicator.',    image: 'images/Wireless-Phone-Chargers.jpg',             badge: null,    tags: ['charger','wireless','phone','fast-charge'] },
  { id: 8,  name: 'Yoga Mat Pro',             price: 24.99, original: 34.99, category: 'sports',      rating: 4.0, reviews: 293, sold: 748,  description: 'Extra-thick non-slip eco TPE yoga mat with alignment lines and carrying strap.',               image: 'images/Yoga-Mats.jpg',                           badge: 'Sale',  tags: ['yoga','mat','fitness','sports'] },
  { id: 9,  name: 'WiFi Range Extender',      price: 39.99, original: null,  category: 'electronics', rating: 5.0, reviews: 167, sold: 392,  description: 'Dual-band AC1200 WiFi booster. Extends coverage up to 2500 sq ft. Easy plug-in setup.',       image: 'images/Wifi-Repeater.jpg',                       badge: null,    tags: ['wifi','router','internet','extender'] },
  { id: 10, name: 'Luxury Wrist Watch',       price: 89.99, original: null,  category: 'fashion',     rating: 5.0, reviews: 523, sold: 1089, description: 'Elegant stainless-steel chronograph with sapphire crystal, date display, and leather strap.',   image: 'images/Wrist-Watches.jpg',                       badge: null,    tags: ['watch','fashion','accessories','luxury'] },
  { id: 11, name: 'Noise-Canceling Headphones', price: 149.99, original: 199.99, category: 'electronics', rating: 4.5, reviews: 712, sold: 2341, description: 'Premium ANC over-ear headphones. 30-hr battery, Hi-Res audio, foldable, USB-C charging.', image: 'images/Noise-Canceling Headphones.jpeg',         badge: 'New',   tags: ['headphones','audio','anc','music'] },
  { id: 12, name: 'Designer Doormat',         price: 24.99, original: null,  category: 'home',        rating: 4.0, reviews: 89,  sold: 213,  description: 'Heavy-duty rubber anti-slip doormat with modern geometric pattern. Indoor & outdoor use.',    image: 'images/Doormats.png',                            badge: null,    tags: ['doormat','home','decor','entrance'] },
  { id: 13, name: 'Nail Polish Set',          price: 14.99, original: null,  category: 'beauty',      rating: 4.5, reviews: 234, sold: 678,  description: 'Long-lasting gel-effect nail polish. Set of 12 vivid shades. Chip-resistant, quick-dry.',     image: 'images/Nail-polish.png',                         badge: null,    tags: ['nail','polish','beauty','makeup'] },
  { id: 14, name: 'Smart Fitness Band',       price: 79.99, original: 99.99, category: 'electronics', rating: 4.5, reviews: 389, sold: 934,  description: 'Advanced fitness tracker with heart-rate, SpO2, sleep monitoring, GPS & 7-day battery.',     image: 'https://images.unsplash.com/photo-1575311373937-040b8e1fd5b6?w=400&h=300&fit=crop', badge: 'New', tags: ['smartwatch','fitness','tracker','health'] },
  { id: 15, name: 'Bluetooth Speaker',        price: 49.99, original: null,  category: 'electronics', rating: 5.0, reviews: 621, sold: 1567, description: 'IPX7 waterproof 360° surround speaker. 24-hr playtime, built-in mic, bass booster.',          image: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=400&h=300&fit=crop', badge: null,  tags: ['speaker','bluetooth','audio','portable'] },
  { id: 16, name: 'Laptop Stand',             price: 34.99, original: null,  category: 'electronics', rating: 4.5, reviews: 445, sold: 1123, description: 'Adjustable aluminum ergonomic laptop stand. 6 height levels, foldable, heat dissipation.',      image: 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=400&h=300&fit=crop', badge: null,  tags: ['laptop','stand','desk','ergonomic'] },
  { id: 17, name: 'Polarized Sunglasses',     price: 29.99, original: 49.99, category: 'fashion',     rating: 4.0, reviews: 156, sold: 445,  description: 'UV400 polarized sunglasses with lightweight TR90 frame. Unisex, scratch-resistant lenses.',    image: 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=400&h=300&fit=crop', badge: 'Sale', tags: ['sunglasses','fashion','uv','accessories'] },
  { id: 18, name: 'Travel Backpack 40L',      price: 69.99, original: null,  category: 'fashion',     rating: 5.0, reviews: 334, sold: 789,  description: '40L waterproof hiking backpack. USB charging port, anti-theft pocket, laptop compartment.',   image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400&h=300&fit=crop', badge: null,  tags: ['backpack','travel','bag','outdoor'] },
  { id: 19, name: 'Coffee Maker Pro',         price: 89.99, original: null,  category: 'home',        rating: 4.5, reviews: 278, sold: 634,  description: 'Programmable 12-cup drip coffee maker with thermal carafe, auto-brew, and keep-warm.',        image: 'https://images.unsplash.com/photo-1510017803434-a899398421b3?w=400&h=300&fit=crop', badge: null,  tags: ['coffee','maker','kitchen','brewing'] },
  { id: 20, name: 'Resistance Bands Set',     price: 19.99, original: null,  category: 'sports',      rating: 4.5, reviews: 512, sold: 1432, description: '5-level premium latex resistance bands for full-body strength training. Includes carry bag.',   image: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=400&h=300&fit=crop', badge: null,  tags: ['bands','fitness','workout','sports'] },
];

const CATEGORIES = ['all', 'electronics', 'fashion', 'home', 'sports', 'beauty'];

// ── Storage Keys ─────────────────────────────────────────────
const KEYS = {
  cart:     'eshop_cart',
  wishlist: 'eshop_wishlist',
  user:     'eshop_user',
  users:    'eshop_users',
  orders:   'eshop_orders',
};

// ── Cart Utilities ───────────────────────────────────────────
const Cart = {
  getAll()         { return JSON.parse(localStorage.getItem(KEYS.cart)) || []; },
  save(cart)       { localStorage.setItem(KEYS.cart, JSON.stringify(cart)); Cart.updateBadge(); },
  count()          { return Cart.getAll().reduce((s, i) => s + i.quantity, 0); },

  add(productId, qty = 1) {
    const product = PRODUCTS.find(p => p.id === productId);
    if (!product) return;
    const cart = Cart.getAll();
    const existing = cart.find(i => i.id === productId);
    if (existing) { existing.quantity += qty; }
    else { cart.push({ id: product.id, name: product.name, price: product.price, image: product.image, quantity: qty }); }
    Cart.save(cart);
    Toast.show(`"${product.name}" added to cart!`, 'success');
  },

  remove(productId) {
    const cart = Cart.getAll().filter(i => i.id !== productId);
    Cart.save(cart);
  },

  updateQty(productId, qty) {
    const cart = Cart.getAll();
    const item = cart.find(i => i.id === productId);
    if (item) { item.quantity = Math.max(1, qty); Cart.save(cart); }
  },

  clear() { localStorage.removeItem(KEYS.cart); Cart.updateBadge(); },

  total() { return Cart.getAll().reduce((s, i) => s + i.price * i.quantity, 0); },

  updateBadge() {
    const badge = document.getElementById('cart-badge');
    if (badge) {
      const count = Cart.count();
      badge.textContent = count;
      badge.style.display = count > 0 ? 'inline-flex' : 'none';
    }
  },
};

// ── Wishlist Utilities ───────────────────────────────────────
const Wishlist = {
  getAll()     { return JSON.parse(localStorage.getItem(KEYS.wishlist)) || []; },
  save(list)   { localStorage.setItem(KEYS.wishlist, JSON.stringify(list)); Wishlist.updateBadge(); },
  has(id)      { return Wishlist.getAll().includes(id); },
  count()      { return Wishlist.getAll().length; },

  toggle(productId) {
    const list = Wishlist.getAll();
    const idx  = list.indexOf(productId);
    const product = PRODUCTS.find(p => p.id === productId);
    if (idx === -1) {
      list.push(productId);
      Toast.show(`"${product?.name}" added to wishlist!`, 'info');
    } else {
      list.splice(idx, 1);
      Toast.show(`"${product?.name}" removed from wishlist.`, 'warning');
    }
    Wishlist.save(list);
    return idx === -1;
  },

  updateBadge() {
    const badge = document.getElementById('wishlist-badge');
    if (badge) {
      const count = Wishlist.count();
      badge.textContent = count;
      badge.style.display = count > 0 ? 'inline-flex' : 'none';
    }
  },
};

// ── Auth Utilities ───────────────────────────────────────────
const Auth = {
  getUser()  { return JSON.parse(localStorage.getItem(KEYS.user)); },
  getUsers() { return JSON.parse(localStorage.getItem(KEYS.users)) || []; },
  isLoggedIn() { return !!Auth.getUser(); },

  register(username, email, password) {
    const users = Auth.getUsers();
    if (users.find(u => u.email === email)) return { ok: false, msg: 'Email already registered.' };
    if (users.find(u => u.username === username)) return { ok: false, msg: 'Username already taken.' };
    users.push({ username, email, password, createdAt: Date.now() });
    localStorage.setItem(KEYS.users, JSON.stringify(users));
    return { ok: true };
  },

  login(email, password) {
    const user = Auth.getUsers().find(u => u.email === email && u.password === password);
    if (!user) return { ok: false, msg: 'Invalid email or password.' };
    localStorage.setItem(KEYS.user, JSON.stringify({ username: user.username, email: user.email }));
    return { ok: true, user };
  },

  logout() {
    localStorage.removeItem(KEYS.user);
    window.location.href = 'login.html';
  },

  updateNavAuth() {
    const user = Auth.getUser();
    const loginLinks  = document.querySelectorAll('.nav-login');
    const regLinks    = document.querySelectorAll('.nav-register');
    const userMenus   = document.querySelectorAll('.nav-user');
    const usernames   = document.querySelectorAll('.nav-username');

    if (user) {
      loginLinks.forEach(el  => el.style.display = 'none');
      regLinks.forEach(el    => el.style.display = 'none');
      userMenus.forEach(el   => el.style.display = 'block');
      usernames.forEach(el   => el.textContent = user.username);
    } else {
      loginLinks.forEach(el  => el.style.display = '');
      regLinks.forEach(el    => el.style.display = '');
      userMenus.forEach(el   => el.style.display = 'none');
    }
  },
};

// ── Toast Notifications ──────────────────────────────────────
const Toast = {
  container: null,

  init() {
    if (document.getElementById('toast-container')) return;
    const el = document.createElement('div');
    el.id = 'toast-container';
    el.style.cssText = 'position:fixed;top:80px;right:20px;z-index:99999;display:flex;flex-direction:column;gap:10px;';
    document.body.appendChild(el);
    Toast.container = el;
  },

  show(message, type = 'success') {
    Toast.init();
    const icons = { success: 'fa-circle-check', error: 'fa-circle-xmark', warning: 'fa-triangle-exclamation', info: 'fa-circle-info' };
    const colors = { success: '#16A34A', error: '#DC2626', warning: '#D97706', info: '#1D4ED8' };

    const toast = document.createElement('div');
    toast.style.cssText = `
      background: #fff; color: #111827; padding: 13px 18px; border-radius: 8px;
      border-left: 4px solid ${colors[type]}; box-shadow: 0 4px 16px rgba(0,0,0,0.12);
      display: flex; align-items: center; gap: 12px; min-width: 260px; max-width: 340px;
      animation: slideInRight 0.3s ease; font-size: 0.875rem;
    `;
    toast.innerHTML = `<i class="fas ${icons[type]}" style="color:${colors[type]};font-size:1.1rem;flex-shrink:0;"></i><span>${message}</span>`;
    Toast.container.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = 'slideOutRight 0.3s ease forwards';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  },
};

// ── Star Rating HTML ─────────────────────────────────────────
function renderStars(rating) {
  let html = '';
  for (let i = 1; i <= 5; i++) {
    if (i <= Math.floor(rating))       html += '<i class="fas fa-star"></i>';
    else if (i - rating < 1)           html += '<i class="fas fa-star-half-alt"></i>';
    else                               html += '<i class="far fa-star"></i>';
  }
  return html;
}

// ── Product Card HTML ─────────────────────────────────────────
function renderProductCard(product, extraClass = '') {
  const inWishlist = Wishlist.has(product.id);
  const discount   = product.original ? Math.round((1 - product.price / product.original) * 100) : null;

  return `
    <div class="col-6 col-md-4 col-lg-3 mb-4 product-col ${extraClass}" data-id="${product.id}" data-category="${product.category}" data-price="${product.price}" data-rating="${product.rating}">
      <div class="product-card h-100">
        <div class="product-img-wrap">
          <img src="${product.image}" alt="${product.name}" class="product-img" loading="lazy" onerror="this.src='https://via.placeholder.com/400x300/1a1a2e/6366f1?text=Product'">
          ${product.badge ? `<span class="product-badge badge-${product.badge.toLowerCase()}">${product.badge}</span>` : ''}
          ${discount ? `<span class="product-discount">-${discount}%</span>` : ''}
          <button class="wishlist-btn ${inWishlist ? 'active' : ''}" onclick="toggleWishlist(${product.id}, this)" title="Add to Wishlist">
            <i class="fa${inWishlist ? 's' : 'r'} fa-heart"></i>
          </button>
          <div class="product-overlay">
            <button class="btn btn-light btn-sm quick-view-btn" onclick="openQuickView(${product.id})">
              <i class="fas fa-eye"></i> Quick View
            </button>
          </div>
        </div>
        <div class="product-info">
          <span class="product-category">${product.category}</span>
          <h6 class="product-name">${product.name}</h6>
          <div class="product-rating">
            ${renderStars(product.rating)}
            <span class="review-count">(${product.reviews})</span>
          </div>
          <div class="product-price-row">
            <span class="product-price">$${product.price.toFixed(2)}</span>
            ${product.original ? `<span class="product-original">$${product.original.toFixed(2)}</span>` : ''}
          </div>
          <button class="btn btn-add-cart w-100" onclick="Cart.add(${product.id})">
            <i class="fas fa-shopping-cart"></i> Add to Cart
          </button>
        </div>
      </div>
    </div>
  `;
}

// ── Quick View Modal ─────────────────────────────────────────
function openQuickView(productId) {
  const p = PRODUCTS.find(pr => pr.id === productId);
  if (!p) return;
  const discount = p.original ? Math.round((1 - p.price / p.original) * 100) : null;

  document.getElementById('qv-img').src        = p.image;
  document.getElementById('qv-img').alt        = p.name;
  document.getElementById('qv-name').textContent    = p.name;
  document.getElementById('qv-category').textContent = p.category;
  document.getElementById('qv-stars').innerHTML = renderStars(p.rating);
  document.getElementById('qv-reviews').textContent = `(${p.reviews} reviews)`;
  document.getElementById('qv-desc').textContent    = p.description;
  document.getElementById('qv-price').textContent   = `$${p.price.toFixed(2)}`;
  document.getElementById('qv-original').textContent = p.original ? `$${p.original.toFixed(2)}` : '';
  document.getElementById('qv-original').style.display = p.original ? 'inline' : 'none';
  document.getElementById('qv-discount').textContent = discount ? `-${discount}%` : '';
  document.getElementById('qv-discount').style.display = discount ? 'inline-flex' : 'none';
  document.getElementById('qv-sold').textContent    = `${p.sold}+ sold`;
  document.getElementById('qv-add-cart').onclick    = () => { Cart.add(p.id); };
  document.getElementById('qv-wishlist').onclick    = () => toggleWishlist(p.id, document.getElementById('qv-wishlist'));
  document.getElementById('qv-wishlist').className  = `btn btn-outline-wishlist ${Wishlist.has(p.id) ? 'active' : ''}`;

  const modal = new bootstrap.Modal(document.getElementById('quickViewModal'));
  modal.show();
}

// ── Toggle Wishlist ──────────────────────────────────────────
function toggleWishlist(productId, btn) {
  const added = Wishlist.toggle(productId);
  if (btn) {
    btn.classList.toggle('active', added);
    const icon = btn.querySelector('i');
    if (icon) { icon.className = added ? 'fas fa-heart' : 'far fa-heart'; }
  }
}

// ── Search ───────────────────────────────────────────────────
function searchProducts(query, filters = {}) {
  let results = [...PRODUCTS];
  if (query) {
    const q = query.toLowerCase();
    results = results.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.tags.some(t => t.includes(q))
    );
  }
  if (filters.category && filters.category !== 'all') {
    results = results.filter(p => p.category === filters.category);
  }
  if (filters.priceMin !== undefined) results = results.filter(p => p.price >= filters.priceMin);
  if (filters.priceMax !== undefined) results = results.filter(p => p.price <= filters.priceMax);
  if (filters.sort === 'price-asc')    results.sort((a, b) => a.price - b.price);
  if (filters.sort === 'price-desc')   results.sort((a, b) => b.price - a.price);
  if (filters.sort === 'rating')       results.sort((a, b) => b.rating - a.rating);
  if (filters.sort === 'popular')      results.sort((a, b) => b.sold - a.sold);
  return results;
}

// ── Init on DOMContentLoaded ─────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  Cart.updateBadge();
  Wishlist.updateBadge();
  Auth.updateNavAuth();
  injectQuickViewModal();
  injectToastStyles();
  initBackToTop();
});

// ── Quick View Modal Injection ───────────────────────────────
function injectQuickViewModal() {
  if (document.getElementById('quickViewModal')) return;
  const html = `
    <div class="modal fade" id="quickViewModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-lg modal-dialog-centered">
        <div class="modal-content" style="background:#FFFFFF;border:none;border-radius:16px;box-shadow:0 8px 40px rgba(0,0,0,0.16);">
          <div class="modal-body p-0">
            <button type="button" class="btn-close position-absolute top-0 end-0 m-3" data-bs-dismiss="modal" style="z-index:10;"></button>
            <div class="row g-0">
              <div class="col-md-5">
                <img id="qv-img" src="" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:16px 0 0 16px;min-height:300px;">
              </div>
              <div class="col-md-7 p-4 d-flex flex-column">
                <span id="qv-category" class="text-uppercase" style="font-size:.75rem;color:#1D4ED8;letter-spacing:1px;font-weight:600;"></span>
                <h4 id="qv-name" class="mt-1 mb-2" style="color:#111827;font-weight:700;"></h4>
                <div class="d-flex align-items-center gap-2 mb-2">
                  <span id="qv-stars" style="color:#D97706;"></span>
                  <span id="qv-reviews" style="color:#6B7280;font-size:.85rem;"></span>
                  <span id="qv-sold" class="ms-auto" style="color:#16A34A;font-size:.8rem;font-weight:600;"></span>
                </div>
                <p id="qv-desc" style="color:#6B7280;font-size:.9rem;line-height:1.6;flex:1;"></p>
                <div class="d-flex align-items-center gap-3 mb-4">
                  <span id="qv-price" style="font-size:1.6rem;font-weight:800;color:#111827;"></span>
                  <span id="qv-original" style="font-size:1rem;color:#9CA3AF;text-decoration:line-through;"></span>
                  <span id="qv-discount" class="badge" style="background:#FEF2F2;color:#DC2626;border:1px solid #FECACA;"></span>
                </div>
                <div class="d-flex gap-2">
                  <button id="qv-add-cart" class="btn btn-primary flex-fill" style="background:#1D4ED8;border:none;border-radius:10px;padding:12px;font-weight:600;">
                    <i class="fas fa-shopping-cart me-2"></i>Add to Cart
                  </button>
                  <button id="qv-wishlist" class="btn btn-outline-wishlist" style="border:1px solid #1D4ED8;color:#1D4ED8;border-radius:10px;padding:12px 16px;">
                    <i class="far fa-heart"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
}

// ── Toast CSS Injection ──────────────────────────────────────
function injectToastStyles() {
  if (document.getElementById('toast-styles')) return;
  const style = document.createElement('style');
  style.id = 'toast-styles';
  style.textContent = `
    @keyframes slideInRight { from { transform: translateX(120%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
    @keyframes slideOutRight { from { transform: translateX(0); opacity: 1; } to { transform: translateX(120%); opacity: 0; } }
  `;
  document.head.appendChild(style);
}

// ── Back to Top ──────────────────────────────────────────────
function initBackToTop() {
  const btn = document.getElementById('back-to-top');
  if (!btn) return;
  window.addEventListener('scroll', () => {
    btn.style.display = window.scrollY > 400 ? 'flex' : 'none';
  });
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
}

// ── Format currency ──────────────────────────────────────────
function fmtPrice(n) { return '$' + Number(n).toFixed(2); }

// ── Shared Navbar HTML ────────────────────────────────────────
function getNavbarHTML(activePage = '') {
  const pages = [
    { href: 'index.html',    label: 'Home',     key: 'home' },
    { href: 'products.html', label: 'Products', key: 'products' },
    { href: 'wishlist.html', label: 'Wishlist',  key: 'wishlist' },
    { href: 'contact.html',  label: 'Contact',  key: 'contact' },
  ];
  return pages.map(p => `
    <li class="nav-item">
      <a class="nav-link${activePage === p.key ? ' active' : ''}" href="${p.href}">${p.label}</a>
    </li>
  `).join('');
}
