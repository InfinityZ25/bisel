import type { WebLink, WebNode } from "@bisel/react";

const dishes = ["butter, flour, egg, sugar", "strawberry, cream, sugar", "cod, butter, lemon", "anchovy, garlic, lemon", "egg, cream, lemon, sugar", "garlic, butter, parsley", "cod, potato, parsley"].map((dish) => dish.split(", "));
export const DISHES_IN_ALL = dishes.length;
export const KINDS = ["From the garden", "From the sea", "From the larder"];
const kindOf = (name: string) => (["cod", "anchovy"].includes(name) ? 1 : ["butter", "flour", "egg", "sugar", "cream"].includes(name) ? 2 : 0);
/** `size` is how many dishes it's in. */
export const ingredients: WebNode[] = [...new Set(dishes.flat())].map((id) => ({ id, kind: kindOf(id), size: dishes.filter((dish) => dish.includes(id)).length }));
/** Two are tied as often as they've been in the same dish. */
export const together: WebLink[] = ingredients.flatMap(({ id: from }, at) => ingredients.slice(at + 1).flatMap(({ id: to }) => {
  const weight = dishes.filter((dish) => dish.includes(from) && dish.includes(to)).length;
  return weight ? [{ from, to, weight }] : [];
}));
