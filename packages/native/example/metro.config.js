const { getDefaultConfig } = require("expo/metro-config");
const { existsSync } = require("node:fs");
const { join, resolve } = require("node:path");

const library = resolve(__dirname, "..");
const root = resolve(library, "../..");
/* The folder of a package that's already built, to run the gallery on what would be published. Left out, it's the source. */
const built = process.env.BISEL_BUILT;
/* Whether the web's own components are drawn in place of these, to compare the two. See twin.js. */
const twin = Boolean(process.env.BISEL_TWIN);

/* It goes through the package's own exports, as it will for others. Expo would rather read tsconfig's paths, so app.json turns that off. */
const config = getDefaultConfig(__dirname);
config.watchFolders = [...new Set([...config.watchFolders, library, ...(twin ? [join(root, "dist"), join(root, "node_modules/lucide-react")] : [])])];
config.resolver.extraNodeModules = { ...config.resolver.extraNodeModules, "@bisel/native": built ? resolve(built) : library };
/** "source" is asked of this package alone: others have it too, and don't mean it for an app. */
const asSource = (context) => ({ ...context, unstable_conditionNames: ["source", ...context.unstable_conditionNames] });
if (!built)
  config.resolver.resolveRequest = (context, name, platform) => {
    if (twin) {
      const file = (path) => ({ type: "sourceFile", filePath: path });
      if (name === "@bisel/react") return file(join(root, "dist/index.js"));
      if (name === "@bisel/native-itself") return context.resolveRequest(asSource(context), "@bisel/native", platform);
      if (name === "@bisel/native") return file(join(__dirname, "twin.js"));
      if (name === "@bisel/native/icons") return context.resolveRequest({ ...context, originModulePath: join(root, "package.json") }, "lucide-react", platform);
      // One React for the two of them.
      if (/^react(-dom)?(\/|$)/.test(name) && !context.originModulePath.startsWith(library)) return context.resolveRequest({ ...context, originModulePath: join(__dirname, "index.ts") }, name, platform);
    }
    return context.resolveRequest(/^@bisel\/native(\/|$)/.test(name) ? asSource(context) : context, name, platform);
  };
if (twin && !existsSync(join(root, "dist/index.js"))) throw new Error("There's no dist at the root to compare with. Run npm run build there first.");

module.exports = config;
