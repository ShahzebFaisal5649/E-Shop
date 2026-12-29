import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { api, day } from "../api.js";
import { useStore } from "../store.jsx";
import { Empty, Field, Form, Load, Loading, Password, useLoad, useTitle } from "../ui.jsx";

function AuthPage({ title, text, children, foot }) {
  return (
    <section className="wrap auth">
      <div className="auth-art" aria-hidden="true"><img src="/products/shelf.jpg" alt="" /></div>
      <div><h1>{title}</h1><p>{text}</p>{children}<p>{foot}</p></div>
    </section>
  );
}

// Where to go once signed in: back where the visitor was, or their account.
const useAfter = () => useLocation().state?.from || "/account";

export function SignIn() {
  useTitle("Sign in");
  const { user, signedIn } = useStore();
  const after = useAfter(), go = useNavigate();
  if (user) return <Navigate replace to={after} />;
  return (
    <AuthPage title="Sign in" text="Your bag, orders and saved items, on any device."
      foot={<>New here? <Link to="/register" state={{ from: after }}>Create an account</Link>. Forgotten your password? <Link to="/help">Send us a message</Link> and the store will give you a reset link.</>}>
      <Form onSubmit={async (data) => { const { user: u } = await api("/signin", data); await signedIn(u); go(after, { replace: true }); }}>
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Password label="Password" name="password" autoComplete="current-password" />
        <button className="btn wide">Sign in</button>
      </Form>
    </AuthPage>
  );
}

export function Register() {
  useTitle("Create account");
  const { user, signedIn } = useStore();
  const after = useAfter(), go = useNavigate();
  const [pw, setPw] = useState("");
  const score = [pw.length >= 8, pw.length >= 12, /[A-Z]/.test(pw) && /[a-z]/.test(pw), /\d/.test(pw), /[\W_]/.test(pw)].filter(Boolean).length;
  if (user) return <Navigate replace to={after} />;
  return (
    <AuthPage title="Create an account" text="It takes a name, an email and a password."
      foot={<>Already registered? <Link to="/signin" state={{ from: after }}>Sign in</Link></>}>
      <Form onSubmit={async (data) => {
        if (data.password !== data.confirm) throw new Error("The two passwords do not match.");
        if (!data.terms) throw new Error("Please accept the terms.");
        const { user: u } = await api("/register", data); await signedIn(u); go(after, { replace: true });
      }}>
        <Field label="Your name" name="name" autoComplete="name" />
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Password label="Password" name="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <div className="meter"><meter min="0" max="5" low="2" high="3" optimum="5" value={score} /><small>{pw ? ["Too short", "Weak", "Fair", "Good", "Strong", "Very strong"][score] : "At least 8 characters"}</small></div>
        <Password label="Confirm password" name="confirm" autoComplete="new-password" />
        <label className="check"><input type="checkbox" name="terms" /> <span>I agree to the <Link to="/help#privacy">terms and privacy notes</Link></span></label>
        <button className="btn wide">Create account</button>
      </Form>
    </AuthPage>
  );
}

export function Reset() {
  useTitle("New password");
  const { token } = useParams();
  const { refreshMe, loadBag } = useStore();
  const go = useNavigate();
  return (
    <AuthPage title="Choose a new password" text="This link works once." foot={<Link to="/signin">Back to sign in</Link>}>
      <Form onSubmit={async (data) => { await api(`/reset/${token}`, data); await refreshMe(); await loadBag(); go("/account", { replace: true }); }}>
        <Password label="New password" name="password" autoComplete="new-password" />
        <button className="btn wide">Save password</button>
      </Form>
    </AuthPage>
  );
}

function MyMessages({ version }) {
  const q = useLoad(`/messages?v=${version}`);
  return (
    <Load q={q}>{({ messages }) => messages.length > 0 && (
      <section className="wrap sec narrow">
        <h2>Your messages</h2>
        {messages.map((m) => (
          <article className="panel thread" key={m.id}>
            <p><b>{m.subject}</b> <small>{day(m.created_at)}</small></p><p>{m.body}</p>
            {m.reply ? <blockquote><small>Reply from the shop</small>{m.reply}</blockquote> : <small>{m.status === "open" ? "Waiting for a reply" : "Closed"}</small>}
          </article>
        ))}
      </section>
    )}</Load>
  );
}

const FAQ = [
  ["How long does delivery take?", "You choose the day and time window at checkout: from 5 business days for standard, from 2 for express, or the next business day. You can move it until the parcel leaves."],
  ["How do I pay?", "In cash, to the courier, when your order arrives. Online payment is not enabled, and the shop never asks for card details."],
  ["What is the return policy?", "Unused items in their original packaging can be returned within 30 days of delivery. Open the order in your account and choose Request a return."],
  ["Can I cancel an order?", "Yes, until it is shipped. Open the order in your account and choose Cancel order."],
  ["Do you send email?", "No. Order updates and replies appear in your account under notifications."],
];

export function Help() {
  useTitle("Help");
  const { user } = useStore();
  const { hash } = useLocation();
  const [chars, setChars] = useState(0);
  const [version, setVersion] = useState(0);
  useEffect(() => { if (hash) setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 80); }, [hash]);
  return (
    <>
      <div className="wrap title"><h1>Help and contact</h1><p>Questions about an order, a return or a product.</p></div>
      <section className="wrap sec split">
        {user === undefined ? <Loading /> : (
          <Form key={user?.id || 0} onSubmit={async (data, form) => {
            await api("/messages", data);
            form.reset(); setChars(0); setVersion((v) => v + 1);
            return user ? "Sent to the store. Replies appear on this page and in your notifications." : "Sent to the store. It will reply to the address you gave.";
          }}>
            <Field label="Name" name="name" className="half" defaultValue={user?.name} autoComplete="name" />
            <Field label="Email" name="email" type="email" className="half" defaultValue={user?.email} autoComplete="email" />
            <Field label="Subject" name="subject" as="select" defaultValue=""><option value="">Choose a subject</option>{["Order", "Return or refund", "Product question", "Delivery", "Feedback", "Other"].map((s) => <option key={s}>{s}</option>)}</Field>
            <label className="field">Message<textarea name="body" rows={6} maxLength={1000} onChange={(e) => setChars(e.target.value.length)} /><small>{chars} of 1000</small></label>
            <button className="btn">Send message</button>
          </Form>
        )}
        <aside className="panel" id="faq">
          <h2>Common questions</h2>
          {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </aside>
      </section>
      {user && <MyMessages version={version} />}
      <section className="wrap sec narrow" id="credits">
        <h2>Photo and 3D credits</h2>
        <p>3D models and the product pictures rendered from them. Logos and maker's marks were painted out and files compressed for the web.</p>
        <ul>
          <li>Chronograph Watch and Sunglasses by Darmstadt Graphics Group, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></li>
          <li>Materials Variants Shoe by Shopify, CC BY 4.0</li>
          <li>Anisotropy Barn Lamp by Wayfair, CC BY 4.0</li>
          <li>Sheen Chair by Wayfair, CC0</li>
          <li><a href="https://polyhaven.com">Poly Haven</a> (CC0): camera, alarm clock, ukulele, desk lamp, vase, binoculars, chess set, cassette radio, succulent, lounge chair, kettle, cardboard box, studio lighting and wood textures</li>
        </ul>
        <p>3D models from the <a href="https://github.com/KhronosGroup/glTF-Sample-Assets">Khronos glTF Sample Assets</a> collection are used under the licences above. Other product photos are from <a href="https://unsplash.com/license">Unsplash</a>.</p>
      </section>
      <section className="wrap sec narrow" id="privacy">
        <h2>Privacy and terms</h2>
        <p>The shop keeps what it needs to run your account: your name, email, a salted hash of your password, addresses, bag, wishlist, orders, reviews, questions and messages. Your session is held in a cookie that scripts cannot read. Before you sign in, your bag and wishlist are saved on this device only.</p>
        <p>You can close your account from account settings. Order records are kept, with your account details removed from the profile.</p>
        <p>Prices are in US dollars. An order is accepted when it is placed and paid for in cash on delivery.</p>
      </section>
    </>
  );
}

export const NotFound = () => {
  useTitle("Page not found");
  return <section className="wrap sec"><Empty title="Page not found" text="That address does not lead anywhere." to="/" label="Go to the home page" /></section>;
};
