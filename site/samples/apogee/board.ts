import { inTheAir, turnOf, type Day } from "./day.js";
import { nameOf, type Station } from "./stations.js";

/* Six lamps that are always there. On the ground they're the six people who have to say go, and once it has left, the six things that have to happen. */

export type Tile = { id: string; name: string; tone?: "good" | "warn" | "bad"; /** Being asked now, or happening. */ on?: boolean };

export function boardOf(day: Day, stations: Station[]): Tile[] {
  if (!inTheAir(day) && day.phase !== "orbit" && day.phase !== "lost") return people(day, stations);
  // Lost, there's no light on it at all: whatever it said last, it isn't so any more. On the ground it's still theirs to be dark.
  if (day.phase === "lost") return (day.time > 0 ? steps(day) : people(day, stations)).map(({ id, name }) => ({ id, name }));
  return steps(day);
}

function people(day: Day, stations: Station[]): Tile[] {
  const turn = turnOf(day, stations.length);
  return stations.map(({ id, says }, index) => {
    const answer = day.poll?.said[id];
    const name = nameOf(id);
    if (turn?.index === index && !turn.answered) return { id, name, tone: "warn", on: true };
    const tone = day.overruled.includes(id) ? "warn" : answer === "no" || (says === "no" && day.phase !== "ready") ? "bad" : answer === "go" ? "good" : undefined;
    return { id, name, tone, on: turn?.index === index };
  });
}

function steps({ phase, past, stuck, since, flow }: Day): Tile[] {
  const parted = since.parted !== null;
  const lit = parted && phase !== "parting";
  const hard = phase === "burn" && !past && flow.strain > 0.86;
  const round = phase === "orbit";
  const all: [name: string, done: boolean, wrong?: Tile["tone"]][] = [
    ["Liftoff", true],
    ["Air", past || phase !== "burn", hard ? (flow.strain > 0.94 ? "bad" : "warn") : undefined],
    ["Parted", parted, stuck && !parted ? "bad" : undefined],
    ["Second", lit, phase === "falling" ? "bad" : undefined],
    ["Coast", since.coasted > 0],
    ["Orbit", round],
  ];
  const now = all.findIndex(([, done]) => !done);
  return all.map(([name, done, wrong], index) => ({ id: name.toLowerCase(), name, tone: wrong ?? (done ? "good" : undefined), on: index === now }));
}
