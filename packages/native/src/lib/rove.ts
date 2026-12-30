/**
 * Arrow keys, Home and End along a group of which one is chosen: which to go to,
 * counted from 0, or null. For a browser. On a phone with a keyboard the system
 * goes from one to the next by itself.
 */
export function rove(key: string, at: number, count: number, forward: 1 | -1): number | null {
  if (!count) return null;
  if (key === (forward === 1 ? "ArrowRight" : "ArrowLeft") || key === "ArrowDown") return (at + 1) % count;
  if (key === (forward === 1 ? "ArrowLeft" : "ArrowRight") || key === "ArrowUp") return (Math.max(at, 0) - 1 + count) % count;
  if (key === "Home") return 0;
  return key === "End" ? count - 1 : null;
}
