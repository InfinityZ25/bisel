import type { FlowLink, FlowNode } from "@bisel/react";

import { seeded } from "./random.js";

/** The ways people took through an invented shop for house plants in a week, from page to page. Who doesn’t go on has left. */
const pages: [from: string, to: string, value: number][] = [
  ["A search", "A plant", 9400],
  ["A search", "Care guides", 7300],
  ["A search", "Front page", 3100],
  ["The newsletter", "Offers", 4200],
  ["The newsletter", "A plant", 1300],
  ["Typed it in", "Front page", 4600],
  ["Front page", "All plants", 3900],
  ["Front page", "Offers", 1250],
  ["Care guides", "A plant", 1150],
  ["Offers", "A plant", 3350],
  ["All plants", "A plant", 3050],
  ["A plant", "Basket", 5200],
  ["A plant", "All plants", 2600],
  ["Basket", "Payment", 2350],
  ["Basket", "A plant", 1180],
  ["Payment", "Bought", 1510],
];
const small = ["Leaf & Loam", "The Potting Shed", "Balcony notes", "Green thumbs forum", "Monstera club", "A radio show", "Windowsill diary", "Plant swap", "A printed card", "Fern society", "The allotment", "Moss and stone", "Repotting hour", "Sunday paper"];

export const visits = (): FlowLink[] => {
  const random = seeded(41);
  return [
    ...pages.map(([from, to, value]) => ({ from, to, value })),
    ...small.map((from) => ({ from, to: random() < 0.6 ? "A plant" : "Care guides", value: Math.round(60 + random() * 190) })),
  ];
};
export const buyers: FlowNode[] = [{ id: "Bought", tone: "accent" }];
