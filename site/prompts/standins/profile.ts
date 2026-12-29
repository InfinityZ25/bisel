import type { FlameCall } from "@bisel/react";

/** One call with those it made in it, as long as they are and a little of its own, in milliseconds. */
const call = (name: string, kind: string, own: number, children: FlameCall[] = []): FlameCall => ({ name, kind, length: own + children.reduce((sum, { length }) => sum + length, 0), children });
const readDate = () => call("readDate", "Dates", 0.004, [call("matchPattern", "Dates", 0.006)]);
const day = () => call("Day", "Diary", 0.02, Array.from({ length: 9 }, readDate));
const month = () => call("Month", "Diary", 0.1, Array.from({ length: 31 }, day));
const profile = [
  call("start", "Start-up", 3, [call("readSettings", "Start-up", 2), call("defineRoutes", "Start-up", 5)]),
  call("openDiary", "Diary", 1, [call("Year", "Diary", 0.4, Array.from({ length: 12 }, month)), call("commit", "View library", 9)]),
  call("layout", "Layout", 14),
  call("paint", "Painting", 11),
];
export const opening = () => profile;
