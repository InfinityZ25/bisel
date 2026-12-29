/*
 * What package.json has to say for these types to be found. The proofs hold it
 * against what it does say, and fill in what isn't there yet.
 */
const typesOnly = (file) => ({ types: `./dist/types/${file}.d.ts`, default: "./dist/types/none.js" });

export const exports = {
  "./functions.js": { types: "./dist/types/functions.d.ts", default: "./dist/functions.js" },
  ".": { types: "./dist/types/index.d.ts", default: "./dist/index.js" },
  "./*.js": { types: "./dist/types/elements/*.d.ts", default: "./dist/elements/*.js" },
  "./angular": { types: "./dist/angular/index.d.ts", default: "./dist/angular/index.js" },
  "./angular/forms": { types: "./dist/angular/forms.d.ts", default: "./dist/angular/forms.js" },
  "./astro": typesOnly("astro"),
  "./react": typesOnly("react"),
  "./preact": typesOnly("preact"),
  "./solid": typesOnly("solid"),
  "./solid-1": typesOnly("solid-1"),
  "./vue": { types: "./dist/types/vue.d.ts", default: "./dist/vue.js" },
  "./svelte": { types: "./dist/types/svelte.d.ts", default: "./dist/svelte.js" },
};

/** Editors find these by themselves. VS Code has to be told, in the settings of whoever uses them: `"html.customData": ["./node_modules/@bisel/elements/dist/html-data.json"]`. */
export const fields = { customElements: "./dist/custom-elements.json", "web-types": "./dist/web-types.json" };

/**
 * What each of those speaks of, and nobody has to have. Without them here a
 * package manager that keeps packages apart, as pnpm does, lets none of them be
 * found from ours, and every element is unknown again without a word. The
 * oldest of each is the oldest the proofs were held up to.
 */
export const peers = {
  "@angular/core": ">=20", "@angular/forms": ">=20", "@solidjs/web": ">=2", "@types/react": ">=19", astro: ">=5", preact: ">=10.29", react: ">=19", "solid-js": ">=1.8", svelte: ">=5", vue: ">=3.5",
};
/** What dist/angular is made with. */
export const makes = { "@angular/common": "^22.3.4", "@angular/compiler": "^22.3.4", "@angular/compiler-cli": "^22.3.4", "@angular/core": "^22.3.4", "@angular/forms": "^22.3.4", "@angular/platform-browser": "^22.3.4", rxjs: "^7.8.2" };
