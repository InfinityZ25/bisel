# How a release is made

A tag makes it. Push one like `v0.10.0`, and `.github/workflows/release.yml` checks everything, packs every package here, puts them on npm and attaches the same files to a release on GitHub. Nobody types `npm publish`, and there's no token to keep: npm knows that workflow and takes packages from nowhere else.

The packages are `@bisel/react`, at the root, and whatever is in `packages/` and isn't `"private": true`. They go out together with one number. npm turned down just `bisel`, so they share the name of an organisation there, and only its members can add to it.

## Each time

1. **The number.** `node scripts/release.mjs version 0.10.0` writes it in every `package.json` and lockfile. While it starts with 0, the last figure is for what's mended, and the middle one for what's new and for anything people have to change.
2. **What's different.** In [CHANGELOG.md](../CHANGELOG.md), under `## 0.10.0 (2027-01-20)`, with the day it goes out. That part becomes the notes on GitHub, so write it to whoever will upgrade. If they have to change something, say what.
3. **On main, and green.** The site goes out with every push to main, so what it says about a new version is read before the version is there. Leave little time between this and the tag.
4. **A rehearsal**, if anything about the packages or the workflow changed:

   ```sh
   gh workflow run release.yml --ref main
   ```

   It does everything but publish. A warning that npm doesn't know this workflow means that the last part of this page hasn't been done for that package.
5. **The tag.**

   ```sh
   git tag -s v0.10.0 -m "Bisel 0.10.0"
   git push origin v0.10.0
   ```

It takes about twenty minutes, nearly all of it the browser tests. Then npm looks each package over before anyone can install it: five minutes as a rule, sometimes fifteen or more. `npm view @bisel/react dist-tags` says when it's there.

## A beta

A number with a hyphen, like `0.10.0-beta.1`, goes out as `next`, and only whoever asks for `@bisel/react@next` gets it. It can share the part of the changelog of the version it leads to. Afterwards `next` stays where it is until it's moved: `npm dist-tag add @bisel/react@0.10.0 next`.

## When it fails

A version can't be put on npm twice, even if it's taken away again.

- **Before anything was published**: mend it, move nothing. If it only stumbled, press "Re-run failed jobs". If the code has to change, commit that, and raise the number.
- **Half-way, with some of the packages out**: press "Re-run failed jobs". It publishes the very files it had packed, leaves alone what npm has already, and goes on from there.
- **It says npm has another package with that number**: the contents changed and the number didn't. Raise the number, for all of them.
- **A broken version is out**: publish a mended one with the next number, and tell whoever has the other: `npm deprecate @bisel/react@0.10.0 "Use 0.10.1: …"`.

Never move a tag that has been pushed.

## To look at a package first

```sh
node scripts/release.mjs pack
```

leaves each one in `release/`, with the notes. While Bisel is packed, the repository's `AGENTS.md` makes room for the package's own and then comes back, so don't have anything else reading that file at the time. If it's stopped half-way, `node scripts/pack.mjs --back` puts it in its place.

## The first time, and for every new package

npm only trusts a workflow with a package that exists, so its name has to be there first. This takes whoever owns it on npm, once, about ten minutes, with npm 11.15 or later.

1. An account on [npmjs.com](https://www.npmjs.com/signup), with two-factor on. A passkey is the easiest. Don't sign in with a recovery code: npm then stops you from publishing for three days.
2. With the packages on main and the rehearsal green, in a terminal in the repository:

   ```sh
   node scripts/release.mjs start
   ```

   It asks you to sign in, sends npm an empty placeholder for each new name, waits until npm has looked it over, and has npm trust `release.yml`. Your browser opens to approve it, perhaps once for each package. If it stops, run it again.
3. The rehearsal once more. It should have no warnings now.
4. The tag, **within two days**. A trust nobody has used by then runs out. If it does, `npm trust list @bisel/react` gives its number, `npm trust revoke @bisel/react --id …` takes it away, and `start` makes another.

On npmjs.com a `0.0.0-placeholder` stays behind under Staged Packages. Leave it there. Rejecting it can take the whole package with it, and approving it publishes nothing anyone wants.

Two things are worth doing once the first version is out:

- **Only main and version tags may publish.** On GitHub, under Settings, Environments, `npm`, allow the branch `main` and the tags `v*`, and nothing else. As it is, any branch could, with a workflow of its own.
- **No tokens.** `npm access set mfa=publish @bisel/react`, and the same for the others. Nothing here uses one, so nothing should be able to.
