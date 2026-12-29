// @ts-expect-error The plugin for Vite makes it.
import "virtual:bisel-elements";
// @ts-expect-error Nuxt's own, which only a site made with it has.
import { defineNuxtPlugin } from "nuxt/app";

export default defineNuxtPlugin({ name: "bisel-elements" });
