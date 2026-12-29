/* Written by scripts/data.ts. Change what it's made from and run it again, never this. */
/** Curves as cubic-bezier. */
export const curves: Record<string, number[]> = {"ease-out":[0.23,1,0.32,1],"ease-move":[0.77,0,0.175,1],"ease-drawer":[0.32,0.72,0,1]};
/** Milliseconds, stiffness and damping, for a mass of 1. */
export const springs: Record<string, number[]> = {"duration-spring":[440,437.6,41.84],"duration-spring-fast":[300,941.3,61.36],"duration-roll":[520,313.3,35.4]};
/** What moves in Bisel, from the table in STYLE.md: what, how long, by which token, on which curve, and how. */
export const moves: [what: string, ms: number, token: string, ease: string, how: string][] = [
  ["A press",150,"duration-press","ease-out","Sinks to .96. A surface as wide as its column, to .985"],
  ["Menus, popovers, tooltips arrive",300,"duration-spring-fast","ease-spring","From .97 and 4 pixels nearer their button, on a spring"],
  ["Dialogs arrive",440,"duration-spring","ease-spring","From .97 and 8 pixels below, on a spring"],
  ["Side panels slide in",260,"duration-drawer","ease-drawer","From the edge"],
  ["Sheets on a phone rise",440,"duration-spring","ease-glide","From the bottom edge, on a spring"],
  ["A selection slides",300,"duration-spring-fast","ease-glide","On a spring. Glide"],
  ["The row under the pointer, in a menu or a list",140,"","ease-out","The highlight goes from one to the next, a little behind the pointer"],
  ["A button's words change",300,"duration-spring-fast","ease-settled","It takes the width of the new ones"],
  ["A tick, a check",220,"","ease-out","Drawn, in the direction of a pen"],
  ["A toast",440,"duration-spring","ease-spring","The others stand behind it. Spread by the pointer or a tap"],
  ["Bars turn into other bars, a line into another",440,"duration-spring","ease-glide","From where they are now, not from zero"],
  ["Something opens in the page",300,"duration-spring-fast","ease-glide","The rest makes room. Reveal, or AutoSize when it only changes height"],
  ["One thing replaces another",200,"duration-enter","ease-out","Forwards from the end, back from the start. Swap"],
  ["What was kept from sight is shown",200,"duration-enter","ease-out","It comes clear out of its blur, and goes back into it. Veil"],
  ["A list changes order",440,"duration-spring","ease-settled","Each thing goes to its new place. Rearrange"],
  ["A figure changes",520,"duration-roll","ease-glide","Digits roll the way the number went. Ticker"],
  ["A page becomes another",440,"duration-spring","ease-glide","What is the same travels, the rest cross-fades. morph()"],
  ["Small things leave",120,"duration-leave","ease-out","Back the way they came"],
  ["Dialogs and panels leave",180,"duration-base","ease-out","Back the way they came"],
];
/** The spring as it is, from 0 to 1 and from 0 to 1. */
export const settled: [number, number][] = [[0,0],[0.01,0.004],[0.023,0.019],[0.035,0.042],[0.05,0.079],[0.063,0.114],[0.078,0.161],[0.138,0.362],[0.17,0.465],[0.203,0.558],[0.218,0.596],[0.235,0.638],[0.268,0.706],[0.285,0.739],[0.303,0.768],[0.338,0.818],[0.375,0.86],[0.42,0.899],[0.468,0.929],[0.523,0.953],[0.585,0.971],[0.655,0.983],[0.738,0.991],[0.833,0.996],[1,1]];
