/* Node's own, asked of jest: the rest of this is typed for a phone, which has no files. */
const { existsSync, readFileSync } = jest.requireActual<{ existsSync: (path: string) => boolean; readFileSync: (path: string, encoding: "utf8") => string }>("node:fs");
const { dirname, join } = jest.requireActual<{ dirname: (path: string) => string; join: (...parts: string[]) => string }>("node:path");

/** A file of the library this one is a part of, looked for upwards: the tests are also run from inside of a package that's been packed. */
export function fromLibrary(path: string): string {
  const here = dirname(expect.getState().testPath ?? "/");
  for (let folder = here; ; folder = dirname(folder)) {
    if (existsSync(join(folder, path))) return readFileSync(join(folder, path), "utf8");
    if (folder === dirname(folder)) throw new Error(`There's no ${path} above ${here}`);
  }
}
