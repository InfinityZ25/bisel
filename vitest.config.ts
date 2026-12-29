import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@bisel/react": fileURLToPath(new URL("./src/index.ts", import.meta.url)) } },
  test: {
    // Some play a few hundred games or launches to the end. GitHub's machines take their time over it.
    testTimeout: 60_000,
    include: ["tests/**/*.test.{ts,tsx}"],
  },
});
