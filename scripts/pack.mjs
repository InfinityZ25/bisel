/*
 * The package has an AGENTS.md of its own, for whoever builds with Bisel, and
 * npm only takes files from where they'll be. The repository's, for whoever
 * works on it, steps aside while the package is put together. With --back it
 * returns, and it isn't written over if something stopped half-way.
 */
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { runnerImport } from "vite";

const [ours, aside] = ["AGENTS.md", "AGENTS.repository.md"].map((name) => resolve(import.meta.dirname, "..", name));
const { module: agents } = await runnerImport(resolve(import.meta.dirname, "agents.ts"));
const packaged = (file) => existsSync(file) && readFileSync(file, "utf8").startsWith(agents.mark);

if (process.argv.includes("--back")) {
  if (!existsSync(aside)) throw new Error("There’s no AGENTS.md to put back: git has it.");
  renameSync(aside, ours);
} else {
  // Left from a time it was stopped: the real one is waiting already.
  if (!packaged(ours)) renameSync(ours, aside);
  else if (!existsSync(aside)) throw new Error("AGENTS.md is the package’s, and the repository’s is gone: git has it.");
  rmSync(ours, { force: true });
  writeFileSync(ours, agents.packageAgents());
}
