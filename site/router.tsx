/* Just enough of a router: real links, a page loaded before it's shown, and the scroll where it should be. */
import { createContext, startTransition, useContext, useEffect, useMemo, useRef, useState, type ComponentProps, type ComponentType, type ReactNode } from "react";

import { morph } from "@bisel/react";
import { loadInfo, places } from "virtual:docs-index";

import { dressRest } from "./dress.js";
import { whole } from "./parts/later.js";
import { samples } from "./samples.js";

export type Route = { path: string; title: string; load: () => Promise<ComponentType>; /** Without the site's own header and footer. */ bare?: boolean; /** The address to be known by, when it isn't this one. */ canonical?: string };
const base = import.meta.env.BASE_URL.replace(/\/$/, "");
/** Pages end in a slash, as GitHub Pages serves them: without it every link would be a redirect. */
export const url = (path: string) => (path.startsWith("/") ? base + path.replace(/^([^?#]*[^/?#])(?=[?#]|$)/, "$1/") : path);

const demoModules = import.meta.glob<Record<string, ComponentType>>("./demos/*.tsx");
/** Each sample is a folder whose index.tsx has a default export. */
const sampleModules = import.meta.glob<{ default: ComponentType }>("./samples/*/index.tsx");
const sampleRoute = ({ slug, name, kind }: (typeof samples)[number], path = `/samples/${slug}`): Route => ({
  path,
  title: `${name}: ${kind.toLowerCase()} · Bisel`,
  bare: true,
  canonical: `/samples/${slug}`,
  load: () => (sampleModules[`./samples/${slug}/index.tsx`]?.() ?? import("./pages/missing.js").then((page) => ({ default: page.Missing }))).then((page) => page.default),
});

export const routes: Route[] = [
  { path: "/", title: "Bisel: React components with a machined edge", load: () => import("./pages/home.js").then((page) => page.Home) },
  { path: "/docs/start", title: "Getting started · Bisel", load: () => import("./pages/start.js").then((page) => page.Start) },
  { path: "/docs/agents", title: "With your agent · Bisel", load: () => import("./pages/agents.js").then((page) => page.Agents) },
  { path: "/docs/style", title: "The style · Bisel", load: () => import("./pages/style.js").then((page) => page.Style) },
  { path: "/docs/theming", title: "Theming · Bisel", load: () => import("./pages/theming.js").then((page) => page.Theming) },
  { path: "/docs/speed", title: "Speed · Bisel", load: () => import("./pages/speed.js").then((page) => page.Speed) },
  { path: "/docs/feel", title: "Feel · Bisel", load: () => import("./pages/feel.js").then((page) => page.Feel) },
  { path: "/docs/light", title: "Light · Bisel", load: () => import("./pages/light.js").then((page) => page.Light) },
  { path: "/docs/functions", title: "Functions · Bisel", load: () => import("./pages/functions.js").then((page) => page.Functions) },
  { path: "/docs/names", title: "Names · Bisel", load: () => import("./pages/names.js").then((page) => page.Names) },
  { path: "/components", title: "Components · Bisel", load: () => import("./pages/components.js").then((page) => page.Components) },
  { path: "/samples", title: "Samples · Bisel", load: () => import("./pages/samples.js").then((page) => page.Samples) },
  { path: "/themes", title: "Themes · Bisel", load: () => import("./pages/themes.js").then((page) => page.Themes) },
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
export const missing: Route = { path: "/404", title: "Not found · Bisel", load: () => import("./pages/missing.js").then((page) => page.Missing) };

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

/** Something stands over the page, or is on its way from it. */
const covered = () => document.querySelector("dialog:modal, dialog[data-leaving]") !== null;
/** The page is read from its start. Under something that's open it can't have the focus until that has given it back. */
const begin = () => {
  const start = () => document.getElementById("main")?.focus({ preventScroll: true });
  const over = document.querySelector("dialog:modal");
  if (over) over.addEventListener("close", start, { once: true });
  else start();
};

export function Router({ initial, page, frame: Frame }: { initial: Route; page: ComponentType; frame: ComponentType<{ children: ReactNode }> }) {
  const [now, setNow] = useState<{ route: Route; Page: ComponentType; /** What's to be done once it's there. */ settle?: () => void }>({ route: initial, Page: page });
  const current = useRef(initial);
  const show = async (route: Route, after: () => void, going = false) => {
    const Page = await prepare(route);
    // One page turns into the next. Going back is the browser's own gesture, and often has a motion already.
    const change = (settle?: () => void) => {
      dressRest();
      setNow({ route, Page, settle });
    };
    // Nobody sees it turn under a sheet or the search. It has changed by the time they've gone from over it, and holds up none of their movement.
    const under = going && covered();
    if (under) startTransition(() => change(after));
    else if (going) morph(change);
    else startTransition(() => change());
    document.title = route.title;
    document.querySelector('link[type="text/markdown"]')?.setAttribute("href", `${base}${(route.canonical ?? route.path).replace(/^\/$/, "/index")}.md`);
    if (!under) requestAnimationFrame(() => requestAnimationFrame(after));
  };
  useEffect(() => void now.settle?.(), [now]);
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
      begin();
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

/** How long a hand is over a link before it's on its way there, and not past it. In milliseconds. */
const MEANT = 60;

/** Bisel's link prop: site paths go through the router, the rest are the browser's. */
export function Link({ href = "", onClick, ...props }: ComponentProps<"a">) {
  const { go } = useContext(Location);
  const inside = href.startsWith("/");
  const target = url(href);
  const soon = useRef<ReturnType<typeof setTimeout>>(undefined);
  const fetch = () => {
    clearTimeout(soon.current);
    const route = inside && find(target);
    if (route) void prepare(route);
  };
  return (
    <a
      href={target}
      // Reading a page's script holds up a frame or two: not for every link the hand goes past.
      onPointerEnter={(event) => event.pointerType === "mouse" && (soon.current = setTimeout(fetch, MEANT))}
      onPointerLeave={() => clearTimeout(soon.current)}
      onPointerDown={fetch}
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
