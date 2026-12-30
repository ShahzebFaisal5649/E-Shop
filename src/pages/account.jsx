import { useEffect, useState } from "react";
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import { api, COUNTRIES, day, METHOD, money, STATUS, when } from "../api.js";
import { OrderScene } from "../story.jsx";
import { saveDeliveryEvent } from "../calendar.js";
import { useStore } from "../store.jsx";
import { CountUp, dayName, Empty, Field, Form, Load, Loading, Password, SlotPicker, useLoad, useTitle, Photo } from "../ui.jsx";
import { Summary } from "./checkout.jsx";
import { NotFound } from "./other.jsx";

export const Badge = ({ status }) => <span className={`badge ${status}`}>{STATUS[status] || status}</span>;

const count = (o) => o.items.reduce((s, i) => s + i.quantity, 0);

const OrderRow = ({ o, base }) => (
  <Link className="order-row" to={`${base}/${o.number}`}>
    <div className="thumbs">{o.items.slice(0, 3).map((i) => <Photo key={i.product_id} src={i.image} alt="" />)}</div>
    <div><b>{o.number}</b><small>{day(o.created_at)} · {count(o)} {count(o) === 1 ? "item" : "items"}</small></div>
    <Badge status={o.status} />
    <b>{money(o.total)}</b>
  </Link>
);

function Overview() {
  const { user, wishlist } = useStore();
  const q = useLoad("/orders");
  return (
    <>
      <h1>Hello, {user.name.split(" ")[0]}</h1>
      <Load q={q}>{({ orders }) => <>
        <div className="stats">
          <div><b><CountUp value={orders.filter((o) => ["placed", "packed", "shipped"].includes(o.status)).length} /></b><span>On the way</span></div>
          <div><b><CountUp value={orders.filter((o) => o.status === "delivered").length} /></b><span>Delivered</span></div>
          <div><b><CountUp value={wishlist.length} /></b><span>Saved items</span></div>
        </div>
        <div className="head"><h2>Recent orders</h2><Link to="/account/orders">All orders</Link></div>
        {orders.length ? orders.slice(0, 3).map((o) => <OrderRow key={o.number} o={o} base="/account/orders" />) : <Empty title="No orders yet" text="Your orders appear here with their progress." />}
      </>}</Load>
    </>
  );
}

function Orders() {
  const q = useLoad("/orders");
  return (
    <>
      <h1>Your orders</h1>
      <Load q={q}>{({ orders }) => orders.length ? orders.map((o) => <OrderRow key={o.number} o={o} base="/account/orders" />) : <Empty title="No orders yet" text="Your orders appear here with their progress." />}</Load>
    </>
  );
}

export function OrderDetail({ o }) {
  const stages = ["placed", "packed", "shipped", "delivered"];
  const at = stages.indexOf(o.status);
  return (
    <>
      {o.status !== "cancelled" && <>
        <OrderScene status={o.status} items={o.items.map((i) => i.image)} />
        <ol className="steps">{stages.map((s, i) => <li key={s} className={i <= at ? "done" : ""}>{STATUS[s]}</li>)}</ol>
      </>}
      <div className="two">
        <div className="panel">
          <h3>Items</h3>
          {o.items.map((i) => <div className="item" key={i.product_id}><Photo src={i.image} alt="" /><Link to={`/product/${i.product_id}`}>{i.name}{i.option && `, ${i.option}`} × {i.quantity}</Link><span>{money(i.price * i.quantity)}</span></div>)}
          <hr /><Summary t={o} />
          <p className="hint">{o.status === "delivered" ? "Paid in cash on delivery" : o.status === "cancelled" ? "Nothing to pay" : "To pay in cash on delivery"}</p>
        </div>
        <div className="panel">
          <h3>Delivery</h3>
          <p><b>{o.name}</b><br />{o.line}, {o.city} {o.zip}<br />{o.state && <>{o.state}<br /></>}{o.country}<br />{o.phone}</p>
          <p>{METHOD[o.method][0]}{o.delivery_date && <><br /><b>{dayName(o.delivery_date)}, {o.delivery_slot}</b></>}</p>
          {o.note && <p className="hint">Note: {o.note}</p>}
          <h3>History</h3>
          <ul className="timeline">{[...o.events].reverse().map((e, i) => <li key={i}><b>{STATUS[e.status]}</b><small>{when(e.at)}{e.note && ` · ${e.note}`}</small></li>)}</ul>
        </div>
      </div>
    </>
  );
}

function Order() {
  const { number } = useParams();
  const { toast, byId, add, loadProducts } = useStore();
  const q = useLoad(`/orders/${number}`);
  const go = useNavigate();
  const [returning, setReturning] = useState(false);
  const [moving, setMoving] = useState(null);
  return (
    <Load q={q}>{({ order: o }) => (
      <div className="receipt">
        <div className="head"><div><h1>Order {o.number}</h1><p>Placed {when(o.created_at)}</p></div><Badge status={o.status} /></div>
        <OrderDetail o={o} />
        {o.reschedulable && (
          <div className="panel noprint">
            {moving ? <>
              <h3>Choose a new delivery time</h3>
              <SlotPicker method={o.method} value={moving} onChange={setMoving} />
              <div className="actions">
                <button className="btn" disabled={!moving.date} onClick={async () => {
                  try { await api(`/orders/${o.number}/delivery`, moving); toast("Delivery time changed"); setMoving(null); q.reload(); } catch (e) { toast(e.message, true); }
                }}>Save this time</button>
                <button className="btn ghost" onClick={() => setMoving(null)}>Keep the current time</button>
              </div>
            </> : <div className="actions"><p>Not at home then? You can move the delivery until the parcel leaves.</p>
              <button className="btn ghost small" onClick={() => setMoving({ date: o.delivery_date || "", slot: o.delivery_slot })}>Change delivery time</button></div>}
          </div>
        )}
        {o.return && <div className="panel"><h3>Return: {o.return.status}</h3><p>{o.return.reason}</p>{o.return.reply && <blockquote><small>From the shop</small>{o.return.reply}</blockquote>}</div>}
        <div className="actions noprint">
          <button className="btn" onClick={() => { const have = o.items.filter((i) => byId.get(i.product_id)?.stock); if (!have.length) return toast("None of these are in stock", true); have.forEach((i) => add(i.product_id, i.quantity, true, i.option || undefined)); go("/bag"); }}>Order again</button>
          <button className="btn ghost" onClick={() => window.print()}>Print receipt</button>
          {o.delivery_date && !["delivered", "cancelled"].includes(o.status) && <button className="btn ghost" onClick={() => saveDeliveryEvent(o)}>Add delivery to calendar</button>}
          {o.cancellable && <button className="link danger" onClick={async () => {
            if (!window.confirm("Cancel this order?")) return;
            try { await api(`/orders/${o.number}/cancel`, {}); toast("Order cancelled"); loadProducts(); } catch (e) { toast(e.message, true); }
            q.reload();
          }}>Cancel order</button>}
          {o.returnable && !returning && <button className="link" onClick={() => setReturning(true)}>Request a return</button>}
        </div>
        {returning && o.returnable && (
          <Form className="fields panel noprint" onSubmit={async (data) => { await api(`/orders/${o.number}/return`, data); setReturning(false); toast("Return requested"); q.reload(); }}>
            <Field label="Why are you returning it?" as="textarea" name="reason" rows={3} maxLength={500} />
            <button className="btn">Send request</button>
          </Form>
        )}
      </div>
    )}</Load>
  );
}

function AddressForm({ address, done }) {
  return (
    <Form className="fields panel" onSubmit={async (data) => { await api("/addresses", { ...data, id: address.id, is_default: !!data.is_default }); done(); }}>
      <Field label="Label" name="label" className="half" defaultValue={address.label || "Home"} />
      <Field label="Full name" name="name" className="half" defaultValue={address.name} />
      <Field label="Phone" name="phone" type="tel" className="half" defaultValue={address.phone} />
      <Field label="Address" name="line" className="half" defaultValue={address.line} />
      <Field label="City" name="city" className="third" defaultValue={address.city} />
      <Field label="State (optional)" name="state" className="third" defaultValue={address.state} />
      <Field label="Postal code" name="zip" className="third" defaultValue={address.zip} />
      <Field label="Country" name="country" as="select" defaultValue={address.country || "United States"}>{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</Field>
      <label className="check"><input type="checkbox" name="is_default" defaultChecked={address.is_default} /> Use as my main address</label>
      <div className="actions"><button className="btn">Save address</button><button type="button" className="btn ghost" onClick={done}>Cancel</button></div>
    </Form>
  );
}

function Addresses() {
  const q = useLoad("/addresses");
  const { toast } = useStore();
  const [editing, setEditing] = useState(null);
  const done = () => { setEditing(null); q.reload(); };
  return (
    <>
      <div className="head"><h1>Addresses</h1>{!editing && <button className="btn small" onClick={() => setEditing({})}>Add address</button>}</div>
      {editing && <AddressForm key={editing.id || "new"} address={editing} done={done} />}
      <Load q={q}>{({ addresses }) => addresses.length === 0 ? !editing && <Empty title="No saved addresses" text="Add one to check out faster." label={null}><button className="btn" onClick={() => setEditing({})}>Add address</button></Empty> : (
        <div className="cards">{addresses.map((a) => (
          <div className="panel" key={a.id}>
            <h3>{a.label}{a.is_default && <span className="badge">Main</span>}</h3>
            <p>{a.name}<br />{a.line}, {a.city} {a.zip}<br />{a.country}<br />{a.phone}</p>
            <div className="actions"><button className="link" onClick={() => setEditing(a)}>Edit</button>
              <button className="link danger" onClick={async () => { if (!window.confirm("Delete this address?")) return; await api(`/addresses/${a.id}`, undefined, "DELETE").catch((e) => toast(e.message, true)); q.reload(); }}>Delete</button></div>
          </div>
        ))}</div>
      )}</Load>
    </>
  );
}

function Notifications() {
  const q = useLoad("/notifications");
  const { setUnread } = useStore();
  useEffect(() => { if (q.data) api("/notifications/read", {}).then(() => setUnread(0)).catch(() => {}); }, [q.data, setUnread]);
  return (
    <>
      <h1>Notifications</h1>
      <Load q={q}>{({ notifications }) => notifications.length === 0 ? <Empty title="Nothing yet" text="Order updates, replies and stock alerts appear here." /> : (
        <ul className="notes">{notifications.map((n) => (
          <li key={n.id} className={n.read ? "" : "new"}><Link to={n.link || "#"}><b>{n.title}</b>{n.body && <span>{n.body}</span>}<small>{when(n.created_at)}</small></Link></li>
        ))}</ul>
      )}</Load>
    </>
  );
}

function Settings() {
  const { user, setUser, signedOut } = useStore();
  const go = useNavigate();
  return (
    <>
      <h1>Settings</h1>
      <div className="panel">
        <h2>Your details</h2>
        <Form onSubmit={async (data) => { const r = await api("/me", { ...data, news: !!data.news }, "PATCH"); setUser(r.user); return "Saved."; }}>
          <Field label="Name" name="name" className="half" defaultValue={user.name} />
          <Field label="Phone" name="phone" type="tel" className="half" defaultValue={user.phone} />
          <Field label="Email" value={user.email} disabled />
          <label className="check"><input type="checkbox" name="news" defaultChecked={user.news} /> Notify me in my account about new products</label>
          <button className="btn">Save changes</button>
        </Form>
      </div>
      <div className="panel">
        <h2>Password</h2>
        <Form onSubmit={async (data, form) => { await api("/password", data); form.reset(); return "Password changed. Other devices have been signed out."; }}>
          <Password label="Current password" name="current" autoComplete="current-password" />
          <Password label="New password" name="password" autoComplete="new-password" />
          <button className="btn">Change password</button>
        </Form>
      </div>
      {user.role !== "admin" && (
        <details className="panel">
          <summary>Close my account</summary>
          <p>Your addresses, bag, wishlist and reviews are deleted. This cannot be undone.</p>
          <Form onSubmit={async (data) => { if (!window.confirm("Close your account for good?")) return; await api("/account/close", data); signedOut(); go("/"); }}>
            <Password label="Password" name="password" autoComplete="current-password" />
            <button className="btn danger">Close account</button>
          </Form>
        </details>
      )}
    </>
  );
}

export default function Account() {
  useTitle("Your account");
  const { user, unread, signedOut } = useStore();
  const { pathname } = useLocation();
  const go = useNavigate();
  const [leaving, setLeaving] = useState(false);
  if (user === undefined) return <Loading />;
  if (!user) return leaving ? <Navigate replace to="/" /> : <Navigate replace to="/signin" state={{ from: pathname }} />;
  return (
    <section className="wrap shell">
      <aside className="noprint">
        <p><b>{user.name}</b><small>{user.email}</small></p>
        <nav aria-label="Account">
          <NavLink to="/account" end>Overview</NavLink>
          <NavLink to="/account/orders">Orders</NavLink>
          <NavLink to="/account/addresses">Addresses</NavLink>
          <NavLink to="/account/notifications">Notifications{unread > 0 && <b>{unread}</b>}</NavLink>
          <NavLink to="/account/settings">Settings</NavLink>
          {user.role === "admin" && <NavLink to="/admin">Store admin</NavLink>}
          <button onClick={async () => { setLeaving(true); await api("/signout", {}).catch(() => {}); signedOut(); go("/"); }}>Sign out</button>
        </nav>
      </aside>
      <div className="shell-main page" key={pathname}>
        <Routes>
          <Route index element={<Overview />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:number" element={<Order />} />
          <Route path="addresses" element={<Addresses />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
    </section>
  );
}
