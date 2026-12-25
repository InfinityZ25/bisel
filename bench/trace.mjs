/*
 * What the browser did for each frame, read from its own trace. A frame's work is
 * everything the page's thread ran since the frame before it. That says whether a
 * screen of 120 pictures a second could have been kept up with, whatever screen
 * the measuring is done on.
 */
const CATEGORIES = ["devtools.timeline", "disabled-by-default-devtools.timeline", "blink.animations", "toplevel", "loading", "blink.user_timing"];
/** Milliseconds between two pictures at 120 a second. */
export const FRAME = 1000 / 120;

/** Does the work with the trace of that page on, and gives back its events. */
export async function traced(devtools, work) {
  const events = [];
  const take = ({ value }) => events.push(...value);
  devtools.on("Tracing.dataCollected", take);
  await devtools.send("Tracing.start", { traceConfig: { includedCategories: CATEGORIES, excludedCategories: ["*"] }, transferMode: "ReportEvents" });
  try {
    await work();
  } finally {
    const over = new Promise((done) => devtools.once("Tracing.tracingComplete", done));
    await devtools.send("Tracing.end");
    await over;
    devtools.off("Tracing.dataCollected", take);
  }
  return events;
}

/** The thread the page runs on: of all the browser's, the one that had most to do. */
function pageThread(events) {
  const mains = new Set(events.filter(({ name, args }) => name === "thread_name" && args.name === "CrRendererMain").map(({ pid, tid }) => `${pid}/${tid}`));
  const busy = new Map();
  for (const { name, pid, tid, dur = 0 } of events) if (name === "RunTask" && mains.has(`${pid}/${tid}`)) busy.set(`${pid}/${tid}`, (busy.get(`${pid}/${tid}`) ?? 0) + dur);
  const [first] = [...busy].sort(([, one], [, other]) => other - one);
  return first?.[0].split("/").map(Number) ?? [];
}

const KINDS = {
  script: new Set(["FunctionCall", "EvaluateScript", "TimerFire", "EventDispatch", "FireAnimationFrame", "RunMicrotasks", "V8.GCScavenger", "MinorGC", "MajorGC"]),
  style: new Set(["UpdateLayoutTree", "RecalculateStyles"]),
  layout: new Set(["Layout"]),
  paint: new Set(["PrePaint", "Paint", "Layerize", "UpdateLayer", "Commit", "CompositeLayers"]),
};

/** Milliseconds of work behind each frame, in order, and what kind of work it was in all. */
export function frames(events) {
  const [pid, tid] = pageThread(events);
  const own = events.filter((event) => event.pid === pid && event.tid === tid);
  const tasks = own.filter(({ name, dur }) => name === "RunTask" && dur).sort((one, other) => one.ts - other.ts);
  const drawn = own.filter(({ name, ph }) => name === "AnimationFrame::Render" && ph !== "e").map(({ ts }) => ts).sort((one, other) => one - other);
  const work = [];
  /** From when until when the longest of them was being worked on. */
  let longest = [0, 0];
  let next = 0;
  let sum = 0;
  let until = 0;
  let from = 0;
  for (const { ts, dur } of tasks) {
    // A whole frame went by with nothing to do, so what came before it isn't behind this one.
    if (ts - until > FRAME * 1000) sum = 0;
    if (!sum) from = ts;
    sum += dur / 1000;
    until = ts + dur;
    let drew = false;
    while (next < drawn.length && drawn[next] <= until) drew = drawn[next++] >= ts || drew;
    if (!drew) continue;
    if (sum > Math.max(0, ...work)) longest = [from, until];
    work.push(sum);
    sum = 0;
  }
  const kinds = Object.fromEntries(Object.entries(KINDS).map(([kind, names]) => [kind, outermost(own.filter(({ name, dur }) => dur && names.has(name)))]));
  const raster = events.filter(({ name, dur, pid: from }) => from === pid && name === "RasterTask" && dur).reduce((all, { dur }) => all + dur / 1000, 0);
  return { work, longest, ...kinds, raster };
}

/** Time covered by these, counting once what one of them did inside another. */
function outermost(events) {
  let until = 0;
  let all = 0;
  for (const { ts, dur } of events.sort((one, other) => one.ts - other.ts)) {
    const end = ts + dur;
    if (end <= until) continue;
    all += end - Math.max(ts, until);
    until = end;
  }
  return all / 1000;
}

/** Milliseconds each kind of thing took by itself, without what ran inside it. The dearest first. */
export function costs(events, [from, until] = [0, Infinity]) {
  const [pid, tid] = pageThread(events);
  const own = events.filter((event) => event.pid === pid && event.tid === tid && event.dur && event.ph === "X" && event.ts >= from && event.ts < until).sort((one, other) => one.ts - other.ts || other.dur - one.dur);
  const alone = new Map();
  const inside = [];
  for (const { name, ts, dur } of own) {
    while (inside.length && inside.at(-1).until <= ts) inside.pop();
    const [around] = inside.slice(-1);
    if (around) alone.set(around.name, alone.get(around.name) - dur / 1000);
    alone.set(name, (alone.get(name) ?? 0) + dur / 1000);
    inside.push({ name, until: ts + dur });
  }
  return [...alone].sort(([, one], [, other]) => other - one);
}

/** How many elements the browser worked out the styles of, each time it did. A small change that costs a whole page is felt on a phone. */
export function restyled(events) {
  const [pid, tid] = pageThread(events);
  return events.filter(({ name, pid: from, tid: on, args }) => name === "UpdateLayoutTree" && from === pid && on === tid && args?.elementCount).map(({ args }) => args.elementCount);
}

/** Why the graphics card didn't get to run an animation by itself: Chromium's own bits, from its compositor_animations.h. Two are left out, for what isn't drawn and what doesn't change. */
const REASONS = { 3: "timing", 4: "added to another", 6: "another on the same", 7: "offset path", 11: "its own size", 12: "a blur", 13: "property", 15: "mixed values", 18: "important", 19: "svg" };
/**
 * The animations and transitions that ran, and the properties the page's thread
 * had to move itself: those stop whenever the page is busy.
 */
export function animations(events) {
  const [pid] = pageThread(events);
  const going = new Map();
  const all = [];
  for (const { name, ph, pid: from, id2, args } of events) {
    if (name !== "Animation" || from !== pid) continue;
    // The browser uses an address again once an animation is over.
    if (ph === "b") {
      const one = { ...args.data };
      going.set(id2.local, one);
      all.push(one);
    } else if (args?.data) Object.assign(going.get(id2.local) ?? {}, args.data);
  }
  return all.map(({ nodeName = "", displayName = "", compositeFailed = 0, unsupportedProperties = [] }) => ({
    node: nodeName,
    name: displayName,
    why: Object.entries(REASONS).filter(([bit]) => compositeFailed & (1 << bit)).map(([, why]) => why),
    bits: compositeFailed,
    properties: unsupportedProperties,
  }));
}

export const portion = (values, share) => (values.length ? values.toSorted((one, other) => one - other)[Math.min(values.length - 1, Math.floor(values.length * share))] : 0);
