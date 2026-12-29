import { accentFromHex, addDays, animateSpring, appearanceScript, arm, audio, aurora, Backdrop, beneath, BiselProvider, burst, Button, buttonClass, canTouch, carryLamp, celebrate, city, cn, collect, columns, contrast, createLink, createPose, createSpring, defaultFeel, defaultTheme, deny, Distribution, drawSound, edgeOf, edges, ember, en, es, everyFrame, feelOf, field, type FloatingOptions, focusByHand, fold, followPress, formatAmount, formatBytes, formatCompact, formatDate, formatRange, getAppearance, getFeel, getSoundKit, glideMoved, glowScreen, harmonies, harmonyOf, highlightClash, holdCursor, hum, initials, jolt, keyboardInitiated, kindColor, lampColor, land, launch, layAbove, lendAppearance, moment, morph, moveLamp, oklchToHex, onSize, paper, parseAmount, parseDate, prefersReducedMotion, project, rain, rampStyle, randomTheme, readThemeCode, refuse, ripple, rubberband, setAppearance, setFeel, setSoundKit, shake, shakeScreen, shine, silk, sound, splitISO, springEasing, stars, still, swallowClick, tagColorFor, tagColors, themeCode, themeCss, themeStyle, thump, TimeChart, toneRgb, topo, touch, underLamp, unrubberband, useAppearance, useBisel, useChartLink, useComings, useCrossfilter, useFeel, useField, useFieldGroup, useFloating, useFormPending, useFormReset, useNarrowed, useRange, useRelease, useSettings, useToday, velocityTracker, water, weekday } from "@bisel/react";
import { useEffect, useRef, useState, type InputHTMLAttributes } from "react";

import { save } from "./handlers.js";

const element = null as unknown as HTMLElement;
const runs = { distance: Float32Array.of(5, 10.2, 21.1, 8, 12.4), minutes: Float32Array.of(26, 54, 118, 41, 66) };

export const examples = {
  // A theme.
  themeStyle: () => <div className="bisel-theme" style={themeStyle({ hue: 155, shape: "soft" })}><Button variant="primary">In another colour</Button></div>,
  themeCss: () => themeCss({ hue: 155, chroma: 0.1, shape: "soft" }),
  themeCode: () => themeCode({ hue: 155, shape: "soft" }),
  readThemeCode: () => readThemeCode("46Z0T-0H259-51T2X") ?? defaultTheme,
  randomTheme: () => themeStyle(randomTheme({ shape: "pill" })),
  defaultTheme: () => ({ ...defaultTheme, hue: 155 }),
  edges: () => themeStyle({ ...defaultTheme, ...edges.deep }),
  edgeOf: () => edgeOf(defaultTheme) === "bevel",
  harmonies: () => {
    const [highlight, third] = harmonies.triangle;
    return themeStyle({ hue: 155, highlight, third });
  },
  harmonyOf: () => harmonyOf({ highlight: 120, third: 240 }) === "triangle",
  highlightClash: () => highlightClash({ hue: 340, chroma: 0.1, highlight: 45 }) ?? "clear",
  accentFromHex: () => themeStyle(accentFromHex("#0f766e")),
  contrast: () => contrast("#0f766e", "#ffffff") >= 4.5,
  oklchToHex: () => oklchToHex(0.52, 0.11, 241),
  // Light and dark.
  useAppearance: () => {
    const [appearance, setTo] = useAppearance();
    return <Button onClick={(event) => setTo(appearance === "dark" ? "light" : "dark", event.currentTarget)}>{appearance}</Button>;
  },
  getAppearance: () => getAppearance() === "system",
  setAppearance: () => setAppearance("dark"),
  lendAppearance: () => {
    const lightsUp = lendAppearance("dark");
    element.addEventListener("ended", lightsUp, { once: true });
  },
  appearanceScript: () => <head><script dangerouslySetInnerHTML={{ __html: appearanceScript }} /></head>,
  // Sound.
  sound: () => <Button onClick={(event) => sound("coin", { from: event.currentTarget, pitch: 3 })}>Collect</Button>,
  hum: () => {
    const held = hum("charge");
    held.set(0.6);
    held.stop();
  },
  setSoundKit: () => setSoundKit("wood"),
  getSoundKit: () => getSoundKit() === "felt",
  drawSound: () => drawSound("good", "glass", 44_100),
  audio: () => {
    const context = audio(2);
    const much = feelOf("sound");
    if (!context || !much) return;
    const tone = new OscillatorNode(context, { frequency: 220 });
    tone.connect(new GainNode(context, { gain: 0.1 * much })).connect(context.destination);
    tone.start();
    tone.stop(context.currentTime + 2);
  },
  // Movement.
  shake: () => shake(element, { strength: 0.4 }),
  shakeScreen: () => shakeScreen({ strength: 0.6, angle: 90 }),
  refuse: () => <Button onClick={(event) => refuse(event.currentTarget)}>Open the safe</Button>,
  thump: () => thump(element, { strength: 0.5 }),
  jolt: () => jolt(element, -90),
  // Light.
  shine: () => <Button onClick={(event) => { save(); shine(event.currentTarget, { tone: "good" }); }}>Save</Button>,
  glowScreen: () => {
    const putOut = glowScreen({ tone: "bad", hold: true, breathe: 12 });
    putOut();
  },
  ripple: () => <Button onClick={(event) => ripple(event.currentTarget)}>Drop a stone</Button>,
  underLamp: () => {
    const card = useRef<HTMLDivElement>(null);
    useEffect(() => underLamp(card.current!, ({ x, y, near }) => {
      card.current!.style.setProperty("--x", `${x}px`);
      card.current!.style.setProperty("--y", `${y}px`);
      card.current!.style.setProperty("--near", String(near));
    }), []);
    return <div ref={card}>Mine to draw</div>;
  },
  moveLamp: () => moveLamp({ x: 200, y: 120 }),
  carryLamp: () => <Button onClick={() => void carryLamp()}>Hold the light still</Button>,
  lampColor: () => ({ background: lampColor("highlight") }),
  toneRgb: () => `rgb(${toneRgb("third", element).join(" ")} / 0.4)`,
  // Sparks.
  burst: () => <Button onClick={(event) => burst(event.currentTarget, { kind: "confetti", angle: -90, count: 40 })}>Finish</Button>,
  // What the hand feels.
  touch: () => touch("tick"),
  canTouch: () => canTouch(),
  // All of it at once.
  celebrate: () => <Button onClick={(event) => celebrate(event.currentTarget)}>Close the deal</Button>,
  land: () => land(element, 0.6),
  deny: () => deny(element),
  arm: () => {
    const armed = arm(element);
    armed.set(0.8);
    armed.stop();
  },
  launch: () => launch(element),
  collect: () => collect(element, 5, { to: element, onArrive: save }),
  moment: () => {
    const paid = moment({ sound: ["coin", ["good", { delay: 120 }]], glow: "good", burst: { kind: "coins", count: 12 } });
    return <Button onClick={(event) => paid(event.currentTarget)}>Pay</Button>;
  },
  // How much of it.
  useFeel: () => {
    const [feel, change] = useFeel();
    return <Button onClick={() => change({ sound: feel.sound ? 0 : 0.6 })}>{feel.sound ? "Sound off" : "Sound on"}</Button>;
  },
  feelOf: () => feelOf("shake") > 0,
  getFeel: () => getFeel().sound > 0,
  setFeel: () => setFeel({ shake: 0.5 }),
  defaultFeel: () => setFeel(defaultFeel),
  // Places behind the words.
  aurora: () => <Backdrop kind={aurora} />,
  water: () => <Backdrop kind={water} />,
  silk: () => <Backdrop kind={silk} />,
  field: () => <Backdrop kind={field} />,
  stars: () => <Backdrop kind={stars} />,
  ember: () => <Backdrop kind={ember} />,
  rain: () => <Backdrop kind={rain} />,
  paper: () => <Backdrop kind={paper} />,
  topo: () => <Backdrop kind={topo} />,
  city: () => <Backdrop kind={city} />,
  // Motion.
  morph: () => morph(() => history.pushState(null, "", "/jobs/0142")),
  createSpring: () => {
    const spring = createSpring(0, (x) => { element.style.translate = `${x}px`; });
    spring.to(240, { damping: 0.8, response: 0.4 });
  },
  animateSpring: () => animateSpring(0, 240, (x) => { element.style.translate = `${x}px`; }),
  springEasing: () => element.animate({ translate: ["0 8px", "0"] }, { duration: 440, easing: springEasing }),
  velocityTracker: () => {
    const speed = velocityTracker();
    element.addEventListener("pointermove", (event) => speed.add(event.timeStamp, event.clientX));
    return speed.velocity();
  },
  project: () => project(1200),
  rubberband: () => rubberband(80, 400),
  unrubberband: () => unrubberband(30, 400),
  prefersReducedMotion: () => prefersReducedMotion(),
  keyboardInitiated: () => ({ duration: keyboardInitiated() ? 0 : 300 }),
  still: () => !still() && element.animate({ opacity: [0, 1] }, 200),
  glideMoved: () => glideMoved(element.querySelectorAll<HTMLElement>("li")),
  holdCursor: () => {
    const letGo = holdCursor("grabbing");
    addEventListener("pointerup", letGo, { once: true });
  },
  beneath: () => beneath(120, 80)?.closest("li")?.toggleAttribute("data-over", true),
  createPose: () => {
    const card = createPose({ x: 0, turn: 0 }, { draw: ({ x, turn }) => { element.style.transform = `translateX(${x}px) rotate(${turn}deg)`; } });
    card.go({ x: 240, turn: 8 }, { damping: 0.8, response: 0.4 });
  },
  everyFrame: () => {
    let left = 2;
    everyFrame((seconds) => {
      element.textContent = `${Math.max(0, left -= seconds).toFixed(1)} s`;
      return left > 0;
    });
  },
  layAbove: () => {
    const mark = document.createElement("div");
    const takeOff = layAbove(mark);
    setTimeout(takeOff, 1000);
  },
  followPress: () => (
    <button type="button" onPointerDown={(event) => {
      const knob = event.currentTarget;
      const from = event.clientX;
      followPress(event, (move) => { knob.style.translate = `${move.clientX - from}px`; }, () => { knob.style.translate = ""; });
    }}>Pull me</button>
  ),
  useRelease: () => {
    const release = useRelease();
    return <button type="button" onPointerDown={(event) => { release.current = followPress(event, () => {}, save); }}>Press</button>;
  },
  focusByHand: () => focusByHand(element.querySelector("input")),
  onSize: () => onSize([element], () => {
    const wide = element.clientWidth > 640;
    return () => element.toggleAttribute("data-wide", wide);
  }),
  swallowClick: () => swallowClick(),
  useComings: () => {
    const [names] = useState([{ key: "oak" }, { key: "ash" }]);
    return <ul>{useComings(names, false).map(({ key, leaving }) => <li key={key} data-leaving={leaving || undefined}>{key}</li>)}</ul>;
  },
  // A control of your own.
  useField: () => {
    const props = useField<InputHTMLAttributes<HTMLInputElement>>({ type: "color" });
    return <input {...props} />;
  },
  useFieldGroup: () => <div role="group" {...useFieldGroup({ "aria-label": "Days" })}>Seven buttons</div>,
  useFormReset: () => {
    const box = useRef<HTMLDivElement>(null);
    const [value, setValue] = useState(0);
    useFormReset(box, () => setValue(0));
    return <div ref={box}>{value}</div>;
  },
  useFormPending: () => <p>{useFormPending() ? "Sending…" : "Ready"}</p>,
  useToday: () => <time>{useToday() ?? ""}</time>,
  // Charts that are given more as it comes, or belong together.
  columns: () => {
    const warmth = columns({ start: Date.now(), step: 1000 }, [[]]);
    warmth.add(Date.now(), [184]);
  },
  useChartLink: () => {
    const link = useChartLink();
    return <><Button onClick={() => link.view.home()}>All of it</Button><TimeChart link={link} label="How warm the kiln was" series={[{ name: "Kiln" }]} data={null} /></>;
  },
  createLink: () => createLink(),
  useRange: () => {
    const link = useChartLink();
    const [from, to] = useRange(link.view);
    return <p>{Math.round((to - from) / 3_600_000)} hours in view</p>;
  },
  useCrossfilter: () => {
    const things = useCrossfilter(runs);
    return <><Distribution label="How far each run was" from={things} values="distance" /><Distribution label="How long each took" from={things} values="minutes" /></>;
  },
  useNarrowed: () => {
    const { left, count } = useNarrowed(useCrossfilter(runs));
    return <p>{left} of {count} runs</p>;
  },
  kindColor: () => <span className="size-2 rounded-full" style={{ background: kindColor(0) }} />,
  rampStyle: () => <span className="size-4" style={{ background: rampStyle(0.4) }} />,
  // Words, numbers and dates, as the reader writes them.
  BiselProvider: () => <BiselProvider locale="es-EC">Everything inside speaks Spanish</BiselProvider>,
  useSettings: () => {
    const { locale, Link } = useSettings();
    return <Link href="/">{formatDate("2027-02-19", locale)}</Link>;
  },
  useBisel: () => {
    const { locale, t, Link } = useBisel();
    return <Link href="/">{t.close} ({locale})</Link>;
  },
  en: () => <BiselProvider messages={{ close: "Shut" }}>{en.close}</BiselProvider>,
  es: () => es.close,
  formatAmount: () => formatAmount(1250.5, "es"),
  parseAmount: () => parseAmount("1.250,50", "es"),
  formatCompact: () => formatCompact(1240),
  formatBytes: () => formatBytes(184_000),
  formatDate: () => formatDate("2027-02-19", "en-GB"),
  formatRange: () => formatRange("2027-02-03", "2027-02-07", "en-GB"),
  parseDate: () => parseDate("19/2/27", "en-GB"),
  addDays: () => addDays("2027-02-19", 14),
  splitISO: () => splitISO("2027-02-19").month,
  weekday: () => weekday("2027-02-19") === 5,
  initials: () => initials("Pilar Soto"),
  fold: () => fold("Noémie").includes("noe"),
  tagColorFor: () => tagColorFor("Oak"),
  tagColors: () => tagColors.length,
  // For a look of your own.
  cn: () => <div className={cn("p-4", Math.random() > 0.5 && "bg-accent-soft")} />,
  buttonClass: () => <label className={buttonClass("secondary", "sm")}>Choose a file<input type="file" className="sr-only" /></label>,
  useFloating: () => {
    const button = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);
    const options: FloatingOptions = { open, anchor: () => button.current, onDismiss: () => setOpen(false) };
    const panel = useFloating(options);
    return <><button ref={button} type="button" onClick={() => setOpen(!open)}>Open</button><div ref={panel} popover="manual" className="bisel-floating">{open && "Next to its button"}</div></>;
  },
};
