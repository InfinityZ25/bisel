import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { runPlugin } from "../../sim/run.ts";

const folder = mkdtempSync(join(tmpdir(), "bisel-figma-"));
after(() => rmSync(folder, { recursive: true }));

let count = 0;
/** Runs a few lines as a plugin. */
const run = (code: string, more: object = {}) => {
  const plugin = join(folder, `${count++}.js`);
  writeFileSync(plugin, code);
  return runPlugin({ plugin, timeout: 2000, log: () => {}, ...more });
};

describe("a plugin's code", () => {
  test("has figma and a few more, and nothing of a browser or of Node (seen in Figma)", async () => {
    const { sim } = await run(`
      const here = (name, type) => { if (type !== "undefined") throw new Error(name + " is here"); };
      here("window", typeof window); here("document", typeof document); here("process", typeof process);
      here("URL", typeof URL); here("TextEncoder", typeof TextEncoder); here("structuredClone", typeof structuredClone);
      here("require", typeof require); here("crypto", typeof crypto); here("localStorage", typeof localStorage);
      if (typeof setTimeout !== "function" || typeof fetch !== "function" || typeof atob !== "function") throw new Error("missing");
      if (this !== undefined) throw new Error("not strict");
      setTimeout(() => figma.closePlugin("Done"), 1);`);
    assert.equal(sim.closed, "Done");
  });

  test("stops at what goes wrong, wherever it does", async () => {
    await assert.rejects(run("colour = 1"), /colour is not defined/);
    await assert.rejects(run("setTimeout(() => { throw new Error('later') }, 1)"), /later/);
    await assert.rejects(run("(async () => { figma.createText().characters = 'x' })()"), /unloaded font/);
    await assert.rejects(run("figma.createFrame()", { timeout: 50 }), /didn't close within 0.05 seconds/);
    await assert.rejects(run("figma.closePlugin(); figma.createFrame()"), /The plugin has been closed/);
  });

  test("isn't loaded with an import in it, even one that's only words (seen in Figma)", async () => {
    await assert.rejects(run("// token import\n// of all of them\nfigma.closePlugin()"), /Figma won't load this/);
  });

  test("talks to its window, and keeps what it's told to", async () => {
    const { figma, sim } = await run(
      `figma.showUI("<p>Pick one</p>", { width: 320 });
      figma.ui.onmessage = async (message) => {
        await figma.clientStorage.setAsync("last", message);
        figma.ui.postMessage({ got: message.kind, before: await figma.clientStorage.getAsync("first") });
        figma.closePlugin();
      };`,
      { say: [{ kind: "build" }], storage: { first: 1 } },
    );
    assert.deepEqual(sim.ui.sent, [{ got: "build", before: 1 }]);
    assert.deepEqual(sim.storage.get("last"), { kind: "build" });
    assert.throws(() => figma.currentPage, /The plugin has been closed/);
  });

  test("is told that it runs, and with what", async () => {
    const { sim } = await run("figma.on('run', ({ command }) => { figma.notify(command); figma.closePlugin(); })", { command: "build-all" });
    assert.deepEqual(sim.notices.map((n) => n.text), ["build-all"]);
  });
});

describe("the small design system", () => {
  const manifest = fileURLToPath(new URL("./plugin/manifest.json", import.meta.url));

  test("builds, with nothing to note", async () => {
    const { sim } = await runPlugin({ plugin: manifest, log: () => {} });
    assert.equal(sim.closed, "There it is");
    assert.deepEqual(sim.notes(), []);
    assert.deepEqual(sim.doc.root.kids.map((page) => page.own.get("name")!.v), ["Icons", "Button", "Screen"]);
  });

  test("can't be built on a starter plan, and says why", async () => {
    await assert.rejects(runPlugin({ plugin: manifest, plan: "starter", log: () => {} }), /in addMode: Limited to 1 modes only/);
  });

  test("an error points at the line it was written on", async () => {
    const error: Error = await runPlugin({ plugin: manifest, plan: "starter", log: () => {} }).then(() => new Error("it ran"), (e: Error) => e);
    const line = readFileSync(fileURLToPath(new URL("./plugin/code.ts", import.meta.url)), "utf8").split("\n").findIndex((l) => l.includes('addMode("Dark")')) + 1;
    assert.match(error.stack!, new RegExp(`code\\.ts:${line}:`));
  });

  test("the command line tells its tree and its tokens", async () => {
    const cli = async (...args: string[]) => (await promisify(execFile)(process.execPath, [fileURLToPath(new URL("../../sim/cli.ts", import.meta.url)), manifest, ...args])).stdout;
    const tree = JSON.parse(await cli("tree", "--node", "Button / State=Rest")) as { type: string; children: { characters?: string }[] };
    assert.deepEqual([tree.type, tree.children[1]!.characters], ["COMPONENT", "Save it"]);
    const tokens = JSON.parse(await cli("tokens")) as { variables: { Theme: Record<string, object> } };
    assert.deepEqual(tokens.variables.Theme.surface, { type: "COLOR", scopes: ["FRAME_FILL"], code: { WEB: "var(--surface)" }, Light: "→ sand/0", Dark: "→ sand/800" });
    assert.match(await cli(), /component_set\s+Button\s+\d+ × \d+, 6 variants/);
  });
});
