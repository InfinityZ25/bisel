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
  resolve: { alias: { bisel: resolve(root, "../src/index.ts") } },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    // What the styles already ask of a browser: light-dark(), @starting-style, popover.
    target: ["chrome125", "safari18", "firefox129"],
    ...(!isSsrBuild && { rolldownOptions: { output: { codeSplitting: chunks(resolve(root, "client.tsx")) } } }),
  },
  server: { port: 4173, strictPort: true },
  preview: { port: 4173, strictPort: true },
}));
