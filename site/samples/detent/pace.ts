/*
 * How finely it can be drawn and still keep up. A card that's late every time
 * gets fewer dots to draw, a step at a time. If fewer didn't make it any
 * quicker, something else is late: it gets them back, and is left alone.
 */
const TOGETHER = 12;
const COARSEST = 0.45;
/** So many in a row, each so long in coming, isn't a page that's busy for a moment: nothing here can draw this. */
const CRAWL = 50;
const CRAWLS = 8;

export function makePace() {
  let [count, sum] = [0, 0];
  /** The quickest this screen has been. It may show 120 a second, or 60, or 60 today because the battery's low. */
  let best = Infinity;
  let poor = 0;
  let share = 1;
  let before: number | null = null;
  let done = false;
  let crawls = 0;
  let crawling = false;
  return {
    /** Another picture, so many seconds after the last. Says what share of the dots the next should have. */
    next(seconds: number) {
      const gap = seconds * 1000;
      crawls = gap > CRAWL ? crawls + 1 : 0;
      if (crawls >= CRAWLS && !crawling) {
        [crawling, share, before, done] = [true, 1, null, false];
        [count, sum, poor] = [0, 0, 0];
        return share;
      }
      // Away for a while isn't late.
      if (done || gap <= 0 || gap > 200) return share;
      sum += gap;
      if (++count < TOGETHER) return share;
      const mean = sum / count;
      [count, sum] = [0, 0];
      best = Math.min(best, mean);
      // On a screen that's never been quick, 60 a second is what's wanted. Of one that crawled, 30.
      const enough = crawling ? 40 : Math.max(Math.min(best, 16.7) * 1.35, 10);
      poor = mean > enough ? poor + 1 : 0;
      if (poor < 3) return share;
      poor = 0;
      if (before !== null && mean > before * 0.92) {
        done = true;
        share = Math.min(1, share / 0.8);
      } else if (share * 0.8 < COARSEST) done = true;
      else [before, share] = [mean, share * 0.8];
      return share;
    },
    /** It stood still, and what comes next isn't a gap. */
    rest() {
      [count, sum, crawls] = [0, 0, 0];
    },
    get share() { return share; },
    /** Whether it's so far behind that fewer dots alone won't do. */
    get crawling() { return crawling; },
  };
}
