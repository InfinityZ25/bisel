import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig } from "vite";

import { catalog } from "./catalog.js";
import { agents, bisel, chunks, code, docs } from "./plugins.js";

const root = import.meta.dirname;

export default defineConfig(({ isPreview, isSsrBuild }) => ({
  root,
  // The preview answers like GitHub Pages: a file or a 404. In development every address is the same page.
  appType: isPreview ? "mpa" : "spa",
  base: process.env.BISEL_BASE ?? "/bisel/",
  plugins: [bisel(), code(), docs(catalog), agents(), react(), tailwindcss()],
  resolve: { alias: { "@bisel/react": resolve(root, "../src/index.ts") } },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    // What the styles already ask of a browser: light-dark(), @starting-style, popover.
    target: ["chrome125", "safari18", "firefox129"],
    // The first page has the name of every script in it, some five hundred. Seven characters tell two versions of one apart as well as eight, and are the fewest there can be for so many.
    ...(!isSsrBuild && { rolldownOptions: { output: { codeSplitting: chunks(resolve(root, "client.tsx")), entryFileNames: "assets/[name]-[hash:7].js", chunkFileNames: "assets/[name]-[hash:7].js" } } }),
  },
  server: { port: 4173, strictPort: true },
  preview: { port: 4173, strictPort: true },
}));
