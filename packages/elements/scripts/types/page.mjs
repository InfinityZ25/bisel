/*
 * What only a browser can say of the types: that everything they promise is
 * there, and that what we give Vue's compiler and Angular does on a page what it
 * says. The second is done to the same page in both, and has to come to the same.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { extname } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { rolldown } from "rolldown";

import { here, readElements, readFunctions } from "./read.mjs";

const dist = process.env.DIST ?? `${here}/dist`;
const TYPES = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html" };

/** Opens a page of our own beside dist/, and answers with whatever `does` does. */
async function onPage(page, script, does) {
  const own = { "/": page, "/page.js": script };
  const server = createServer(({ url }, response) => {
    const body = own[url] ?? (existsSync(`${dist}${url}`) ? readFileSync(`${dist}${url}`) : null);
    if (body === null) response.writeHead(404).end();
    else response.setHeader("content-type", TYPES[extname(url)] ?? "text/html").end(body);
  });
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  const browser = await chromium.launch();
  try {
    const tab = await browser.newPage();
    const said = [];
    tab.on("console", (message) => ["warning", "error"].includes(message.type()) && said.push(message.text()));
    tab.on("pageerror", ({ message }) => said.push(message));
    await tab.goto(`http://127.0.0.1:${server.address().port}/`);
    return await does(tab, said);
  } finally {
    await browser.close();
    server.close();
  }
}

/** Every property, function, event and attribute the types speak of, asked of the elements themselves: what nothing holds to what's there would be believed all the same. */
export async function truth() {
  const elements = readElements();
  const functions = readFunctions(elements).map(({ name }) => name);
  const asked = elements.map(({ tag, className, props, value, methods, events }) => ({
    tag, className,
    props: [...props.map(({ name }) => name), ...(value ? [value] : [])],
    inherited: props.filter((each) => each.inherited).map(({ name, inherited }) => ({ name, type: inherited.method ? "function" : inherited.type })),
    attributes: [...props.filter(({ kind }) => kind !== "draw").map(({ attr }) => attr), ...(value ? [value] : [])],
    methods: methods.map(({ name }) => name),
    events: events.map(({ prop }) => prop),
  }));
  const wrong = await onPage("<!doctype html><title>Bisel</title>", "", (tab) => tab.evaluate(async ({ asked, functions }) => {
    const given = await import("/index.js");
    const others = await import("/functions.js");
    const said = functions.filter((name) => others[name] === undefined).map((name) => `functions.js has no ${name}`);
    for (const name in others) if (!functions.includes(name)) said.push(`nothing's said of ${name}, in functions.js`);
    for (const { tag, className, props, inherited, attributes, methods, events } of asked) {
      const It = customElements.get(tag);
      if (!It) { said.push(`${tag} isn't defined`); continue; }
      if (given[className] !== It) said.push(`${className} isn't given out`);
      const element = document.createElement(tag);
      for (const name of props) if (!name.includes("-") && !Object.getOwnPropertyDescriptor(It.prototype, name)?.set) said.push(`${tag} has no ${name}`);
      // What every element has, and one of ours has by the same name: whoever asks for that has to get it.
      for (const { name, type } of inherited) if (type !== "string | null" && typeof element[name] !== type) said.push(`${tag}.${name} is ${element[name]}, and on every other element it's a ${type}`);
      for (const name of attributes) if (!It.observedAttributes.includes(name)) said.push(`${tag} doesn't hear ${name}="…"`);
      for (const name of [...methods, "click"]) if (typeof element[name] !== "function") said.push(`${tag} can't ${name}()`);
      for (const name of ["control", "drawn"]) if (!(name in element)) said.push(`${tag} has no ${name}`);
      for (const name of events) if (!It.meta.events.includes(name)) said.push(`${tag} never says ${name}`);
      for (const name of It.meta.events) if (!events.includes(name)) said.push(`nothing's said of ${tag}'s ${name}`);
    }
    return said;
  }, { asked, functions }));
  for (const each of wrong.slice(0, 40)) console.log(`  truth: ${each}`);
  if (wrong.length > 40) console.log(`  truth: and ${wrong.length - 40} more`);
  console.log(`${wrong.length ? "no " : "yes"} truth: ${elements.length} elements and ${functions.length} functions, ${wrong.length} promises that aren't kept`);
  return !wrong.length;
}

/* ---- What a person does ---- */

const PAGE = '<!doctype html><html lang="en"><meta charset="utf-8"><title>Bisel</title><link rel="stylesheet" href="/styles.css"><body><app-root></app-root><script type="module" src="/page.js"></script></body></html>';
const EMPTY = { on: false, name: "Alder", amount: 3, chosen: [], open: false, news: true, who: "Birch", size: "m", day: "2026-05-04", agreed: false };

/** How each makes the page of what's in src/types/proofs, once its own checker has been over it. Both leave what it's to be asked in window.page. */
const MAKES = {
  async vue(at) {
    // As Vite's plugin for it does, with what goes in its settings.
    const { compileScript, parse } = createRequire(`${at}/package.json`)("vue/compiler-sfc");
    const { bisel } = await import(pathToFileURL(`${dist}/vue.js`));
    const { descriptor } = parse(readFileSync(`${at}/src/Page.vue`, "utf8"), { filename: "Page.vue", templateParseOptions: bisel });
    writeFileSync(`${at}/Page.ts`, compileScript(descriptor, { id: "page", inlineTemplate: true, templateOptions: { compilerOptions: bisel } }).content);
    return 'import "@bisel/elements"; import { createApp } from "vue"; import Page from "./Page.ts"; window.page = createApp(Page).mount("app-root");';
  },
  angular(at) {
    writeFileSync(`${at}/tsconfig.page.json`, JSON.stringify({ extends: "./tsconfig.json", compilerOptions: { noEmit: false, outDir: "out", rootDir: "src" }, include: [], files: ["src/page.ts", "src/server.ts"] }));
    const { status, stdout, stderr } = spawnSync(`${at}/node_modules/.bin/ngc`, ["-p", "tsconfig.page.json"], { cwd: at, encoding: "utf8" });
    if (status) throw new Error(`Angular's compiler:\n${stdout}${stderr}`);
    return 'import "@angular/compiler"; import "@bisel/elements"; import { start } from "./out/page.js"; window.page = await start();';
  },
};
const bundle = async (at, input, platform = "browser") => {
  writeFileSync(`${at}/start.js`, input);
  const made = await rolldown({ input: `${at}/start.js`, platform, resolve: { symlinks: false }, logLevel: "silent", transform: { define: { "process.env.NODE_ENV": '"development"', __VUE_OPTIONS_API__: "true", __VUE_PROD_DEVTOOLS__: "false", __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false" } } });
  const { output } = await made.generate({ format: "esm", codeSplitting: false });
  return output[0].code;
};

async function used(tab, said) {
  const state = () => tab.evaluate(() => window.page.read());
  const seen = () => tab.evaluate(() => Object.fromEntries(["on", "name", "amount", "news", "who", "size", "day", "agreed"].map((id) => [id, document.getElementById(id)[["on", "news", "agreed"].includes(id) ? "checked" : "value"]])));
  const asSeen = ({ chosen, open, ...rest }) => rest;
  await tab.locator("#agreed input").waitFor();

  assert.deepEqual(await state(), EMPTY, "what it starts as");
  assert.deepEqual(await seen(), asSeen(EMPTY), "what's seen at the start");
  assert.deepEqual(await tab.evaluate(() => [document.getElementById("table").maxHeight, document.getElementById("amount").max, document.querySelector("#name input").maxLength]), ["20rem", 10, 20], "names of several words, figures and what the native one takes");

  for (const id of ["on", "news", "agreed"]) await tab.locator(`#${id} input`).click();
  await tab.locator("#name input").fill("Fir");
  await tab.locator("#who input").fill("Elm");
  await tab.locator("#amount input").press("ArrowRight");
  await tab.locator("#table tbody input[type=checkbox]").first().click();
  await tab.locator("#size").getByRole("radio", { name: "Small" }).click({ force: true });
  const day = tab.locator("#day input").first();
  await day.fill("2026-05-11");
  await day.press("Tab");
  assert.deepEqual(await state(), { ...EMPTY, on: true, news: false, agreed: true, name: "Fir", who: "Elm", amount: 4, chosen: ["1"], size: "s", day: "2026-05-11" }, "what a person did");

  await tab.locator("#button button").click();
  await tab.locator("#dialog dialog").waitFor();
  assert.equal((await state()).open, true, "opened by the page");
  await tab.keyboard.press("Escape");
  await tab.locator("#dialog dialog").waitFor({ state: "hidden" });
  assert.equal((await state()).open, false, "closed by itself");

  const other = { on: false, name: "Oak", amount: 8, chosen: [], news: true, who: "Ash", size: "m", day: "2026-06-01", agreed: false };
  await tab.evaluate((other) => window.page.write(other), other);
  await tab.waitForFunction(() => document.getElementById("who").value === "Ash" && document.getElementById("day").value === "2026-06-01");
  assert.deepEqual(await seen(), asSeen(other), "what the page changed");
  assert.deepEqual(said, [], "what's said in the console");
}

/** What only a form of Angular's does. */
async function angularForms(tab) {
  await tab.locator("#client input").fill("Rowan");
  assert.equal(await tab.evaluate(() => window.page.model().client), "Rowan", "a form of signals");
  assert.equal(await tab.evaluate(() => window.page.form.touched), true, "touched, once it's been left");
  await tab.evaluate(() => { window.page.form.reset(); window.page.form.controls.who.disable(); });
  await tab.waitForFunction(() => document.querySelector("#who input").disabled);
  assert.deepEqual(await tab.evaluate(() => ["news", "who", "size", "day"].map((id) => document.getElementById(id)[id === "news" ? "checked" : "value"] || "")), ["", "", "", ""], "a form that's reset");
}

/** What a server writes, for whoever draws it there. */
async function onServer(at) {
  writeFileSync(`${at}/server.mjs`, await bundle(at, 'import "@angular/compiler"; import { write } from "./out/server.js"; console.log(await write());', "node"));
  const { stdout, stderr } = spawnSync(process.execPath, ["server.mjs"], { cwd: at, encoding: "utf8" });
  const tag = (id) => new RegExp(`<[^>]*\\bid="${id}"[^>]*>`).exec(stdout)?.[0] ?? `nothing by the name of ${id}: ${stderr.slice(0, 600)}`;
  assert.match(tag("table"), /max-height="20rem"/, "a name of several words");
  assert.match(tag("table"), /rows="\[\{&quot;id&quot;/, "data, as JSON");
  assert.doesNotMatch(tag("table"), /row-id/, "a function");
  assert.match(tag("news"), /checked=""/, "a control in a form that's on");
  assert.match(tag("on"), /checked="false"/, "one that's off");
  assert.match(tag("who"), /value="Birch"/, "one with words in it");
  assert.match(tag("day"), /value="2026-05-04"/, "one with a day in it");
}

export async function works(work) {
  let fine = true;
  for (const name of Object.keys(MAKES)) {
    const at = `${work}/${name}`;
    try {
      const page = await bundle(at, await MAKES[name](at));
      await onPage(PAGE, page, async (tab, said) => {
        await used(tab, said);
        if (name === "angular") await angularForms(tab);
      });
      if (name === "angular") await onServer(at);
      console.log(`yes works: ${name}`);
    } catch (error) {
      fine = false;
      console.log(`no  works: ${name}: ${error.message.slice(0, 3000)}`);
    }
  }
  return fine;
}
