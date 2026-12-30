/*
 * @bisel/elements/sveltekit, in src/hooks.server.js:
 *
 *     export { handle } from "@bisel/elements/sveltekit";
 *
 * and in vite.config.js, so that the page has its elements before Svelte takes
 * it over:
 *
 *     import bisel from "@bisel/elements/vite";
 *     export default defineConfig({ plugins: [sveltekit(), bisel()] });
 */
import { draw } from "@bisel/elements/server";

type Piece = { html: string; done: boolean };
type Resolve<Event> = (event: Event, options?: { transformPageChunk?: (piece: Piece) => string }) => Response | Promise<Response>;

/** With hooks of your own, put this one first: sequence(handle, yours). */
export function handle<Event>({ event, resolve }: { event: Event; resolve: Resolve<Event> }) {
  let page = "";
  return resolve(event, {
    transformPageChunk({ html, done }) {
      page += html;
      return done ? draw(page) : "";
    },
  });
}
