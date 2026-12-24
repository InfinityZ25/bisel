"use client";

import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { MoreHorizontal } from "../lib/icons.js";

import { Menu, MenuItem } from "./menu.js";
import { placeId, usePlaces, type Place, type WhereProps } from "./place.js";
import { useWords } from "./provider.js";
import { Rail, type RailProps } from "./rail.js";
import { TabBar, type TabBarProps } from "./tab-bar.js";

export type PlacesProps = Omit<ComponentProps<"div">, "children" | "defaultValue"> &
  WhereProps & {
    /** Up to five are along the bottom. Of more, the first four, and the rest behind one that says so. */
    places: Place[];
    /** How it is down the side: its header, its footer, whether its groups fold. */
    rail?: Partial<Omit<RailProps, "places" | keyof WhereProps>>;
    /** How it is along the bottom: which kind, and what stands in the middle. */
    bar?: Partial<Omit<TabBarProps, "places" | "contained" | "wrap" | keyof WhereProps>>;
    /** The page. It scrolls by itself. */
    children: ReactNode;
    className?: string;
  };

const MORE = "bisel:more";
const placesWords = { more: say.more };

/**
 * One list of places, and the page beside it. With room for it they're a Rail
 * down the side, and without it a TabBar along the bottom. It goes by its own
 * width, so it's right in half a window too.
 */
export function Places({ label, places, value, defaultValue, onValueChange, rail, bar, children, className, ...props }: PlacesProps) {
  const t = useWords(placesWords);
  const [current, go] = usePlaces({ value, defaultValue, onValueChange });
  // What doesn't fit along the bottom is behind one that says so.
  const kept = places.length > 5 ? places.slice(0, 4) : places;
  const rest = places.slice(kept.length);
  const shown: Place[] = rest.length ? [...kept, { id: MORE, label: t.more, icon: <MoreHorizontal />, badge: rest.some((place) => place.badge) || undefined }] : kept;
  const pick = (id: string) => {
    const place = places.find((each) => placeId(each) === id);
    if (place) go(place);
  };
  // `go` calls a place's own `onSelect`, so the bars aren't told of it.
  const quiet = (list: Place[]) => list.map((place) => ({ ...place, onSelect: undefined }));
  return (
    <div {...props} className={cn("bisel-places", className)}>
      <Rail {...rail} label={label} places={quiet(places)} value={current ?? ""} onValueChange={pick} className={cn("bisel-places-rail", rail?.className)} />
      <div className="bisel-places-page">{children}</div>
      <TabBar
        {...bar}
        contained
        label={label}
        places={quiet(shown)}
        value={rest.some((place) => placeId(place) === current) ? MORE : (current ?? "")}
        onValueChange={pick}
        className={cn("bisel-places-bar", bar?.className)}
        wrap={(link, place) => (place.id === MORE ? <Menu label={t.more} trigger={link}>{rest.map((each) => <MenuItem key={placeId(each)} icon={each.icon} href={each.href} onSelect={() => go(each)}>{each.label}</MenuItem>)}</Menu> : link)}
      />
    </div>
  );
}
