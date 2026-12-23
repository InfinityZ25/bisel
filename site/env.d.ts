declare module "*?code" {
  const snippet: { code: string; html: string };
  export default snippet;
}
declare module "virtual:docs-index" {
  export const loadInfo: Record<string, () => Promise<{ demos: import("./plugins.js").DemoInfo[]; api: import("./plugins.js").ApiInfo[] }>>;
}
