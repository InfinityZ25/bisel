/* What the other scripts share: where things are, and an export of the gallery. */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { resolve } from "node:path";

export const library = resolve(import.meta.dirname, "..");
export const example = resolve(library, "example");

const fromExample = createRequire(resolve(example, "package.json"));
/** The root's own tools, Playwright and publint. They're there already, so they aren't installed again here. */
export const fromRoot = createRequire(resolve(library, "../../package.json"));

export function run(command, args, options = {}) {
  const { status } = spawnSync(command, args, { stdio: "inherit", ...options });
  if (status !== 0) {
    console.error(`Stopped: ${[command, ...args].join(" ")}`);
    process.exit(status ?? 1);
  }
}

/** Exports the gallery as it would be published. With `built`, a package's folder, it's made of that instead of the source, and with `twin` of the web's own components. */
export function exportGallery(platforms, out, { built, twin = false, maps = false } = {}) {
  const env = { ...process.env, CI: "1", EXPO_OFFLINE: "1", EXPO_NO_TELEMETRY: "1", NODE_ENV: "production", ...(built && { BISEL_BUILT: built }), ...(twin && { BISEL_TWIN: "1" }) };
  run(process.execPath, [fromExample.resolve("expo/bin/cli"), "export", "--max-workers", "2", ...platforms.flatMap((platform) => ["--platform", platform]), "--output-dir", out, ...(maps ? ["--source-maps"] : [])], { cwd: example, env });
}
