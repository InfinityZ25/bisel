import type { TableColumn } from "@bisel/elements";

const news = document.querySelector("bisel-switch")!;
news.checked = "yes"; // wrong: not a yes or no
news.addEventListener("checked-change", (event) => event.detail.toUpperCase()); // wrong: a yes has no letters
document.createElement("bisel-button").variant = "loud"; // wrong: there's no such look
document.createElement("bisel-gauge").set("forty"); // wrong: a figure
const column: TableColumn<{ id: string }> = { id: "client", cell: (row) => row.client }; // wrong: there's no client in a row
document.createElement("bisel-table").sort = { column: "client", direction: "up" }; // wrong: up isn't a way to sort
export { column };
import { setAppearance, toast } from "@bisel/elements/functions.js";

setAppearance("dim"); // wrong: light, dark or system
toast.fine("Sent"); // wrong: good, warn or bad
