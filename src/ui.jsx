import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { api, CATEGORIES, money } from "./api.js";
import { useStore } from "./store.jsx";
import { localImage } from "../server/options.js";

const PATHS = {
  bag: "M5 8h14l-1 12H6L5 8Z M9 8V6a3 3 0 0 1 6 0v2",
  heart: "M12 20s-8-4.7-8-10.5A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.5C20 15.3 12 20 12 20Z",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z M20 20l-4-4",
  user: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z M4 21c0-4 4-6 8-6s8 2 8 6",
  moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2Z M10 21h4",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z",
  arrow: "M5 12h14 M13 6l6 6-6 6",
  cube: "M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3Z M4 7.5l8 4.5 8-4.5 M12 12v9",
};
export const Icon = ({ name }) => <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>;

// A product photo: the shop's own copy where it has one, faded in once it has arrived, with a
// plain drawing in its place if it cannot be loaded.
export function Photo({ src, className = "", ...props }) {
  const wanted = localImage(src);
  const [state, setState] = useState({ src: wanted, ready: false, failed: false });
  if (state.src !== wanted) setState({ src: wanted, ready: false, failed: false });
  const ref = useRef(null);
  useEffect(() => { if (ref.current?.complete && ref.current.naturalWidth) setState((s) => ({ ...s, ready: true })); }, [wanted]);
  return <img {...props} ref={ref} decoding="async" className={`photo ${state.ready ? "ready" : ""} ${className}`}
    src={state.failed ? "/photos/placeholder.svg" : wanted}
    onLoad={() => setState((s) => ({ ...s, ready: true }))} onError={() => setState((s) => ({ ...s, failed: true }))} />;
}

// Holds the space of product cards while the catalogue loads, so nothing jumps when it arrives.
export const CardSkeletons = ({ count = 8 }) => (
  <div className="grid" role="status" aria-label="Loading products">
    {Array.from({ length: count }, (_, i) => <div className="card skeleton" key={i}><div className="shot" /><i /><i /><i /><i /></div>)}
  </div>
);

export const Stars = ({ value }) => (
  <span className="stars" role="img" aria-label={`${value} out of 5`}><i style={{ width: `${value * 20}%` }} /></span>
);

export const Rating = ({ product }) => product.reviews
  ? <div className="meta"><Stars value={product.rating} /><span>{product.rating} ({product.reviews})</span></div>
  : <div className="meta"><span>No reviews yet</span></div>;

export const Price = ({ product, big }) => (
  <div className={big ? "buy big" : "buy"}>
    <span className="price">{money(product.price)}</span>
    {product.original && <s>{money(product.original)}</s>}
    {big && product.original && <em>You save {money(product.original - product.price)}</em>}
  </div>
);

function QuickView({ product: p, onClose }) {
  const { add } = useStore();
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return createPortal(
    <dialog ref={ref} className="peek" aria-label={p.name} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="peek-in">
        <button className="icon-btn x" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        <Photo src={p.image} alt={p.name} />
        <div>
          <p className="kicker">{CATEGORIES[p.category]}</p><h2>{p.name}</h2>
          <Rating product={p} />
          <p>{p.description}</p>
          <Price product={p} />
          <div className="actions">
            <button className="btn" disabled={p.stock < 1} onClick={() => add(p.id)}>{p.stock < 1 ? "Out of stock" : "Add to bag"}</button>
            <Link className="btn ghost" to={`/product/${p.id}`} onClick={onClose}>Full details</Link>
          </div>
        </div>
      </div>
    </dialog>, document.body);
}

const Dots = ({ colours }) => (
  <p className="dots">{colours.map((c) => <i key={c.name} style={{ background: c.hex }} />)}<span>{colours.length} colours</span></p>
);

export function ProductCard({ product: p, index = 0 }) {
  const { add, wishlist, toggleWish, compare, toggleCompare } = useStore();
  const [peek, setPeek] = useState(false);
  const off = p.original ? Math.round((1 - p.price / p.original) * 100) : 0;
  return (
    <article className="card reveal" style={{ "--i": index % 4 }}>
      <div className="shot">
        <Link to={`/product/${p.id}`} tabIndex={-1} aria-hidden="true"><Photo src={p.image} alt="" loading="lazy" width="800" height="650" /></Link>
        {off ? <span className="tag sale">{off}% off</span> : p.badge && <span className="tag">{p.badge}</span>}
        <button className="icon-btn save" aria-pressed={wishlist.includes(p.id)} aria-label={`Save ${p.name}`} onClick={() => toggleWish(p.id)}><Icon name="heart" /></button>
        <button className="icon-btn save eye" aria-label={`Quick view ${p.name}`} title="Quick view" onClick={() => setPeek(true)}><Icon name="eye" /></button>
        <button className="quick" disabled={p.stock < 1} onClick={() => add(p.id)}>{p.stock < 1 ? "Out of stock" : "Add to bag"}</button>
      </div>
      <p className="kicker">{CATEGORIES[p.category]}</p>
      <h3><Link to={`/product/${p.id}`}>{p.name}</Link></h3>
      {p.colours.length > 0 && <Dots colours={p.colours} />}
      <p className="desc">{p.description}</p>
      <Rating product={p} />
      <div className="card-foot">
        <Price product={p} />
        <label className="cmp"><input type="checkbox" checked={compare.includes(p.id)} onChange={() => toggleCompare(p.id)} /> Compare</label>
      </div>
      {peek && <QuickView product={p} onClose={() => setPeek(false)} />}
    </article>
  );
}

export const Grid = ({ list, view }) => (
  <div className={view === "list" ? "grid list" : "grid"}>{list.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div>
);

export const Empty = ({ title, text, to = "/shop", label = "Browse products", children }) => (
  <div className="empty">
    <svg viewBox="0 0 120 100" aria-hidden="true"><path d="M25 35h70l-6 55H31Z M45 35v-8a15 15 0 0 1 30 0v8" /></svg>
    <h2>{title}</h2><p>{text}</p>
    {children || (label && <Link className="btn" to={to}>{label}</Link>)}
  </div>
);

export const Loading = ({ label = "Loading" }) => <div className="loading" role="status"><span />{label}</div>;

// Loads from the API and offers a retry. `reload` refreshes without blanking the page.
export function useLoad(path) {
  const [state, setState] = useState({ data: null, error: "" });
  const reload = useCallback(async () => {
    try { setState({ data: await api(path), error: "" }); }
    catch (e) { setState({ data: null, error: e.message }); }
  }, [path]);
  useEffect(() => { setState({ data: null, error: "" }); reload(); }, [reload]);
  return { ...state, reload };
}

export const Load = ({ q, children }) => q.error
  ? <div className="empty"><h2>That did not load</h2><p>{q.error}</p><button className="btn" onClick={q.reload}>Try again</button></div>
  : q.data ? children(q.data) : <Loading />;

// A form that shows the server's message and disables its button while sending.
export function Form({ onSubmit, children, className = "fields", ...rest }) {
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  return (
    <form className={className} aria-busy={busy} {...rest} noValidate onSubmit={async (e) => {
      e.preventDefault();
      if (busy) return;
      const form = e.currentTarget;
      setBusy(true); setMsg(null);
      try {
        const good = await onSubmit(Object.fromEntries(new FormData(form)), form);
        if (good) setMsg({ good: true, text: good });
      } catch (err) { setMsg({ text: err.message }); }
      setBusy(false);
    }}>
      {children}
      {msg && <p className={`msg ${msg.good ? "good" : "bad"}`} role="alert">{msg.text}</p>}
    </form>
  );
}

export const Field = ({ label, className = "", as: As = "input", children, ...props }) => (
  <label className={`field ${className}`}>{label}<As {...props}>{children}</As></label>
);

export function Password({ label, ...props }) {
  const [show, setShow] = useState(false);
  return (
    <label className="field">{label}
      <span className="pw"><input type={show ? "text" : "password"} {...props} />
        <button type="button" className="link" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button></span>
    </label>
  );
}

export function CountUp({ value, format = String }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setN(value);
    let raf, start;
    const step = (t) => {
      start ??= t;
      const k = Math.min(1, (t - start) / 800);
      setN(Math.round(value * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return format(n);
}

// Fades sections and cards in as they reach the screen, including ones added later.
export function useReveal(key) {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current;
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -40px" });
    const watch = () => root.querySelectorAll(".reveal:not(.in)").forEach((el) => io.observe(el));
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(root, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [key]);
  return ref;
}

export const useTitle = (title) => useEffect(() => { document.title = title ? `${title} | E-Shop` : "E-Shop | Electronics, clothing and home goods"; }, [title]);

// Colour choice as real buttons, each naming its colour.
export const Swatches = ({ colours, value, onPick }) => (
  <div className="swatches" role="radiogroup" aria-label="Colour">
    {colours.map((c) => (
      <button key={c.name} type="button" role="radio" aria-checked={c.name === value} onClick={() => onPick(c.name)}>
        <i style={{ background: c.hex }} />{c.name}
      </button>
    ))}
  </div>
);

export const dayName = (date) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

// Pick a delivery day, then a time window. Full windows cannot be chosen.
export function SlotPicker({ method, value, onChange }) {
  const q = useLoad(`/delivery?method=${method}`);
  useEffect(() => {
    if (!q.data) return;
    const ok = q.data.days.find((d) => d.date === value.date)?.slots.some((s) => s.slot === value.slot && s.left);
    if (ok) return;
    const first = q.data.days.find((d) => d.slots.some((s) => s.left));
    onChange(first ? { date: first.date, slot: first.slots.find((s) => s.left).slot } : { date: "", slot: "" });
  }, [q.data]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Load q={q}>{({ days }) => (
      <div className="slots">
        <div className="days" role="radiogroup" aria-label="Delivery day">
          {days.map((d) => {
            const full = !d.slots.some((s) => s.left);
            return <button key={d.date} type="button" role="radio" aria-checked={d.date === value.date} disabled={full}
              onClick={() => onChange({ date: d.date, slot: d.slots.find((s) => s.left).slot })}>{dayName(d.date)}</button>;
          })}
        </div>
        <div className="times" role="radiogroup" aria-label="Delivery time">
          {(days.find((d) => d.date === value.date)?.slots || []).map((s) => (
            <button key={s.slot} type="button" role="radio" aria-checked={s.slot === value.slot} disabled={!s.left} onClick={() => onChange({ date: value.date, slot: s.slot })}>
              {s.slot}<small>{s.left ? (s.left <= 3 ? `${s.left} places left` : "Available") : "Full"}</small>
            </button>
          ))}
        </div>
      </div>
    )}</Load>
  );
}
