import { Platform, type AccessibilityProps, type Role } from "react-native";

type Said = AccessibilityProps & { id?: string; tabIndex?: 0 | -1; /** A browser's word for a button that stays down. A phone says that it's chosen. */ "aria-pressed"?: boolean };

/** What's given, or nothing at all: a name with no value would still be sent. */
const given = <Part extends object>(part: Part) => (Object.values(part).some((value) => value !== undefined && value !== null) ? part : undefined);

/**
 * The `aria-` names, as a phone knows them. React Native's View, Text and
 * Pressable translate them by themselves. Gesture Handler's Touchable and
 * react-native-svg's Svg hand them on as they are, and nobody listens there: a
 * button with only an icon would have no name, and a switch wouldn't say
 * whether it's on. So whatever goes to one of those two goes through here. A
 * browser gets them as they are.
 */
export function spoken<Props extends object>(props: Props): Props {
  if (Platform.OS === "web") return props;
  const {
    "aria-label": label,
    "aria-labelledby": labelledBy,
    "aria-live": live,
    "aria-hidden": hidden,
    "aria-busy": busy,
    "aria-checked": checked,
    "aria-disabled": disabled,
    "aria-expanded": expanded,
    "aria-pressed": pressed,
    "aria-selected": selected,
    "aria-valuemin": min,
    "aria-valuemax": max,
    "aria-valuenow": now,
    "aria-valuetext": text,
    id,
    tabIndex,
    ...rest
  } = props as Said;
  const was = rest.accessibilityState;
  const held = rest.accessibilityValue;
  const state = given({ busy: busy ?? was?.busy, checked: checked ?? was?.checked, disabled: disabled ?? was?.disabled, expanded: expanded ?? was?.expanded, selected: selected ?? pressed ?? was?.selected });
  const value = given({ min: min ?? held?.min, max: max ?? held?.max, now: now ?? held?.now, text: text ?? held?.text });
  return {
    ...rest,
    ...(label !== undefined && { accessibilityLabel: label }),
    ...(labelledBy !== undefined && { accessibilityLabelledBy: labelledBy.split(/\s*,\s*/) }),
    ...(live !== undefined && { accessibilityLiveRegion: live === "off" ? "none" : live }),
    ...(hidden !== undefined && { accessibilityElementsHidden: hidden, importantForAccessibility: hidden ? "no-hide-descendants" : "auto" }),
    ...(state && { accessibilityState: state }),
    ...(value && { accessibilityValue: value }),
    ...(id !== undefined && { nativeID: id }),
    ...(tabIndex !== undefined && { focusable: !tabIndex }),
  } as Props;
}

/**
 * The rest of it, for an iPhone. Gesture Handler's button there says that it's
 * off or chosen, and keeps back whether it's on, open or at work (up to 3.3 at
 * least). A switch says that with a figure the system knows, what's ticked is
 * chosen, and the other two are said in words.
 */
export function spokenOnIPhone<Props extends object>(props: Props & AccessibilityProps & { role?: Role }, words: Record<"isOpen" | "isShut" | "loading", string>): Props {
  const { accessibilityState: state, accessibilityValue: value } = props;
  if (!state || value) return props;
  const { checked, expanded, busy } = state;
  if (checked !== undefined && props.role !== "switch") return checked === "mixed" ? props : { ...props, accessibilityState: { ...state, selected: state.selected ?? checked } };
  const text = checked !== undefined ? (checked ? "1" : "0") : busy ? words.loading : expanded === undefined ? undefined : expanded ? words.isOpen : words.isShut;
  return text === undefined ? props : { ...props, accessibilityValue: { text } };
}
