import { EmptyState, Lightbox, LightboxPicture, Segmented } from "@bisel/react";
import { Images } from "lucide-react";
import { useState } from "react";

import { games } from "./games.js";
import { useSave } from "./memory.js";
import { pictureOf } from "./pictures.js";
import { Room } from "./places.js";
import { TowerPicture } from "./tower.js";

type When = "all" | "light" | "dark";
const said = { light: "by day", dark: "after dark" } as const;

export function Gallery() {
  const save = useSave();
  const [when, setWhen] = useState<When>("all");
  const pictures = games.flatMap((game) => (["light", "dark"] as const).flatMap((mode) => {
    const source = pictureOf(game.slug, mode);
    return source && when !== (mode === "light" ? "dark" : "light") ? [{ id: `${game.slug}-${mode}`, name: `${game.name}, ${said[mode]}`, about: game.about, source }] : [];
  }));
  const { tower, high } = save.players[save.who ?? "guest"];
  return (
    <Room title="Pictures" about="Taken by the machine, when it thought it looked good." actions={<Segmented label="Which" value={when} onValueChange={setWhen} options={[{ value: "all", label: "All" }, { value: "light", label: "By day" }, { value: "dark", label: "After dark" }]} />}>
      {!pictures.length && !tower ? <EmptyState icon={<Images aria-hidden />} title="Nothing yet">Play something. It’ll take care of the rest.</EmptyState> : (
        <Lightbox label="Pictures" className="con-gallery">
          {tower && when !== "light" && <LightboxPicture name={`Overhang, ${high} high`} caption={`Your best so far: ${high} high. The last one never stood a chance.`} ratio={1.6}><TowerPicture tower={tower} high={high} /></LightboxPicture>}
          {pictures.map(({ id, name, about, source }) => <LightboxPicture key={id} name={name} caption={<><b className="font-semibold">{name}.</b> {about}</>} ratio={1.6}><img src={source} alt="" width={1600} height={1000} loading="lazy" decoding="async" /></LightboxPicture>)}
        </Lightbox>
      )}
    </Room>
  );
}
