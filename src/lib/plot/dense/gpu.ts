/*
 * One drawing context on the graphics card for all the charts of a page. Each
 * draws its picture in it, one after the other, and copies it to a canvas of
 * its own: a browser lets a page have sixteen contexts and no more, and a chart
 * shouldn't be the one that takes somebody else's away.
 */

export type Program = { program: WebGLProgram; /** Where a uniform is, by its name. */ at: (name: string) => WebGLUniformLocation | null };
export type Card = {
  readonly gl: WebGL2RenderingContext;
  /** How often it has begun again. What was made in an earlier life is gone. */
  readonly life: number;
  /** Compiled the first time it's asked for. */
  program: (name: string, vertex: string, fragment: string) => Program;
  /** Clears a picture of this size, in dots, to draw in. Copy it before the page does anything else: `context.drawImage(card.gl.canvas, 0, card.gl.canvas.height - height, width, height, …)`. */
  begin: (width: number, height: number) => void;
};

let shared: Card | null | undefined;
const waiting = new Set<() => void>();

/** Calls back when the card was taken away by the system and is there again. */
export function onCard(again: () => void): () => void {
  waiting.add(again);
  return () => void waiting.delete(again);
}

/** Whether it says itself that there's no card behind it. Not every browser owns up when it's asked not to. */
function isMadeUp(gl: WebGL2RenderingContext) {
  let name = String(gl.getParameter(gl.RENDERER));
  if (/^webkit/i.test(name)) {
    const more = gl.getExtension("WEBGL_debug_renderer_info");
    if (more) name = String(gl.getParameter(more.UNMASKED_RENDERER_WEBGL));
  }
  return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(name);
}

/** The context they share, or null where there's none: then a chart draws by itself, more slowly. */
export function openCard(): Card | null {
  if (shared !== undefined) return shared && !shared.gl.isContextLost() ? shared : null;
  const canvas = document.createElement("canvas");
  // A card that's only made believe, by a machine without one, is slower than drawing it here.
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true });
  if (!gl || isMadeUp(gl)) return (shared = null);
  let life = 1;
  let programs = new Map<string, Program>();
  canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => {
    life += 1;
    programs = new Map();
    waiting.forEach((again) => again());
  });
  return (shared = {
    gl,
    get life() { return life; },
    program(name, vertex, fragment) {
      let known = programs.get(name);
      if (known) return known;
      const program = gl.createProgram();
      [vertex, fragment].forEach((text, index) => {
        const shader = gl.createShader(index ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!;
        gl.shaderSource(shader, `#version 300 es\nprecision highp float;precision highp int;${text}`);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(name, gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
      });
      gl.linkProgram(program);
      const places = new Map<string, WebGLUniformLocation | null>();
      known = {
        program,
        at(uniform) {
          if (!places.has(uniform)) places.set(uniform, gl.getUniformLocation(program, uniform));
          return places.get(uniform)!;
        },
      };
      programs.set(name, known);
      return known;
    },
    begin(width, height) {
      // It only grows: another size empties it and costs more than drawing in a corner.
      if (canvas.width < width) canvas.width = width;
      if (canvas.height < height) canvas.height = height;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
  });
}

/** Copies what has just been drawn to where it goes on a canvas, given in the pixels of the page. */
export function copyCard(card: Card, context: CanvasRenderingContext2D, wide: number, tall: number, x: number, y: number, width: number, height: number) {
  const { canvas } = card.gl;
  context.imageSmoothingEnabled = false;
  context.drawImage(canvas as HTMLCanvasElement, 0, canvas.height - tall, wide, tall, x, y, width, height);
  context.imageSmoothingEnabled = true;
}
