import { pair } from "../examples.ts";
import { column, ellipse, free, icon, path, row, spring, text, use } from "../kit/el.ts";

/** The two shorelines and their depth contours share an outline, so the channel stays clear. */
const west = "M 0 0 H 90 C 100 18 48 36 61 57 S 99 64 88 80 Q 82 92 52 93 C 27 96 53 121 35 156 H 0 Z";
const east = "M 318 156 H 221 C 259 127 217 117 247 92 Q 269 76 247 61 C 236 46 272 39 276 28 L 299 0 H 318 Z";
const shore = (name: string, d: string) =>
  free(
    { name, w: 318, h: 156 },
    ...[34, 20, 8].map((strokeW) =>
      path(d, { name: `Contour ${strokeW / 2}`, stroke: "accent-muted", strokeW, strokeAlign: "CENTER", opacity: 30 }),
    ),
    path(d, { name: "Land", fill: "surface", stroke: "accent-muted", strokeW: 1 }),
  );

const map = () =>
  free(
    { name: "Crossing", w: 318, h: 156, fill: "accent-soft", radius: "item", clip: true },
    shore("Dunnettle", west),
    shore("Kiteholm", east),
    path("M 71 79 C 104 94 112 111 150 89 S 212 30 265 56", { name: "Passage", stroke: "accent", strokeW: 2, dash: [5, 5] }),
    ellipse({ name: "Departure", at: [65, 73], w: 12, h: 12, fill: "surface", stroke: "accent", strokeW: 3 }),
    ellipse({ name: "Arrival", at: [259, 50], w: 12, h: 12, fill: "accent", stroke: "surface", strokeW: 2 }),
    row({ name: "Ferry", at: [143, 62], w: 36, h: 36, radius: "control", justify: "center", fill: "accent" }, icon("sailboat", { size: 20, color: "on-accent" })),
    text("Pier 2", { at: [14, 68], size: "small", weight: "control" }),
    text("East quay", { at: [244, 12], size: "small", weight: "control" }),
    row({ name: "Journey time", at: [121, 118], w: 76, gap: 4, justify: "center" }, icon("clock", { color: "accent-ink", size: 14 }), text("45 min", { size: "small", color: "accent-ink" })),
  );

const port = (name: string, time: string, align: "start" | "end") =>
  column({ name, align, gap: 2 }, text(time, { size: "display", figures: true }), text(name, { weight: "control" }));

const ticket = () =>
  column(
    { name: "Booking", w: "fill", depth: "card", pad: 16, gap: 16 },
    row(
      { name: "Sailing", w: "fill", justify: "between" },
      port("Dunnettle", "09:40", "start"),
      icon("arrow-right", { size: 20, color: "ink-3" }),
      port("Kiteholm", "10:25", "end"),
    ),
    map(),
    column(
      { name: "Details", w: "fill" },
      use("Fact", { Name: "Board by", Value: "09:30", Place: "First" }, { name: "Boarding deadline", w: "fill" }),
      use("Fact", { Name: "Passengers", Value: "2 adults" }, { name: "Passengers", w: "fill" }),
      use("Fact", { Name: "Booking", Value: "KK6-28B", Place: "Last" }, { name: "Reference", w: "fill" }),
    ),
  );

const screen = () =>
  column(
    { h: 844, gap: 20, pad: [20, 20, 32, 20], radius: 36, fill: "canvas", stroke: "line-strong", clip: true },
    row(
      { name: "Trip navigation", w: "fill" },
      use("Icon button", { Size: "Large", Icon: "arrow-left", Variant: "Secondary" }, { name: "All trips" }),
      text("Your crossing", { w: "fill", size: "title", align: "center" }),
      use("Icon button", { Size: "Large", Icon: "share-2", Variant: "Secondary" }, { name: "Share booking" }),
    ),
    row(
      { name: "Status", w: "fill", gap: 6 },
      text("Friday 14 June", { size: "heading" }),
      spring(),
      icon("circle-check", { size: 16, color: "good" }),
      text("On time", { size: "small", weight: "control", color: "good" }),
    ),
    ticket(),
    row(
      { name: "Reminder", w: "fill", minH: 44, pad: [0, 4] },
      use("Switch", { On: "Yes", Place: "End", Label: "Remind me at 09:00", Description: "You'll have half an hour to reach the pier." }, { name: "Boarding reminder", w: "fill" }),
    ),
    row(
      { name: "Changes", w: "fill", minH: 44, pad: [0, 4] },
      use("Switch", { On: "No", Place: "End", Label: "Send changes by text", Description: "Delays and cancellations only." }, { name: "Text alerts", w: "fill" }),
    ),
    column({ name: "Room above the ticket", w: "fill", h: "fill" }),
    column(
      { name: "Boarding", w: "fill", gap: 10, align: "center" },
      text("Both tickets are available offline.", { size: "small", color: "ink-3" }),
      use("Button", { Size: "Large", Variant: "Primary", Label: "Show tickets", "Show icon": true, Icon: "ticket" }, { w: "fill", name: "Show both tickets" }),
    ),
  );

export default pair({
  key: "crossing",
  name: "The island ferry",
  says: "A boarding pass for two on a 390 px phone.",
  lesson: "Change the reminder on the Switch instance. The ticket button stays within reach as the details above it grow.",
  needs: ["button", "card", "switch"],
  width: 390,
  screen,
});
