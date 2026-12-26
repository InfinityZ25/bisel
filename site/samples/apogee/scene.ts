import { LINES, fragment, vertex } from "./scene.glsl.js";

/** All it takes to draw one picture of the outside. Lengths near the rocket in metres, far from it in kilometres, angles in radians. */
export type View = {
  time: number;
  dark: boolean;
  /** Up from the ground and along from the pad, in metres. */
  height: number;
  along: number;
  tilt: number;
  /** Where the foot of the rocket is in the window, in heights of it from the bottom left, and how many of those a metre is. */
  at: [x: number, y: number];
  scale: number;
  /** How much is seen: the half of its height over how far away it is. And where the horizon stands, in heights. */
  wide: number;
  horizon: number;
  exposure: number;
  /** Which way the light comes from: across, up, and towards us. */
  sun: [number, number, number];
  shape: { long: number; round: number; split: number; kind: number; stripe: [number, number, number] };
  /** From 0 to 1: how hard it burns, how much air there is out there, how hot its bell is. */
  push: number;
  air: number;
  heat: number;
  hydrogen: boolean;
  /** Flying on its second stage, how far behind the first is in metres, how much that has turned, and since when, in seconds. */
  upper: boolean;
  apart: number;
  tumble: number;
  parted: number;
  /** Seconds since it was lit, or -1. */
  smoke: number;
  trail: number;
  vapour: number;
  /** How far the tower has leant away, how white the cold parts are and how bright the lamps on the ground, from 0 to 1. */
  tower: number;
  frost: number;
  flood: number;
  /** The figures by the water: where, in metres from the foot of the rocket, their colour as light and how bright. */
  sign: { box: [x: number, y: number, width: number, height: number]; text: string; glow: [number, number, number]; lamps: number; /** How much they're lit by day, which is when it matters. */ burns: number };
  /** Seconds since it blew up, or -1, and how large that is in metres. */
  boom: number;
  big: number;
  veil: number;
  /** How much of it, from below, has something in front of it and needn't be drawn. */
  hidden?: number;
};

/** The figures are drawn on a sheet this large, and made smaller by halves for their glow. */
const SHEET = [1024, 512] as const;
/** More dots than this are only work. */
const MOST = 3e6;

function compile(gl: WebGL2RenderingContext, source = fragment) {
  const program = gl.createProgram()!;
  for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, source]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return program;
}

/**
 * WebKit says every card is Apple's, on machines that have none too, where this
 * takes the better part of a minute to put together. So there it does a sum
 * first, three times over: a card is done with it before anyone has noticed.
 */
export function hasCard(gl: WebGL2RenderingContext) {
  const names = gl.getExtension("WEBGL_debug_renderer_info");
  if (!names || gl.getParameter(names.UNMASKED_RENDERER_WEBGL) !== "Apple GPU") return true;
  const program = compile(gl, SUM);
  gl.useProgram(program);
  Object.assign(gl.canvas, { width: 512, height: 512 });
  gl.viewport(0, 0, 512, 512);
  const took = [0, 1, 2].map(() => {
    const from = performance.now();
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return performance.now() - from;
  });
  gl.deleteProgram(program);
  return Math.min(...took) < 30;
}
const SUM = `#version 300 es
precision highp float; out vec4 o;
void main() { vec4 v = gl_FragCoord.xyxy * 0.013; for (int i = 0; i < 64; i++) v = fract(sin(v.yzwx * 12.9898 + float(i)) * 43.7585); o = v; }`;

export type Scene = { /** One picture, and how finely: 1 is as finely as it can be. */ draw: (view: View, fine?: number) => void; stop: () => void };

/** What draws the window. null where the browser can't: then there's a still sky behind it, and the instruments say the rest. */
export function createScene(canvas: HTMLCanvasElement, font: string): Scene | null {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
  if (!gl || !hasCard(gl)) return null;
  let program = compile(gl);
  let ready = false;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const values = new Float32Array(LINES * 4);
  let place: WebGLUniformLocation | null = null;

  /* ---- The figures ---- */
  const sheet = new OffscreenCanvas(...SHEET);
  const pen = sheet.getContext("2d")!;
  let shown = "";
  /** How much of the sheet what's written takes. */
  let across = 0;
  let texture: WebGLTexture | null = null;
  const write = (text: string) => {
    if (text === shown && texture) return;
    shown = text;
    texture ??= gl.createTexture();
    const [width, height] = SHEET;
    pen.fillStyle = "black";
    pen.fillRect(0, 0, width, height);
    pen.fillStyle = "white";
    pen.textAlign = "left";
    pen.textBaseline = "alphabetic";
    // Half as tall as the sheet, with dark all round for their glow to fall on.
    pen.font = `700 ${height * 0.69}px ${font}`;
    // A figure is as wide as any other, so nothing jumps about as it counts.
    const cell = pen.measureText("0").width * 1.02;
    const wides = [...text].map((char) => (char === ":" ? cell * 0.5 : cell));
    let x = (width - wides.reduce((sum, each) => sum + each, 0)) / 2;
    across = (width - x * 2) / width;
    [...text].forEach((char, index) => {
      pen.fillText(char, x + (wides[index] - pen.measureText(char).width) / 2, height * 0.745);
      x += wides[index];
    });
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, sheet);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };

  const size = (fine: number) => {
    const dense = Math.min(2, devicePixelRatio || 1);
    const [width, height] = [canvas.clientWidth * dense, canvas.clientHeight * dense];
    const fits = Math.min(1, Math.sqrt(MOST / Math.max(1, width * height))) * fine;
    const [w, h] = [Math.max(2, Math.round(width * fits)), Math.max(2, Math.round(height * fits))];
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  };

  let view: View | null = null;
  let gone = false;
  const lost = (event: Event) => {
    event.preventDefault();
    ready = false;
  };
  const back = () => {
    program = compile(gl);
    texture = null;
    if (view) draw(view);
  };
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", back);

  function draw(next: View, fine = 1) {
    view = next;
    if (gone || !gl || gl.isContextLost()) return;
    if (!ready) {
      // The card puts the program together while the page goes on. Until it has, the sky is a still one.
      if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return void requestAnimationFrame(() => view === next && draw(next, fine));
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const why = gl.getAttachedShaders(program)?.map((shader) => gl.getShaderInfoLog(shader)).join("\n");
        if (why) console.warn(why);
        gone = true;
        return;
      }
      ready = true;
      gl.useProgram(program);
      place = gl.getUniformLocation(program, "U");
    }
    size(fine);
    write(next.sign.text);
    const high = next.height / 1000;
    const { shape, sign, sun } = next;
    const horizon = Math.acos(6371 / (6371 + Math.max(0.004, high)));
    values.set([
      canvas.width, canvas.height, next.time, next.dark ? 1 : 0,
      next.wide, -horizon - Math.atan((next.horizon - 0.5) * next.wide), Math.max(0.004, high), next.exposure,
      ...sun, next.flood,
      ...next.at, next.scale, next.tilt,
      shape.long, shape.round, shape.split, shape.kind,
      next.push, next.air, next.height, next.hydrogen ? 1 : 0,
      next.apart, next.tumble, next.upper ? 1 : 0, next.parted,
      next.smoke, next.trail, next.vapour, next.tower,
      ...sign.box,
      ...sign.glow, sign.lamps,
      next.boom, next.big, next.frost, next.veil,
      next.along / 1000, 1, next.heat, across,
      ...shape.stripe, sign.burns,
    ]);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, Math.floor(canvas.height * (next.hidden ?? 0)), canvas.width, canvas.height);
    gl.uniform4fv(place, values);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (canvas.dataset.painted === undefined) {
      canvas.dataset.painted = "";
      // The first is drawn before it's shown, and some let go of what they can't show.
      requestAnimationFrame(() => requestAnimationFrame(() => view && draw(view)));
    }
  }
  return {
    draw,
    stop() {
      gone = true;
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", back);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
