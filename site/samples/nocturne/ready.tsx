import { lazy, useState, type ComponentType } from "react";

/**
 * A piece of the house that's fetched when it's wanted, or before. Once it's
 * here it's simply here: a lazy one that has long arrived still makes a page
 * wait a moment, and a moment is what a picture coming off a shelf hasn't got.
 */
export function ready<Props extends object>(fetch: () => Promise<ComponentType<Props>>) {
  let here: ComponentType<Props> | null = null;
  let coming: Promise<ComponentType<Props>> | null = null;
  const bring = () => (coming ??= fetch().then((it) => (here = it), (trouble: unknown) => {
    // Whoever wants it next asks again.
    coming = null;
    throw trouble;
  }));
  const Late = lazy(() => bring().then((it) => ({ default: it }))) as unknown as ComponentType<Props>;
  function Ready(props: Props) {
    // The one it began with, for as long as it's on the page.
    const [It] = useState(() => here ?? Late);
    return <It {...props} />;
  }
  return Object.assign(Ready, { /** Has it here before anybody asks. If that can't be, nobody has asked yet. */ bring: () => bring().then(() => {}, () => {}) });
}

/** When there's nothing else to do, or soon. */
export function whenIdle(work: () => void) {
  if (!("requestIdleCallback" in window)) {
    const timer = setTimeout(work, 200);
    return () => clearTimeout(timer);
  }
  const asked = requestIdleCallback(work, { timeout: 600 });
  return () => cancelIdleCallback(asked);
}
