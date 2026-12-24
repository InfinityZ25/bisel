import type { Rgb } from "../../tone.js";
import { copyCard, openCard, type Card } from "./gpu.js";

/*
 * A crowd of points on the graphics card. Each adds itself to a picture that
 * only counts, and that is coloured afterwards by how many there are: where
 * they're alone they're points, where they're many they're a fog that's darker
 * the more there are, and on the way from one to the other nothing jumps.
 */

type Reach = readonly [from: number, to: number];
export type FogOf = {
  /** Where each is, from 0 to 1, and NaN for those that are nowhere. */
  xs: Float32Array;
  ys: Float32Array;
  /** How large each is beside the largest. */
  sizes: Float32Array | null;
  kinds: Uint8Array | null;
  /** 0 for those that are drawn. The others are behind them, in grey. */
  failed: Uint16Array;
  /** Goes up when any of the above is another, and when only `failed` is. */
  edition: number;
  sifted: number;
  across: Reach;
  up: Reach;
  width: number;
  height: number;
  ratio: number;
  /** In pixels: of the largest, if they have sizes. */
  radius: number;
  /** The same of those behind. null when there are none. */
  behind: number | null;
  /** How many there are over each other where it's fullest. */
  peak: number;
  peakBehind: number;
  ramp: Uint8ClampedArray;
  colours: readonly Rgb[];
  grey: Rgb;
};

const POINT = `
layout(location=0) in vec2 place;
layout(location=1) in float size;
layout(location=2) in uint kind;
layout(location=3) in uint failed;
uniform vec4 view;
uniform float radius;
uniform float unit;
uniform bool sized;
uniform bool everyone;
uniform bool coloured;
uniform vec3 paints[9];
flat out vec4 what;
flat out float r;
flat out float wide;
flat out int form;
void main(){
  r=sized?max(1.2*unit,radius*sqrt(size)):radius;
  form=coloured?int(kind):0;
  wide=2.6*r+2.;
  what=coloured?vec4(paints[min(form,8)],1.):vec4(0.,0.,0.,1.);
  gl_PointSize=wide;
  gl_Position=vec4(place*view.xy+view.zw,0.,1.);
  if(place.x<-8.||(!everyone&&failed!=0u))gl_Position=vec4(3.,3.,0.,1.);
}`;
/* Each kind has a form too, once there's room to see it: a colour alone would tell some people nothing. */
const SPREAD = `
flat in vec4 what;
flat in float r;
flat in float wide;
flat in int form;
uniform float unit;
out vec4 color;
float bars(vec2 p){p=abs(p);return max(min(.38*r-p.x,1.05*r-p.y),min(.38*r-p.y,1.05*r-p.x));}
float three(vec2 p){return .66*r-max(-p.y,.5*p.y+.866*abs(p.x));}
void main(){
  vec2 p=(gl_PointCoord-.5)*wide;
  float round=r-length(p);
  float inside=round;
  if(form==1)inside=(1.3*r-abs(p.x)-abs(p.y))*.707;
  else if(form==2)inside=three(vec2(p.x,-p.y-.12*r));
  else if(form==3)inside=.88*r-max(abs(p.x),abs(p.y));
  else if(form==4)inside=bars(p);
  else if(form==5)inside=min(round,length(p)-.5*r);
  else if(form==6)inside=three(vec2(p.x,p.y-.12*r));
  else if(form==7)inside=bars(vec2(p.x+p.y,p.x-p.y)*.707);
  inside=mix(round,inside,smoothstep(1.8,3.,r/unit));
  float cover=clamp(inside+.5,0.,1.);
  if(cover<=0.)discard;
  // A large one is lighter inside, so what's under it is seen.
  cover*=mix(1.,.62+.38*(1.-smoothstep(1.,2.,inside/unit)),smoothstep(5.,8.,r/unit));
  color=what*cover;
}`;
const WHOLE = `
void main(){gl_Position=vec4(float(gl_VertexID&1)*4.-1.,float(gl_VertexID>>1)*4.-1.,0.,1.);}`;
const TONE = `
uniform sampler2D crowd;
uniform sampler2D back;
uniform sampler2D ramp;
uniform bool behind;
uniform bool coloured;
uniform float peak;
uniform float peakBehind;
uniform float from;
uniform vec3 grey;
out vec4 color;
float deep(float n,float most){return clamp(log(max(n,1.))/log(max(most,2.5)),0.,1.);}
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy);
  vec4 c=texelFetch(crowd,at,0);
  vec4 under=vec4(0.);
  if(behind){
    float n=texelFetch(back,at,0).a;
    float a=min(n,1.)*mix(.14,.42,deep(n,peakBehind));
    under=vec4(grey*a,a);
  }
  float t=deep(c.a,peak);
  float a=min(c.a,1.);
  vec3 paint;
  if(coloured){paint=c.rgb/max(c.a,1e-4);a*=mix(mix(.95,.6,smoothstep(3.,40.,peak)),1.,t);}
  else paint=texture(ramp,vec2(mix(from,1.,t),.5)).rgb;
  vec4 over=vec4(paint*a,a);
  color=over+under*(1.-a);
}`;

type Held = { life: number; array: WebGLVertexArrayObject; places: WebGLBuffer; sizes: WebGLBuffer; kinds: WebGLBuffer; failed: WebGLBuffer; ramp: WebGLTexture; targets: { frame: WebGLFramebuffer; texture: WebGLTexture; wide: number; tall: number }[]; edition: number; sifted: number; ramped: Uint8ClampedArray | null; back: string };

/** Whether a picture that counts can be drawn in there. */
const canCount = (gl: WebGL2RenderingContext) => Boolean(gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float"));

export type Fog = {
  /** Draws it over a plot whose corner is at 0, 0. False where there's no card to do it. */
  draw: (context: CanvasRenderingContext2D, fog: FogOf) => boolean;
  stop: () => void;
};
export function createFog(): Fog {
  let held: Held | null = null;
  const forget = (gpu: Card | null) => {
    if (held && gpu && gpu.life === held.life) {
      const { gl } = gpu;
      [held.places, held.sizes, held.kinds, held.failed].forEach((buffer) => gl.deleteBuffer(buffer));
      held.targets.forEach(({ frame, texture }) => {
        gl.deleteFramebuffer(frame);
        gl.deleteTexture(texture);
      });
      gl.deleteTexture(held.ramp);
      gl.deleteVertexArray(held.array);
    }
    held = null;
  };
  const make = (gpu: Card): Held => {
    const { gl } = gpu;
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    const [places, sizes, kinds, failed] = [0, 1, 2, 3].map((at) => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      if (at < 2) gl.vertexAttribPointer(at, at ? 1 : 2, gl.FLOAT, false, 0, 0);
      else gl.vertexAttribIPointer(at, 1, at === 2 ? gl.UNSIGNED_BYTE : gl.UNSIGNED_SHORT, 0, 0);
      return buffer;
    });
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(3);
    gl.bindVertexArray(null);
    return { life: gpu.life, array, places, sizes, kinds, failed, ramp: gl.createTexture(), targets: [], edition: -1, sifted: -1, ramped: null, back: "" };
  };
  /** A picture to count in, at least this large. */
  const target = (gl: WebGL2RenderingContext, own: Held, which: number, wide: number, tall: number) => {
    let one = own.targets[which];
    if (!one || one.wide < wide || one.tall < tall) {
      if (one) {
        gl.deleteTexture(one.texture);
        gl.deleteFramebuffer(one.frame);
      }
      const [texture, frame] = [gl.createTexture(), gl.createFramebuffer()];
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, wide, tall);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      one = own.targets[which] = { frame, texture, wide, tall };
      own.back = "";
    }
    return one;
  };

  return {
    draw(context, fog) {
      const gpu = openCard();
      if (!gpu || !canCount(gpu.gl)) return false;
      const { gl } = gpu;
      if (held?.life !== gpu.life) held = make(gpu);
      const { xs, ys, sizes, kinds, failed, across, up, width, height, ratio, radius, behind } = fog;
      const count = xs.length;
      const coloured = kinds !== null;
      gl.bindVertexArray(held.array);
      if (held.edition !== fog.edition) {
        held.edition = fog.edition;
        held.sifted = -1;
        held.back = "";
        const places = new Float32Array(count * 2);
        for (let index = 0; index < count; index += 1) {
          const known = xs[index] === xs[index] && ys[index] === ys[index];
          places[index * 2] = known ? xs[index] : -9;
          places[index * 2 + 1] = known ? ys[index] : -9;
        }
        const put = (at: number, buffer: WebGLBuffer, data: ArrayBufferView | null) => {
          if (!data) return gl.disableVertexAttribArray(at);
          gl.enableVertexAttribArray(at);
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        };
        put(0, held.places, places);
        put(1, held.sizes, sizes);
        put(2, held.kinds, kinds);
        // What isn't given has to be of the same sort all the same.
        gl.vertexAttribI4ui(2, 0, 0, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, held.failed);
        gl.bufferData(gl.ARRAY_BUFFER, count * 2, gl.DYNAMIC_DRAW);
      }
      if (held.sifted !== fog.sifted) {
        held.sifted = fog.sifted;
        gl.bindBuffer(gl.ARRAY_BUFFER, held.failed);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, failed, 0, count);
      }
      if (held.ramped !== fog.ramp) {
        held.ramped = fog.ramp;
        gl.bindTexture(gl.TEXTURE_2D, held.ramp);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, fog.ramp.length / 3, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(fog.ramp));
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value);
      }

      // A rim round the plot: a point is gone as soon as its middle is out of the picture.
      const rim = Math.ceil(Math.max(radius, behind ?? 0) * 1.3 * ratio) + 2;
      const [inner, high] = [Math.round(width * ratio), Math.round(height * ratio)];
      const [wide, tall] = [inner + rim * 2, high + rim * 2];
      const dots = gpu.program("fog", POINT, SPREAD);
      const [sx, sy] = [(2 * inner) / wide / (across[1] - across[0]), (2 * high) / tall / (up[1] - up[0])];
      const spread = (which: number, everyone: boolean, size: number) => {
        const { frame } = target(gl, held!, which, wide, tall);
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.viewport(0, 0, wide, tall);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(dots.program);
        gl.uniform4f(dots.at("view"), sx, sy, -inner / wide - across[0] * sx, -high / tall - up[0] * sy);
        gl.uniform1f(dots.at("radius"), size * ratio);
        gl.uniform1f(dots.at("unit"), ratio);
        gl.uniform1i(dots.at("sized"), Number(sizes !== null));
        gl.uniform1i(dots.at("everyone"), Number(everyone));
        gl.uniform1i(dots.at("coloured"), Number(coloured && !everyone));
        if (coloured) gl.uniform3fv(dots.at("paints"), fog.colours.flat().map((part) => part / 255));
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.drawArrays(gl.POINTS, 0, count);
      };
      if (behind !== null) {
        // They don't change while a filter does, only when somebody moves the view.
        const key = `${wide} ${tall} ${across} ${up} ${behind}`;
        target(gl, held, 1, wide, tall);
        if (held.back !== key) spread(1, true, behind);
        held.back = key;
      }
      spread(0, false, radius);

      gpu.begin(wide, tall);
      const tone = gpu.program("tone", WHOLE, TONE);
      gl.useProgram(tone.program);
      gl.disable(gl.BLEND);
      [held.targets[0].texture, held.targets[1]?.texture ?? null, held.ramp].forEach((texture, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(tone.at(["crowd", "back", "ramp"][unit]), unit);
      });
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(tone.at("behind"), Number(behind !== null));
      gl.uniform1i(tone.at("coloured"), Number(coloured));
      gl.uniform1f(tone.at("peak"), fog.peak);
      gl.uniform1f(tone.at("peakBehind"), fog.peakBehind);
      // Alone they're in a strong colour. In a crowd that one is for where it's fullest.
      gl.uniform1f(tone.at("from"), 0.74 - 0.42 * Math.min(1, Math.log(Math.max(1, fog.peak)) / Math.log(60)));
      gl.uniform3f(tone.at("grey"), fog.grey[0] / 255, fog.grey[1] / 255, fog.grey[2] / 255);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);
      gl.bindVertexArray(null);
      context.save();
      context.beginPath();
      context.rect(0, 0, width, height);
      context.clip();
      copyCard(gpu, context, wide, tall, -rim / ratio, -rim / ratio, wide / ratio, tall / ratio);
      context.restore();
      return true;
    },
    stop: () => forget(openCard()),
  };
}
