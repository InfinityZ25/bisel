/* Draws what it's given, once. When there's something new to draw is for whoever calls it to say. */
import type { Rgb } from "../../../../src/lib/tone.js";
import { move, times, unit, type Matrix, type Point } from "./matrix.js";
import { fragment, nothing, through, vertex } from "./shader.js";
import { STRIDE, type Mesh } from "./shape.js";

/** What things can be made of. Three of them are the theme's, and the metals are what they are. */
export const stuffs = {
  /** The bench it's built on: the page's own surface, with a satin finish. */
  bed: { color: "surface", metal: 0, rough: 0.55, brush: 0, coat: 0.25 },
  steel: { color: [0.62, 0.635, 0.66], metal: 1, rough: 0.24, brush: 1, coat: 0 },
  planed: { color: [0.62, 0.635, 0.66], metal: 1, rough: 0.3, brush: 2, coat: 0 },
  polished: { color: [0.88, 0.885, 0.9], metal: 1, rough: 0.05, brush: 0, coat: 0 },
  brass: { color: [0.76, 0.47, 0.16], metal: 1, rough: 0.26, brush: 1, coat: 0 },
  cast: { color: [0.19, 0.195, 0.21], metal: 1, rough: 0.42, brush: 1, coat: 0.12 },
  dark: { color: [0.05, 0.052, 0.058], metal: 0, rough: 0.6, brush: 0, coat: 0.2 },
  blued: { color: [0.045, 0.09, 0.27], metal: 1, rough: 0.12, brush: 0, coat: 0.5, dusk: 2.2 },
  ruby: { color: "accent", metal: 0, rough: 0.1, brush: 0, coat: 1 },
  paint: { color: "accent", metal: 0, rough: 0.5, brush: 0, coat: 0.2 },
  print: { color: "ink-3", metal: 0, rough: 0.8, brush: 0, coat: 0 },
} as const satisfies Record<string, What>;
type What = { color: Token | readonly [number, number, number]; metal: number; rough: number; brush: number; coat: number; /** How much brighter it has to be by night to be made out at all. */ dusk?: number };
export type Token = "surface" | "accent" | "ink-3";
export type Stuff = keyof typeof stuffs;

/** How something that isn't stiff is bent, in the figures the shader takes. */
export type Way = { kind: 1 | 2 | 3; bend: [number, number, number, number]; more?: [number, number, number, number]; count?: number };
export type Thing = {
  mesh: Mesh;
  stuff: Stuff;
  place?: Matrix;
  way?: Way;
  /** What it belongs to, for whoever wants to look at one part of it all. */
  part?: string;
  /** Too thin to throw a shadow, such as what's printed. */
  flat?: boolean;
  away?: boolean;
};
/** How large it all is: how far out from its middle, and from which height to which. */
export type Reach = { x: number; y: number; r: number; low: number; high: number };
export type Camera = { at: Point; far: number; around: number; above: number; /** Where on the canvas the middle is, in shares of it. */ x: number; y: number };
export type Inks = Record<Token, Rgb> & { canvas: Rgb; lamp: Rgb; night: boolean; sun: number };
export type Light = { at: Point; near: number };
export type Scene = { things: readonly Thing[]; reach: Reach; camera: Camera; inks: Inks; lamp: Light; /** What's looked at, and how much of the rest has stepped back. */ looked: string | null; back: number };

/** How long the lens is. A long one keeps what's upright upright. */
export const FOCAL = 4.6;
/** More dots than this are only work. */
const MOST = 2.6e6;

/** The directions of whoever looks: to the right, up, and back out of the screen. Growing angles go round with the clock. */
export const facing = ({ around, above }: Pick<Camera, "around" | "above">) => {
  const [ca, sa, ce, se] = [Math.cos(around), Math.sin(around), Math.cos(above), Math.sin(above)];
  return { right: [sa, -ca, 0] as Point, up: [-se * ca, -se * sa, ce] as Point, back: [ce * ca, ce * sa, se] as Point };
};
const seenFrom = ({ right, up, back }: { right: Point; up: Point; back: Point }, at: Point): Matrix => {
  const off = (way: Point) => -(way[0] * at[0] + way[1] * at[1] + way[2] * at[2]);
  return [right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, off(right), off(up), off(back), 1];
};
/** A box and no perspective, for what the sun and the sky see. */
const box = (r: number, deep: number): Matrix => [1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -1 / deep, 0, 0, 0, 0, 1];

/** Where the sun is for whoever looks. It's the page's, so it stays where it is when the bench is turned. */
export function sunFor(camera: Camera, side: number): Point {
  const { right, back } = facing(camera);
  const flat = Math.hypot(back[0], back[1]) || 1;
  // A little behind, as it is for every edge on the page, and to its side.
  return unit([right[0] * side * 0.95 - (back[0] / flat) * 0.42, right[1] * side * 0.95 - (back[1] / flat) * 0.42, 1.35]);
}

const linear = ([r, g, b]: Rgb): Point => [(r / 255) ** 2.2, (g / 255) ** 2.2, (b / 255) ** 2.2];

export type View = NonNullable<ReturnType<typeof makeView>>;
export function makeView(canvas: HTMLCanvasElement) {
  const ask = (failIfMajorPerformanceCaveat: boolean) => canvas.getContext("webgl2", { antialias: true, stencil: true, premultipliedAlpha: true, powerPreference: "low-power", failIfMajorPerformanceCaveat }) as WebGL2RenderingContext | null;
  const quick = ask(true);
  const gl = quick ?? ask(false);
  if (!gl) return null;
  /** Without a card of its own the page draws every dot itself: fewer of them, then. */
  let few = !quick;

  const build = (one: string, other: string) => {
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, one], [gl.FRAGMENT_SHADER, other]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    const places = new Map<string, WebGLUniformLocation | null>();
    const place = (name: string) => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
      return places.get(name)!;
    };
    return { program, place };
  };
  type Program = ReturnType<typeof build>;
  let main: Program;
  let shapes: Program;
  let ghosts: Program;
  let known = new WeakMap<Mesh, { array: WebGLVertexArrayObject; points: WebGLBuffer; count: number }>();
  const eyes: { texture: WebGLTexture; frame: WebGLFramebuffer; fine: number }[] = [];
  let plain: WebGLSampler;
  let floor: Mesh;

  const begin = () => {
    [main, shapes, ghosts] = [build(vertex, fragment(few)), build(vertex, nothing), build(vertex, through)];
    known = new WeakMap();
    eyes.length = 0;
    const wide = few ? 512 : Math.min(devicePixelRatio, 2) * Math.min(innerWidth, innerHeight) < 1000 ? 1024 : 2048;
    // The sky's is only ever read blurred.
    for (const fine of [wide, wide / 2]) {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, fine, fine);
      for (const [name, value] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
      const frame = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
      gl.drawBuffers([gl.NONE]);
      eyes.push({ texture, frame, fine });
    }
    // The same picture, read as a distance and not as an answer.
    plain = gl.createSampler();
    gl.samplerParameteri(plain, gl.TEXTURE_COMPARE_MODE, gl.NONE);
    gl.samplerParameteri(plain, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.samplerParameteri(plain, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };
  begin();

  const load = (mesh: Mesh) => {
    let one = known.get(mesh);
    if (one) return one;
    const [array, points] = [gl.createVertexArray(), gl.createBuffer()];
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, points);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.points, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.faces, gl.STATIC_DRAW);
    for (const index of [0, 1]) {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, 3, gl.FLOAT, false, STRIDE * 4, index * 12);
    }
    known.set(mesh, (one = { array, points, count: mesh.faces.length }));
    return one;
  };
  const upright = move(0, 0, 0);
  const put = (program: Program, { mesh, place = upright, way }: Thing) => {
    const { array, count } = load(mesh);
    gl.bindVertexArray(array);
    gl.uniformMatrix4fv(program.place("place"), false, place);
    gl.uniform1i(program.place("way"), way?.kind ?? 0);
    if (way) {
      gl.uniform4fv(program.place("bend"), way.bend);
      gl.uniform4fv(program.place("more"), way.more ?? [0, 0, 0, 0]);
    }
    if (way?.count) gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0, way.count);
    else gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
  };

  return {
    begin,
    /** It can't keep up by far, whatever the browser said it had to draw with. */
    lighten() {
      if (few) return;
      few = true;
      for (const { program } of [main, shapes, ghosts]) gl.deleteProgram(program);
      for (const { texture, frame } of eyes) {
        gl.deleteTexture(texture);
        gl.deleteFramebuffer(frame);
      }
      gl.deleteSampler(plain);
      const kept = known;
      begin();
      known = kept;
    },
    /** How large it is on the page, and how many dots there are to one of the page's. */
    size(width: number, height: number, share = 1) {
      // On a coarse screen it's drawn finer than it's shown, or its thin lines would crawl.
      const fine = share * Math.min(few ? 0.75 : Math.min(2, Math.max(1.5, devicePixelRatio || 1)), Math.sqrt(MOST / (width * height)));
      const [across, down] = [Math.max(1, Math.round(width * fine)), Math.max(1, Math.round(height * fine))];
      if (canvas.width !== across || canvas.height !== down) [canvas.width, canvas.height] = [across, down];
    },
    /** Other places for the points of something that keeps changing shape. */
    renew(mesh: Mesh) {
      const { points } = load(mesh);
      gl.bindBuffer(gl.ARRAY_BUFFER, points);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.points);
    },
    draw({ things, reach, camera, inks, lamp, looked, back }: Scene) {
      if (gl.isContextLost()) return;
      const { width, height } = canvas;
      const sun = sunFor(camera, inks.sun);
      const middle: Point = [reach.x, reach.y, (reach.low + reach.high) / 2];
      // Wide enough for all there is, and for its shadow.
      const [r, deep] = [Math.hypot(reach.r, (reach.high - reach.low) / 2) * 1.12, reach.r * 2 + reach.high - reach.low];
      const flat = Math.hypot(sun[0], sun[1]) || 1;
      const across: Point = [-sun[1] / flat, sun[0] / flat, 0];
      const lenses = [
        times(box(r, deep), seenFrom({ right: across, up: [across[1] * sun[2], -across[0] * sun[2], across[0] * sun[1] - across[1] * sun[0]], back: sun }, middle)),
        times(box(reach.r * 1.15, deep), seenFrom({ right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, 1] }, middle)),
      ];
      const shown = things.filter(({ away }) => !away);
      gl.disable(gl.BLEND);
      gl.useProgram(shapes.program);
      eyes.forEach(({ frame, fine }, index) => {
        gl.viewport(0, 0, fine, fine);
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(shapes.place("lens"), false, lenses[index]);
        for (const thing of shown) if (!thing.flat) put(shapes, thing);
      });

      const { right, up, back: out } = facing(camera);
      const aspect = width / height;
      const { at, far } = camera;
      const eye: Point = [at[0] + out[0] * far, at[1] + out[1] * far, at[2] + out[2] * far];
      const [near, end] = [Math.max(1, far - reach.r * 2.5), far + reach.r * 4];
      const lens: Matrix = [FOCAL / aspect, 0, 0, 0, 0, FOCAL, 0, 0, -(camera.x * 2 - 1), camera.y * 2 - 1, -(end + near) / (end - near), -1, 0, 0, (-2 * end * near) / (end - near), 0];
      const view = times(lens, seenFrom({ right, up, back: out }, eye));
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      // How far everything is, before any of it is lit: what's hidden costs nothing then.
      gl.useProgram(shapes.program);
      gl.uniformMatrix4fv(shapes.place("lens"), false, view);
      gl.colorMask(false, false, false, false);
      for (const thing of shown) if (!thing.flat) put(shapes, thing);
      gl.colorMask(true, true, true, true);
      gl.depthFunc(gl.LEQUAL);
      gl.useProgram(main.program);
      for (const [index, texture] of [eyes[0].texture, eyes[1].texture, eyes[0].texture].entries()) {
        gl.activeTexture(gl.TEXTURE0 + index);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.bindSampler(index, index ? plain : null);
      }
      gl.uniform1i(main.place("sunNear"), 0);
      gl.uniform1i(main.place("skyFar"), 1);
      gl.uniform1i(main.place("sunFar"), 2);
      gl.uniformMatrix4fv(main.place("lens"), false, view);
      gl.uniformMatrix4fv(main.place("sunLens"), false, lenses[0]);
      gl.uniformMatrix4fv(main.place("skyLens"), false, lenses[1]);
      gl.uniform3fv(main.place("eye"), eye);
      gl.uniform3fv(main.place("sun"), sun);
      gl.uniform3fv(main.place("paper"), linear(inks.canvas));
      gl.uniform3fv(main.place("glint"), linear(inks.lamp));
      gl.uniform4f(main.place("lamp"), ...lamp.at, lamp.near);
      // How wide one unit is in the sun's picture, how deep that is, and how far the sky is looked for.
      gl.uniform4f(main.place("span"), 0.5 / r, deep * 2, 7 / (reach.r * 2.3), 0);
      const colors = { surface: linear(inks.surface), accent: linear(inks.accent), "ink-3": linear(inks["ink-3"]) };
      const dress = ({ stuff, part }: Pick<Thing, "stuff" | "part">, kind = 0) => {
        const { color, metal, rough, brush, coat, dusk = 1 }: What = stuffs[stuff];
        const tone = typeof color === "string" ? colors[color] : color;
        gl.uniform3fv(main.place("color"), inks.night ? tone.map((part) => part * dusk) : tone);
        gl.uniform4f(main.place("stuff"), metal, rough, brush, coat);
        gl.uniform4f(main.place("look"), Number(inks.night), looked && part !== looked ? back : 0, 1 / (reach.r * reach.r * 0.35), kind);
      };
      // First the ground, which is only a shadow and nobody's in front of.
      floor ??= { points: new Float32Array([[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([x, y]) => [x * 1.7, y * 1.7, 0, 0, 0, 1])), faces: new Uint32Array([0, 1, 2, 0, 2, 3]) };
      gl.depthMask(false);
      dress({ stuff: "print" }, 1);
      put(main, { mesh: floor, stuff: "print", place: [reach.r, 0, 0, 0, 0, reach.r, 0, 0, 0, 0, 1, 0, reach.x, reach.y, reach.low, 1] });
      gl.depthMask(true);
      const through = looked !== null && back > 0.01;
      if (through) {
        gl.enable(gl.STENCIL_TEST);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
      }
      for (const thing of shown) {
        if (through) gl.stencilFunc(gl.ALWAYS, Number(thing.part === looked), 1);
        dress(thing);
        put(main, thing);
      }
      gl.depthFunc(gl.LESS);
      if (!through) return;
      // Where it's hidden, and there only once: it isn't seen through itself.
      gl.stencilFunc(gl.EQUAL, 0, 1);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.useProgram(ghosts.program);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.depthFunc(gl.GREATER);
      gl.uniformMatrix4fv(ghosts.place("lens"), false, view);
      gl.uniform3fv(ghosts.place("eye"), eye);
      gl.uniform3fv(ghosts.place("glint"), linear(inks.accent).map((value) => value ** 0.4545) as unknown as Point);
      gl.uniform4f(ghosts.place("look"), 0, back, 0, 0);
      for (const thing of shown) if (thing.part === looked) put(ghosts, thing);
      gl.depthFunc(gl.LESS);
      gl.depthMask(true);
      gl.stencilFunc(gl.ALWAYS, 1, 1);
      gl.disable(gl.STENCIL_TEST);
      gl.disable(gl.BLEND);
    },
    stop() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
