import { windowFoil } from "./foils.js";
import { PlanePicture } from "./pictures.js";

/** What's printed on the example cards, under the foil. */
export const LampPrint = () => <div className="size-full bg-[radial-gradient(circle_at_50%_45%,oklch(0.31_0.055_262),oklch(0.21_0.045_265)_70%)]" />;

/** A picture in a window. The same drawing cuts it and the foil over it, so at every size they end in the same place. */
export const PlanePrint = () => (
  <div className="size-full bg-[linear-gradient(170deg,oklch(0.965_0.018_88),oklch(0.915_0.03_84))]">
    <div className="absolute inset-0" style={{ mask: `${windowFoil} 0 0 / 100% 100%` }}><div className="absolute inset-x-[6%] top-[10.6%] h-[68%]"><PlanePicture className="h-full" /></div></div>
  </div>
);
