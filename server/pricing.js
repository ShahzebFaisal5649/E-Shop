// All money is whole cents, and every total is worked out here, never taken from the browser.
export const FREE_FROM = 5000;
export const TAX_RATE = 0.08;
export const METHODS = { standard: 599, express: 999, overnight: 1999 };

export function totals(lines, method = "standard", percent = 0) {
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const discount = Math.round((subtotal * percent) / 100);
  const shipping = !subtotal ? 0 : method === "standard" && subtotal >= FREE_FROM ? 0 : METHODS[method];
  const tax = Math.round((subtotal - discount) * TAX_RATE);
  return { subtotal, discount, shipping, tax, total: subtotal - discount + shipping + tax, percent };
}
