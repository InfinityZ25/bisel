import type { FlowLink, FlowNode } from "@bisel/react";

/** What a household of four took in and spent in two years, in euros: this year’s, and the year’s before. */
const figures: [from: string, to: string, now: number, then: number][] = [
  ["Nora’s wages", "The household", 34200, 31400],
  ["Teo’s wages", "The household", 21800, 24600],
  ["The lodger", "The household", 5400, 0],
  ["Child benefit", "The household", 3000, 2880],
  ["Sold the van", "The household", 0, 4300],
  ["The household", "Mortgage", 13680, 11400],
  ["The household", "Heating", 2150, 3240],
  ["The household", "Repairs", 1960, 640],
  ["The household", "Insurance", 1180, 1090],
  ["The household", "Groceries", 9420, 8760],
  ["The household", "Eating out", 1640, 2480],
  ["The household", "Nursery", 4320, 8640],
  ["The household", "Clothes", 1720, 1510],
  ["The household", "Clubs and lessons", 2280, 1130],
  ["The household", "Fuel", 890, 2760],
  ["The household", "Trains and buses", 2040, 780],
  ["The household", "Bicycles", 1460, 210],
  ["The household", "Holidays", 4850, 5200],
  ["The household", "Books and films", 760, 690],
  ["The household", "Presents", 940, 910],
  ["The household", "Dentist", 1310, 480],
  ["The household", "Chemist", 420, 390],
  ["The household", "Income tax", 7260, 7150],
  ["The household", "Put aside", 6120, 5720],
];
export const thisYear = figures.map(([from, to, value]): FlowLink => ({ from, to, value }));
export const lastYear = figures.map(([from, to, , value]): FlowLink => ({ from, to, value }));

const groups = {
  Home: ["Mortgage", "Heating", "Repairs", "Insurance"],
  Food: ["Groceries", "Eating out"],
  Children: ["Nursery", "Clothes", "Clubs and lessons"],
  "Getting about": ["Fuel", "Trains and buses", "Bicycles"],
  Leisure: ["Holidays", "Books and films", "Presents"],
  Health: ["Dentist", "Chemist"],
};
export const household: FlowNode[] = Object.entries(groups).flatMap(([group, members]) => members.map((id) => ({ id, in: group })));
