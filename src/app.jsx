import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { api, CATEGORIES, money } from "./api.js";
import { useStore } from "./store.jsx";
import { Icon, Loading, useReveal, Photo } from "./ui.jsx";
import Home from "./pages/home.jsx";
import { Shop, Product, Compare, Wishlist, SharedList } from "./pages/shop.jsx";
import { Bag, Checkout } from "./pages/checkout.jsx";
import { SignIn, Register, Reset, Help, NotFound } from "./pages/other.jsx";
import Account from "./pages/account.jsx";

const Admin = lazy(() => import("./pages/admin.jsx"));

// Addresses from the earlier version of the site keep working.
const OLD = { index: "/", products: "/shop", search: "/shop", cart: "/bag", checkout: "/checkout", login: "/signin", register: "/register", contact: "/help", orders: "/account/orders", wishlist: "/wishlist", compare: "/compare", product: "/product" };

function Legacy() {
  const { pathname, search, hash } = useLocation();
  const name = pathname.slice(1, -5);
  const id = new URLSearchParams(search).get("id");
  if (!OLD[name]) return <NotFound />;
  if (name === "product") return <Navigate replace to={`/product/${id || 0}`} />;
  return <Navigate replace to={OLD[name] + search + hash} />;
}

function Palette({ onClose }) {
  const { products, user } = useStore();
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const go = useNavigate();
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  const pages = [
    ["Shop all products", "/shop"], ["Your bag", "/bag"], ["Wishlist", "/wishlist"], ["Compare products", "/compare"],
    ["Your orders", "/account/orders"], ["Help and contact", "/help"], ["Account settings", "/account/settings"],
    ...Object.entries(CATEGORIES).map(([k, v]) => [`${v} department`, `/shop?cat=${k}`]),
    ...(user?.role === "admin" ? [["Store admin", "/admin"], ["Admin: orders", "/admin/orders"], ["Admin: deliveries", "/admin/deliveries"], ["Admin: inventory", "/admin/inventory"], ["Admin: questions", "/admin/questions"], ["Admin: products", "/admin/products"]] : []),
  ];
  const text = q.trim().toLowerCase();
  const found = [
    ...(text ? (products || []).filter((p) => `${p.name} ${p.description} ${p.category} ${p.tags}`.toLowerCase().includes(text)).slice(0, 6) : [])
      .map((p) => ({ to: `/product/${p.id}`, label: p.name, side: money(p.price), image: p.image })),
    ...pages.filter(([label]) => label.toLowerCase().includes(text)).slice(0, text ? 4 : 7).map(([label, to]) => ({ to, label, side: "Page" })),
    ...(text ? [{ to: `/shop?q=${encodeURIComponent(q.trim())}`, label: `Search the shop for "${q.trim()}"`, side: "" }] : []),
  ];
  const pick = (item) => { onClose(); go(item.to); };
  return (
    <dialog ref={ref} className="palette" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="palette-in">
        <label><Icon name="search" /><input autoFocus value={q} placeholder="Search products and pages" aria-label="Search products and pages"
          onChange={(e) => { setQ(e.target.value); setAt(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setAt((at + 1) % found.length); }
            if (e.key === "ArrowUp") { e.preventDefault(); setAt((at - 1 + found.length) % found.length); }
            if (e.key === "Enter" && found[at]) pick(found[at]);
          }} /><kbd>Esc</kbd></label>
        <ul>
          {found.map((f, i) => (
            <li key={f.to + f.label}><button className={i === at ? "on" : ""} onClick={() => pick(f)} onMouseEnter={() => setAt(i)}>
              {f.image ? <Photo src={f.image} alt="" /> : <Icon name="arrow" />}<span>{f.label}</span><small>{f.side}</small></button></li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}

function CompareBar() {
  const { compare, setCompare, byId } = useStore();
  const { pathname } = useLocation();
  const n = compare.filter((id) => byId.has(id)).length;
  if (!n || pathname === "/compare" || pathname.startsWith("/admin") || pathname === "/checkout") return null;
  return (
    <div className="cmpbar"><span>{n} of 3 selected to compare</span>
      <Link className="btn small" to="/compare">Compare</Link><button className="link" onClick={() => setCompare([])}>Clear</button></div>
  );
}

export default function App() {
  const { user, unread, bagCount, wishlist, byId, theme, setTheme, toasts, error, loadProducts } = useStore();
  const { pathname } = useLocation();
  const [palette, setPalette] = useState(false);
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const section = pathname.split("/")[1];
  const ref = useReveal(section);

  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); setMenu(false); }, [pathname]);
  useEffect(() => {
    const key = (e) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") || (e.key === "/" && !typing)) { e.preventDefault(); setPalette(true); }
    };
    const scroll = () => setScrolled(window.scrollY > 500);
    window.addEventListener("keydown", key);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("scroll", scroll); };
  }, []);

  const slim = section === "checkout";
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <div className="notice">Free standard delivery over $50. Pay in cash when your order arrives.</div>
      <header className="top">
        <div className="wrap bar">
          <Link className="logo" to="/">E-Shop</Link>
          {slim ? <><span className="secure">Checkout</span><Link className="link" to="/bag">Back to bag</Link></> : <>
            <nav id="nav" className={menu ? "open" : ""} aria-label="Main">
              <NavLink to="/" end>Home</NavLink>
              <NavLink to="/shop">Shop</NavLink>
              <NavLink to="/account/orders">Orders</NavLink>
              <NavLink to="/help">Help</NavLink>
              {user?.role === "admin" && <NavLink to="/admin">Admin</NavLink>}
            </nav>
            <button className="find" onClick={() => setPalette(true)} aria-label="Search"><Icon name="search" /><span>Search products</span><kbd>Ctrl K</kbd></button>
            <div className="tools">
              <Link className="icon-btn who" to={user ? "/account" : "/signin"} aria-label={user ? "Your account" : "Sign in"}><Icon name="user" /><span>{user ? user.name.split(" ")[0] : "Sign in"}</span></Link>
              {user && <Link className="icon-btn" to="/account/notifications" aria-label={`Notifications, ${unread} unread`}><Icon name="bell" />{unread > 0 && <b>{unread}</b>}</Link>}
              <button className="icon-btn" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Switch light or dark"><Icon name={theme === "dark" ? "sun" : "moon"} /></button>
              <Link className="icon-btn wish" to="/wishlist" aria-label="Wishlist"><Icon name="heart" />{wishlist.some((id) => byId.has(id)) && <b>{wishlist.filter((id) => byId.has(id)).length}</b>}</Link>
              <Link className="icon-btn" to="/bag" aria-label={`Shopping bag, ${bagCount} items`}><Icon name="bag" />{bagCount > 0 && <b key={bagCount}>{bagCount}</b>}</Link>
              <button className="icon-btn menu" aria-label="Menu" aria-expanded={menu} aria-controls="nav" onClick={() => setMenu(!menu)}><Icon name={menu ? "close" : "menu"} /></button>
            </div>
          </>}
        </div>
      </header>
      {error && <div className="wrap banner" role="alert">{error} <button className="link" onClick={loadProducts}>Try again</button></div>}
      <main id="main" ref={ref}>
        <div className="page" key={section === "product" ? pathname : section}>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/shop" element={<Shop />} />
              <Route path="/product/:id" element={<Product />} />
              <Route path="/compare" element={<Compare />} />
              <Route path="/wishlist" element={<Wishlist />} />
              <Route path="/shared/:token" element={<SharedList />} />
              <Route path="/bag" element={<Bag />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/signin" element={<SignIn />} />
              <Route path="/register" element={<Register />} />
              <Route path="/reset/:token" element={<Reset />} />
              <Route path="/help" element={<Help />} />
              <Route path="/account/*" element={<Account />} />
              <Route path="/admin/*" element={<Admin />} />
              <Route path="*" element={<Legacy />} />
            </Routes>
          </Suspense>
        </div>
      </main>
      <footer className="foot">
        <div className="wrap cols">
          <div><p className="logo">E-Shop</p><p>Electronics, clothing, home, sport and beauty, delivered to your door and paid for when it arrives.</p></div>
          <div><h2>Shop</h2><Link to="/shop">All products</Link>{Object.entries(CATEGORIES).map(([k, v]) => <Link key={k} to={`/shop?cat=${k}`}>{v}</Link>)}</div>
          <div><h2>Your account</h2>{user ? <Link to="/account">Overview</Link> : <><Link to="/signin">Sign in</Link><Link to="/register">Create account</Link></>}<Link to="/bag">Bag</Link><Link to="/wishlist">Wishlist</Link><Link to="/account/orders">Orders</Link></div>
          <div><h2>Help</h2><Link to="/help">Contact</Link><Link to="/help#faq">Delivery and returns</Link><Link to="/help#privacy">Privacy and terms</Link><Link to="/help#credits">Photo and 3D credits</Link><Link to="/compare">Compare products</Link></div>
        </div>
      </footer>
      <CompareBar />
      {scrolled && <button className="icon-btn totop" aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><Icon name="arrow" /></button>}
      {palette && <Palette onClose={() => setPalette(false)} />}
      <div className="toasts" role="status">{toasts.map((t) => <div key={t.id} className={t.bad ? "toast bad" : "toast"}>{t.text}</div>)}</div>
    </>
  );
}
