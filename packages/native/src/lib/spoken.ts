import { Platform, type AccessibilityProps } from "react-native";

type Said = AccessibilityProps & { id?: string; tabIndex?: 0 | -1 };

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
  const state = given({ busy: busy ?? was?.busy, checked: checked ?? was?.checked, disabled: disabled ?? was?.disabled, expanded: expanded ?? was?.expanded, selected: selected ?? was?.selected });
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
