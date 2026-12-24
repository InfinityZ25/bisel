/*
 * Of two class names that set the same thing, the last one stays. Left to the
 * browser, the order of the stylesheet decides, and it knows nothing about who
 * asked last. What Tailwind's names set is written here in as few words as it
 * takes, and tests/merge.test.ts holds every one of them against tailwind-merge.
 */

/* What a value looks like, as pieces of a regular expression. */
const NUMBER = "[\\d.]+(?:/[\\d.]+|%)?";
/** In brackets: [13px], (--size). */
const OWN = "[[(].+";
const COLOR = "(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color(?:-mix)?|light-dark|contrast-color|--alpha)\\(";
/** In brackets, and a length rather than a colour. */
const LENGTH = `[[(]length:.+|\\[0]|\\[(?![\\w-]+:|${COLOR}).*(?:\\d(?:%|px|r?em|[sdl]?v(?:[hwib]|min|max)|p[tc]|in|[cm]m|Q|cap|r?ch|r?ex|r?ic|r?lh|cq(?:[whib]|min|max))|\\b(?:calc|min|max|clamp)\\(|--spacing\\().*]`;
const SHIRT = "[\\d.]*(?:xs|sm|md|lg|xl)";
const SIZE = `${NUMBER}|${OWN}|${SHIRT}|px|full|auto|none|min|max|fit|lh|prose|screen(?:-${SHIRT})?|[sdl]v[wh]|control-(?:sm|md|lg)`;
const PLACE = "(?:top|bottom)(?:-(?:left|right))?|(?:left|right)(?:-(?:top|bottom))?|center";
const LINE = "solid|dashed|dotted|double|wavy|hidden|none";
const MOST = "start|end|center|(?:center|end)-safe|stretch|normal|auto|baseline(?:-last)?";
/** One of several things laid out in a box: a background, a mask. */
const LAID = `place=${PLACE}|position-${OWN}|[[(](?:position|percentage):.+;repeat=(?:no-)?repeat(?:-[xy]|-round|-space)?;size=auto|cover|contain|size-${OWN}|[[(](?:length|size|bg-size):.+`;

/**
 * Prefixes that work alike, and what they set by the value that follows: the
 * first that fits. Without a name it's the prefix itself that's set, and one
 * with a dot is set by other prefixes too. A value that fits nothing isn't one
 * of Tailwind's names, and is left alone.
 */
const RULES = `translate>none=none;3d=3d
w h size min-w max-w min-h max-h inline min-inline max-inline block min-block max-block basis columns gap gap-x gap-y space-x space-y indent translate translate-x translate-y translate-z border-spacing border-spacing-x border-spacing-y z order opacity duration delay rotate rotate-x rotate-y rotate-z scale scale-x scale-y scale-z skew skew-x skew-y zoom brightness contrast hue-rotate saturate backdrop-brightness backdrop-contrast backdrop-hue-rotate backdrop-opacity backdrop-saturate grid-cols grid-rows col-start col-end row-start row-end auto-cols auto-rows line-clamp tab underline-offset outline-offset will-change list-image font-features mask-linear mask-conic>${SIZE}|initial|first|last|fr|subgrid|scroll|contents|transform
top right bottom left start end>${SIZE}
grow shrink filter blur grayscale invert sepia backdrop-filter backdrop-blur backdrop-grayscale backdrop-invert backdrop-sepia>|${SIZE}
col row>${SIZE}|span-(?:${SIZE})
aspect>${SIZE}|square|video
leading tracking>${SIZE}|tight(?:er)?|wide(?:r|st)?|normal|snug|relaxed|loose
break>normal|words|all|keep
break-after break-before break-inside>auto|avoid(?:-page|-column)?|all|page|left|right|column
box-decoration>slice|clone
box>border|content
float clear>left|right|both|none|start|end
overflow overflow-x overflow-y overscroll overscroll-x overscroll-y>auto|hidden|clip|visible|scroll|contain|none
justify place-content>${MOST}|between|around|evenly
justify-items justify-self items self place-items place-self>${MOST}
content>=none|${OWN};.align-content=${MOST}|between|around|evenly
object>fit=contain|cover|fill|none|scale-down;=${PLACE}|${OWN}
grid-flow>(?:row|col)(?:-dense)?|dense
table>layout=auto|fixed;.display=caption|cell|(?:column|row|header|footer)(?:-group)?
flex>.display=;way=(?:row|col)(?:-reverse)?;wrap=wrap(?:-reverse)?|nowrap;=${SIZE}|initial
grid inline-flex inline-block inline-grid inline-table block inline table contents hidden list-item flow-root>.display=
static fixed absolute relative sticky>.position=
visible invisible collapse>.visibility=
isolate>.isolation=
isolation>.isolation=auto
sr not-sr>only
container>
antialiased subpixel-antialiased>.smooth=
italic not-italic>.italic=
uppercase lowercase capitalize normal-case>.case=
underline overline line-through no-underline>.line=
normal-nums>.figures=
ordinal>.figures-ordinal=
slashed-zero>.figures-zero=
lining-nums oldstyle-nums>.figures-form=
proportional-nums tabular-nums>.figures-width=
diagonal-fractions stacked-fractions>.figures-parts=
truncate>=
text>align=left|center|right|justify|start|end;wrap=wrap|nowrap|balance|pretty;overflow=ellipsis|clip;size=base|${SHIRT}|micro|caption|small|body|title|heading|display|control|${LENGTH};color=.+
font>weight=thin|(?:extra)?(?:light|bold)|normal|medium|semibold|black|[[(](?:number|weight):.+|[[(](?![\\w-]+:).+;family=.+
font-stretch>(?:(?:ultra|extra|semi)-)?(?:condensed|expanded)|normal|${NUMBER}|${OWN}
list>place=inside|outside;=disc|decimal|none|${OWN}
align>baseline|top|middle|bottom|text-(?:top|bottom)|sub|super|${OWN}
whitespace>normal|nowrap|pre(?:-line|-wrap)?|break-spaces
wrap>break-word|anywhere|normal
hyphens>none|manual|auto
decoration>style=${LINE};size=${NUMBER}|from-font|auto|\\((?:position|percentage):.+|${LENGTH};color=.+
bg>attachment=fixed|local|scroll;${LAID};image=none|(?:linear|radial|conic)(?:-.+)?|[[(](?:image|url):.+|\\[(?:url|image|image-set|cross-fade|element|(?:repeating-)?(?:linear|radial|conic)-gradient)\\(.+;color=.+
bg-clip bg-origin mask-clip mask-origin>border|padding|content|text|fill|stroke|view
from via to>place=${NUMBER}|${LENGTH};color=.+
divide>x=x|x-(?:${NUMBER}|${LENGTH});y=y|y-(?:${NUMBER}|${LENGTH});x-back=x-reverse;y-back=y-reverse;style=${LINE};color=.+
space>x-back=x-reverse;y-back=y-reverse
border>style=${LINE};joined=collapse|separate
outline>style=${LINE};size=|${NUMBER}|${LENGTH};color=.+
ring inset-ring>inset=inset;size=|${NUMBER}|${LENGTH};color=.+
ring-offset>size=${NUMBER}|${LENGTH};color=.+
stroke>size=${NUMBER}|${LENGTH}|\\[(?:number:.+|[\\d.]+)];color=.+
shadow inset-shadow text-shadow drop-shadow>=|inner|none|${SHIRT}|card|well|float|\\((?![\\w-]+:).+|[[(]shadow:.+|\\[(?:inset_)?-?[\\d.]+[a-z]*_-?[\\d.]+.+;color=.+
accent caret placeholder fill scrollbar-thumb scrollbar-track cursor bg-blend mix-blend mask-type>.+
animate>none|spin|ping|pulse|bounce|${OWN}
@container>|normal|size|${OWN}
caption>top|bottom
transition>behavior=normal|discrete;=|all|colors|opacity|shadow|transform|none|${OWN}
ease>linear|initial|in|out|in-out|settle|move|drawer|spring|${OWN}
backface>hidden|visible
perspective>dramatic|near|normal|midrange|distant|none|${OWN}
perspective-origin origin>${PLACE}|${OWN}
transform>style=3d|flat;box=content|border|fill|stroke|view;=|none|gpu|cpu|${OWN}
scale>3d=3d
appearance pointer-events forced-color-adjust>none|auto
scheme>normal|(?:only-)?(?:light|dark)|light-dark
field-sizing>fixed|content
resize>|none|x|y
scroll>auto|smooth
scrollbar>auto|thin|none
scrollbar-gutter>auto|stable|both
select>none|text|all|auto
snap>align=start|end|center|align-none;stop=normal|always;strictness=mandatory|proximity;=none|x|y|both
touch>x=pan-(?:x|left|right);y=pan-(?:y|up|down);zoom=pinch-zoom;=auto|none|manipulation
contain>size=(?:inline-)?size;layout=layout;paint=paint;style=style;=none|content|strict|${OWN}
mask>composite=add|subtract|intersect|exclude;mode=alpha|luminance|match;shape=circle|ellipse;clip=no-clip;${LAID};image=none|${OWN}
mask-radial>size=(?:closest|farthest)-(?:side|corner);at=at-(?:${PLACE}|${OWN});=${OWN}
raised raised-fill well lifted floating-surface field-control frosted>.material=
press press-wide>.press=
focus-ring focus-ring-inset>.ring-focus=`;

/** What else is undone by the last word on something: all four sides by the whole, its line height by a size of text. */
const UNDOES = `overflow>overflow-x overflow-y
overscroll>overscroll-x overscroll-y
flex>basis grow shrink
gap>gap-x gap-y
place-content>.align-content justify
place-items>items justify-items
place-self>self justify-self
size>w h
text-size>leading
.figures>.figures-ordinal .figures-zero .figures-form .figures-width .figures-parts
.figures-ordinal .figures-zero .figures-form .figures-width .figures-parts>.figures
line-clamp>.display overflow
truncate>text-overflow overflow overflow-x overflow-y whitespace
sr>not-sr .position size w h p px py ps pe pbs pbe pt pr pb pl m mx my ms me mbs mbe mt mr mb ml overflow overflow-x overflow-y whitespace
not-sr>sr
border-spacing>border-spacing-x border-spacing-y
translate>translate-x translate-y translate-none
translate-none>translate translate-x translate-y translate-z translate-3d
translate-x translate-y translate-z translate-3d>translate-none
contain>contain-size contain-layout contain-paint contain-style
contain-size contain-layout contain-paint contain-style>contain
touch>touch-x touch-y touch-zoom
touch-x touch-y touch-zoom>touch`;

type Fit = [group: string, value: RegExp | string];
const rules = new Map<string, Fit[]>();
const undoes = new Map<string, string[]>();
const add = <T,>(map: Map<string, T[]>, key: string, ...more: T[]) => void map.set(key, [...(map.get(key) ?? []), ...more]);
const lines = (text: string, each: (names: string[], rest: string) => void) => {
  for (const line of text.split("\n")) {
    const at = line.indexOf(">");
    each(line.slice(0, at).split(" "), line.slice(at + 1));
  }
};

/** A box is set as a whole, along an axis or on one side: p, px, pt. */
const sided = (name: (side: string) => string, group: (side: string) => string, values: (group: string) => Fit[]) => {
  for (const side of " x y s e bs be t r b l".split(" ")) {
    add(rules, name(side), ...values(group(side)));
    const inner = { "": "x y s e bs be t r b l", x: "s e r l", y: "bs be t b" }[side];
    if (inner) add(undoes, group(side), ...inner.split(" ").map(group));
  }
};
const dashed = (prefix: string) => (side: string) => (side ? `${prefix}-${side}` : prefix);
for (const prefix of ["p", "m", "scroll-p", "scroll-m"]) sided((side) => prefix + side, (side) => prefix + side, (group) => [[group, SIZE]]);
sided(dashed("inset"), dashed("inset"), (group) => [[group, SIZE]]);
for (const [side, name] of Object.entries({ s: "start", e: "end", t: "top", r: "right", b: "bottom", l: "left" })) add(rules, name, [`inset-${side}`, SIZE]);
sided(dashed("border"), dashed("border-size"), (group) => [[group, `|${NUMBER}|${LENGTH}`]]);
for (const [side, inner] of Object.entries({ "": "s e t r b l ss se ee es tl tr br bl", s: "ss es", e: "se ee", t: "tl tr", r: "tr br", b: "br bl", l: "tl bl", ss: "", se: "", ee: "", es: "", tl: "", tr: "", br: "", bl: "" })) {
  const rounded = dashed("rounded");
  add(rules, rounded(side), [rounded(side), `|none|full|${SHIRT}|control|area|mark|item|float|card|dialog|well|${OWN}`]);
  if (inner) add(undoes, rounded(side), ...inner.split(" ").map(rounded));
}
for (const end of ["from", "to"]) {
  for (const side of ["linear", "radial", "conic", "x", "y", "t", "r", "b", "l"]) {
    const name = `mask-${side}-${end}`;
    add(rules, name, [`${name}-place`, `${NUMBER}|\\((?!color:).+|\\[(?!color:|${COLOR})(?:[\\w-]+:|[+-]?[\\d.]|[\\w-]+\\().+`], [name, ".+"]);
    const inner = { x: "rl", y: "tb" }[side];
    if (inner) for (const each of inner) for (const kind of ["", "-place"]) add(undoes, name + kind, `mask-${each}-${end}${kind}`);
  }
}
lines(RULES, (names, rest) => {
  for (const name of names)
    for (const part of rest.split(";")) {
      const [, own = "", value = part] = /^([\w.-]*)=(.*)$/.exec(part) ?? [];
      add(rules, name, [own[0] === "." ? own : own ? `${name}-${own}` : name, value]);
    }
});
sided(dashed("border"), dashed("border-color"), (group) => [[group, ".+"]]);
lines(UNDOES, (names, rest) => names.forEach((name) => add(undoes, name, ...rest.split(" "))));

/** What a name without its variants sets, or nothing when it isn't Tailwind's. */
function setBy(name: string): string | undefined {
  if (name[0] === "[") return name.slice(0, name.indexOf(":") + 1) || undefined;
  const start = name[0] === "-" ? 1 : 0;
  const bracket = name.search(/[[(]/);
  // The longest prefix first: bg-clip before bg. A dash in brackets is part of the value.
  for (let end = name.length; end > start; end = name.lastIndexOf("-", Math.min(end - 1, bracket < 0 ? end - 1 : bracket))) {
    const fits = rules.get(name.slice(start, end));
    if (!fits) continue;
    const value = name.slice(end + 1);
    for (const fit of fits) if ((fit[1] = typeof fit[1] === "string" ? new RegExp(`^(?:${fit[1]})$`) : fit[1]).test(value)) return fit[0];
  }
}

/** Variants whose place among the others matters. The rest can be in any order. */
const FIXED = /^(?:\[|\*|(?:after|backdrop|before|details-content|file|first-(?:letter|line)|marker|placeholder|selection)$)/;
function inOrder(variants: string[]) {
  const out: string[] = [];
  let loose: string[] = [];
  for (const variant of [...variants, ""]) {
    if (variant && !FIXED.test(variant)) loose.push(variant);
    else {
      out.push(...loose.sort(), variant);
      loose = [];
    }
  }
  return out.join(":");
}

/** What a class settles, and what else it undoes, under the same variants. The same names come back all the time, so each is read once. */
const read = new Map<string, string[] | null>();
function settles(name: string): string[] | null {
  // hover:bg-ink/50! is a variant, a name, how much of it, and a mark that says it matters most.
  const variants: string[] = [];
  let [from, depth, slash] = [0, 0, 0];
  for (let at = 0; at < name.length; at++) {
    const letter = name[at];
    if (letter === "[" || letter === "(") depth++;
    else if (letter === "]" || letter === ")") depth--;
    else if (!depth && letter === ":") {
      variants.push(name.slice(from, at));
      from = at + 1;
    } else if (!depth && letter === "/") slash = at;
  }
  let [start, end] = [from, name.length];
  const most = name[end - 1] === "!" || name[start] === "!";
  if (name[end - 1] === "!") end--;
  else if (most) start++;
  const what = (slash > start && setBy(name.slice(start, slash))) || setBy(name.slice(start, end));
  if (!what) return null;
  const under = (variants.length > 1 ? inOrder(variants) : variants.length ? `${variants[0]}:` : "") + (most ? "!" : "");
  return [what, ...(undoes.get(what) ?? [])].map((each) => under + each);
}

export function merge(names: string): string {
  const taken = new Set<string>();
  const list = names.split(/\s+/);
  let kept = "";
  for (let index = list.length - 1; index >= 0; index--) {
    const name = list[index];
    if (!name) continue;
    let settled = read.get(name);
    if (settled === undefined) {
      if (read.size > 4000) read.clear();
      read.set(name, (settled = settles(name)));
    }
    if (settled) {
      if (taken.has(settled[0])) continue;
      for (const each of settled) taken.add(each);
    }
    kept = kept ? `${name} ${kept}` : name;
  }
  return kept;
}
