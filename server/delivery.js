// Delivery days and time windows. Days are Monday to Friday, counted in UTC.
import { fail } from "./lib.js";

export const SLOTS = ["09:00 to 12:00", "12:00 to 15:00", "15:00 to 18:00", "18:00 to 21:00"];
export const SLOT_CAPACITY = 8;
// First and last business day, counted from today, that each method may be booked for.
const WINDOW = { standard: [5, 14], express: [2, 10], overnight: [1, 1] };

export function deliveryDays(method, now = new Date()) {
  const [first, last] = WINDOW[method] || WINDOW.standard;
  const days = [];
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  for (let n = 0; n < last;) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (d.getUTCDay() === 0 || d.getUTCDay() === 6) continue;
    n += 1;
    if (n >= first) days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

export async function availability(q, method, exceptOrder = 0) {
  const days = deliveryDays(method);
  const rows = await q(
    `select delivery_date as date, delivery_slot as slot, count(*)::int as n from eshop.orders
     where status <> 'cancelled' and delivery_date between $1 and $2 and id <> $3 group by 1, 2`, [days[0], days.at(-1), exceptOrder]);
  const taken = new Map(rows.map((r) => [`${r.date} ${r.slot}`, r.n]));
  return days.map((date) => ({ date, slots: SLOTS.map((slot) => ({ slot, left: Math.max(0, SLOT_CAPACITY - (taken.get(`${date} ${slot}`) || 0)) })) }));
}

// Returns the booking, or the first free window when the shopper did not choose one.
export async function book(q, method, date, slot, exceptOrder = 0) {
  await q("select pg_advisory_xact_lock(72700232)");
  const days = await availability(q, method, exceptOrder);
  if (!date && !slot) {
    for (const d of days) { const free = d.slots.find((s) => s.left > 0); if (free) return { date: d.date, slot: free.slot }; }
    fail(409, "Every delivery window for this speed is full. Choose another speed.");
  }
  const found = days.find((d) => d.date === date)?.slots.find((s) => s.slot === slot);
  if (!found) fail(400, "Choose one of the offered delivery days and times.");
  if (!found.left) fail(409, "That delivery window has just filled up. Choose another.");
  return { date, slot };
}
