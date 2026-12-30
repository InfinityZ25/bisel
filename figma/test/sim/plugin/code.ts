/**
 * A small plugin that makes a small design system, with a bit of everything
 * the simulator does. The tests run it, and its pictures are how the renderer
 * is looked at.
 */
const paint = (variable: Variable): SolidPaint => figma.variables.setBoundVariableForPaint({ type: "SOLID", color: { r: 0, g: 0, b: 0 } }, "color", variable);

async function main() {
  await Promise.all(["Regular", "Medium", "SemiBold"].map((style) => figma.loadFontAsync({ family: "Geist", style })));
  await figma.loadFontAsync({ family: "Geist Mono", style: "Regular" });

  // --- Variables: what there is, and what it's for ---
  const paints = figma.variables.createVariableCollection("Paints");
  paints.renameMode(paints.defaultModeId, "Default");
  const raw = (name: string, css: string) => {
    const variable = figma.variables.createVariable(name, paints, "COLOR");
    variable.setValueForMode(paints.defaultModeId, figma.util.rgba(css));
    variable.scopes = [];
    return variable;
  };
  const sand = { 0: raw("sand/0", "#fff"), 50: raw("sand/50", "#f6f5f3"), 300: raw("sand/300", "#b5afa8"), 600: raw("sand/600", "#5c5853"), 800: raw("sand/800", "#262322"), 900: raw("sand/900", "#181615") };
  const tide = { 400: raw("tide/400", "oklch(68% 0.13 200)"), 600: raw("tide/600", "oklch(52% 0.11 215)") };

  const theme = figma.variables.createVariableCollection("Theme");
  theme.renameMode(theme.defaultModeId, "Light");
  const light = theme.defaultModeId;
  const dark = theme.addMode("Dark");
  const role = (name: string, byDay: Variable | RGBA, byNight: Variable | RGBA, scopes: VariableScope[]) => {
    const variable = figma.variables.createVariable(name, theme, "COLOR");
    const value = (v: Variable | RGBA) => ("resolvedType" in v ? figma.variables.createVariableAlias(v) : v);
    variable.setValueForMode(light, value(byDay));
    variable.setValueForMode(dark, value(byNight));
    variable.scopes = scopes;
    variable.setVariableCodeSyntax("WEB", `var(--${name.replace(/\//g, "-")})`);
    return variable;
  };
  const page = role("page", sand[50], sand[900], ["FRAME_FILL"]);
  const surface = role("surface", sand[0], sand[800], ["FRAME_FILL"]);
  const ink = role("ink/1", sand[900], sand[50], ["TEXT_FILL"]);
  const ink2 = role("ink/2", sand[600], sand[300], ["TEXT_FILL"]);
  const accent = role("accent", tide[600], tide[400], ["ALL_FILLS"]);
  const onAccent = role("on-accent", sand[0], sand[900], ["TEXT_FILL"]);
  const line = role("line", figma.util.rgba("rgb(0 0 0 / .1)"), figma.util.rgba("rgb(255 255 255 / .14)"), ["STROKE_COLOR"]);
  const shade = role("shade", figma.util.rgba("rgb(20 16 12 / .14)"), figma.util.rgba("rgb(0 0 0 / .5)"), ["EFFECT_COLOR"]);
  const shine = role("shine", figma.util.rgba("rgb(255 255 255 / .5)"), figma.util.rgba("rgb(255 255 255 / .12)"), ["EFFECT_COLOR"]);

  const sizes = figma.variables.createVariableCollection("Sizes");
  sizes.renameMode(sizes.defaultModeId, "Default");
  const size = (name: string, value: number, scopes: VariableScope[]) => {
    const variable = figma.variables.createVariable(name, sizes, "FLOAT");
    variable.setValueForMode(sizes.defaultModeId, value);
    variable.scopes = scopes;
    return variable;
  };
  const round = size("radius/card", 14, ["CORNER_RADIUS"]);
  const gap = size("gap/3", 12, ["GAP"]);

  // --- Styles ---
  const textStyle = (name: string, style: string, fontSize: number, lineHeight: number, family = "Geist") => {
    const made = figma.createTextStyle();
    made.name = name;
    made.fontName = { family, style };
    made.fontSize = fontSize;
    made.lineHeight = { unit: "PIXELS", value: lineHeight };
    return made;
  };
  const heading = textStyle("Heading", "SemiBold", 20, 28);
  const label = textStyle("Label", "Medium", 14, 22);
  const body = textStyle("Body", "Regular", 14, 22);
  const code = textStyle("Code", "Regular", 13, 20, "Geist Mono");
  const shadow = (type: "DROP_SHADOW" | "INNER_SHADOW", y: number, radius: number, spread: number, colour: Variable): Effect => {
    const effect = { type, color: { r: 0, g: 0, b: 0, a: 1 }, offset: { x: 0, y }, radius, visible: true, blendMode: "NORMAL" } as DropShadowEffect;
    return { ...(figma.variables.setBoundVariableForEffect(effect, "color", colour) as DropShadowEffect), spread };
  };
  const lifted = figma.createEffectStyle();
  lifted.name = "Depth/Lifted";
  lifted.effects = [shadow("DROP_SHADOW", 1, 2, 0, shade), shadow("DROP_SHADOW", 10, 28, -8, shade)];
  const raised = figma.createEffectStyle();
  raised.name = "Depth/Raised";
  raised.effects = [shadow("DROP_SHADOW", 1, 2, 0, shade), shadow("INNER_SHADOW", 1, 0, 0, shine)];

  const write = async (characters: string, style: TextStyle, colour: Variable) => {
    const text = figma.createText();
    await text.setTextStyleIdAsync(style.id);
    text.characters = characters;
    text.fills = [paint(colour)];
    return text;
  };

  // --- Icons ---
  figma.currentPage.name = "Icons";
  figma.currentPage.backgrounds = [paint(page)];
  const icons: ComponentNode[] = [];
  for (const [name, path] of [
    ["Check", '<path d="M20 6 9 17l-5-5"/>'],
    ["Anchor", '<path d="M12 6v16M19 13l2-1a9 9 0 0 1-18 0l2 1M9 11h6"/><circle cx="12" cy="4" r="2"/>'],
    ["Waves", '<path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.500 5c2.600 0 2.400 2 5 2 2.500 0 2.500-2 5-2 1.300 0 1.900.500 2.500 1M2 12c.6.5 1.2 1 2.5 1 2.500 0 2.500-2 5-2 2.600 0 2.400 2 5 2 2.500 0 2.500-2 5-2 1.300 0 1.900.500 2.500 1"/>'],
  ] as const) {
    const drawn = figma.createNodeFromSvg(`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`);
    const icon = figma.createComponent();
    icon.name = `Icon/${name}`;
    icon.resize(16, 16);
    icon.fills = [];
    // One outline and one name for all of them: a colour given to an icon stays when it's swapped for another.
    const outline = figma.flatten(drawn.children, icon);
    outline.name = "Outline";
    outline.strokes = [paint(ink)];
    drawn.remove();
    icon.x = icons.length * 40;
    icons.push(icon);
  }

  // --- A button ---
  const buttons = figma.createPage();
  buttons.name = "Button";
  buttons.backgrounds = [paint(page)];
  await figma.setCurrentPageAsync(buttons);
  const variants: ComponentNode[] = [];
  for (const kind of ["Primary", "Secondary"]) {
    for (const state of ["Rest", "Hover", "Off"]) {
      const button = figma.createComponent();
      button.name = `Kind=${kind}, State=${state}`;
      button.layoutMode = "HORIZONTAL";
      button.primaryAxisAlignItems = "CENTER";
      button.counterAxisAlignItems = "CENTER";
      button.itemSpacing = 8;
      button.paddingLeft = button.paddingRight = 16;
      button.resize(100, 36);
      button.layoutSizingHorizontal = "HUG";
      button.minWidth = 72;
      button.cornerRadius = 18;
      button.clipsContent = true;
      const main = kind === "Primary";
      button.fills = [paint(main ? accent : surface), ...(state === "Hover" ? [{ type: "SOLID", color: { r: 1, g: 1, b: 1 }, opacity: 0.12 } as SolidPaint] : [])];
      button.strokes = [paint(line)];
      button.strokeAlign = "INSIDE";
      await button.setEffectStyleIdAsync(raised.id);
      const icon = icons[0]!.createInstance();
      icon.name = "Icon";
      button.appendChild(icon);
      if (main) for (const child of icon.children) if (child.type === "VECTOR") child.strokes = [paint(onAccent)];
      button.appendChild(await write("Save it", label, main ? onAccent : ink));
      if (state === "Off") button.opacity = 0.5;
      variants.push(button);
    }
  }
  const set = figma.combineAsVariants(variants, buttons);
  set.name = "Button";
  set.description = "Does one thing, and says which.";
  set.documentationLinks = [{ uri: "https://component.jcedeno.us/" }];
  set.layoutMode = "GRID";
  set.gridColumnCount = 3;
  variants.forEach((variant, i) => variant.setGridChildPosition(Math.floor(i / 3), i % 3));
  // The rows they had before are empty now.
  set.gridRowCount = 2;
  set.gridColumnGap = set.gridRowGap = 16;
  set.paddingTop = set.paddingBottom = set.paddingLeft = set.paddingRight = 24;
  for (const track of [...set.gridColumnSizes, ...set.gridRowSizes]) track.type = "HUG";
  set.layoutSizingHorizontal = "HUG";
  set.layoutSizingVertical = "HUG";
  const says = set.addComponentProperty("Label", "TEXT", "Save it");
  const shows = set.addComponentProperty("Show icon", "BOOLEAN", true);
  const which = set.addComponentProperty("Icon", "INSTANCE_SWAP", icons[0]!.id, { preferredValues: icons.map((icon) => ({ type: "COMPONENT", key: icon.key })) });
  for (const variant of variants) {
    for (const child of variant.children) {
      if (child.type === "TEXT") child.componentPropertyReferences = { characters: says };
      if (child.type === "INSTANCE") child.componentPropertyReferences = { visible: shows, mainComponent: which };
    }
  }
  for (const [from, to] of [[0, 1], [3, 4]] as const) {
    await variants[from]!.setReactionsAsync([{ trigger: { type: "ON_HOVER" }, actions: [{ type: "NODE", destinationId: variants[to]!.id, navigation: "CHANGE_TO", transition: { type: "SMART_ANIMATE", easing: { type: "EASE_OUT" }, duration: 0.15 } }] }]);
  }

  // --- A card with a slot ---
  const card = figma.createComponent();
  card.name = "Card";
  card.x = 420;
  card.layoutMode = "VERTICAL";
  card.paddingLeft = card.paddingRight = card.paddingTop = card.paddingBottom = 20;
  card.setBoundVariable("itemSpacing", gap);
  card.resize(320, 100);
  card.layoutSizingVertical = "HUG";
  card.setBoundVariable("cornerRadius", round);
  card.cornerSmoothing = 0.6;
  card.clipsContent = true;
  card.fills = [paint(surface)];
  card.strokes = [paint(line)];
  await card.setEffectStyleIdAsync(lifted.id);
  const title = await write("Title", heading, ink);
  card.appendChild(title);
  title.layoutSizingHorizontal = "FILL";
  const titled = card.addComponentProperty("Title", "TEXT", "Title");
  title.componentPropertyReferences = { characters: titled };
  const slot = card.createSlot();
  slot.name = "Content";
  slot.fills = [];
  slot.layoutMode = "VERTICAL";
  slot.itemSpacing = 12;
  slot.layoutSizingHorizontal = "FILL";
  slot.layoutSizingVertical = "HUG";
  const words = await write("What the card is about.", body, ink2);
  slot.appendChild(words);
  words.layoutSizingHorizontal = "FILL";

  // --- A screen made of them ---
  const screens = figma.createPage();
  screens.name = "Screen";
  screens.backgrounds = [paint(page)];
  await figma.setCurrentPageAsync(screens);
  for (const mode of [light, dark]) {
    const screen = figma.createFrame();
    screen.name = mode === light ? "By day" : "By night";
    screen.x = mode === light ? 0 : 440;
    screen.setExplicitVariableModeForCollection(theme, mode);
    screen.layoutMode = "VERTICAL";
    screen.itemSpacing = 16;
    screen.paddingLeft = screen.paddingRight = screen.paddingTop = screen.paddingBottom = 24;
    screen.resize(400, 560);
    screen.primaryAxisSizingMode = "FIXED";
    screen.cornerRadius = 24;
    screen.fills = [paint(page)];

    const head = figma.createFrame();
    head.name = "Head";
    head.fills = [];
    head.clipsContent = false;
    head.layoutMode = "HORIZONTAL";
    head.counterAxisAlignItems = "CENTER";
    head.primaryAxisAlignItems = "SPACE_BETWEEN";
    screen.appendChild(head);
    head.layoutSizingHorizontal = "FILL";
    head.layoutSizingVertical = "HUG";
    head.appendChild(await write("Harbour", heading, ink));
    const badge = figma.createFrame();
    badge.name = "Badge";
    badge.layoutMode = "HORIZONTAL";
    badge.paddingLeft = badge.paddingRight = 8;
    badge.paddingTop = badge.paddingBottom = 2;
    badge.layoutSizingHorizontal = "HUG";
    badge.layoutSizingVertical = "HUG";
    badge.cornerRadius = 5;
    badge.fills = [{ ...paint(accent), opacity: 1 }];
    badge.appendChild(await write("4 off", code, onAccent));
    head.appendChild(badge);

    const about = card.createInstance();
    about.name = "Sensors";
    screen.appendChild(about);
    about.layoutSizingHorizontal = "FILL";
    about.setProperties({ [titled]: "Sensors on the north pier" });
    const inside = about.findOne((node) => node.type === "SLOT") as SlotNode;
    const said = await write("Four of them stopped answering last night. Whoever is closest can have a look before the tide comes in.", body, ink2);
    said.setRangeFills(0, 12, [paint(ink)]);
    inside.children[0]!.remove();
    inside.appendChild(said);
    said.layoutSizingHorizontal = "FILL";

    const chart = figma.createFrame();
    chart.name = "Tide";
    chart.fills = [{ type: "GRADIENT_LINEAR", gradientTransform: [[0, 1, 0], [-1, 0, 1]], gradientStops: [{ position: 0, color: { r: 0.36, g: 0.72, b: 0.76, a: 0.9 } }, { position: 1, color: { r: 0.36, g: 0.72, b: 0.76, a: 0.1 } }] }];
    chart.cornerRadius = 10;
    inside.appendChild(chart);
    chart.resize(280, 72);
    chart.layoutSizingHorizontal = "FILL";
    const wave = figma.createVector();
    wave.vectorPaths = [{ windingRule: "NONZERO", data: "M 0 40 C 40 0 80 0 120 30 C 160 60 200 60 240 20 L 240 72 L 0 72 Z" }];
    wave.name = "Wave";
    wave.fills = [paint(accent)];
    wave.strokes = [];
    chart.appendChild(wave);
    wave.resize(chart.width, 60);
    wave.x = 0;
    wave.y = 12;
    wave.constraints = { horizontal: "SCALE", vertical: "MAX" };

    const actions = figma.createFrame();
    actions.name = "Actions";
    actions.fills = [];
    actions.clipsContent = false;
    actions.layoutMode = "HORIZONTAL";
    actions.itemSpacing = 8;
    actions.primaryAxisAlignItems = "MAX";
    inside.appendChild(actions);
    actions.layoutSizingHorizontal = "FILL";
    actions.layoutSizingVertical = "HUG";
    const no = set.defaultVariant.createInstance();
    no.setProperties({ Kind: "Secondary", [says]: "Not now", [shows]: false });
    actions.appendChild(no);
    const yes = set.defaultVariant.createInstance();
    yes.setProperties({ [says]: "Send someone", [which]: icons[1]!.id });
    actions.appendChild(yes);

    const tiles = figma.createFrame();
    tiles.name = "Tiles";
    tiles.fills = [];
    tiles.clipsContent = false;
    tiles.layoutMode = "GRID";
    tiles.gridColumnCount = 3;
    tiles.gridColumnGap = 12;
    screen.appendChild(tiles);
    tiles.layoutSizingHorizontal = "FILL";
    tiles.layoutSizingVertical = "FILL";
    for (const [i, [name, figure]] of ([["North", "2.4 m"], ["East", "1.9 m"], ["Mole", "2.1 m"]] as const).entries()) {
      const tile = figma.createFrame();
      tile.name = name;
      tile.layoutMode = "VERTICAL";
      tile.paddingLeft = tile.paddingRight = tile.paddingTop = tile.paddingBottom = 12;
      tile.itemSpacing = 2;
      tile.fills = [paint(surface)];
      tile.strokes = [paint(line)];
      tile.strokeAlign = "INSIDE";
      tile.setBoundVariable("cornerRadius", round);
      tiles.appendChildAt(tile, 0, i);
      tile.layoutSizingHorizontal = "FILL";
      tile.layoutSizingVertical = "HUG";
      tile.appendChild(await write(name, label, ink2));
      tile.appendChild(await write(figure, code, ink));
    }
  }
  figma.viewport.scrollAndZoomIntoView(screens.children);
  figma.notify("Made three pages");
}

main().then(
  () => figma.closePlugin("There it is"),
  (error: Error) => {
    figma.notify(error.message, { error: true });
    throw error;
  },
);
