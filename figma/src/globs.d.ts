/** What scripts/build.ts puts in place of an import of every file in a folder. */
declare module "families:all" {
  const families: import("./kit/define.ts").Family[];
  export default families;
}
declare module "examples:all" {
  const examples: import("./examples.ts").Example[];
  export default examples;
}
declare module "guides:all" {
  const guides: import("./docs/gallery.ts").Guide[];
  export default guides;
}
