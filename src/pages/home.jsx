import { lazy, Suspense, useState } from "react";
import { Link } from "react-router-dom";
import { CATEGORIES, money } from "../api.js";
import { useStore } from "../store.jsx";
import { StoryTour } from "../story.jsx";
import { Grid, Icon, Loading, Price, useTitle, Photo, CardSkeletons } from "../ui.jsx";
import { recent } from "./shop.jsx";

const Showroom = lazy(() => import("../three/scenes.jsx").then((m) => ({ default: m.Showroom })));
const COVERS = { electronics: "Rangefinder Film Camera", fashion: "Everyday Knit Sneaker", home: "Leather Lounge Chair", sports: "Field Binoculars", beauty: "Nail Polish Set" };
const FEATURED = ["loungechair", "sneaker", "camera", "watch", "desklamp", "speaker"];

function Hero() {
  const { products, add } = useStore();
  const featured = FEATURED.map((m) => products?.find((p) => p.model === m)).filter(Boolean);
  const [active, setActive] = useState(0);
  const p = featured[Math.min(active, featured.length - 1)];
  return (
    <section className="hero">
      <div className="wrap hero-grid">
        <div className="pitch">
          <h1>Things worth keeping, paid for at your door.</h1>
          <p>Furniture, cameras, clothing and everyday goods. Turn them over in 3D, book the day they arrive and pay the courier in cash.</p>
          <div className="actions"><Link className="btn" to="/shop">Shop all products</Link><Link className="btn ghost" to="/shop?sort=newest">See what is new</Link></div>
          <ul className="facts"><li>Free standard delivery over $50</li><li>Choose your delivery day</li><li>30-day returns</li></ul>
        </div>
        <div className="show">
          {featured.length > 0 ? <>
            <Suspense fallback={<div className="canvas stage"><Loading label="Setting up the display" /></div>}>
              <Showroom items={featured} active={Math.min(active, featured.length - 1)} fallback={<Photo src={p.image} alt={p.name} />} />
            </Suspense>
            <div className="ticket" key={p.id}>
              <div><p className="kicker">{CATEGORIES[p.category]}</p><h2><Link to={`/product/${p.id}`}>{p.name}</Link></h2><Price product={p} /></div>
              <button className="btn small" disabled={p.stock < 1} onClick={() => add(p.id)}>{p.stock < 1 ? "Out of stock" : "Add to bag"}</button>
            </div>
            <div className="picker" role="group" aria-label="Choose a product to view">
              {featured.map((x, i) => <button key={x.id} aria-pressed={i === active} onClick={() => setActive(i)}><Photo src={x.image} alt="" /><span className="sr">{x.name}</span></button>)}
            </div>
          </> : <div className="canvas stage">{!products && <Loading />}</div>}
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  useTitle("");
  const { products, byId } = useStore();
  const [cat, setCat] = useState("all");
  const all = products || [];
  const popular = [...all].filter((p) => cat === "all" || p.category === cat).sort((a, b) => b.sold - a.sold || b.rating - a.rating || !!b.model - !!a.model).slice(0, 8);
  const fresh = [...all].sort((a, b) => (b.badge === "New") - (a.badge === "New") || b.id - a.id).slice(0, 4);
  const seen = recent().map((id) => byId.get(id)).filter(Boolean).slice(0, 4);
  return (
    <>
      <Hero />
      <section className="wrap sec" id="categories">
        <div className="head"><h2>Departments</h2><Link to="/shop">View all</Link></div>
        <div className="cats">
          {Object.entries(CATEGORIES).map(([k, v], i) => {
            const list = all.filter((p) => p.category === k), cover = list.find((p) => p.name === COVERS[k]) || list[0];
            return (
              <Link key={k} to={`/shop?cat=${k}`} className="reveal" style={{ "--i": i }}>
                {cover && <Photo src={cover.image} alt="" loading="lazy" />}
                <span>{v}<small>{products ? `${list.length} ${list.length === 1 ? "item" : "items"}` : "\u00a0"}{list.length > 0 && ` from ${money(Math.min(...list.map((p) => p.price)))}`}</small></span>
              </Link>
            );
          })}
        </div>
      </section>
      <section className="wrap sec">
        <div className="head"><h2>Shop favourites</h2><Link to="/shop?sort=popular">See the full list</Link></div>
        <div className="pills">{[["all", "Everything"], ...Object.entries(CATEGORIES)].map(([k, v]) => <button key={k} className="pill" aria-pressed={k === cat} onClick={() => setCat(k)}>{v}</button>)}</div>
        {products ? <Grid list={popular} /> : <CardSkeletons />}
      </section>
      <section className="route">
        <div className="wrap">
          <h2 className="reveal">From our shelf to your door</h2>
          <StoryTour />
        </div>
      </section>
      <section className="wrap sec">
        <div className="head"><h2>New in</h2><Link to="/shop?sort=newest">See all new</Link></div>
        {products ? <Grid list={fresh} /> : <CardSkeletons count={4} />}
      </section>
      <section className="wrap sec two about reveal" id="about-us">
        <div>
          <h2>A small shop, run plainly</h2>
          <p>Every price on the page is the price at the door, plus delivery and tax shown before you order. Save things for later, compare up to three side by side, and follow each order from one page.</p>
          <p>Create an account to keep your bag across devices and to be told when a sold-out item returns.</p>
          <Link className="link-arrow" to="/register">Create an account <Icon name="arrow" /></Link>
        </div>
        <img src="/products/shelf.jpg" alt="A lounge chair, desk lamp, vase and plant from the shop" loading="lazy" />
      </section>
      {seen.length > 0 && <section className="wrap sec"><div className="head"><h2>Recently viewed</h2></div><Grid list={seen} /></section>}
    </>
  );
}
