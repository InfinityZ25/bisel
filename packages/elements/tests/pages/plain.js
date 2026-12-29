const $ = (id) => document.getElementById(id);
const make = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text }, props);
window.log = [];
const svg = (d) => {
  const template = document.createElement("template");
  template.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="${d}"/></svg>`;
  return template.content.firstChild;
};
for (const id of ["plain", "primary", "busy", "off"]) $(id).addEventListener("click", () => log.push(`click ${id}`));
$("menu").addEventListener("open-change", (event) => log.push(`open ${event.detail}`));
$("menu").querySelectorAll("bisel-menu-item");
$("slider").addEventListener("value-change", (event) => log.push(`value ${event.detail}`));
$("open").addEventListener("click", () => $("dialog").show());
$("dialog").addEventListener("close", () => log.push("close"));
$("form").addEventListener("submit", (event) => {
  event.preventDefault();
  log.push(`submit ${new URLSearchParams(new FormData(event.target))}`);
});
const chart = $("chart");
chart.series = [{ name: "Orders" }];
chart.data = [12, 18, 15, 22, 30, 28].map((value, index) => ({ label: `M${index + 1}`, values: [value] }));
chart.format = (value) => `${value} orders`;
const table = $("table");
table.columns = [
  { id: "name", header: "Quote", sortBy: (row) => row.name },
  { id: "total", header: "Total", numeric: true, sortBy: (row) => row.total, cell: (row) => `$${row.total}` },
  { id: "act", header: "Open", hideHeader: true, cell: (row) => {
    const button = make("bisel-button", "Open", { size: "sm" });
    button.addEventListener("click", () => log.push(`open ${row.id}`));
    return button;
  } },
];
table.rows = [{ id: "a", name: "Alder table", total: 900 }, { id: "b", name: "Birch shelf", total: 300 }];
$("dock").items = [["home", "Home", "M3 11l9-8 9 8v10H3z"], ["work", "Work", "M4 7h16v13H4z"], ["chat", "Chat", "M4 4h16v12H8l-4 4z"]].map(([id, label, d]) => ({ id, label, icon: svg(d) }));
$("dock").addEventListener("value-change", (event) => log.push(`dock ${event.detail}`));
