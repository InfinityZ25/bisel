import { cn, themeCode } from "@bisel/react";
import { Suspense, lazy, memo, type CSSProperties, type ReactNode } from "react";

import { numberOf, type Game } from "./games.js";
import { pictureOf } from "./pictures.js";

/** What's drawn, where there's no picture. It's as much to fetch as all the rest of a cartridge, and none of it has to be there first. */
const Cover = lazy(() => import("./cover.js").then(({ Cover }) => ({ default: Cover })));

/** Its own colour, for whatever is printed on it. The plastic is the machine's. */
export const inkOf = ({ look: { hue = 241, chroma = 0.11 } }: Pick<Game, "look">) => ({ "--own-hue": hue, "--own-chroma": chroma }) as CSSProperties;

/** The picture on its label: the sample as it opens, by day or by night. */
export function Picture({ game }: { game: Game }) {
  const [light, dark] = [pictureOf(game.slug, "light"), pictureOf(game.slug, "dark")];
  if (!light && !dark) return <Suspense><Cover game={game} /></Suspense>;
  return (
    <>
      <img src={light ?? dark} alt="" width={1600} height={1000} draggable={false} decoding="async" className="only-light con-picture" />
      <img src={dark ?? light} alt="" width={1600} height={1000} draggable={false} decoding="async" className="only-dark con-picture" />
    </>
  );
}

/**
 * A cartridge: a box with a cut round its front, and that cut is what catches
 * the light as it turns. Whoever holds it turns it, by the transform of the
 * box. Lying flat it's exactly as large as its place. There are many of them,
 * and none is drawn again for the light going past.
 * All of it is `div`: a rule of the library's, for a choice with something
 * disabled in it, has the browser look at every `span` there is again
 * whenever the focus goes anywhere, and on a shelf that's hundreds.
 */
export const Cart = memo(function Cart({ game, back, seal, className, ref }: { game: Game; /** What's printed on its back. Without it, it has none: on the shelf nobody sees it. */ back?: ReactNode; /** Its foil seal. With it comes a gloss that goes across the label, and a light that goes round the cut. */ seal?: ReactNode; className?: string; ref?: React.Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} aria-hidden className={cn("con-cart", className)} style={inkOf(game)}>
      <div className="con-core" />
      {back && <div className="con-core" data-ahead="" />}
      <div className="con-side con-front">
        {seal && <div className="con-glint"><i data-glint /></div>}
        <div className="con-plate">
          <div className="con-grip"><i /><i /><i /></div>
          <div className="con-label">
            <div className="con-window"><Picture game={game} /></div>
            <div className="con-band">
              <div className="con-name">{game.name}</div>
              <div className="con-kind">{game.kind}</div>
              <div className="con-number">{numberOf(game)}</div>
            </div>
            {seal && <div className="con-gloss"><i data-gloss /></div>}
            {seal}
          </div>
          <div className="con-arrow" />
        </div>
        <div data-shade className="con-shade" />
      </div>
      {["start", "end"].map((side) => (
        <div key={side} data-side={side} className="con-side con-spine">
          <div className="con-strip"><b /></div>
          <div data-shade className="con-shade" />
          <div className="con-along" style={{ "--long": game.name.length } as CSSProperties}>{game.name}</div>
          <i data-edge={side} className="con-cut" />
          {back && <i data-edge={side} data-behind="" className="con-cut" />}
        </div>
      ))}
      {back && (
        <>
          <div className="con-side con-back"><div className="con-plate">{back}</div><div data-shade className="con-shade" /></div>
          <div className="con-side con-lid" />
          <div className="con-side con-lid" data-under="" />
        </>
      )}
    </div>
  );
});

/** The number under the bars is the theme it opens in. Type it into the Themes page and you get its colours. */
export const serialOf = (game: Game) => themeCode(game.look);
