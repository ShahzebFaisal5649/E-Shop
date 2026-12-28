// Page logic, picked by <body data-page>
const main = $('#main');
const grid = list => `<div class="grid">${list.map(card).join('')}</div>`;
const empty = (title, text, href = 'products.html', label = 'Browse products') => `<div class="empty"><h2>${title}</h2><p>${text}</p><a class="btn" href="${href}">${label}</a></div>`;
const recent = skip => read('eshop_recent', []).filter(i => i !== skip).map(byId).filter(Boolean).slice(0, 4);
const recentBlock = skip => { const r = recent(skip); return r.length ? `<section class="wrap sec"><div class="head"><h2>Recently viewed</h2></div>${grid(r)}</section>` : ''; };
const say = (el, text, good) => { el.textContent = text; el.className = 'msg ' + (good ? 'good' : 'bad'); };
const okEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const params = new URLSearchParams(location.search);

const pages = {
  index() {
    const featured = cat => (cat === 'all' ? [...PRODUCTS].sort((a, b) => b.sold - a.sold) : PRODUCTS.filter(p => p.category === cat)).slice(0, 8);
    $('#featured').innerHTML = grid(featured('all'));
    $('#pills').innerHTML = [['all', 'Best sellers'], ...Object.entries(CATEGORIES)].map(([k, v], i) => `<button class="pill" data-cat="${k}" aria-pressed="${!i}">${v}</button>`).join('');
    $('#pills').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; $$('.pill').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#featured').innerHTML = grid(featured(b.dataset.cat)); });
    $('#new').innerHTML = grid(PRODUCTS.filter(p => p.badge === 'New').concat(PRODUCTS.slice(-4)).filter((p, i, a) => a.indexOf(p) === i).slice(0, 4));
    $('#cats').innerHTML = Object.entries(CATEGORIES).map(([k, v]) => { const list = PRODUCTS.filter(p => p.category === k), cover = { electronics: 11, fashion: 18, home: 19, sports: 8, beauty: 13 }[k]; return `<a href="products.html?cat=${k}"><img src="${byId(cover).image}" alt="" loading="lazy"><span>${v}<small>${list.length} ${list.length === 1 ? 'item' : 'items'}</small></span></a>`; }).join('');
    main.insertAdjacentHTML('beforeend', recentBlock());
    $('#news').addEventListener('submit', e => { e.preventDefault(); write('eshop_newsletter', e.target.email.value); e.target.reset(); say($('#news-msg'), 'Saved in this browser. This demo does not send email.', true); });
    // the 3D watch loads only when the hero is on screen
    const stage = $('#stage');
    new IntersectionObserver(([x], io) => { if (!x.isIntersecting) return; io.disconnect(); import('./watch3d.js').then(m => m.mount(stage)).catch(() => stage.classList.add('flat')); }).observe(stage);
  },

  products() {
    const f = $('#filters');
    f.cat.value = CATEGORIES[params.get('cat')] ? params.get('cat') : 'all';
    f.q.value = params.get('q') || '';
    f.max.value = params.get('max') || 200;
    f.rating.value = params.get('rating') || '0';
    $('#sort').value = params.get('sort') || '';
    let view = read('eshop_view', 'grid');
    const counts = k => k === 'all' ? PRODUCTS.length : PRODUCTS.filter(p => p.category === k).length;
    $$('[data-count]').forEach(el => el.textContent = counts(el.dataset.count));
    const apply = () => {
      const q = f.q.value.trim(), cat = f.cat.value, max = +f.max.value, min = +f.rating.value, sort = $('#sort').value;
      let list = (q ? search(q) : PRODUCTS).filter(p => (cat === 'all' || p.category === cat) && p.price <= max && p.rating >= min);
      const by = { 'price-asc': (a, b) => a.price - b.price, 'price-desc': (a, b) => b.price - a.price, rating: (a, b) => b.rating - a.rating, popular: (a, b) => b.sold - a.sold, newest: (a, b) => (b.badge === 'New') - (a.badge === 'New') || b.id - a.id }[sort];
      if (by) list = [...list].sort(by);
      $('#count').textContent = `${list.length} ${list.length === 1 ? 'product' : 'products'}`;
      $('#max-label').textContent = money(max);
      $('#results').innerHTML = list.length ? grid(list) : '<div class="empty"><h2>No products match</h2><p>Try a wider price range or a different word.</p><button class="btn" data-reset>Reset filters</button></div>';
      $('#results .grid')?.classList.toggle('list', view === 'list');
      $$('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view));
      // keep the filters in the address so a search can be shared or bookmarked
      const u = new URLSearchParams(Object.entries({ q, cat: cat === 'all' ? '' : cat, max: max < 200 ? max : '', rating: min || '', sort }).filter(([, v]) => v));
      history.replaceState(null, '', u.size ? '?' + u : location.pathname);
    };
    f.addEventListener('input', apply);
    f.addEventListener('submit', e => e.preventDefault());
    $('#sort').addEventListener('change', apply);
    main.addEventListener('click', e => {
      if (e.target.closest('[data-reset]')) { f.reset(); f.cat.value = 'all'; f.q.value = ''; f.max.value = 200; f.rating.value = '0'; $('#sort').value = ''; apply(); }
      const v = e.target.closest('[data-view]'); if (v) { view = v.dataset.view; write('eshop_view', view); apply(); }
      if (e.target.closest('#show-filters')) f.classList.toggle('open');
    });
    apply();
  },

  product() {
    const p = byId(params.get('id'));
    if (!p) { main.innerHTML = `<section class="wrap sec">${empty('Product not found', 'The link may be old or mistyped.')}</section>`; return; }
    document.title = `${p.name} | E-Shop`;
    write('eshop_recent', [p.id, ...read('eshop_recent', []).filter(i => i !== p.id)].slice(0, 8));
    const reviews = read('eshop_reviews', {});
    const related = PRODUCTS.filter(x => x.category === p.category && x.id !== p.id).concat(PRODUCTS.filter(x => x.category !== p.category)).slice(0, 4);
    main.innerHTML = `<section class="wrap sec">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a> / <a href="products.html?cat=${p.category}">${CATEGORIES[p.category]}</a> / <span>${p.name}</span></nav>
      <div class="pdp">
        <div><div class="media"><img src="${p.image}" alt="${p.name}"></div>
          ${p.id === 10 ? '<button class="link" id="see3d">Turn it around in 3D</button>' : ''}</div>
        <div><p class="kicker">${CATEGORIES[p.category]}</p><h1>${p.name}</h1>
          <div class="meta">${stars(p.rating)}<span>${p.reviews} ratings, ${p.sold} sold</span></div>
          <div class="buy big"><span class="price">${money(p.price)}</span>${p.original ? `<s>${money(p.original)}</s><em>You save ${money(p.original - p.price)}</em>` : ''}</div>
          <p class="lead">${p.description}</p>
          <div class="actions"><div class="qty"><button data-q="-1" aria-label="One fewer">-</button><output id="qty">1</output><button data-q="1" aria-label="One more">+</button></div>
            <button class="btn grow" id="add">Add to bag</button>
            <button class="icon-btn boxed" data-wish="${p.id}" aria-pressed="${Wishlist.has(p.id)}" aria-label="Save to wishlist">${icon('heart')}</button></div>
          <label class="cmp"><input type="checkbox" data-compare="${p.id}" ${Compare.all().includes(p.id) ? 'checked' : ''}> Add to comparison</label>
          <ul class="facts"><li>${p.price >= FREE_FROM ? 'Ships free by standard delivery' : `Standard delivery $5.99, free on orders over $${FREE_FROM}`}</li><li>Express 2 to 3 days, or next business day</li><li>30-day returns on unused items</li></ul>
        </div>
      </div></section>
      <section class="wrap sec two">
        <div><div class="head"><h2>Reviews written here</h2></div><div id="reviews"></div></div>
        <form id="review" class="panel"><h3>Write a review</h3>
          <label>Rating<select name="stars"><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select></label>
          <label>Your review<textarea name="text" rows="4" maxlength="300" required></textarea></label>
          <button class="btn">Post review</button></form>
      </section>
      <section class="wrap sec"><div class="head"><h2>You may also like</h2></div>${grid(related)}</section>${recentBlock(p.id)}`;
    const show = () => $('#reviews').innerHTML = (reviews[p.id] || []).map(r => `<article class="review">${stars(r.stars)}<p>${esc(r.text)}</p><small>${esc(r.who)}, ${esc(r.date)}</small></article>`).join('') || '<p class="muted">No reviews from this browser yet.</p>';
    show();
    let qty = 1;
    $$('[data-q]').forEach(b => b.onclick = () => { qty = Math.min(10, Math.max(1, qty + +b.dataset.q)); $('#qty').textContent = qty; });
    $('#add').onclick = () => Cart.add(p.id, qty);
    $('#see3d')?.addEventListener('click', e => { const box = $('.media'); box.innerHTML = '<div class="stage" id="stage"></div>'; e.target.remove(); import('./watch3d.js').then(m => m.mount($('#stage'))).catch(() => box.innerHTML = `<img src="${p.image}" alt="${p.name}">`); });
    $('#review').onsubmit = e => {
      e.preventDefault(); const text = e.target.text.value.trim(); if (!text) return;
      (reviews[p.id] ||= []).unshift({ stars: +e.target.stars.value, text, who: Auth.user()?.username || 'Guest', date: new Date().toLocaleDateString() });
      write('eshop_reviews', reviews); e.target.reset(); show(); toast('Review posted');
    };
  },

  compare() {
    const render = () => {
      const list = Compare.all().map(byId);
      if (!list.length) { $('#cmp').innerHTML = empty('Nothing to compare yet', 'Tick "Compare" on up to three products.'); return; }
      const best = (f, pick) => pick(...list.map(f));
      const row = (label, cell) => `<tr><th scope="row">${label}</th>${list.map(p => `<td>${cell(p)}</td>`).join('')}</tr>`;
      const mark = (on, text) => on && list.length > 1 ? `<strong class="good">${text}</strong>` : text;
      $('#cmp').innerHTML = `<div class="scroll"><table class="cmp-table">
        ${row('Product', p => `<a href="product.html?id=${p.id}"><img src="${p.image}" alt="">${p.name}</a>`)}
        ${row('Price', p => mark(p.price === best(x => x.price, Math.min), money(p.price)))}
        ${row('Rating', p => mark(p.rating === best(x => x.rating, Math.max), `${p.rating} of 5`))}
        ${row('Sold', p => mark(p.sold === best(x => x.sold, Math.max), p.sold))}
        ${row('Category', p => CATEGORIES[p.category])}
        ${row('About', p => p.description)}
        ${row('', p => `<button class="btn small" data-add="${p.id}">Add to bag</button> <button class="link" data-drop="${p.id}">Remove</button>`)}
      </table></div>`;
    };
    main.addEventListener('click', e => { const d = e.target.closest('[data-drop]'); if (d) { Compare.toggle(+d.dataset.drop); render(); } });
    render();
  },

  wishlist() {
    const render = () => {
      const list = Wishlist.all().map(byId);
      $('#wish').innerHTML = list.length
        ? `<div class="head"><p>${list.length} saved</p><div class="actions"><button class="btn small" id="all">Add all to bag</button><button class="btn small ghost" id="clear">Clear</button></div></div>${grid(list)}`
        : empty('Your wishlist is empty', 'Tap the heart on a product to keep it here.');
      $('#all')?.addEventListener('click', () => { list.forEach(p => Cart.add(p.id, 1, true)); toast(`${list.length} items added to your bag`); });
      $('#clear')?.addEventListener('click', () => { if (confirm('Clear your wishlist?')) { write('eshop_wishlist', []); badges(); render(); } });
    };
    document.addEventListener('wishlist', render);
    render();
  },

  cart() {
    const later = () => read('eshop_later', []).filter(byId);
    const render = () => {
      const list = Cart.all(), t = totals(), saved = later().map(byId);
      const gap = FREE_FROM - t.subtotal;
      $('#bag').innerHTML = !list.length ? empty('Your bag is empty', 'Add something and it will wait for you here.') : `
        <div class="split">
          <div>
            <div class="ship"><p>${gap > 0 ? `Add <b>${money(gap)}</b> more for free standard delivery` : 'Your order ships free by standard delivery'}</p><progress max="${FREE_FROM}" value="${Math.min(FREE_FROM, t.subtotal)}"></progress></div>
            ${list.map(i => `<article class="line"><a href="product.html?id=${i.id}"><img src="${i.image}" alt=""></a>
              <div><h3><a href="product.html?id=${i.id}">${i.name}</a></h3><p>${money(i.price)} each</p>
                <div class="actions"><button class="link" data-later="${i.id}">Save for later</button><button class="link danger" data-remove="${i.id}">Remove</button></div></div>
              <div class="qty"><button data-step="-1" data-id="${i.id}" aria-label="One fewer ${i.name}">-</button><output>${i.quantity}</output><button data-step="1" data-id="${i.id}" aria-label="One more ${i.name}">+</button></div>
              <b>${money(i.price * i.quantity)}</b></article>`).join('')}
            <button class="link danger" data-empty>Empty the bag</button>
          </div>
          <aside class="panel sticky"><h2>Order summary</h2>${summaryRows(t)}
            <form id="coupon" class="inline"><input name="code" placeholder="Coupon code" aria-label="Coupon code"><button class="btn ghost small">Apply</button></form><p id="coupon-msg" class="msg">${t.off ? `${t.off}% coupon applied` : ''}</p>
            <a class="btn wide" href="checkout.html">Checkout</a><a class="link center" href="products.html">Keep shopping</a></aside>
        </div>`;
      $('#later').innerHTML = saved.length ? `<div class="head"><h2>Saved for later</h2></div>${grid(saved)}` : '';
      const have = list.map(i => i.id);
      $('#recs').innerHTML = grid(PRODUCTS.filter(p => !have.includes(p.id)).sort((a, b) => b.sold - a.sold).slice(0, 4));
      $('#coupon')?.addEventListener('submit', e => {
        e.preventDefault(); const code = e.target.code.value.trim().toUpperCase();
        if (!COUPONS[code]) return say($('#coupon-msg'), 'That code is not recognised.');
        localStorage.setItem('eshop_discount', COUPONS[code]); render(); toast(`${code} applied`);
      });
    };
    main.addEventListener('click', e => {
      const t = e.target.closest('[data-step],[data-remove],[data-later],[data-empty],[data-add]'); if (!t) return;
      const d = t.dataset;
      if (d.step) Cart.setQty(+d.id, Math.min(99, Cart.all().find(i => i.id === +d.id).quantity + +d.step));
      else if (d.remove) Cart.remove(+d.remove);
      else if (d.later) { write('eshop_later', [...new Set([+d.later, ...later()])]); Cart.remove(+d.later); }
      else if (d.add) write('eshop_later', later().filter(i => i !== +d.add));
      else { if (!confirm('Remove everything from your bag?')) return; Cart.save([]); }
      setTimeout(render);
    });
    render();
  },

  checkout() {
    if (!Cart.all().length) { $('#co').innerHTML = empty('Your bag is empty', 'There is nothing to check out.'); return; }
    const form = $('#order-form'), user = Auth.user();
    if (user) form.email.value = user.email;
    let step = 1, pay = 'card';
    const method = () => form.shipping.value;
    const paint = () => {
      const t = totals(method());
      $('#sum').innerHTML = Cart.all().map(i => `<div class="row"><span>${i.name} × ${i.quantity}</span><span>${money(i.price * i.quantity)}</span></div>`).join('') + '<hr>' + summaryRows(t);
      const std = totals().shipping; $('#std-cost').textContent = std ? money(std) : 'Free';
    };
    const fail = (el, text) => { say($('#co-msg'), text); el.setAttribute('aria-invalid', 'true'); el.focus(); return false; };
    const luhn = n => [...n].reverse().reduce((s, c, i) => s + (i % 2 ? (c * 2 > 9 ? c * 2 - 9 : c * 2) : +c), 0) % 10 === 0;
    const valid = n => {
      $$('[aria-invalid]', form).forEach(el => el.removeAttribute('aria-invalid')); $('#co-msg').textContent = '';
      if (n === 1) {
        for (const el of $$('[data-step="1"] [required]', form)) if (!el.value.trim()) return fail(el, `Please fill in ${el.closest('label').firstChild.textContent.trim().toLowerCase()}.`);
        if (!okEmail(form.email.value.trim())) return fail(form.email, 'That email address looks wrong.');
      }
      if (n === 2 && pay === 'card') {
        const num = form.card.value.replace(/\s/g, '');
        if (num.length !== 16 || !luhn(num)) return fail(form.card, 'Enter a valid 16-digit test card number.');
        if (!form.holder.value.trim()) return fail(form.holder, 'Enter the name on the card.');
        const m = form.expiry.value.match(/^(0[1-9]|1[0-2])\/(\d\d)$/);
        if (!m || new Date(2000 + +m[2], +m[1], 1) <= new Date()) return fail(form.expiry, 'Enter an expiry date in the future, as MM/YY.');
        if (!/^\d{3,4}$/.test(form.cvv.value)) return fail(form.cvv, 'The security code is 3 or 4 digits.');
      }
      return true;
    };
    const go = n => {
      step = n;
      $$('[data-step]', form).forEach(s => s.hidden = +s.dataset.step !== n);
      $$('.steps li').forEach((li, i) => li.className = i + 1 < n ? 'done' : i + 1 === n ? 'on' : '');
      if (n === 3) $('#review-box').innerHTML = `<p><b>${esc(form.first.value)} ${esc(form.last.value)}</b><br>${esc(form.address.value)}, ${esc(form.city.value)} ${esc(form.zip.value)}<br>${esc(form.email.value)}</p>
        <p>${{ standard: 'Standard delivery, 5 to 7 business days', express: 'Express delivery, 2 to 3 business days', overnight: 'Next business day' }[method()]}<br>${{ card: 'Test card ending ' + form.card.value.slice(-4), paypal: 'PayPal (simulated)', cod: 'Cash on delivery' }[pay]}</p>`;
      scrollTo({ top: 0, behavior: 'smooth' });
    };
    form.addEventListener('click', e => {
      const next = e.target.closest('[data-next]'), back = e.target.closest('[data-back]'), tab = e.target.closest('[data-pay]');
      if (next && valid(step)) go(step + 1);
      if (back) go(step - 1);
      if (tab) { pay = tab.dataset.pay; $$('[data-pay]').forEach(b => b.setAttribute('aria-pressed', b === tab)); $$('[data-panel]').forEach(p => p.hidden = p.dataset.panel !== pay); }
      if (e.target.closest('#test-card')) { $('#co-msg').textContent = ''; form.card.removeAttribute('aria-invalid'); form.card.value = '4242 4242 4242 4242'; form.holder.value ||= `${form.first.value} ${form.last.value}`; form.expiry.value = '12/' + String((new Date().getFullYear() + 3) % 100); form.cvv.value = '123'; }
    });
    form.addEventListener('input', e => {
      const el = e.target;
      if (el.name === 'card') el.value = el.value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})(?=.)/g, '$1 ');
      if (el.name === 'expiry') el.value = el.value.replace(/\D/g, '').slice(0, 4).replace(/(\d\d)(?=\d)/, '$1/');
    });
    form.addEventListener('change', paint);
    form.addEventListener('input', e => { e.target.removeAttribute('aria-invalid'); $('#co-msg').textContent = ''; });
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (step < 3) { if (valid(step)) go(step + 1); return; }
      if (!Cart.all().length) return;
      const t = totals(method()), id = 'ORD-' + Date.now().toString().slice(-8);
      // card details are checked in the page and never stored
      write('eshop_orders', [...read('eshop_orders', []), { id, date: new Date().toLocaleDateString(), items: Cart.all(), total: t.total, shipping: t.shipping, tax: t.tax, discount: t.discount, payment: pay, status: 'Processing', placedAt: Date.now() }]);
      localStorage.removeItem('eshop_discount'); Cart.save([]);
      $('#co').innerHTML = empty('Order placed', `Your order number is ${id}. This is a demonstration, so nothing will be charged or delivered.`, 'orders.html', 'Track this order');
      scrollTo(0, 0);
    });
    paint(); go(1);
  },

  orders() {
    const steps = ['Placed', 'Packed', 'On the way', 'Delivered'];
    const render = () => {
      const orders = read('eshop_orders', []).slice().reverse();
      $('#orders').innerHTML = orders.map(o => {
        const mins = (Date.now() - (o.placedAt || 0)) / 60000, stage = mins > 60 ? 3 : mins > 10 ? 2 : mins > 2 ? 1 : 0;
        const off = o.status === 'Cancelled';
        return `<article class="panel order"><header><div><h2>${esc(o.id)}</h2><p>${esc(o.date)}</p></div><b>${money(o.total)}</b></header>
          ${off ? '<p class="msg bad">Cancelled</p>' : `<ol class="steps">${steps.map((s, i) => `<li class="${i <= stage ? 'done' : ''}">${s}</li>`).join('')}</ol>`}
          <table class="receipt">${o.items.map(i => `<tr><td>${esc(i.name)} × ${Number(i.quantity)}</td><td>${money(i.price * i.quantity)}</td></tr>`).join('')}
          ${o.tax != null ? `<tr><td>Shipping, tax${o.discount ? ' and coupon' : ''}</td><td>${money(o.shipping + o.tax - o.discount)}</td></tr>` : ''}</table>
          <div class="actions"><button class="btn small" data-again="${esc(o.id)}">Order again</button><button class="btn small ghost" data-print>Print receipt</button>
          ${!off && stage < 2 ? `<button class="link danger" data-cancel="${esc(o.id)}">Cancel order</button>` : ''}</div></article>`;
      }).join('') || empty('No orders yet', 'Orders you place in this browser appear here.');
    };
    main.addEventListener('click', e => {
      const t = e.target.closest('[data-again],[data-print],[data-cancel]'); if (!t) return;
      const orders = read('eshop_orders', []);
      if ('print' in t.dataset) { const a = t.closest('.order'); a.classList.add('printing'); print(); a.classList.remove('printing'); }
      else if (t.dataset.cancel) { if (!confirm('Cancel this order?')) return; orders.find(o => o.id === t.dataset.cancel).status = 'Cancelled'; write('eshop_orders', orders); render(); }
      else { orders.find(o => o.id === t.dataset.again).items.forEach(i => Cart.add(i.id, i.quantity, true)); location.href = 'cart.html'; }
    });
    render();
    setInterval(render, 60000); // the stage is worked out from the time since the order; this demo has no courier
  },

  contact() {
    const form = $('#contact');
    form.message.addEventListener('input', () => $('#chars').textContent = form.message.value.length);
    form.addEventListener('submit', e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(form)), m = $('#contact-msg');
      if (!d.first.trim() || !d.last.trim() || !d.subject || !d.message.trim()) return say(m, 'Please fill in every field marked with *.');
      if (!okEmail(d.email.trim())) return say(m, 'That email address looks wrong.');
      if (d.message.trim().length < 20) return say(m, 'The message needs at least 20 characters.');
      write('eshop_messages', [...read('eshop_messages', []), { ...d, at: Date.now() }]);
      form.reset(); $('#chars').textContent = 0;
      say(m, `Thank you, ${d.first.trim()}. Your message is saved in this browser; the demo does not send it anywhere.`, true);
    });
  },

  login() {
    if (Auth.user()) { location.href = 'products.html'; return; }
    const form = $('#login');
    form.email.value = localStorage.getItem('eshop_remember') || ''; form.remember.checked = !!form.email.value;
    const done = err => { if (err) return say($('#auth-msg'), err); say($('#auth-msg'), 'Signed in.', true); location.href = 'products.html'; };
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!form.email.value.trim() || !form.password.value) return say($('#auth-msg'), 'Enter your email and password.');
      form.remember.checked ? localStorage.setItem('eshop_remember', form.email.value.trim()) : localStorage.removeItem('eshop_remember');
      done(await Auth.login(form.email.value.trim(), form.password.value));
    });
    $('#demo').onclick = async () => { await Auth.register('DemoUser', 'demo@eshop.com', 'demo1234'); done(await Auth.login('demo@eshop.com', 'demo1234')); };
  },

  register() {
    if (Auth.user()) { location.href = 'products.html'; return; }
    const form = $('#register');
    form.password.addEventListener('input', () => {
      const v = form.password.value, s = [v.length >= 8, /[A-Z]/.test(v), /\d/.test(v), /[\W_]/.test(v)].filter(Boolean).length;
      $('#strength').value = s; $('#strength-label').textContent = v ? ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'][s] : '';
    });
    form.addEventListener('submit', async e => {
      e.preventDefault(); const m = $('#auth-msg'), name = form.username.value.trim(), email = form.email.value.trim(), pw = form.password.value;
      if (name.length < 3) return say(m, 'The username needs at least 3 characters.');
      if (!okEmail(email)) return say(m, 'That email address looks wrong.');
      if (pw.length < 8) return say(m, 'The password needs at least 8 characters.');
      if (pw !== form.confirm.value) return say(m, 'The two passwords do not match.');
      if (!form.terms.checked) return say(m, 'Please accept the terms.');
      const err = await Auth.register(name, email, pw);
      if (err) return say(m, err);
      say(m, 'Account created. Taking you to sign in.', true); setTimeout(() => location.href = 'login.html', 900);
    });
  },
};
pages[document.body.dataset.page]?.();
document.addEventListener('click', e => { const t = e.target.closest('[data-show]'); if (!t) return; const i = t.parentElement.querySelector('input'); i.type = i.type === 'password' ? 'text' : 'password'; t.textContent = i.type === 'password' ? 'Show' : 'Hide'; });
