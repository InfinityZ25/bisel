import { feelOf } from "./feel.js";
import { underLamp } from "./lamp.js";
import { onSize } from "./size.js";
import { prefersReducedMotion } from "./spring.js";
import { toneRgb, type LightTone } from "./tone.js";

/** Something landed: where on the screen, and how hard, from 0 to 1. */
export type Stir = { x: number; y: number; power?: number };

/**
 * A place to be behind everything else, as small programs for the graphics
 * card. They're all given what's in HEAD: the size of the box, the time, the
 * light, the theme's colours and the waves that are crossing it.
 */
export type BackdropKind = {
  /** Its three colours, unless it's given others. */
  tones: readonly [LightTone, LightTone, LightTone];
  /** How finely it's drawn: 1 is a dot to a pixel of the page, 2 as fine as a good screen, 0.5 half of it, where nobody can tell. */
  fine: number;
  /** Pictures a second. 0 is a still, drawn again only when the light on it moves. */
  rate: number;
  /** How far the light on it hangs behind the hand, in milliseconds, for a place that would flash if it kept up. */
  weight?: number;
  /** The same place in CSS: for the moment before the first picture, and for a browser that can't draw one. */
  still: string;
  /** `vec3 draw(vec2 p)`: the light that comes from a place, given in pixels from the top left corner. */
  draw: string;
  /**
   * What stands in it, if anything does. Each thing is a square: `vec2 put(vec2 c, int i)` says where a corner of the
   * one with number i goes, and `vec4 ink()` what's seen in it. They're drawn first, and `draw` finds them with `seen(p)`: where two of them meet they add up, as light does.
   */
  put?: string;
  ink?: string;
  /** How many of them there are in a box of this size, drawn with this many dots to a pixel. */
  count?: (width: number, height: number, scale: number) => number;
  /** Things with a life of their own, worked out here and handed to `put` four numbers at a time, as `a`. `lamp` is where the light is, and how near. */
  live?: () => (seconds: number, width: number, height: number, stirred: readonly Required<Stir>[], lamp: readonly number[]) => Float32Array;
};

export type Look = {
  kind: BackdropKind;
  tones: readonly LightTone[];
  strength: number;
  /** How much slower it goes. 1 holds it still. */
  calm: number;
  /** Which way its calm place is, start to end and top to bottom: [-1, 0] is the start, and [0, 0] the middle. In a box that's taller than wide the start is the top and the end the bottom, where words go when there's no room beside them. */
  quiet?: readonly [number, number];
  /** Called when a picture of it is there, each time. */
  drawn?: () => void;
};

/*
 * Everything a scene is told goes in one list, four numbers to a line, sent in
 * one call. R is the box: width, height, dots to a pixel, and 1 in the dark. L is
 * the light: where and how near, and then the time. K is the sun, the strength and
 * the glow, Q the quiet side. Then the page and three colours, as light and
 * not as paint so that adding them is right, and twelve waves.
 *
 * lay() puts a colour on the page: in the dark it shines on it, and in the light
 * it stains it, because nothing shines on white paper. It stains half as a glaze
 * and half as a dye that soaks in. A glaze alone turns blue to violet and is
 * washed out, and a dye alone turns it green.
 */
const HEAD = `#version 300 es
precision highp float;precision highp int;
uniform vec4 U[20];
#define R U[0]
#define L U[1]
#define K U[2]
#define Q U[3]
#define P U[4].rgb
#define A U[5].rgb
#define B U[6].rgb
#define C U[7].rgb
#define time L.w
#define dark (R.w>.5)
float hash(vec2 p){uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u);return float((q.x^q.y)*1597334673u)/4.3e9;}
float grad(vec2 i,vec2 f){float a=hash(i)*6.3;return dot(vec2(cos(a),sin(a)),f);}
float noise(vec2 p){vec2 i=floor(p),f=p-i,g=f*f*f*(f*(f*6.-15.)+10.),e=vec2(1,0);return mix(mix(grad(i,f),grad(i+e,f-e),g.x),mix(grad(i+e.yx,f-e.yx),grad(i+1.,f-1.),g.x),g.y)*1.5;}
vec3 wave(vec2 p){vec3 o=vec3(0);for(int i=8;i<20&&U[i].w>0.;i++){vec2 d=p-U[i].xy;float r=length(d)+1.,a=r-U[i].z*6e2;o+=vec3(d/r,1)*U[i].w*exp(-a*a/5e3-U[i].z)*cos(a*.045);}return o;}
vec3 lay(vec3 c,vec3 tone,float k){k*=1.+.4*K.z;if(dark)return c+tone*k;k=min(k,1.);return c*(mix(vec3(1),tone,k)+pow(max(tone,.02),vec3(k*.8)))*.5;}
`;
const FULL = "void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}";
const PUT = `void main(){int j=gl_VertexID%6;j-=j/3*2;vec2 p=put(vec2(j&1,j>>1)*2.-1.,gl_InstanceID+gl_VertexID/6)/R.xy;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1);}`;
const PAINT = `uniform sampler2D S;out vec4 o;
vec4 seen(vec2 p){p=clamp(p,vec2(1),R.xy-1.);return texture(S,vec2(p.x,R.y-p.y)*R.z/vec2(textureSize(S,0)));}
float even(){return fract(52.983*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));}
`;
/* It ends in a dither. Eight bits aren't enough for slopes this long, and noise smaller than a step hides the stairs. even() is noise in which no two neighbours are alike, so it isn't seen as grain. */
const END = `
void main(){vec2 p=gl_FragCoord.xy/R.z;p.y=R.y-p.y;vec2 m=p/R.xy*2.-1.;
float q=Q.z*(Q.x==Q.y?1.-smoothstep(.4,1.,length(m)):smoothstep(-.35,.38,dot(m,Q.xy)));
o=vec4(pow(mix(P,clamp(draw(p),0.,1.),K.y*(1.-q*.96)),vec3(.4545))+(even()-.5)/255.,1);}`;

/* The card's own names for things are numbers. Named here instead of asked of it, they weigh nothing: a build puts the numbers in. */
const TEXTURE_2D = 3553;
const TEXTURE_MIN_FILTER = 10241;
const LINEAR = 9729;
const FRAMEBUFFER = 36160;
const COLOR_ATTACHMENT0 = 36064;
const ARRAY_BUFFER = 34962;
const FLOAT = 5126;
const TIMEOUT_EXPIRED = 37147;
const SYNC_GPU_COMMANDS_COMPLETE = 37143;
const FRAGMENT_SHADER = 35632;
const VERTEX_SHADER = 35633;
const LINK_STATUS = 35714;
const COMPLETION_STATUS = 37297;
const TRIANGLES = 4;
const RGBA16F = 34842;
const RGBA = 6408;
const HALF_FLOAT = 5131;
const STREAM_DRAW = 35040;
const COLOR_BUFFER_BIT = 16384;
const BLEND = 3042;

/** More dots than this are only work, whatever the screen. */
const MOST = 3e6;

/**
 * How much of its fineness a picture keeps. It's told of each one how late it
 * was, 0 for in time and 3 for hopeless, and when. It gives way a step at a
 * time, before the page drops a frame: when two in three are late, and not for a
 * hitch, which may be anyone's, nor for one in two, since some browsers only say
 * so a frame later. Past the last step it says 0: hold still.
 *
 * After five seconds in time it takes a step back up. If that was too much, one
 * hopeless picture or three late ones are enough to undo it, and it waits twice
 * as long before it asks again, up to a minute, so nobody sees it swing.
 */
export function pacer() {
  let steps = 0;
  // The first few are always slow, while the programs settle in.
  let strain = -4;
  let since = 0;
  let wait = 5e3;
  let trying = false;
  return (late: number, now: number) => {
    strain = late ? strain + late : Math.min(strain, strain * 0.7);
    const held = now - since;
    if (strain >= 6 && steps < 5) {
      if (trying) wait = held < wait ? Math.min(wait * 2, 6e4) : 5e3;
      strain = 0;
      steps++;
      trying = false;
      since = now;
    } else if (steps && !late && held > (trying ? 2e3 : wait)) {
      strain = 3;
      steps--;
      trying = true;
      since = now;
    }
    return steps < 5 ? 0.75 ** steps : 0;
  };
}

/** What each of them does in a frame. */
const views = new Set<(now: number) => void>();
/** Goes up when something they all depend on may have changed, and each looks again. */
let edition = 0;
/** One for the whole page. undefined before it's asked for, null where there's none. */
let gl: WebGL2RenderingContext | null | undefined;
let programs: Map<BackdropKind, { all: WebGLProgram[]; ready?: boolean }>;
/** How large the picture is that things are drawn in before they're seen, in dots. */
let room = 0;
let buffer: WebGLFramebuffer;
let fence: WebGLSync | null;
/** The frame the last picture was asked for in, whether asking alone took too long, and whether the pacer has heard of it or needn't: the first of a kind is late because it had to be built. */
let asked = 0;
let slow = false;
let told = false;
let built = false;
let share = 1;
let pace = pacer();
let trial = 0;
let frame = 0;
/** Whether anything moves, and wants another frame. */
let going = false;
let battery: { charging: boolean; level: number; onchargingchange: () => void } | undefined;

const wake = () => void (frame ||= requestAnimationFrame(tick));
const renew = () => {
  edition++;
  wake();
};
const heed = (late: number) => {
  if (share !== (share = pace(late, performance.now()))) renew();
  // Once all of it holds still there's nothing left to time. Then it takes back what it gave up all the same. A little after the pacer's five seconds: a moment before, and it would have to wait for the next.
  clearTimeout(trial);
  if (share < 1) trial = window.setTimeout(heed, 5100, 0);
};

function open() {
  const canvas = document.createElement("canvas");
  gl = canvas.getContext("webgl2", { antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return;
  const card = gl;
  const begin = () => {
    // Light that adds up needs room above white. Any card that can do the rest has it.
    if (!card.getExtension("EXT_color_buffer_float")) gl = null;
    programs = new Map();
    room = 0;
    fence = null;
    const texture = card.createTexture();
    card.bindTexture(TEXTURE_2D, texture);
    card.texParameteri(TEXTURE_2D, TEXTURE_MIN_FILTER, LINEAR);
    buffer = card.createFramebuffer();
    card.bindFramebuffer(FRAMEBUFFER, buffer);
    card.framebufferTexture2D(FRAMEBUFFER, COLOR_ATTACHMENT0, TEXTURE_2D, texture, 0);
    card.bindBuffer(ARRAY_BUFFER, card.createBuffer());
    card.enableVertexAttribArray(0);
    card.vertexAttribDivisor(0, 1);
    card.vertexAttribPointer(0, 4, FLOAT, false, 0, 0);
    card.enable(BLEND);
    card.blendFunc(1, 1);
    renew();
  };
  begin();
  // The card can be taken away, by the system or by another page. What was drawn stays until it's back.
  canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
  canvas.addEventListener("webglcontextrestored", begin);
  // Whatever made it slow may be over by the time someone comes back to the page.
  document.addEventListener("visibilitychange", () => {
    pace = pacer();
    share = 1;
    renew();
  });
  matchMedia("(prefers-color-scheme:dark)").addEventListener("change", renew);
  void (navigator as { getBattery?: () => Promise<typeof battery & {}> }).getBattery?.().then((found) => {
    battery = found;
    found.onchargingchange = wake;
  }, () => {});
}

function tick(now: number) {
  const card = gl!;
  frame = 0;
  if (card.isContextLost()) return;
  if (fence) {
    // On a screen of 120 pictures a second, every other one: nobody sees more of a thing this soft.
    if (now - asked < 9) return wake();
    const late = card.clientWaitSync(fence, 0, 0) === TIMEOUT_EXPIRED;
    // A still has no pace to keep, and it isn't drawn again for having taken long.
    if (going && !told) heed(slow ? 3 : Number(late));
    told = late;
    // Still busy: another picture would only stand in line behind that one.
    if (late) return wake();
    card.deleteSync(fence);
    fence = null;
  }
  going = false;
  const began = performance.now();
  for (const turn of views) turn(now);
  if (asked === now) {
    fence = card.fenceSync(SYNC_GPU_COMMANDS_COMPLETE, 0);
    card.flush();
    // Without a card of its own the page draws them itself, and waits.
    slow = performance.now() - began > 20;
    told = built;
    built = false;
  }
  if (going) wake();
}

/** The programs of a scene, once they're ready. Compiled on the side where the browser can, while the page goes on. */
function programsOf(card: WebGL2RenderingContext, kind: BackdropKind) {
  let known = programs.get(kind);
  if (!known) {
    programs.set(kind, (known = { all: [] }));
    const program = (...texts: string[]) => {
      const made = card.createProgram();
      known!.all.push(made);
      texts.forEach((text, index) => {
        const shader = card.createShader(index ? FRAGMENT_SHADER : VERTEX_SHADER)!;
        card.shaderSource(shader, HEAD + text);
        card.compileShader(shader);
        card.attachShader(made, shader);
      });
      card.linkProgram(made);
    };
    program(FULL, PAINT + kind.draw + END);
    if (kind.put) program(`layout(location=0) in vec4 a;flat out vec4 f;out vec4 v;${kind.put}${PUT}`, `flat in vec4 f;in vec4 v;out vec4 o;${kind.ink}void main(){o=ink();}`);
  }
  if (!known.ready) {
    if (card.getExtension("KHR_parallel_shader_compile") && !known.all.every((each) => card.getProgramParameter(each, COMPLETION_STATUS))) return null;
    known.ready = built = true;
    known.all.forEach((each) => {
      if (card.getProgramParameter(each, LINK_STATUS)) return;
      console.error(card.getProgramInfoLog(each));
      known!.all = [];
    });
  }
  return known.all;
}

/** Which of two waves has more left in it. One that hasn't been drawn yet has all of it. */
const left = ({ power, since }: Required<Stir> & { since: number }) => Math.log(power) + (since || 1e9) / 1e3;

export type Living = {
  look: (look: Look) => void;
  stir: (stir: Stir) => void;
  stop: () => void;
};

/**
 * Has a canvas filled with a scene, for as long as it's there. All of them
 * share one drawing context and one frame loop, which stops when nothing moves,
 * and none is drawn that isn't in the window. Gives nothing where nothing can be drawn.
 */
export function enliven(canvas: HTMLCanvasElement): Living | undefined {
  if (gl === undefined) open();
  if (!gl) return;
  const card = gl;
  const context = canvas.getContext("2d", { alpha: false })!;
  const lines = new Float32Array(80);
  // A little way in, where every scene is worth looking at: this is also the still.
  lines[7] = 40;
  let look: Look;
  let live: ReturnType<NonNullable<BackdropKind["live"]>> | undefined;
  let seen = false;
  /** The edition it was last drawn in. */
  let known = 0;
  let last = 0;
  /** Where the light is and how near, and whether the picture has yet to catch up with it. */
  let lamp = [0, 0, 0];
  let lit = false;
  let stirs: (Required<Stir> & { /** 0 until it's been drawn. */ since: number })[] = [];

  /** Asks the page what its colours are here. */
  const dye = () => {
    const style = getComputedStyle(canvas);
    const [sun, glow] = ["sun", "glow"].map((name) => Number(style.getPropertyValue(`--bisel-${name}`)));
    ["var(--bisel-canvas)", ...look.tones].forEach((tone, index) => lines.set(toneRgb(tone, canvas).map((value) => (value / 255) ** 2.2), 16 + index * 4));
    const [x, y] = look.quiet ?? [];
    const way = style.direction === "rtl" ? -1 : 1;
    lines[3] = lines[17] < 0.2 ? 1 : 0;
    // Light adds up faster than eyes see it. Squared in the dark, half the strength looks like half, as it does in the still.
    lines.set([sun, look.strength ** (1 + lines[3]), glow, 0, ...(look.quiet ? (lines[0] < lines[1] ? [0, x! + y!, 1] : [x! * way, y!, 1]) : [0, 0, 0])], 8);
  };

  /** Draws it on the shared canvas and copies it to its own. */
  const paint = (seconds: number, now: number, [draw, put]: WebGLProgram[]) => {
    const { kind } = look;
    const [width, height] = lines;
    const scale = Math.min(devicePixelRatio, kind.fine, Math.sqrt(MOST / (width * height))) * (share || 0.5);
    const across = Math.ceil(width * scale);
    const down = Math.ceil(height * scale);
    lines[2] = scale;
    lines[7] += seconds;
    // A light that was out doesn't come from where it went out.
    const lag = lines[6] > 0.01 ? Math.exp((last - now) / (kind.weight ?? 1)) : 0;
    lit = false;
    lamp.forEach((value, index) => {
      const off = (lines[4 + index] - value) * lag;
      lines[4 + index] = value + off;
      lit ||= Math.abs(off) > 0.01;
    });
    lines.fill(0, 32);
    stirs.forEach(({ x, y, power, since }, index) => lines.set([x, y, (now - since) / 1000, power], 32 + index * 4));

    const whole = card.canvas;
    if (across > whole.width) whole.width = across;
    if (down > whole.height) whole.height = down;
    card.viewport(0, 0, across, down);
    const run = (into: WebGLFramebuffer | null, program: WebGLProgram, corners: number, times: number) => {
      card.bindFramebuffer(FRAMEBUFFER, into);
      card.clear(COLOR_BUFFER_BIT);
      card.useProgram(program);
      card.uniform4fv(card.getUniformLocation(program, "U"), lines);
      card.drawArraysInstanced(TRIANGLES, 0, corners, times);
    };
    if (put) {
      if (room !== (room = whole.width * whole.height)) card.texImage2D(TEXTURE_2D, 0, RGBA16F, whole.width, whole.height, 0, RGBA, HALF_FLOAT, null);
      const list = kind.live && (live ??= kind.live())(seconds, width, height, stirs.filter((stir) => stir.since === now), lamp);
      if (list) card.bufferData(ARRAY_BUFFER, list, STREAM_DRAW);
      // Those that need nothing told go in one piece: a card takes many small ones slowly, and software far more so.
      run(buffer, put, list ? 6 : Math.floor(kind.count!(width, height, scale)) * 6, list ? list.length / 4 : 1);
    }
    run(null, draw, 3, 1);
    if (canvas.width !== across || canvas.height !== down) {
      canvas.width = across;
      canvas.height = down;
    }
    context.drawImage(whole, 0, whole.height - down, across, down, 0, 0, across, down);
    look.drawn?.();
  };

  const turn = (now: number) => {
    if (!seen || !lines[0]) return;
    // It has to be drawn though nothing in it moves.
    const stale = known !== edition;
    if (stale) dye();
    const { kind, calm, strength } = look;
    const able = strength > 0 && share > 0 && !prefersReducedMotion();
    // A battery that's nearly empty is one the browser has begun to save as well.
    const moves = able && kind.rate > 0 && calm < 1 && !(battery && !battery.charging && battery.level < 0.2);
    stirs = stirs.filter((stir) => now - (stir.since ||= now) < 5000);
    // What answers a hand is drawn as often as the screen is, also when it's held still. What moves by itself, as often as it needs.
    const quick = stirs.length > 0 || (lit && (able || !kind.rate));
    going ||= moves || quick;
    if (!stale && !quick && !(moves && now - last >= 1000 / kind.rate - 5)) return;
    const ready = programsOf(card, kind);
    if (!ready) return wake();
    if (!ready.length) return;
    paint(moves ? Math.min((now - last) / 1000, 0.1) * (1 - calm) : 0, now, ready);
    last = asked = now;
    known = edition;
  };
  const seer = new IntersectionObserver((entries) => {
    seen = entries.pop()!.isIntersecting;
    wake();
  });
  seer.observe(canvas);
  // A theme can be on any element it stands in. One that's only being moved or tilted has the same theme as before.
  const theme = (style: string | null) => String(style?.match(/(--bisel-|color-scheme)[^;]*/g));
  const themes = new MutationObserver((changes) => changes.some(({ attributeName, oldValue, target }) => attributeName !== "style" || theme(oldValue) !== theme((target as Element).getAttribute("style"))) && renew());
  for (let element = canvas.parentElement; element; element = element.parentElement) themes.observe(element, { attributeFilter: ["class", "style", "data-appearance", "dir"], attributeOldValue: true });
  const away = underLamp(canvas, ({ x, y, near }) => {
    lamp = [x, y, near];
    lit = true;
    wake();
  });
  const sized = onSize([canvas], () => {
    lines.set([canvas.clientWidth, canvas.clientHeight]);
    known = 0;
    wake();
  });
  return {
    look(next) {
      if (next.kind !== look?.kind) live = undefined;
      look = next;
      views.add(turn);
      renew();
    },
    stir({ x, y, power = 0.6 }) {
      const box = canvas.getBoundingClientRect();
      power *= feelOf("shake");
      if (power && look.strength) stirs = [{ x: x - box.x, y: y - box.y, power, since: 0 }, ...stirs].sort((one, other) => left(other) - left(one)).slice(0, 12);
      wake();
    },
    stop() {
      views.delete(turn);
      seer.disconnect();
      themes.disconnect();
      away();
      sized();
    },
  };
}
