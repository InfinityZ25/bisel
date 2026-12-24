/*
 * Runs the sky's programs. One drawing context for the whole sample: it paints
 * the window, and between two pictures of it the small ones, which are copied
 * to where they're wanted and then cost nothing.
 */
import type { View } from "../model/island.js";
import type { Air } from "../model/weather.js";
import { LONGEST } from "./drops.js";
import { rainSeen, type Light, type Tint } from "./light.js";
import { BEAD, DROP, EVEN, FULL, LINES, NOISE, SKY, WINDOW, WIPE } from "./shaders.js";
import { SIDE } from "./cutting.js";
import { LAMPS, vistaOf, WATER } from "./vista.js";

/** One place at one moment, as the sky needs to know it. */
export type Outside = {
  at: number;
  air: Pick<Air, "cover" | "veil" | "tall" | "rain" | "white" | "fog" | "wind" | "u" | "v">;
  light: Light;
  view: View;
  /** Centimetres of snow lying. */
  lying: number;
  /** Where the middle of the view is, in window heights from the middle of the window. */
  look?: number;
};
export type Glass = {
  /** How much mist there is on it, how wet it is, and how much of the room's lamp is in it: 0 to 1. */
  mist: number;
  wet: number;
  lamp: number;
  /** Where in it that is, in shares of the glass from its bottom left corner. */
  bulb: readonly [x: number, y: number];
  /** How used to the dark the eyes behind it are, from 0 to 1. */
  eyes: number;
  /** Drops, four numbers each, and how many of them run. */
  drops: Float32Array;
  count: number;
  running: number;
  /** Where a hand has been since the last picture, four numbers a place. */
  wiped: number[];
};
export type Strike = { much: number; x: number };

type Target = { texture: WebGLTexture; buffer: WebGLFramebuffer; width: number; height: number };
type Pane = { targets: [Target, Target] | null; turn: 0 | 1; fresh: boolean; view: View | null; was: View | null; share: number };
const newPane = (): Pane => ({ targets: null, turn: 0, fresh: true, view: null, was: null, share: 1 });

const BLOCK = 64;
/** How many heights of the view a window shows at the most, from one side to the other. */
const WIDEST = 3;

export type Painter = {
  canvas: HTMLCanvasElement;
  /** There's no graphics card behind it: the processor does all of this, and has other things to do. */
  soft: boolean;
  /** The size of the window, in pixels of the page, and how finely it's drawn. */
  size: (width: number, height: number, scale: number) => void;
  /** Paints the window: one place, or two with a bar between them at a share of the way across. */
  paint: (places: readonly Outside[], split: number, glass: Glass, strike: Strike, seconds: number, change: number) => void;
  /** Paints a small picture into a canvas of its own. */
  still: (onto: HTMLCanvasElement, place: Outside) => void;
  /** Whether the card has finished with the last picture. */
  done: () => boolean;
  /** Begins again without what was there before: another town, or another day. */
  cut: () => void;
};

let opened: Painter | null | undefined;
/** The one there is. null where the browser can't draw this way. */
export function painter(): Painter | null {
  if (opened === undefined) opened = open();
  return opened;
}

function open(): Painter | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;
  const card = gl.getExtension("WEBGL_debug_renderer_info");
  const soft = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(String(gl.getParameter(card ? card.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
  const exact = Boolean(gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float"));
  gl.getExtension("OES_texture_float_linear");
  const lines = new Float32Array(LINES * 4);
  const programs = new Map<string, { program: WebGLProgram; lines: WebGLUniformLocation | null }>();
  const run = (vertex: string, fragment: string, samplers: readonly string[] = []) => {
    const key = vertex.length + fragment;
    let known = programs.get(key);
    if (!known) {
      const program = gl.createProgram();
      for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const shader = gl.createShader(kind)!;
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error("Cumulus:", gl.getShaderInfoLog(shader));
      }
      gl.linkProgram(program);
      gl.useProgram(program);
      samplers.forEach((name, unit) => gl.uniform1i(gl.getUniformLocation(program, name), unit));
      known = { program, lines: gl.getUniformLocation(program, "U") };
      programs.set(key, known);
    }
    gl.useProgram(known.program);
    if (known.lines) gl.uniform4fv(known.lines, lines);
    return known.program;
  };
  const texture = (kind: number, wrap: number, smooth: number) => {
    const made = gl.createTexture()!;
    gl.bindTexture(kind, made);
    gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, smooth);
    gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const way of kind === gl.TEXTURE_3D ? [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R] : [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(kind, way, wrap);
    return made;
  };
  const target = (width: number, height: number, deep: boolean): Target => {
    const made = texture(gl.TEXTURE_2D, gl.CLAMP_TO_EDGE, deep ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (deep && exact) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const buffer = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, made, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture: made, buffer, width, height };
  };
  const drop = (old: Target | undefined) => {
    if (!old) return;
    gl.deleteTexture(old.texture);
    gl.deleteFramebuffer(old.buffer);
  };
  const into = (to: Target | null, width: number, height: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.buffer ?? null);
    gl.viewport(0, 0, width, height);
  };
  const bind = (unit: number, made: WebGLTexture | null, kind: number = gl.TEXTURE_2D) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(kind, made);
  };

  let block: WebGLTexture;
  let empty: Target;
  type Land = { land: WebGLTexture; dye: WebGLTexture };
  let lands = new Map<View, Land>();
  let [width, height, scale] = [0, 0, 1];
  let water: Target | undefined;
  let cleared: Target | undefined;
  let panes = [newPane(), newPane()];
  const beads = gl.createBuffer();
  let picture = 0;
  let dry = 0;
  let fence: WebGLSync | null = null;

  const begin = () => {
    programs.clear();
    lands = new Map();
    panes = [newPane(), newPane()];
    water = cleared = undefined;
    fence = null;
    block = texture(gl.TEXTURE_3D, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
    gl.texStorage3D(gl.TEXTURE_3D, 5, gl.RGBA8, BLOCK, BLOCK, BLOCK);
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.viewport(0, 0, BLOCK, BLOCK);
    const slice = gl.getUniformLocation(run(FULL, NOISE), "slice");
    for (let layer = 0; layer < BLOCK; layer++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, block, 0, layer);
      gl.uniform1f(slice, (layer + 0.5) / BLOCK);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.deleteFramebuffer(buffer);
    gl.bindTexture(gl.TEXTURE_3D, block);
    gl.generateMipmap(gl.TEXTURE_3D);
    empty = target(1, 1, false);
    gl.bindBuffer(gl.ARRAY_BUFFER, beads);
    gl.bufferData(gl.ARRAY_BUFFER, LONGEST * 16, gl.STREAM_DRAW);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 1);
  };
  begin();
  canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => {
    begin();
    if (width) size(width, height, scale);
  });

  const upload = (from: HTMLCanvasElement) => {
    const made = texture(gl.TEXTURE_2D, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, from);
    gl.generateMipmap(gl.TEXTURE_2D);
    return made;
  };
  const landOf = (view: View): Land => {
    let found = lands.get(view);
    if (!found) {
      const { land, dye } = vistaOf(view);
      lands.set(view, (found = { land: upload(land), dye: upload(dye) }));
    }
    return found;
  };

  const tint = (line: number, colour: Tint, last: number) => lines.set([...colour, last], line * 4);
  const tell = ({ at, air, light, view, lying, look = 0 }: Outside, across: number, down: number, fine: number, seconds: number, change: number, strike: Strike, eyes = 0) => {
    lines.set([across, down, fine, seconds], 0);
    // A low, wide window is nearer to what it looks at: there's only so much of it to each side.
    const zoom = Math.min(1, WIDEST / (across / down));
    const ends = SIDE - (across / down / 2) * zoom;
    lines.set([light.sun.x, light.sun.y, light.sun.high, zoom], 4);
    lines.set([light.moon.x, light.moon.y, light.moon.phase, light.moon.lit], 8);
    tint(3, light.top, light.night);
    tint(4, light.middle, light.direct);
    tint(5, light.far, light.day);
    tint(6, light.near, air.cover);
    tint(7, light.sunny, air.veil);
    // From a thin sheet to something as tall as it's wide.
    tint(8, light.bright, 0.42 + 0.5 * (1 - air.cover) + 1.5 * air.tall);
    tint(9, light.shade, rainSeen(air.rain));
    tint(10, light.haze, air.white);
    lines.set([air.fog, strike.much, (strike.x - 0.5) * (across / down), picture % 32], 44);
    // The window looks south, so what goes east goes to the left. Clouds are where the hour says, and drift a little while it's looked at.
    const hours = at % 240;
    lines.set([hours * 1.35 + seconds * (0.004 + air.wind * 0.00022), hours * 0.42 + seconds * 0.0016, -air.u / 62, air.wind], 48);
    lines.set([0, Math.min(1, lying / 4), 0, 0], 52);
    lines.set([Number(WATER[view]), Math.max(-ends, Math.min(ends, look * zoom)), change, 0], 56);
    const lamp = LAMPS[view];
    lines.set([lamp?.[0] ?? 0, lamp?.[1] ?? 0, 0, lamp ? Math.max(light.night, 0.6 * (1 - Math.min(1, light.day * 1.5))) * Number(view === "cape") : 0], 60);
    lines.set([light.storm, eyes, 0, 0], 68);
  };

  /** The air and the clouds of a place, into its pane. */
  const clouds = (pane: Pane, place: Outside, across: number, down: number, fine: number, seconds: number, change: number, strike: Strike, eyes = 0) => {
    const [wide, high] = [Math.max(8, Math.round(across * fine)), Math.max(8, Math.round(down * fine))];
    if (!pane.targets || pane.targets[0].width !== wide || pane.targets[0].height !== high) {
      pane.targets?.forEach(drop);
      pane.targets = [target(wide, high, true), target(wide, high, true)];
      pane.fresh = true;
    }
    tell(place, across, down, fine, seconds, pane.fresh ? 1 : change, strike, eyes);
    const to = pane.targets[pane.turn];
    bind(0, block, gl.TEXTURE_3D);
    bind(1, pane.targets[1 - pane.turn].texture);
    into(to, wide, high);
    run(FULL, SKY, ["BLOCK", "BEFORE"]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    bind(1, to.texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    pane.turn = pane.turn ? 0 : 1;
    pane.fresh = false;
    return to;
  };
  const window = (pane: Pane, sky: Target, place: Outside, wet: Target, open: Target) => {
    if (pane.view !== place.view) [pane.was, pane.view, pane.share] = [pane.view ?? place.view, place.view, 0];
    pane.share = Math.min(1, pane.share + 0.075);
    const share = pane.share * pane.share * (3 - 2 * pane.share);
    lines.set([0, 0, 0, share], 64);
    // The window tells one from the other by CHANGE too, so that a still is never between two places.
    lines[58] = share < 1 ? 0 : 1;
    // Cut out before anything's bound: a land that's made on the way takes the place of whatever was.
    const [land, was] = [landOf(place.view), landOf(pane.was ?? place.view)];
    bind(0, sky.texture);
    bind(1, land.land);
    bind(2, was.land);
    bind(3, wet.texture);
    bind(4, open.texture);
    bind(5, land.dye);
    bind(6, was.dye);
    run(FULL, WINDOW, ["SKY", "LAND", "WAS", "WATER", "CLEARED", "DYE", "WASDYE"]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const squares = (vertex: string, fragment: string, from: Float32Array | number[], count: number) => {
    if (!count) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, beads);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, from instanceof Float32Array ? from : new Float32Array(from), 0, count * 4);
    gl.enableVertexAttribArray(0);
    run(vertex, fragment);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    gl.disableVertexAttribArray(0);
  };

  function size(across: number, down: number, fine: number) {
    const [wide, high] = [Math.round(across * fine), Math.round(down * fine)];
    if (canvas.width === wide && canvas.height === high && fine === scale && water) return;
    [width, height, scale] = [across, down, fine];
    [canvas.width, canvas.height] = [wide, high];
    drop(water);
    drop(cleared);
    water = target(Math.round(across * Math.min(fine, 1)), Math.round(down * Math.min(fine, 1)), false);
    cleared = target(Math.round(across / 3), Math.round(down / 3), false);
  }

  return {
    canvas,
    soft,
    size,
    paint(places, split, glass, strike, seconds, change) {
      if (gl.isContextLost() || !water || !cleared) return;
      picture++;
      // The sky's a soft thing: half as fine is as fine as it needs.
      const fine = Math.min(0.62, Math.sqrt(230000 / (width * height)));
      const skies = places.map((place, index) => clouds(panes[index], place, width, height, fine * Math.min(1, scale), seconds, change, strike, glass.eyes));

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      into(water, water.width, water.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      squares(DROP, BEAD, glass.drops, glass.count);
      into(cleared, cleared.width, cleared.height);
      squares(DROP, WIPE, glass.drops, glass.running);
      squares(DROP, WIPE, glass.wiped, Math.min(LONGEST, glass.wiped.length / 4));
      // The mist comes back by a shade at a time. Eight bits have no room for less.
      if (seconds - dry > 0.22 || seconds < dry) {
        dry = seconds;
        gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT);
        gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE);
        const back = (1 + Math.round(glass.wet * 1.4)) / 255;
        gl.blendColor(back, back, back, back);
        run(FULL, EVEN);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.blendEquation(gl.FUNC_ADD);
      }
      gl.disable(gl.BLEND);

      into(null, canvas.width, canvas.height);
      if (places.length > 1) gl.enable(gl.SCISSOR_TEST);
      places.forEach((place, index) => {
        const cut = Math.round(canvas.width * split);
        if (places.length > 1) gl.scissor(index ? cut : 0, 0, index ? canvas.width - cut : cut, canvas.height);
        tell(place, width, height, scale, seconds, 1, strike, glass.eyes);
        lines.set([glass.mist, lines[53], 0, glass.lamp], 52);
        lines.set(glass.bulb, 70);
        lines[59] = glass.wet;
        window(panes[index], skies[index], place, water!, cleared!);
      });
      gl.disable(gl.SCISSOR_TEST);
      if (fence) gl.deleteSync(fence);
      fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
    },
    still(onto, place) {
      if (gl.isContextLost()) return;
      const [across, down] = [onto.clientWidth || onto.width, onto.clientHeight || onto.height];
      const fine = Math.min(2, devicePixelRatio);
      const [wide, high] = [Math.round(across * fine), Math.round(down * fine)];
      const pane = newPane();
      const none: Strike = { much: 0, x: 0.5 };
      let sky: Target;
      for (let turn = 0; turn < 7; turn++) {
        picture++;
        sky = clouds(pane, place, across, down, Math.min(1, 90 / down) * 1.1, 3, 1 / (turn + 1), none);
      }
      const roomy = [Math.max(canvas.width, wide), Math.max(canvas.height, high)];
      if (roomy[0] > canvas.width || roomy[1] > canvas.height) [canvas.width, canvas.height] = roomy;
      into(null, wide, high);
      tell(place, across, down, fine, 3, 1, none);
      pane.view = pane.was = place.view;
      window(pane, sky!, place, empty, empty);
      if (onto.width !== wide || onto.height !== high) [onto.width, onto.height] = [wide, high];
      onto.getContext("2d")!.drawImage(canvas, 0, canvas.height - high, wide, high, 0, 0, wide, high);
      onto.dataset.painted = "";
      pane.targets?.forEach(drop);
    },
    done: () => !fence || gl.clientWaitSync(fence, 0, 0) !== gl.TIMEOUT_EXPIRED,
    cut: () => panes.forEach((pane) => (pane.fresh = true)),
  };
}
