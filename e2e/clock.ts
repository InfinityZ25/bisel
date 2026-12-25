import type { Page } from "@playwright/test";

/**
 * From here on time only goes when it's sent. Without a graphics card a machine
 * takes seconds over a press, and meanwhile a film would run on, a rest would
 * end, and what can be undone would have gone.
 *
 * The clock stops first and only then looks at the time it's been given. A slow
 * machine may have gone past that by then, and it says so, but it has stopped:
 * asked again, it can't be late.
 */
export async function hold(page: Page) {
  const stop = async () => page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await stop().catch(stop);
}
