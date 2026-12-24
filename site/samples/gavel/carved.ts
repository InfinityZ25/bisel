/*
 * The hammer, drawn: turned wood with a height, so it has a shadow with a length.
 * By the graphics card, because the shadow has to be right: sharp where the wood
 * is near the paper and soft where it isn't, along its whole length.
 */
import { paint, type Turn } from "./light.js";

/** Where it is: the ground under the middle of its head, how high that is, which way the handle points, how far it's lifted and how far it's rolled over, in radians. */
export type Pose = { x: number; y: number; z: number; turn: number; lift: number; roll: number };

/** Half as tall as the head. */
export const HALF = 78;
/** The lamp, from the place it strikes. Nearer than the sun, so the shadow grows as the hammer goes up. */
const LAMP = [940, -470, 800];
/** What it all fits in. */
const HULL = [...[-52, 52].flatMap((x) => [-52, 52].flatMap((y) => [-HALF, HALF].map((z) => [x, y, z]))), ...[-16, 16].flatMap((y) => [-16, 16].map((z) => [382, y, z]))];
/**
 * How well it's drawn, from the best down: from how many places on the lamp the
 * shadow is worked out, and how finely all of it is. The shadow gives first,
 * because it's soft already. The wood is never coarser than you'd notice.
 */
const STEPS = [[16, 1], [9, 1], [9, 0.75], [6, 0.6]];

/* Straight between crisp edges, so the light on it breaks in straight lines too. */
const headLine: Turn[] = [[0, -HALF, 1], [46, -HALF, 1], [50, -74, 1], [50, -53, 1], [45, -48, 1], [45, -19, 1], [43, -17, 1], [43, 17, 1], [45, 19, 1], [45, 48, 1], [50, 53, 1], [50, 74, 1], [46, HALF, 1], [0, HALF, 1]];
const bandLine: Turn[] = [[43, -14, 1], [47.5, -12, 1], [47.5, 12, 1], [43, 14, 1]];
const handleLine: Turn[] = [[14, 38, 1], [14, 50, 1], [9.5, 54, 1], [9.5, 84], [13, 160], [11, 230], [13, 300], [16, 352], [14, 374, 1], [0, 380, 1]];

/** Seven numbers a corner: place, normal, and what it's made of (0 wood, 1 brass, 2 the ends of the grain). */
function lathe(line: Turn[], what: number, along: "z" | "x", sides = 56, steps = 10): number[] {
  const rows: [r: number, a: number, nr: number, na: number, end: boolean][] = [];
  const at = (index: number) => line[Math.min(line.length - 1, Math.max(0, index))];
  for (let index = 0; index + 1 < line.length; index++) {
    const [from, to] = [at(index), at(index + 1)];
    const [before, after] = [from[2] ? from : at(index - 1), to[2] ? to : at(index + 2)];
    const straight = from[2] && to[2];
    const count = straight ? 1 : steps;
    const place = (t: number) => [0, 1].map((axis) => {
      const [a, b, c, d] = [before[axis], from[axis], to[axis], after[axis]] as number[];
      return straight ? b + (c - b) * t : 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    });
    for (let step = 0; step <= count; step++) {
      const [r, a] = place(step / count);
      const [[r0, a0], [r1, a1]] = [place(Math.max(0, step / count - 0.02)), place(Math.min(1, step / count + 0.02))];
      const long = Math.hypot(r1 - r0, a1 - a0) || 1;
      rows.push([r, a, (a1 - a0) / long, (r0 - r1) / long, Math.abs(a1 - a0) < 0.001]);
    }
    rows.push([NaN, 0, 0, 0, false]);
  }
  const corner = (row: (typeof rows)[number], side: number) => {
    const angle = (side / sides) * Math.PI * 2;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const [r, a, nr, na, end] = row;
    return along === "z" ? [r * c, r * s, a, nr * c, nr * s, na, end ? 2 : what] : [a, r * c, r * s, na, nr * c, nr * s, end ? 2 : what];
  };
  const out: number[] = [];
  for (let index = 0; index + 1 < rows.length; index++) {
    if (Number.isNaN(rows[index][0]) || Number.isNaN(rows[index + 1][0])) continue;
    for (let side = 0; side < sides; side++) {
      const [a, b, c, d] = [corner(rows[index], side), corner(rows[index], side + 1), corner(rows[index + 1], side), corner(rows[index + 1], side + 1)];
      out.push(...a, ...b, ...c, ...c, ...b, ...d);
    }
  }
  return out;
}

const VERTEX = `#version 300 es
layout(location=0) in vec3 at;layout(location=1) in vec3 out_;layout(location=2) in float made;
uniform vec4 page;uniform vec4 place;uniform mat3 turn;uniform vec3 lamp;uniform float layer;
out vec3 N;out vec3 P;out vec3 O;flat out float M;
void main(){
  vec3 p=turn*at*page.z;p.z+=place.z;
  // Never quite as high as the lamp: past it a shadow would be nowhere.
  if(layer>=0.){float z=clamp(p.z,0.,lamp.z*.9),k=z/(lamp.z-z);p=vec3(p.xy+(p.xy-lamp.xy)*k,0.);}
  // Seen from a little nearer than straight above. What's high is nearer still.
  vec2 s=vec2(p.x,p.y*.68-p.z*.735);float w=1.-(p.z*.68+p.y*.3)/2100.;
  vec2 q=(place.xy+s/w)/page.xy*2.-1.;
  gl_Position=vec4(q.x*w,-q.y*w,(layer>=0.?.95-layer*.02:.3-(p.y*.735+p.z*.68)*.0002)*w,w);
  N=turn*out_;P=p;O=at;M=made;
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec3 N;in vec3 P;in vec3 O;flat in float M;
uniform float layer;uniform float share;uniform vec3 lamp;uniform vec3 wood[5];uniform vec3 brass[5];out vec4 o;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float cut(float edge,float v){float w=fwidth(v)*.8+.0005;return smoothstep(edge-w,edge+w,v);}
void main(){
  if(layer>=0.){o=vec4(share);return;}
  vec3 n=normalize(N),l=normalize(lamp-P),e=normalize(vec3(0,.735,.68)),h=normalize(l+e);
  float d=dot(n,l),g=dot(n,h);
  bool metal=M>.5&&M<1.5;
  // Five tones and a crisp edge between them, as everything here is drawn.
  vec3 c=metal?brass[4]:wood[4];
  c=mix(c,metal?brass[3]:wood[3],cut(-.42,d));
  c=mix(c,metal?brass[2]:wood[2],cut(.16,d));
  c=mix(c,metal?brass[1]:wood[1],cut(.8,d)*(M>1.5?.7:1.));
  if(M<1.5)c=mix(c,metal?brass[0]:wood[0],cut(metal?.93:.965,g)*(metal?1.:.85));
  if(!metal){
    float a=M>1.5?length(O.xy)*.34+noise(O.xy*.06)*3.:atan(O.y,O.x)*4.+noise(vec2(O.z*.02,atan(O.y,O.x)*2.))*5.;
    if(abs(O.x)>52.)a=O.y*.5+noise(vec2(O.x*.012,O.y*.12))*5.;
    float s=abs(fract(a)-.5)*2.;
    c=mix(c,wood[4],smoothstep(.86,.98,s)*.16);
  }
  o=vec4(c,1.);
}`;

/* How much of the lamp each place can't see is added up first, and laid on the page in one go. */
const COVER = "#version 300 es\nvoid main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.);}";
const LAY = "#version 300 es\nprecision mediump float;uniform sampler2D seen;uniform vec2 page;uniform vec4 shade;uniform float far;out vec4 o;void main(){float a=0.;for(int i=0;i<12;i++){float r=sqrt((float(i)+.5)/12.)*far,t=float(i)*2.4;a+=texture(seen,(gl_FragCoord.xy+vec2(cos(t),sin(t))*r)/page).r;}a*=shade.a/12.;o=vec4(shade.rgb*a,a);}";

/** A hammer on a canvas that covers a page. Null where nothing can be drawn: everything else goes on without it. */
export function carve(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;
  const [program, laying] = [[VERTEX, FRAGMENT], [COVER, LAY]].map((texts) => {
    const made = gl.createProgram();
    texts.forEach((text, index) => {
      const shader = gl.createShader(index ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    });
    gl.linkProgram(made);
    return made;
  });
  for (const each of [program, laying]) {
    if (gl.getProgramParameter(each, gl.LINK_STATUS)) continue;
    if (!gl.isContextLost()) console.error(...gl.getAttachedShaders(each)!.map((shader) => gl.getShaderInfoLog(shader)));
    return null;
  }
  // A shadow is only an outline, sixteen times over: a plainer hammer will do to throw it.
  const [seen, plain] = [[...lathe(headLine, 0, "z"), ...lathe(bandLine, 1, "z"), ...lathe(handleLine, 0, "x", 28)], [...lathe(headLine, 0, "z", 28), ...lathe(handleLine, 0, "x", 12, 4)]];
  const mesh = new Float32Array([...seen, ...plain]);
  const [corners, plainer] = [seen.length / 7, plain.length / 7];
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([slot, size, offset]) => {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 28, offset);
  });
  gl.useProgram(program);
  const spot = (name: string) => gl.getUniformLocation(program, name);
  const [page, place, turnAt, lampAt, layer, share, wood, brass] = ["page", "place", "turn", "lamp", "layer", "share", "wood", "brass"].map(spot);
  const [laidPage, laidShade, laidFar] = ["page", "shade", "far"].map((name) => gl.getUniformLocation(laying, name));
  gl.disable(gl.DITHER);
  // Where the shadow is added up. Half as fine will do for something soft.
  const [sheet, texture, deep] = [gl.createFramebuffer(), gl.createTexture(), gl.createRenderbuffer()];

  let [width, height, size] = [0, 0, 1];
  let step = 0;
  let shade = [0, 0, 0, 0.24];
  const swatch = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
  /** The same colours as the drawings, by day or by lamplight. */
  function dye() {
    const probe = canvas.parentElement!.appendChild(document.createElement("i"));
    // It is a picture of a hammer, whatever colours the reader has chosen for words.
    probe.style.setProperty("forced-color-adjust", "none");
    const read = (color: string) => {
      probe.style.color = color;
      swatch.clearRect(0, 0, 1, 1);
      swatch.fillStyle = getComputedStyle(probe).color;
      swatch.fillRect(0, 0, 1, 1);
      return [...swatch.getImageData(0, 0, 1, 1).data].map((value) => value / 255);
    };
    gl!.useProgram(program);
    gl!.uniform3fv(wood, ([0, 1, 2, 3, 4] as const).flatMap((step) => read(paint("walnut", step)).slice(0, 3)));
    gl!.uniform3fv(brass, ([0, 1, 2, 3, 4] as const).flatMap((step) => read(paint("brass", step)).slice(0, 3)));
    shade = read("var(--g-hammer)");
    probe.remove();
  }
  function fit() {
    const box = canvas.getBoundingClientRect();
    [width, height] = [canvas.clientWidth || box.width, canvas.clientHeight || box.height];
    size = Math.min(1.12, Math.max(0.62, Math.min(width / 1000, height / 620)));
    // Whatever happens, no less than six tenths of what the screen can show.
    const fine = Math.max(Math.min(2, devicePixelRatio * 0.6), Math.min(devicePixelRatio, 2, Math.sqrt(3.2e6 / Math.max(1, width * height))) * STEPS[step][1]);
    canvas.width = Math.max(1, Math.round(width * fine));
    canvas.height = Math.max(1, Math.round(height * fine));
    const card = gl!;
    const [across, down] = [Math.ceil(canvas.width / 2), Math.ceil(canvas.height / 2)];
    card.bindTexture(card.TEXTURE_2D, texture);
    card.texImage2D(card.TEXTURE_2D, 0, card.RGBA, across, down, 0, card.RGBA, card.UNSIGNED_BYTE, null);
    for (const [name, value] of [[card.TEXTURE_MIN_FILTER, card.LINEAR], [card.TEXTURE_WRAP_S, card.CLAMP_TO_EDGE], [card.TEXTURE_WRAP_T, card.CLAMP_TO_EDGE]]) card.texParameteri(card.TEXTURE_2D, name, value);
    card.bindRenderbuffer(card.RENDERBUFFER, deep);
    card.renderbufferStorage(card.RENDERBUFFER, card.DEPTH_COMPONENT16, across, down);
    card.bindFramebuffer(card.FRAMEBUFFER, sheet);
    card.framebufferTexture2D(card.FRAMEBUFFER, card.COLOR_ATTACHMENT0, card.TEXTURE_2D, texture, 0);
    card.framebufferRenderbuffer(card.FRAMEBUFFER, card.DEPTH_ATTACHMENT, card.RENDERBUFFER, deep);
    card.bindFramebuffer(card.FRAMEBUFFER, null);
  }

  /** The part of the page its shadow can be on: that of a box round the head, and of the end of the handle. */
  function reach(turn: number[], pose: Pose): [left: number, top: number, right: number, bottom: number] {
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y, z] of HULL) {
      const [px, py, pz] = [0, 1, 2].map((row) => (turn[row] * x + turn[row + 3] * y + turn[row + 6] * z) * size);
      // As the card does it, with the lamp a little lower than it is so that it's never too small.
      const up = Math.min(LAMP[2] * size * 0.9, Math.max(0, pz + pose.z * size));
      const far = up / (LAMP[2] * size - up);
      const [sx, sy] = [pose.x + px + (px - LAMP[0] * size) * far, pose.y + (py + (py - LAMP[1] * size) * far) * 0.68];
      const soft = 24 + 60 * far * size + pose.lift * pose.lift * 26 + Math.abs(sx - pose.x) * 0.06 + Math.abs(sy - pose.y) * 0.2;
      [left, top, right, bottom] = [Math.min(left, sx - soft), Math.min(top, sy - soft), Math.max(right, sx + soft), Math.max(bottom, sy + soft)];
    }
    return [Math.max(0, left), Math.max(0, top), Math.min(width, Math.max(1, right)), Math.min(height, Math.max(1, bottom))];
  }

  /** Its shadow is as dark as `much`, from 0 to 1. */
  function draw(pose: Pose, much = 1) {
    const { x, y, z, turn, lift, roll } = pose;
    const [ct, st, cl, sl, cr, sr] = [Math.cos(turn), Math.sin(turn), Math.cos(lift), Math.sin(lift), Math.cos(roll), Math.sin(roll)];
    // Rolled about the handle, then lifted, then turned on the page. By columns.
    const about = [
      ct * cl, st * cl, -sl,
      -st * cr + ct * sl * sr, ct * cr + st * sl * sr, cl * sr,
      st * sr + ct * sl * cr, -ct * sr + st * sl * cr, cl * cr,
    ];
    const card = gl!;
    const fine = canvas.width / Math.max(1, width);
    const both = card.COLOR_BUFFER_BIT | card.DEPTH_BUFFER_BIT;
    card.useProgram(program);
    card.uniform4f(page, width, height, size, 0);
    card.uniform4f(place, x, y, z * size, 0);
    card.uniformMatrix3fv(turnAt, false, about);
    card.enable(card.DEPTH_TEST);
    card.enable(card.BLEND);

    card.bindFramebuffer(card.FRAMEBUFFER, sheet);
    card.viewport(0, 0, Math.ceil(canvas.width / 2), Math.ceil(canvas.height / 2));
    card.clear(both);
    card.blendFunc(card.ONE, card.ONE);
    const passes = STEPS[step][0];
    card.uniform1f(share, 1 / passes);
    for (let pass = 0; pass < passes; pass++) {
      // The lamp has a size, and that's what makes an edge soft. A sunflower fills a disc evenly.
      const [angle, far] = [pass * 2.4, Math.sqrt((pass + 0.5) / passes) * 46];
      card.uniform3f(lampAt, (LAMP[0] + Math.cos(angle) * far) * size, (LAMP[1] + Math.sin(angle) * far) * size, LAMP[2] * size);
      card.uniform1f(layer, pass);
      card.drawArrays(card.TRIANGLES, corners, plainer);
    }

    card.bindFramebuffer(card.FRAMEBUFFER, null);
    card.viewport(0, 0, canvas.width, canvas.height);
    card.clear(both);
    card.disable(card.DEPTH_TEST);
    card.disable(card.BLEND);
    card.useProgram(laying);
    // Only where there can be any: most of a page has none.
    const [left, top, right, bottom] = reach(about, pose);
    card.enable(card.SCISSOR_TEST);
    card.scissor(Math.floor(left * fine), Math.floor((height - bottom) * fine), Math.ceil((right - left) * fine), Math.ceil((bottom - top) * fine));
    card.uniform2f(laidPage, canvas.width, canvas.height);
    card.uniform4f(laidShade, shade[0], shade[1], shade[2], shade[3] * much);
    // The higher it is the further apart those places fall: smeared by about that much, they're one shadow.
    card.uniform1f(laidFar, (1 + Math.max(0, z - HALF) * 0.05 + lift * lift * 26) * fine);
    card.drawArrays(card.TRIANGLES, 0, 3);
    card.disable(card.SCISSOR_TEST);

    card.enable(card.DEPTH_TEST);
    card.useProgram(program);
    card.uniform3f(lampAt, LAMP[0] * size, LAMP[1] * size, LAMP[2] * size);
    card.uniform1f(layer, -1);
    card.drawArrays(card.TRIANGLES, 0, corners);
  }

  return {
    draw,
    /** Measures the page and mixes the colours again. Before it's picked up: either can have changed since. */
    ready() {
      step = 0;
      fit();
      dye();
    },
    /** It can't keep up like this. */
    ease() {
      if (step === STEPS.length - 1) return;
      step += 1;
      if (STEPS[step][1] !== STEPS[step - 1][1]) fit();
    },
    clear() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    },
    /** How large the page is, and how large the hammer on it. */
    get page() { return { width, height, size }; },
    stop: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
