/*
 * Runs before anything on the page. It's always the same moment there, chance
 * always falls the same way, and everything can be told to stand still: a picture
 * and what's written about it have to be of the same instant.
 */
(() => {
  // A Friday morning in the examples' own time: their days are round this one.
  const NOW = new Date(2027, 1, 19, 10, 0, 0).getTime();
  const Clock = Date;
  class Held extends Clock {
    constructor(...from: ConstructorParameters<typeof Date> | []) {
      super(...((from.length ? from : [NOW]) as [number]));
    }
    static override now() {
      return NOW;
    }
  }
  window.Date = Held as DateConstructor;

  let seed = 20270219;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };

  const own = { requestAnimationFrame: window.requestAnimationFrame.bind(window), setTimeout: window.setTimeout.bind(window), setInterval: window.setInterval.bind(window) };
  let still = false;
  const unless = <Call extends (...given: never[]) => void>(call: Call | string) => (...given: Parameters<Call>) => {
    if (!still && typeof call === "function") call(...given);
  };
  window.requestAnimationFrame = (call) => own.requestAnimationFrame(unless(call));
  window.setTimeout = ((call: () => void, wait?: number, ...given: never[]) => own.setTimeout(unless(call), wait, ...given)) as typeof setTimeout;
  window.setInterval = ((call: () => void, wait?: number, ...given: never[]) => own.setInterval(unless(call), wait, ...given)) as typeof setInterval;

  const frame = () => new Promise<void>((done) => own.requestAnimationFrame(() => done()));
  const running = () => document.getAnimations().filter((each) => each.playState === "running" && each.timeline === document.timeline);
  /** Ends what's moving and waits for what follows from it, until nothing has changed for a while. Says whether it ever got there. */
  async function settle({ quiet = 14, limit = 2600, finish = true } = {}) {
    await document.fonts.ready;
    await Promise.all([...document.images].map((each) => each.decode().catch(() => {})));
    let since = 0;
    const seen = new MutationObserver((changes) => {
      if (changes.some((each) => !(each.type === "attributes" && each.attributeName === "data-measure"))) since = 0;
    });
    seen.observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
    const from = performance.now();
    while (since < quiet && performance.now() - from < limit) {
      since += 1;
      for (const each of running()) {
        const { endTime } = each.effect?.getComputedTiming() ?? {};
        if (endTime === Infinity) continue;
        since = 0;
        if (finish) each.finish();
      }
      await frame();
    }
    seen.disconnect();
    return since >= quiet;
  }
  /** From here on nothing on the page moves by itself. What goes round for ever is put where it begins. */
  function hold() {
    still = true;
    for (const each of running()) {
      each.pause();
      each.currentTime = 0;
    }
  }
  Object.assign(window, { measuring: { settle, hold } });
})();
