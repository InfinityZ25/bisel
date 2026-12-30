"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { ChevronLeft, ChevronRight } from "../icons";
import { useTextScale } from "../icons/icon";
import { isThere, wordsOf } from "../lib/names";
import { needs } from "../lib/needs";
import { useOwn } from "../lib/own";
import { Press } from "../lib/press";
import { easeTo, springTo } from "../lib/spring";
import { useForward, useStill, useTheme } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { Card } from "./card";
import { Room } from "./room";
import { Text } from "./text";

/** Its arrow, and the space after it: what's inside begins where the title does. */
const [MARK, GAP] = [14, 8];
/** How far the colour of a press reaches past the words, for one that isn't on a card. */
const PAST = 8;
/** Letters larger than this leave no room for anything beside a title. */
const STACKS = 1.3;
/** The web's own two, in seconds. What closes as another opens goes at the pace of that one, so what's under both doesn't bob. */
const [OPENS, CLOSES] = [{ response: 0.34 }, { response: 0.26 }];

const useStyles = makeStyles(({ colors, radius }) => ({
  // Its colour reaches past the words, and they still line up with the rest of the column.
  alone: { minHeight: 44, marginHorizontal: -PAST, paddingHorizontal: PAST, borderRadius: radius.item },
  line: { height: 1, marginHorizontal: 16, backgroundColor: colors.line },
}));

/** Words on their own are written the way that place has them, and anything else is laid there as it is. */
const written = (node: ReactNode, words: (said: ReactNode) => ReactNode) => (wordsOf(node) === null ? node : words(node));

type FoldProps = {
  title: ReactNode;
  aside?: ReactNode;
  open: boolean;
  onTurn: () => void;
  /** How it closes, when that isn't by itself. */
  closes?: { response: number };
  /** On a card, with its edges for the colour of the press. */
  flush?: boolean;
  testID?: string;
  children?: ReactNode;
};

/** A row that's pressed, and what it opens under it. */
function Fold({ title, aside, open, onTurn, closes = CLOSES, flush = false, testID, children }: FoldProps) {
  const { colors, motion } = useTheme();
  const styles = useStyles();
  const still = useStill();
  const forward = useForward();
  const scale = useTextScale();
  // What's inside is only made once someone wants to see it. From then on it's kept, with whatever was typed in it, and closed it's nowhere to be found.
  const [body, setBody] = useState({ made: open, away: !open, arrives: false });
  if (open && body.away) setBody({ made: true, away: false, arrives: true });

  const turned = useSharedValue(open ? 1 : 0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else turned.value = still ? easeTo(open ? 1 : 0, 0) : springTo(open ? 1 : 0, { ...motion.springs.quick, precision: 0.002, still: false });
  }, [open, still, motion, turned]);
  // An arrow to the left turns the other way to point down.
  const arrow = useAnimatedStyle(() => ({ transform: [{ rotate: `${forward * 90 * turned.value}deg` }] }), needs([forward, turned]));
  const Onwards = forward === 1 ? ChevronRight : ChevronLeft;

  const stacked = scale > STACKS;
  const beside = isThere(aside) && written(aside, (said) => <Text size="small" tone="ink3" tabular>{said}</Text>);
  return (
    <>
      <Press testID={testID} aria-expanded={open} sinks={false} ringInside tint={colors.surface3} onPress={onTurn} style={[fixed.head, flush ? fixed.flush : styles.alone]}>
        <Animated.View aria-hidden style={arrow}>
          <Onwards size={MARK} color={colors.ink3} />
        </Animated.View>
        <View style={fixed.words}>
          {written(title, (said) => <Text weight="medium">{said}</Text>)}
          {stacked && beside}
        </View>
        {!stacked && beside && <View style={fixed.aside}>{beside}</View>}
      </Press>
      {body.made && (
        <View style={body.away && fixed.away}>
          <Room open={open} arrives={body.arrives} pace={open ? OPENS : closes} onClosed={() => setBody({ made: true, away: true, arrives: true })}>
            <View style={[fixed.body, flush && fixed.bodyFlush, { paddingStart: MARK * scale + GAP + (flush ? 16 : 0) }]}>{written(children, (said) => <Text tone="ink2">{said}</Text>)}</View>
          </Room>
        </View>
      )}
    </>
  );
}

export type DisclosureProps = Omit<ViewProps, "children"> & {
  /** What it's about. The whole row is pressed. */
  title: ReactNode;
  /** At the end of the row: a count, a state. With large letters it goes under the title. */
  aside?: ReactNode;
  /** Whether it's open, for an app that keeps that itself. */
  open?: boolean;
  /** The same, when it keeps it: how it is at first. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: ReactNode;
};

/**
 * More, for those who want it. It can be turned round half-way. What's inside
 * isn't made until it's opened, and from then on it stays, so what someone has
 * typed there is still there when they open it again. Of the names a view
 * takes, `testID` goes to the row that's pressed.
 */
export function Disclosure({ title, aside, open: asked, defaultOpen = false, onOpenChange, testID, children, ...props }: DisclosureProps) {
  const [open, change] = useOwn(asked, defaultOpen, onOpenChange);
  return (
    <View {...props}>
      <Fold testID={testID} title={title} aside={aside} open={open} onTurn={() => change(!open)}>{children}</Fold>
    </View>
  );
}

export type AccordionProps = {
  /** With a name, any name, only one of its parts is open at a time, and opening one closes the last. Left out, each opens on its own. */
  name?: string;
  items: { title: ReactNode; aside?: ReactNode; content: ReactNode; defaultOpen?: boolean }[];
  /** On the card. Each row that's pressed has it as well, with its place in the list: "questions-0". */
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/** Several disclosures as one surface. With a name, one closes as another opens, in one movement. */
export function Accordion({ name, items, testID, style }: AccordionProps) {
  const styles = useStyles();
  const [state, setState] = useState(() => {
    const open = items.flatMap((item, index) => (item.defaultOpen ? [index] : []));
    return { open: name === undefined ? open : open.slice(0, 1), traded: false };
  });
  const turn = (index: number) =>
    setState(({ open }) => {
      if (open.includes(index)) return { open: open.filter((each) => each !== index), traded: false };
      return name === undefined ? { open: [...open, index], traded: false } : { open: [index], traded: open.length > 0 };
    });
  return (
    <Card flush testID={testID} style={style}>
      {items.map((item, index) => (
        <View key={index}>
          {index > 0 && <View style={styles.line} />}
          <Fold flush testID={testID && `${testID}-${index}`} title={item.title} aside={item.aside} open={state.open.includes(index)} closes={state.traded ? OPENS : CLOSES} onTurn={() => turn(index)}>{item.content}</Fold>
        </View>
      ))}
    </Card>
  );
}

const fixed = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: GAP },
  flush: { minHeight: 52, paddingHorizontal: 16, paddingVertical: 8 },
  words: { flex: 1, minWidth: 0 },
  aside: { flexShrink: 0, maxWidth: "50%" },
  body: { paddingTop: 4, paddingBottom: 12 },
  bodyFlush: { paddingTop: 0, paddingBottom: 16, paddingEnd: 16 },
  // Closed it's out of the way of the keyboard and of a screen reader as well.
  away: { display: "none" },
});
