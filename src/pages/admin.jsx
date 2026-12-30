import { useState } from "react";
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import { api, CATEGORIES, day, money, STATUS, when } from "../api.js";
import { useStore } from "../store.jsx";
import { CountUp, dayName, Empty, Field, Form, Load, Loading, Stars, useLoad, useTitle, Photo } from "../ui.jsx";
import { MODEL_NAMES } from "../../server/options.js";
import { Badge, OrderDetail } from "./account.jsx";
import { NotFound } from "./other.jsx";

// The server builds the file; the browser only saves it.
// Addresses stay hidden until asked for, so these pages are safe to show on a shared screen.
function Email({ value, name }) {
  const [shown, setShown] = useState(false);
  const [local, domain] = value.split("@");
  return <span>{shown ? value : `${local.slice(0, 1)}•••@${domain}`} <button type="button" className="link" aria-label={`${shown ? "Hide" : "Show"} email of ${name}`} onClick={() => setShown(!shown)}>{shown ? "Hide" : "Show"}</button></span>;
}

function Export({ what }) {
  const { toast } = useStore();
  return <button className="btn small ghost" onClick={async () => {
    try {
      const { filename, csv } = await api(`/admin/export/${what}`);
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" })), download: filename });
      a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { toast(e.message, true); }
  }}>Download CSV</button>;
}

function Deliveries() {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const q = useLoad(`/admin/deliveries?date=${date}`);
  return (
    <>
      <div className="head"><h1>Delivery run</h1><div className="actions noprint"><input type="date" value={date} aria-label="Delivery day" onChange={(e) => e.target.value && setDate(e.target.value)} /><button className="btn small ghost" onClick={() => window.print()}>Print run sheet</button></div></div>
      <Load q={q}>{(d) => <>
        {d.upcoming.length > 0 && <div className="pills noprint">{d.upcoming.map((u) => <button key={u.date} className="pill" aria-pressed={u.date === date} onClick={() => setDate(u.date)}>{dayName(u.date)} <b>{u.n}</b></button>)}</div>}
        {d.orders.length === 0 ? <Empty title="No deliveries booked" text={`Nothing is booked for ${dayName(d.date)}.`} label={null} /> : d.slots.map((slot) => {
          const list = d.orders.filter((o) => o.slot === slot);
          return list.length > 0 && (
            <div className="panel" key={slot}>
              <h3>{slot} <span className="muted">{list.length} {list.length === 1 ? "stop" : "stops"}</span></h3>
              <div className="scroll"><table className="table"><thead><tr><th>Order</th><th>Deliver to</th><th>Items</th><th>Collect</th><th>Status</th></tr></thead>
                <tbody>{list.map((o) => <tr key={o.id}><td><Link to={`/admin/orders/${o.number}`}>{o.number}</Link></td><td>{o.name}<small>{o.line}, {o.city} {o.zip}</small><small>{o.phone}{o.note && ` · ${o.note}`}</small></td><td>{o.items}</td><td>{o.status === "delivered" ? "Paid" : money(o.total)}</td><td><Badge status={o.status} /></td></tr>)}</tbody></table></div>
            </div>
          );
        })}
      </>}</Load>
    </>
  );
}

function Inventory() {
  const q = useLoad("/admin/stock");
  const { toast, loadProducts } = useStore();
  const [picked, setPicked] = useState("");
  return (
    <>
      <div className="head"><h1>Inventory</h1><Export what="inventory" /></div>
      <Load q={q}>{({ products, moves }) => <>
        <div className="panel">
          <h2>Record a stock change</h2>
          <Form onSubmit={async (d, form) => {
            if (!d.product) throw new Error("Choose a product.");
            await api(`/admin/products/${d.product}/stock`, { change: d.change, reason: d.reason });
            form.reset(); setPicked(""); await q.reload(); loadProducts(); toast("Stock updated"); 
          }}>
            <Field label="Product" name="product" as="select" className="half" value={picked} onChange={(e) => setPicked(e.target.value)}><option value="">Choose a product</option>{[...products].sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.stock} in stock)</option>)}</Field>
            <Field label="Units (+ in, - out)" name="change" type="number" className="third" />
            <Field label="Reason" name="reason" placeholder="Delivery from supplier, damaged, stock count" maxLength={120} />
            <button className="btn">Save change</button>
          </Form>
        </div>
        <div className="panel">
          <h2>Stock levels</h2>
          <div className="scroll"><table className="table"><thead><tr><th>Product</th><th>In stock</th><th>Sold or removed, 30 days</th></tr></thead>
            <tbody>{products.map((p) => <tr key={p.id}><td><Link className="with-img" to={`/admin/products/${p.id}`}><Photo src={p.image} alt="" />{p.name}</Link></td><td className={p.stock <= 10 ? "low" : ""}>{p.stock}</td><td>{p.out30}</td></tr>)}</tbody></table></div>
        </div>
        <div className="panel">
          <h2>Stock history</h2>
          {moves.length === 0 ? <p className="muted">Orders, returns and adjustments are listed here as they happen.</p> : (
            <div className="scroll"><table className="table"><thead><tr><th>When</th><th>Product</th><th>Change</th><th>After</th><th>Reason</th></tr></thead>
              <tbody>{moves.map((m) => <tr key={m.id}><td>{when(m.at)}</td><td>{m.product}</td><td className={m.change < 0 ? "low" : "good"}>{m.change > 0 ? `+${m.change}` : m.change}</td><td>{m.stock_after}</td><td>{m.reason}{m.by && <small>{m.by}</small>}</td></tr>)}</tbody></table></div>
          )}
        </div>
      </>}</Load>
    </>
  );
}

function Questions() {
  const q = useLoad("/admin/questions");
  const { toast } = useStore();
  return (
    <>
      <h1>Product questions</h1>
      <Load q={q}>{({ questions }) => questions.length === 0 ? <Empty title="No questions yet" text="Questions asked on product pages appear here." label={null} /> : questions.map((x) => (
        <article className="panel thread" key={x.id}>
          <p><b>{x.product}</b> <small>{x.name}, {day(x.created_at)}</small></p><p>{x.body}</p>
          <Form key={x.answer} onSubmit={async (d) => { await api(`/admin/questions/${x.id}`, d); q.reload(); return "Published on the product page."; }}>
            <Field label={x.answer ? "Your published answer" : "Answer (shown on the product page)"} as="textarea" name="answer" rows={2} maxLength={600} defaultValue={x.answer} />
            <button className="btn small">{x.answer ? "Update answer" : "Publish answer"}</button>
          </Form>
          <button className="link danger" onClick={async () => { if (!window.confirm("Remove this question?")) return; await api(`/admin/questions/${x.id}`, { remove: true }).catch((e) => toast(e.message, true)); q.reload(); }}>Remove question</button>
        </article>
      ))}</Load>
    </>
  );
}

function Chart({ days }) {
  const max = Math.max(1, ...days.map((d) => d.total));
  return (
    <div className="chart" role="img" aria-label={`Order value over the last 14 days, highest ${money(max)}`}>
      {days.map((d, i) => (
        <div key={d.day} title={`${day(d.day + "T12:00:00")}: ${money(d.total)}, ${d.orders} orders`}>
          <i style={{ height: `${(d.total / max) * 100}%`, "--i": i }} />
          <small>{Number(d.day.slice(8))}</small>
        </div>
      ))}
    </div>
  );
}

function Overview() {
  const q = useLoad("/admin/overview");
  return (
    <>
      <h1>Store overview</h1>
      <Load q={q}>{(d) => <>
        <div className="stats">
          <div><b><CountUp value={d.ordered} format={money} /></b><span>Ordered</span></div>
          <div><b><CountUp value={d.collected} format={money} /></b><span>Collected on delivery</span></div>
          <div><b><CountUp value={d.open} /></b><span>Orders to fulfil</span></div>
          <div><b><CountUp value={d.customers} /></b><span>Customers</span></div>
        </div>
        {(d.returns > 0 || d.messages > 0) && <p className="banner">
          {d.returns > 0 && <Link to="/admin/orders?show=returns">{d.returns} return{d.returns > 1 && "s"} to handle</Link>}
          {d.messages > 0 && <Link to="/admin/messages">{d.messages} unanswered message{d.messages > 1 && "s"}</Link>}
        </p>}
        <div className="panel"><h2>Order value, last 14 days</h2>{d.orders ? <Chart days={d.days} /> : <p className="muted">No orders yet. The chart fills in as they arrive.</p>}</div>
        <div className="two">
          <div className="panel"><h2>Best sellers</h2>{d.top.length ? <table className="table"><tbody>{d.top.map((p) => <tr key={p.id}><td><Link to={`/admin/products/${p.id}`}>{p.name}</Link></td><td>{p.units} sold</td><td>{money(p.value)}</td></tr>)}</tbody></table> : <p className="muted">Nothing sold yet.</p>}</div>
          <div className="panel"><h2>Low stock</h2>{d.low.length ? <table className="table"><tbody>{d.low.map((p) => <tr key={p.id}><td><Link to={`/admin/products/${p.id}`}>{p.name}</Link></td><td>{p.stock} left</td></tr>)}</tbody></table> : <p className="muted">Everything has more than 10 in stock.</p>}</div>
        </div>
      </>}</Load>
    </>
  );
}

function Orders() {
  const q = useLoad("/admin/orders");
  const { search } = useLocation();
  const [show, setShow] = useState(new URLSearchParams(search).get("show") || "all");
  const [text, setText] = useState("");
  return (
    <>
      <div className="head"><h1>Orders</h1><Export what="orders" /></div>
      <Load q={q}>{({ orders }) => {
        const list = orders.filter((o) => (show === "all" || (show === "returns" ? ["requested", "approved"].includes(o.return_status) : o.status === show))
          && `${o.number} ${o.name} ${o.email} ${o.city}`.toLowerCase().includes(text.toLowerCase()));
        return <>
          <div className="pills">{[["all", "All"], ...Object.entries(STATUS), ["returns", "Returns"]].map(([k, v]) => <button key={k} className="pill" aria-pressed={show === k} onClick={() => setShow(k)}>{v}</button>)}</div>
          <input type="search" className="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Find by number, name, email or city" aria-label="Find orders" />
          {list.length === 0 ? <Empty title="No orders here" text={orders.length ? "Try another filter." : "Orders appear as soon as customers place them."} label={null} /> : (
            <div className="scroll"><table className="table"><thead><tr><th>Order</th><th>Customer</th><th>Placed</th><th>Status</th><th>Total</th></tr></thead>
              <tbody>{list.map((o) => <tr key={o.id}><td><Link to={`/admin/orders/${o.number}`}>{o.number}</Link></td><td>{o.name}<small>{o.city}</small></td><td>{day(o.created_at)}</td><td><Badge status={o.status} />{o.return_status && <small>Return {o.return_status}</small>}</td><td>{money(o.total)}</td></tr>)}</tbody></table></div>
          )}
        </>;
      }}</Load>
    </>
  );
}

function Order() {
  const { number } = useParams();
  const q = useLoad(`/admin/orders/${number}`);
  const { toast, loadProducts, refreshMe } = useStore();
  const [note, setNote] = useState("");
  const [reply, setReply] = useState("");
  const send = async (path, body) => {
    try { await api(path, body); toast("Saved"); setNote(""); setReply(""); loadProducts(); refreshMe(); }
    catch (e) { toast(e.message, true); }
    q.reload();
  };
  return (
    <Load q={q}>{({ order: o }) => <>
      <div className="head"><div><h1>Order {o.number}</h1><p><Email key={o.email} value={o.email} name={o.name} /> · placed {when(o.created_at)}</p></div><Badge status={o.status} /></div>
      {o.next.length > 0 && (
        <div className="panel act">
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for the customer (optional)" aria-label="Note for the customer" maxLength={200} />
          {o.next.map((s) => <button key={s} className={s === "cancelled" ? "btn ghost" : "btn"} onClick={() => (s !== "cancelled" || window.confirm("Cancel this order and return the stock?")) && send(`/admin/orders/${o.number}/status`, { status: s, note })}>{s === "cancelled" ? "Cancel order" : `Mark ${STATUS[s].toLowerCase()}`}</button>)}
        </div>
      )}
      {o.return && (
        <div className="panel">
          <h3>Return {o.return.status}</h3><p>{o.return.reason}</p>
          {["requested", "approved"].includes(o.return.status) && <div className="act">
            <input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply to the customer" aria-label="Reply to the customer" maxLength={300} />
            {o.return.status === "requested" ? <>
              <button className="btn" onClick={() => send(`/admin/orders/${o.number}/return`, { status: "approved", reply })}>Approve</button>
              <button className="btn ghost" onClick={() => send(`/admin/orders/${o.number}/return`, { status: "declined", reply })}>Decline</button>
            </> : <button className="btn" onClick={() => send(`/admin/orders/${o.number}/return`, { status: "received", reply })}>Items received, restock</button>}
          </div>}
        </div>
      )}
      <OrderDetail o={o} />
    </>}</Load>
  );
}

function Products() {
  const q = useLoad("/admin/products");
  const [text, setText] = useState("");
  return (
    <>
      <div className="head"><h1>Products</h1><Link className="btn small" to="/admin/products/new">Add product</Link></div>
      <Load q={q}>{({ products }) => <>
        <input type="search" className="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Find a product" aria-label="Find a product" />
        <div className="scroll"><table className="table"><thead><tr><th>Product</th><th>Department</th><th>Price</th><th>Stock</th><th>Sold</th><th>Shown</th></tr></thead>
          <tbody>{products.filter((p) => p.name.toLowerCase().includes(text.toLowerCase())).map((p) => (
            <tr key={p.id}><td><Link className="with-img" to={`/admin/products/${p.id}`}><Photo src={p.image} alt="" />{p.name}</Link></td><td>{CATEGORIES[p.category]}</td><td>{money(p.price)}</td><td className={p.stock <= 10 ? "low" : ""}>{p.stock}</td><td>{p.sold}</td><td>{p.active ? "Yes" : "Hidden"}</td></tr>
          ))}</tbody></table></div>
      </>}</Load>
    </>
  );
}

const cents = (v) => (v === "" ? "" : Math.round(Number(v) * 100));

function ProductForm({ p }) {
  const { toast, loadProducts } = useStore();
  const go = useNavigate();
  const [image, setImage] = useState(p.image || "");
  return (
    <div className="editor">
      <Form onSubmit={async (d) => {
        const body = { ...d, price: cents(d.price), original: cents(d.original), active: !!d.active };
        await api(p.id ? `/admin/products/${p.id}` : "/admin/products", body, p.id ? "PUT" : "POST");
        await loadProducts(); toast("Product saved"); go("/admin/products");
      }}>
        <Field label="Name" name="name" defaultValue={p.name} />
        <Field label="Price (USD)" name="price" type="number" step="0.01" min="0" className="third" defaultValue={p.price ? p.price / 100 : ""} />
        <Field label="Previous price (optional)" name="original" type="number" step="0.01" min="0" className="third" defaultValue={p.original ? p.original / 100 : ""} />
        <Field label="Stock" name="stock" type="number" min="0" className="third" defaultValue={p.stock ?? 0} />
        <Field label="Department" name="category" as="select" className="third" defaultValue={p.category || "electronics"}>{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Field>
        <Field label="Label" name="badge" as="select" className="third" defaultValue={p.badge || ""}><option value="">None</option><option>New</option><option>Sale</option><option>Hot</option></Field>
        <Field label="3D view" name="model" as="select" className="third" defaultValue={p.model || ""}><option value="">None</option>{MODEL_NAMES.map((m) => <option key={m}>{m}</option>)}</Field>
        <Field label="Photo link (https)" name="image" value={image} onChange={(e) => setImage(e.target.value)} />
        <Field label="Description" name="description" as="textarea" rows={3} defaultValue={p.description} />
        <Field label="Features, one per line" name="features" as="textarea" rows={3} defaultValue={p.features?.join("\n")} />
        <Field label="Search words" name="tags" defaultValue={p.tags} />
        <label className="check"><input type="checkbox" name="active" defaultChecked={p.active ?? true} /> Show in the shop</label>
        <button className="btn">Save product</button>
      </Form>
      <div className="preview">{image.startsWith("https://") || image.startsWith("/products/") ? <Photo src={image} alt="Preview" /> : <p className="muted">The photo appears here.</p>}</div>
    </div>
  );
}

function EditProduct() {
  const { id } = useParams();
  const q = useLoad("/admin/products");
  return (
    <>
      <h1>{id ? "Edit product" : "New product"}</h1>
      {!id ? <ProductForm p={{}} /> : <Load q={q}>{({ products }) => { const p = products.find((x) => x.id === Number(id)); return p ? <ProductForm key={p.id} p={p} /> : <Empty title="Product not found" text="Choose one from the list." to="/admin/products" label="All products" />; }}</Load>}
    </>
  );
}

function Customers() {
  const q = useLoad("/admin/customers");
  const { toast } = useStore();
  const [link, setLink] = useState(null);
  return (
    <>
      <h1>Customers</h1>
      {link && <div className="panel"><h3>Reset link for {link.name}</h3><p>Send this to them yourself. It works once and expires in 24 hours.</p><input readOnly value={link.url} aria-label="Reset link" onFocus={(e) => e.target.select()} /></div>}
      <Load q={q}>{({ customers }) => (
        <div className="scroll"><table className="table"><thead><tr><th>Name</th><th>Joined</th><th>Orders</th><th>Value</th><th /></tr></thead>
          <tbody>{customers.map((c) => <tr key={c.id}><td>{c.name}<small><Email value={c.email} name={c.name} /></small></td><td>{day(c.created_at)}</td><td>{c.orders}</td><td>{money(c.total)}</td>
            <td>{c.role === "admin" ? <span className="badge">Staff</span> : <button className="link" onClick={() => api(`/admin/customers/${c.id}/reset`, {}).then((r) => { setLink({ name: c.name, url: window.location.origin + r.path }); window.scrollTo(0, 0); }).catch((e) => toast(e.message, true))}>Reset link</button>}</td></tr>)}</tbody></table></div>
      )}</Load>
    </>
  );
}

function Coupons() {
  const q = useLoad("/admin/coupons");
  const [editing, setEditing] = useState({});
  return (
    <>
      <h1>Coupons</h1>
      <Load q={q}>{({ coupons }) => (
        <div className="scroll"><table className="table"><thead><tr><th>Code</th><th>Off</th><th>Minimum</th><th>For</th><th>Ends</th><th>Active</th><th /></tr></thead>
          <tbody>{coupons.map((c) => <tr key={c.code}><td><b>{c.code}</b></td><td>{c.percent}%</td><td>{c.min_total ? money(c.min_total) : "None"}</td><td>{c.first_order ? "First order" : "Everyone"}</td><td>{c.expires_on ? day(c.expires_on + "T12:00:00") : "Never"}</td><td>{c.active ? "Yes" : "No"}</td><td><button className="link" onClick={() => setEditing(c)}>Edit</button></td></tr>)}</tbody></table></div>
      )}</Load>
      <div className="panel">
        <h2>{editing.code ? `Edit ${editing.code}` : "New code"}</h2>
        <Form key={editing.code || "new"} onSubmit={async (d, form) => {
          await api("/admin/coupons", { ...d, min_total: cents(d.min_total), first_order: !!d.first_order, active: !!d.active });
          form.reset(); setEditing({}); q.reload(); return "Saved.";
        }}>
          <Field label="Code" name="code" className="third" defaultValue={editing.code} readOnly={!!editing.code} />
          <Field label="Percent off" name="percent" type="number" min="1" max="90" className="third" defaultValue={editing.percent} />
          <Field label="Minimum bag (USD)" name="min_total" type="number" min="0" step="0.01" className="third" defaultValue={editing.min_total ? editing.min_total / 100 : ""} />
          <Field label="Ends on (optional)" name="expires_on" type="date" className="third" defaultValue={editing.expires_on || ""} />
          <label className="check"><input type="checkbox" name="first_order" defaultChecked={editing.first_order} /> First order only</label>
          <label className="check"><input type="checkbox" name="active" defaultChecked={editing.active ?? true} /> Active</label>
          <div className="actions"><button className="btn">Save code</button>{editing.code && <button type="button" className="btn ghost" onClick={() => setEditing({})}>New code instead</button>}</div>
        </Form>
      </div>
    </>
  );
}

function Messages() {
  const q = useLoad("/admin/messages");
  return (
    <>
      <h1>Messages</h1>
      <Load q={q}>{({ messages }) => messages.length === 0 ? <Empty title="No messages" text="Messages from the help page appear here." label={null} /> : messages.map((m) => (
        <article className="panel thread" key={m.id}>
          <p><b>{m.subject}</b> <small>{m.name}, <Email value={m.email} name={m.name} />, {when(m.created_at)}</small></p><p>{m.body}</p>
          {m.status === "open" ? (
            <Form onSubmit={async (d) => { await api(`/admin/messages/${m.id}`, d); q.reload(); }}>
              <Field label={m.user_id ? "Reply (shown in their account)" : "Note (this visitor has no account; reply from your own email)"} as="textarea" name="reply" rows={2} />
              <button className="btn small">{m.user_id ? "Send reply" : "Mark as handled"}</button>
            </Form>
          ) : <blockquote><small>{m.reply ? "Your reply" : "Handled"}</small>{m.reply}</blockquote>}
        </article>
      ))}</Load>
    </>
  );
}

function Reviews() {
  const q = useLoad("/admin/reviews");
  const { toast, loadProducts } = useStore();
  return (
    <>
      <h1>Reviews</h1>
      <Load q={q}>{({ reviews }) => reviews.length === 0 ? <Empty title="No reviews yet" text="Customer reviews appear here for moderation." label={null} /> : reviews.map((r) => (
        <article className="panel thread" key={r.id}>
          <p><Stars value={r.stars} /> <b>{r.product}</b> <small>{r.name}, {day(r.created_at)}{r.verified && " · Verified purchase"}</small></p>
          <p>{r.title && <b>{r.title}. </b>}{r.body}</p>
          <button className="link" onClick={() => api(`/admin/reviews/${r.id}`, { hidden: !r.hidden }).then(() => { q.reload(); loadProducts(); }).catch((e) => toast(e.message, true))}>{r.hidden ? "Show in the shop" : "Hide from the shop"}</button>
        </article>
      ))}</Load>
    </>
  );
}

export default function Admin() {
  useTitle("Store admin");
  const { user } = useStore();
  const { pathname } = useLocation();
  if (user === undefined) return <Loading />;
  if (!user) return <Navigate replace to="/signin" state={{ from: pathname }} />;
  if (user.role !== "admin") return <section className="wrap sec"><Empty title="Staff only" text="This area is for the people who run the shop." to="/" label="Go to the home page" /></section>;
  return (
    <section className="wrap shell">
      <aside>
        <p><b>Store admin</b><small><Email value={user.email} name="the store admin" /></small></p>
        <nav aria-label="Admin">
          {[["", "Overview"], ["/orders", "Orders"], ["/deliveries", "Deliveries"], ["/products", "Products"], ["/inventory", "Inventory"], ["/questions", "Questions"], ["/customers", "Customers"], ["/coupons", "Coupons"], ["/messages", "Messages"], ["/reviews", "Reviews"]]
            .map(([to, label]) => <NavLink key={label} to={`/admin${to}`} end={!to}>{label}</NavLink>)}
        </nav>
      </aside>
      <div className="shell-main page" key={pathname}>
        <Routes>
          <Route index element={<Overview />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:number" element={<Order />} />
          <Route path="deliveries" element={<Deliveries />} />
          <Route path="inventory" element={<Inventory />} />
          <Route path="questions" element={<Questions />} />
          <Route path="products" element={<Products />} />
          <Route path="products/new" element={<EditProduct />} />
          <Route path="products/:id" element={<EditProduct />} />
          <Route path="customers" element={<Customers />} />
          <Route path="coupons" element={<Coupons />} />
          <Route path="messages" element={<Messages />} />
          <Route path="reviews" element={<Reviews />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
    </section>
  );
}
