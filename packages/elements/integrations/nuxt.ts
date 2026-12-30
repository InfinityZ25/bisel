/*
 * @bisel/elements/nuxt, in nuxt.config.ts:
 *
 *     export default defineNuxtConfig({ modules: ["@bisel/elements/nuxt"] });
 *
 * Nitro draws every page it sends or writes, and the elements are there before
 * Vue takes the page over.
 */
import { bisel as vue } from "@bisel/elements/vue";
import { fileURLToPath } from "node:url";

import { drawsData } from "./vue-data.js";
import bisel, { type Options } from "./vite.js";

const here = (name: string) => fileURLToPath(new URL(name, import.meta.url));

type Compiler = { isCustomElement?: (tag: string) => boolean; nodeTransforms?: unknown[] };
type Nuxt = {
  options: { bisel?: ModuleOptions; css: string[]; plugins: unknown[]; build: { transpile: unknown[] }; vue: { compilerOptions?: Compiler } };
  hook(name: "nitro:config", does: (config: { plugins?: string[] }) => void): void;
  hook(name: "vite:extendConfig", does: (config: { plugins?: unknown[] }) => void): void;
};
export type ModuleOptions = Options & {
  /** Bisel's stylesheets to put on every page. Leave the list empty if you bring them yourself. */
  styles?: ("styles" | "loud" | "charts")[];
};

export default function nuxt(inline: ModuleOptions, { options, hook }: Nuxt) {
  const { styles = ["styles"], ...rest } = { ...options.bisel, ...inline };
  options.css.unshift(...styles.map((name) => `@bisel/elements/${name}.css`));
  options.build.transpile.push("@bisel/elements");
  options.plugins.unshift({ src: here("nuxt-client.js"), mode: "client" });
  const { compilerOptions = {} } = options.vue;
  const { isCustomElement } = compilerOptions;
  options.vue.compilerOptions = {
    ...compilerOptions,
    isCustomElement: (tag) => vue.isCustomElement(tag) || Boolean(isCustomElement?.(tag)),
    nodeTransforms: [...(compilerOptions.nodeTransforms ?? []), ...vue.nodeTransforms, drawsData],
  };
  hook("nitro:config", (config) => void (config.plugins ??= []).push(here("nuxt-server.js")));
  hook("vite:extendConfig", (config) => void (config.plugins ??= []).push(bisel(rest)));
}
nuxt.meta = { name: "@bisel/elements", configKey: "bisel" };
nuxt.getMeta = () => nuxt.meta;
