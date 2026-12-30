import { renderUrl } from "./options.js";
// The opening catalogue, written once into an empty products table. The store admin edits it afterwards.
// [name, price in cents, previous price, category, badge, unsplash photo, 3D model, stock, tags, description, features]
const rows = [
  ["Car Phone Holder", 1999, 2999, "electronics", "Sale", "1795426726405-aa8f4929cef0", "", 60, "car phone holder mount", "Universal magnetic car mount with 360 degree rotation and a firm grip for any smartphone.", "Magnetic head|360 degree rotation|Vent or dashboard fitting"],
  ["Ice Skates", 4999, null, "sports", "", "1768563764259-2dd7ccae5fd9", "", 18, "sports skating winter ice", "Lace-up figure skates with firm ankle support and stainless blades.", "Firm ankle support|Stainless blades|Lace closure"],
  ["Phone Lens Kit", 3999, null, "electronics", "", "1537029031538-d80be9043a60", "", 35, "camera lens photography phone", "Five clip-on lenses: fisheye, macro, wide angle, telephoto and polariser.", "Five lenses|Universal clip|Carry pouch"],
  ["Portable Blender", 5999, 7999, "home", "Hot", "1610970881699-44a5587cabec", "", 26, "blender kitchen smoothie portable", "USB-C rechargeable mini blender with six stainless blades, BPA free.", "USB-C charging|Six stainless blades|BPA free"],
  ["Scented Candles Set", 1999, null, "home", "", "1602874801007-bd458bb1b8b6", "", 80, "candles home decor aromatherapy", "Six soy-wax candles in calming scents, around 40 hours of burn each.", "Six candles|Soy wax|About 40 hours each"],
  ["Merino Sweater", 3999, null, "fashion", "", "1620799140408-edc6dcb6d633", "", 44, "sweater clothing winter fashion", "Soft merino blend crewneck. Breathable, warm and plain in the best way.", "Merino blend|Crew neck|Machine washable"],
  ["Wireless Charger", 2999, null, "electronics", "", "1615526675159-e248c3021d3f", "", 90, "charger wireless phone", "15 W Qi charging pad with an LED indicator, for any Qi-enabled device.", "15 W output|Qi standard|LED indicator"],
  ["Yoga Mat Pro", 2499, 3499, "sports", "Sale", "1592432678016-e910b452f9a2", "", 52, "yoga mat fitness sports", "Thick non-slip TPE mat with alignment lines and a carrying strap.", "Non-slip TPE|Alignment lines|Carrying strap"],
  ["Wi-Fi Range Extender", 3999, null, "electronics", "", "1733810763720-4c83af0668ea", "", 33, "wifi router internet extender", "Dual-band AC1200 booster that plugs in and pairs in a minute.", "AC1200 dual band|One-button pairing|Ethernet port"],
  ["Chronograph Wrist Watch", 8999, null, "fashion", "", "local:watch", "watch", 21, "watch fashion accessories", "Analogue and digital chronograph with a rugged case, world-time bezel and a ribbed strap. Four colours.", "Analogue and digital time|World-time bezel|Four colours"],
  ["Noise-Cancelling Headphones", 14999, 19999, "electronics", "New", "1505740420928-5e560c06d30e", "", 40, "headphones audio anc music", "Over-ear headphones with active noise cancelling and a 30-hour battery.", "Active noise cancelling|30-hour battery|Over-ear cushions"],
  ["Woven Door Rug", 2499, null, "home", "", "1600166898405-da9535204843", "", 29, "doormat rug home decor entrance", "Hard-wearing anti-slip entrance rug with a geometric border.", "Anti-slip backing|Geometric border|Shake clean"],
  ["Nail Polish Set", 1499, null, "beauty", "", "1604654894610-df63bc536371", "", 75, "nail polish beauty makeup", "Twelve gel-effect shades that dry quickly and resist chipping.", "Twelve shades|Quick drying|Chip resistant"],
  ["Smart Fitness Band", 7999, 9999, "electronics", "New", "1575311373937-040b8e1fd5b6", "", 48, "smartwatch fitness tracker health", "Heart rate, SpO2 and sleep tracking with GPS and a 7-day battery.", "Heart rate and SpO2|Built-in GPS|7-day battery"],
  ["Bluetooth Speaker", 4999, null, "electronics", "", "1544765293-9bc7486a8dfa", "", 57, "speaker bluetooth audio portable", "IPX7 waterproof speaker with 24 hours of playtime and a built-in microphone.", "IPX7 waterproof|24-hour playtime|Built-in microphone"],
  ["Laptop Stand", 3499, null, "electronics", "", "1787366681962-4a435fb6a8ea", "", 64, "laptop stand desk ergonomic", "Folding aluminium stand with six height settings.", "Folding aluminium|Six heights|Fits most laptops"],
  ["Polarised Sunglasses", 2999, 4999, "fashion", "Sale", "local:sunglasses", "sunglasses", 38, "sunglasses fashion uv accessories aviator", "Aviator sunglasses with dark polarised lenses in a thin metal frame.", "UV400 polarised|Metal aviator frame|Hard case"],
  ["Travel Backpack 40L", 6999, null, "fashion", "", "1794843620088-129563260938", "", 31, "backpack travel bag outdoor", "Water-resistant 40 litre pack with a laptop sleeve and hidden back pocket.", "40 litres|Laptop sleeve|Water resistant"],
  ["Coffee Maker Pro", 8999, null, "home", "", "1534516484460-0b6099615d5a", "", 14, "coffee maker kitchen brewing", "Pour-over coffee maker with a glass server, a cone dripper and a pack of paper filters.", "Glass server|Cone dripper|Paper filters included"],
  ["Resistance Bands Set", 1999, null, "sports", "", "1584827386916-b5351d3ba34b", "", 70, "bands fitness workout sports", "Five latex bands from light to heavy, with a carry bag.", "Five resistance levels|Latex|Carry bag"],
  ["Everyday Knit Sneaker", 6499, 7999, "fashion", "New", "local:sneaker", "sneaker", 46, "shoes sneaker trainers running knit", "A light knit upper on a soft moulded sole, made for walking all day. Three colourways.", "Breathable knit upper|Cushioned sole|Three colourways"],
  ["Velvet Accent Bench", 18900, null, "home", "New", "local:chair", "chair", 9, "chair bench sofa velvet furniture seat", "A low two-seat bench with tufted velvet cushions on solid wood legs.", "Tufted velvet|Solid wood legs|Two colours"],
  ["Leather Lounge Chair", 42900, 49900, "home", "Sale", "local:loungechair", "loungechair", 5, "chair lounge leather swivel furniture", "Mid-century lounge chair with a moulded wood shell, leather cushions and a swivel base.", "Swivel base|Moulded wood shell|Leather cushions"],
  ["Rangefinder Film Camera", 32900, null, "electronics", "", "local:camera", "camera", 7, "camera film photography 35mm rangefinder", "A classic 35 mm rangefinder with a fast fifty millimetre lens and a leather strap.", "35 mm film|50 mm lens|Leather strap"],
  ["Cassette Radio", 8499, null, "electronics", "", "local:speaker", "speaker", 16, "radio cassette boombox speaker audio retro", "Twin-speaker radio and cassette player with a carry handle and telescopic aerial.", "Twin speakers|Cassette deck|Telescopic aerial"],
  ["Soprano Ukulele", 5499, null, "home", "", "local:ukulele", "ukulele", 22, "ukulele music instrument gift", "A warm-toned soprano ukulele with a wooden body and geared tuners.", "Soprano scale|Wooden body|Geared tuners"],
  ["Swing Arm Desk Lamp", 4499, null, "home", "", "local:desklamp", "desklamp", 34, "lamp desk light office study", "An adjustable spring-balanced lamp that clamps to the edge of a desk.", "Jointed arm|Desk clamp|Steel shade"],
  ["Copper Wall Lamp", 7499, null, "home", "", "local:barnlamp", "barnlamp", 12, "lamp wall light copper barn", "A barn-style wall light with a brushed copper shade.", "Brushed copper|Wall fitting|Warm bulb included"],
  ["Twin Bell Alarm Clock", 2299, null, "home", "", "local:clock", "clock", 41, "alarm clock bell bedroom retro", "A wind-up style alarm clock with two bells and a clear dial with Roman numerals.", "Twin bells|Roman numerals|Metal case"],
  ["Ceramic Bottle Vase", 2999, null, "home", "", "local:vase", "vase", 27, "vase ceramic decor flowers", "A glazed white vase with a slender neck for a few stems or on its own.", "Glazed ceramic|Slender neck|Hand wash"],
  ["Stovetop Kettle", 5299, null, "home", "", "local:kettle", "kettle", 19, "kettle kitchen tea coffee retro", "A nickel-finish kettle with a turned wooden grip and a long spout.", "Nickel finish|Wooden grip|Long spout"],
  ["Potted Succulent", 1799, null, "home", "", "local:plant", "plant", 58, "plant succulent decor pot green", "A hardy succulent in a ribbed white pot, happy on a bright windowsill.", "Low water|White pot|Indoor"],
  ["Stone Chess Set", 6999, null, "sports", "", "local:chess", "chess", 13, "chess board game strategy gift", "A two-tone chess board with a full set of weighted pieces.", "Full set|Two-tone board|Weighted pieces"],
  ["Field Binoculars", 11900, null, "sports", "", "local:binoculars", "binoculars", 8, "binoculars outdoor birdwatching hiking", "Porro prism binoculars with a textured grip for birdwatching and long walks.", "Wide lenses|Textured grip|Centre focus"],
];

export const photo = (id) => (id.startsWith("local:") ? renderUrl(`/products/${id.slice(6)}.jpg`) : `https://images.unsplash.com/photo-${id}?w=800&h=650&fit=crop&q=75`);

export const PRODUCTS = rows.map(([name, price, original, category, badge, img, model, stock, tags, description, features]) =>
  ({ name, price, original, category, badge, image: photo(img), model, stock, tags, description, features: features.replaceAll("|", "\n") }));

export const COUPONS = [["SAVE10", 10, false], ["WELCOME15", 15, true], ["ESHOP20", 20, false]];
