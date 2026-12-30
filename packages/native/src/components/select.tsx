"use client";

import { cloneElement, memo, use, useDeferredValue, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactElement, type ReactNode, type Ref, type RefObject } from "react";
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { ChevronDown, X } from "../icons";
import { useTextScale, type IconType } from "../icons/icon";
import { announce } from "../lib/announce";
import { bring, ListContext } from "../lib/bring";
import { touch } from "../lib/haptics";
import { finder } from "../lib/names";
import { useSteady } from "../lib/own";
import { Press } from "../lib/press";
import * as say from "../lib/say";
import { useTheme, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";
import { control } from "../theme/tokens";

import { IconButton, type ButtonSize } from "./button";
import { useField } from "./field";
import { SearchInput } from "./input";
import { SheetRow } from "./row";
import { Sheet } from "./sheet";
import { Spinner } from "./spinner";
import { Text } from "./text";

const web = Platform.OS === "web";
/** More than these can't be taken in at a glance, so there's a search. */
const LONG = 12;
/** As many as are ever drawn. Whoever hasn't found it by then writes a letter more. */
const SHOWN = 80;
/** Those that fit on the largest phone. The rest are drawn once the sheet is on its way, so it isn't kept waiting. */
const FIRST = 14;
/** With a search it's as tall as it can be, or it would jump with each letter. */
const WHOLE = [1] as const;
const NONE: readonly SelectOption[] = [];

export type SelectOption = {
  value: string;
  label: string;
  /** A second line that is searched too: a code, a town. */
  detail?: string;
  icon?: IconType;
  /** Before the words in place of an icon: a face, a flag. */
  leading?: ReactNode;
  disabled?: boolean;
};

const textOf = ({ label, detail = "" }: SelectOption) => `${label} ${detail}`;

type Search = (text: string, signal: AbortSignal) => Promise<SelectOption[]>;

/** Asks elsewhere, after a short pause, and drops the answers that come too late. */
function useFound(search: Search | undefined, asked: string) {
  const [found, setFound] = useState<{ text: string; options: SelectOption[]; failed?: boolean } | null>(null);
  const ask = useSteady((text: string, signal: AbortSignal) => {
    search?.(text, signal).then(
      (options) => signal.aborted || setFound({ text, options }),
      () => signal.aborted || setFound({ text, options: [], failed: true }),
    );
  });
  const remote = search !== undefined;
  const here = found?.text === asked;
  useEffect(() => {
    if (!remote || here) return;
    const stop = new AbortController();
    const timer = setTimeout(() => ask(asked, stop.signal), asked ? 200 : 0);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [remote, here, asked, ask]);
  return { found, waiting: remote && !here };
}

/** Drawn again when it's the one that changes, and not with each letter that's typed. */
const Choice = memo(function Choice({ option, on, onChoose, ref }: { option: SelectOption; on: boolean; onChoose: (option: SelectOption) => void; ref?: Ref<ComponentRef<typeof View>> }) {
  const { label, detail, icon, leading, disabled } = option;
  return <SheetRow ref={ref} role="radio" aria-checked={on} selected={on} icon={icon} leading={leading} title={label} description={detail} disabled={disabled} onPress={() => onChoose(option)} />;
});

type ChoicesProps = { label: string; options: readonly SelectOption[]; search?: Search; typed: string; current: SelectOption | null; /** The last one left, for the keyboard's own key. */ only: RefObject<SelectOption | null>; onChoose: (option: SelectOption) => void };
const choicesWords = { loadFailed: say.loadFailed, loading: say.loading, moreItems: say.moreItems, noResults: say.noResults };

/** What the sheet lists. It's only here while that's open. */
function Choices({ label, options, search, typed, current, only, onChoose }: ChoicesProps) {
  const t = useWords(choicesWords);
  const styles = useStyles();
  // The letters are there at once, and the list when there's time.
  const asked = useDeferredValue(typed.trim());
  const { found, waiting } = useFound(search, asked);
  const list = useMemo(() => (search ? (found?.options ?? NONE) : asked ? options.filter(finder(asked, textOf)) : options), [search, found, asked, options]);
  const some = useMemo(() => list.slice(0, SHOWN), [list]);
  const [first] = useState(() => some.slice(0, FIRST));
  const shown = useDeferredValue(some, first);

  // The field, the request and the visible rows can each be a render apart.
  useLayoutEffect(() => {
    const current = asked && asked === typed.trim() && !waiting && shown === some;
    only.current = current && list.length === 1 && !list[0]!.disabled ? list[0]! : null;
    return () => { only.current = null; };
  }, [only, typed, asked, waiting, shown, some, list]);

  /** The tick goes to what's pressed at once, though the sheet is leaving and is told nothing any more. */
  const [marked, setMarked] = useState(current?.value);
  useEffect(() => setMarked(current?.value), [current?.value]);
  const choose = useSteady((option: SelectOption) => {
    setMarked(option.value);
    onChoose(option);
  });
  // Opened, what's chosen is in sight. It may be past the last that's drawn, and then it's at the top as well.
  const [far] = useState(() => (!search && current && options.length > SHOWN && !some.includes(current) ? current : null));
  const sheet = use(ListContext);
  const place = useRef<ComponentRef<typeof View>>(null);
  const [opening] = useState(() => ({ done: search !== undefined || current === null || far !== null }));
  useEffect(() => {
    // Those further down come a moment later. Whoever has begun to search is looking elsewhere.
    if (opening.done || (!place.current && !asked)) return;
    opening.done = true;
    if (!asked) bring(place.current, sheet?.current, { still: true, lands: "middle" });
  });

  const note = !found && waiting ? "waiting" : found?.failed && !waiting ? "failed" : !list.length && !waiting ? "none" : list.length > SHOWN ? "more" : "";
  const words = { waiting: t.loading, failed: t.loadFailed, none: t.noResults, more: t.moreItems(list.length - SHOWN), "": "" }[note];
  useEffect(() => {
    if (note === "none" || note === "failed") announce(words);
  }, [note, words]);
  return (
    <View role="radiogroup" aria-label={label} aria-busy={waiting || undefined} style={fixed.list}>
      {far && !asked && (
        <>
          <Choice option={far} on={far.value === marked} onChoose={choose} />
          <View style={styles.separator} />
        </>
      )}
      {shown.map((option) => <Choice key={option.value} ref={option.value === marked ? place : undefined} option={option} on={option.value === marked} onChoose={choose} />)}
      {note !== "" && (
        <View style={fixed.note}>
          {note === "waiting" && <Spinner />}
          <Text size="small" tone="ink3" style={fixed.words}>{words}</Text>
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors, edges, radius }) => {
  // Its colour is under that of the press, and its line over it.
  const over = ({ backgroundColor: _, ...line }: ViewStyle): ViewStyle => ({ ...StyleSheet.absoluteFill, ...line, borderRadius: radius.control, pointerEvents: "none" });
  return {
    box: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.control, backgroundColor: colors.surface },
    // On two lines the ends of a pill would run through its letters.
    tall: { borderRadius: Math.min(28, radius.control) },
    boxOff: { backgroundColor: edges.fieldOff.backgroundColor },
    rest: over(edges.field),
    open: over(edges.fieldFocus),
    bad: over(edges.fieldBad),
    badOpen: over(edges.fieldBadFocus),
    off: over(edges.fieldOff),
    separator: { height: 1, marginVertical: 6, marginHorizontal: -8, backgroundColor: colors.line },
  };
});

export type SelectProps = {
  options?: readonly SelectOption[];
  /** Asks elsewhere as someone types, after a short pause. The signal aborts when the answer no longer matters. */
  search?: Search;
  /** What's chosen, when the app keeps it. null is nothing. */
  value?: string | null;
  /** The same, when it's kept here: what's chosen at first. */
  defaultValue?: string | null;
  /** With `search`, the choice there already is: it may not be among the results. */
  selected?: SelectOption | null;
  onValueChange?: (value: string | null, option: SelectOption | null) => void;
  /** In the field while nothing is chosen. */
  placeholder?: string;
  size?: ButtonSize;
  /** A field to search in, at the foot of the sheet. Left out, there's one from thirteen options on. */
  searchable?: boolean;
  /** A choice can be taken back with a cross. */
  clearable?: boolean;
  disabled?: boolean;
  /** Wrong. In a Field, its error says so. */
  invalid?: boolean;
  /** Over the sheet. Left out, it's the label of the Field round it. */
  title?: string;
  /** Your own in place of the field: in a list of settings, a Row. It's given what's chosen as its `value`, and an `onPress`. */
  trigger?: ReactElement;
  /** What it's called, for one with no Field round it. */
  "aria-label"?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

const selectWords = { choose: say.choose, clear: say.clear };

/** One of several, chosen from a sheet that comes up under the thumb. A long one can be searched: every word counts, in any order, accents aside. For three or four in plain view, use a RadioGroup. */
export function Select({ options = NONE, search, value, defaultValue = null, selected, onValueChange, placeholder, size = "md", searchable, clearable = false, disabled: off, invalid: wrong, title, trigger, testID, style, "aria-label": label, accessibilityHint }: SelectProps) {
  const t = useWords(selectWords);
  const { colors } = useTheme();
  const styles = useStyles();
  const scale = useTextScale();
  const field = useField({ "aria-label": label, accessibilityHint, disabled: off, invalid: wrong });
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  /** The last that was chosen here. What a search has found isn't kept anywhere else. */
  const [own, setOwn] = useState<SelectOption | null>(() => selected ?? options.find((option) => option.value === defaultValue) ?? null);
  const wanted = value === undefined ? (own?.value ?? null) : value;
  const current = wanted === null ? null : (options.find((option) => option.value === wanted) ?? [own, selected].find((option) => option?.value === wanted) ?? null);

  const set = (option: SelectOption | null) => {
    if (option?.value === current?.value) return;
    setOwn(option);
    onValueChange?.(option?.value ?? null, option);
  };
  const choose = useSteady((option: SelectOption) => {
    touch("tap");
    setOpen(false);
    set(option);
  });
  const only = useRef<SelectOption | null>(null);
  const show = useSteady(() => {
    if (field.disabled) return;
    // Opening, it lists everything again.
    setTyped("");
    setOpen(true);
  });
  // A press on the label opens it: there's nothing in it to write.
  useImperativeHandle(field.control, () => ({ focus: show }), [show]);

  const searches = searchable ?? (search !== undefined || options.length > LONG);
  const empty = placeholder ?? t.choose;
  const says = title ?? field.label ?? empty.replace(/…$/, "");
  const large = scale > 1.3;
  // With letters this large, a mark would leave no room for a word.
  const Icon = large ? undefined : current?.icon;
  const clears = clearable && current !== null && !field.disabled;
  /** Nor is there room for the arrow and the cross, and the cross is the one that does something. */
  const alone = large && clears;
  const opens = { "aria-expanded": open, ...(web && { "aria-haspopup": "dialog" }), onPress: show };
  const edge = field.disabled ? styles.off : field.invalid ? (open ? styles.badOpen : styles.bad) : open ? styles.open : styles.rest;
  return (
    <>
      {trigger ? (
        cloneElement(trigger as ReactElement<Record<string, unknown>>, { ...opens, value: current?.label ?? empty, disabled: field.disabled })
      ) : (
        <View style={style}>
          <Press {...opens} {...field.named} testID={testID} role="combobox" aria-valuetext={current?.label ?? empty} disabled={field.disabled} sinks={false} tint={colors.surface3} style={[styles.box, field.disabled && styles.boxOff, large && styles.tall, { minHeight: control[size].height }]}>
            <View style={[edge, large && styles.tall]} />
            {(large ? undefined : current?.leading) ?? (Icon && <Icon size={16} color={colors.ink3} strokeWidth={1.75} />)}
            <Text size="title" weight="regular" tone={current && !field.disabled ? "ink" : "ink3"} numberOfLines={large ? undefined : 1} style={fixed.chosen}>{current?.label ?? empty}</Text>
            {/* Its place, under the cross that's laid over it. */}
            {clears && <View style={{ width: 24 }} />}
            {!alone && <ChevronDown color={colors.ink3} />}
          </Press>
          {clears && (
            <View style={[fixed.cross, { end: alone ? 14 : 20 + 16 * scale }]}>
              <IconButton size="xs" icon={X} label={t.clear} testID={testID && `${testID}-clear`} onPress={() => set(null)} />
            </View>
          )}
        </View>
      )}
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={says}
        flush
        detents={searches ? WHOLE : undefined}
        actions={
          searches ? (
            <SearchInput value={typed} onChangeText={setTyped} onSubmitEditing={() => only.current && choose(only.current)} testID={testID && `${testID}-search`} style={fixed.search} />
          ) : undefined
        }
      >
        <Choices label={says} options={options} search={search} typed={typed} current={current} only={only} onChoose={choose} />
      </Sheet>
    </>
  );
}

const fixed = StyleSheet.create({
  list: { paddingHorizontal: 8 },
  note: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 14 },
  words: { flexShrink: 1 },
  chosen: { flex: 1, minWidth: 0, userSelect: "none" },
  cross: { position: "absolute", top: 0, bottom: 0, justifyContent: "center", pointerEvents: "box-none" },
  search: { flex: 1, minWidth: 0 },
});
