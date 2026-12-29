import type { TreemapItem } from "@bisel/react";

import { once, seeded } from "./random.js";

const MB = 1e6;

/** Somebody’s disk, seven thousand files on it: how large each is in bytes, and how many days since anybody last opened it. */
export const disk = once((): TreemapItem[] => {
  const random = seeded(20_117);
  /** Most of them small, and a few that aren’t. */
  const uneven = (middle: number, spread: number) => middle * Math.exp((random() + random() + random() + random() - 2) * spread);
  const files = (count: number, name: (index: number) => string, size: () => number, days: () => number): TreemapItem[] =>
    Array.from({ length: count }, (_, index) => ({ name: name(index), value: Math.round(size()), shade: Math.max(0, Math.round(days())) }));
  const number = (index: number, long = 4) => String(index).padStart(long, "0");
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const seasons = [0.5, 0.4, 0.7, 1, 1.1, 1.5, 2.6, 2.9, 1.2, 0.8, 0.5, 1.4];
  const photos = Array.from({ length: 8 }, (_, back): TreemapItem => {
    const year = 2026 - back;
    return {
      name: String(year),
      children: months.slice(0, back ? 12 : 6).map((month, at) => {
        const old = back * 365 + (back ? 170 - at * 30 : (5 - at) * 30);
        return {
          name: month,
          children: [
            ...files(Math.round((14 + random() * 22) * seasons[at]), (index) => `IMG_${number(back * 900 + at * 80 + index)}.heic`, () => uneven(5.4 * MB, 0.7), () => old * (0.35 + random() * 0.7)),
            ...files(Math.round(random() * 2.4 * seasons[at]), (index) => `MOV_${number(back * 90 + at * 8 + index)}.mov`, () => uneven(460 * MB, 1.3), () => old * (0.6 + random() * 0.45)),
          ],
        };
      }),
    };
  });
  const bands = ["Low Tide", "Marrow & Finch", "The Slow Clocks", "Ida Volt", "Paper Harbour", "Nine Lanterns", "Oskar’s Garden", "Salt Choir", "Tin Weather", "Velvet Kiosk", "Amber Rail", "The Quiet Ones"];
  const music = bands.map((name): TreemapItem => {
    const days = 20 + random() * 900;
    return { name, children: Array.from({ length: 1 + Math.floor(random() * 5) }, (_, album) => ({ name: `Record ${album + 1}`, children: files(9 + Math.floor(random() * 6), (index) => `${number(index + 1, 2)}.flac`, () => uneven(27 * MB, 0.5), () => days * (0.7 + random() * 0.6)) })) };
  });
  const films = ["The Long Ferry", "Gulls", "Winter in Aldmoor", "A House of Doors", "Third Shift", "Kitebreaker", "The Cartographer’s Son", "Salt Road", "No Such Island"].map((name): TreemapItem => ({ name: `${name}.mkv`, short: name, value: Math.round(uneven(6200 * MB, 0.7)), shade: Math.round(200 + random() * 1500) }));
  const project = (name: string, days: number, more: number): TreemapItem => ({
    name,
    children: [
      { name: "footage", children: files(Math.round(16 * more), (index) => `take-${number(index + 1, 3)}.mov`, () => uneven(1150 * MB, 1), () => days * (0.9 + random() * 0.2)) },
      { name: "renders", children: files(Math.round(9 * more), (index) => `render-v${index + 1}.mov`, () => uneven(1900 * MB, 0.8), () => days * (0.8 + random() * 0.3)) },
      { name: "stills", children: files(Math.round(120 * more), (index) => `still-${number(index + 1)}.png`, () => uneven(9 * MB, 0.8), () => days * (0.8 + random() * 0.4)) },
      { name: "notes", children: files(12, (index) => `note-${index + 1}.md`, () => uneven(0.02 * MB, 1), () => days * random()) },
    ],
  });
  const code = Array.from({ length: 14 }, (_, at): TreemapItem => {
    const days = [2, 5, 14, 40, 90, 210, 330, 420, 560, 700, 810, 900, 1010, 1200][at];
    return {
      name: ["tidepool", "lantern", "quarry", "moth", "ferryman", "abacus", "kiln", "pocketmap", "orchard", "snowline", "pigeon", "drawbridge", "teapot", "almanac"][at],
      children: [
        { name: "node_modules", children: files(130, (index) => `package-${number(index + 1, 3)}`, () => uneven(3.1 * MB, 1.6), () => days) },
        { name: "build", children: files(24, (index) => `chunk-${number(index + 1, 2)}.js`, () => uneven(1.4 * MB, 1.1), () => days) },
        { name: "source", children: files(60, (index) => `file-${number(index + 1, 2)}.ts`, () => uneven(0.05 * MB, 1), () => days * (0.5 + random())) },
      ],
    };
  });
  return [
    { name: "Photos", children: photos },
    { name: "Films", children: films },
    { name: "Projects", children: [project("Harbour film", 24, 1.5), project("Mill documentary", 610, 1.9), project("Wedding, Ana and Jon", 980, 1.2), project("Showreel", 75, 0.5)] },
    { name: "Music", children: music },
    { name: "Code", children: code },
    { name: "Downloads", children: files(210, (index) => `${["scan", "invoice", "installer", "archive", "map", "manual"][index % 6]}-${number(index + 1, 3)}.${["pdf", "pdf", "dmg", "zip", "png", "pdf"][index % 6]}`, () => uneven(38 * MB, 2.1), () => random() * 1100) },
    { name: "Virtual machines", children: [{ name: "Old laptop.img", value: 41_800 * MB, shade: 1130 }, { name: "Test bench.img", value: 18_300 * MB, shade: 46 }] },
    { name: "Mail", children: files(36, (index) => `box-${index + 1}.mbox`, () => uneven(120 * MB, 1.5), () => random() * 300) },
  ];
});
