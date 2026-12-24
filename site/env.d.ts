declare module "*?code" {
  const snippet: { code: string; html: string };
  export default snippet;
}
declare module "virtual:docs-index" {
  export const places: { group: string; entries: { slug: string; name: string }[] }[];
  export const loadInfo: Record<string, () => Promise<import("./plugins.js").PageInfo>>;
}

/** What the page about agents shows, from scripts/agents.ts. */
declare module "virtual:agents" {
  const made: import("./plugins.js").ForAgents;
  export default made;
}
/** Everything that isn't a component, from its sources. */
declare module "virtual:functions" {
  const parts: import("./plugins.js").FunctionPart[];
  export default parts;
}

/** What other libraries call things, with where to find ours. */
declare module "virtual:names" {
  const parts: import("./plugins.js").NamePart[];
  export default parts;
}

/** What each of Bisel's class names is called on the page, by what its sources call it. */
declare module "virtual:bisel-names" {
  const names: Record<string, string>;
  export default names;
}
