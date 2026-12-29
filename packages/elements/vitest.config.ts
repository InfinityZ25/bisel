import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/* No browser and no document: what needs one is in the *.spec.ts beside these. */
export default defineConfig({
  resolve: { alias: [{ find: /^@bisel\/react\//, replacement: at("../../dist/") }, { find: /^react$/, replacement: at("src/react.ts") }, { find: /^react-dom$/, replacement: at("src/react-dom.ts") }] },
  test: { include: ["src/**/*.test.ts", "tests/**/*.test.ts", "integrations/**/*.test.ts"] },
});
