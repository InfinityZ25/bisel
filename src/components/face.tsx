"use client";

import { Children, Component, isValidElement, useRef, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { glideMoved, still } from "../lib/flip.js";
import { springEasing } from "../lib/spring.js";

import type { ButtonSize } from "./button.js";
import { Turn, useTurned } from "./motion.js";
import { Spinner } from "./spinner.js";

const DURATION = 300;

type SettleProps = {
  /** A new value says that what's inside has changed. */
  watch: string | number;
  side: "width" | "height";
  /** The element that takes the new size. */
  element: () => HTMLElement | null;
  /** Something in it that has to follow to its new place. */
  follower?: () => HTMLElement | null;
  /** For words on a line that are nearly as wide as the ones before: nothing is cut off on the way, and the line doesn't break. */
  loose?: boolean;
  children: ReactNode;
};

/**
 * Takes an element from the size it's drawn at to the size its new contents
 * give it. AutoSize does this whenever a height changes, for whatever reason;
 * this one only does it when told, and for a width too. It's a class because
 * nothing else lets React ask how things look just before it changes them.
 */
export class Settle extends Component<SettleProps> {
  private motion: Animation | null = null;

  private size() {
    const element = this.props.element();
    return element ? parseFloat(getComputedStyle(element)[this.props.side]) : 0;
  }
  private follow(instant: boolean) {
    const follower = this.props.follower?.();
    if (follower) glideMoved([follower], { instant, duration: DURATION });
  }

  getSnapshotBeforeUpdate(before: SettleProps) {
    if (before.watch === this.props.watch) return null;
    // Where it is now, in case the page has moved since the last change.
    this.follow(true);
    return this.size();
  }

  componentDidUpdate(_before: SettleProps, _state: unknown, from: number | null) {
    if (from === null) return;
    const { side, element, loose } = this.props;
    this.motion?.cancel();
    const to = this.size();
    if (!still() && Math.abs(from - to) > 0.5) {
      // Held to its start on the way, so what's inside stays put while the far edge moves.
      // Words that will fit once it's there aren't cut short meanwhile.
      const way = loose ? { whiteSpace: "nowrap" } : side === "width" ? { overflowX: "clip", justifyContent: "flex-start", "--bisel-words": "visible" } : { overflowY: "clip" };
      this.motion = element()?.animate([{ [side]: `${from}px`, ...way }, { [side]: `${to}px`, ...way }], { duration: DURATION, easing: springEasing }) ?? null;
    }
    this.follow(still());
  }

  componentWillUnmount() {
    this.motion?.cancel();
  }

  render() {
    return this.props.children;
  }
}

/** What some words say, to tell when they've become others. */
function said(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(said).join("");
  return isValidElement<{ children?: ReactNode }>(node) ? said(node.props.children) : "";
}

/** Which picture an icon is. */
function pictured(icon: ReactNode): string {
  if (!isValidElement(icon)) return said(icon);
  const type = icon.type as string | { displayName?: string; name?: string };
  return `${icon.key ?? ""}${typeof type === "string" ? type : (type.displayName ?? type.name ?? "icon")}`;
}

/** An icon carries less weight than a word, so its side gets 2px less. */
export const iconSide: Record<ButtonSize, string> = { sm: "ps-2.5", md: "ps-3.5", lg: "ps-4.5" };
/** The gap of each size, taken back while there's no icon before it. */
const noGap: Record<ButtonSize, string> = { sm: "-me-1.5", md: "-me-1.5", lg: "-me-2" };

export type FaceProps = {
  icon?: ReactNode;
  loading?: boolean;
  size: ButtonSize;
  children: ReactNode;
};

/**
 * The icon and the words of a button. When either changes, the old one goes as
 * the new one comes, the button takes its new width, and the words glide to
 * their new place. A figure inside the words changes where it stands. Until
 * something changes there's only the icon and one element for the words.
 */
export function Face({ icon, loading = false, size, children }: FaceProps) {
  const words = useRef<HTMLSpanElement>(null);
  const mark = loading ? "loading" : pictured(icon);
  const picture = loading ? <Spinner /> : icon;
  const text = said(children);
  const form = text.replace(/\d/g, "0");
  // Words and nothing else can end in dots where there isn't room for them.
  const plain = Children.toArray(children).every((child) => typeof child !== "object");
  const spoken = plain ? <span className="bisel-face-text">{children}</span> : children;
  const before = useTurned(mark, picture);
  const earlier = useTurned(form, spoken);
  return (
    <Settle watch={`${mark}|${text}`} side="width" element={() => words.current?.parentElement ?? null} follower={() => words.current}>
      {before ? <span data-empty={!mark || undefined} className={cn("bisel-face-icon", !mark && noGap[size])}><Turn id={mark} from={before}>{picture}</Turn></span> : picture}
      {earlier ? <span ref={words} className="bisel-face-words"><Turn id={form} from={earlier}>{spoken}</Turn></span> : <span ref={words} className={plain ? "bisel-face-text" : "bisel-face-words"}>{children}</span>}
    </Settle>
  );
}
