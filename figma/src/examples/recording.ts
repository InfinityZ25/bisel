import { pair } from "../examples.ts";
import { column, free, icon, path, rect, row, spring, text, use } from "../kit/el.ts";
import { dice } from "../kit/shapes.ts";

const units = 16;
const duration = 60;
const start = 20;
const end = 35;
const width = duration * units;
const seconds = (n: number) => n === 60 ? "01:00" : `00:${String(n).padStart(2, "0")}`;

/** Group the samples into three editable paths per channel. The noise has to be the same again in the dark. */
function channel(name: string, top: number, seed: number) {
  const random = dice(seed);
  function samples(from: number, to: number, selected = false) {
    const bars: string[] = [];
    for (let x = from * units + 2; x < to * units; x += 4) {
      const t = x / units;
      const swell = Math.sin(t * 0.54) ** 2 * 0.65 + Math.sin(t * 1.31) ** 2 * 0.35;
      const strike = selected ? Math.exp(-((t - start) % 5) / 2.2) : 0;
      const h = Math.round(2 + (swell * 18 + strike * 24) * (0.33 + random() * 0.67));
      bars.push(`M ${x} ${42 - h} V ${42 + h}`);
    }
    return path(bars.join(" "), { name: selected ? "Selected sound" : from === 0 ? "Before" : "After", stroke: selected ? "accent-ink" : "ink-3", strokeW: 2.5 });
  }
  return free(
    { name, w: width, h: 84, at: [0, top] },
    rect({ name: "Silence", w: width, h: 1, at: [0, 42], fill: "line" }),
    samples(0, start),
    samples(start, end, true),
    samples(end, duration),
  );
}

const waveform = () =>
  free(
    { name: "One minute in stereo", w: width, h: 202 },
    rect({ name: "Clip", at: [start * units, 24], w: (end - start) * units, h: 178, fill: "accent-soft" }),
    ...Array.from({ length: 13 }, (_, i) => {
      const x = i * 5 * units;
      return rect({ name: seconds(i * 5), at: [Math.min(width - 1, x), 24], w: 1, h: i % 2 ? 6 : 178, fill: "line-strong" });
    }),
    ...Array.from({ length: 7 }, (_, i) => text(seconds(i * 10), { size: "micro", color: "ink-3", figures: true, at: [i * 10 * units - (i === 0 ? 0 : i === 6 ? 32 : 16), 0] })),
    channel("Left channel", 28, 861),
    channel("Right channel", 114, 461),
    ...[start, end].map((time) =>
      free(
        { name: time === start ? "In point" : "Out point", at: [time * units - 5, 24], w: 10, h: 178 },
        rect({ name: "Boundary", w: 2, h: 178, at: [4, 0], fill: "accent" }),
        path("M 0 0 H 10 V 9 L 5 14 L 0 9 Z", { name: "Handle", fill: "accent" }),
      ),
    ),
  );

const transport = () =>
  row(
    { name: "Playback", w: "fill", gap: 8 },
    use("Icon button", { Icon: "skip-back", Variant: "Secondary" }, { name: "Previous marker" }),
    use("Button", { Label: "Play clip", Icon: "play", "Show icon": true }, { name: "Play clip" }),
    use("Icon button", { Icon: "skip-forward", Variant: "Secondary" }, { name: "Next marker" }),
    use("Toggle button", { Label: "Loop", Icon: "repeat", "Show icon": true, On: "Yes" }, { name: "Loop playback" }),
    spring(),
    text("Selection", { size: "small", color: "ink-3" }),
    text(`${seconds(start)} – ${seconds(end)}`, { figures: true, weight: "control" }),
    row({ name: "Length", radius: "mark", fill: "accent-soft", pad: [2, 8] }, text(`${end - start} s`, { size: "small", color: "accent-ink", weight: "control" })),
  );

const marker = (time: number, name: string) =>
  row(
    { name, w: "fill", h: 44, gap: 12, radius: "item", pad: [0, 8], fill: time === start ? "accent-soft" : null },
    icon(time === start ? "audio-lines" : "flag", { size: 16, color: time === start ? "accent-ink" : "ink-3" }),
    text(seconds(time), { figures: true, size: "small", color: time === start ? "accent-ink" : "ink-3" }),
    text(name, { w: "fill", weight: "control", color: time === start ? "accent-ink" : "ink" }),
    use("Icon button", { Size: "Small", Icon: "ellipsis" }, { name: "Marker actions" }),
  );

const shortcuts = () =>
  row(
    { name: "Shortcuts", w: "fill", gap: 8 },
    icon("keyboard", { color: "ink-3", size: 18 }),
    use("Keyboard key", { Key: "Space" }, { name: "Space" }),
    text("Play or pause", { size: "small", color: "ink-2" }),
    use("Keyboard key", { Key: "M" }, { name: "M" }),
    text("Add marker", { size: "small", color: "ink-2" }),
    use("Keyboard key", { Key: "L" }, { name: "L" }),
    text("Loop", { size: "small", color: "ink-2" }),
    spring(),
    text("48 kHz stereo", { size: "small", color: "ink-3" }),
  );

const screen = () =>
  column(
    { pad: [28, 32], radius: "well", fill: "canvas", stroke: "line-strong", gap: 20 },
    row(
      { name: "Recording", w: "fill", gap: 12 },
      use("Icon button", { Icon: "arrow-left", Variant: "Secondary" }, { name: "Back to recordings" }),
      column({ name: "Take", w: "fill" }, text("Bells across the inlet", { size: "display" }), text("Field recordings / Take 04.wav", { size: "small", color: "ink-3" })),
      use("Button", { Label: "Add marker", Icon: "flag", "Show icon": true }),
      use("Button", { Label: "Export clip…", Icon: "download", "Show icon": true, Variant: "Primary" }),
    ),
    column({ name: "Edit", w: "fill", pad: 20, gap: 20, depth: "card" }, waveform(), transport()),
    row(
      { name: "Markers and selection", w: "fill", gap: 20, align: "start" },
      column(
        { name: "Markers", w: "fill", pad: 16, gap: 2, depth: "card" },
        row({ name: "Heading", w: "fill", pad: [0, 8, 8, 8], gap: 8 }, text("Markers", { size: "title" }), text("4", { color: "ink-3" })),
        marker(0, "Water at the steps"),
        marker(12, "Ropes against the mast"),
        marker(start, "Three bells"),
        marker(43, "Ferry heading out"),
      ),
      column(
        { name: "Clip settings", w: 400, pad: 20, gap: 16, depth: "card" },
        text("Selected clip", { size: "title" }),
        use("Field", { Label: "File name" }, {
          name: "File name", w: "fill",
          fill: { Control: [use("Input", { Filled: "Yes", Value: "Three bells", "Show suffix": true, Suffix: ".wav" }, { name: "Clip name", w: "fill" })] },
        }),
        use("Switch", { Label: "Fade in and out", Description: "Half a second at each end.", Place: "End", On: "Yes" }, { name: "Fades", w: "fill" }),
        use("Switch", { Label: "Match the volume of other clips", "Show description": false, Place: "End" }, { name: "Match volume", w: "fill" }),
      ),
    ),
    shortcuts(),
  );

export default pair({
  key: "recording",
  name: "A field recording",
  says: "Pick out three chimes from a minute of sound.",
  lesson: "Select a channel to edit the wave. The clip boundaries, playback controls and keyboard hints each have their own layers.",
  needs: ["button", "input", "switch", "kbd"],
  width: 1064,
  screen,
});
