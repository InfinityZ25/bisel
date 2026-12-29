declare module "virtual:measure-styles";
declare module "virtual:measure-subjects" {
  export const subjects: Record<string, (() => Promise<Record<string, unknown>>) | undefined>;
}
