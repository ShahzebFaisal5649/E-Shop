// From shelf to door in four photographs. The home page plays through them; an order shows where it is.
import { useEffect, useRef, useState } from "react";
import { Photo } from "./ui.jsx";

export const STEPS = [
  { key: "placed", title: "You order", text: "Fill your bag, pick a delivery day and check out. Nothing is paid online.", image: "/story/order.jpg", alt: "Hands placing an order on a phone" },
  { key: "packed", title: "We pack", text: "Your items are set aside from stock, boxed and sealed.", image: "/story/pack.jpg", alt: "A packer folding a cardboard box at a work table" },
  { key: "shipped", title: "It travels", text: "The courier sets out. Your order page and notifications follow along.", image: "/story/travel.jpg", alt: "A courier carrying parcels along a city street" },
  { key: "delivered", title: "You pay", text: "Hand the courier cash at the door. Returns stay open for 30 days.", image: "/story/pay.jpg", alt: "A parcel being signed for at the front door" },
];

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function Frames({ at, items }) {
  return (
    <div className="frames">
      {STEPS.map((s, i) => <img key={s.key} src={s.image} alt={i === at ? s.alt : ""} aria-hidden={i !== at} className={i === at ? "on" : ""} loading="lazy" decoding="async" width="1400" height="933" />)}
      <p className="frame-tag" key={at}><b>{at + 1}</b>{STEPS[at].title}</p>
      {items?.length > 0 && <ul className="frame-items" aria-label="In this order">{items.slice(0, 4).map((src, i) => <li key={i}><Photo src={src} alt="" /></li>)}</ul>}
    </div>
  );
}

// Moves on by itself while it is on screen, until someone picks a step or points at it.
export function StoryTour() {
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState(false);
  const [hover, setHover] = useState(false);
  const [seen, setSeen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.4 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  const playing = seen && !picked && !hover && !reduced();
  return (
    <div className={playing ? "story playing" : "story"} ref={ref} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <Frames at={at} />
      <ol>
        {STEPS.map((s, i) => (
          <li key={s.key}>
            <button aria-pressed={i === at} onClick={() => { setAt(i); setPicked(true); }}>
              <b>{i + 1}</b><strong>{s.title}</strong><span>{s.text}</span>
              {i === at && <i className="progress" onAnimationEnd={() => setAt((at + 1) % STEPS.length)} />}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function OrderScene({ status, items }) {
  const at = Math.max(0, STEPS.findIndex((s) => s.key === status));
  return <div className="story compact"><Frames at={at} items={items} /></div>;
}
