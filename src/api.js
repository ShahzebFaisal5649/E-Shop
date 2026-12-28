export async function api(path, body, method = body === undefined ? "GET" : "POST") {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method, credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-Requested-With": "eshop" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("You appear to be offline. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong. Please try again."), { status: res.status });
  return data;
}

export const money = (cents) => `$${(cents / 100).toFixed(2)}`;
export const day = (iso) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
export const when = (iso) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const CATEGORIES = { electronics: "Electronics", fashion: "Fashion", home: "Home", sports: "Sports", beauty: "Beauty" };
export const COUNTRIES = ["United States", "United Kingdom", "Canada", "Australia", "Pakistan", "Other"];
export const STATUS = { placed: "Placed", packed: "Packed", shipped: "On the way", delivered: "Delivered", cancelled: "Cancelled" };
export const METHOD = {
  standard: ["Standard delivery", "5 to 7 business days"],
  express: ["Express delivery", "2 to 3 business days"],
  overnight: ["Next-day delivery", "Next business day"],
};
