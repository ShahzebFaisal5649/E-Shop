// Fixes and features layered on app.js
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // product photos: the local files were never deployed
  const P = 'https://images.unsplash.com/photo-';
  const photos = { 1: '1449965408869-eaa3f722e40d', 2: '1515703407324-5f753afd8be8', 3: '1516035069371-29a1b244cc32', 4: '1610970881699-44a5587cabec', 5: '1602874801007-bd458bb1b8b6', 6: '1620799140408-edc6dcb6d633', 7: '1615526675159-e248c3021d3f', 8: '1592432678016-e910b452f9a2', 9: '1606904825846-647eb07f5be2', 10: '1523275335684-37898b6baf30', 11: '1505740420928-5e560c06d30e', 12: '1586023492125-27b2c045efd7', 13: '1604654894610-df63bc536371' };
  PRODUCTS.forEach(p => { if (photos[p.id]) p.image = `${P}${photos[p.id]}?w=600&h=450&fit=crop&q=75`; });
  // carts saved earlier still point at the old files
  const cart = Cart.getAll();
  if (cart.length) localStorage.setItem('eshop_cart', JSON.stringify(cart.map(i => ({ ...i, image: PRODUCTS.find(p => p.id === i.id)?.image ?? i.image }))));

  // passwords are stored as salted SHA-256, never as typed
  const hash = async (email, pw) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`eshop:${email.toLowerCase()}:${pw}`))), b => b.toString(16).padStart(2, '0')).join('');
  const oldRegister = Auth.register, oldLogin = Auth.login;
  Auth.register = async (u, email, pw) => oldRegister(u, email, await hash(email, pw));
  Auth.login = async (email, pw) => oldLogin(email, await hash(email, pw));
  // upgrade accounts created before this change
  (async () => { const users = Auth.getUsers(); let changed = false;
    for (const u of users) if (!/^[0-9a-f]{64}$/.test(u.password)) { u.password = await hash(u.email, u.password); changed = true; }
    if (changed) localStorage.setItem('eshop_users', JSON.stringify(users)); })();

  // cards link to a product page
  const card = renderProductCard;
  window.renderProductCard = (p, c) => card(p, c)
    .replace(/<h6 class="product-name">([\s\S]*?)<\/h6>/, `<h6 class="product-name"><a href="product.html?id=${p.id}">$1</a></h6>`);

  const addOld = Cart.add;
  Cart.add = (id, qty) => { addOld(id, qty); document.querySelectorAll('#cart-badge').forEach(b => { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }); };

  const theme = t => { document.documentElement.dataset.theme = t; localStorage.setItem('eshop_theme', t); };
  theme(read('eshop_theme_set', false) ? localStorage.getItem('eshop_theme') : localStorage.getItem('eshop_theme') || 'light');

  window.ShopPlus = { esc, read };

  document.addEventListener('DOMContentLoaded', () => {
    const icons = document.querySelector('.navbar a[href="cart.html"]');
    if (icons) {
      icons.insertAdjacentHTML('beforebegin', '<a href="orders.html" class="nav-icon-btn" title="My orders"><i class="fas fa-truck-fast"></i></a>');
      icons.insertAdjacentHTML('afterend', '<button type="button" class="nav-icon-btn" id="theme-toggle" title="Light or dark" aria-label="Switch light or dark"><i class="fas fa-circle-half-stroke"></i></button>');
      document.getElementById('theme-toggle').onclick = () => theme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    }

    // search: open the product instead of silently adding it to the cart
    const results = document.getElementById('nav-search-results');
    results?.addEventListener('click', e => {
      const item = e.target.closest('.nav-search-item'); if (!item) return;
      e.stopPropagation();
      location.href = `product.html?id=${item.getAttribute('onclick')?.match(/\d+/)?.[0] ?? item.dataset.id}`;
    }, true);

    // hero: real facts instead of invented customer numbers
    const stats = document.querySelectorAll('.hero-stat-value'), labels = document.querySelectorAll('.hero-stat-label');
    if (stats.length === 3) { stats[1].textContent = '5'; labels[1].textContent = 'Categories'; stats[2].textContent = (PRODUCTS.reduce((s, p) => s + p.rating, 0) / PRODUCTS.length).toFixed(1); }

    const hero = document.querySelector('.hero-section');
    if (hero) {
      const line = ['Free delivery over $50', 'Code SAVE10 takes 10% off', 'New arrivals weekly', 'Track every order', '30-day returns'].map(w => `${w} &nbsp;✦&nbsp; `).join('').repeat(3);
      hero.insertAdjacentHTML('afterend', `<div class="fx-ticker" aria-hidden="true"><span>${line}${line}</span></div>`);
      hero.addEventListener('pointermove', e => { if (still) return; const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
        hero.querySelector('.hero-image-float')?.style.setProperty('transform', `perspective(1000px) rotateY(${x * 9}deg) rotateX(${-y * 7}deg)`); });
    }

    const seen = read('eshop_recent', []).map(id => PRODUCTS.find(p => p.id === id)).filter(Boolean);
    const footer = document.querySelector('footer');
    if (footer && seen.length && !/product\.html/.test(location.pathname))
      footer.insertAdjacentHTML('beforebegin', `<section class="section-sm"><div class="container"><h2 class="section-title mb-4">Recently viewed</h2><div class="row">${seen.slice(0, 4).map(p => renderProductCard(p)).join('')}</div></div></section>`);

    if (!still) {
      const io = new IntersectionObserver(list => list.forEach(x => { if (x.isIntersecting) { x.target.classList.add('fx-in'); io.unobserve(x.target); } }), { threshold: .05 });
      const mark = () => document.querySelectorAll('.product-col, .category-card, .stat-card, .testimonial-card, .promo-card').forEach(el => { if (!el.classList.contains('fx-reveal')) { el.classList.add('fx-reveal'); io.observe(el); } });
      mark(); new MutationObserver(mark).observe(document.body, { childList: true, subtree: true });
    }
  });
})();
