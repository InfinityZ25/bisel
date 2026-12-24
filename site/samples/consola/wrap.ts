/* The one for a wait: a sheet of bubbles. There's nothing to win, so there's nothing to lose by being called away. */

export type Sheet = { across: number; down: number; popped: readonly boolean[]; /** How many sheets went before it. */ number: number };

export const roll = (across: number, down: number, number = 0): Sheet => ({ across, down, popped: Array.from({ length: across * down }, () => false), number });
export const left = (sheet: Sheet) => sheet.popped.filter((each) => !each).length;
/** The same sheet if there was nothing in it to pop. */
export const pop = (sheet: Sheet, at: number): Sheet => (sheet.popped[at] === false ? { ...sheet, popped: sheet.popped.with(at, true) } : sheet);
/** Lower and further to the left is a deeper note: a sheet can be played. In semitones, on five notes that never quarrel. */
export function noteOf({ across, down }: Sheet, at: number) {
  const scale = [0, 2, 4, 7, 9];
  const step = Math.round(((at % across) / Math.max(1, across - 1)) * 4) + (down - 1 - Math.floor(at / across));
  return scale[step % 5] + 12 * Math.floor(step / 5) - 7;
}
