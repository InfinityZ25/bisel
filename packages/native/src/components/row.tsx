"use client";

import { createContext, use, useLayoutEffect, useRef, type ReactNode } from "react";
import { Platform, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from "react-native";

import { ChevronLeft, ChevronRight, ChevronsUpDown } from "../icons";
import { useTextScale, type IconType } from "../icons/icon";
import { touch } from "../lib/haptics";
import { wordsOf } from "../lib/names";
import { useOwn } from "../lib/own";
import { Press, type PressProps } from "../lib/press";
import { useForward, useTheme } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { Card } from "./card";
import { Spinner } from "./spinner";
import { Switch } from "./switch";
import { Text } from "./text";
import { Tick } from "./tick";

/** Letters larger than this leave no room for anything beside a name, so what it's set to goes under it, and so does what sets it. */
const STACKS = 1.3;
const MARK = 16;

const useStyles = makeStyles(({ colors, radius }) => ({
  line: { borderTopWidth: 1, borderTopColor: colors.line },
  // Its corner and the space round it are the sheet's own, so the two are drawn from one centre.
  inSheet: { borderRadius: Math.max(0, radius.dialog - 8) },
}));

type Shown = {
  icon?: IconType;
  leading?: ReactNode;
  title: string;
  description?: string;
  value?: ReactNode;
  chevron?: boolean | "choices";
  selected?: boolean;
  tone?: "default" | "bad";
  loading?: boolean;
  /** Something of its own at the end, that takes its own touches. */
  control?: ReactNode;
};
type Look = Shown & {
  /** On a card, or in a sheet: there it's as tall as a finger needs, and has room of its own round it. */
  place?: "card" | "sheet";
  divided?: boolean;
  off?: boolean;
  /** What's pressed lies under it, so its words let a touch through. */
  over?: boolean;
  /** Its words a little heavier: it's chosen, or says where this is. */
  strong?: boolean;
  /** A screen reader has all it says from what's pressed. */
  unsaid?: boolean;
};

/** What a row looks like: something before, its words, and something after. */
function RowFace({ icon: Icon, leading, title, description, value, chevron = false, selected, tone = "default", loading = false, control, place = "card", divided = false, off = false, over = false, strong = place === "card" || selected, unsaid = false }: Look) {
  const { colors } = useTheme();
  const styles = useStyles();
  const scale = useTextScale();
  const forward = useForward();
  const there = useRef(false);
  useLayoutEffect(() => {
    there.current = true;
  }, []);
  const bad = tone === "bad";
  const card = place === "card";
  const stacked = scale > STACKS;
  const Onwards = chevron === "choices" ? ChevronsUpDown : forward === 1 ? ChevronRight : ChevronLeft;
  const faded = off && fixed.off;
  const past = over && fixed.past;
  const hides = unsaid || undefined;
  const words = wordsOf(value);
  const after = value !== undefined && value !== null && (words === null ? value : words ? <Text tone="ink3" tabular style={[fixed.still, !stacked && fixed.value]}>{words}</Text> : null);
  return (
    <View style={[fixed.row, card ? fixed.inCard : fixed.inSheet, over && fixed.through]}>
      {(leading ?? Icon) && (
        <View aria-hidden={hides} style={[card ? fixed.before : fixed.beforeInSheet, faded, past]}>
          {leading ?? (Icon && <Icon size={card ? 18 : MARK} color={bad ? colors.bad : colors.ink3} strokeWidth={1.75} />)}
        </View>
      )}
      <View style={[fixed.rest, card ? fixed.restInCard : fixed.restInSheet, divided && styles.line, over && fixed.through]}>
        <View style={[fixed.words, over && fixed.through]}>
          <View aria-hidden={hides} style={[faded, past]}>
            <Text weight={strong ? "medium" : "regular"} tone={bad ? "bad" : "ink"} style={fixed.still}>{title}</Text>
            {description !== undefined && <Text size={card ? "small" : "caption"} tone="ink3" style={fixed.still}>{description}</Text>}
            {stacked && after}
          </View>
          {stacked && control !== undefined && <View style={[fixed.below, over && fixed.through]}>{control}</View>}
        </View>
        {!stacked && after && <View aria-hidden={hides} style={[fixed.after, faded, past]}>{after}</View>}
        {!stacked && control}
        {loading ? (
          <Spinner size={MARK} />
        ) : (
          (chevron || selected !== undefined) && (
            <View aria-hidden style={[{ width: MARK * scale }, faded, past]}>{selected ? <Tick size={MARK * scale} stroke={2.25} color={colors.accentInk} draws={there.current} /> : chevron ? <Onwards size={MARK} color={colors.ink3} strokeWidth={1.75} /> : null}</View>
          )
        )}
      </View>
    </View>
  );
}

/** @internal In a RowGroup each row has a line over it, but for the first. */
export const Divided = createContext(false);

type Pressed = Omit<PressProps, "children" | "style" | "tint" | "hover" | "sinks" | "wide" | "ringInside" | "aria-checked">;

export type RowProps = Pressed & {
  /** Before the words: one of @bisel/native/icons, of lucide-react-native, or one of yours. */
  icon?: IconType;
  /** Before the words in place of an icon: a face, a picture, a mark of your own. */
  leading?: ReactNode;
  /** What it is. It takes as many lines as it needs. */
  title: string;
  /** A second line, quieter: where, when, by whom. */
  description?: string;
  /** What it's set to, or how much there is, at its end. Words go under the title when the letters are large. Anything else is put there as it is: a badge, a figure that rolls. */
  value?: ReactNode;
  /** Says that a press goes somewhere: to another screen, with an arrow, or to a sheet of "choices", with two. */
  chevron?: boolean | "choices";
  /** For a list where one is chosen: whether it's this one, which has the tick. */
  selected?: boolean;
  /** Makes it a switch: whether it's on. A press anywhere on the row turns it, and its thumb can be taken across. */
  checked?: boolean;
  /** The same, when the row keeps it: how it is at first. */
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** Something at its end that's pressed by itself: a stepper, a small button. Give it a name of its own. For a switch, use `checked`. */
  control?: ReactNode;
  /** Red, for what can't be undone. Put it last. */
  tone?: "default" | "bad";
  /** Turns a spinner at its end and ignores presses while the work runs. */
  loading?: boolean;
  /** A line over it. A RowGroup sees to that by itself: this is for rows in a FlatList. */
  divider?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * One thing in a list, and what most screens of a phone are made of. With
 * `onPress` the whole of it is pressed, with `checked` it's a switch, and with
 * neither it's only there to be read. Several of them go in a RowGroup.
 */
export function Row({ checked, defaultChecked, onCheckedChange, ...props }: RowProps) {
  if (checked !== undefined || defaultChecked !== undefined || onCheckedChange) return <SwitchRow {...props} checked={checked} defaultChecked={defaultChecked} onCheckedChange={onCheckedChange} />;
  return <PlainRow {...props} />;
}

type Rest = Omit<RowProps, "checked" | "defaultChecked" | "onCheckedChange">;

/** What it says, in one go, for whoever can't be given its parts. */
const said = ({ title, value, "aria-label": named }: Pick<RowProps, "title" | "value" | "aria-label">) => named ?? [title, wordsOf(value)].filter(Boolean).join(", ");

function PlainRow({ icon, leading, title, description, value, chevron, selected, control, tone, loading = false, divider, disabled = false, onPress, onLongPress, style, ...props }: Rest) {
  const { colors } = useTheme();
  const group = use(Divided);
  const look: Look = { icon, leading, title, description, value, chevron, selected, tone, loading, control, divided: divider ?? group, off: disabled };
  if (!onPress && !onLongPress)
    return (
      // A name and what it's set to are read as one, unless there's something in it to find.
      <View {...(Platform.OS !== "web" && control === undefined && { accessible: true })} {...(props as ViewProps)} aria-disabled={disabled || undefined} style={style}>
        <RowFace {...look} />
      </View>
    );
  const press = {
    ...props,
    ...(selected !== undefined && { role: "radio" as const, "aria-checked": selected }),
    "aria-busy": loading || undefined,
    disabled: disabled || loading,
    onPress,
    onLongPress,
    sinks: false,
    ringInside: true,
    tint: tone === "bad" ? colors.badSoft : colors.surface3,
  };
  if (control === undefined)
    return (
      <Press {...press} style={style}>
        <RowFace {...look} />
      </Press>
    );
  // What's pressed by itself can't be inside of what's pressed as well: a screen reader would only find the outer one.
  return (
    <View style={style}>
      <Press accessibilityHint={description} {...press} aria-label={said({ title, value, "aria-label": props["aria-label"] })} style={StyleSheet.absoluteFill} />
      <RowFace {...look} over unsaid />
    </View>
  );
}

function SwitchRow({ checked, defaultChecked = false, onCheckedChange, icon, leading, title, description, value, tone, divider, disabled: asked = false, loading = false, testID, style, chevron: _, selected: __, control: ___, onPress: ____, ...props }: RowProps) {
  const [on, change] = useOwn(checked, defaultChecked, onCheckedChange);
  const { colors } = useTheme();
  const group = use(Divided);
  const disabled = asked || loading;
  return (
    <View style={style}>
      <Press
        accessibilityHint={description}
        {...props}
        testID={testID}
        role="switch"
        aria-checked={on}
        aria-busy={loading || undefined}
        aria-label={said({ title, value, "aria-label": props["aria-label"] })}
        disabled={disabled}
        onPress={() => {
          touch("tap");
          change(!on);
        }}
        sinks={false}
        ringInside
        tint={colors.surface3}
        style={StyleSheet.absoluteFill}
      />
      <RowFace
        icon={icon}
        leading={leading}
        title={title}
        description={description}
        value={value}
        tone={tone}
        loading={loading}
        divided={divider ?? group}
        off={asked}
        over
        unsaid
        // The row is the switch, for a screen reader and for the keyboard. This one is for the eye and for a thumb that takes hold of it.
        control={<View aria-hidden><Switch testID={testID && `${testID}-thumb`} aria-label={title} checked={on} onCheckedChange={change} disabled={disabled} focusable={false} tabIndex={-1} /></View>}
      />
    </View>
  );
}

export type SheetRowProps = Pressed & Omit<Shown, "control"> & Pick<Look, "strong"> & { "aria-checked"?: boolean };

/** @internal A row in a sheet: an entry of a Menu, a choice of a Select. */
export function SheetRow({ icon, leading, title, description, value, chevron, selected, tone, loading, strong, disabled = false, ...props }: SheetRowProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Press {...props} disabled={disabled || loading} sinks={false} ringInside tint={tone === "bad" ? colors.badSoft : colors.surface3} style={styles.inSheet}>
      <RowFace icon={icon} leading={leading} title={title} description={description} value={value} chevron={chevron} selected={selected} tone={tone} loading={loading} strong={strong} off={disabled} place="sheet" />
    </Press>
  );
}

export type RowGroupProps = ViewProps & {
  /** Over them: what they have in common. */
  title?: string;
  /** At the end of that line: how many there are, a small link. */
  aside?: ReactNode;
  /** Under them: what's worth knowing before changing one. */
  hint?: string;
};

/** Rows that belong together, on one card with a line between each. A long list, one that has no end, is a FlatList of rows instead. */
export function RowGroup({ title, aside, hint, style, children, ...props }: RowGroupProps) {
  const end = wordsOf(aside);
  return (
    <View {...props} style={[fixed.group, style]}>
      {(title !== undefined || aside !== undefined) && (
        <View style={fixed.above}>
          {title !== undefined && <Text size="small" weight="medium" tone="ink2" role="heading" style={fixed.heading}>{title}</Text>}
          {end === null ? <View style={[fixed.aside, fixed.pressed]}>{aside}</View> : end !== "" && <Text size="small" tone="ink3" tabular style={fixed.aside}>{end}</Text>}
        </View>
      )}
      <Card flush>
        <Divided value>
          <View style={fixed.rows}>{children}</View>
        </Divided>
      </Card>
      {hint ? <Text size="caption" tone="ink3" style={fixed.hint}>{hint}</Text> : null}
    </View>
  );
}

const fixed = StyleSheet.create({
  row: { flexDirection: "row" },
  inCard: { paddingStart: 20 },
  inSheet: { paddingStart: 12 },
  // The line over a row begins where its words do, so what's before them stands to one side of it.
  before: { alignSelf: "center", marginEnd: 14, marginVertical: 10 },
  beforeInSheet: { alignSelf: "center", marginEnd: 12, marginVertical: 8 },
  rest: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 12 },
  restInCard: { minHeight: 52, paddingVertical: 10, paddingEnd: 20 },
  restInSheet: { minHeight: 48, paddingVertical: 8, paddingEnd: 12 },
  words: { flex: 1, minWidth: 0 },
  after: { flexShrink: 1, maxWidth: "50%" },
  below: { alignItems: "flex-start", paddingTop: 8 },
  // On a phone "right" is the end, whichever way it reads. A browser means the right.
  value: { textAlign: Platform.OS === "web" ? ("end" as "right") : "right" },
  still: { userSelect: "none" },
  off: { opacity: 0.5 },
  through: { pointerEvents: "box-none" },
  past: { pointerEvents: "none" },
  group: { gap: 8 },
  above: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, paddingHorizontal: 20 },
  heading: { flexGrow: 1, flexShrink: 1, flexBasis: 140 },
  aside: { marginStart: "auto" },
  // A button has room of its own round it, and the title stays as near to its rows.
  pressed: { marginVertical: -12 },
  // Each row has its line, and that of the first is under the edge of the card: so it's hidden whichever comes first.
  rows: { marginTop: -1 },
  hint: { paddingHorizontal: 20 },
});
