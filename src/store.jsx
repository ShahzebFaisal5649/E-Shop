// Who is signed in, the catalogue, the bag and the wishlist. A visitor's bag is kept on this device
// and moves into the account at sign in.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./api.js";
import { colourImage, pickColour } from "../server/options.js";

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

// Carry over a bag saved by the earlier version of the site, and drop its browser-only accounts.
function guestBag() {
  const saved = read("eshop_bag", null);
  if (saved) return saved;
  const old = [
    ...read("eshop_cart", []).map((i) => ({ id: i.id, quantity: i.quantity || 1, later: false })),
    ...read("eshop_later", []).map((id) => ({ id, quantity: 1, later: true })),
  ];
  ["eshop_users", "eshop_user", "eshop_cart", "eshop_later"].forEach((k) => localStorage.removeItem(k));
  return old;
}

export function StoreProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const [unread, setUnread] = useState(0);
  const [products, setProducts] = useState(null);
  const [error, setError] = useState("");
  const [bag, setBag] = useState(guestBag);
  const [wishlist, setWishlist] = useState(() => read("eshop_wishlist", []));
  const [compare, setCompare] = useState(() => read("eshop_compare", []));
  const [theme, setTheme] = useState(() => (localStorage.getItem("eshop_theme") === "dark" ? "dark" : "light"));
  const [toasts, setToasts] = useState([]);
  const count = useRef(0);

  const toast = useCallback((text, bad) => {
    const id = ++count.current;
    setToasts((t) => [...t.slice(-2), { id, text, bad }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
  }, []);

  const loadProducts = useCallback(async () => {
    try { setProducts((await api("/products")).products); setError(""); }
    catch (e) { setError(e.message); setProducts((p) => p || []); }
  }, []);

  const loadBag = useCallback(async () => {
    const data = await api("/bag");
    setBag(data.items); setWishlist(data.wishlist);
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const data = await api("/me");
      setUser(data.user); setUnread(data.unread || 0);
      return data.user;
    } catch { setUser(null); return null; }
  }, []);

  useEffect(() => {
    loadProducts();
    refreshMe().then((u) => u && loadBag().catch(() => {}));
  }, [loadProducts, refreshMe, loadBag]);

  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem("eshop_theme", theme); }, [theme]);
  useEffect(() => { write("eshop_compare", compare); }, [compare]);
  useEffect(() => { if (user === null) { write("eshop_bag", bag); write("eshop_wishlist", wishlist); } }, [bag, wishlist, user]);

  const signedIn = useCallback(async (u) => {
    const items = read("eshop_bag", []), wish = read("eshop_wishlist", []);
    const data = await api("/bag/merge", { items, wishlist: wish });
    localStorage.removeItem("eshop_bag"); localStorage.removeItem("eshop_wishlist");
    setBag(data.items); setWishlist(data.wishlist); setUser(u);
    refreshMe();
  }, [refreshMe]);

  const signedOut = useCallback(() => {
    localStorage.removeItem("eshop_bag"); localStorage.removeItem("eshop_wishlist");
    setUser(null); setBag([]); setWishlist([]); setUnread(0);
  }, []);

  const byId = useMemo(() => new Map((products || []).map((p) => [p.id, p])), [products]);

  // Bag lines joined to the current catalogue, so prices and photos are never stale.
  const lines = useMemo(() => bag.map((i) => {
    const p = byId.get(i.id);
    if (!p) return null;
    const option = pickColour(p.model, i.option);
    return { ...i, option, product: { ...p, image: colourImage(p.image, p.model, option) } };
  }).filter(Boolean), [bag, byId]);

  const setItem = useCallback(async (id, quantity, later = false, option) => {
    quantity = Math.max(0, Math.min(20, quantity));
    setBag((b) => {
      if (!quantity) return b.filter((i) => i.id !== id);
      const keep = option ?? b.find((i) => i.id === id)?.option;
      const line = { id, quantity, later, option: keep };
      return b.some((i) => i.id === id) ? b.map((i) => (i.id === id ? line : i)) : [...b, line];
    });
    if (user) {
      try { await api(`/bag/${id}`, { quantity, later, option }, "PUT"); }
      catch (e) { toast(e.message, true); loadBag(); }
    }
  }, [user, toast, loadBag]);

  const add = useCallback((id, qty = 1, quiet, option) => {
    const p = byId.get(id);
    if (!p) return;
    if (p.stock < 1) return toast(`${p.name} is out of stock`, true);
    const have = bag.find((i) => i.id === id && !i.later)?.quantity || 0;
    const next = Math.min(20, p.stock, have + qty);
    if (next === have && !option) return toast(`You already have all we can send of ${p.name}`, true);
    setItem(id, next, false, option);
    if (!quiet) toast(`${p.name}${option ? ` in ${option}` : ""} added to your bag`);
  }, [bag, byId, setItem, toast]);

  const toggleWish = useCallback(async (id) => {
    const on = !wishlist.includes(id);
    setWishlist((w) => (on ? [id, ...w] : w.filter((x) => x !== id)));
    toast(`${byId.get(id)?.name} ${on ? "saved to" : "removed from"} your wishlist`);
    if (user) {
      try { await api(`/wishlist/${id}`, { on }, "PUT"); }
      catch (e) { toast(e.message, true); loadBag(); }
    }
  }, [wishlist, user, byId, toast, loadBag]);

  const toggleCompare = useCallback((id) => {
    if (compare.includes(id)) return setCompare(compare.filter((x) => x !== id));
    if (compare.filter((x) => byId.has(x)).length >= 3) return toast("You can compare three products at a time", true);
    setCompare([...compare, id]);
  }, [compare, byId, toast]);

  const emptyBag = useCallback(async () => {
    setBag((b) => b.filter((i) => i.later));
    if (user) await api("/bag", undefined, "DELETE").catch(() => loadBag());
  }, [user, loadBag]);

  const value = {
    user, setUser, unread, setUnread, products, error, loadProducts, byId, lines, loadBag, setItem, add, emptyBag,
    wishlist, toggleWish, compare, setCompare, toggleCompare, theme, setTheme, toast, toasts, signedIn, signedOut, refreshMe,
    bagCount: lines.filter((l) => !l.later).reduce((s, l) => s + l.quantity, 0),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
