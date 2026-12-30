/* What the window does. It knows nothing of Figma: it asks, and shows what it’s told. */
import { nice } from "../said.ts";
import type { FromWindow, ToWindow } from "./messages.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const send = (message: FromWindow) => parent.postMessage({ pluginMessage: message }, "*");
type Groups = Extract<ToWindow, { type: "hello" }>["groups"];

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;
const shown = (which: "choose" | "going" | "done") => {
  for (const one of ["choose", "going", "done"]) $(one).hidden = one !== which;
  $("build").hidden = which !== "choose";
  $("stop").hidden = which !== "going";
  $("close").hidden = $("again").hidden = which !== "done";
};

// --- What to build ---

const FOUNDATIONS = "foundations";
const picked = new Set<string>();
let groups: Groups = [];

function tick(label: string, on: boolean, some: boolean, change: (on: boolean) => void, more = "") {
  const row = document.createElement("label");
  const box = document.createElement("input");
  box.type = "checkbox";
  box.checked = on;
  box.indeterminate = some;
  box.onchange = () => change(box.checked);
  const words = document.createElement("span");
  words.textContent = label;
  row.append(box, words);
  if (more) row.append(Object.assign(document.createElement("span"), { textContent: more }));
  row.className = "tick";
  return row;
}

function list() {
  const wanted = $<HTMLInputElement>("find").value.trim().toLowerCase();
  const into = $("list");
  const at = into.scrollTop;
  into.replaceChildren();
  const add = (row: HTMLElement, group = false) => {
    if (group) row.classList.add("group");
    into.append(row);
  };
  const again = () => {
    list();
    button();
  };
  if (!wanted) add(tick("Variables, styles and icons", picked.has(FOUNDATIONS), false, (on) => (on ? picked.add(FOUNDATIONS) : picked.delete(FOUNDATIONS), again()), "comes first"), true);
  for (const { name, items } of groups) {
    const fit = items.filter((item) => `${item.name} ${name}`.toLowerCase().includes(wanted));
    if (!fit.length) continue;
    const count = fit.filter(({ key }) => picked.has(key)).length;
    add(tick(name, count === fit.length, count > 0 && count < fit.length, (on) => (fit.forEach(({ key }) => (on ? picked.add(key) : picked.delete(key))), again()), count ? `${count} of ${fit.length}` : ""), true);
    for (const item of fit) add(tick(item.name, picked.has(item.key), false, (on) => (on ? picked.add(item.key) : picked.delete(item.key), again()), item.reference ? "Reference" : name === "Examples" ? "Screen" : "Editable"));
  }
  if (!into.children.length) into.append(Object.assign(document.createElement("p"), { className: "hint", textContent: `Nothing’s called “${wanted}”.`, style: "padding:24px" }));
  into.scrollTop = at;
}

const some = () => document.querySelector<HTMLInputElement>("[name=much]:checked")!.value === "some";
let before = false;
function button() {
  const it = $<HTMLButtonElement>("build");
  const count = [...picked].filter((key) => key !== FOUNDATIONS).length;
  it.disabled = some() && !picked.size;
  it.textContent = some() ? (count ? `Build ${plural(count, "thing")}` : picked.size ? "Build the foundations" : "Choose something") : before ? "Build it again" : "Build it";
}

for (const one of document.querySelectorAll<HTMLInputElement>("[name=much]"))
  one.onchange = () => {
    $("some").hidden = !some();
    $("everything").hidden = some();
    if (some()) list();
    button();
  };
$("find").oninput = list;
$("build").onclick = () => {
  const keys = [...picked].filter((key) => key !== FOUNDATIONS);
  send({ type: "build", choice: { what: some() ? keys : "all", foundations: some() ? picked.has(FOUNDATIONS) || !before : true, layout: $<HTMLInputElement>("few").checked ? "few" : "auto" } });
  shown("going");
};
$("stop").onclick = () => {
  send({ type: "stop" });
  $("detail").textContent = "Stopping after this one";
};
$("close").onclick = () => send({ type: "close" });
$("again").onclick = () => shown("choose");

// --- How it went ---

function notes(title: string, lines: string[], open = false) {
  if (!lines.length) return;
  const it = document.createElement("details");
  it.open = open;
  it.append(Object.assign(document.createElement("summary"), { textContent: title }));
  const all = document.createElement("ul");
  for (const line of lines) all.append(Object.assign(document.createElement("li"), { textContent: `${nice(line)}.` }));
  it.append(all);
  $("notes").append(it);
}

function ended(kind: "good" | "warn" | "bad", title: string, words: string) {
  shown("done");
  $("how").className = kind === "good" ? "notice" : `notice ${kind}`;
  $("how").querySelector("path")!.setAttribute("d", kind === "good" ? "M20 6 9 17l-5-5" : "M12 8v5M12 16.500h.01M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0");
  $("title").textContent = title;
  $("made").textContent = words;
  $("notes").replaceChildren();
  $("drawn").replaceChildren();
}

function finished({ report, drawn, took }: Extract<ToWindow, { type: "done" }>) {
  const { made } = report;
  const said = (["components", "variants", "variables", "styles", "icons"] as const).filter((what) => made[what]).map((what) => plural(made[what]!, what.slice(0, -1)));
  const seconds = Math.max(1, Math.round(took / 1000));
  ended(report.missing.length ? "warn" : "good", report.missing.length ? "It’s done, with something to look at" : "It’s done", said.length ? `Made ${said.join(", ").replace(/, ([^,]*)$/, " and $1")} in ${plural(seconds, "second")}.` : `Everything was there already. Whatever had changed is right again, after ${plural(seconds, "second")}.`);
  notes("Look at these", report.missing, true);
  notes("What your plan has another way", report.left, true);
  notes("Kept from before", report.kept);
  notes(report.byHand.length === 1 ? "One thing for you to do" : `${report.byHand.length} things for you to do`, report.byHand);
  for (const { name, id } of drawn) {
    const go = document.createElement("button");
    go.textContent = name;
    go.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg>');
    go.onclick = () => send({ type: "go", id });
    $("drawn").append(go);
  }
}

window.onmessage = ({ data }: MessageEvent<{ pluginMessage?: ToWindow }>) => {
  const message = data.pluginMessage;
  if (!message) return;
  if (message.type === "hello" && "groups" in message) {
    ({ groups } = message);
    before = !!message.before;
    if (message.before) $("before").textContent = `Built here on ${new Date(message.before.at).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}. Building again changes what’s there.`;
    const families = groups.filter(({ name }) => name !== "Examples").reduce((sum, { items }) => sum + items.length, 0);
    $("how-many").textContent = `${plural(families, "family", "families")} of components`;
    button();
  } else if (message.type === "progress") {
    $("step").textContent = message.step;
    $("detail").textContent = message.detail;
    $("bar").style.translate = `${(message.share - 1) * 100}% 0`;
    document.querySelector("[role=progressbar]")!.setAttribute("aria-valuenow", String(Math.round(message.share * 100)));
  } else if (message.type === "done") {
    before = true;
    finished(message);
  } else if (message.type === "stopped") ended("warn", "Stopped", "What was made is in the file. Build again and it goes on from there.");
  else if (message.type === "failed") ended("bad", "It stopped by itself", `${nice(message.message)}. What was made before that is in the file.`);
};
send({ type: "hello" });
