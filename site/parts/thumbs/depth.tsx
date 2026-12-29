import { CoverFlow, Deck, Flip, Hand, Scene, SceneLayer } from "@bisel/react";
import type { ReactNode } from "react";

import { CardBack, CardFront, nameOf, pack } from "../cards.js";
import { Boat, Clouds, Headland, Hills, Mountains, Sea, Shore, Sky } from "../coast.js";
import { records } from "../covers.js";

const few = pack.slice(1, 6);

export const thumbs: Record<string, ReactNode> = {
  deck: <Deck label="Cards" className="w-24" ratio="5 / 7" controls={false} items={few} itemName={nameOf} renderItem={(card) => <CardFront card={card} />} ways={{}} />,
  hand: <Hand label="Cards" className="max-w-64" cardWidth="5.75rem" cards={few} cardName={nameOf} renderCard={(card) => <CardFront card={card} />} />,
  scene: (
    <Scene haze={0.7} follow="hand" air="light-dark(oklch(0.95 0.035 80), oklch(0.36 0.05 215))" className="-m-4 h-44 w-[calc(100%+2rem)]">
      <SceneLayer depth={1}><Sky id="thumb-sky" /></SceneLayer>
      <SceneLayer depth={0.88}><Clouds /></SceneLayer>
      <SceneLayer depth={0.6}><Mountains /></SceneLayer>
      <SceneLayer depth={0.45}><Hills /></SceneLayer>
      <SceneLayer depth={0.32}><Headland /></SceneLayer>
      <SceneLayer depth={0.2}><Sea /></SceneLayer>
      <SceneLayer depth={0.08}><Boat /></SceneLayer>
      <SceneLayer depth={-0.3}><Shore /></SceneLayer>
    </Scene>
  ),
  "cover-flow": <CoverFlow label="Records" width="6.5rem" items={records} defaultValue={8} itemName={(record) => record.title} caption={() => null} renderItem={(record) => record.cover} className="translate-y-3" />,
  flip: <div className="flex gap-3"><Flip className="aspect-5/7 w-22 -rotate-3" back={null}><CardBack /></Flip><Flip className="aspect-5/7 w-22 rotate-3" back={null}><CardFront card={{ id: "sun7", suit: "sun", rank: 7 }} /></Flip></div>,
};
