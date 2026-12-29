/* The same few children by three more hands: Lit, Solid and React 19. */
import { html as lit, nothing, render as litRender } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { createElement as h, Fragment } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { For, Show, createSignal } from "solid-js";
import { render as solidRender } from "solid-js/web";
import solid from "solid-js/html";

window.log = [];
const box = (id) => document.body.appendChild(Object.assign(document.createElement("div"), { id }));
window.set = {};
const start = { items: ["a", "b", "c"], extra: false, foot: true, open: false };

const litBox = box("lit");
set.lit = (s) => litRender(lit`<bisel-card title="Lit">${s.extra ? lit`<p class="extra">Extra</p>` : nothing}${repeat(s.items, (item) => item, (item) => lit`<bisel-button class="each" @click=${() => log.push(item)}>${item}</bisel-button>`)}<p class="last">Last</p>${s.foot ? lit`<bisel-part slot="footer"><bisel-button class="foot">Foot</bisel-button></bisel-part>` : nothing}</bisel-card>
<bisel-menu label="Lit menu">${repeat(s.items, (item) => item, (item) => lit`<bisel-menu-item class="entry" @select=${() => log.push(`select ${item}`)}>${item}</bisel-menu-item>`)}</bisel-menu>
<bisel-dialog title="Lit dialog" .open=${s.open} @close=${() => set.lit({ ...s, open: false })}>${s.items.map((item) => lit`<p class="line">${item}</p>`)}</bisel-dialog>`, litBox);
set.lit(start);

const [state, setState] = createSignal(start);
set.solid = setState;
solidRender(() => solid`<bisel-card title="Solid"><${Show} when=${() => state().extra}><p class="extra">Extra</p><//><${For} each=${() => state().items}>${(item) => solid`<bisel-button class="each" onClick=${() => log.push(item)}>${item}</bisel-button>`}<//><p class="last">Last</p><${Show} when=${() => state().foot}><bisel-part slot="footer"><bisel-button class="foot">Foot</bisel-button></bisel-part><//></bisel-card>
<bisel-menu label="Solid menu"><${For} each=${() => state().items}>${(item) => solid`<bisel-menu-item class="entry" on:select=${() => log.push(`select ${item}`)}>${item}</bisel-menu-item>`}<//></bisel-menu>
<bisel-dialog title="Solid dialog" prop:open=${() => state().open} on:close=${() => setState((s) => ({ ...s, open: false }))}><${For} each=${() => state().items}>${(item) => solid`<p class="line">${item}</p>`}<//></bisel-dialog>`, box("solid"));

const root = createRoot(box("react"));
set.react = (s) => flushSync(() => root.render(h(Fragment, null,
  h("bisel-card", { title: "React" }, s.extra && h("p", { className: "extra" }, "Extra"), s.items.map((item) => h("bisel-button", { key: item, class: "each", onClick: () => log.push(item) }, item)), h("p", { className: "last" }, "Last"), s.foot && h("bisel-part", { slot: "footer" }, h("bisel-button", { class: "foot" }, "Foot"))),
  h("bisel-menu", { label: "React menu" }, s.items.map((item) => h("bisel-menu-item", { key: item, class: "entry", onselect: () => log.push(`select ${item}`) }, item))),
  h("bisel-dialog", { title: "React dialog", open: s.open, onclose: () => set.react({ ...s, open: false }) }, s.items.map((item) => h("p", { key: item, className: "line" }, item))))));
set.react(start);
window.ready = true;
