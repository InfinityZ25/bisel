import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig } from "vite";

import { entries } from "./catalog.js";
import { code, docs } from "./plugins.js";

const root = import.meta.dirname;

export default defineConfig(({ isPreview }) => ({
  root,
  // The preview answers like GitHub Pages: a file or a 404. In development every address is the same page.
  appType: isPreview ? "mpa" : "spa",
  base: process.env.BISEL_BASE ?? "/bisel/",
  plugins: [code(), docs(() => entries), react(), tailwindcss()],
  resolve: { alias: { bisel: resolve(root, "../src/index.ts") } },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    // What the styles already ask of a browser: light-dark(), @starting-style, popover.
    target: ["chrome125", "safari18", "firefox129"],
  },
  server: { port: 4173, strictPort: true },
  preview: { port: 4173, strictPort: true },
}));
