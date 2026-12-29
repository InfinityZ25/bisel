/*
 * What goes to npm: every package here that isn't private, all with one version.
 *
 *   node scripts/release.mjs start           once for a new package, by whoever owns it on npm: makes the name
 *                                            and has npm take it from release.yml. Two days at most before the tag
 *   node scripts/release.mjs version 0.9.0   writes it in each package.json and lockfile
 *   node scripts/release.mjs check           they agree, with the tag too, and CHANGELOG.md has a part for it
 *   node scripts/release.mjs pack            a tarball of each in release/, and the notes beside them
 *   node scripts/release.mjs publish         those tarballs. With --dry-run, all of it but the last step
 *
 * docs/releasing.md says when to use which.
 *
 * One of them can fail when others are out already, and a version can't be published twice. So all are tried
 * without publishing first, and whatever npm has with the same bytes is left alone: running it again goes on
 * from where it stopped.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const out = resolve(root, "release");
const registry = process.env.npm_config_registry ?? "https://registry.npmjs.org/";
const [what, ...rest] = process.argv.slice(2);

const read = (folder) => JSON.parse(readFileSync(resolve(folder, "package.json"), "utf8"));
// Bisel first: the others may need it.
const nested = resolve(root, "packages");
const folders = [root, ...(existsSync(nested) ? readdirSync(nested).sort().map((name) => resolve(nested, name)) : [])]
  .filter((folder) => existsSync(resolve(folder, "package.json")) && !read(folder).private);
const { version } = read(root);

function stop(message) {
  console.error(process.env.GITHUB_ACTIONS ? `::error::${message}` : message);
  process.exit(1);
}
/** What npm calls its tarball: @bisel/react is bisel-react. */
const plain = (name) => name.replace(/^@/, "").replace("/", "-");
const warn = (message) => console.log(process.env.GITHUB_ACTIONS ? `::warning::${message}` : message);

/** Its part of CHANGELOG.md. A beta can go by the version it leads to. */
function notes() {
  const parts = readFileSync(resolve(root, "CHANGELOG.md"), "utf8").split(/^## /m).slice(1);
  const part = [version, version.split("-")[0]].map((each) => parts.find((text) => text.split(/\s/, 1)[0] === each)).find(Boolean);
  return part?.slice(part.indexOf("\n")).trim();
}

function check() {
  const others = folders.map(read).filter((each) => each.version !== version);
  if (others.length) stop(`Bisel is ${version}, but ${others.map((each) => `${each.name} is ${each.version}`).join(" and ")}. Run: node scripts/release.mjs version ${version}`);
  if (process.env.GITHUB_REF_TYPE === "tag" && process.env.GITHUB_REF_NAME !== `v${version}`) stop(`The tag is ${process.env.GITHUB_REF_NAME}, and package.json says ${version}.`);
  if (!notes()) stop(`CHANGELOG.md says nothing under "## ${version}".`);
  console.log(`${folders.map((folder) => read(folder).name).join(", ")}: ${version}`);
}

function pack() {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out);
  for (const folder of folders) execFileSync("npm", ["pack", "--pack-destination", out], { cwd: folder, stdio: "inherit" });
  writeFileSync(resolve(out, "notes.md"), `${notes()}\n`);
}

/** Whether npm has it. The same version with other contents is a mistake, and says so. */
async function there({ name, file }) {
  const response = await fetch(new URL(`${name}/${version}`, registry));
  if (response.status === 404) return false;
  if (!response.ok) stop(`npm answered ${response.status} when asked for ${name}@${version}. Run it again.`);
  const { dist } = await response.json();
  if (dist.integrity === `sha512-${createHash("sha512").update(readFileSync(file)).digest("base64")}`) return true;
  const message = `npm has another ${name}@${version}. Raise the version.`;
  if (!rehearsal) stop(message);
  warn(message);
  return true;
}

const rehearsal = rest.includes("--dry-run");
function send({ name, file }, dry) {
  const tag = version.includes("-") ? ["--tag", "next"] : [];
  const { status, stdout, stderr } = spawnSync("npm", ["publish", file, "--provenance", ...tag, ...(dry ? ["--dry-run"] : [])], { encoding: "utf8" });
  const said = `${stdout}${stderr}`;
  // While npm looks a version over it can't be seen yet, and can't be sent again either.
  if (status !== 0 && /cannot publish over/i.test(said)) return warn(`npm has ${name}@${version} already.`);
  if (status !== 0) stop(`${name}@${version} didn't go: ${said.split("\n").filter((line) => line.startsWith("npm error")).join(" ") || said}`);
  // In a dry run it only mentions it.
  if (dry && /requires you to be logged in/.test(said)) (rehearsal ? warn : stop)(`npm doesn't know this workflow as a publisher of ${name}.`);
  console.log(`${name}@${version} ${dry ? "could go" : "is on its way"}${tag.length ? " as next" : ""}`);
}

async function publish() {
  const all = folders.map(read).map(({ name }) => ({ name, file: resolve(out, `${plain(name)}-${version}.tgz`) }));
  const left = [];
  for (const each of all) {
    if (await there(each)) console.log(`${each.name}@${version} is there`);
    else left.push(each);
  }
  for (const each of left) send(each, true);
  if (!rehearsal) for (const each of left) send(each, false);
}

/** npm only trusts a workflow with a package that exists, and it makes one, empty, when something is staged under a new name. */
async function start() {
  const run = (...args) => {
    if (spawnSync("npm", args, { stdio: "inherit" }).status !== 0) stop(`npm ${args.join(" ")} didn't work. This can be run again.`);
  };
  const latest = async (name) => {
    const response = await fetch(new URL(name, registry));
    return response.ok ? (await response.json())["dist-tags"]?.latest : undefined;
  };
  if (spawnSync("npm", ["whoami"]).status !== 0) run("login");
  const fresh = [];
  for (const { name, license, repository } of folders.map(read)) {
    const now = await latest(name);
    if (now && now !== "0.0.0-stage") continue;
    fresh.push(name);
    if (now) continue;
    // Never approved, and never to be rejected: npm takes the whole package away with it.
    const empty = mkdtempSync(join(tmpdir(), `${plain(name)}-`));
    writeFileSync(join(empty, "package.json"), JSON.stringify({ name, version: "0.0.0-placeholder", description: "The name, until the first release.", license, repository }));
    run("stage", "publish", empty, "--tag", "placeholder", "--access", "public");
  }
  for (const name of fresh) {
    console.log(`Waiting for npm to look ${name} over. It can take ten minutes.`);
    while (!(await latest(name))) await new Promise((done) => setTimeout(done, 15_000));
  }
  const repository = /github\.com\/(.+?)(\.git)?$/.exec(read(root).repository.url)[1];
  // The second time round it turns down what it knows already, and that mustn't keep it from the others.
  const refused = fresh.filter((name) => spawnSync("npm", ["trust", "github", name, "--repo", repository, "--file", "release.yml", "--env", "npm", "--allow-publish", "--yes"], { stdio: "inherit" }).status !== 0);
  if (refused.length) stop(`npm didn't take the workflow for ${refused.join(" and ")}. If that's because it has it already, all is well: npm trust list ${refused[0]}. Or else run this again.`);
  if (fresh.length) console.log(`Tag v${version} within two days, or npm forgets.`);
}

if (what === "start") await start();
else if (what === "version" && rest[0]) for (const folder of folders) execFileSync("npm", ["version", rest[0], "--no-git-tag-version", "--allow-same-version"], { cwd: folder, stdio: "inherit" });
else if (what === "check") check();
else if (what === "pack") pack();
else if (what === "publish") await publish();
else stop("Say what: start, version, check, pack or publish.");
