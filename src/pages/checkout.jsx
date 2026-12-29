import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, COUNTRIES, METHOD, money } from "../api.js";
import { useStore } from "../store.jsx";
import { dayName, Empty, Field, Grid, Loading, SlotPicker, useTitle } from "../ui.jsx";

const Journey = lazy(() => import("../three/scenes.jsx").then((m) => ({ default: m.Journey })));

const savedCode = () => localStorage.getItem("eshop_coupon") || "";

// Totals always come from the server.
function useQuote(lines, method, coupon) {
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState("");
  const key = JSON.stringify([lines.map((l) => [l.id, l.quantity, l.product.price]), method, coupon]);
  useEffect(() => {
    let live = true;
    api("/quote", { items: lines.map((l) => ({ id: l.id, quantity: l.quantity })), method, coupon })
      .then((q) => { if (live) { setQuote(q); setError(""); } })
      .catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return [quote, error];
}

export const Summary = ({ t }) => (
  <>
    <div className="row"><span>Subtotal</span><span>{money(t.subtotal)}</span></div>
    {t.discount > 0 && <div className="row good"><span>Discount {t.coupon && `(${t.coupon})`}</span><span>-{money(t.discount)}</span></div>}
    <div className="row"><span>Delivery</span><span>{t.shipping ? money(t.shipping) : "Free"}</span></div>
    <div className="row"><span>Tax (8%)</span><span>{money(t.tax)}</span></div>
    <div className="row total"><span>Total</span><span>{money(t.total)}</span></div>
  </>
);

export function Bag() {
  useTitle("Your bag");
  const { lines, products, setItem, emptyBag, user } = useStore();
  const list = lines.filter((l) => !l.later), saved = lines.filter((l) => l.later);
  const [coupon, setCoupon] = useState(savedCode);
  const [typed, setTyped] = useState("");
  const [quote, error] = useQuote(list, "standard", coupon);
  const have = lines.map((l) => l.id);
  const often = [...(products || [])].filter((p) => !have.includes(p.id) && p.stock > 0).sort((a, b) => b.sold - a.sold).slice(0, 4);
  const gap = quote ? 5000 - quote.subtotal : 0;
  const apply = (e) => {
    e.preventDefault();
    const code = typed.trim().toUpperCase();
    localStorage.setItem("eshop_coupon", code); setCoupon(code); setTyped("");
  };
  return (
    <>
      <div className="wrap title"><h1>Your bag</h1>{!user && list.length > 0 && <p>Saved on this device. You will be asked to sign in at checkout.</p>}</div>
      <section className="wrap sec">
        {!products || user === undefined ? <Loading /> : !list.length ? <Empty title="Your bag is empty" text="Add something and it will wait for you here." /> : (
          <div className="split">
            <div>
              {quote && <div className="ship"><p>{gap > 0 ? <>Add <b>{money(gap)}</b> more for free standard delivery</> : "Your order ships free by standard delivery"}</p><progress max="5000" value={Math.min(5000, quote.subtotal)} /></div>}
              {list.map(({ id, quantity, option, product: p }) => (
                <article className="line" key={id}>
                  <Link to={`/product/${id}`}><img src={p.image} alt="" /></Link>
                  <div>
                    <h3><Link to={`/product/${id}`}>{p.name}</Link></h3><p>{money(p.price)} each{option && `, ${option}`}</p>
                    {quantity > p.stock && <p className="msg bad">{p.stock ? `Only ${p.stock} left. Lower the quantity.` : "Out of stock. Remove it or save it for later."}</p>}
                    <div className="actions"><button className="link" onClick={() => setItem(id, quantity, true)}>Save for later</button><button className="link danger" onClick={() => setItem(id, 0)}>Remove</button></div>
                  </div>
                  <div className="qty"><button onClick={() => setItem(id, quantity - 1)} aria-label={`One fewer ${p.name}`}>-</button><output>{quantity}</output><button disabled={quantity >= Math.min(20, p.stock)} onClick={() => setItem(id, quantity + 1)} aria-label={`One more ${p.name}`}>+</button></div>
                  <b>{money(p.price * quantity)}</b>
                </article>
              ))}
              <button className="link danger" onClick={() => window.confirm("Remove everything from your bag?") && emptyBag()}>Empty the bag</button>
            </div>
            <aside className="panel sticky">
              <h2>Order summary</h2>
              {quote ? <Summary t={quote} /> : error ? <p className="msg bad">{error}</p> : <Loading />}
              <form className="inline" onSubmit={apply}><input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Coupon code" aria-label="Coupon code" /><button className="btn ghost small" disabled={!typed.trim()}>Apply</button></form>
              {quote?.couponError && <p className="msg bad">{quote.couponError}</p>}
              {quote?.coupon && <p className="msg good">{quote.percent}% off applied. <button className="link" onClick={() => { localStorage.removeItem("eshop_coupon"); setCoupon(""); }}>Remove</button></p>}
              <Link className="btn wide" to="/checkout">Checkout</Link><Link className="link center" to="/shop">Keep shopping</Link>
            </aside>
          </div>
        )}
      </section>
      {saved.length > 0 && (
        <section className="wrap sec">
          <div className="head"><h2>Saved for later</h2></div>
          {saved.map(({ id, quantity, product: p }) => (
            <article className="line later" key={id}>
              <Link to={`/product/${id}`}><img src={p.image} alt="" /></Link>
              <div><h3><Link to={`/product/${id}`}>{p.name}</Link></h3><p>{money(p.price)}{lines.find((l) => l.id === id).option && `, ${lines.find((l) => l.id === id).option}`}</p></div>
              <div className="actions"><button className="btn small" disabled={!p.stock} onClick={() => setItem(id, Math.min(quantity, p.stock), false)}>Move to bag</button><button className="link danger" onClick={() => setItem(id, 0)}>Remove</button></div>
            </article>
          ))}
        </section>
      )}
      {often.length > 0 && <section className="wrap sec"><div className="head"><h2>You might add</h2></div><Grid list={often} /></section>}
    </>
  );
}

const BLANK = { name: "", phone: "", line: "", city: "", state: "", zip: "", country: "United States", note: "" };

export function Checkout() {
  useTitle("Checkout");
  const { lines, user, products, loadBag, loadProducts, refreshMe } = useStore();
  const list = lines.filter((l) => !l.later);
  const go = useNavigate();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(BLANK);
  const [method, setMethod] = useState("standard");
  const [keep, setKeep] = useState(true);
  const [addresses, setAddresses] = useState([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [slot, setSlot] = useState({ date: "", slot: "" });
  const [placed, setPlaced] = useState(null);
  const key = useRef(crypto.randomUUID?.() || String(Math.random()).slice(2) + Date.now());
  const [quote] = useQuote(list, method, savedCode());

  const use = (a) => setForm((f) => ({ ...f, name: a.name, phone: a.phone, line: a.line, city: a.city, state: a.state, zip: a.zip, country: a.country }));
  useEffect(() => {
    if (!user) return;
    setForm((f) => (f.name ? f : { ...f, name: user.name, phone: user.phone }));
    api("/addresses").then(({ addresses: a }) => { setAddresses(a); if (a[0]) { use(a[0]); setKeep(false); } }).catch(() => {});
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (placed) {
    return (
      <section className="wrap sec done">
        <h1>Order placed</h1>
        <p>Your order number is <b>{placed.number}</b>. Have <b>{money(placed.total)}</b> ready in cash for the courier.{placed.date && <> Delivery is booked for <b>{dayName(placed.date)}, {placed.slot}</b>.</>}</p>
        <Suspense fallback={null}><Journey status="placed" number={placed.number} models={placed.models} /></Suspense>
        <div className="actions center"><Link className="btn" to={`/account/orders/${placed.number}`}>Track this order</Link><Link className="btn ghost" to="/shop">Keep shopping</Link></div>
      </section>
    );
  }
  if (user === undefined || !products) return <Loading />;
  if (!list.length) return <section className="wrap sec"><Empty title="Your bag is empty" text="There is nothing to check out." /></section>;
  if (!user) {
    return (
      <section className="wrap sec">
        <Empty title="Sign in to check out" text="Your bag comes with you. An account lets you follow the order and return it.">
          <div className="actions center"><Link className="btn" to="/signin" state={{ from: "/checkout" }}>Sign in</Link><Link className="btn ghost" to="/register" state={{ from: "/checkout" }}>Create account</Link></div>
        </Empty>
      </section>
    );
  }

  const bind = (name) => ({ name, value: form[name], onChange: (e) => { setForm({ ...form, [name]: e.target.value }); setMsg(""); } });
  const check = () => {
    const need = [["name", "your full name"], ["phone", "a phone number"], ["line", "your address"], ["city", "your city"], ["zip", "your postal code"]];
    const missing = need.find(([k]) => !form[k].trim());
    if (missing) { setMsg(`Please enter ${missing[1]}.`); document.querySelector(`[name="${missing[0]}"]`)?.focus(); return false; }
    if (form.phone.trim().length < 6) { setMsg("That phone number looks too short."); return false; }
    return true;
  };
  const next = () => { if (step === 1 && !check()) return; setStep(step + 1); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const place = async () => {
    if (busy || !quote) return;
    setBusy(true); setMsg("");
    try {
      const res = await api("/orders", { ...form, method, coupon: quote.coupon, key: key.current, saveAddress: keep, expectedTotal: quote.total, date: slot.date, slot: slot.slot });
      localStorage.removeItem("eshop_coupon");
      setPlaced({ number: res.number, total: quote.total, ...slot, models: list.map((l) => `${l.product.model}:${l.option}`) });
      window.scrollTo(0, 0);
      await Promise.all([loadBag(), loadProducts(), refreshMe()]);
    } catch (e) {
      setMsg(e.message);
      loadProducts();
    }
    setBusy(false);
  };

  return (
    <>
      <div className="wrap title"><h1>Checkout</h1></div>
      <section className="wrap sec">
        <div className="split">
          <form onSubmit={(e) => { e.preventDefault(); if (step < 3) next(); else place(); }} noValidate>
            <ol className="steps">{["Address", "Delivery", "Review"].map((s, i) => <li key={s} className={i + 1 < step ? "done" : i + 1 === step ? "on" : ""}>{s}</li>)}</ol>
            {msg && <p className="msg bad" role="alert">{msg} {step === 3 && <Link to="/bag">Go to your bag</Link>}</p>}
            {step === 1 && (
              <div className="fields">
                {addresses.length > 0 && <Field label="Use a saved address" as="select" onChange={(e) => { const a = addresses.find((x) => String(x.id) === e.target.value); if (a) use(a); }}>
                  {addresses.map((a) => <option key={a.id} value={a.id}>{a.label}: {a.line}, {a.city}</option>)}
                </Field>}
                <Field label="Full name" className="half" autoComplete="name" {...bind("name")} />
                <Field label="Phone" className="half" type="tel" autoComplete="tel" {...bind("phone")} />
                <Field label="Address" autoComplete="street-address" {...bind("line")} />
                <Field label="City" className="third" autoComplete="address-level2" {...bind("city")} />
                <Field label="State (optional)" className="third" autoComplete="address-level1" {...bind("state")} />
                <Field label="Postal code" className="third" autoComplete="postal-code" {...bind("zip")} />
                <Field label="Country" as="select" {...bind("country")}>{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</Field>
                <label className="check"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> Save this address to my account</label>
                <button className="btn wide">Continue to delivery</button>
              </div>
            )}
            {step === 2 && (
              <div className="fields">
                <fieldset className="options"><legend>Delivery speed</legend>
                  {Object.entries(METHOD).map(([k, [label, time]]) => (
                    <label key={k}><input type="radio" name="method" checked={method === k} onChange={() => setMethod(k)} /><span>{label}<small>{time}</small></span><b>{quote && (quote.options[k] ? money(quote.options[k]) : "Free")}</b></label>
                  ))}
                </fieldset>
                <fieldset><legend>Day and time</legend><SlotPicker method={method} value={slot} onChange={setSlot} /></fieldset>
                <fieldset className="options"><legend>Payment</legend>
                  <label><input type="radio" checked readOnly /><span>Cash on delivery<small>Pay the courier when the parcel arrives. Online payment is not enabled.</small></span></label>
                </fieldset>
                <Field label="Note for the courier (optional)" as="textarea" rows={2} maxLength={300} {...bind("note")} />
                <div className="actions"><button type="button" className="btn ghost" onClick={() => setStep(1)}>Back</button><button className="btn grow">Review order</button></div>
              </div>
            )}
            {step === 3 && (
              <div className="fields">
                <div className="panel">
                  <p><b>{form.name}</b><br />{form.line}, {form.city} {form.zip}<br />{form.country}<br />{form.phone}</p>
                  <p>{METHOD[method][0]}{slot.date && <><br />{dayName(slot.date)}, {slot.slot}</>}<br />Cash on delivery</p>
                </div>
                <div className="actions"><button type="button" className="btn ghost" onClick={() => setStep(2)}>Back</button><button className="btn grow" disabled={busy || !quote}>{busy ? "Placing order" : `Place order${quote ? `, ${money(quote.total)}` : ""}`}</button></div>
              </div>
            )}
          </form>
          <aside className="panel sticky">
            <h2>Your order</h2>
            {list.map((l) => <div className="row" key={l.id}><span>{l.product.name}{l.option && `, ${l.option}`} × {l.quantity}</span><span>{money(l.product.price * l.quantity)}</span></div>)}
            <hr />
            {quote ? <Summary t={quote} /> : <Loading />}
            {quote?.couponError && <p className="msg bad">{quote.couponError}</p>}
            <button type="button" className="link" onClick={() => go("/bag")}>Change bag or coupon</button>
          </aside>
        </div>
      </section>
    </>
  );
}
