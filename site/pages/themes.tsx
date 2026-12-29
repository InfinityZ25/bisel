import { Button, Card, CopyButton, Disclosure, Field, IconButton, Input, Notice, Popover, Segmented, Slider, Switch, Tabs, accentFromHex, cn, defaultTheme, edgeOf, edges, harmonies, highlightClash, oklchToHex, randomTheme, readThemeCode, themeCode, themeCss, themeStyle, toast, type EdgeName, type Harmony, type Theme } from "@bisel/react";
import { ArrowUpRight, FlipHorizontal2, Link2, Lock, LockOpen, Redo2, Share2, Shuffle, Undo2 } from "lucide-react";
import { memo, useDeferredValue, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { looks, type Look } from "../looks.js";
import { HarmonyTiles, Tiles, rules, snug } from "../parts/harmony.js";
import { Language } from "../parts/language.js";
import { CopyPrompt } from "../parts/prompt.js";
import { ThemePreview, useOuting } from "../parts/theme-preview.js";
import { CastTiles, MaterialTiles, MotionTiles, Sun, some, sunName } from "../parts/theme-tiles.js";
import { Wheel, WheelMark, around, hueName, turnOf } from "../parts/wheel.js";
import { Link, url } from "../router.js";
import { samples } from "../samples.js";
import { changeTheme, keepSent, travel, tryOn, useSite } from "../theme.js";

/** What can be kept while the rest is shuffled. */
const parts = {
  main: ["hue", "chroma"],
  harmony: ["highlight", "third"],
  page: ["paper", "tint", "light", "dark"],
  edge: ["line", "shine", "shadow", "width", "hard"],
  light: ["cast", "sun", "glow"],
  material: ["material", "blur"],
  shape: ["shape", "round", "size", "font"],
  motion: ["motion"],
} as const satisfies Record<string, (keyof Theme)[]>;
type Part = keyof typeof parts;

/** How often a shuffle lands on a loud one. */
const daring = { quiet: 0, mixed: 0.5, loud: 1 };
type Daring = keyof typeof daring;

const edgeNames: Record<EdgeName, string> = { bevel: "Bevel", fine: "Fine", soft: "Soft", deep: "Deep", ink: "Ink" };

export function Themes() {
  const { theme, sent, past, future } = useSite();
  // Once, on arriving: from then on it's the address that follows the theme.
  useEffect(() => {
    const linked = location.search.includes("theme=") && readThemeCode(location.search);
    if (linked) tryOn(linked);
  }, []);
  useAddress(theme, sent);

  const [dare, setDare] = useState<Daring>("mixed");
  const [kept, setKept] = useState<ReadonlySet<Part>>(new Set());
  const lock = (part: Part, what: string) => {
    const on = kept.has(part);
    return (
      <IconButton
        size="xs"
        label={on ? `Shuffle ${what} too` : `Keep ${what} when shuffling`}
        aria-pressed={on}
        className={cn(on && "text-accent-ink")}
        onClick={() => setKept((now) => new Set(on ? [...now].filter((each) => each !== part) : [...now, part]))}
      >
        {on ? <Lock aria-hidden /> : <LockOpen aria-hidden />}
      </IconButton>
    );
  };
  const shuffle = () => {
    const keep = Object.fromEntries([...kept].flatMap((part) => parts[part].map((key) => [key, theme[key]]))) as Partial<Theme>;
    changeTheme(randomTheme(keep, { bold: daring[dare] }), { melt: true });
  };
  const how = <Segmented size="sm" full label="How loud a shuffle can be" value={dare} onValueChange={setDare} options={[{ value: "quiet", label: "Quiet" }, { value: "mixed", label: "Mixed" }, { value: "loud", label: "Loud" }]} />;
  useUndoKeys();
  const code = themeCode(theme);
  // What's further down can be a frame behind a drag. What's under the hand can't.
  const settled = useDeferredValue(theme);

  return (
    <div className="mx-auto max-w-7xl page-x pt-10 sm:pt-12">
      <h1 className="text-[2.25rem] leading-tight font-semibold tracking-[-0.03em] text-ink">Themes</h1>
      <p className="mt-1.5 max-w-2xl text-title text-pretty text-ink-2">Pick one colour and turn the wheel for the rest. A theme keeps the angles, so when you change the colour everything else stays in proportion. This whole site wears what you make.</p>

      <div className="themes mt-6">
        <div className="themes-bar floating-surface rounded-card p-2.5">
          <div className="layered flex flex-wrap items-center gap-2 max-[22.5rem]:gap-1">
            <Button variant="primary" icon={<Shuffle aria-hidden />} onClick={shuffle}>Shuffle</Button>
            <span className="w-52 max-sm:hidden">{how}</span>
            <IconButton variant="secondary" label="Undo" disabled={!past.length} onClick={() => travel("back")}><Undo2 aria-hidden /></IconButton>
            <IconButton variant="secondary" label="Redo" disabled={!future.length} onClick={() => travel("on")}><Redo2 aria-hidden /></IconButton>
            <span className="ms-auto flex min-w-0 items-center gap-1 max-lg:hidden">
              <span data-code className="font-mono text-body font-medium tracking-wide text-ink">{code}</span>
              <CopyButton value={code} label="Copy the code" />
            </span>
            <CopyPrompt brief id="theme" about="Make my app look like this" fill={(text) => dressed(text, theme)} className="max-lg:ms-auto max-sm:hidden" />
            <Share theme={theme} className="max-sm:ms-auto" />
          </div>
          {sent && (
            <Notice tone="accent" className="mt-2.5" action={<span className="flex gap-2"><Button size="sm" variant="primary" onClick={() => { keepSent(); toast("It’s yours now", { tone: "good" }); }}>Keep it</Button><Button size="sm" onClick={() => travel("back")}>Back to mine</Button></span>}>
              You’re trying on the theme from the link
            </Notice>
          )}
        </div>

        <div className="themes-colour grid content-start gap-4">
          <Field label="A shuffle can be" className="sm:hidden">{how}</Field>
          <Colour theme={theme} main={lock("main", "the main colour")} harmony={lock("harmony", "the harmony")} />
        </div>

        <div className="themes-stage">
          <div className="lg:layered"><Previews /></div>
        </div>

        <div className="themes-rest grid content-start gap-4">
          <Page theme={theme} lock={lock("page", "the page")} />
          <Edge theme={theme} lock={lock("edge", "the edge")} />
          <Light theme={theme} lock={lock("light", "the light")} />
          <Material theme={theme} lock={lock("material", "the material")} />
          <Shape theme={theme} lock={lock("shape", "the shape")} />
          <Motion theme={theme} lock={lock("motion", "the motion")} />
          {/* Where there's room it's behind the palette at the top of every page. */}
          <Card className="grid gap-3 sm:hidden"><Language /></Card>
        </div>
      </div>

      <Start code={themeCode(settled)} />
      <OnASite code={themeCode(settled)} />
      <Rule theme={settled} />
      <Use theme={settled} />
    </div>
  );
}

/** They wear the page's theme through the stylesheet, so a new one is nothing for React to do. */
const Previews = memo(function Previews() {
  const outing = useOuting();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <ThemePreview mode="light" outing={outing} />
      <ThemePreview mode="dark" outing={outing} />
    </div>
  );
});

/** The address is the theme, so a reload, a bookmark or a copied address all bring it back. */
function useAddress(theme: Theme, sent: boolean) {
  useEffect(() => {
    if (sent) return;
    // Browsers only allow so many changes of address a minute, and a drag makes hundreds.
    const timer = setTimeout(() => {
      const code = themeCode(theme);
      const search = code === themeCode(defaultTheme) ? "" : `?theme=${code}`;
      if (search !== location.search) history.replaceState(history.state, "", location.pathname + search + location.hash);
    }, 400);
    return () => clearTimeout(timer);
  }, [theme, sent]);
}

function useUndoKeys() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "z" || (event.target as Element).closest?.("input:not([type=range], [type=radio], [type=checkbox]), textarea, [contenteditable]")) return;
      event.preventDefault();
      travel(event.shiftKey ? "on" : "back");
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
}

const Heading = ({ children, lock }: { children: ReactNode; lock?: ReactNode }) => <div className="flex min-h-7 items-center justify-between gap-2"><h2 className="text-title font-semibold text-ink">{children}</h2>{lock}</div>;

/** A card further down. Out of sight it isn't worked out, and a colour being dragged is dear enough without it. Until then it's taken to be so tall, in rems: the nearer that is, the less the page moves under whoever jumps down it. */
const Later = ({ tall, children }: { tall: number; children: ReactNode }) => <Card className="[content-visibility:auto]" style={{ containIntrinsicSize: `auto ${tall}rem` }}>{children}</Card>;
/** The same for a part of the page, which says how tall in its classes, as that goes by how wide it is. What's in it throws its shadow past the edge. */
const Part = ({ id, className, children }: { id: string; className: string; children: ReactNode }) => (
  <section aria-labelledby={id} className={cn("[overflow-clip-margin:5rem] supports-[overflow-clip-margin:5rem]:[content-visibility:auto]", className)}>{children}</section>
);

/** A slider with its name and where it is. */
function Amount({ label, say, value, onChange, ...props }: { label: string; say: string; value: number; onChange: (value: number) => void; min?: number; max: number; step: number; origin?: number; track?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <div>
      <div className="flex justify-between gap-3 text-small"><label htmlFor={id} className={cn("font-medium", props.disabled ? "text-ink-3" : "text-ink-2")}>{label}</label><output htmlFor={id} className="shrink-0 text-ink-3 tabular-nums">{say}</output></div>
      <Slider id={id} value={value} onValueChange={onChange} aria-valuetext={say} {...props} />
    </div>
  );
}

const paint = (theme: Theme) => ({
  main: oklchToHex(0.52, theme.chroma, theme.hue),
  highlight: oklchToHex(0.622, theme.chroma * 1.1, theme.hue + theme.highlight),
  third: oklchToHex(0.4, theme.chroma * 0.9, theme.hue + theme.third),
});
const signed = (turn: number) => (turn > 0 ? `+${turn}°` : turn < 0 ? `−${-turn}°` : "0°");

function Colour({ theme, main, harmony }: { theme: Theme; main: ReactNode; harmony: ReactNode }) {
  const colours = paint(theme);
  const [typed, setTyped] = useState<string | null>(null);
  const clash = highlightClash(theme);
  const wrongMain = highlightClash({ ...theme, highlight: 0 }) === "bad";
  const row = (id: "highlight" | "third", name: string) => (
    <li className="flex items-center gap-2.5">
      <span aria-hidden className={cn("size-3.5 shrink-0 rounded-full", id === "highlight" ? "bg-highlight" : "bg-third")} />
      <span className="flex-1 font-medium text-ink">{name}</span>
      <span className="text-ink-3 tabular-nums">{signed(turnOf(theme[id]))}</span>
      <span className="w-17 text-end font-mono text-caption text-ink-2">{colours[id]}</span>
      <CopyButton size="xs" value={colours[id]} label={`Copy the ${name.toLowerCase()}`} />
    </li>
  );
  return (
    <Card>
      <Heading lock={main}>Main colour</Heading>
      <Wheel theme={theme} onChange={(change, step) => changeTheme(change, { step })} className="mx-auto mt-3 w-full max-w-72" />
      <div className="mt-5 grid gap-3.5">
        <Field label="From a brand colour" error={typed && typed.length >= 7 && !readHex(typed) ? "Six digits, like #0f766e." : undefined}>
          <Input
            spellCheck={false}
            autoComplete="off"
            className="font-mono"
            value={typed ?? colours.main}
            onChange={(event) => {
              const text = event.target.value;
              setTyped(text);
              const read = readHex(text);
              if (read) changeTheme(read, { step: "hex" });
            }}
            onBlur={() => setTyped(null)}
            prefix={<span aria-hidden className="size-4 rounded-full bg-accent" />}
            suffix={<CopyButton size="xs" value={colours.main} label="Copy the main colour" />}
          />
        </Field>
        <Amount label="Strength" say={theme.chroma === 0 ? "Grey" : theme.chroma.toFixed(3).replace(/0$/, "")} max={0.14} step={0.005} value={theme.chroma} onChange={(chroma) => changeTheme({ chroma }, { step: "chroma" })} />
      </div>
      <div className="mt-4 border-t border-line pt-4">
        <Heading lock={harmony}>What goes with it</Heading>
        <HarmonyTiles theme={theme} className="mt-2" />
        <ul className="mt-3 grid gap-0.5 text-small">
          {row("highlight", "Highlight")}
          {row("third", "Third")}
        </ul>
        {(clash || wrongMain) && (
          <Notice tone="warn" className="mt-3" action={clash ? <Button size="sm" onClick={() => changeTheme({ highlight: clearTurn(theme) }, { melt: true })}>Turn it clear</Button> : undefined}>
            {clash ? { bad: "The highlight is close to the red that means wrong", warn: "The highlight is close to the amber that warns", good: "The highlight is close to the green that means done" }[clash] : "The main colour is close to the red that means wrong"}
          </Notice>
        )}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <Disclosure title="Fine-tune the angles" className="min-w-0 flex-1 text-small">
            <div className="grid gap-2 pt-1 pb-1">
              <Amount label="Highlight" say={signed(turnOf(theme.highlight))} min={-180} max={180} step={5} origin={0} value={turnOf(theme.highlight)} onChange={(turn) => changeTheme({ highlight: around(turn) }, { step: "highlight" })} />
              <Amount label="Third" say={signed(turnOf(theme.third))} min={-180} max={180} step={5} origin={0} value={turnOf(theme.third)} onChange={(turn) => changeTheme({ third: around(turn) }, { step: "third" })} />
              <Button size="sm" className="justify-self-start" icon={<FlipHorizontal2 aria-hidden />} disabled={turnOf(theme.highlight) % 180 === 0 && turnOf(theme.third) % 180 === 0} onClick={() => changeTheme({ highlight: around(-theme.highlight), third: around(-theme.third) }, { melt: true })}>The other way round</Button>
            </div>
          </Disclosure>
        </div>
      </div>
    </Card>
  );
}

function readHex(text: string) {
  try {
    return accentFromHex(text.trim());
  } catch {
    return null;
  }
}
/** The nearest angle at which the highlight isn't taken for something else. */
function clearTurn(theme: Theme) {
  for (let away = 5; away < 180; away += 5) for (const way of [1, -1]) if (!highlightClash({ ...theme, highlight: theme.highlight + away * way })) return around(theme.highlight + away * way);
  return theme.highlight;
}

const lightNames = ["White", "Paper", "Shaded", "Deep"];
const darkNames = ["Black", "Ink", "Charcoal", "Slate", "Dusk"];

function Page({ theme, lock }: { theme: Theme; lock: ReactNode }) {
  return (
    <Later tall={19}>
      <Heading lock={lock}>The page</Heading>
      <div className="mt-2 grid gap-3">
        <Amount label="In light" say={lightNames[Math.round(theme.light)]} max={3} step={0.25} value={theme.light} onChange={(light) => changeTheme({ light }, { step: "light" })} track="linear-gradient(to right, oklch(1 0 0), oklch(0.91 calc(0.0041 * var(--bisel-tint)) var(--bisel-paper-hue)))" />
        <Amount label="In dark" say={darkNames[Math.round(theme.dark * 2)]} max={2} step={0.25} value={theme.dark} onChange={(dark) => changeTheme({ dark }, { step: "dark" })} track="linear-gradient(to right, oklch(0 0 0), oklch(0.27 calc(0.005 * var(--bisel-tint)) var(--bisel-dusk-hue)))" />
        <Field label="Tinted with">
          <Segmented full size="sm" className={snug} label="Tinted with" value={theme.paper} onValueChange={(paper) => changeTheme(paper !== "own" && theme.tint < 1.5 ? { paper, tint: 2.5 } : { paper }, { melt: true })} options={[{ value: "own", label: "Paper" }, { value: "main", label: "Main" }, { value: "highlight", label: "Highlight" }, { value: "third", label: "Third" }]} />
        </Field>
        <Amount label="How much" say={theme.tint === 0 ? "None" : `${theme.tint}×`} max={6} step={0.25} value={theme.tint} onChange={(tint) => changeTheme({ tint }, { step: "tint" })} />
      </div>
    </Later>
  );
}

const cuts = (Object.keys(edges) as EdgeName[]).map((name) => ({ value: name, name: edgeNames[name], face: <span aria-hidden className="bisel-theme grid px-1 py-0.5" style={some(edges[name], "edge")}><span className="raised h-7 w-11 rounded-control bg-control" /></span> }));

function Edge({ theme, lock }: { theme: Theme; lock: ReactNode }) {
  return (
    <Later tall={14.8}>
      <Heading lock={lock}>The edge</Heading>
      <p className="mt-0.5 text-small text-ink-2">What you can press has one, and nothing else does. This is how it’s cut.</p>
      <Tiles label="Edge" className="mt-3 grid-cols-5" value={edgeOf(theme)} onChange={(name) => changeTheme(edges[name], { melt: true })} options={cuts} />
      <Disclosure title="Cut your own" className="mt-2 text-small">
        <div className="grid gap-3 pt-1 pb-1">
          <Amount label="Line" say={theme.line > 1 ? `${Math.round((theme.line - 1) * 100)}% ink` : `${Math.round(theme.line * 100)}%`} min={0.4} max={2} step={0.2} value={theme.line} onChange={(line) => changeTheme({ line }, { step: "line" })} />
          <Amount label="Light along the top" say={`${Math.round(theme.shine * 100)}%`} max={2} step={0.25} value={theme.shine} onChange={(shine) => changeTheme({ shine }, { step: "shine" })} />
          <Amount label="Shadow" say={`${Math.round(theme.shadow * 100)}%`} max={2} step={0.25} value={theme.shadow} onChange={(shadow) => changeTheme({ shadow }, { step: "shadow" })} />
          <Field label="Width"><Segmented full size="sm" label="Width" value={String(theme.width)} onValueChange={(width) => changeTheme({ width: Number(width) })} options={[{ value: "1", label: "1 px" }, { value: "1.5", label: "1.5 px" }, { value: "2", label: "2 px" }]} /></Field>
          <Switch label="A solid step" description="No blur under what’s pressed, like a stamp." checked={theme.hard} onCheckedChange={(hard) => changeTheme({ hard })} />
        </div>
      </Disclosure>
    </Later>
  );
}

const glowNames = ["None", "A touch", "Lamps", "Bright", "Blazing"];

function Light({ theme, lock }: { theme: Theme; lock: ReactNode }) {
  return (
    <Later tall={37.5}>
      <Heading lock={lock}>The light</Heading>
      <p className="mt-0.5 text-small text-ink-2">One light for the whole page. Move it, and every shadow and every bright edge goes with it.</p>
      <div className="mt-3"><Sun theme={theme} /></div>
      <p className="mt-2 flex justify-between gap-3 text-small"><span className="font-medium text-ink-2">Where it stands</span><span className="text-ink-3">{sunName(theme.sun)}</span></p>
      <h3 className="mt-4 text-small font-medium text-ink-2">How shadows fall</h3>
      <div className="mt-1.5"><CastTiles theme={theme} /></div>
      <div className="mt-3"><Amount label="Glow from what’s lit" say={theme.glow === 0 ? "None" : `${glowNames[Math.ceil(theme.glow * 2)]}, ${theme.glow}×`} max={2} step={0.25} value={theme.glow} onChange={(glow) => changeTheme({ glow }, { step: "glow" })} /></div>
    </Later>
  );
}

function Material({ theme, lock }: { theme: Theme; lock: ReactNode }) {
  return (
    <Later tall={34}>
      <Heading lock={lock}>The material</Heading>
      <p className="mt-0.5 text-small text-ink-2">What cards, bars and everything that floats is made of. Words on it stay readable over anything.</p>
      <div className="mt-3"><MaterialTiles theme={theme} /></div>
      <div className="mt-3"><Amount label="Blur behind it" disabled={theme.material === "solid"} say={theme.material === "solid" ? "Nothing shows through" : theme.blur === 0 ? "None" : `${Math.round(theme.blur * 100)}%`} max={2} step={0.25} value={theme.blur} onChange={(blur) => changeTheme({ blur }, { step: "blur" })} /></div>
    </Later>
  );
}

function Motion({ theme, lock }: { theme: Theme; lock: ReactNode }) {
  return (
    <Later tall={15.5}>
      <Heading lock={lock}>The motion</Heading>
      <p className="mt-0.5 text-small text-ink-2">How things arrive, how deep a press goes, and how it comes back.</p>
      <div className="mt-3"><MotionTiles theme={theme} /></div>
    </Later>
  );
}

function Shape({ theme, lock }: { theme: Theme; lock: ReactNode }) {
  return (
    <Later tall={22.8}>
      <Heading lock={lock}>Shape and letters</Heading>
      <div className="mt-2 grid gap-3">
        <Field label="Ends of buttons and fields"><Segmented full size="sm" className={snug} label="Ends" value={theme.shape} onValueChange={(shape) => changeTheme({ shape })} options={[{ value: "pill", label: "Pill" }, { value: "soft", label: "Soft" }, { value: "square", label: "Square" }, { value: "sharp", label: "Sharp" }]} /></Field>
        <Amount label="Corners of cards and menus" say={theme.round === 0 ? "Sharp" : `${Math.round(theme.round * 14)} px`} max={1.6} step={0.2} value={theme.round} onChange={(round) => changeTheme({ round }, { step: "round" })} />
        <Field label="Size of controls"><Segmented full size="sm" label="Size" value={theme.size} onValueChange={(size) => changeTheme({ size })} options={[{ value: "compact", label: "Compact" }, { value: "normal", label: "Normal" }, { value: "roomy", label: "Roomy" }]} /></Field>
        <div>
          <p className="text-small font-medium text-ink-2">Letters</p>
          <Tiles label="Letters" className="mt-1.5 grid-cols-5" value={theme.font} onChange={(font) => changeTheme({ font })} options={([["geist", "Geist"], ["system", "System"], ["rounded", "Round"], ["serif", "Serif"], ["mono", "Mono"]] as const).map(([value, name]) => ({ value, name, face: <span aria-hidden style={{ fontFamily: value === "geist" ? '"Geist Variable", sans-serif' : themeStyle({ font: value })["--bisel-font" as keyof CSSProperties] as string }} className="block text-heading leading-7 font-medium">Ag</span> }))} />
        </div>
      </div>
    </Later>
  );
}

const linkTo = (code: string) => `${location.origin}${url("/themes")}?theme=${code}`;

function Share({ theme, className }: { theme: Theme; className?: string }) {
  const code = themeCode(theme);
  const [pasted, setPasted] = useState("");
  const [wrong, setWrong] = useState(false);
  return (
    <span className={cn("flex", className)}>
      <Popover label="Share" align="end" className="w-80" trigger={<Button aria-label="Share" icon={<Share2 aria-hidden />} className="max-[22.5rem]:w-control-md max-[22.5rem]:px-0"><span className="max-[22.5rem]:hidden">Share</span></Button>}>
        {({ close }) => (
          <div className="grid gap-4">
            <Field label="This theme"><Input readOnly value={code} className="font-mono" suffix={<CopyButton size="xs" value={code} label="Copy the code" />} onFocus={(event) => event.target.select()} /></Field>
            <Button icon={<Link2 aria-hidden />} onClick={() => navigator.clipboard.writeText(linkTo(code)).then(() => (close(), toast("Link copied", { tone: "good" })), () => toast("The browser didn’t allow it", { tone: "bad" }))}>Copy a link to it</Button>
            <div className="border-t border-line pt-4">
              <Field label="Got a code?" error={wrong ? "That isn’t a whole code. It has fifteen letters and figures, or twenty." : undefined}>
                <Input
                  spellCheck={false}
                  autoComplete="off"
                  placeholder="46Z0T-0H259-51T2X"
                  className="font-mono"
                  value={pasted}
                  onChange={(event) => {
                    const text = event.target.value;
                    const read = readThemeCode(text);
                    setPasted(read ? "" : text);
                    setWrong(false);
                    if (!read) return;
                    changeTheme(read, { melt: true });
                    close();
                  }}
                  onBlur={() => setWrong(pasted.trim() !== "")}
                  onKeyDown={(event) => event.key === "Enter" && setWrong(pasted.trim() !== "")}
                />
              </Field>
            </div>
          </div>
        )}
      </Popover>
    </span>
  );
}

/** The prompt that puts a theme on an app, with this one in it. */
const dressed = (text: string, theme: Theme) => import("../prompts/look.js").then(({ fillTheme }) => fillTheme(text, theme));

const Big = ({ id, title, prompt, children }: { id: string; title: string; prompt?: ReactNode; children?: ReactNode }) => (
  <>
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3"><h2 id={id} className="text-[1.75rem] leading-tight font-semibold tracking-[-0.025em] text-balance text-ink">{title}</h2>{prompt}</div>
    {children && <p className="mt-2 max-w-2xl text-body text-pretty text-ink-2 sm:text-title">{children}</p>}
  </>
);

/**
 * A picture of a look. Once it's drawn, every part is told the colours it got,
 * and the theme is taken off: fourteen themes, each worked out again whenever the
 * page's own moves, would be most of the work of dragging a colour.
 */
function Still({ look, children }: { look: Theme; children: (mode: "light" | "dark", drawn: boolean) => ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [drawn, setDrawn] = useState(false);
  useLayoutEffect(() => {
    if (drawn) return;
    const all = [...ref.current!.querySelectorAll<HTMLElement>("span")];
    const got = all.map((each) => {
      const { color, colorScheme, backgroundColor, backgroundImage, boxShadow, borderRadius, fontFamily } = getComputedStyle(each);
      return { color, colorScheme, backgroundColor, backgroundImage, boxShadow, borderRadius, fontFamily };
    });
    all.forEach((each, index) => Object.assign(each.style, got[index]));
    setDrawn(true);
  }, [drawn]);
  return <span ref={ref} aria-hidden className={cn("grid grid-cols-2", !drawn && "bisel-theme")} style={drawn ? undefined : themeStyle(look)}>{children("light", drawn)}{children("dark", drawn)}</span>;
}

const Start = memo(function Start({ code }: { code: string }) {
  return (
    <Part id="start" className="mt-20 [contain-intrinsic-size:auto_101rem] lg:[contain-intrinsic-size:auto_61rem]">
      <Big id="start" title="Start from one of these">Then drag the main colour. The paper, the highlight and the third come along.</Big>
      <Looks code={code} all={looks.filter(({ loud }) => !loud)} className="lg:grid-cols-4" />
      <h3 className="mt-10 text-heading font-semibold text-ink">Or from something louder</h3>
      <p className="mt-1 max-w-2xl text-body text-pretty text-ink-2">Each is one idea taken all the way: a material, a light, a way of moving. Good for one kind of place, and wrong for most.</p>
      <Looks code={code} all={looks.filter(({ loud }) => loud)} className="lg:grid-cols-3" />
    </Part>
  );
});

function Looks({ code, all, className }: { code: string; all: Look[]; className: string }) {
  return (
    <ul className={cn("mt-6 grid grid-cols-2 gap-3 sm:gap-4", className)}>
      {all.map((look) => {
        const on = themeCode(look.theme) === code;
        return (
          <li key={look.name} className="grid min-w-0">
            <button type="button" aria-pressed={on} onClick={() => changeTheme(look.theme, { melt: true })} className={cn("edge press-wide focus-ring grid w-full cursor-pointer grid-cols-[minmax(0,1fr)] content-start overflow-clip rounded-card text-start lifted", on && "shadow-[0_0_0_2px_var(--bisel-accent),var(--bisel-shadow-card)]")}>
              <Still look={look.theme}>
                {(mode, drawn) => (
                  <span data-appearance={drawn ? undefined : mode} className="scene grid gap-2.5 overflow-clip bg-canvas p-3">
                    <span className="grid gap-1.5 rounded-card p-2.5 lifted">
                      <span className="text-small leading-none font-semibold text-ink">Aa</span>
                      <span className="h-1 w-9 rounded-full bg-line-strong" />
                      <span className="mt-0.5 flex gap-1"><span className="size-2.5 rounded-full bg-accent" /><span className="size-2.5 rounded-full bg-highlight" /><span className="size-2.5 rounded-full bg-third" /></span>
                    </span>
                    <span className="flex gap-1.5"><span className="raised-fill h-5 flex-1 rounded-control" /><span className="raised h-5 flex-1 rounded-control" /></span>
                  </span>
                )}
              </Still>
              <span className="block border-t border-line px-3.5 py-2.5"><span className="block text-body font-semibold text-ink">{look.name}</span><span className="line-clamp-2 text-small text-balance text-ink-3">{look.about}</span></span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const OnASite = memo(function OnASite({ code }: { code: string }) {
  return (
    <Part id="whole" className="mt-16 [contain-intrinsic-size:auto_24rem] sm:[contain-intrinsic-size:auto_12rem]">
      <Big id="whole" title="See it on a whole site">The samples have looks of their own. Open one in yours.</Big>
      <ul className="mt-5 flex flex-wrap gap-2">
        {samples.map((sample) => <li key={sample.slug}><Link href={`/samples/${sample.slug}?theme=${code}`} className="press focus-ring raised flex h-control-md items-center gap-1.5 rounded-control ps-3.5 pe-3 text-small font-medium text-ink hover:bg-control-hover">{sample.kind}<ArrowUpRight aria-hidden className="size-3.5 text-ink-3" /></Link></li>)}
      </ul>
    </Part>
  );
});

const Rule = memo(function Rule({ theme }: { theme: Theme }) {
  return (
    <Part id="rule" className="mt-20 [contain-intrinsic-size:auto_88rem] sm:[contain-intrinsic-size:auto_53rem] lg:[contain-intrinsic-size:auto_40rem]">
      <Big id="rule" title="The rule: pick a colour, then turn">Designers choose colours by angles. Put them round a wheel, pick one, turn a set number of degrees, and what you land on goes with it. Bisel saves the angles and works out the colours, so any main colour will do.</Big>
      <ul className="mt-7 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
        {(Object.keys(rules) as Harmony[]).map((name) => (
          <li key={name} className="flex items-start gap-3.5">
            <WheelMark turns={harmonies[name]} hue={theme.hue} className="mt-0.5 shrink-0" />
            <div><h3 className="text-body font-semibold text-ink">{rules[name].name} <span className="font-normal text-ink-3">{rules[name].turn}</span></h3><p className="mt-0.5 text-small text-pretty text-ink-2">{rules[name].gives}</p></div>
          </li>
        ))}
      </ul>

      <h3 className="mt-12 text-heading font-semibold text-ink">Sixty, thirty, ten</h3>
      <div role="img" aria-label="A bar: sixty per cent page, thirty per cent ink and lines, ten per cent colour, most of it the main one" className="mt-4 flex h-20 overflow-clip rounded-card shadow-card">
        <span className="w-[60%] bg-canvas" /><span className="w-[14%] bg-well" /><span className="w-[6%] bg-line-strong" /><span className="w-[10%] bg-ink" /><span className="w-[7%] bg-accent" /><span className="w-[2%] bg-highlight" /><span className="flex-1 bg-third" />
      </div>
      <div aria-hidden className="mt-2 flex text-small text-ink-3"><span className="w-[60%]">60% page</span><span className="w-[30%]">30% ink<span className="max-sm:hidden"> and lines</span></span><span className="flex-1">10%</span></div>
      <div className="mt-5 grid gap-x-8 gap-y-6 text-body text-pretty text-ink-2 sm:grid-cols-3">
        <p><strong className="font-semibold text-ink">Colour is the tenth part.</strong> Most of a screen is page, then ink and lines. The main colour is for what you press and what’s chosen. The highlight says look here: a match, something new, a second line on a chart. It’s never a button.</p>
        <p><strong className="font-semibold text-ink">Some things don’t turn.</strong> How light each colour is stays fixed, so words pass 4.5:1 on every page you can make here. Red, amber and green keep their meaning whatever the theme.</p>
        <p><strong className="font-semibold text-ink">It isn’t the painter’s wheel.</strong> There, red faces green. This one is OKLCH, where equal steps look equally far apart, and red faces cyan. Same angles, slightly different pairs. Yours is {hueName(theme.hue)}, facing {hueName(theme.hue + 180)}.</p>
      </div>
    </Part>
  );
});

const Use = memo(function Use({ theme }: { theme: Theme }) {
  const code = themeCode(theme);
  const css = themeCss(theme);
  const react = `import { themeStyle } from "@bisel/react";\n\n<html style={themeStyle("${code}")}>`;
  const [way, setWay] = useState<"css" | "react">("css");
  const block = (text: string) => <div className="flex items-start rounded-card lifted"><pre tabIndex={0} className="focus-ring-inset min-w-0 flex-1 overflow-x-auto rounded-card px-5 py-4 font-mono text-small text-ink-2">{text.trimEnd()}</pre><CopyButton value={text} label="Copy it" size="sm" className="m-2" /></div>;
  return (
    <Part id="use" className="mt-20 [contain-intrinsic-size:auto_56rem]">
      <Big id="use" title="Use it in your app" prompt={<CopyPrompt id="theme" about="Make my app look like this" fill={(text) => dressed(text, theme)} />}>In your stylesheet nothing runs in the browser. In React the code is enough, and it can come from wherever you keep it.</Big>
      <Tabs label="How" className="mt-5" value={way} onValueChange={setWay} items={[{ value: "css", label: "CSS", content: block(css) }, { value: "react", label: "React", content: block(react) }]} />
    </Part>
  );
});
