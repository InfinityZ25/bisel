"use client";

import { useState, type ComponentProps, type MouseEvent, type ReactNode } from "react";

import * as say from "../lib/say.js";

import { useSettings, useWords } from "./provider.js";

/** Somewhere to go. The same list does for a TabBar, a Rail and a Dock. */
export type Place = {
  /** Tells it from the others. Left out, its `href` does, or its `label`. */
  id?: string;
  label: string;
  icon: ReactNode;
  /** The icon of the one you're in. Left out, it's the same one, filled in. */
  chosenIcon?: ReactNode;
  /** A page of its own. Without one it's a button. */
  href?: string;
  onSelect?: () => void;
  /** How many wait there, or `true` for a dot. */
  badge?: ReactNode;
  /** In a Rail, the group it stands in. Neighbours that say the same are one group. */
  group?: string;
};

/** What a bar of places has to be told: whose it is, and where you are. */
export type WhereProps = {
  /** What screen readers call it. */
  label: string;
  /** The place you're in, by its `id`, its `href` or its `label`: your router's path, say. */
  value?: string;
  /** Where you are at first, when it keeps that itself. */
  defaultValue?: string;
  onValueChange?: (value: string, place: Place) => void;
};

export const placeId = (place: Place) => place.id ?? place.href ?? place.label;

/** Where you are, and what takes you elsewhere. */
export function usePlaces({ value, defaultValue, onValueChange }: Omit<WhereProps, "label">) {
  const [own, setOwn] = useState(defaultValue);
  const current = value ?? own;
  const go = (place: Place) => {
    const id = placeId(place);
    setOwn(id);
    if (id !== current) onValueChange?.(id, place);
    place.onSelect?.();
  };
  return [current, go] as const;
}

export type PlaceLinkProps = Omit<ComponentProps<"a">, "href"> & { place: Place; current: boolean; go: (place: Place) => void };

/** A link where there's a page, a button where there's something to do. */
export function PlaceLink({ place, current, go, onClick, ...props }: PlaceLinkProps) {
  const { Link } = useSettings();
  const shared = {
    ...props,
    draggable: false,
    "aria-current": current ? ("page" as const) : undefined,
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      onClick?.(event);
      // Opened in another tab, this one stays where it is.
      if (!event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey) go(place);
    },
  };
  return place.href === undefined ? <button type="button" {...(shared as unknown as ComponentProps<"button">)} /> : <Link href={place.href} {...shared} />;
}

export type PlaceIconProps = {
  place: Place;
  /** Chosen, it's filled from below, it draws itself again, or it's only there. `solid` is always the filled one. */
  look?: "fill" | "draw" | "still" | "solid";
};

/** The icon, and what it becomes in the place you're in. */
export function PlaceIcon({ place: { icon, chosenIcon }, look = "fill" }: PlaceIconProps) {
  if (look === "solid") return <span aria-hidden className="bisel-place-icon"><span className="bisel-place-fill" data-own={chosenIcon ? "" : undefined}>{chosenIcon ?? icon}</span></span>;
  return (
    <span aria-hidden className="bisel-place-icon" data-look={look} data-swaps={chosenIcon ? "" : undefined}>
      <span>{icon}</span>
      {(look === "fill" || chosenIcon) && <span className="bisel-place-fill" data-own={chosenIcon ? "" : undefined}>{chosenIcon ?? icon}</span>}
    </span>
  );
}

/** Nothing waiting is nothing to show. */
const waits = (badge: ReactNode) => badge !== undefined && badge !== null && badge !== false && badge !== 0;

/** How many wait there, to look at. */
export function PlaceBadge({ children }: { children: ReactNode }) {
  if (!waits(children)) return null;
  return <span aria-hidden className="bisel-place-badge" data-dot={children === true ? "" : undefined}>{children !== true && children}</span>;
}

const placeWords = { somethingNew: say.somethingNew, newOnes: say.newOnes };

/** The same, read out. It goes after the name: what it's about comes first. */
export function PlaceNews({ children }: { children: ReactNode }) {
  const t = useWords(placeWords);
  if (!waits(children)) return null;
  return <span className="sr-only">, {children === true ? t.somethingNew : typeof children === "number" || typeof children === "string" ? t.newOnes(children) : children}</span>;
}
