import { type BiselTableElement, type DateRange, type TableColumn } from "@bisel/elements";

type Quote = { id: string; client: string; total: number };
const quotes: Quote[] = [{ id: "q-12", client: "Alder and Sons", total: 1240 }];

const news = document.querySelector("bisel-switch")!;
news.checked = true;
news.label = "Send me the news";
news.addEventListener("checked-change", (event) => {
  const on: boolean = event.detail;
  if (!on) event.preventDefault();
  this_is(news.control);
});
news.addEventListener("click", (event) => this_is(event.clientX));

const columns: TableColumn<Quote>[] = [
  { id: "client" },
  { id: "total", header: "Total", numeric: true, cell: (quote) => quote.total.toFixed(2), sortBy: (quote) => quote.total },
  { id: "go", hideHeader: true, cell: (quote) => Object.assign(document.createElement("bisel-button"), { textContent: quote.client }) },
];
const table: BiselTableElement<Quote> = document.createElement("bisel-table");
table.columns = columns;
table.rows = quotes;
table.addEventListener("open", ({ detail }) => this_is(detail.client));
table.addEventListener("sort-change", ({ detail: { column, direction } }) => this_is(`${column} ${direction}`));

const dialog = document.createElement("bisel-dialog");
dialog.title = "Delete it?";
dialog.title = document.createElement("b");
dialog.show();
const heading: string = dialog.title;

const field = document.querySelector("bisel-input")!;
field.value = "Alder";
if (!field.checkValidity()) field.reportValidity();
const gauge = document.createElement("bisel-gauge");
gauge.set(40);
gauge.min = 0;

document.querySelector("bisel-comment-box")!.addEventListener("send", (event) => (event.answer = Promise.resolve(event.detail.length)));
document.querySelector("bisel-date-range-input")!.addEventListener("value-change", ({ detail }) => this_is<DateRange | null>(detail));
document.querySelector("bisel-hand")!.addEventListener("play", ({ detail: [card, place] }) => this_is(card, place?.toUpperCase()));
document.querySelector("bisel-combobox")!.addEventListener("value-change", ({ detail, args: [, option] }) => this_is(detail ?? "", option?.label));
// They're HTML elements like any other.
const any: HTMLElement[] = [news, table, dialog, field, gauge];
document.body.append(...any);

function this_is<Kind>(..._: Kind[]) {}
this_is(heading);

import { accentFromHex, bars, setAppearance, themeStyle, toast, underLamp } from "@bisel/elements/functions.js";

const id: number = toast.good("Sent", { action: { label: "Undo", onSelect: () => toast.dismiss(id) } });
toast(document.createElement("b"));
setAppearance("dark");
Object.assign(document.body.style, themeStyle({ hue: accentFromHex("#2f6f4f").hue }));
document.createElement("bisel-price-chart").bars = bars([{ time: 0, open: 1, high: 2, low: 1, close: 2 }]);
underLamp(news, ({ x }) => this_is(x))();
