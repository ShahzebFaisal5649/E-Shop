// A calendar file for a booked delivery window, so the day is not missed. Times are local to whoever opens it.
const stamp = (date, time) => `${date.replaceAll("-", "")}T${time.replace(":", "")}00`;
const clean = (text) => String(text).replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");

export function deliveryEvent({ number, delivery_date: date, delivery_slot: slot, line, city, total }, now = new Date()) {
  const [from, to] = slot.split(" to ");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//E-Shop//Delivery//EN", "BEGIN:VEVENT",
    `UID:${number}@e-shop`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, "")}`,
    `DTSTART:${stamp(date, from)}`, `DTEND:${stamp(date, to)}`,
    `SUMMARY:${clean(`E-Shop delivery, order ${number}`)}`, `LOCATION:${clean(`${line}, ${city}`)}`,
    `DESCRIPTION:${clean(`Have $${(total / 100).toFixed(2)} ready in cash for the courier.`)}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Delivery today", "TRIGGER:-PT1H", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
}

export function saveDeliveryEvent(order) {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([deliveryEvent(order)], { type: "text/calendar" })), download: `delivery-${order.number}.ics` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
