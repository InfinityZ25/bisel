import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

/** Has these packages in a folder of their own, and installs them only when they aren't the ones it has. */
export function install(at, needs) {
  mkdirSync(at, { recursive: true });
  const wanted = JSON.stringify({ private: true, type: "module", needs });
  if (existsSync(`${at}/node_modules`) && readFileSync(`${at}/package.json`, "utf8") === wanted) return;
  rmSync(`${at}/node_modules`, { recursive: true, force: true });
  writeFileSync(`${at}/package.json`, '{ "private": true, "type": "module" }');
  const { status, stderr } = spawnSync("npm", ["install", "--no-save", "--no-audit", "--no-fund", "--no-package-lock", "--silent", ...needs], { cwd: at, encoding: "utf8" });
  if (status) throw new Error(`Couldn't install ${needs.join(", ")}:\n${stderr}`);
  writeFileSync(`${at}/package.json`, wanted);
}
