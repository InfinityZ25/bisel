const COPIED = ["boxSizing", "width", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth", "fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing", "lineHeight", "textIndent", "tabSize"] as const;

/** Where a letter of a textarea is on the screen. The browser won't say, so the text is laid out again out of sight, with a mark in it. */
export function caretPoint(field: HTMLTextAreaElement, index: number) {
  const style = getComputedStyle(field);
  const copy = document.createElement("div");
  for (const name of COPIED) copy.style[name] = style[name];
  Object.assign(copy.style, { position: "absolute", top: "0", left: "-9999px", visibility: "hidden", whiteSpace: "pre-wrap", overflowWrap: "break-word" });
  copy.textContent = field.value.slice(0, index);
  const mark = document.createElement("span");
  mark.textContent = field.value.slice(index) || ".";
  copy.append(mark);
  document.body.append(copy);
  const place = { x: mark.offsetLeft, y: mark.offsetTop };
  copy.remove();
  const box = field.getBoundingClientRect();
  return { x: box.left + place.x, top: box.top + place.y - field.scrollTop, height: parseFloat(style.lineHeight) };
}
