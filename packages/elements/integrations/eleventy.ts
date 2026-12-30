/*
 * @bisel/elements/eleventy, in eleventy.config.js:
 *
 *     import bisel from "@bisel/elements/eleventy";
 *     export default (config) => { config.addPlugin(bisel); };
 */
import { draw } from "@bisel/elements/server";

type This = { page?: { outputPath?: string | false } };
type Config = { addTransform(name: string, does: (this: This, content: string) => string): void };

export default function bisel(config: Config) {
  config.addTransform("bisel-elements", function (content) {
    return String(this.page?.outputPath ?? "").endsWith(".html") ? draw(content) : content;
  });
}
