// Shared by the API and the shop front: which products have a 3D model, and their colours.
export const MODEL_NAMES = ["watch", "sunglasses", "sneaker", "chair", "barnlamp", "camera", "clock", "ukulele", "desklamp", "vase", "binoculars", "chess", "speaker", "plant", "loungechair", "kettle"];

// `variant` is the index of the colourway inside the model file. The first entry is the default.
export const COLOURS = {
  watch: [{ name: "Gold", variant: 1, hex: "#b08a3e" }, { name: "White", variant: 0, hex: "#e8e6e1" }, { name: "Green", variant: 2, hex: "#7fa582" }, { name: "Red", variant: 3, hex: "#a3232a" }],
  sneaker: [{ name: "Midnight", variant: 0, hex: "#17649a" }, { name: "Beach", variant: 1, hex: "#c79c98" }, { name: "Street", variant: 2, hex: "#1d1c1b" }],
  chair: [{ name: "Mango", variant: 0, hex: "#e2561f" }, { name: "Peacock", variant: 1, hex: "#1d6470" }],
};

export const coloursFor = (model) => COLOURS[model] || [];
// The database only ever holds full web addresses, so a shop still running the earlier code keeps
// showing every photo. This build ships the same pictures itself and shows its own copy.
const RAW = "https://raw.githubusercontent.com/ShahzebFaisal5649/E-Shop/e9a23ea7e2e25f5ed4af1f699a904a10b31dc655/public";
export const renderUrl = (path) => (path.startsWith("/products/") ? RAW + path : path);
const PHOTOS = {
  "1795426726405-aa8f4929cef0": "car-phone-holder", "1449965408869-eaa3f722e40d": "car-phone-holder",
  "1768563764259-2dd7ccae5fd9": "ice-skates", "1515703407324-5f753afd8be8": "ice-skates",
  "1537029031538-d80be9043a60": "phone-lens-kit", "1516035069371-29a1b244cc32": "phone-lens-kit",
  "1610970881699-44a5587cabec": "portable-blender", "1602874801007-bd458bb1b8b6": "scented-candles-set",
  "1620799140408-edc6dcb6d633": "merino-sweater", "1615526675159-e248c3021d3f": "wireless-charger",
  "1592432678016-e910b452f9a2": "yoga-mat-pro",
  "1733810763720-4c83af0668ea": "wi-fi-range-extender", "1606904825846-647eb07f5be2": "wi-fi-range-extender",
  "1505740420928-5e560c06d30e": "noise-cancelling-headphones", "1600166898405-da9535204843": "woven-door-rug",
  "1604654894610-df63bc536371": "nail-polish-set", "1575311373937-040b8e1fd5b6": "smart-fitness-band",
  "1544765293-9bc7486a8dfa": "bluetooth-speaker", "1608043152269-423dbba4e7e1": "bluetooth-speaker",
  "1787366681962-4a435fb6a8ea": "laptop-stand", "1623251606108-512c7c4a3507": "laptop-stand",
  "1794843620088-129563260938": "travel-backpack-40l", "1553062407-98eeb64c6a62": "travel-backpack-40l",
  "1534516484460-0b6099615d5a": "coffee-maker-pro", "1608354580875-30bd4168b351": "coffee-maker-pro",
  "1584827386916-b5351d3ba34b": "resistance-bands-set", "1517836357463-d25dfeac3438": "resistance-bands-set",
};
// Version 1 photos of the two products that now have renders, still recorded on older orders.
const RENDERED = { "1524592094714-0f0654e20314": "watch", "1572635196237-14b3f281503f": "sunglasses" };
export function localImage(url = "") {
  if (url.startsWith(RAW)) return url.slice(RAW.length);
  const id = url.match(/^https:\/\/images\.unsplash\.com\/photo-([\w-]+)/)?.[1];
  if (RENDERED[id]) return `/products/${RENDERED[id]}.jpg`;
  return PHOTOS[id] ? `/photos/${PHOTOS[id]}.jpg` : url;
}

// The colour a bag line or order keeps: the one asked for if the product has it, otherwise the default.
export const pickColour = (model, name) => (coloursFor(model).find((c) => c.name === name) || coloursFor(model)[0])?.name || "";
export function colourImage(image, model, name) {
  const colour = coloursFor(model).find((c) => c.name === name);
  return colour && localImage(image) === `/products/${model}.jpg` ? renderUrl(`/products/${model}-${colour.variant}.jpg`) : image;
}
