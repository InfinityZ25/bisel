/*
 * The body, in the same iron as the bar. Each plate is blown up from its outline,
 * the way a soap film would be, and then lit and heated like everything else
 * here: hottest in its belly, dark at its edge, and shining on what's beside it.
 * It's drawn when something about it changes, and otherwise not at all.
 */
import { allMuscles, type Muscle } from "./lifts.js";
import { back, core, front, type Parts } from "./plates.js";

/** The page of paper all of it is drawn on, and how fine what's worked out from it is. */
const [WIDE, HIGH, FINE] = [212, 458, 2];
/** The light round a plate is soft, so there needn't be much of it. */
const SOFT = 4;

type Shape = { wide: number; high: number; form: Float32Array; covers: Uint8Array; which: Uint8Array; glow: Uint8Array };
const paths = ({ plates, rest }: Parts) => [...Object.entries(plates).flatMap(([muscle, list]) => list.map((path) => [allMuscles.indexOf(muscle as Muscle) + 1, path] as const)), ...rest.map((path) => [allMuscles.length + 1, path] as const)];

/** Draws something in both halves at once, and gives back its dots. */
function drawn(scale: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [WIDE * scale, HIGH * scale];
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  for (const way of [1, -1]) {
    context.setTransform(way * scale, 0, 0, scale, (WIDE / 2) * scale, 0);
    draw(context);
  }
  return context.getImageData(0, 0, canvas.width, canvas.height).data;
}

function shapeOf(parts: Parts): Shape {
  const list = paths(parts);
  const [wide, high] = [WIDE * FINE, HIGH * FINE];
  const all = wide * high;
  // Each in a colour of its own, to know which is which.
  const dots = drawn(FINE, (context) => list.forEach(([which, path]) => {
    context.fillStyle = `rgb(${which * 12} 0 0)`;
    context.fill(new Path2D(path));
  }));
  const which = new Uint8Array(all);
  const inside: number[] = [];
  for (let at = 0; at < all; at++) {
    if (dots[at * 4 + 3] < 120) continue;
    which[at] = Math.round(dots[at * 4] / 12);
    inside.push(at);
  }
  // A film over the outlines with air under it. Going over it again and again it settles, and half of it is enough to know the other.
  const film = new Float32Array(all);
  const half = inside.filter((at) => at % wide >= WIDE);
  for (let pass = 0; pass < 90; pass++)
    for (let odd = 0; odd < 2; odd++)
      for (const at of half) {
        const x = at % wide;
        if (((x + (at / wide | 0)) & 1) !== odd) continue;
        const left = x === WIDE ? film[at] : film[at - 1];
        film[at] += 1.86 * ((left + film[at + 1] + film[at - wide] + film[at + wide] + 1) / 4 - film[at]);
      }
  for (const at of half) film[at - 2 * (at % wide) + wide - 1] = film[at];
  // How high it gets in each of them, one after another: a small plate is as hot in its middle as a large one.
  const peak = new Float32Array(all);
  for (const first of inside) {
    if (peak[first]) continue;
    const [group, open] = [[] as number[], [first]];
    peak[first] = 1;
    let most = 0;
    while (open.length) {
      const at = open.pop()!;
      group.push(at);
      most = Math.max(most, film[at]);
      for (const next of [at - 1, at + 1, at - wide, at + wide])
        if (which[next] && !peak[next]) {
          peak[next] = 1;
          open.push(next);
        }
    }
    for (const at of group) peak[at] = most;
  }
  const height = film.map((each) => Math.sqrt(2 * each) / FINE);
  const form = new Float32Array(all * 4);
  for (let y = 1; y < high - 1; y++)
    for (let x = 1; x < wide - 1; x++) {
      const at = y * wide + x;
      form.set([(height[at + 1] - height[at - 1]) * (FINE / 2), (height[at + wide] - height[at - wide]) * (FINE / 2), peak[at] ? film[at] / peak[at] : 0, height[at]], at * 4);
    }
  // Outlines are drawn finer than that. What's under the gaps is as well.
  const sharp = 3;
  const [over, under] = [
    drawn(sharp, (context) => context.fill(new Path2D(list.map(([, path]) => path).join("")))),
    drawn(sharp, (context) => {
      const path = new Path2D(core + list.map(([, path]) => path).join(""));
      [context.lineWidth, context.lineJoin] = [4.6, "round"];
      context.fill(path);
      context.stroke(path);
    }),
  ];
  const covers = new Uint8Array(over.length / 2);
  for (let at = 0; at < over.length / 4; at++) covers.set([over[at * 4 + 3], under[at * 4 + 3]], at * 2);
  // And the light each of them gives off, blurred, one sheet for each.
  const [low, tall] = [Math.ceil(WIDE / SOFT), Math.ceil(HIGH / SOFT)];
  const glow = new Uint8Array(low * tall * allMuscles.length);
  allMuscles.forEach((_, muscle) => {
    let sheet = new Float32Array(low * tall);
    let any = false;
    for (const at of inside) {
      if (which[at] !== muscle + 1) continue;
      any = true;
      sheet[((at / wide / (SOFT * FINE)) | 0) * low + (((at % wide) / (SOFT * FINE)) | 0)] += 1 / (SOFT * FINE) ** 2;
    }
    if (!any) return;
    for (let pass = 0; pass < 6; pass++)
      for (const step of [1, low]) {
        const next = new Float32Array(sheet.length);
        for (let at = low; at < sheet.length - low; at++) next[at] = sheet[at] * 0.4 + (sheet[at - step] + sheet[at + step]) * 0.3;
        sheet = next;
      }
    sheet.forEach((each, at) => (glow[muscle * low * tall + at] = Math.min(255, each * 255)));
  });
  return { wide, high, form, covers, which, glow };
}
/** Once worked out it's the same for as long as anyone's here. */
let shapes: Shape[] | undefined;

const VERTEX = `#version 300 es
out vec2 uv;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0,1);}`;
/* The same lamp, the same iron and the same heat as in metal.ts, on something that's only ever seen from the front. */
const FRAGMENT = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DArray;
in vec2 uv;out vec4 ink;uniform sampler2D form,covers,which;uniform sampler2DArray glow;uniform float heats[${allMuscles.length}],day,lean;uniform vec2 page;
float hash(ivec2 q){uvec2 u=uvec2(q)*uvec2(1597334673u,3812015801u);uint h=(u.x^u.y)*1597334673u;return float(h>>8)/16777216.;}
float noise(vec2 x){ivec2 i=ivec2(floor(x));vec2 f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+ivec2(1,0)),f.x),mix(hash(i+ivec2(0,1)),hash(i+ivec2(1,1)),f.x),f.y);}
vec3 hot(float h){h=clamp(h,0.,1.2);return vec3(3.2*pow(h,1.7),2.6*pow(h,5.4)+.09*h*h,2.*pow(h,11.));}
float room(vec3 d,vec3 l){float key=smoothstep(.36,1.1,dot(d,l)),strip=smoothstep(.37,.0,abs(d.x+.55))*smoothstep(-.45,.6,d.y),above=smoothstep(.42,1.05,dot(d,vec3(0,.995,.1)));
return mix(.03+key*1.9+strip*.55+above*.9,.66+key*1.2+strip*.2+above*.45-smoothstep(.5,-.8,d.y)*.3,day);}
void main(){
vec4 shape=texture(form,uv);vec2 cover=texture(covers,uv).rg,at=uv*vec2(${WIDE}.,${HIGH}.);
int id=int(texelFetch(which,ivec2(uv*vec2(textureSize(which,0))),0).r*255.+.5);
float heat=id>0&&id<=${allMuscles.length}?heats[id-1]:0.;
// What the hot ones shine on.
vec3 light=vec3(0);float lit=0.;
for(int i=0;i<${allMuscles.length};i++){float h=heats[i];if(h<.16)continue;float g=texture(glow,vec3(uv,float(i))).r;light+=hot(h)*h*g;lit=max(lit,g*smoothstep(.16,.7,h));}
// Beaten into shape, and not poured: there's a mark for every blow.
vec2 q=at*.15;float b=noise(q),e=.35;vec2 blow=vec2(noise(q+vec2(e,0.))-b,noise(q+vec2(0.,e))-b);
float grain=noise(at*2.6),belly=shape.z;
vec2 slope=shape.xy*.62+blow*.3+(vec2(noise(at*2.6+vec2(.5,0.)),noise(at*2.6+vec2(0.,.5)))-grain)*.16;
vec3 n=normalize(vec3(-slope.x,slope.y,1.)),v=vec3(0,0,1),l=normalize(vec3(lean*.9,.72,.62));
// The lamp hangs over the head.
float far=mix(1.35,.62,uv.y),dif=max(dot(n,l),0.)*far,edge=smoothstep(0.,2.6,shape.w);
vec3 h=normalize(l+v);float shine=pow(max(dot(n,h),0.),46.)*far,fresnel=pow(1.-n.z,3.),seen=room(reflect(-v,n),l)*far;
vec3 dark=vec3(.018,.0182,.0195)*(.4+3.9*dif)+(.045+.42*fresnel)*seen*vec3(1.,.975,.94)*(.75+.5*grain)+shine*vec3(.3,.29,.27)+.002;
vec3 pale=vec3(.7,.694,.68)*(.2+.46*dif)+vec3(.4,.396,.385)*seen*.62+shine*.3;pale*=.8+.13*grain;
vec3 color=mix(dark*(.35+.65*edge),pale*(.55+.45*edge),day);
if(id>${allMuscles.length})color*=mix(.62,.86,day);
color+=light*(1.-step(.02,heat)*.75)*(.05+.25*max(0.,1.-n.z*.8))*mix(1.,.35,day);
if(heat>0.){
float flakes=noise(at*.62+9.)*.6+noise(at*1.7)*.4,cooled=1.-smoothstep(.4,.8,heat);
float k=heat*(.42+.7*pow(belly,.45))+.07*(b-.5)*heat-.06*(1.-dif)*heat-cooled*min(1.,heat*2.4)*.13*smoothstep(.66,.86,flakes);
float veil=mix(smoothstep(.03,.34,heat),smoothstep(0.,.17,heat),day);
// What light there was on it is gone before it glows, or it would be pink.
color=color*(1.-(.9+.03*day)*veil)+hot(k)*(.8+.25*n.z)*smoothstep(.0,.2,belly)*mix(1.,smoothstep(.02,.2,heat),day);}
vec3 gap=mix(vec3(.0035,.003,.003),vec3(.17,.16,.148),day)+light*mix(.2,.12,day);
vec3 made=mix(gap,color,cover.r);
made=1.-exp(-made*1.4);made=mix(12.92*made,1.055*pow(max(made,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,made));
// Around it, on the page.
vec3 air=1.-exp(-light*.22*1.4);air=1.055*pow(max(air,vec3(1e-5)),vec3(1./2.4))-.055;air=max(air-.02,0.);
vec4 round=day>.5?vec4(mix(vec3(1.,.36,.06),vec3(1.,.66,.26),lit),1.)*lit*.5:vec4(air,max(air.r,max(air.g,air.b)));
float soft=smoothstep(0.,.05,uv.x)*smoothstep(1.,.95,uv.x);
ink=mix(round*soft,vec4(made+(hash(ivec2(gl_FragCoord.xy))-.5)/255.,1.),cover.g);}`;

const TEXTURE = 3553, SHEETS = 35866;
/** More dots than this are only work. */
const MOST = 2.6e6;

export type Statue = {
  /** Where the two of them stand in the canvas, in pixels, and how large that is. */
  draw: (heats: readonly number[], boxes: readonly { x: number; y: number; width: number; height: number }[], size: { width: number; height: number }) => void;
  /** By day it's bare steel, and the light stands where the theme's does. */
  dress: (day: boolean, sun: number) => void;
  end: () => void;
};
/** null where there's no card to ask, or it won't. */
export function makeStatue(canvas: HTMLCanvasElement): Statue | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.error(gl.getAttachedShaders(program)?.map((shader) => gl.getShaderInfoLog(shader)).join("\n"));
    return null;
  }
  gl.useProgram(program);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [heatsAt, dayAt, leanAt] = [at("heats"), at("day"), at("lean")];
  ["form", "covers", "which", "glow"].forEach((name, unit) => gl.uniform1i(at(name), unit));
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  shapes ??= [front, back].map(shapeOf);
  const kept = shapes.map(({ wide, high, form, covers, which, glow }) => {
    const sheet = (kind: number, smooth: boolean) => {
      const texture = gl.createTexture()!;
      gl.bindTexture(kind, texture);
      for (const way of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(kind, way, smooth ? gl.LINEAR : gl.NEAREST);
      for (const way of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(kind, way, gl.CLAMP_TO_EDGE);
      return texture;
    };
    const textures = [sheet(TEXTURE, true)];
    gl.texImage2D(TEXTURE, 0, gl.RGBA16F, wide, high, 0, gl.RGBA, gl.FLOAT, form);
    textures.push(sheet(TEXTURE, true));
    gl.texImage2D(TEXTURE, 0, gl.RG8, WIDE * 3, HIGH * 3, 0, gl.RG, gl.UNSIGNED_BYTE, covers);
    textures.push(sheet(TEXTURE, false));
    gl.texImage2D(TEXTURE, 0, gl.R8, wide, high, 0, gl.RED, gl.UNSIGNED_BYTE, which);
    textures.push(sheet(SHEETS, true));
    gl.texImage3D(SHEETS, 0, gl.R8, Math.ceil(WIDE / SOFT), Math.ceil(HIGH / SOFT), allMuscles.length, 0, gl.RED, gl.UNSIGNED_BYTE, glow);
    return textures;
  });
  return {
    draw(heats, boxes, { width, height }) {
      const fine = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(MOST / (width * height)));
      const [wide, high] = [Math.round(width * fine), Math.round(height * fine)];
      if (canvas.width !== wide || canvas.height !== high) [canvas.width, canvas.height] = [wide, high];
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1fv(heatsAt, heats);
      boxes.forEach((box, index) => {
        kept[index].forEach((texture, unit) => {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(unit === 3 ? SHEETS : TEXTURE, texture);
        });
        gl.viewport(box.x * fine, high - (box.y + box.height) * fine, box.width * fine, box.height * fine);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
      canvas.dataset.painted = "";
    },
    dress(day, sun) {
      gl.uniform1f(dayAt, Number(day));
      gl.uniform1f(leanAt, sun);
    },
    end() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
