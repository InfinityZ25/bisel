/** How round each corner is drawn, in pixels, from the top at the start of the line and round. Never more than half of the shorter side. */
export function cornersOf(look: CSSStyleDeclaration, width: number, height: number): number[] {
  const short = Math.min(width, height);
  return [look.borderTopLeftRadius, look.borderTopRightRadius, look.borderBottomRightRadius, look.borderBottomLeftRadius].map((corner) => Math.min(short / 2, corner.endsWith("%") ? (parseFloat(corner) / 100) * short : parseFloat(corner) || 0));
}
