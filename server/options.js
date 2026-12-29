// Shared by the API and the shop front: which products have a 3D model, and their colours.
export const MODEL_NAMES = ["watch", "sunglasses", "sneaker", "chair", "barnlamp", "camera", "clock", "ukulele", "desklamp", "vase", "binoculars", "chess", "speaker", "plant", "loungechair", "kettle"];

// `variant` is the index of the colourway inside the model file. The first entry is the default.
export const COLOURS = {
  watch: [{ name: "Gold", variant: 1, hex: "#b08a3e" }, { name: "White", variant: 0, hex: "#e8e6e1" }, { name: "Green", variant: 2, hex: "#7fa582" }, { name: "Red", variant: 3, hex: "#a3232a" }],
  sneaker: [{ name: "Midnight", variant: 0, hex: "#17649a" }, { name: "Beach", variant: 1, hex: "#c79c98" }, { name: "Street", variant: 2, hex: "#1d1c1b" }],
  chair: [{ name: "Mango", variant: 0, hex: "#e2561f" }, { name: "Peacock", variant: 1, hex: "#1d6470" }],
};

export const coloursFor = (model) => COLOURS[model] || [];
// The colour a bag line or order keeps: the one asked for if the product has it, otherwise the default.
export const pickColour = (model, name) => (coloursFor(model).find((c) => c.name === name) || coloursFor(model)[0])?.name || "";
export function colourImage(image, model, name) {
  const colour = coloursFor(model).find((c) => c.name === name);
  return colour && image === `/products/${model}.jpg` ? `/products/${model}-${colour.variant}.jpg` : image;
}
