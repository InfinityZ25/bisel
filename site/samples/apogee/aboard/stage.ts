import { cross, facing, flat, lens, placed, times, undone, unit, type Mat, type Vec } from "./maths.js";
import type { Mesh } from "./mesh.js";
import { everywhere, space } from "./space.glsl.js";
import { PARTS, blaze, clear, spot, thing } from "./things.glsl.js";
import type { Air, Ball, Look } from "./worlds.js";

/* What draws it: the shadows first, then everything that can be touched, then what's too far away for that, and last what can be seen through. */

/** A shape that's on the card, and where each piece of it is. */
export type Item = { shape: string; parts: readonly Mat[]; /** Nothing falls behind it. */ bright?: boolean };
/** Everything it takes for one picture. Metres, except how high she is over the world. */
export type Picture = {
  time: number;
  exposure: number;
  /** Where it's looked at from, at what, and the half of its height over how far away it is. */
  eye: Vec;
  to: Vec;
  high: number;
  near: number;
  far: number;
  sun: { way: Vec; bright: number; tone: Vec };
  /** What comes back from above and from below, which way below is, and how far the edge between them has slipped. */
  over: Vec;
  under: Vec;
  nadir: Vec;
  slip: number;
  /** The world: how high over it and how far along it, in kilometres, and which way is away from it. null where it isn't seen. */
  world: { high: number; along: number; up: Vec } | null;
  /** Up to two others: which way each is, and the sine of half of what it takes of the sky. The first is in front. */
  balls: readonly { ball: Ball; way: Vec; wide: number }[];
  /** What's over your head, on the ground of a world that has air, and its second sun if it has one. */
  air: Air | null;
  twin: Vec | null;
  /** What that ground is made of, and what grows out of it. */
  land: Pick<Look, "soil" | "how" | "leaf" | "bloom">;
  stars: number;
  /** The ship: where she is, how much of her near side is out of the way, from 0 to 1, her lamps, and what of her is hot. */
  ship: Mat;
  open: number;
  lamps: number;
  bell: number;
  glow: number;
  burn: number;
  scorch: number;
  /** How dusty you are. */
  dust: number;
  haze: { tone: Vec; thick: number };
  /** What the sun's shadows are kept for: round where, and how far each way. */
  about: Vec;
  reach: number;
  stripe: Vec;
  items: readonly Item[];
  clear: readonly Item[];
  /** Fire under the engine, from 0 to 1, or round her on the way down. */
  fire: { push: number; hot: number; /** Where it meets the ground, if there is any. */ foot: number; /** In front of all of her: she's seen from behind. */ over?: boolean };
  /** Ten numbers each: where and how large, colour and how much of it, what it is and how it's turned. */
  spots: Float32Array;
  many: number;
};
/** How many numbers a spot takes. */
export const EACH = 10;
/** More dots than this are only work. */
const MOST = 3.4e6;
const [SUN, LAMP] = [2048, 1024];

type Program = { is: WebGLProgram; at: (name: string) => WebGLUniformLocation | null };
type Loaded = { points: WebGLVertexArrayObject; count: number; held: WebGLBuffer[] };
/** What there isn't. */
const NONE: { ball: Ball; way: Vec; wide: number } = { ball: { kind: 0, seed: 0, ring: false, air: 0, skin: [[0, 0, 0], [0, 0, 0], [0, 0, 0]] }, way: [0, 0, 1], wide: 0 };
export type Stage = ReturnType<typeof createStage>;

export function createStage(canvas: HTMLCanvasElement, shapeOf: (name: string) => Mesh, able: (gl: WebGL2RenderingContext) => boolean = () => true) {
  const found = canvas.getContext("webgl2", { alpha: false, antialias: true, depth: true, powerPreference: "high-performance" });
  if (!found || !able(found)) return null;
  const gl = found;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");

  const compile = (vertex: string, fragment: string): Program => {
    const is = gl.createProgram()!;
    for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(is, shader);
    }
    gl.linkProgram(is);
    const places = new Map<string, WebGLUniformLocation | null>();
    return { is, at: (name) => (places.has(name) ? places.get(name)! : (places.set(name, gl.getUniformLocation(is, name)), places.get(name)!)) };
  };
  const start = () => {
    const programs = {
      space: compile(everywhere, space),
      thing: compile(thing.vertex, thing.fragment),
      shadow: compile(thing.vertex, thing.shadow),
      clear: compile(thing.vertex, clear.fragment),
      spot: compile(spot.vertex, spot.fragment),
      blaze: compile(blaze.vertex, blaze.fragment),
    };
    const shade = (size: number) => {
      const map = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, map);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
      for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value);
      const into = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, into);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0);
      gl.drawBuffers([gl.NONE]);
      return { map, into, size };
    };
    const shades = [shade(SUN), shade(LAMP)] as const;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    // A square for each spot, drawn as often as there are spots.
    const square = gl.createVertexArray();
    gl.bindVertexArray(square);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const spots = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, spots);
    for (const [place, size, from] of [[1, 4, 0], [2, 4, 16], [3, 2, 32]] as const) {
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, size, gl.FLOAT, false, EACH * 4, from);
      gl.vertexAttribDivisor(place, 1);
    }
    gl.bindVertexArray(null);
    return { programs, shades, square, spots, nothing: gl.createVertexArray(), loaded: new Map<string, Loaded>() };
  };
  let own = start();
  let ready = false;
  let gone = false;

  const load = (name: string): Loaded => {
    const before = own.loaded.get(name);
    if (before) return before;
    const mesh = shapeOf(name);
    const held = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
    const points = gl.createVertexArray()!;
    gl.bindVertexArray(points);
    gl.bindBuffer(gl.ARRAY_BUFFER, held[0]);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.points, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, held[1]);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.kinds, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, held[2]);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const made = { points, count: mesh.index.length, held };
    own.loaded.set(name, made);
    return made;
  };

  const lost = (event: Event) => (event.preventDefault(), (ready = false));
  const back = () => void (own = start());
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", back);

  const bones = new Float32Array(PARTS * 16);
  const put = ({ is, at: place }: Program, items: readonly Item[]) => {
    gl.useProgram(is);
    for (const { shape, parts } of items) {
      const { points, count } = load(shape);
      parts.forEach((part, index) => bones.set(part, index * 16));
      gl.uniformMatrix4fv(place("B"), false, bones, 0, parts.length * 16);
      gl.bindVertexArray(points);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    }
  };

  const size = (fine: number) => {
    const dense = Math.min(2, devicePixelRatio || 1);
    const [width, height] = [canvas.clientWidth * dense, canvas.clientHeight * dense];
    const fits = Math.min(1, Math.sqrt(MOST / Math.max(1, width * height))) * fine;
    const [w, h] = [Math.max(2, Math.round(width * fits)), Math.max(2, Math.round(height * fits))];
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  };

  return {
    /** Whether it can be drawn yet. The card puts it together while the page goes on. */
    ready(): boolean {
      if (ready || gone || gl.isContextLost()) return ready;
      const all = Object.values(own.programs);
      if (parallel && !all.every(({ is }) => gl.getProgramParameter(is, parallel.COMPLETION_STATUS_KHR))) return false;
      for (const { is } of all) {
        if (gl.getProgramParameter(is, gl.LINK_STATUS)) continue;
        console.warn(gl.getProgramInfoLog(is), ...(gl.getAttachedShaders(is) ?? []).map((shader) => gl.getShaderInfoLog(shader)));
        gone = true;
        return false;
      }
      return (ready = true);
    },
    /** It never will be. */
    broken: () => gone,
    /** Puts a shape on the card before it's needed, so that it isn't waited for when it is. */
    load: (name: string) => void load(name),
    /** Takes off it what won't be needed again, or not for a good while. A world is most of what there's room for. */
    forget(done: (name: string) => boolean) {
      for (const [name, { points, held }] of own.loaded) {
        if (!done(name)) continue;
        gl.deleteVertexArray(points);
        held.forEach((each) => gl.deleteBuffer(each));
        own.loaded.delete(name);
      }
    },

    draw(it: Picture, fine = 1) {
      if (gone || !ready) return;
      size(fine);
      const { programs, shades, square, nothing } = own;
      const [width, height] = [canvas.width, canvas.height];
      const { right, up, back: away, view } = facing(it.eye, it.to);
      const seen = times(lens(it.high, width / height, it.near, it.far), view);
      /** Straight down the light, over the middle of what matters, in steps of a dot so that nothing crawls. */
      const from = (way: Vec, about: Vec, half: number, dots: number) => {
        const turned = facing([way[0] + about[0], way[1] + about[1], way[2] + about[2]], about, Math.abs(way[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]).view;
        const step = (half * 2) / dots;
        for (const axis of [12, 13]) turned[axis] = Math.round(turned[axis] / step) * step;
        return times(flat(half, half * 2.4), turned);
      };
      const lamp: Vec = [0.05, 1, 0.12];
      const lights = [from(it.sun.way, it.about, it.reach, SUN), times(from(lamp, [0, 0, 0], 3.7, LAMP), undone(it.ship))];
      const cut = [3.3 - it.open * 2.6, -2.66, 3.06, 2.98] as const;

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);
      const falls = it.items.filter(({ bright }) => !bright);
      gl.useProgram(programs.shadow.is);
      gl.uniform4f(programs.shadow.at("cut"), ...cut);
      gl.uniform4f(programs.shadow.at("how"), it.exposure, it.time, it.dust, 0);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 3);
      shades.forEach(({ into, size: dots }, index) => {
        if (index && it.lamps * it.open < 0.01) return;
        gl.bindFramebuffer(gl.FRAMEBUFFER, into);
        gl.viewport(0, 0, dots, dots);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(programs.shadow.at("seen"), false, lights[index]);
        // Her own skin is over everything in the cabin. Of the lamp's light it stops none.
        put(programs.shadow, index ? falls.filter(({ shape }) => shape !== "wren" && !shape.startsWith("land")) : falls);
      });
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      gl.viewport(0, 0, width, height);
      gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      shades.forEach(({ map }, index) => {
        gl.activeTexture(gl.TEXTURE0 + index);
        gl.bindTexture(gl.TEXTURE_2D, map);
      });
      for (const program of [programs.thing, programs.clear]) {
        const place = program.at;
        gl.useProgram(program.is);
        gl.uniformMatrix4fv(place("seen"), false, seen);
        gl.uniformMatrix4fv(place("shades"), false, new Float32Array([...lights[0], ...lights[1]]));
        gl.uniform4f(place("cut"), ...cut);
        gl.uniform4f(place("how"), it.exposure, it.time, it.dust, 0);
        gl.uniform3f(place("eye"), ...it.eye);
        gl.uniform4f(place("light"), ...it.sun.way, it.sun.bright);
        gl.uniform3f(place("over"), ...it.over);
        gl.uniform3f(place("under"), ...it.under);
        gl.uniform3f(place("nadir"), ...it.nadir);
        gl.uniform4f(place("room"), it.lamps, 1, 0, 1);
      }
      const { at: place } = programs.thing;
      gl.useProgram(programs.thing.is);
      gl.uniform3f(place("warm"), it.sun.tone[0] * it.sun.bright, it.sun.tone[1] * it.sun.bright, it.sun.tone[2] * it.sun.bright);
      gl.uniform3f(place("stripe"), ...it.stripe);
      gl.uniform4f(place("lamp"), ...unit(lamp), 1);
      gl.uniformMatrix4fv(place("home"), false, undone(it.ship));
      gl.uniform4f(place("heat"), it.bell, it.glow, 0, 0);
      gl.uniform4f(place("more"), it.open > 0.001 ? 1 : 0, 0, 0, it.slip);
      gl.uniform3f(place("fire"), it.burn, it.scorch, 0);
      gl.uniform4f(place("fog"), ...it.haze.tone, it.haze.thick);
      gl.uniform3fv(place("soil"), it.land.soil.flat());
      gl.uniform4f(place("ground"), ...it.land.how);
      gl.uniform3f(place("leaf"), ...it.land.leaf);
      gl.uniform3f(place("bloom"), ...it.land.bloom);
      gl.uniform1i(place("shade"), 0);
      gl.uniform1i(place("shade2"), 1);
      put(programs.thing, it.items);

      // Behind it all.
      gl.useProgram(programs.space.is);
      const far = programs.space.at;
      gl.uniformMatrix3fv(far("look"), false, [...right, ...up, ...away]);
      gl.uniformMatrix3fv(far("turned"), false, it.world ? against(it.world.up) : [1, 0, 0, 0, 1, 0, 0, 0, 1]);
      gl.uniform4f(far("lens"), (it.high * width) / height, it.high, width, height);
      gl.uniform4f(far("world"), it.world?.high ?? 1e6, it.world?.along ?? 0, it.world ? 1 : 0, 0);
      gl.uniform4f(far("light"), ...it.sun.way, it.sun.bright);
      const balls = [it.balls[0] ?? NONE, it.balls[1] ?? NONE];
      gl.uniform4fv(far("ball"), balls.flatMap(({ way, wide }) => [...way, wide]));
      gl.uniform4fv(far("kind"), balls.flatMap(({ ball }) => [ball.kind, ball.seed, Number(ball.ring), ball.air]));
      gl.uniform3fv(far("skin"), balls.flatMap(({ ball }) => ball.skin.flat()));
      gl.uniform4f(far("low"), ...(it.air?.low ?? [0, 0, 0] as const), it.air?.much ?? 0);
      gl.uniform4f(far("high_"), ...(it.air?.high ?? [0, 0, 0] as const), it.air?.clouds ?? 0);
      gl.uniform4f(far("twin"), ...(it.twin ?? [0, 0, 1] as const), Number(it.twin !== null));
      gl.uniform3f(far("tone"), ...it.sun.tone);
      gl.uniform4f(far("how"), it.exposure, it.time, it.stars, 0);
      gl.bindVertexArray(nothing);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // And what can be seen through.
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      put(programs.clear, it.clear);
      if (it.fire.push > 0.004 || it.fire.hot > 0.004) {
        const fire = programs.blaze.at;
        gl.useProgram(programs.blaze.is);
        gl.uniformMatrix4fv(fire("seen"), false, seen);
        // It stands along her, and turns to whoever's looking, wherever that is from where she is.
        const [ex, , ez] = placed(undone(it.ship), it.eye);
        const turn = Math.atan2(ex, ez);
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        gl.uniformMatrix4fv(fire("where"), false, times(it.ship, new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1])));
        gl.uniform4f(fire("how"), it.exposure, it.time, it.fire.foot, 0);
        gl.bindVertexArray(nothing);
        if (it.fire.push > 0.004) {
          if (it.fire.over) gl.disable(gl.DEPTH_TEST);
          gl.uniform4f(fire("size"), 6.5, 17, -6.2, 0);
          gl.uniform4f(fire("burn"), it.fire.push, 0, 1.05, 0);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          gl.enable(gl.DEPTH_TEST);
        }
        if (it.fire.hot > 0.004) {
          gl.uniform4f(fire("size"), 12, 34, 27, 0);
          gl.uniform4f(fire("burn"), -it.fire.hot, 0, 3.3, -3.2);
          gl.disable(gl.DEPTH_TEST);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          gl.enable(gl.DEPTH_TEST);
        }
      }
      if (it.many) {
        const light = programs.spot.at;
        gl.useProgram(programs.spot.is);
        gl.uniformMatrix4fv(light("seen"), false, seen);
        gl.uniform3f(light("right"), ...right);
        gl.uniform3f(light("up"), ...up);
        gl.uniform4f(light("how"), it.exposure, it.time, 0, 0);
        gl.bindVertexArray(square);
        gl.bindBuffer(gl.ARRAY_BUFFER, own.spots);
        gl.bufferData(gl.ARRAY_BUFFER, it.spots.subarray(0, it.many * EACH), gl.STREAM_DRAW);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, it.many);
      }
      gl.bindVertexArray(null);
      gl.depthMask(true);
    },
    stop() {
      gone = true;
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", back);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

/** Where a place is in a window of this shape, from 0 to 1 from the top left, and how far away. Behind you that's less than nought. */
export function whereIn({ eye, to, high }: Pick<Picture, "eye" | "to" | "high">, aspect: number, [x, y, z]: Vec) {
  const { view } = facing(eye, to);
  const [a, b, c] = [0, 1, 2].map((row) => view[row] * x + view[row + 4] * y + view[row + 8] * z + view[row + 12]);
  return { x: 0.5 + a / (-c * high * aspect) / 2, y: 0.5 - b / (-c * high) / 2, far: -c };
}
/** The other way round: what's under a place in the window, as far back as you are. */
export function underIn({ eye, to, high }: Pick<Picture, "eye" | "to" | "high">, aspect: number, [x, y]: readonly [number, number]): readonly [number, number] {
  const { right, up, back } = facing(eye, to);
  const [a, b] = [(x - 0.5) * 2 * high * aspect, (0.5 - y) * 2 * high];
  const way = [0, 1, 2].map((axis) => right[axis] * a + up[axis] * b - back[axis]);
  const far = way[2] < -0.05 ? -eye[2] / way[2] : 40;
  return [eye[0] + way[0] * far, eye[1] + way[1] * far];
}
/** Turns the page's own ways into the world's, in which up is away from it. A column at a time. */
function against(up: Vec) {
  const across = unit([up[1], -up[0], 0]);
  const back = cross(across, up);
  return [across[0], up[0], back[0], across[1], up[1], back[1], across[2], up[2], back[2]];
}
