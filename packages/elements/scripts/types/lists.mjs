/*
 * Holds the lists for editors up to the schemas of whoever reads them, and asks
 * VS Code's own reader of HTML what it makes of ours.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

import { install } from "./install.mjs";
import { here } from "./read.mjs";

const dist = process.env.DIST ?? `${here}/dist`;
const SCHEMAS = {
  "custom-elements.json": "https://raw.githubusercontent.com/webcomponents/custom-elements-manifest/main/schema.json",
  "web-types.json": "https://raw.githubusercontent.com/JetBrains/web-types/master/schema/web-types.json",
  "html-data.json": "https://raw.githubusercontent.com/microsoft/vscode-html-languageservice/main/docs/customData.schema.json",
};

export async function lists(work) {
  const at = `${work}/lists`;
  install(at, ["ajv@8", "ajv-formats@3", "vscode-html-languageservice@5"]);
  const from = createRequire(`${at}/package.json`);
  const read = (file) => JSON.parse(readFileSync(file, "utf8"));
  let fine = true;
  const hold = (name, does) => {
    try { does(); } catch (error) { fine = false; console.log(`  lists: ${name}: ${error.message.slice(0, 2000)}`); }
  };

  for (const [file, address] of Object.entries(SCHEMAS)) {
    if (!existsSync(`${at}/${file}`)) {
      const response = await fetch(address);
      if (!response.ok) throw new Error(`${address} says ${response.status}`);
      writeFileSync(`${at}/${file}`, await response.text());
    }
    hold(file, () => {
      const { $schema, ...schema } = read(`${at}/${file}`);
      const ajv = new (from("ajv").default)({ strict: false, allErrors: true, allowUnionTypes: true });
      from("ajv-formats").default(ajv);
      assert.ok(ajv.validate(schema, read(`${dist}/${file}`)), ajv.errorsText(ajv.errors?.slice(0, 6)));
    });
  }

  const { getLanguageService, newHTMLDataProvider, TextDocument } = from("vscode-html-languageservice");
  const service = getLanguageService({ customDataProviders: [newHTMLDataProvider("bisel", read(`${dist}/html-data.json`))] });
  const page = (text) => {
    const document = TextDocument.create("file:///page.html", "html", 1, text.replace("|", ""));
    return [document, document.positionAt(text.indexOf("|")), service.parseHTMLDocument(document)];
  };
  /** What's offered where the | is. */
  const offered = (text) => service.doComplete(...page(text)).items.map(({ label }) => label);
  const told = (text) => service.doHover(...page(text)).contents.value;
  hold("VS Code", () => {
    assert.ok(offered("<bisel-sw|").includes("bisel-switch"), "a tag");
    assert.deepEqual(offered('<bisel-button variant="|"></bisel-button>'), ["primary", "secondary", "ghost", "danger"], "the words an attribute may have");
    assert.ok(["label", "checked", "required", "name"].every((each) => offered("<bisel-switch |></bisel-switch>").includes(each)), "attributes, its own and the native one's");
    assert.ok(offered('<bisel-part slot="|">').includes("actions"), "the places for a part");
    assert.match(told("<bisel-di|alog></bisel-dialog>"), /Says: `close`[\s\S]*Parts: `title`[\s\S]*components\/dialog\)/, "what one is, and its page");
  });
  console.log(`${fine ? "yes" : "no "} lists: ${Object.keys(SCHEMAS).join(", ")}`);
  return fine;
}
