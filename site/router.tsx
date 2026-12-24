/* Just enough of a router: real links, a page loaded before it's shown, and the scroll where it should be. */
import { createContext, startTransition, useContext, useEffect, useMemo, useRef, useState, type ComponentProps, type ComponentType, type ReactNode } from "react";

import { morph } from "bisel";
import { loadInfo, places } from "virtual:docs-index";

import { guides } from "./guides.js";
import { whole } from "./parts/later.js";
import { samples } from "./samples.js";

export type Route = { path: string; title: string; /** For its description. A component's is in the catalog. */ about?: string; load: () => Promise<ComponentType>; /** Without the site's own header and footer. */ bare?: boolean; /** The address to be known by, when it isn't this one. */ canonical?: string };
const base = import.meta.env.BASE_URL.replace(/\/$/, "");
/** Pages end in a slash, as GitHub Pages serves them: without it every link would be a redirect. */
export const url = (path: string) => (path.startsWith("/") ? base + path.replace(/^([^?#]*[^/?#])(?=[?#]|$)/, "$1/") : path);

const demoModules = import.meta.glob<Record<string, ComponentType>>("./demos/*.tsx");
/** Each sample is a folder whose index.tsx has a default export. */
const sampleModules = import.meta.glob<{ default: ComponentType }>("./samples/*/index.tsx");
const sampleRoute = ({ slug, name, kind, about }: (typeof samples)[number], path = `/samples/${slug}`): Route => ({
  path,
  title: `${name}, a ${kind.toLowerCase()} · Bisel`,
  about,
  bare: true,
  canonical: `/samples/${slug}`,
  load: () => (sampleModules[`./samples/${slug}/index.tsx`]?.() ?? import("./pages/missing.js").then((page) => ({ default: page.Missing }))).then((page) => page.default),
});

export const routes: Route[] = [
  { path: "/", title: "Bisel: React components with a machined edge", about: "Tactile React components on the browser’s own dialogs and popovers. Light and dark, English and Spanish, MIT.", load: () => import("./pages/home.js").then((page) => page.Home) },
  { path: guides[0].path, title: "Getting started · Bisel", about: "Install Bisel with or without Tailwind CSS.", load: () => import("./pages/start.js").then((page) => page.Start) },
  { path: guides[1].path, title: "The style · Bisel", about: "Depth, corners, type, colour and motion: the rules every component follows.", load: () => import("./pages/style.js").then((page) => page.Style) },
  { path: guides[2].path, title: "Theming · Bisel", about: "A theme from one colour, a brand colour, a share code, or a few CSS variables.", load: () => import("./pages/theming.js").then((page) => page.Theming) },
  { path: guides[3].path, title: "Speed · Bisel", about: "What each component weighs and takes to draw, and the few things that keep an app quick.", load: () => import("./pages/speed.js").then((page) => page.Speed) },
  { path: "/components", title: "Components · Bisel", about: "Every component, live.", load: () => import("./pages/components.js").then((page) => page.Components) },
  { path: "/samples", title: "Samples · Bisel", about: "Small finished sites made only of Bisel.", load: () => import("./pages/samples.js").then((page) => page.Samples) },
  { path: "/themes", title: "Themes · Bisel", about: "Pick a colour and the wheel finds the ones that go with it. Shuffle, tweak, and send the whole theme as a code.", load: () => import("./pages/themes.js").then((page) => page.Themes) },
  ...samples.map((sample) => sampleRoute(sample)),
  // Where the workshop used to be.
  sampleRoute(samples[0], "/example"),
  ...places.flatMap(({ entries }) => entries).map(({ slug, name }) => ({
    path: `/components/${slug}`,
    title: `${name} · Bisel`,
    load: async () => {
      const [{ componentPage }, demos, info] = await Promise.all([import("./pages/component.js"), demoModules[`./demos/${slug}.tsx`](), loadInfo[slug]()]);
      return componentPage(demos, info);
    },
  })),
];

/** Written as 404.html, which GitHub Pages serves for any address it doesn't know. */
export const missing: Route = { path: "/404", title: "Not found · Bisel", about: "There’s no page here.", load: () => import("./pages/missing.js").then((page) => page.Missing) };

export const find = (pathname: string): Route | undefined => {
  const path = pathname.replace(base, "").replace(/\/(index\.html)?$/, "") || "/";
  return routes.find((route) => route.path === path);
};

const loaded = new Map<Route, ComponentType>();
/** `drawn` is for a page that arrived as HTML: the parts further down can wait. */
export async function prepare(route: Route, drawn = false): Promise<ComponentType> {
  const page = loaded.get(route) ?? (await route.load());
  loaded.set(route, page);
  if (!drawn) await whole();
  return page;
}

const Location = createContext<{ route: Route; go: (href: string) => void }>({ route: routes[0], go: () => {} });
export const useRoute = () => useContext(Location).route;
export const useGo = () => useContext(Location).go;

export function Router({ initial, page, frame: Frame }: { initial: Route; page: ComponentType; frame: ComponentType<{ children: ReactNode }> }) {
  const [now, setNow] = useState({ route: initial, Page: page });
  const current = useRef(initial);
  const show = async (route: Route, after: () => void, going = false) => {
    const Page = await prepare(route);
    // One page turns into the next. Going back is the browser's own gesture, and often has a motion already.
    if (going) morph(() => setNow({ route, Page }));
    else startTransition(() => setNow({ route, Page }));
    document.title = route.title;
    requestAnimationFrame(() => requestAnimationFrame(after));
  };
  const go = (href: string) => {
    const target = new URL(href, location.href);
    const route = find(target.pathname);
    if (!route) return location.assign(href);
    history.replaceState({ y: scrollY }, "");
    history.pushState(null, "", target);
    void show(route, () => {
      const goal = target.hash && document.getElementById(decodeURIComponent(target.hash.slice(1)));
      if (goal) goal.scrollIntoView();
      else scrollTo(0, 0);
      document.getElementById("main")?.focus({ preventScroll: true });
    }, true);
  };
  useEffect(() => {
    history.scrollRestoration = "manual";
    const onPop = (event: PopStateEvent) => {
      const route = find(location.pathname);
      if (!route) return;
      const y: unknown = event.state?.y;
      const there = route === current.current;
      const settle = () => {
        const goal = there && y === undefined && location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (goal) goal.scrollIntoView();
        // Within a page, an address that isn't a place on it is the page's own business.
        else if (y !== undefined || !there || !location.hash) scrollTo(0, Number(y ?? 0));
      };
      if (there) settle();
      else void show(route, settle);
    };
    // A link to somewhere else on the page: where it was read from, to come back to.
    const onLink = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest('a[href^="#"]');
      if (link && !link.closest("[data-demo]")) history.replaceState({ ...history.state, y: scrollY }, "");
    };
    addEventListener("popstate", onPop);
    addEventListener("click", onLink, true);
    return () => {
      removeEventListener("popstate", onPop);
      removeEventListener("click", onLink, true);
    };
  }, []);
  const { route, Page } = now;
  const latest = useRef(go);
  useEffect(() => {
    current.current = route;
    latest.current = go;
  });
  // The same for as long as the page is, or parts still waiting for their script would be drawn from nothing.
  const value = useMemo(() => ({ route, go: (href: string) => latest.current(href) }), [route]);
  const content = <Page key={route.path} />;
  return <Location value={value}>{route.bare ? content : <Frame>{content}</Frame>}</Location>;
}

/** Bisel's link prop: site paths go through the router, the rest are the browser's. */
export function Link({ href = "", onClick, ...props }: ComponentProps<"a">) {
  const { go } = useContext(Location);
  const inside = href.startsWith("/");
  const target = url(href);
  return (
    <a
      href={target}
      onPointerEnter={() => {
        const route = inside && find(target);
        if (route) void prepare(route);
      }}
      onClick={(event) => {
        onClick?.(event);
        // The demos' own links lead nowhere, and shouldn't move the page.
        if (href.startsWith("#") && (event.target as Element).closest("[data-demo]")) return event.preventDefault();
        if (!inside || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        go(target);
      }}
      {...props}
    />
  );
}
