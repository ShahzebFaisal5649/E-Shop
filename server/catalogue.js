// The opening catalogue, written once into an empty products table. The store admin edits it afterwards.
// [name, price in cents, previous price, category, badge, unsplash photo, 3D model, stock, tags, description, features]
const rows = [
  ["Car Phone Holder", 1999, 2999, "electronics", "Sale", "1449965408869-eaa3f722e40d", "", 60, "car phone holder mount", "Universal magnetic car mount with 360 degree rotation and a firm grip for any smartphone.", "Magnetic head|360 degree rotation|Vent or dashboard fitting"],
  ["Ice Skates", 4999, null, "sports", "", "1515703407324-5f753afd8be8", "", 18, "sports skating winter ice", "Hockey-style ice skates with reinforced ankle support and stainless blades.", "Reinforced ankle|Stainless blades|Lace closure"],
  ["Phone Lens Kit", 3999, null, "electronics", "", "1516035069371-29a1b244cc32", "", 35, "camera lens photography phone", "Five clip-on lenses: fisheye, macro, wide angle, telephoto and polariser.", "Five lenses|Universal clip|Carry pouch"],
  ["Portable Blender", 5999, 7999, "home", "Hot", "1610970881699-44a5587cabec", "blender", 26, "blender kitchen smoothie portable", "USB-C rechargeable mini blender with six stainless blades, BPA free.", "USB-C charging|Six stainless blades|BPA free"],
  ["Scented Candles Set", 1999, null, "home", "", "1602874801007-bd458bb1b8b6", "candle", 80, "candles home decor aromatherapy", "Six soy-wax candles in calming scents, around 40 hours of burn each.", "Six candles|Soy wax|About 40 hours each"],
  ["Merino Sweater", 3999, null, "fashion", "", "1620799140408-edc6dcb6d633", "", 44, "sweater clothing winter fashion", "Soft merino blend crewneck. Breathable, warm and plain in the best way.", "Merino blend|Crew neck|Machine washable"],
  ["Wireless Charger", 2999, null, "electronics", "", "1615526675159-e248c3021d3f", "charger", 90, "charger wireless phone", "15 W Qi charging pad with an LED indicator, for any Qi-enabled device.", "15 W output|Qi standard|LED indicator"],
  ["Yoga Mat Pro", 2499, 3499, "sports", "Sale", "1592432678016-e910b452f9a2", "mat", 52, "yoga mat fitness sports", "Thick non-slip TPE mat with alignment lines and a carrying strap.", "Non-slip TPE|Alignment lines|Carrying strap"],
  ["Wi-Fi Range Extender", 3999, null, "electronics", "", "1606904825846-647eb07f5be2", "", 33, "wifi router internet extender", "Dual-band AC1200 booster that plugs in and pairs in a minute.", "AC1200 dual band|One-button pairing|Ethernet port"],
  ["Chronograph Wrist Watch", 8999, null, "fashion", "", "1524592094714-0f0654e20314", "watch", 21, "watch fashion accessories", "Stainless-steel chronograph with sapphire crystal, date display and leather strap.", "Stainless steel case|Sapphire crystal|Leather strap"],
  ["Noise-Cancelling Headphones", 14999, 19999, "electronics", "New", "1505740420928-5e560c06d30e", "headphones", 40, "headphones audio anc music", "Over-ear headphones with active noise cancelling and a 30-hour battery.", "Active noise cancelling|30-hour battery|Over-ear cushions"],
  ["Woven Door Rug", 2499, null, "home", "", "1600166898405-da9535204843", "", 29, "doormat rug home decor entrance", "Hard-wearing anti-slip entrance rug with a geometric border.", "Anti-slip backing|Geometric border|Shake clean"],
  ["Nail Polish Set", 1499, null, "beauty", "", "1604654894610-df63bc536371", "", 75, "nail polish beauty makeup", "Twelve gel-effect shades that dry quickly and resist chipping.", "Twelve shades|Quick drying|Chip resistant"],
  ["Smart Fitness Band", 7999, 9999, "electronics", "New", "1575311373937-040b8e1fd5b6", "band", 48, "smartwatch fitness tracker health", "Heart rate, SpO2 and sleep tracking with GPS and a 7-day battery.", "Heart rate and SpO2|Built-in GPS|7-day battery"],
  ["Bluetooth Speaker", 4999, null, "electronics", "", "1608043152269-423dbba4e7e1", "speaker", 57, "speaker bluetooth audio portable", "IPX7 waterproof speaker with 24 hours of playtime and a built-in microphone.", "IPX7 waterproof|24-hour playtime|Built-in microphone"],
  ["Laptop Stand", 3499, null, "electronics", "", "1623251606108-512c7c4a3507", "", 64, "laptop stand desk ergonomic", "Folding aluminium stand with six height settings.", "Folding aluminium|Six heights|Fits most laptops"],
  ["Polarised Sunglasses", 2999, 4999, "fashion", "Sale", "1572635196237-14b3f281503f", "", 38, "sunglasses fashion uv accessories", "UV400 polarised lenses in a light TR90 frame.", "UV400 polarised|TR90 frame|Hard case"],
  ["Travel Backpack 40L", 6999, null, "fashion", "", "1553062407-98eeb64c6a62", "", 31, "backpack travel bag outdoor", "Water-resistant 40 litre pack with a laptop sleeve and hidden back pocket.", "40 litres|Laptop sleeve|Water resistant"],
  ["Coffee Maker Pro", 8999, null, "home", "", "1608354580875-30bd4168b351", "", 14, "coffee maker kitchen brewing", "Programmable coffee machine with auto-brew and keep-warm.", "Programmable start|Auto-brew|Keep-warm plate"],
  ["Resistance Bands Set", 1999, null, "sports", "", "1517836357463-d25dfeac3438", "", 70, "bands fitness workout sports", "Five latex bands from light to heavy, with a carry bag.", "Five resistance levels|Latex|Carry bag"],
];

export const photo = (id) => `https://images.unsplash.com/photo-${id}?w=800&h=650&fit=crop&q=75`;

export const PRODUCTS = rows.map(([name, price, original, category, badge, img, model, stock, tags, description, features]) =>
  ({ name, price, original, category, badge, image: photo(img), model, stock, tags, description, features: features.replaceAll("|", "\n") }));

export const COUPONS = [["SAVE10", 10, false], ["WELCOME15", 15, true], ["ESHOP20", 20, false]];
