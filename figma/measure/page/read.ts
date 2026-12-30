/*
 * Runs on the page once it stands still, and says what's drawn on it. It asks
 * the browser and nobody else: every figure is one it worked out itself.
 *
 * Which token something comes from can't be read from the result, because
 * several have the same value. So it's found by asking twice: the second time
 * each token is a colour that nothing else is, for a moment nobody sees.
 */
(() => {
  type Drawn = import("../lib/types.ts").Drawn;
  type Box = import("../lib/types.ts").Box;
  type Style = CSSStyleDeclaration;
  type Colour = [red: number, green: number, blue: number, alpha: number];
  type Rect = { left: number; top: number; right: number; bottom: number };
  type Fibre = { stateNode: unknown; elementType: unknown; type: unknown; memoizedProps: Record<string, unknown> | null };

  const round = (value: number, to = 100) => Math.round(value * to) / to + 0;
  const number = (text: string) => parseFloat(text) || 0;

  /* ---- Colours ---- */

  const curve = (value: number) => (value <= 0.0031308 ? value * 12.92 : 1.055 * Math.max(0, value) ** (1 / 2.4) - 0.055);
  function fromOklab(light: number, a: number, b: number): [number, number, number] {
    const [l, m, s] = [light + 0.3963377774 * a + 0.2158037573 * b, light - 0.1055613458 * a - 0.0638541728 * b, light - 0.0894841775 * a - 1.291485548 * b].map((each) => each ** 3);
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((each) => curve(each) * 255) as [number, number, number];
  }
  let brush: CanvasRenderingContext2D | null = null;
  function colour(text: string): Colour | null {
    const found = /^([\w-]+)\((?:from [^)]*\))?(.*)\)$/.exec(text.trim());
    if (!found) return text === "transparent" ? [0, 0, 0, 0] : null;
    const [, kind, inside] = found;
    const parts = inside.split(/[\s,/]+/).filter(Boolean);
    const space = kind === "color" ? parts.shift() : kind;
    const [one, two, three, four = "1"] = parts.map((each) => (each === "none" ? "0" : each));
    const part = (each: string, whole = 1) => (each.endsWith("%") ? (parseFloat(each) / 100) * whole : parseFloat(each));
    const alpha = part(four);
    if (space === "rgb" || space === "rgba") return [part(one, 255), part(two, 255), part(three, 255), alpha];
    if (space === "oklab") return [...fromOklab(part(one), part(two, 0.4), part(three, 0.4)), alpha];
    if (space === "oklch") {
      const [chroma, turn] = [part(two, 0.4), (parseFloat(three) * Math.PI) / 180];
      return [...fromOklab(part(one), chroma * Math.cos(turn), chroma * Math.sin(turn)), alpha];
    }
    if (space === "srgb") return [part(one) * 255, part(two) * 255, part(three) * 255, alpha];
    if (space === "srgb-linear") return [curve(part(one)) * 255, curve(part(two)) * 255, curve(part(three)) * 255, alpha];
    // Rare enough to let the browser paint it.
    brush ??= new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true }) as unknown as CanvasRenderingContext2D;
    brush.clearRect(0, 0, 1, 1);
    brush.fillStyle = text;
    brush.fillRect(0, 0, 1, 1);
    const [red, green, blue, last] = brush.getImageData(0, 0, 1, 1).data;
    return [red, green, blue, last / 255];
  }
  const byte = (value: number) => Math.round(Math.min(255, Math.max(0, value))).toString(16).padStart(2, "0");
  const hex = ([red, green, blue, alpha]: Colour) => `#${byte(red)}${byte(green)}${byte(blue)}${alpha >= 0.9985 ? "" : byte(alpha * 255)}`;
  const COLOURS = /\b(?:rgba?|oklab|oklch|lab|lch|color|hsla?)\([^()]*\)/g;
  /** The same text, with every colour in it as #rrggbbaa. */
  const plain = (text: string) => text.replace(COLOURS, (each) => { const found = colour(each); return found ? hex(found) : each; }).replace(/url\("data:[^"]*#(\w+)"\)|url\("data:[^"]*"\)/g, (_, id?: string) => `url(data:…${id ? `#${id}` : ""})`).replace(/(\d+\.\d{3})\d+/g, "$1");

  /** Splits at the commas, or whatever is said, that aren't inside brackets. */
  function split(text: string, by = ","): string[] {
    const found: string[] = [];
    let [depth, from] = [0, 0];
    for (let at = 0; at < text.length; at += 1) {
      if (text[at] === "(") depth += 1;
      else if (text[at] === ")") depth -= 1;
      else if (text[at] === by && !depth) {
        found.push(text.slice(from, at).trim());
        from = at + 1;
      }
    }
    return [...found, text.slice(from).trim()].filter(Boolean);
  }

  /* ---- Tokens ---- */

  type Kind = "colour" | "shadow" | "size";
  const known: { name: string; kind: Kind; value: string }[] = [];
  const marks = new Map<string, string>();
  const MARK = 4;
  const markOf = (at: number): [number, number, number] => [40 + MARK * (at % 40), 40 + MARK * Math.floor(at / 40), 201];
  const sizes: Record<string, number[]> = {};
  const swapped = new CSSStyleSheet();
  const calm = new CSSStyleSheet();
  calm.replaceSync("*, ::before, ::after, ::backdrop, ::placeholder { transition: none !important; }");

  /** Works out what each token is here, and what it'll be the second time. */
  function learn(names: string[]) {
    known.length = 0;
    marks.clear();
    const probe = document.createElement("div");
    const inside = document.createElement("div");
    probe.append(inside);
    probe.style.cssText = "position:fixed;visibility:hidden;color:rgb(1 2 3)";
    document.body.append(probe);
    const at = getComputedStyle(inside);
    const rules: string[] = [];
    let colours = 0;
    for (const name of names) {
      const short = name.replace(/^--bisel-/, "");
      const size = /^--bisel-(radius|text|control)-(?!hover)/.exec(name)?.[1];
      if (size) {
        inside.style.cssText = `width:var(${name});position:absolute`;
        const value = number(at.width);
        const taken = (sizes[size] ??= []);
        taken.push(value);
        // A hair more, and never the same hair: enough to know it by, and too little to see. A height is only told to the nearest 64th.
        const more = taken.length / (size === "control" ? 64 : 128);
        known.push({ name: short, kind: "size", value: String(value) });
        rules.push(`${name}:${value + more}px`);
        marks.set(`${size} ${round(value + more, 1000)}`, short);
        continue;
      }
      inside.style.cssText = `color:var(${name})`;
      if (at.color !== "rgb(1, 2, 3)") {
        const mark = markOf(colours++);
        known.push({ name: short, kind: "colour", value: hex(colour(at.color)!) });
        rules.push(`${name}:rgb(${mark.join(" ")})`);
        marks.set(mark.join(), short);
        continue;
      }
      inside.style.cssText = `box-shadow:var(${name})`;
      if (at.boxShadow !== "none") {
        const mark = markOf(colours++);
        known.push({ name: short, kind: "shadow", value: at.boxShadow });
        rules.push(`${name}:${at.boxShadow.replace(COLOURS, `rgb(${mark.join(" ")})`)}`);
        marks.set(mark.join(), short);
      }
    }
    probe.remove();
    swapped.replaceSync(`:root, [data-appearance], .bisel-theme { ${rules.map((each) => `${each} !important`).join(";")} }`);
  }
  /** The token a colour is, given what it was the second time. "accent / 12%" when only some of it is left. */
  function tokenOf(text: string | undefined): string | undefined {
    const found = text && colour(text);
    if (!found || !found[3]) return;
    const near = (value: number) => 40 + MARK * Math.round((value - 40) / MARK);
    const mark = [near(found[0]), near(found[1]), 201];
    if (Math.abs(found[0] - mark[0]) > 1.2 || Math.abs(found[1] - mark[1]) > 1.2 || Math.abs(found[2] - 201) > 1.6) return;
    const name = marks.get(mark.join());
    return name && (found[3] > 0.998 ? name : `${name} / ${round(found[3] * 100, 10)}%`);
  }
  const sizeToken = (kind: string, text: string) => marks.get(`${kind} ${round(number(text), 1000)}`) ?? (kind === "control" ? [0.001, -0.001].map((by) => marks.get(`${kind} ${round(number(text) + by, 1000)}`)).find(Boolean) : undefined);

  /** All that CSS says of a mask, in one line. */
  function maskOf(style: Style): string {
    const each = (text: string) => split(text);
    const [size, position, repeat, clip, origin, composite] = [each(style.maskSize), each(style.maskPosition), each(style.maskRepeat), each(style.maskClip), each(style.maskOrigin), each(style.maskComposite)];
    const at = (list: string[], index: number, usual: string) => { const found = list[index % list.length]; return found === usual ? "" : ` ${found}`; };
    return split(plain(style.maskImage)).map((image, index) => {
      const sized = at(size, index, "auto");
      const placed = at(position, index, "0% 0%");
      const [cut, from] = [at(clip, index, "border-box"), at(origin, index, "border-box")];
      return `${image}${sized || placed ? ` ${placed.trim() || "0 0"}${sized && ` /${sized}`}` : ""}${at(repeat, index, "repeat")}${cut || from ? `${from || " border-box"}${cut || " border-box"}` : ""}${at(composite, index, "add")}`;
    }).join(", ");
  }

  /* ---- What an element looks like, before it's put into words ---- */

  const LOOKED = ["color", "backgroundColor", "backgroundImage", "boxShadow", "borderTopColor", "borderRightColor", "borderBottomColor", "borderLeftColor", "outlineColor", "borderTopLeftRadius", "borderTopRightRadius", "borderBottomRightRadius", "borderBottomLeftRadius", "fontSize", "height", "fill", "stroke", "stopColor", "floodColor", "maskImage"] as const;
  type Look = Record<(typeof LOOKED)[number], string>;
  const look = (style: Style) => Object.fromEntries(LOOKED.map((each) => [each, style[each]])) as Look;
  /** Everything that's been looked at, to be looked at again, and what's to be written once it has. */
  const twice: { element: Element; pseudo?: string; first: Look; write: (first: Look, second: Look) => void }[] = [];
  const later = (element: Element, pseudo: string | undefined, style: Style, write: (first: Look, second: Look) => void) => void twice.push({ element, pseudo, first: look(style), write });

  const seen = (text: string) => { const found = colour(text); return Boolean(found && found[3] > 0.0005); };

  function shadows(node: Drawn, first: string, second: string) {
    const [now, then] = [split(first), split(second)];
    const found = now.flatMap((text, at) => {
      const own = COLOURS.exec(text)?.[0];
      COLOURS.lastIndex = 0;
      if (!own || !seen(own)) return [];
      const [x, y, blur, spread] = text.replace(own, "").match(/-?[\d.]+(?=px)/g)!.map((each) => round(Number(each)));
      const inset = text.includes("inset");
      if (!x && !y && !blur && !spread) return [];
      const other = then.length === now.length ? then[at].match(COLOURS)?.[0] : undefined;
      const token = tokenOf(other);
      return [{ ...(inset && { inset: true as const }), x, y, blur, spread, color: hex(colour(own)!), ...(token && { token }) }];
    });
    if (!found.length) return;
    const all = new Set(found.map(({ token }) => token));
    const [one] = all;
    if (all.size === 1 && one && /^(shadow|bevel-drop|grip-drop|metal-drop|cast|shed)/.test(one)) {
      node.shadowToken = one;
      for (const each of found) delete each.token;
    }
    node.shadows = found;
  }

  const SIDES: Record<string, number> = { "to top": 0, "to right": 90, "to bottom": 180, "to left": 270 };
  function stops(parts: string[], others: string[] | undefined): NonNullable<import("../lib/types.ts").Gradient["stops"]> {
    const read = parts.flatMap((part, at) => {
      const own = part.match(COLOURS)?.[0];
      if (!own) return [];
      const other = others?.length === parts.length ? others[at].match(COLOURS)?.[0] : undefined;
      const places = part.replace(own, "").trim().split(/\s+(?![^(]*\))/).filter(Boolean);
      const token = tokenOf(other);
      return (places.length ? places : [""]).map((place) => ({ at: place.endsWith("%") ? round(parseFloat(place)) : place, color: hex(colour(own)!), ...(token && { token }) }));
    });
    // The first is at the start, the last at the end, and those between that say nothing share what's left.
    if (read[0]?.at === "") read[0].at = 0;
    if (read.at(-1)?.at === "") read.at(-1)!.at = 100;
    for (let at = 1; at < read.length; at += 1) {
      if (read[at].at !== "") continue;
      const next = read.findIndex((each, index) => index > at && each.at !== "");
      const [from, to] = [read[at - 1].at, read[next].at];
      if (typeof from === "number" && typeof to === "number") for (let index = at; index < next; index += 1) read[index].at = round(from + ((to - from) * (index - at + 1)) / (next - at + 1));
      else at = next;
    }
    // CSS fades to clear without changing colour on the way. Elsewhere a clear black end is a grey middle, so clear is said in its neighbour's colour.
    read.forEach((each, at) => {
      if (!each.color.endsWith("00") || each.color.length < 9) return;
      const next = [read[at - 1], read[at + 1]].find((other) => other && !(other.color.length === 9 && other.color.endsWith("00")));
      if (next) each.color = `${next.color.slice(0, 7)}00`;
    });
    return read;
  }
  function gradients(node: Drawn, style: { size: string; position: string; repeat: string }, first: string, second: string) {
    if (first === "none") return;
    const [now, then] = [split(first), split(second)];
    const [sized, placed, again] = [split(style.size), split(style.position), split(style.repeat)];
    const found = now.flatMap((text, at): NonNullable<Drawn["gradients"]> => {
      const [, repeating, kind, inside] = /^(repeating-)?(linear|radial|conic)-gradient\((.*)\)$/s.exec(text) ?? [];
      const size = sized[at % sized.length];
      const position = placed[at % placed.length];
      const repeat = again[at % again.length];
      const more = { ...(repeating && { repeats: true as const }), ...(size !== "auto" && { size: plain(size) }), ...(position !== "0% 0%" && { position: plain(position) }), ...(repeat.startsWith("no-repeat") && size !== "auto" && { once: true as const }) };
      if (!kind) return text === "none" ? [] : [{ type: "image", shape: plain(text).slice(0, 200), ...more }];
      const parts = split(inside);
      const others = then.length === now.length ? split(/\((.*)\)$/s.exec(then[at])?.[1] ?? "") : undefined;
      // Nothing but clear: a light that a theme could turn on.
      if (!parts.some((part) => (part.match(COLOURS) ?? []).some(seen))) return [];
      const head = parts[0].match(COLOURS) ? "" : parts[0].replace(/\s*\bin [\w-]+( \w+ hue)?/, "").trim();
      const said = stops(parts, others);
      if (kind === "linear") return [{ type: "linear", angle: head in SIDES ? SIDES[head] : head ? round(parseFloat(head)) : 180, ...more, stops: said }];
      return [{ type: kind as "radial" | "conic", ...(head && { shape: head }), ...more, stops: said }];
    });
    if (found.length) node.gradients = found;
  }

  const corner = (text: string) => { const parts = text.split(" "); return text.includes("%") || (parts[1] && parts[1] !== parts[0]) ? text : Math.min(999, round(number(text))); };
  /** Everything that's painted on a box, now and once the tokens have been told apart. */
  function paint(node: Drawn, element: Element, pseudo: string | undefined, style: Style) {
    const line = (side: "Top" | "Right" | "Bottom" | "Left", first: Look, second: Look) => {
      const width = number(style[`border${side}Width`]);
      const kind = style[`border${side}Style`];
      const own = first[`border${side}Color`];
      if (!width || kind === "none" || kind === "hidden" || !seen(own)) return;
      const token = tokenOf(second[`border${side}Color`]);
      return { width: round(width), ...(kind !== "solid" && { style: kind }), color: hex(colour(own)!), ...(token && { token }) };
    };
    const extra = { size: style.backgroundSize, position: style.backgroundPosition, repeat: style.backgroundRepeat };
    const outline = { width: number(style.outlineWidth), kind: style.outlineStyle, offset: number(style.outlineOffset) };
    later(element, pseudo, style, (first, second) => {
      if (seen(first.backgroundColor)) {
        node.fill = hex(colour(first.backgroundColor)!);
        const token = tokenOf(second.backgroundColor);
        if (token) node.fillToken = token;
      }
      gradients(node, extra, first.backgroundImage, second.backgroundImage);
      const [top, right, bottom, left] = (["Top", "Right", "Bottom", "Left"] as const).map((side) => line(side, first, second));
      const same = [right, bottom, left].every((each) => JSON.stringify(each) === JSON.stringify(top));
      if (same && top) node.border = top;
      else if (top || right || bottom || left) node.border = { ...(top && { top }), ...(right && { right }), ...(bottom && { bottom }), ...(left && { left }) };
      if (outline.width && outline.kind !== "none" && seen(first.outlineColor)) {
        const token = tokenOf(second.outlineColor);
        node.outline = { width: round(outline.width), offset: round(outline.offset), color: hex(colour(first.outlineColor)!), ...(token && { token }) };
      }
      const corners = [first.borderTopLeftRadius, first.borderTopRightRadius, first.borderBottomRightRadius, first.borderBottomLeftRadius].map(corner);
      if (corners.some(Boolean)) {
        node.radius = corners.every((each) => each === corners[0]) ? corners[0] : corners;
        const token = [second.borderTopLeftRadius, second.borderTopRightRadius, second.borderBottomRightRadius, second.borderBottomLeftRadius].map((each) => sizeToken("radius", each)).find(Boolean);
        if (token) node.radiusToken = token;
      }
      if (first.boxShadow !== "none") shadows(node, first.boxShadow, second.boxShadow);
      const tall = sizeToken("control", second.height);
      if (tall) node.heightToken = tall;
      if (style.maskImage !== "none") node.mask = maskOf(style).slice(0, 2000);
    });
    if (style.backgroundClip.includes("text")) node.fillsText = true;
    soften(node, style);
    const behind = style.backdropFilter;
    if (behind && behind !== "none") node.backdrop = plain(behind);
  }
  function soften(node: Drawn, style: Style) {
    if (style.opacity !== "1") node.opacity = round(number(style.opacity), 1000);
    if (style.filter !== "none") node.filter = plain(style.filter);
    if (style.mixBlendMode !== "normal") node.blend = style.mixBlendMode;
    if (style.clipPath !== "none") node.clipPath = plain(style.clipPath).slice(0, 4000);
  }
  const casts = (text: string) => text !== "none" && split(text).some((each) => seen(each.match(COLOURS)?.[0] ?? "") && /[1-9]/.test(each.replace(COLOURS, "")));
  const shades = (text: string) => text !== "none" && split(text).some((each) => each.startsWith("url") || (each.match(COLOURS) ?? []).some(seen));
  const paints = (style: Style) => seen(style.backgroundColor) || shades(style.backgroundImage) || casts(style.boxShadow) || (["Top", "Right", "Bottom", "Left"] as const).some((side) => number(style[`border${side}Width`]) && seen(style[`border${side}Color`])) || (number(style.outlineWidth) > 0 && style.outlineStyle !== "none") || (style.backdropFilter && style.backdropFilter !== "none");

  const sides = (style: Style, what: "padding" | "margin"): import("../lib/types.ts").Sides | undefined => {
    const [top, right, bottom, left] = (["Top", "Right", "Bottom", "Left"] as const).map((side) => round(number(style[`${what}${side}`])));
    if (!top && !right && !bottom && !left) return;
    if (top === bottom && left === right) return top === left ? top : [top, left];
    return [top, right, bottom, left];
  };

  const side = (text: string) => text.replace(/^(safe |unsafe )?(flex|flow)-/, "");
  /** How a box lays out what's in it, and how it sits in what holds it. */
  function arrange(node: Drawn, style: Style) {
    const display = style.display.replace("inline-", "");
    if (display === "flex") {
      node.layout = style.flexDirection.startsWith("column") ? "column" : "row";
      if (style.flexDirection.endsWith("reverse")) node.reverse = true;
      if (style.flexWrap !== "nowrap") node.wrap = true;
    } else if (display === "grid") {
      node.layout = "grid";
      const columns = style.gridTemplateColumns.replace(/\[[^\]]*\]/g, "").replace(/\d+\.\d+(?=px)/g, (each) => String(round(Number(each)))).trim();
      if (columns !== "none" && columns.includes(" ")) node.columns = columns.length > 160 ? `${columns.split(/\s+/).length} columns` : columns;
    } else if (display.startsWith("table") && display !== "table-cell") node.layout = "table";
    if (display === "flex" || display === "grid") {
      const [rows, columns] = [round(number(style.rowGap)), round(number(style.columnGap))];
      if (rows || columns) node.gap = rows === columns ? rows : node.layout === "grid" || node.wrap ? [rows, columns] : node.layout === "column" ? rows : columns;
      if (!/^(normal|stretch)$/.test(style.alignItems)) node.align = side(style.alignItems);
      if (style.justifyContent !== "normal") node.justify = side(style.justifyContent);
      if (display === "grid" && !/^(normal|stretch|legacy)$/.test(style.justifyItems)) node.justify = style.justifyItems;
    }
    const pad = sides(style, "padding");
    if (pad !== undefined) node.pad = pad;
    const margin = sides(style, "margin");
    if (margin !== undefined && style.position !== "fixed") node.margin = margin;
    if (number(style.flexGrow)) node.grow = number(style.flexGrow);
    if (!/^(auto|normal)$/.test(style.alignSelf)) node.self = side(style.alignSelf);
    if (style.position === "absolute" || style.position === "fixed") node.absolute = true;
    if (style.zIndex !== "auto" && style.zIndex !== "0") node.z = Number(style.zIndex);
    const limit = (what: "min" | "max") => {
      const [width, height] = [style[`${what}Width`], style[`${what}Height`]].map((each) => (/^[\d.]+px$/.test(each) && number(each) ? round(number(each)) : undefined));
      if (width || height) node[what] = { ...(width && { width }), ...(height && { height }) };
    };
    limit("min");
    limit("max");
    const [across, down] = [style.overflowX !== "visible", style.overflowY !== "visible"];
    if (across || down) node.clips = across && down ? true : across ? "x" : "y";
  }

  /* ---- Words ---- */

  const family = (style: Style) => split(style.fontFamily)[0].replace(/^"|"$/g, "");
  function letters(node: Drawn, element: Element, pseudo: string | undefined, style: Style) {
    node.font = family(style);
    node.size = round(number(style.fontSize));
    node.weight = number(style.fontWeight);
    const line = number(style.lineHeight);
    if (line) node.line = round(line);
    const spacing = number(style.letterSpacing);
    if (spacing) node.spacing = round(spacing, 1000);
    if (!/^(start|left|-webkit-auto)$/.test(style.textAlign)) node.textAlign = style.textAlign;
    if (style.fontVariantNumeric !== "normal") node.figures = style.fontVariantNumeric;
    if (style.textDecorationLine !== "none") node.decoration = plain(`${style.textDecorationLine} ${style.textDecorationStyle === "solid" ? "" : `${style.textDecorationStyle} `}${style.textDecorationColor} ${style.textDecorationThickness} offset ${style.textUnderlineOffset}`);
    const [edge, ink] = [number(style.webkitTextStrokeWidth), style.webkitTextStrokeColor];
    if (edge && seen(ink)) node.stroke = { width: round(edge), color: hex(colour(ink)!), ...(style.paintOrder.startsWith("stroke") && { under: true as const }) };
    if (style.textShadow !== "none") {
      const found = split(style.textShadow).flatMap((each) => {
        const own = each.match(COLOURS)?.[0];
        if (!own || !seen(own)) return [];
        const [x, y, blur] = each.replace(own, "").match(/-?[\d.]+(?=px)/g)!.map((one) => round(Number(one)));
        return [{ x, y, blur, spread: 0, color: hex(colour(own)!) }];
      });
      if (found.length) node.textShadows = found;
    }
    later(element, pseudo, style, (first, second) => {
      node.color = hex(colour(first.color)!);
      const token = tokenOf(second.color);
      if (token) node.colorToken = token;
      const size = sizeToken("text", second.fontSize);
      if (size) node.sizeToken = size;
    });
  }
  const said = (text: string, style: Style) => {
    const shown = /pre|break-spaces/.test(style.whiteSpaceCollapse || style.whiteSpace) ? text.trim() : text.replace(/\s+/g, " ").trim();
    return style.textTransform === "uppercase" ? shown.toUpperCase() : style.textTransform === "capitalize" ? shown.replace(/(?<!\p{L})\p{L}/gu, (each) => each.toUpperCase()) : shown;
  };

  /** A piece of text, and the lines the browser broke it into. */
  function words(text: Text, style: Style, clip: Rect): Drawn | null {
    const range = document.createRange();
    // Not the spaces at its ends: they're there, but whoever puts it down needs where the letters are.
    range.setStart(text, text.data.search(/\S/));
    range.setEnd(text, text.data.trimEnd().length);
    const rects = [...range.getClientRects()].filter((each) => each.width > 0);
    const area = union(rects);
    // Clear, but the colour of what's behind it is only seen through its letters.
    const through = (from: Element | null): boolean => Boolean(from) && (getComputedStyle(from!).backgroundClip.includes("text") || (getComputedStyle(from!).display.startsWith("inline") && through(from!.parentElement)));
    if (!area || !overlaps(area, clip) || (!seen(style.color) && !number(style.webkitTextStrokeWidth) && !through(text.parentElement))) return null;
    // As tall as its lines are, and not as its letters: that's what a text is in a drawing program.
    const line = number(style.lineHeight);
    const spare = line ? (line - Math.min(...rects.map((each) => each.bottom - each.top))) / 2 : 0;
    const block = text.parentElement!.closest("p, div, h1, h2, h3, h4, span, li, td, th, button");
    const capital = block && !text.previousSibling && getComputedStyle(block, "::first-letter").textTransform === "uppercase";
    const node: Drawn = { tag: "text", text: said(text.data, style).replace(/^./u, (each) => (capital ? each.toUpperCase() : each)), box: place({ ...area, top: area.top - spare, bottom: area.bottom + spare }) };
    if (new Set(rects.map((each) => Math.round(each.top))).size > 1) {
      const lines: string[] = [];
      let [last, line] = [-Infinity, ""];
      for (let at = 0; at < text.length; at += 1) {
        range.setStart(text, at);
        range.setEnd(text, at + 1);
        const rect = range.getClientRects()[0];
        if (rect && rect.width && rect.top > last + rect.height / 2) {
          if (line.trim()) lines.push(said(line, style));
          [last, line] = [rect.top, ""];
        }
        line += text.data[at];
      }
      node.lines = [...lines, said(line, style)].filter(Boolean);
    }
    const parent = text.parentElement!;
    if (/ellipsis/.test(style.textOverflow) && parent.scrollWidth > parent.clientWidth + 1) node.cut = true;
    letters(node, parent, undefined, style);
    return node;
  }

  /* ---- Where things are ---- */

  let origin = { x: 0, y: 0 };
  const place = ({ left, top, right, bottom }: Rect): Box => [round(left - origin.x), round(top - origin.y), round(right - left), round(bottom - top)];
  const union = (rects: Rect[]): Rect | null => (rects.length ? { left: Math.min(...rects.map((each) => each.left)), top: Math.min(...rects.map((each) => each.top)), right: Math.max(...rects.map((each) => each.right)), bottom: Math.max(...rects.map((each) => each.bottom)) } : null);
  const overlaps = (one: Rect, other: Rect) => one.right > other.left && one.left < other.right && one.bottom > other.top && one.top < other.bottom;
  const within = (one: Rect, other: Rect): Rect => ({ left: Math.max(one.left, other.left), top: Math.max(one.top, other.top), right: Math.min(one.right, other.right), bottom: Math.min(one.bottom, other.bottom) });
  const EVERYWHERE: Rect = { left: -1e6, top: -1e6, right: 1e6, bottom: 1e6 };

  /** What an element's own transform does, told as a turn and a size where it's only those. */
  type Turn = { rotate: number; skew: number; scale: [number, number]; flat: boolean; text: string };
  function turn(style: Style): Turn | null {
    if (style.transform === "none" && style.rotate === "none" && style.scale === "none") return null;
    const matrix = new DOMMatrix(style.transform === "none" ? undefined : style.transform);
    const [across, down = across] = style.scale === "none" ? [1] : style.scale.split(" ").map(Number);
    const own = style.rotate === "none" ? 0 : /^-?[\d.]+deg$/.test(style.rotate) ? parseFloat(style.rotate) : NaN;
    if (!matrix.is2D || Number.isNaN(own)) return { rotate: 0, skew: 0, scale: [1, 1], flat: false, text: [style.transform !== "none" && style.transform, style.rotate !== "none" && `rotate: ${style.rotate}`].filter(Boolean).join("; ") };
    const angle = Math.atan2(matrix.b, matrix.a);
    const [wide, tall] = [Math.hypot(matrix.a, matrix.b), (matrix.a * matrix.d - matrix.b * matrix.c) / (Math.hypot(matrix.a, matrix.b) || 1)];
    const skew = (Math.atan2(matrix.a * matrix.c + matrix.b * matrix.d, matrix.a * matrix.d - matrix.b * matrix.c) * 180) / Math.PI;
    return { rotate: round(own + (angle * 180) / Math.PI), skew: round(skew), scale: [round(across * wide, 1000), round(down * tall, 1000)], flat: true, text: "" };
  }

  /* ---- Who drew it ---- */

  type Whole = Fibre & { child: Whole | null; sibling: Whole | null };
  type Made = { name: string; props: Record<string, unknown> };
  let makers = new Map<unknown, Made[]>();
  /** Goes through what React has on the page now. From an element upwards it may be what there was before the last change. */
  function meet() {
    makers = new Map();
    const names = (window as unknown as { bench?: { names: Map<unknown, string> } }).bench?.names;
    const place = document.getElementById("root") as unknown as Record<string, { stateNode: { current: Whole } }> | null;
    const key = place && Object.keys(place).find((each) => each.startsWith("__reactContainer$"));
    if (!names || !key) return;
    const walk = (from: Whole | null, over: Made[]) => {
      for (let fibre = from; fibre; fibre = fibre.sibling) {
        const name = names.get(fibre.elementType) ?? names.get(fibre.type);
        const all = name ? [...over, { name, props: fibre.memoizedProps ?? {} }] : over;
        if (fibre.stateNode instanceof Element) {
          if (all.length) makers.set(fibre.stateNode, all);
          walk(fibre.child, []);
        } else walk(fibre.child, all);
      }
    };
    walk(place[key].stateNode.current.child, []);
  }
  /** The components of Bisel whose outermost part this is, the outer one first. */
  function madeOf(element: Element): Pick<Drawn, "is" | "props"> {
    const found = makers.get(element) ?? [];
    if (!found.length) return {};
    const props = Object.fromEntries(Object.entries(Object.assign({}, ...found.map(({ props }) => props)) as Record<string, unknown>).filter(([name, value]) => !/^(className|children|id|key|style|data-.*|href)$/.test(name) && (typeof value === "boolean" || typeof value === "number" || (typeof value === "string" && value.length <= 80)))) as Record<string, string>;
    return { is: found.length === 1 ? found[0].name : found.map(({ name }) => name), ...(Object.keys(props).length && { props }) };
  }

  const ROLES: Record<string, string> = { a: "link", button: "button", textarea: "textbox", select: "combobox", img: "img", dialog: "dialog", nav: "navigation", ul: "list", ol: "list", li: "listitem", table: "table", tr: "row", td: "cell", th: "columnheader", h1: "heading", h2: "heading", h3: "heading", h4: "heading", progress: "progressbar", meter: "meter", summary: "button", details: "group", fieldset: "group", form: "form", header: "banner", footer: "contentinfo", aside: "complementary", section: "region", article: "article", hr: "separator" };
  const TYPES: Record<string, string> = { checkbox: "checkbox", radio: "radio", range: "slider", search: "searchbox", button: "button", submit: "button", number: "spinbutton" };
  const roleOf = (element: Element) => element.getAttribute("role") ?? (element instanceof HTMLInputElement ? (TYPES[element.type] ?? "textbox") : ROLES[element.localName]);
  const PRESSED = /^(button|link|checkbox|radio|switch|slider|tab|menuitem.*|option|textbox|searchbox|combobox|spinbutton)$/;
  function called(element: Element, role: string | undefined): string | undefined {
    const by = element.getAttribute("aria-labelledby")?.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
    const name = element.getAttribute("aria-label") || by || (element as HTMLInputElement).labels?.[0]?.textContent || element.getAttribute("alt") || (role && PRESSED.test(role) ? (element as HTMLElement).innerText : "") || "";
    return name.replace(/\s+/g, " ").trim().slice(0, 80) || undefined;
  }
  function stateOf(element: Element): string[] {
    const found: string[] = [];
    for (const each of ["checked", "pressed", "expanded", "selected", "current", "disabled", "invalid", "busy", "readonly", "required"]) {
      const value = element.getAttribute(`aria-${each}`);
      if (value && value !== "false") found.push(value === "true" ? each : `${each}: ${value}`);
      else if (value === "false" && /checked|pressed|expanded|selected/.test(each)) found.push(`not ${each}`);
    }
    const input = element as HTMLInputElement;
    if (/^(checkbox|radio)$/.test(input.type ?? "")) found.push(input.indeterminate ? "mixed" : input.checked ? "checked" : "not checked");
    if (element.matches(":disabled") && !found.includes("disabled")) found.push("disabled");
    if (document.activeElement === element) found.push("focused");
    return [...new Set(found)];
  }
  const DEPTHS = ["raised-fill", "raised", "lifted", "well", "floating-surface", "field-control", "frosted"];
  const depthOf = (element: Element) => DEPTHS.find((each) => element.classList.contains(`b:${each}`) || element.classList.contains(each));

  /* ---- Drawings ---- */

  const SHAPES = new Set(["path", "circle", "ellipse", "rect", "line", "polyline", "polygon", "text", "tspan", "use", "image"]);
  const KEPT = new Set(["g", "defs", "lineargradient", "radialgradient", "stop", "clippath", "mask", "pattern", "filter", "symbol", "textpath", "marker", "svg", ...SHAPES]);
  const PLAIN: Record<string, string> = { fill: "#000000", "fill-opacity": "1", "fill-rule": "nonzero", stroke: "none", "stroke-width": "1", "stroke-opacity": "1", "stroke-linecap": "butt", "stroke-linejoin": "miter", "stroke-dasharray": "none", "stroke-dashoffset": "0" };
  const SAID: Record<string, string[]> = { path: ["d"], circle: ["cx", "cy", "r"], ellipse: ["cx", "cy", "rx", "ry"], rect: ["x", "y", "width", "height", "rx", "ry"], line: ["x1", "y1", "x2", "y2"], polyline: ["points"], polygon: ["points"], text: ["x", "y", "dx", "dy"], tspan: ["x", "y", "dx", "dy"], use: ["x", "y", "width", "height"], image: ["x", "y", "width", "height", "preserveAspectRatio"], lineargradient: ["id", "x1", "y1", "x2", "y2", "gradientUnits", "gradientTransform", "spreadMethod"], radialgradient: ["id", "cx", "cy", "r", "fx", "fy", "gradientUnits", "gradientTransform", "spreadMethod"], clippath: ["id", "clipPathUnits"], mask: ["id", "x", "y", "width", "height", "maskUnits", "maskContentUnits"], pattern: ["id", "x", "y", "width", "height", "patternUnits", "patternContentUnits", "patternTransform", "viewBox"], filter: ["id", "x", "y", "width", "height", "filterUnits", "color-interpolation-filters"], symbol: ["id", "viewBox"], stop: ["offset"], g: [], defs: [], marker: ["id", "viewBox", "refX", "refY", "markerWidth", "markerHeight", "orient"], svg: ["x", "y", "width", "height", "viewBox", "preserveAspectRatio"], textpath: ["startOffset"] };
  const figures = (text: string) => text.replace(/-?\d*\.\d{3,}(?:e-?\d+)?/g, (each) => String(round(Number(each)))).replace(/\s+/g, " ").trim();
  const safe = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

  /** A path pulled wider or taller. Null when it has an arc in it: that would need to be another kind of curve. */
  function pulled(path: string, across: number, down: number): string | null {
    if (/a/i.test(path)) return null;
    return path.replace(/([a-z])([^a-z]*)/gi, (_, letter: string, rest: string) => {
      const given = rest.match(/-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) ?? [];
      return letter + given.map((each, at) => round(Number(each) * (/h/i.test(letter) ? across : /v/i.test(letter) ? down : at % 2 ? down : across))).join(" ");
    });
  }

  /** A drawing that stands on its own: no classes, no variables, and every colour as it's seen. The colours are filled in once their tokens are known. */
  function drawing(root: SVGSVGElement, box: Rect): { write: () => string; colours: Record<string, string> } {
    const colours: Record<string, string> = {};
    type Piece = string | (() => string);
    const pieces: Piece[] = [];
    // Pulled to fit its box, its lines are still as thick as they were. Only a browser does that, so the points are put where they're seen and nothing is pulled.
    const view = root.viewBox.baseVal;
    const pull = root.getAttribute("preserveAspectRatio") === "none" && view?.width && !view.x && !view.y ? ([(box.right - box.left) / view.width, (box.bottom - box.top) / view.height] as const) : null;
    const pulls = pull && Math.abs(pull[0] / pull[1] - 1) > 0.001 && [...root.querySelectorAll("*")].every((each) => /^(defs|g|title|linearGradient|stop|path|line|rect)$/.test(each.localName) && !/a/i.test(each.getAttribute("d") ?? "") && !each.hasAttribute("transform") && getComputedStyle(each).transform === "none" && each.getAttribute("gradientUnits") !== "userSpaceOnUse" && (getComputedStyle(each).stroke === "none" || getComputedStyle(each).vectorEffect === "non-scaling-stroke" || !/^(path|line|rect)$/.test(each.localName))) ? pull : null;
    const inked = (element: Element, style: Style, what: "fill" | "stroke", from: Record<string, string>, own: Record<string, string>) => {
      let mine = "";
      pieces.push(() => mine);
      const [clear, before, beforeClear] = [number(style[`${what}Opacity`]), from[what], from[`${what}-opacity`]];
      later(element, undefined, style, (first, second) => {
        const text = first[what];
        const found = text.startsWith("url") || text === "none" ? null : colour(text);
        const [shown, opacity] = found ? [hex([found[0], found[1], found[2], 1]), String(round(found[3] * clear, 1000))] : [text.replace(/url\("([^"]+)"\)( none)?/, "url($1)"), "1"];
        own[what] = shown;
        own[`${what}-opacity`] = opacity;
        // What it hangs from has been written by now, so it's known what needn't be said again.
        const [was, wasClear] = [before ?? from[what], beforeClear ?? from[`${what}-opacity`]];
        mine = `${shown !== was ? ` ${what}="${shown}"` : ""}${shown !== "none" && opacity !== wasClear ? ` ${what}-opacity="${opacity}"` : ""}`;
        const token = found && found[3] && tokenOf(second[what]);
        if (token) colours[shown] = token;
      });
    };
    function visit(element: Element, from: Record<string, string>, parent: Element | null, defined: boolean) {
      const tag = element.localName;
      if (!KEPT.has(tag.toLowerCase()) && !tag.startsWith("fe")) return;
      const style = getComputedStyle(element);
      if (!defined && (style.display === "none" || style.visibility === "hidden" || (style.opacity === "0" && tag !== "svg"))) return;
      const own: Record<string, string> = { ...from };
      delete own.fill;
      delete own.stroke;
      const top = element === root;
      const attributes: string[] = [];
      const say = (name: string, value: string | null | undefined) => { if (value !== null && value !== undefined && value !== "") attributes.push(` ${name}="${safe(figures(value))}"`); };
      const lower = tag.toLowerCase();
      if (top) {
        const [wide, tall] = [box.right - box.left, box.bottom - box.top].map((each) => round(each));
        attributes.push(` xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${tall}" viewBox="${pulls ? `0 0 ${wide} ${tall}` : (root.getAttribute("viewBox") ?? `0 0 ${round(root.clientWidth || wide)} ${round(root.clientHeight || tall)}`)}"`);
        if (!pulls) say("preserveAspectRatio", root.getAttribute("preserveAspectRatio"));
      } else if (tag.startsWith("fe")) for (const { name, value } of element.attributes) say(name, value);
      else {
        for (const name of SAID[lower] ?? []) {
          let value = element.getAttribute(name);
          // Said by a stylesheet, or by a style of its own.
          if (/^(cx|cy|r|rx|ry|x|y|width|height)$/.test(name) && SHAPES.has(lower) && lower !== "text" && lower !== "tspan" && lower !== "use") {
            const computed = style.getPropertyValue(name);
            if (/^-?[\d.]+px$/.test(computed)) value = String(number(computed));
            if (value === "0" && !/^(width|height)$/.test(name)) value = null;
          }
          if (name === "d") {
            const path = /^path\("([^]*)"\)$/.exec(style.getPropertyValue("d"))?.[1];
            value = element.hasAttribute("d") && !(element as SVGElement).style.getPropertyValue("d") ? element.getAttribute("d") : (path ?? value);
          }
          if (pulls && value) value = name === "d" ? pulled(value, ...pulls) : /^(x|x1|x2|width|rx)$/.test(name) && /^(line|rect)$/.test(lower) ? String(number(value) * pulls[0]) : /^(y|y1|y2|height|ry)$/.test(name) && /^(line|rect)$/.test(lower) ? String(number(value) * pulls[1]) : value;
          say(name, value);
        }
        const link = element.getAttribute("href") ?? element.getAttribute("xlink:href");
        if (link) attributes.push(` href="${safe(link.length > 200 ? `${link.slice(0, 40)}…` : link)}"`);
      }
      if (element.id && !(SAID[lower] ?? []).includes("id") && !top) say("id", element.id);
      if (!top && !/gradient|stop|clippath|pattern|^fe|filter/.test(lower)) {
        if (style.transform !== "none" || style.rotate !== "none" || style.scale !== "none" || style.translate !== "none" || element.hasAttribute("transform")) {
          // What it comes to, whoever said it and round whichever point.
          const [mine, theirs] = [(element as SVGGraphicsElement).getScreenCTM?.(), (parent as SVGGraphicsElement | null)?.getScreenCTM?.()];
          if (mine && theirs && !defined) {
            const { a, b, c, d, e, f } = theirs.inverse().multiply(mine);
            if (Math.abs(a - 1) + Math.abs(b) + Math.abs(c) + Math.abs(d - 1) + Math.abs(e) + Math.abs(f) > 0.001) attributes.push(` transform="${Math.abs(a - 1) + Math.abs(b) + Math.abs(c) + Math.abs(d - 1) < 0.0001 ? `translate(${round(e, 1000)} ${round(f, 1000)})` : `matrix(${[a, b, c, d].map((each) => round(each, 1e5)).join(" ")} ${round(e, 1000)} ${round(f, 1000)})`}"`);
          } else say("transform", element.getAttribute("transform"));
        }
        if (style.opacity !== "1" && !top) attributes.push(` opacity="${round(number(style.opacity), 1000)}"`);
        if (style.clipPath !== "none") attributes.push(` clip-path="${safe(style.clipPath.replace(/url\("([^"]+)"\)/, "url($1)"))}"`);
        if (style.maskImage?.startsWith("url")) attributes.push(` mask="${safe(style.maskImage.replace(/url\("([^"]+)"\).*/, "url($1)"))}"`);
        if (style.filter !== "none") attributes.push(` filter="${safe(plain(style.filter).replace(/url\("([^"]+)"\)/, "url($1)"))}"`);
        // What only a stylesheet can say is said in one, so it isn't lost. A drawing program goes past it.
        const more = [style.mixBlendMode !== "normal" && `mix-blend-mode:${style.mixBlendMode}`, style.maskImage !== "none" && !style.maskImage.startsWith("url") && `mask:${maskOf(style)}`].filter(Boolean);
        if (more.length) attributes.push(` style="${safe(more.join(";"))}"`);
      }
      pieces.push(`<${tag}`);
      const shape = SHAPES.has(lower) || lower === "g" || top;
      if (shape) {
        inked(element, style, "fill", from, own);
        inked(element, style, "stroke", from, own);
        const long = (element as SVGGeometryElement).getTotalLength;
        const length = number(element.getAttribute("pathLength") ?? "");
        const unit = length && long ? long.call(element) / length : 1;
        for (const name of ["fill-rule", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "stroke-dashoffset"]) {
          let value = style.getPropertyValue(name).replace(/(\d)px/g, "$1");
          if (name.includes("dash") && value !== "none") value = value.split(/[\s,]+/).map((each) => round(number(each) * unit)).join(" ");
          own[name] = value;
          if (value !== from[name]) attributes.push(` ${name}="${value}"`);
        }
        if (style.vectorEffect === "non-scaling-stroke" && !pulls) attributes.push(' vector-effect="non-scaling-stroke"');
      }
      if (lower === "stop") {
        let mine = "";
        pieces.push(() => mine);
        const clear = number(style.stopOpacity);
        later(element, undefined, style, (first, second) => {
          const found = colour(first.stopColor)!;
          const shown = hex([found[0], found[1], found[2], 1]);
          const token = tokenOf(second.stopColor);
          if (token) colours[shown] = token;
          mine = ` stop-color="${shown}"${found[3] * clear < 0.999 ? ` stop-opacity="${round(found[3] * clear, 1000)}"` : ""}`;
        });
      }
      if (lower === "text" || lower === "tspan") {
        const told = { "font-family": family(style), "font-size": String(round(number(style.fontSize))), "font-weight": style.fontWeight, "text-anchor": style.textAnchor, "dominant-baseline": style.dominantBaseline, "letter-spacing": style.letterSpacing === "normal" ? "0" : String(round(number(style.letterSpacing), 1000)) };
        const usual: Record<string, string> = { "text-anchor": "start", "dominant-baseline": "auto", "letter-spacing": "0" };
        for (const [name, value] of Object.entries(told)) {
          own[name] = value;
          if (value !== (from[name] ?? usual[name])) attributes.push(` ${name}="${safe(value)}"`);
        }
      }
      pieces.push(attributes.join(""));
      const inner = [...element.childNodes].filter((each) => each instanceof Element || (/^(text|tspan|textpath)$/.test(lower) && each.nodeType === Node.TEXT_NODE));
      if (!inner.length) return void pieces.push("/>");
      pieces.push(">");
      const at = pieces.length;
      const inside = defined || /^(defs|clippath|mask|pattern|symbol|marker|filter)$/.test(lower) || lower.endsWith("gradient");
      for (const each of inner) if (each instanceof Element) visit(each, shape ? own : from, element, inside); else pieces.push(safe(each.textContent ?? ""));
      // A group with nothing left in it isn't worth saying.
      if (pieces.length === at && lower === "g") pieces.push("");
      pieces.push(`</${tag}>`);
    }
    visit(root, PLAIN, null, false);
    return { write: () => pieces.map((each) => (typeof each === "string" ? each : each())).join("").replace(/<(g|defs)[^>]*><\/\1>/g, ""), colours };
  }

  /* ---- The tree ---- */

  /** Tokens that are there for one purpose, and have the value of another that anyone would name first. */
  const BYWAY = /^(edge|cast|bevel|horizon|grip|metal|pane|hollow|card$|control|tag|inverse|on-|well-edge|scrim|focus|chart)/;
  type Pseudo = Record<string, { box: [number, number, number, number] | null }>;
  let measured: Pseudo = {};
  let above: { element: Element; node: Drawn }[] = [];
  let limit = 24_000;
  const blend = (style: Style) => style.filter !== "none" || style.opacity !== "1" || style.mixBlendMode !== "normal" || style.maskImage !== "none" || style.clipPath !== "none";

  function pseudo(element: Element, which: "::before" | "::after", clip: Rect, before: Pose): Drawn | null {
    const style = getComputedStyle(element, which);
    if (style.content === "none" || style.content === "normal" || style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return null;
    const text = (/^"((?:[^"\\]|\\.)*)"/.exec(style.content)?.[1] ?? "").replace(/\\(.)/g, "$1");
    if (!text && !paints(style)) return null;
    const given = measured[`${element.getAttribute("data-measure")}${which}`]?.box;
    if (!given) return null;
    const rect = { left: given[0] - scrollX, top: given[1] - scrollY, right: given[0] + given[2] - scrollX, bottom: given[1] + given[3] - scrollY };
    if (rect.right <= rect.left || rect.bottom <= rect.top || !overlaps(rect, clip)) return null;
    const node: Drawn = { tag: which, box: place(rect) };
    const pose = spin(node, turn(style), before);
    if (leans(pose)) {
      const more = (one: "Left" | "Top", other: "Right" | "Bottom") => (style.boxSizing === "border-box" ? 0 : number(style[`padding${one}`]) + number(style[`padding${other}`]) + number(style[`border${one}Width`]) + number(style[`border${other}Width`]));
      node.box = place(upright(rect, number(style.width) + more("Left", "Right"), number(style.height) + more("Top", "Bottom"), pose));
    }
    if (style.position !== "static" || blend(style) || style.transform !== "none" || style.translate !== "none") over.add(node);
    if (style.position === "absolute" || style.position === "fixed") node.absolute = true;
    if (style.zIndex !== "auto" && style.zIndex !== "0") node.z = Number(style.zIndex);
    paint(node, element, which, style);
    if (text) {
      node.text = text;
      letters(node, element, which, style);
    }
    return node;
  }
  /** How something stands once all that turns what it's in has: how far round, how slanted, and how big. */
  type Pose = { angle: number; skew: number; across: number; down: number };
  const UPRIGHT: Pose = { angle: 0, skew: 0, across: 1, down: 1 };
  const leans = ({ angle, skew }: Pose) => angle % 360 !== 0 || skew !== 0;
  function spin(node: Drawn, moved: Turn | null, before: Pose): Pose {
    const pose = moved ? { angle: round(before.angle + moved.rotate), skew: round(before.skew + moved.skew), across: before.across * moved.scale[0], down: before.down * moved.scale[1] } : before;
    if (moved && !moved.flat) node.transform = plain(moved.text);
    if (pose.angle % 360) node.rotate = pose.angle;
    if (pose.skew) node.skew = pose.skew;
    const [across, down] = moved?.scale ?? [1, 1];
    if (across !== 1 || down !== 1) node.scale = across === down ? across : [across, down];
    return pose;
  }
  /** The box itself, where the browser only says how much room it takes up turned. */
  const upright = (rect: Rect, wide: number, tall: number, { across, down }: Pose): Rect => {
    const [x, y] = [(rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2];
    const [half, high] = [(wide * Math.abs(across)) / 2, (tall * Math.abs(down)) / 2];
    return { left: x - half, top: y - high, right: x + half, bottom: y + high };
  };

  /** What's drawn by an element and all it holds. More than one when it's only there to hold them. */
  function visit(element: Element, clip: Rect, pose: Pose, held = false, top = false): Drawn[] {
    const style = getComputedStyle(element);
    if (style.display === "none" || /^(script|style|template|noscript|option|datalist)$/.test(element.localName)) return [];
    const floats = !top && (element.matches(":popover-open") || (element as HTMLDialogElement).matches?.(":modal"));
    if (floats) {
      const [node] = visit(element, EVERYWHERE, UPRIGHT, false, true);
      if (node) above.push({ element, node });
      return [];
    }
    if (style.display === "contents") return inside(element, clip, pose, held);
    const rect = element.getBoundingClientRect();
    const lifted = style.position !== "static" || blend(style) || style.transform !== "none";
    const role = roleOf(element);
    const hidden = style.visibility === "hidden" || style.opacity === "0";
    if (hidden) {
      // Hidden by visibility, what it holds may still be seen.
      if (style.opacity !== "0") return inside(element, clip, pose);
      if (!/^(input|select|button|textarea)$/.test(element.localName) || !overlaps(rect, clip)) return [];
      const state = stateOf(element);
      const name = called(element, role);
      return [{ ...madeOf(element), tag: element.localName, ...(role && { role }), ...(name && { name }), ...(state.length && { state }), box: place(rect), unseen: true }];
    }
    const small = rect.width <= 1 && rect.height <= 1 && /hidden|clip/.test(style.overflow);
    if (small || style.clipPath === "inset(50%)") return [];
    const node: Drawn = { ...madeOf(element), tag: element.localName, box: place(rect) };
    if (lifted) over.add(node);
    pose = spin(node, turn(style), pose);
    let whole: Rect = rect;
    if (leans(pose)) {
      whole = element instanceof HTMLElement ? upright(rect, element.offsetWidth, element.offsetHeight, pose) : upright(rect, number(style.width), number(style.height), pose);
      node.box = place(whole);
    }
    const name = called(element, role);
    // A section or a form with no name is only a box to whoever listens to the page.
    if (role && (name || !/^(region|form|group)$/.test(role))) node.role = role;
    if (name) node.name = name;
    const state = stateOf(element);
    if (state.length) node.state = state;
    const depth = depthOf(element);
    if (depth) node.depth = depth;

    if (element instanceof SVGSVGElement) {
      const drawn = union([...element.querySelectorAll("path, circle, ellipse, rect, line, polyline, polygon, text, use, image")].filter((each) => !each.closest("defs, clipPath, mask, pattern, symbol")).map((each) => each.getBoundingClientRect()).filter((each) => each.width || each.height));
      if (drawn) inked.set(node, within({ left: drawn.left - 2, top: drawn.top - 2, right: drawn.right + 2, bottom: drawn.bottom + 2 }, style.overflow === "visible" ? clip : within(clip, rect)));
      // It draws inside its padding, and what's outside that is only room.
      const [top, right, bottom, left] = (["Top", "Right", "Bottom", "Left"] as const).map((each) => number(style[`padding${each}`]) + number(style[`border${each}Width`]));
      if (top || right || bottom || left) {
        whole = { left: whole.left + left, top: whole.top + top, right: whole.right - right, bottom: whole.bottom - bottom };
        node.box = place(whole);
      }
      if (!overlaps(rect, clip) || !rect.width) return [];
      const icon = [...element.classList].find((each) => /^lucide-./.test(each))?.slice(7);
      if (icon) node.icon = icon;
      if (!element.querySelector("path, circle, ellipse, rect, line, polyline, polygon, text, use, image")) return [];
      const { write, colours } = drawing(element, whole);
      if (paints(style) || blend(style) || style.borderTopLeftRadius !== "0px") paint(node, element, undefined, style);
      if (style.overflow !== "visible" && (style.borderTopLeftRadius !== "0px" || /slice/.test(element.getAttribute("preserveAspectRatio") ?? "") || (drawn && (drawn.left < rect.left - 1 || drawn.top < rect.top - 1 || drawn.right > rect.right + 1 || drawn.bottom > rect.bottom + 1)))) node.clips = true;
      if (style.position === "absolute") node.absolute = true;
      const margin = sides(style, "margin");
      if (margin !== undefined) node.margin = margin;
      last.push(() => {
        const text = write();
        if (text.length > limit) node.svgLeftOut = text.length;
        else node.svg = text;
        if (Object.keys(colours).length && text.length <= limit) node.paints = colours;
      });
      return [node];
    }
    if (paints(style) || blend(style)) paint(node, element, undefined, style);
    arrange(node, style);
    const own = element.matches(":modal") && getComputedStyle(element, "::backdrop");
    if (own && (seen(own.backgroundColor) || own.backdropFilter !== "none")) {
      const behind = own.backdropFilter;
      later(element, "::backdrop", own, (first, second) => {
        const token = tokenOf(second.backgroundColor);
        node.scrim = { fill: hex(colour(first.backgroundColor)!), ...(token && { fillToken: token }), ...(behind !== "none" && { backdrop: plain(behind) }) };
      });
    }
    if (element instanceof HTMLImageElement) node.image = { from: element.currentSrc.replace(location.origin, "").slice(0, 80), width: element.naturalWidth, height: element.naturalHeight, ...(style.objectFit !== "fill" && { fit: style.objectFit }) };
    if (element instanceof HTMLCanvasElement) {
      node.canvas = true;
      const drawn = (window as unknown as { drawnOn?: (canvas: HTMLCanvasElement, wide: number, tall: number) => { svg: string; leftOut: number } | null }).drawnOn?.(element, rect.width, rect.height);
      if (!drawn) node.painted = "all";
      else {
        if (drawn.leftOut) node.painted = drawn.svg.length < 200 ? "all" : drawn.leftOut;
        if (drawn.svg.length > limit) node.svgLeftOut = drawn.svg.length;
        else if (node.painted !== "all") {
          node.svg = drawn.svg;
          // It was painted with what the tokens were then, so here they can only be told by their value.
          const plainly = known.filter(({ kind }) => kind === "colour").sort((one, other) => Number(BYWAY.test(one.name)) - Number(BYWAY.test(other.name)));
          const found = Object.fromEntries([...new Set(drawn.svg.match(/#[\da-f]{6}\b/g))].flatMap((each) => { const token = plainly.find(({ value }) => value === each); return token ? [[each, token.name]] : []; }));
          if (Object.keys(found).length) node.paints = found;
        }
      }
    }

    const [across, down] = [style.overflowX !== "visible", style.overflowY !== "visible"];
    const clips = across || down;
    const inner = clips ? within(clip, { left: across ? rect.left : -1e6, right: across ? rect.right : 1e6, top: down ? rect.top : -1e6, bottom: down ? rect.bottom : 1e6 }) : clip;
    const children = typed(element, style, inner) ?? (clips && (inner.right <= inner.left || inner.bottom <= inner.top) ? [] : inside(element, inner, pose));

    if (!node.layout && children.length > 1 && [...element.childNodes].some((each) => each instanceof Text && each.data.trim()) && [...element.children].some((each) => getComputedStyle(each).display.startsWith("inline"))) node.layout = "inline";
    const drawn = paints(style) || node.image || node.canvas;
    if (!children.length && !(drawn && overlaps(rect, clip))) return [];
    // Nothing of its own and nothing to say about what it holds: what it holds goes in its place.
    // In a row or a column it's kept, though: there it's one of several, and what it holds would be several more.
    const cuts = clips && children.some((each) => { const [x, y, wide, tall] = each.box; const [left, top, width, height] = node.box; return each.rotate !== node.rotate || each.skew !== node.skew || x < left - 0.5 || y < top - 0.5 || x + wide > left + width + 0.5 || y + tall > top + height + 0.5; });
    const matters = drawn || cuts || top || blend(style) || node.is || node.rotate || node.skew || node.scale || (role && !/^(region|form|list|listitem|group)$/.test(role)) || (children.length > 1 && (node.layout || held)) || node.pad !== undefined || (held && node.grow);
    if (!matters) {
      // What it was, they are now.
      for (const each of children) {
        if (lifted) over.add(each);
        if (node.absolute) each.absolute = true;
        if (node.z) each.z ??= node.z;
      }
      return children;
    }
    if (children.length > 1 && !node.layout) node.layout = "block";
    if (children.length) node.children = children;
    return [node];
  }
  /** What's been typed in a field, or stands there until something is. */
  function typed(element: Element, style: Style, clip: Rect): Drawn[] | null {
    const field = element instanceof HTMLInputElement && !/^(checkbox|radio|range|color|file|hidden|image)$/.test(element.type) ? element : element instanceof HTMLTextAreaElement ? element : element instanceof HTMLSelectElement ? element : null;
    if (!field) return null;
    const rect = element.getBoundingClientRect();
    const shown = field instanceof HTMLSelectElement ? field.selectedOptions[0]?.text : field.type === "password" ? "•".repeat(field.value.length) : field.value;
    const empty = !shown && "placeholder" in field ? field.placeholder : "";
    if (!shown && !empty) return [];
    const area = { left: rect.left + number(style.paddingLeft) + number(style.borderLeftWidth), top: rect.top + number(style.paddingTop) + number(style.borderTopWidth), right: rect.right - number(style.paddingRight) - number(style.borderRightWidth), bottom: rect.bottom - number(style.paddingBottom) - number(style.borderBottomWidth) };
    if (!overlaps(area, clip)) return [];
    // A single line stands in the middle of its field.
    const line = number(style.lineHeight);
    if (!(field instanceof HTMLTextAreaElement) && line && line < area.bottom - area.top) {
      const middle = (area.top + area.bottom) / 2;
      [area.top, area.bottom] = [middle - line / 2, middle + line / 2];
    }
    const node: Drawn = { tag: "text", text: shown || empty, box: place(area), ...(empty && { placeholder: true as const }) };
    const pseudo = empty ? "::placeholder" : undefined;
    letters(node, element, pseudo, pseudo ? getComputedStyle(element, pseudo) : style);
    return [node];
  }
  function inside(element: Element, clip: Rect, pose: Pose, held?: boolean): Drawn[] {
    const found: Drawn[] = [];
    const add = (node: Drawn | null) => { if (node) found.push(node); };
    add(pseudo(element, "::before", clip, pose));
    const style = getComputedStyle(element);
    held ??= /flex|grid/.test(style.display);
    for (const each of element.childNodes) {
      if (each instanceof Element) found.push(...visit(each, clip, pose, held));
      else if (each instanceof Text && each.data.trim() && style.visibility !== "hidden" && number(style.fontSize)) add(words(each, style, clip));
    }
    add(pseudo(element, "::after", clip, pose));
    return stacked(found);
  }
  const rectOf = ({ box: [x, y, width, height] }: Drawn): Rect => ({ left: x, top: y, right: x + width, bottom: y + height });
  /** Which are painted over the ones that only lie there, whatever comes first. */
  const over = new WeakSet<Drawn>();
  /** The back first and the front last, as layers go. What's in a row stays in its order: only what's laid over it, or under, changes place. */
  function stacked(nodes: Drawn[]): Drawn[] {
    if (!nodes.some((each) => each.absolute)) return nodes;
    // One in the row that's over the others in name only stays where it is.
    const covers = (one: Drawn) => nodes.slice(nodes.indexOf(one) + 1).some((other) => (other.z ?? 0) < one.z! && overlaps(rectOf(one), rectOf(other)));
    const [low, high] = [nodes.filter((each) => each.absolute && (each.z ?? 0) < 0), nodes.filter((each) => (each.z ?? 0) > 0 && (each.absolute || covers(each))).sort((one, other) => one.z! - other.z!)];
    const rest = nodes.filter((each) => !low.includes(each) && !high.includes(each));
    const lying = rest.findLastIndex((each) => !each.absolute && !over.has(each));
    const early = rest.slice(0, lying + 1).filter((each) => each.absolute);
    return [...low, ...rest.slice(0, lying + 1).filter((each) => !each.absolute), ...early, ...rest.slice(lying + 1), ...high];
  }

  const last: (() => void)[] = [];
  /** Where the lines of a drawing are, when it's in a box much bigger than itself. */
  const inked = new WeakMap<Drawn, Rect>();

  /** How far what's drawn reaches, with its shadows. */
  function reach(nodes: Drawn[], found: Rect[] = [], clip: Rect = EVERYWHERE) {
    for (const node of nodes) {
      const [x, y, width, height] = node.box;
      let out = { left: 0, top: 0, right: 0, bottom: 0 };
      for (const each of node.shadows ?? []) {
        if (each.inset) continue;
        // A blur is all but gone at nine tenths of its width.
        const by = each.spread + each.blur * 0.9;
        out = { left: Math.max(out.left, by - each.x), top: Math.max(out.top, by - each.y), right: Math.max(out.right, by + each.x), bottom: Math.max(out.bottom, by + each.y) };
      }
      const ring = node.outline ? node.outline.width + node.outline.offset : 0;
      // Light and dark cast different shadows, and their pictures should still be of one size.
      const snap = (by: number) => (by > 0 ? Math.ceil(by / 8) * 8 : 0);
      out = { left: snap(out.left), top: snap(out.top), right: snap(out.right), bottom: snap(out.bottom) };
      if (node.fill || node.gradients || node.border || node.shadows || node.outline || node.text || node.svg || node.svgLeftOut || node.image || node.canvas || node.backdrop) {
        // Turned, it takes up another room than its own.
        const angle = ((node.rotate ?? 0) * Math.PI) / 180;
        const [across, down] = [(width * Math.abs(Math.cos(angle)) + height * Math.abs(Math.sin(angle)) - width) / 2, (width * Math.abs(Math.sin(angle)) + height * Math.abs(Math.cos(angle)) - height) / 2];
        const lines = inked.get(node);
        if (lines) {
          const rect = within(lines, clip);
          if (rect.right > rect.left && rect.bottom > rect.top) found.push(rect);
          continue;
        }
        const rect = within({ left: x - across - Math.max(out.left, ring), top: y - down - Math.max(out.top, ring), right: x + width + across + Math.max(out.right, ring), bottom: y + height + down + Math.max(out.bottom, ring) }, clip);
        if (rect.right > rect.left && rect.bottom > rect.top) found.push(rect);
      }
      reach(node.children ?? [], found, node.clips && !node.rotate ? within(clip, { left: node.clips === "y" ? -1e6 : x, top: node.clips === "x" ? -1e6 : y, right: node.clips === "y" ? 1e6 : x + width, bottom: node.clips === "x" ? 1e6 : y + height }) : clip);
    }
    return found;
  }
  function shift(nodes: Drawn[], x: number, y: number) {
    for (const node of nodes) {
      node.box = [round(node.box[0] - x), round(node.box[1] - y), node.box[2], node.box[3]];
      shift(node.children ?? [], x, y);
    }
  }

  /** Numbers what has something drawn by a stylesheet, so it can be found from outside, where their places are known. */
  function mark() {
    let count = 0;
    for (const element of document.body.querySelectorAll("*")) {
      if (element.closest("svg")) continue;
      if (!["::before", "::after"].some((which) => { const { content } = getComputedStyle(element, which); return content !== "none" && content !== "normal"; })) continue;
      element.setAttribute("data-measure", String((count += 1)));
    }
    return count;
  }

  function tree(given: { pseudo: Pseudo; tokens: string[]; select?: string; full?: boolean; margin?: number; frame?: Rect; floating?: boolean }) {
    measured = given.pseudo;
    limit = given.full ? Infinity : 24_000;
    above = [];
    twice.length = last.length = 0;
    origin = { x: 0, y: 0 };
    learn(given.tokens);
    meet();
    const stage = document.querySelector("[data-stage]");
    const roots = given.select ? [...document.querySelectorAll(given.select)] : stage ? [...stage.children] : [document.body];
    const found = roots.flatMap((each) => visit(each, EVERYWHERE, UPRIGHT));
    const bare = !given.select && stage ? [...stage.childNodes].flatMap((each) => (each instanceof Text && each.data.trim() ? [words(each, getComputedStyle(stage), EVERYWHERE)] : [])).filter((each) => each !== null) : [];
    if (!given.select && stage) for (const element of document.body.querySelectorAll(":popover-open, :modal")) if (!stage.contains(element)) visit(element, EVERYWHERE, UPRIGHT);
    const page = getComputedStyle(document.body);
    const fill: { fill: string; token?: string } = { fill: "" };
    later(document.body, undefined, page, (first, second) => {
      fill.fill = hex(colour(first.backgroundColor)!);
      const token = tokenOf(second.backgroundColor);
      if (token) fill.token = token;
    });

    const kept = [...document.adoptedStyleSheets];
    document.adoptedStyleSheets = [...kept, calm];
    void document.body.offsetHeight;
    document.adoptedStyleSheets = [...kept, calm, swapped];
    const second = twice.map(({ element, pseudo }) => look(getComputedStyle(element, pseudo)));
    document.adoptedStyleSheets = [...kept, calm];
    // Everything is what it was before anything may move again, or it would come back slowly.
    for (const { element, pseudo } of twice) void getComputedStyle(element, pseudo).color;
    void document.body.offsetHeight;
    document.adoptedStyleSheets = kept;
    twice.forEach(({ first, write }, at) => write(first, second[at]));
    last.forEach((each) => each());
    for (const each of document.querySelectorAll("[data-measure]")) each.removeAttribute("data-measure");

    // Behind a dialog that takes over there's nothing to measure but the dialog.
    const over = above.filter(({ element }) => element.matches(":modal"));
    const floating = above.filter(({ element }) => !over.length || element.matches(":modal") || over.some((each) => each.element.contains(element)) || element.compareDocumentPosition(over[0].element) & Node.DOCUMENT_POSITION_PRECEDING).map(({ node }) => node);
    const lying = over.length || (given.floating && floating.length) ? [] : [...found, ...bare];
    const area = union(reach([...lying, ...floating]));
    const margin = given.margin ?? 12;
    const own = area && {
      left: Math.max(0, Math.floor(area.left - margin)),
      top: Math.max(0, Math.floor(area.top - margin)),
      right: Math.min(innerWidth, Math.ceil(area.right + margin)),
      bottom: Math.min(Math.max(innerHeight, document.documentElement.scrollHeight), Math.ceil(area.bottom + margin)),
    };
    // Another state of the same thing is shown in the same frame, so one can be laid over the other.
    const crop = own && given.frame ? { left: Math.min(own.left, given.frame.left), top: Math.min(own.top, given.frame.top), right: Math.max(own.right, given.frame.right), bottom: Math.max(own.bottom, given.frame.bottom) } : own;
    if (crop) shift([...lying, ...floating], crop.left, crop.top);
    return { page: fill, tree: lying, above: floating, crop, bottom: area ? Math.ceil(area.bottom + margin) : 0 };
  }

  const ink = (text: string) => { const found = text.startsWith("#") ? ([1, 3, 5, 7].map((at) => parseInt(text.slice(at, at + 2) || "ff", 16)) as Colour).map((each, at) => (at === 3 ? each / 255 : each)) as Colour : colour(text); return found && { hex: hex([found[0], found[1], found[2], 1]), alpha: found[3] }; };
  Object.assign(window, { reading: { ink, mark, tree, tokens: (names: string[]) => (learn(names), known.map(({ name, kind, value }) => ({ name, kind, value: kind === "shadow" ? plain(value) : kind === "size" ? Number(value) : value }))) } });
})();
