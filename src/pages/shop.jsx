import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api, CATEGORIES, day, money } from "../api.js";
import { useStore } from "../store.jsx";
import { Empty, Field, Form, Grid, Icon, Load, Loading, Price, Rating, Stars, Swatches, useLoad, useTitle, Photo, CardSkeletons } from "../ui.jsx";
import { colourImage, pickColour } from "../../server/options.js";

const ProductViewer = lazy(() => import("../three/scenes.jsx").then((m) => ({ default: m.ProductViewer })));

export const recent = () => { try { return JSON.parse(localStorage.getItem("eshop_recent")) || []; } catch { return []; } };

const SORTS = {
  "": null,
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  rating: (a, b) => b.rating - a.rating || b.reviews - a.reviews,
  popular: (a, b) => b.sold - a.sold,
  newest: (a, b) => (b.badge === "New") - (a.badge === "New") || b.id - a.id,
};

export function Shop() {
  useTitle("Shop");
  const { products } = useStore();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState(() => localStorage.getItem("eshop_view") || "grid");
  const [open, setOpen] = useState(false);
  const all = products || [];
  const top = Math.max(200, ...all.map((p) => Math.ceil(p.price / 500) * 5));
  const q = params.get("q") || "", cat = CATEGORIES[params.get("cat")] ? params.get("cat") : "all";
  const max = +params.get("max") || top, rating = +params.get("rating") || 0, sort = params.get("sort") || "", stock = !!params.get("stock"), sale = !!params.get("sale"), three = !!params.get("3d");
  // The filters live in the address so a search can be shared or bookmarked.
  const set = (key, value) => setParams((p) => {
    const next = new URLSearchParams(p);
    if (!value || value === "all" || value === "0") next.delete(key); else next.set(key, value);
    return next;
  }, { replace: true });

  const text = q.trim().toLowerCase();
  let list = all.filter((p) => (!text || `${p.name} ${p.description} ${p.category} ${p.tags}`.toLowerCase().includes(text))
    && (cat === "all" || p.category === cat) && p.price <= max * 100 && p.rating >= rating && (!stock || p.stock > 0) && (!sale || p.original > p.price) && (!three || !!p.model));
  // Each filter in use, so it can be seen and taken off without opening the panel.
  const chips = [
    q && ["q", `"${q}"`], cat !== "all" && ["cat", CATEGORIES[cat]], max < top && ["max", `Up to ${money(max * 100)}`],
    rating > 0 && ["rating", rating === 5 ? "5 stars" : `${rating} stars and up`],
    stock && ["stock", "In stock"], sale && ["sale", "On sale"], three && ["3d", "3D view"],
  ].filter(Boolean);
  if (SORTS[sort]) list = [...list].sort(SORTS[sort]);

  return (
    <>
      <div className="wrap title"><h1>{cat === "all" ? "All products" : CATEGORIES[cat]}</h1><p>Filter by department, price and rating. The address keeps your choices.</p></div>
      <section className="wrap shop">
        <aside>
          <button className="btn ghost wide show-filters" aria-expanded={open} onClick={() => setOpen(!open)}>Filters</button>
          <form className={open ? "filters open" : "filters"} onSubmit={(e) => e.preventDefault()}>
            <label className="field">Search<input type="search" value={q} placeholder="e.g. headphones" onChange={(e) => set("q", e.target.value)} /></label>
            <fieldset><legend>Department</legend>
              {[["all", "All"], ...Object.entries(CATEGORIES)].map(([k, v]) => (
                <label key={k}><input type="radio" name="cat" checked={cat === k} onChange={() => set("cat", k)} /><span>{v}</span><small>{k === "all" ? all.length : all.filter((p) => p.category === k).length}</small></label>
              ))}
            </fieldset>
            <fieldset><legend>Price up to <b>{money(max * 100)}</b></legend><input type="range" min="15" max={top} step="5" value={max} aria-label="Maximum price" onChange={(e) => set("max", +e.target.value === top ? "" : e.target.value)} /></fieldset>
            <fieldset><legend>Rating</legend>
              {[[0, "Any"], [3, "3 and up"], [4, "4 and up"], [5, "5 only"]].map(([v, l]) => (
                <label key={v}><input type="radio" name="rating" checked={rating === v} onChange={() => set("rating", String(v))} /><span>{l}</span></label>
              ))}
            </fieldset>
            <label className="check"><input type="checkbox" checked={stock} onChange={(e) => set("stock", e.target.checked ? "1" : "")} /> In stock only</label>
            <label className="check"><input type="checkbox" checked={sale} onChange={(e) => set("sale", e.target.checked ? "1" : "")} /> On sale</label>
            <label className="check"><input type="checkbox" checked={three} onChange={(e) => set("3d", e.target.checked ? "1" : "")} /> Has a 3D view</label>
            <button type="button" className="link" onClick={() => setParams({}, { replace: true })}>Reset filters</button>
          </form>
        </aside>
        <div>
          <div className="head">
            <p aria-live="polite">{list.length} {list.length === 1 ? "product" : "products"}</p>
            <div className="actions">
              <select value={sort} aria-label="Sort by" onChange={(e) => set("sort", e.target.value)}>
                <option value="">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option>
                <option value="rating">Top rated</option><option value="popular">Most bought</option><option value="newest">New first</option>
              </select>
              {["grid", "list"].map((v) => <button key={v} className="pill" aria-pressed={view === v} onClick={() => { setView(v); localStorage.setItem("eshop_view", v); }}>{v === "grid" ? "Grid" : "List"}</button>)}
            </div>
          </div>
          {chips.length > 0 && <div className="chips" aria-label="Filters in use">
            {chips.map(([key, label]) => <button key={key} className="chip" onClick={() => set(key, "")} aria-label={`Remove filter ${label}`}>{label}<Icon name="close" /></button>)}
          </div>}
          {!products ? <CardSkeletons /> : list.length ? <Grid list={list} view={view} /> : (
            <Empty title="No products match" text="Try a wider price range or a different word."><button className="btn" onClick={() => setParams({}, { replace: true })}>Reset filters</button></Empty>
          )}
        </div>
      </section>
    </>
  );
}

function Reviews({ product }) {
  const { user, toast, loadProducts } = useStore();
  const q = useLoad(`/products/${product.id}/reviews`);
  const changed = async () => { await q.reload(); loadProducts(); };
  return (
    <section className="wrap sec two" id="reviews">
      <div>
        <div className="head"><h2>Reviews</h2></div>
        <Load q={q}>{({ reviews }) => reviews.length === 0 ? <p className="muted">Nobody has reviewed this yet. Yours would be the first.</p> : <>
          <div className="summary">
            <div><b>{product.rating}</b><Stars value={product.rating} /><small>{reviews.length} {reviews.length === 1 ? "review" : "reviews"}</small></div>
            <ul>{[5, 4, 3, 2, 1].map((s) => { const n = reviews.filter((r) => r.stars === s).length; return <li key={s}><span>{s}</span><i><em style={{ width: `${(n / reviews.length) * 100}%` }} /></i><span>{n}</span></li>; })}</ul>
          </div>
          {reviews.map((r) => (
            <article className="review" key={r.id}>
              <Stars value={r.stars} />{r.title && <h3>{r.title}</h3>}<p>{r.body}</p>
              <small>{r.name}, {day(r.created_at)}{r.verified && " · Verified purchase"}</small>
              {r.mine && <button className="link danger" onClick={async () => { await api(`/products/${product.id}/reviews`, undefined, "DELETE").catch((e) => toast(e.message, true)); changed(); }}>Delete my review</button>}
            </article>
          ))}
        </>}</Load>
      </div>
      <div className="panel">
        <h3>Write a review</h3>
        {user ? (
          <Form onSubmit={async (data, form) => { await api(`/products/${product.id}/reviews`, data); form.reset(); await changed(); return "Your review is posted."; }}>
            <Field label="Rating" as="select" name="stars" defaultValue="5">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} {n === 1 ? "star" : "stars"}</option>)}</Field>
            <Field label="Title (optional)" name="title" maxLength={80} />
            <Field label="Your review" as="textarea" name="body" rows={4} maxLength={600} />
            <p className="hint">One review per product. Posting again replaces your earlier one.</p>
            <button className="btn">Post review</button>
          </Form>
        ) : <p><Link to="/signin" state={{ from: `/product/${product.id}` }}>Sign in</Link> to write a review.</p>}
      </div>
    </section>
  );
}

function Questions({ id }) {
  const { user, toast } = useStore();
  const q = useLoad(`/products/${id}/questions`);
  return (
    <section className="wrap sec two" id="questions">
      <div>
        <div className="head"><h2>Questions and answers</h2></div>
        <Load q={q}>{({ questions }) => questions.length === 0 ? <p className="muted">No questions yet. Ask the shop anything about this product.</p> : (
          <ul className="qa">{questions.map((x) => (
            <li key={x.id}>
              <p><b>{x.body}</b></p>
              {x.answer ? <p className="answer"><span>E-Shop</span>{x.answer}</p> : <p className="muted">Waiting for the shop to answer. Only you can see this for now.</p>}
              <small>{x.name}, {day(x.created_at)}{x.mine && <button className="link danger" onClick={async () => { await api(`/questions/${x.id}`, undefined, "DELETE").catch((e) => toast(e.message, true)); q.reload(); }}>Delete</button>}</small>
            </li>
          ))}</ul>
        )}</Load>
      </div>
      <div className="panel">
        <h3>Ask a question</h3>
        {user ? (
          <Form onSubmit={async (data, form) => { await api(`/products/${id}/questions`, data); form.reset(); await q.reload(); return "Sent. You will get a notification when it is answered."; }}>
            <Field label="Your question" as="textarea" name="body" rows={3} maxLength={300} />
            <button className="btn">Send question</button>
          </Form>
        ) : <p><Link to="/signin" state={{ from: `/product/${id}` }}>Sign in</Link> to ask a question.</p>}
      </div>
    </section>
  );
}

// Make or remove the public link to a signed-in shopper's wishlist.
function ShareList() {
  const { toast } = useStore();
  const q = useLoad("/wishlist/share");
  const change = async (method) => { try { await api("/wishlist/share", method === "POST" ? {} : undefined, method); await q.reload(); } catch (e) { toast(e.message, true); } };
  if (!q.data) return null;
  const url = q.data.token && `${window.location.origin}/shared/${q.data.token}`;
  return (
    <div className="panel share">
      {url ? <>
        <p>Anyone with this link can see the products on your list and your first name.</p>
        <div className="actions">
          <input readOnly value={url} aria-label="Shared wishlist link" onFocus={(e) => e.target.select()} />
          <button className="btn small" onClick={() => navigator.clipboard?.writeText(url).then(() => toast("Link copied"), () => toast("Copy the link from the box", true))}>Copy link</button>
          <a className="btn small ghost" href={url}>Open</a>
          <button className="link danger" onClick={() => change("DELETE")}>Stop sharing</button>
        </div>
      </> : <div className="actions"><p>Send your list to someone who is looking for a present idea.</p><button className="btn small" onClick={() => change("POST")}>Create a share link</button></div>}
    </div>
  );
}

export function SharedList() {
  useTitle("Shared wishlist");
  const { token } = useParams();
  const { byId, products } = useStore();
  const q = useLoad(`/shared/${encodeURIComponent(token)}`);
  return (
    <section className="wrap sec">
      <Load q={q}>{({ name, ids }) => {
        const list = ids.map((i) => byId.get(i)).filter(Boolean);
        return <>
          <div className="head"><h1>{name}'s wishlist</h1></div>
          {!products ? <Loading /> : list.length ? <Grid list={list} /> : <Empty title="The list is empty" text="Nothing is saved on it right now." />}
        </>;
      }}</Load>
    </section>
  );
}

export function Product() {
  const { id } = useParams();
  const { products, byId, add, wishlist, toggleWish, compare, toggleCompare, user, toast } = useStore();
  const p = byId.get(Number(id));
  const [qty, setQty] = useState(1);
  const [three, setThree] = useState(false);
  const [chosen, setColour] = useState("");
  useTitle(p?.name || "Product");
  useEffect(() => {
    setQty(1); setThree(false); setColour("");
    if (p) localStorage.setItem("eshop_recent", JSON.stringify([p.id, ...recent().filter((i) => i !== p.id)].slice(0, 8)));
  }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!products) return <Loading />;
  if (!p) return <section className="wrap sec"><Empty title="Product not found" text="It may no longer be sold, or the link is mistyped." /></section>;
  const related = [...products.filter((x) => x.category === p.category && x.id !== p.id), ...products.filter((x) => x.category !== p.category)].slice(0, 4);
  const seen = recent().filter((i) => i !== p.id).map((i) => byId.get(i)).filter(Boolean).slice(0, 4);
  const colour = pickColour(p.model, chosen);
  const photo = <Photo key={colour} src={colourImage(p.image, p.model, colour)} alt={colour ? `${p.name} in ${colour}` : p.name} />;
  return (
    <>
      <section className="wrap sec">
        <nav className="crumbs" aria-label="Breadcrumb"><Link to="/">Home</Link> / <Link to={`/shop?cat=${p.category}`}>{CATEGORIES[p.category]}</Link> / <span>{p.name}</span></nav>
        <div className="pdp">
          <div>
            <div className="media">{three ? <Suspense fallback={<Loading label="Loading 3D view" />}><ProductViewer model={p.model} colour={colour} fallback={photo} /></Suspense> : photo}</div>
            {p.model && <div className="pills toggle"><button className="pill" aria-pressed={!three} onClick={() => setThree(false)}>Photo</button><button className="pill" aria-pressed={three} onClick={() => setThree(true)}><Icon name="cube" /> View in 3D</button></div>}
          </div>
          <div>
            <p className="kicker">{CATEGORIES[p.category]}</p><h1>{p.name}</h1>
            <a href="#reviews" className="plain" onClick={(e) => { e.preventDefault(); document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth" }); }}><Rating product={p} /></a>
            <Price product={p} big />
            <p className="lead">{p.description}</p>
            {p.colours.length > 0 && <Swatches colours={p.colours} value={colour} onPick={setColour} />}
            <p className={`stock ${p.stock === 0 ? "out" : p.stock <= 10 ? "low" : ""}`}>{p.stock === 0 ? "Out of stock" : p.stock <= 10 ? `Only ${p.stock} left` : "In stock"}</p>
            {p.stock > 0 ? (
              <div className="actions">
                <div className="qty"><button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="One fewer">-</button><output>{qty}</output><button onClick={() => setQty(Math.min(10, p.stock, qty + 1))} aria-label="One more">+</button></div>
                <button className="btn grow" onClick={() => add(p.id, qty, false, colour || undefined)}>Add to bag</button>
                <button className="icon-btn boxed" aria-pressed={wishlist.includes(p.id)} aria-label="Save to wishlist" onClick={() => toggleWish(p.id)}><Icon name="heart" /></button>
              </div>
            ) : (
              <div className="actions">
                {user ? <button className="btn grow" onClick={() => api(`/products/${p.id}/alert`, {}).then(() => toast("We will add a notification to your account when it is back")).catch((e) => toast(e.message, true))}>Tell me when it is back</button>
                  : <Link className="btn grow" to="/signin" state={{ from: `/product/${p.id}` }}>Sign in to be told when it is back</Link>}
                <button className="icon-btn boxed" aria-pressed={wishlist.includes(p.id)} aria-label="Save to wishlist" onClick={() => toggleWish(p.id)}><Icon name="heart" /></button>
              </div>
            )}
            <label className="cmp"><input type="checkbox" checked={compare.includes(p.id)} onChange={() => toggleCompare(p.id)} /> Add to comparison</label>
            {p.features.length > 0 && <ul className="features">{p.features.map((f) => <li key={f}>{f}</li>)}</ul>}
            <ul className="facts">
              <li>{p.price >= 5000 ? "Ships free by standard delivery" : "Standard delivery $5.99, free on orders over $50"}</li>
              <li>Express 2 to 3 days, or next business day</li>
              <li>30-day returns, paid in cash on delivery</li>
            </ul>
          </div>
        </div>
      </section>
      <Questions id={p.id} key={`q${p.id}`} />
      <Reviews product={p} key={p.id} />
      <section className="wrap sec"><div className="head"><h2>You may also like</h2></div><Grid list={related} /></section>
      {seen.length > 0 && <section className="wrap sec"><div className="head"><h2>Recently viewed</h2></div><Grid list={seen} /></section>}
    </>
  );
}

export function Compare() {
  useTitle("Compare");
  const { compare, toggleCompare, byId, products, add } = useStore();
  const list = compare.map((id) => byId.get(id)).filter(Boolean);
  const mark = (on, content) => (on && list.length > 1 ? <strong className="good">{content}</strong> : content);
  const row = (label, cell) => <tr><th scope="row">{label}</th>{list.map((p) => <td key={p.id}>{cell(p)}</td>)}</tr>;
  return (
    <>
      <div className="wrap title"><h1>Compare products</h1></div>
      <section className="wrap sec">
        {!products ? <Loading /> : !list.length ? <Empty title="Nothing to compare yet" text='Tick "Compare" on up to three products.' /> : (
          <div className="scroll"><table className="cmp-table"><tbody>
            {row("Product", (p) => <Link to={`/product/${p.id}`}><Photo src={p.image} alt="" />{p.name}</Link>)}
            {row("Price", (p) => mark(p.price === Math.min(...list.map((x) => x.price)), money(p.price)))}
            {row("Rating", (p) => (p.reviews ? mark(p.rating === Math.max(...list.map((x) => x.rating)), `${p.rating} of 5 (${p.reviews})`) : "No reviews yet"))}
            {row("Availability", (p) => (p.stock ? "In stock" : "Out of stock"))}
            {row("Department", (p) => CATEGORIES[p.category])}
            {row("About", (p) => p.description)}
            {row("Features", (p) => <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>)}
            {row("", (p) => <><button className="btn small" disabled={!p.stock} onClick={() => add(p.id)}>Add to bag</button> <button className="link" onClick={() => toggleCompare(p.id)}>Remove</button></>)}
          </tbody></table></div>
        )}
      </section>
    </>
  );
}

export function Wishlist() {
  useTitle("Wishlist");
  const { wishlist, toggleWish, byId, products, add, toast, user } = useStore();
  const list = wishlist.map((id) => byId.get(id)).filter(Boolean);
  return (
    <>
      <div className="wrap title"><h1>Your wishlist</h1><p>{user ? "Saved to your account." : <>Saved on this device. <Link to="/signin" state={{ from: "/wishlist" }}>Sign in</Link> to keep it in your account.</>}</p></div>
      <section className="wrap sec">
        {user && <ShareList />}
        {!products ? <Loading /> : !list.length ? <Empty title="Your wishlist is empty" text="Tap the heart on a product to keep it here." /> : <>
          <div className="head"><p>{list.length} saved</p><div className="actions">
            <button className="btn small" onClick={() => { const have = list.filter((p) => p.stock); if (!have.length) return toast("Nothing on your list is in stock", true); have.forEach((p) => add(p.id, 1, true)); toast("Added what is in stock to your bag"); }}>Add all to bag</button>
            <button className="btn small ghost" onClick={() => window.confirm("Clear your wishlist?") && list.forEach((p) => toggleWish(p.id))}>Clear</button>
          </div></div>
          <Grid list={list} />
        </>}
      </section>
    </>
  );
}
