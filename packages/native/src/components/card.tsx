"use client";

import { useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Platform, StyleSheet, View, type ViewProps } from "react-native";

import { useTextScale } from "../icons/icon";
import { isThere, wordsOf } from "../lib/names";
import { useTheme } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { Text, type TextProps } from "./text";

export type CardProps = ViewProps & {
  /** What it's about. Said to be a heading, so someone can go from card to card by ear. */
  title?: ReactNode;
  description?: ReactNode;
  /** At the end of the header: a link to the rest, a small button. */
  actions?: ReactNode;
  /** Fixed at the bottom, over a line. Words on their own are written small, and to have a button at the end give what's before it `flex: 1`. */
  footer?: ReactNode;
  /** The content goes from edge to edge, for a list with room of its own round each row. */
  flush?: boolean;
};

const useStyles = makeStyles(({ colors, edges, radius }) => ({
  card: { ...edges.card, borderRadius: radius.card },
  // What a card holds never covers its edge. A shadow and a clip on one view break its children on an iPhone, so the clip is inside.
  clip: { borderRadius: radius.card, overflow: "hidden", flexGrow: 1, flexShrink: 1 },
  over: { ...StyleSheet.absoluteFill, ...edges.cardOver, borderRadius: radius.card, pointerEvents: "none" },
  header: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", columnGap: 12, rowGap: 4, paddingHorizontal: 20, paddingTop: 16 },
  // One line beside a button stands at its middle, and two are as tall as it is.
  headerLine: { alignItems: "center" },
  headerFlush: { borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 14 },
  headerAlone: { paddingBottom: 16 },
  // Under this, with letters twice as large, what's at the end goes below instead of squeezing the title to a word a line.
  titles: { flexGrow: 1, flexShrink: 1, flexBasis: 120, minWidth: 0 },
  actions: { flexDirection: "row", alignItems: "center", gap: 6, marginStart: "auto" },
  body: { paddingHorizontal: 20, paddingBottom: 20, flexGrow: 1, flexShrink: 1 },
  footer: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface2, paddingHorizontal: 20, paddingVertical: 12 },
  words: { flexShrink: 1 },
  well: { ...edges.well, borderRadius: radius.well, padding: 9 },
}));

/** Words on their own are written the way that place has them, and anything else is laid there as it is. */
const Words = ({ of, ...look }: Omit<TextProps, "children"> & { of: ReactNode }) => (wordsOf(of) === null ? of : <Text {...look}>{of}</Text>);

/** One subject on its own surface. If everything is a card, nothing is: group with space first. */
export function Card({ title, description, actions, footer, flush = false, style, children, ...props }: CardProps) {
  const styles = useStyles();
  const covers = flush || isThere(footer);
  // By night the light along its edge is what tells it from the page, and the web draws it twice. By day that's white on white.
  const night = useTheme().scheme === "dark";
  const header = (isThere(title) || isThere(description) || isThere(actions)) && (
    <View style={[styles.header, !isThere(description) && styles.headerLine, flush ? styles.headerFlush : !isThere(children) && styles.headerAlone]}>
      <View style={styles.titles}>
        {isThere(title) && <Words of={title} size="title" role="heading" />}
        {isThere(description) && <Words of={description} size="small" tone="ink3" />}
      </View>
      {isThere(actions) && <View style={styles.actions}>{actions}</View>}
    </View>
  );
  const content = (
    <>
      {header}
      {isThere(children) && <View style={flush ? undefined : [styles.body, { paddingTop: header ? 14 : 20 }]}>{children}</View>}
      {isThere(footer) && <View style={styles.footer}><Words of={footer} size="small" tone="ink2" style={styles.words} /></View>}
    </>
  );
  return (
    <View {...props} style={[styles.card, style]}>
      {covers ? <View style={styles.clip}>{content}</View> : content}
      {(covers || night) && <View style={styles.over} />}
    </View>
  );
}

export type WellProps = ViewProps;

/** A recess that holds cards. Its corner is theirs and the space between them, so the curves run side by side. */
export function Well({ style, ...props }: WellProps) {
  return <View {...props} style={[useStyles().well, style]} />;
}

export type FactsProps = Omit<ViewProps, "children"> & {
  /** A name and what it is. Words and figures are written out for you, and anything else is put there as it is: a badge, a person. */
  items: { label: ReactNode; value: ReactNode }[];
  /** "row" puts each name beside its value; "grid" puts it above, in as many columns as there's room for. */
  layout?: "row" | "grid";
};

/** The least a column is wide, and the space between two. */
const [LEAST, ACROSS] = [136, 24];
/** Past this a name and its value don't fit beside each other any more, and one goes over the other. */
const LARGE = 1.5;

const useFacts = makeStyles(({ colors }) => ({
  row: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", columnGap: 24, paddingVertical: 10 },
  // What isn't words has no line of letters to stand on.
  level: { alignItems: "center" },
  between: { borderBottomWidth: 1, borderBottomColor: colors.line },
  first: { paddingTop: 0 },
  last: { paddingBottom: 0 },
  // The name keeps to its line, up to half of the row: past that it's the one that wraps.
  name: { flexShrink: 0, maxWidth: "50%" },
  value: { flexShrink: 1, minWidth: 0, alignItems: "flex-end" },
  // A phone turns "right" round by itself where it's read the other way. A browser has a word for it.
  ending: { textAlign: Platform.OS === "web" ? ("end" as "right") : "right" },
  stacked: { paddingVertical: 10, gap: 2 },
  start: { alignItems: "flex-start" },
  grid: { flexDirection: "row", flexWrap: "wrap", columnGap: ACROSS, rowGap: 16 },
  cell: { flexGrow: 1, flexShrink: 1, flexBasis: LEAST, minWidth: 0, alignItems: "flex-start" },
}));

/** The facts about one thing: a name and a value each. Empty ones show a dash, so a gap is never a mystery. */
export function Facts({ items, layout = "row", style, onLayout, ...props }: FactsProps) {
  const styles = useFacts();
  const scale = useTextScale();
  const place = useRef<ComponentRef<typeof View>>(null);
  /** How wide the grid is. Until it's known each takes its share of its line, which only differs from a column in a last line that isn't full. */
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (layout === "grid") setWidth((place.current as unknown as { offsetWidth?: number } | null)?.offsetWidth ?? 0);
  }, [layout]);
  const least = LEAST * Math.min(scale, LARGE);
  // Fewer than would fit share all of it.
  const columns = Math.max(1, Math.min(items.length, Math.floor((width + ACROSS) / (least + ACROSS))));
  const column = width > 0 && { flexGrow: 0, flexBasis: Math.floor((width - (columns - 1) * ACROSS) / columns) };
  const beside = layout === "row" && scale <= LARGE;
  return (
    <View
      ref={place}
      {...props}
      onLayout={layout !== "grid" ? onLayout : (event) => {
        setWidth(event.nativeEvent.layout.width);
        onLayout?.(event);
      }}
      style={[layout === "grid" && styles.grid, style]}
    >
      {items.map(({ label, value }, index) => {
        const [name, said] = [wordsOf(label), wordsOf(value)];
        // Read out as one: a name, and then what it is. What isn't words may have something to press in it, and is left to be found by itself.
        const together = name !== null && said !== null && { accessible: true, "aria-label": `${name}: ${said || "–"}` };
        const [first, last] = [index === 0, index === items.length - 1];
        return (
          <View key={index} {...together} style={layout === "grid" ? [styles.cell, { flexBasis: least }, column] : [beside ? styles.row : styles.stacked, beside && said === null && styles.level, !last && styles.between, first && styles.first, last && styles.last]}>
            {name === null ? label : <Text size="small" tone="ink3" style={beside && styles.name}>{name}</Text>}
            <View style={[styles.value, !beside && styles.start]}>{said === null ? value : <Text style={beside && styles.ending}>{said || "–"}</Text>}</View>
          </View>
        );
      })}
    </View>
  );
}
