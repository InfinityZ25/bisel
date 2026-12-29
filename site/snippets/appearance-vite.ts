import react from "@vitejs/plugin-react";
import { appearanceScript } from "@bisel/react";
import { defineConfig, type Plugin } from "vite";

const appearance: Plugin = {
  name: "appearance",
  transformIndexHtml: () => [{ tag: "script", children: appearanceScript, injectTo: "head" }],
};

export default defineConfig({ plugins: [react(), appearance] });
