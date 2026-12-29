/* The card that asks you to come. The better they know you, the better the paper. */
import { Tilt } from "@bisel/react";

import { chairOf, tierOf, type Coming, type House } from "./house.js";

const asks = ["You may attend", "You’re invited to", "We’d be glad to see you at", "It wouldn’t be the same without you at", "We’ve kept your cushion for"];
const ends = ["Bring a pen. Return this slip.", "There will be biscuits.", "There will be good biscuits.", "The Colonel asked where you’d be sitting. We told him.", "The good biscuits have been moved nearer the sofa."];

export function Invitation({ house, sale }: { house: House; sale: Coming }) {
  const tier = tierOf(house.standing);
  const chair = chairOf(house.standing);
  const inside = (
    <div className="gavel-invite-in">
      <p className="gavel-dear">{chair.card},</p>
      <p>{asks[tier]}</p>
      <p className="gavel-what">{sale.name}</p>
      <p>We begin when you sit down. {ends[tier]}</p>
      <p className="gavel-seat">Paddle {chair.paddle}. {chair.name}.</p>
    </div>
  );
  return (
    <div className="gavel-invite" data-tier={tier}>
      {tier === 4 ? <Tilt foil="gold" foilMask="linear-gradient(#000 0 0)" picture={<span className="gavel-foil" />} max={5} className="rounded-[inherit]">{inside}</Tilt> : inside}
    </div>
  );
}
