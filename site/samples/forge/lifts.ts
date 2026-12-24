/* The lifts, and what each of them works. */

export type Muscle = "neck" | "shoulders" | "chest" | "biceps" | "triceps" | "forearms" | "abs" | "sides" | "back" | "lower" | "glutes" | "quads" | "hamstrings" | "calves";
export const muscles: Record<Muscle, { name: string; /** Days until half of a session is out of it. The large ones take longest. */ half: number }> = {
  neck: { name: "Traps", half: 1.3 },
  shoulders: { name: "Shoulders", half: 1.3 },
  chest: { name: "Chest", half: 1.5 },
  biceps: { name: "Biceps", half: 1 },
  triceps: { name: "Triceps", half: 1.1 },
  forearms: { name: "Forearms", half: 0.9 },
  abs: { name: "Stomach", half: 0.9 },
  sides: { name: "Sides", half: 0.9 },
  back: { name: "Upper back", half: 1.6 },
  lower: { name: "Lower back", half: 2 },
  glutes: { name: "Glutes", half: 1.8 },
  quads: { name: "Quads", half: 1.8 },
  hamstrings: { name: "Hamstrings", half: 1.8 },
  calves: { name: "Calves", half: 1 },
};
export const allMuscles = Object.keys(muscles) as Muscle[];

export type LiftId = "squat" | "bench" | "deadlift" | "press" | "row" | "front" | "romanian" | "close" | "curl";
export type Lift = {
  id: LiftId;
  name: string;
  /** In a sentence: "a bench press". */
  short: string;
  /** How much of a set each muscle feels, from 0 to 1. */
  works: Partial<Record<Muscle, number>>;
  /** What it gets heavier by, in kilos. */
  step: number;
};
export const lifts: readonly Lift[] = [
  { id: "squat", name: "Back squat", short: "squat", works: { quads: 1, glutes: 0.8, lower: 0.5, hamstrings: 0.3, abs: 0.3, calves: 0.2 }, step: 2.5 },
  { id: "bench", name: "Bench press", short: "bench", works: { chest: 1, triceps: 0.6, shoulders: 0.5 }, step: 2.5 },
  { id: "deadlift", name: "Deadlift", short: "deadlift", works: { hamstrings: 0.9, glutes: 1, lower: 0.9, back: 0.6, neck: 0.6, forearms: 0.6, quads: 0.4 }, step: 2.5 },
  { id: "press", name: "Overhead press", short: "press", works: { shoulders: 1, triceps: 0.6, neck: 0.3, abs: 0.3, sides: 0.2 }, step: 2.5 },
  { id: "row", name: "Bent-over row", short: "row", works: { back: 1, biceps: 0.5, lower: 0.4, neck: 0.4, forearms: 0.4 }, step: 2.5 },
  { id: "front", name: "Front squat", short: "front squat", works: { quads: 1, glutes: 0.5, abs: 0.5, back: 0.3, calves: 0.2 }, step: 2.5 },
  { id: "romanian", name: "Romanian deadlift", short: "Romanian", works: { hamstrings: 1, glutes: 0.7, lower: 0.6, forearms: 0.4 }, step: 2.5 },
  { id: "close", name: "Close-grip bench", short: "close-grip", works: { triceps: 1, chest: 0.6, shoulders: 0.4 }, step: 2.5 },
  { id: "curl", name: "Barbell curl", short: "curl", works: { biceps: 1, forearms: 0.5 }, step: 2.5 },
];
export const liftOf = (id: LiftId): Lift => lifts.find((lift) => lift.id === id)!;
/** The four that everyone asks about. */
export const big: readonly LiftId[] = ["squat", "bench", "deadlift", "press"];
