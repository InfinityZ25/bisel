/* A page with every picture on it, small, to see at once what there is. */
export type Shown = { file: string; json: string; /** open, hover, touch… Nothing when it's at rest. */ shows?: string; scheme: "light" | "dark"; width: number; height: number; redrawn?: number; live?: boolean };
export type Entry = { slug: string; name: string; group: string; about: string; exports: string[]; examples: { name: string; title: string; caption?: string; pictures: Shown[] }[]; problems: string[] };

const safe = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

export function sheet(components: Entry[]): string {
  const groups = [...new Set(components.map(({ group }) => group))];
  const card = (slug: string, title: string, { file, json, shows, scheme, width, height, redrawn }: Shown) =>
    `<figure data-scheme="${scheme}"${shows ? " data-extra" : ""}><a href="${slug}/${file}"><img loading="lazy" src="${slug}/${file}" alt="${safe(`${title}${shows ? `, ${shows}` : ""}, ${scheme}`)}" width="${width}" height="${height}" /></a><figcaption><span>${safe(title)}${shows ? ` <b>${shows}</b>` : ""}</span><a href="${slug}/${json}">${width}×${height}${redrawn === undefined ? "" : ` · ${redrawn}`}</a></figcaption></figure>`;
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Bisel, measured</title>
<style>
  :root { color-scheme: light; --canvas: #f6f5f2; --surface: #fff; --line: #e6e3dd; --ink: #1b1a18; --ink-2: #56534d; --ink-3: #6c6961; --accent: #1b70a2; }
  :root:has(#dark:checked) { color-scheme: dark; --canvas: #111213; --surface: #1a1b1d; --line: #2c2e32; --ink: #ecebe8; --ink-2: #b8b5af; --ink-3: #98958f; --accent: #509dd2; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--canvas); color: var(--ink); font: 14px/22px "Geist Variable", Geist, ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
  header { position: sticky; top: 0; z-index: 1; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 20px; padding: 12px 24px; background: var(--canvas); border-bottom: 1px solid var(--line); }
  h1 { margin: 0; font-size: 16px; line-height: 24px; font-weight: 600; }
  input[type="search"] { height: 36px; flex: 1 1 14rem; max-width: 22rem; padding: 0 14px; border: 1px solid #8d897f; border-radius: 999px; background: var(--surface); color: inherit; font: inherit; }
  :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  label { display: inline-flex; align-items: center; gap: 6px; }
  main { padding: 8px 24px 64px; }
  h2 { margin: 40px 0 0; font-size: 20px; line-height: 28px; font-weight: 600; letter-spacing: -0.014em; }
  section { padding-top: 24px; content-visibility: auto; contain-intrinsic-size: auto 400px; }
  h3 { margin: 0; font-size: 16px; line-height: 24px; font-weight: 600; }
  section > p { margin: 0 0 12px; color: var(--ink-2); }
  .row { display: flex; flex-wrap: wrap; align-items: end; gap: 16px; }
  figure { margin: 0; max-width: 100%; }
  figure a { display: block; color: inherit; }
  img { display: block; width: auto; height: auto; max-width: min(100%, 380px); max-height: 280px; border-radius: 8px; box-shadow: 0 0 0 1px var(--line); }
  figcaption { display: flex; justify-content: space-between; gap: 12px; max-width: 380px; padding-top: 4px; font-size: 12px; line-height: 18px; color: var(--ink-3); }
  figcaption span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  figcaption b { font-weight: 500; color: var(--accent); }
  figcaption a { flex: none; font-variant-numeric: tabular-nums; }
  :root:has(#light:checked) [data-scheme="dark"], :root:has(#dark:checked) [data-scheme="light"]:not([data-only]), :root:has(#rest:checked) [data-extra], [hidden] { display: none; }
</style>
<header>
  <h1>Bisel, measured</h1>
  <input type="search" placeholder="Find a component" aria-label="Find a component" />
  <label><input type="radio" name="scheme" id="light" checked /> Light</label>
  <label><input type="radio" name="scheme" id="dark" /> Dark</label>
  <label><input type="radio" name="scheme" id="both" /> Both</label>
  <label><input type="checkbox" id="rest" /> Only at rest</label>
</header>
<main>
${groups.map((group) => `<h2>${safe(group)}</h2>\n${components.filter((each) => each.group === group).map(({ slug, name, about, examples }) => `<section id="${slug}" data-find="${safe(`${slug} ${name}`.toLowerCase())}"><h3>${safe(name)}</h3><p>${safe(about)}</p><div class="row">${examples.flatMap(({ name, title, pictures }) => pictures.map((each) => card(slug, title.length > 48 ? name : title, each).replace("<figure", /touch/.test(each.shows ?? "") ? "<figure data-only" : "<figure"))).join("\n")}</div></section>`).join("\n")}`).join("\n")}
</main>
<script>
  const find = document.querySelector("input[type=search]");
  find.addEventListener("input", () => {
    for (const each of document.querySelectorAll("section")) each.hidden = !each.dataset.find.includes(find.value.trim().toLowerCase());
    for (const each of document.querySelectorAll("h2")) { let next = each.nextElementSibling; while (next && next.localName === "section" && next.hidden) next = next.nextElementSibling; each.hidden = !next || next.localName !== "section"; }
  });
</script>
</html>
`;
}
