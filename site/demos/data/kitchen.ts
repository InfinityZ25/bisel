import type { WebLink, WebNode } from "@bisel/react";

/* A kitchen's book of dishes: what goes with what is whatever has been in the same pot, and how often. */

export const KINDS = ["Vegetables", "Herbs and spices", "From the sea", "Dairy and eggs", "Fruit and sweet", "Larder"];
const OF: Record<string, readonly string[]> = {
  "Vegetables": ["Tomato", "Onion", "Potato", "Carrot", "Leek", "Aubergine", "Pepper", "Courgette", "Fennel", "Mushroom", "Spinach", "Beetroot", "Celery", "Peas", "Squash"],
  "Herbs and spices": ["Garlic", "Basil", "Thyme", "Dill", "Parsley", "Cumin", "Ginger", "Cinnamon", "Cardamom", "Chilli", "Saffron", "Mint", "Nutmeg", "Vanilla", "Bay"],
  "From the sea": ["Cod", "Mussels", "Salmon", "Anchovy", "Prawns", "Mackerel"],
  "Dairy and eggs": ["Butter", "Cream", "Egg", "Yoghurt", "Hard cheese", "Goat’s cheese", "Milk"],
  "Fruit and sweet": ["Lemon", "Orange", "Apple", "Pear", "Honey", "Strawberry", "Plum", "Almond", "Walnut", "Chocolate", "Sugar", "Raisins"],
  "Larder": ["Olive oil", "Rice", "Flour", "Chickpeas", "Lentils", "Vinegar", "Capers", "Bread", "Stock", "Mustard", "Coconut"],
};
const DISHES = `
Tomato Onion Garlic Basil Olive oil|Tomato Basil Hard cheese Olive oil Bread|Aubergine Tomato Courgette Pepper Garlic Thyme Olive oil|Tomato Pepper Onion Egg Cumin Chilli|Tomato Anchovy Capers Garlic Chilli Olive oil
Potato Leek Butter Cream Stock|Potato Egg Onion Olive oil|Potato Cream Garlic Nutmeg Hard cheese|Potato Dill Vinegar Mustard|Leek Mussels Cream Butter Parsley
Carrot Onion Celery Stock Lentils Bay|Carrot Orange Ginger Butter|Carrot Cumin Chickpeas Lemon Olive oil|Carrot Egg Sugar Walnut Cinnamon Flour|Onion Butter Stock Bread Hard cheese Thyme
Fennel Orange Olive oil Salmon|Fennel Mussels Saffron Tomato Garlic|Fennel Lemon Parsley Olive oil|Mushroom Garlic Parsley Butter|Mushroom Rice Onion Stock Hard cheese Butter
Mushroom Thyme Cream Egg Flour|Spinach Nutmeg Cream Butter|Spinach Chickpeas Garlic Cumin Olive oil|Spinach Egg Hard cheese Nutmeg|Spinach Yoghurt Garlic Mint
Beetroot Goat’s cheese Walnut Vinegar|Beetroot Dill Yoghurt Garlic|Beetroot Mackerel Mustard Dill|Beetroot Chocolate Egg Sugar Flour|Celery Apple Walnut Lemon
Peas Mint Butter|Peas Onion Rice Stock Hard cheese|Peas Cod Potato Butter Lemon|Squash Cumin Coconut Ginger Chilli|Squash Hard cheese Rice Stock Thyme|Squash Cinnamon Butter Nutmeg Egg
Cod Lemon Butter Parsley|Cod Tomato Garlic Olive oil Capers|Cod Potato Milk Butter|Mussels Garlic Parsley Lemon|Salmon Dill Mustard Sugar|Salmon Lemon Butter Dill
Prawns Garlic Chilli Olive oil Lemon|Prawns Coconut Ginger Chilli Rice|Prawns Saffron Rice Stock Pepper Garlic|Mackerel Vinegar Onion Bay|Anchovy Bread Butter Lemon|Anchovy Garlic Parsley Egg Olive oil
Lentils Coconut Ginger Cumin Chilli Garlic|Lentils Carrot Mustard Vinegar Parsley|Chickpeas Lemon Garlic Olive oil Cumin|Chickpeas Tomato Onion Cumin Ginger Chilli|Rice Saffron Butter Raisins Almond Cardamom|Rice Milk Sugar Vanilla Cinnamon
Yoghurt Honey Walnut|Yoghurt Mint Garlic Cumin Lemon|Goat’s cheese Honey Thyme Bread|Goat’s cheese Spinach Egg Flour|Egg Butter Flour Sugar Vanilla|Egg Milk Flour Butter Sugar
Apple Cinnamon Butter Sugar Flour|Apple Raisins Honey Walnut Cinnamon|Pear Chocolate Cream Vanilla|Pear Goat’s cheese Walnut Honey|Pear Cardamom Sugar Butter|Strawberry Cream Sugar Vanilla|Strawberry Vinegar Sugar Mint|Strawberry Almond Egg Flour Sugar
Plum Cinnamon Sugar Flour Butter|Plum Almond Egg Butter Sugar|Orange Almond Egg Sugar|Orange Chocolate Cream|Orange Cardamom Honey Yoghurt|Lemon Sugar Egg Butter|Lemon Almond Egg Sugar|Chocolate Egg Butter Sugar Flour|Chocolate Chilli Cinnamon Milk|Almond Honey Egg Orange|Raisins Bread Milk Egg Sugar Nutmeg|Coconut Milk Rice Sugar Cardamom
Bread Tomato Garlic Olive oil Vinegar|Bread Egg Milk Cinnamon Sugar|Mustard Egg Olive oil Vinegar Lemon|Hard cheese Egg Milk Flour Nutmeg|Aubergine Yoghurt Mint Garlic Lemon|Aubergine Hard cheese Tomato Basil|Courgette Mint Egg Goat’s cheese|Courgette Lemon Hard cheese Basil Olive oil`
  .trim().split(/[|\n]/);

const all = KINDS.flatMap((kind, index) => OF[kind].map((name) => ({ name, kind: index })));
/** The longest name that fits first: "Olive oil" is one thing. */
const names = all.map(({ name }) => name).sort((one, other) => other.length - one.length);
const inDish = (dish: string) => {
  const found: string[] = [];
  let left = ` ${dish} `;
  for (const name of names) if (left.includes(` ${name} `)) {
    found.push(name);
    left = left.replace(` ${name} `, "  ");
  }
  return found;
};
const dishes = DISHES.map(inDish);
export const ingredients: WebNode[] = all.map(({ name, kind }) => ({ id: name, kind, size: dishes.filter((dish) => dish.includes(name)).length }));
export const together: WebLink[] = (() => {
  const pairs = new Map<string, WebLink>();
  for (const dish of dishes) dish.forEach((from, at) => dish.slice(at + 1).forEach((other) => {
    const [one, two] = from < other ? [from, other] : [other, from];
    const known = pairs.get(`${one}|${two}`);
    if (known) known.weight! += 1;
    else pairs.set(`${one}|${two}`, { from: one, to: two, weight: 1 });
  }));
  return [...pairs.values()];
})();
export const DISHES_IN_ALL = dishes.length;
