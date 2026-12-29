/*
 * The web's own components in the native ones' place. With BISEL_TWIN set, Metro
 * gives the demos this when they ask for @bisel/native, so the same demo, word
 * for word and as wide, can be drawn by both and laid side by side:
 * `npm run shoot -- button --twin`. Whatever the web calls the same is taken from
 * there. What it hasn't got, or what's only for a layout, stays native.
 */
import * as native from "@bisel/native-itself";
import * as web from "@bisel/react";
import { StyleSheet } from "react-native";

/** For words, for laying out, or not the same thing in spite of its name. */
const ours = new Set(["Text", "Ticker", "Glide", "Reveal", "Swap", "Room", "Row", "RowGroup", "BiselProvider", "Sheet"]);
const isPart = (name) => /^[A-Z][a-z]/.test(name);

/** An icon is a component to one and an element to the other. */
const drawn = (Icon) => (typeof Icon === "function" || Icon?.$$typeof === Symbol.for("react.forward_ref") ? <Icon aria-hidden /> : Icon);
const optionOf = ({ icon, label, ...option }) => ({ ...option, label: label ?? drawn(icon), ...(label !== undefined && icon && { icon: drawn(icon) }) });

const sides = { marginStart: "marginInlineStart", marginEnd: "marginInlineEnd", paddingStart: "paddingInlineStart", paddingEnd: "paddingInlineEnd" };
const styled = (style) => Object.fromEntries(Object.entries(StyleSheet.flatten(style)).map(([name, value]) => [sides[name] ?? name, value]));

/** What a phone calls otherwise. */
function said({ onPress, onChangeText, style, testID, icon, prefix, suffix, options, accessibilityHint: _, inputMode, numberOfLines: _lines, ...props }) {
  return {
    ...props,
    ...(onPress && { onClick: onPress }),
    ...(onChangeText && { onChange: (event) => onChangeText(event.target.value) }),
    ...(style && { style: styled(style) }),
    ...(testID && { "data-testid": testID }),
    ...(icon && { icon: drawn(icon) }),
    ...(prefix && { prefix: drawn(prefix) }),
    ...(suffix && { suffix }),
    ...(inputMode && { inputMode }),
    ...(options && { options: options.map(optionOf) }),
  };
}
const off = { border: 0, margin: 0, padding: 0, minWidth: 0 };

const special = {
  // The icon is what it holds.
  IconButton: ({ icon, ...props }) => <web.IconButton {...said(props)}>{drawn(icon)}</web.IconButton>,
  // Off is said by a fieldset there.
  Field: ({ disabled, ...props }) => (disabled ? <fieldset disabled style={off}><web.Field {...said(props)} /></fieldset> : <web.Field {...said(props)} />),
  Segmented: ({ disabled, ...props }) => <web.Segmented {...said({ ...props, options: disabled ? props.options.map((option) => ({ ...option, disabled })) : props.options })} />,
  Sheet: ({ detents, flush: _, hideTitle: _title, description, ...props }) => (detents ? <web.Panel detents={detents} {...said(props)} /> : <web.Dialog sheet description={description} {...said(props)} />),
};

const twins = {};
for (const name of Object.keys(native)) {
  const Web = web[name];
  if (special[name]) twins[name] = special[name];
  else if (isPart(name) && !ours.has(name) && Web) twins[name] = (props) => <Web {...said(props)} />;
}
module.exports = { ...native, ...twins };
