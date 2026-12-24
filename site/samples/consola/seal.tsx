/** Pressed into it: a square with a corner cut off, which is what a bevel is. */
const MARK = "M7 5H14L19 10V17A2 2 0 0 1 17 19H7A2 2 0 0 1 5 17V7A2 2 0 0 1 7 5Z";

/** The seal on a cartridge that's in the hand: a hologram, turned by whoever turns the cartridge. */
export const Seal = () => <span className="con-seal"><i data-foil className="con-foil" /><i data-foil className="con-foil" /><i className="con-foil" /><svg viewBox="0 0 24 24" className="con-mark"><path d={MARK} /></svg></span>;
