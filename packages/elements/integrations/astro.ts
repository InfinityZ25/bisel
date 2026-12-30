/*
 * @bisel/elements/astro, in astro.config.mjs:
 *
 *     import bisel from "@bisel/elements/astro";
 *     export default defineConfig({ integrations: [bisel()] });
 *
 * Every page is drawn as it's built, or as it's sent, and the elements it has
 * come with it, before any island.
 */
import bisel, { type Options } from "./vite.js";

type Setup = {
  addMiddleware(middleware: { entrypoint: string; order: "pre" | "post" }): void;
  injectScript(stage: "page" | "page-ssr" | "before-hydration", content: string): void;
  updateConfig(config: { vite: { plugins: unknown[] } }): void;
};

export default function astro({ styles = ["styles"], ...options }: Options & {
  /** Bisel's stylesheets to put on every page. Leave the list empty if you bring them yourself. */
  styles?: ("styles" | "loud" | "charts")[];
} = {}) {
  return {
    name: "bisel-elements",
    hooks: {
      "astro:config:setup"({ addMiddleware, injectScript, updateConfig }: Setup) {
        updateConfig({ vite: { plugins: [bisel(options)] } });
        // The first one is round all the others, so it has the page as they leave it.
        addMiddleware({ entrypoint: "@bisel/elements/astro/middleware", order: "pre" });
        for (const stage of ["page", "before-hydration"] as const) injectScript(stage, `import "virtual:bisel-elements";`);
        for (const name of styles) injectScript("page-ssr", `import "@bisel/elements/${name}.css";`);
      },
    },
  };
}
