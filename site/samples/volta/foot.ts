/* Where the glass ends and what's pressed begins. */
import { useEffect, type RefObject } from "react";

/** What pops up at the foot of the page belongs on the glass, and not over what a hand is on its way to. */
export function useFoot(edge: RefObject<HTMLElement | null>, wide = false) {
  useEffect(() => {
    const [{ style }, element] = [document.documentElement, edge.current!];
    // All of the page takes these from there: said again only when they're other than they were.
    const said: Record<string, string> = {};
    const say = (name: string, value: string) => said[name] !== value && style.setProperty(name, (said[name] = value));
    const measure = () => {
      const { top } = element.getBoundingClientRect();
      say("--bisel-bar-space", `${Math.max(0, Math.round(innerHeight - top))}px`);
      // Over the road, and not over the panel beside it.
      const panel = wide ? element.parentElement!.querySelector(".volta-panel") : null;
      say("--volta-lean", `${panel ? -Math.round(panel.getBoundingClientRect().width / 2 + 6) : 0}px`);
    };
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    watch.observe(document.documentElement);
    return () => {
      watch.disconnect();
      style.removeProperty("--bisel-bar-space");
      style.removeProperty("--volta-lean");
    };
  }, [edge, wide]);
}
