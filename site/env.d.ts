declare module "*?code" {
  const snippet: { code: string; html: string };
  export default snippet;
}
declare module "virtual:docs-index" {
  export const places: { group: string; entries: { slug: string; name: string }[] }[];
  export const loadInfo: Record<string, () => Promise<import("./plugins.js").PageInfo>>;
}

/** What each of Bisel's class names is called on the page, by what its sources call it. */
declare module "virtual:bisel-names" {
  const names: Record<string, string>;
  export default names;
}
