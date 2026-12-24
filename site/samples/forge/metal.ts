/*
 * Draws the bar with the graphics card: turned shapes, one light, and iron that
 * glows. It's told what's there and draws it once. When to draw is up to who
 * calls it, and nothing here runs on its own.
 */
import { ROUGH, ROUND, boxShape, paneShape, plateShape, shaftShape, sleeveShape, type Mesh } from "./cast.js";
import { SLEEVE, across, allPlates, plateOf, plates } from "./iron.js";
import { markOf } from "./marks.js";
import { lens, type Camera, type Point, type Stage } from "./pose.js";
import type { Laid } from "./smithy.js";

/** How something is turned: three columns, as the card reads them. */
export type Turn = readonly number[];
export const UPRIGHT: Turn = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** A plate somewhere: on the bar, on its way there, or in a hand. */
export type Cast = {
  kg: number;
  /** Which one it is: no two came out of the sand the same. */
  id: number;
  at: Point;
  turn: Turn;
  /** 0 to 1. */
  heat: number;
  /** The same, of what's only in its seams. */
  ember?: number;
  /** How well it's seen: one that's going away fades. */
  shown?: number;
  /** What throws its shadow on it: how wide the next plate out is and how far off, and how much of the bar sticks out. */
  over?: readonly [radius: number, gap: number, bar: number];
};
export type Scene = {
  /** What's in the picture besides the plates: how far the bar has dipped, and how far it leans. */
  lift: number;
  lean: number;
  casts: readonly Cast[];
  /** How hot the plates on the bar are together: that lights all there is round them. */
  fire: number;
  /** What comes along the sleeves from their ends: how far in it is, in metres from the collar, and how hot. */
  tip?: readonly [x: number, heat: number];
  /** Seconds, only for how the glow crawls. */
  time: number;
  /** One end of a bar and nothing it lies on. */
  alone?: boolean;
};

const VERTEX = `#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in float s;
uniform mat4 lens;uniform mat3 turn;uniform vec3 at;uniform float flip;
out vec3 w,f,o;flat out int stuff;
void main(){vec3 q=vec3(p.x*flip,p.yz),m=vec3(n.x*flip,n.yz);w=turn*q+at;f=turn*m;o=p;stuff=int(s+.5);gl_Position=lens*vec4(w,1);}`;

/*
 * The room is worked out and not photographed: a big soft lamp high up on the
 * sun's side and near enough to fade across a plate, a strip behind, a floor.
 * Rough things see it blurred. Steel off the lathe sees it drawn out along its
 * rings, so that light stands on it like the hands of a clock. Each plate throws
 * its shadow on the one behind, and the bar on them all.
 *
 * Heat is a temperature and not a colour laid on: what's thin, what stands out
 * and what's turned away is a little cooler, and near white a little is a lot, so
 * the shape of a plate is still there when it shines by itself. Scale only forms
 * as it cools. And what's hot is a lamp for all that isn't.
 */
const FRAGMENT = `#version 300 es
precision highp float;precision highp int;precision mediump sampler3D;
in vec3 w,f,o;flat in int stuff;out vec4 ink;
uniform vec3 eye,sun;uniform vec4 fire,look,over,lampA,lampB,tip;uniform sampler2D mark;uniform sampler3D grit;uniform mat3 turn;
#define day look.x
#define radius look.y
#define seed look.z
#define shown look.w
#define heat fire.x
#define ember fire.y
#define time fire.z
#define half_ over.w
float hash(ivec3 q){uvec3 u=uvec3(q)*uvec3(1597334673u,3812015801u,2798796415u);uint h=(u.x^u.y^u.z)*1597334673u;return float(h>>8)/16777216.;}
// Read from a block of grit made beforehand: one look instead of eight sums, for something that's asked a dozen times a dot.
float noise(vec3 x){vec3 i=floor(x),g=x-i;return textureLod(grit,(i+g*g*g*(g*(g*6.-15.)+10.)+.5)/64.,0.).r;}
float lamp(vec3 d,vec3 at,float wide,float soft){return smoothstep(wide-soft,wide+soft,dot(d,at));}
float room(vec3 d,vec3 l,float rough){
float key=lamp(d,l,.88-.22*rough,.03+.42*rough),strip=smoothstep(.16+.5*rough,.0,abs(d.z-.55))*smoothstep(-.45,.6,d.y),above=lamp(d,vec3(.1,.99,.05),.94-.3*rough,.04+.4*rough),low=smoothstep(.1+rough,-.35-rough,d.y);
float line=smoothstep(.2+.35*rough,0.,abs(d.y+.04));
return mix(.03+key*1.9+strip*.5+above*.9+low*.05,.66+key*1.2+strip*.2+above*.45-low*.3-.42*line,day);}
vec3 hot(float h){h=clamp(h,0.,1.2);return vec3(3.2*pow(h,1.7),2.6*pow(h,5.4)+.09*h*h,2.*pow(h,11.));}
// How much of a round hot face this place sees: all of it close by and turned to it, half where it only brushes past.
float sees(vec4 l,vec3 n){if(l.w<=0.)return 0.;vec3 d=l.xyz-w;float t=abs(d.x),off=dot(d.yz,d.yz);
return (1.-t/sqrt(t*t+.055))*clamp(.5+.6*dot(n,normalize(d)),0.,1.)/(1.+off*off*26.);}
// The same of something small, which shines to every side.
float close_(vec4 l,vec3 n){vec3 d=l.xyz-w;float q=dot(d,d);return clamp(.3+.7*dot(n,normalize(d)),0.,1.)/(1.+q*420.+q*q*9000.);}
// By night it's added. By day there's light enough, and it's the colour that comes.
vec3 warmed(vec3 c,float e,float h,float much){e=min(1.,e);vec3 g=hot(h);return mix(c+g*e*much,c*mix(vec3(1),vec3(1.08,.6,.3),min(1.,e*1.5*min(1.,h*2.)))+g*e*much*.28,day);}
void main(){
vec3 color;
if(stuff==4){
// The light around what's hot. Red goes furthest, so that's what's at the edge of it.
vec2 q=o.zy/look.yw;float d=max(0.,(length(q)-1.)*min(look.y,look.w)),h=heat;
vec3 near=exp(-d*vec3(17.,34.,62.)),wide=exp(-d*vec3(7.,13.,26.));
float edge=(1.-smoothstep(fire.w,fire.y,gl_FragCoord.y))*(1.-smoothstep(.34,.61,length(o.yz)))*(tip.z>0.?(1.-smoothstep(tip.z-tip.w,tip.z,gl_FragCoord.x))*smoothstep(0.,tip.w,gl_FragCoord.x)*smoothstep(0.,tip.w,gl_FragCoord.y):1.);
if(day<.5){color=hot(h)*h*(near*vec3(.2,.15,.07)+wide*vec3(.036,.03,.01))*edge*look.z;color=1.-exp(-color*1.4);color=1.055*pow(max(color,vec3(1e-5)),vec3(1./2.4))-.055;color=max(color,0.);
color+=(hash(ivec3(gl_FragCoord.xy,1))-.5)/255.*step(.004,color.r);ink=vec4(color,max(color.r,max(color.g,color.b)));}
else{float a=smoothstep(.1,.75,h)*(exp(-d*52.)*.8+exp(-d*13.)*.2)*edge*look.z;ink=vec4(mix(vec3(1.,.34,.05),vec3(1.,.72,.32),exp(-d*70.)*h),1.)*a;}
return;}
vec3 v=normalize(eye-w),n=normalize(f),axle=turn[0],l=sun*.95+vec3(.12,0,0)-w;
float far=dot(l,l);l=normalize(l);far=min(1.7,.86/far);
float r=length(o.yz),flat_=stuff>4?0.:step(.55,abs(dot(n,axle))),front=stuff==0?step(.55,dot(n,axle)):0.;
vec3 spoke=turn*vec3(0,o.yz/max(r,1e-4)),ring=cross(axle,spoke),plain=n;
vec4 cut=vec4(0);float shade=1.,line=0.;
if(front>.5){
vec2 u=vec2(-o.z,-o.y)/radius*.5+.5;float e=1.3/float(textureSize(mark,0).x);
cut=texture(mark,u);
// By day it's the marker one reads. Once that has burnt off it's the iron.
cut.r*=1.-day*cut.b*(1.-smoothstep(.0,.25,heat));
vec2 slope=vec2(texture(mark,u+vec2(e,0)).r-texture(mark,u-vec2(e,0)).r,texture(mark,u+vec2(0,e)).r-texture(mark,u-vec2(0,e)).r);
line=min(1.,length(slope)*1.6);
n=normalize(n+(1.-day*.5*(1.-step(.02,heat+ember)))*(turn*vec3(0,slope.y,slope.x))*1.3);
// The shadow of the next plate out, and of the bar.
vec3 toward=transpose(turn)*l;vec2 lean=-toward.yz/max(.25,toward.x);
if(over.x>0.)shade*=1.-.86*smoothstep(over.x+.008+over.y*.4,over.x-.006,length(o.yz-lean*over.y));
float along=clamp(dot(o.yz,lean)/max(dot(lean,lean),1e-4),0.,over.z);
shade*=1.-.7*smoothstep(.034,.02,length(o.yz-lean*along))*step(.026,r);
}
// And of a link, on what it lies on.
if(stuff==5&&over.w>0.)shade*=1.-.8*(1.-smoothstep(.004,.03,abs(length(vec2(max(0.,abs(o.x-over.x)-over.z),o.z-over.y))-over.w)))*step(.5,n.y)*(1.-.8*min(1.,lampA.w*1.6));
vec3 h=normalize(l+v);
float dif=max(dot(n,l),0.)*far*shade;
// Turned on a lathe: light runs out from the middle where the rings lie across it.
float across=dot(ring,h),fan=pow(max(0.,1.-across*across),70.)+.35*pow(max(0.,1.-across*across),12.);
if(stuff==0||stuff==5){
float a=noise(o*430.+seed*9.),b=noise(o*210.+seed*5.);
float fade=1.-smoothstep(.25,.9,length(fwidth(o))*430.);
vec3 bump=vec3(noise(o*430.+seed*9.+vec3(.5,0,0)),noise(o*430.+seed*9.+vec3(0,.5,0)),noise(o*430.+seed*9.+vec3(0,0,.5)))-a;
vec3 iron=normalize(n-turn*bump*.42*fade*(1.-day)+(b-.5)*.05*spoke);
float fresnel=pow(1.-max(dot(iron,v),0.),4.);
float seen=room(reflect(-v,iron),l,.42)*(.35+.65*shade);
float glint=pow(max(dot(iron,h),0.),60.)*shade*far;
vec3 dark=vec3(.018,.0182,.0195)*(.4+3.9*dif)+(.045+.42*fresnel)*seen*far*vec3(1.,.975,.94)+glint*vec3(.34,.33,.31)*(1.-.75*flat_)+.002;
dark+=cut.r*(vec3(.035)+.16*seen*far)*shade;
float rings=stuff==5?a*.5+b*.5:noise(vec3(r*2300.,seed,3.))*.6+noise(vec3(r*600.,1.,seed))*.4;
vec3 steel=normalize(n+spoke*(rings-.5)*.12*flat_);
float gloss=room(reflect(-v,steel),l,.3);
vec3 light=vec3(.7,.694,.68)*(.2+.42*dif)+vec3(.4,.396,.385)*gloss*(.5+.5*shade)+flat_*fan*.34*shade*far;
light*=.9+.16*rings;light*=.78+.22*shade;
light=mix(light,vec3(.62,.035,.02)*(.5+.6*dif+.12*rings),cut.g*.95);
color=mix(dark,light,day);
// From the room above, for the ones in the rack. Beside something hot, from there.
float warm=lampB.w<0.?pow(max(0.,dot(iron,normalize(vec3(.34,.93,.12)))),1.5)*(.35+.65*smoothstep(-.02,radius,o.y)):heat>.05?0.:stuff==5?close_(lampA,iron):sees(lampA,iron)+sees(lampB,iron);
if(warm>0.)color=warmed(color,warm,max(lampA.w,abs(lampB.w)),lampB.w<0.?.5:stuff==5?.4:.2);
if(ember>0.){
// Before anything has happened: the faces are black, and it's in the seams that one sees what's inside.
float sunk=half_-abs(o.x),breath=.82+.36*noise(vec3(o.yz*26.,time*.5+seed)),glow=0.;
if(front>.5){glow=1.25*exp(-max(0.,r-.0365)*150.)*step(.034,r)+.9*line*smoothstep(.5,.0,cut.r*day);
if(over.x>0.)glow+=1.3*exp(-max(0.,r-over.x)*120.)*smoothstep(over.x-.006,over.x,r)+.0;}
glow+=(1.-flat_)*1.15*exp(-sunk*430.)*(1.-smoothstep(radius-.02,radius-.05,r));
float k=min(1.,ember)*glow*breath;color=color*(1.-.75*min(1.,k*1.4))+hot(.3+.42*min(1.15,k))*smoothstep(0.,.5,k);}
if(heat>0.){
float cooled=1.-smoothstep(.42,.8,heat),grown=min(1.,heat*2.4),out_=stuff==5?.35:smoothstep(.15,1.02,r/radius);
float crawl=noise(vec3(o.yz*11.,time*.24+seed))*.7+noise(vec3(o.yz*27.,time*.3+seed))*.3;
float flakes=noise(o*96.+seed*3.)+(noise(o*31.+seed)-.5)*.7+(noise(o*290.+seed)-.5)*.5;
float turned=dot(n,l)*shade,form=max(dot(n,v),0.);
float k=heat*(1.09-.17*out_*out_)+.07*(crawl-.5)*heat;
k-=.115*(1.-turned)*grown*(.5+.5*heat)+.05*(1.-form)*heat;
// What stands out gives its heat away on every side.
k-=(cut.r*.17+line*.05)*grown;k-=(1.-flat_)*.035*grown;
k-=cooled*grown*(.17*smoothstep(.72,.95,flakes)+.035*flakes);
// Two that lie against each other keep each other warm.
if(over.x>0.&&front>.5)k+=.12*heat*exp(-max(0.,r-over.x)*60.)*smoothstep(over.x-.01,over.x,r);
// By day a dull red is a dark thing, not a pink one: what light there was on it is gone before it glows.
float veil=mix(smoothstep(.03,.34,heat),smoothstep(0.,.17,heat),day);
color=color*(1.-(.74+.21*day)*veil)+hot(k)*(.72+.3*form)*mix(1.,smoothstep(.02,.2,heat),day);}
}else if(stuff<3){
float rings=stuff==1?noise(vec3(flat_>.5?r*3000.:o.x*2400.,2.,seed)):.5;
vec3 m=n;
if(stuff==2){vec2 k=vec2(o.x*520.,atan(o.z,o.y)*7.4);vec2 q=abs(fract(vec2(k.x+k.y,k.x-k.y)*.5)-.5);float fade=clamp(1.2-fwidth(k.x)*1.1,0.,1.);m=normalize(n+(axle*(q.x-q.y)+ring*(q.x+q.y-.5))*1.1*fade);}
m=normalize(m+(flat_>.5?spoke:axle)*(rings-.5)*.12);
float fresnel=pow(1.-max(dot(m,v),0.),5.),see=room(reflect(-v,m),l,stuff==2?.4:.1);
// A round thing has the lamp on it as one long line.
float line=flat_>.5?fan*.7:pow(max(dot(m,normalize(h-axle*dot(h,axle))),0.),stuff==2?14.:46.)*.8;
color=mix(vec3(.5,.49,.475)*(see*(.55+.45*fresnel)+line*far)+.018,vec3(.74,.735,.72)*(.2+.62*see)+line*.35,day);
color=warmed(color,sees(lampA,m)+sees(lampB,m),max(lampA.w,lampB.w)*.92,.72);
// A rest that's nearly over: it comes in from the end, towards the plates.
if(tip.y>0.&&o.x>tip.x-.03){float k=tip.y*(.5+.5*smoothstep(tip.x,.42,o.x))*smoothstep(tip.x-.03,tip.x+.03,o.x)*(.94+.12*noise(vec3(o.x*60.,time*.6,2.)));
color=color*(1.-(.8+.17*day)*smoothstep(.05,.35,k))+hot(k)*(.7+.35*max(dot(m,v),0.));}
}else{
float see=room(reflect(-v,n),l,.4);
color=mix(vec3(.02,.02,.0215)*(.5+3.*dif)+.05*see*far,vec3(.52,.518,.51)*(.42+.4*dif)+.12*see,day);
// The handle of a hammer: ash, dark from hands.
if(stuff==6)color=mix(vec3(.12,.058,.026)*(.25+2.2*dif)+.03*see*far,vec3(.55,.36,.2)*(.4+.55*dif),day)*(.8+.4*noise(vec3(o.x*30.,o.yz*420.)));
color=warmed(color,stuff==6?close_(lampA,n):sees(lampA,n)+sees(lampB,n),max(lampA.w,lampB.w)*.92,.3);
if(stuff==3&&abs(n.x)>.5)color*=mix(1.,.12,smoothstep(.0098,.0084,length(vec2(o.z-.075,mod(o.y,.05)-.025))));
}
color=1.-exp(-color*1.4);
color=mix(12.92*color,1.055*pow(max(color,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,color));
color+=(hash(ivec3(gl_FragCoord.xy,1))-.5)/255.;
ink=vec4(color,1)*shown*(stuff==3||stuff==5&&look.y>1.?smoothstep(fire.w,fire.w+look.y,gl_FragCoord.y):1.)*(tip.z>0.?1.-smoothstep(tip.z-tip.w,tip.z,gl_FragCoord.x):1.);}`;

const GRIT = 64;
/** Always the same grains: a plate has the scale it had yesterday. */
function grit() {
  const grains = new Uint8Array(GRIT ** 3);
  let state = 7;
  for (let index = 0; index < grains.length; index++) grains[index] = (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) >>> 24;
  return grains;
}

/** The card's own names are numbers. */
const FLOAT = 5126, TRIANGLES = 4, UNSIGNED_SHORT = 5123, ARRAY = 34962, ELEMENTS = 34963, STATIC = 35044, TEXTURE = 3553;

/** Pixels, from the left and from the top. */
export type Box = { x: number; y: number; width: number; height: number };
type Kept = { array: WebGLVertexArrayObject; count: number };
export type Metal = {
  /** There's no card, and the processor does it: a picture costs it a hundred times as much. */
  slow: boolean;
  /** Draws all of it, in a canvas this large. What it stands on goes into the dark above `floor`, so many pixels from the bottom, and what's beside it begins at `wide`: by there it's gone. */
  draw: (scene: Scene, camera: Camera, size: Stage, floor: number, wide?: number) => void;
  /** Something else beside it, in a part of the canvas of its own: what was made to stand there, and the one thing in it that's hot. */
  beside: (laid: readonly Laid[], lamp: { at: Point; heat: number }, camera: Camera, box: Box, size: Stage, time: number) => void;
  /** One plate as it's seen from the front, for the rack, with so many dots to a pixel. And the same one by the light of hot iron over it. */
  portrait: (kg: number, ratio: number, lit?: boolean) => HTMLCanvasElement;
  /** What's written on them, again: with the letters it's meant to have, once those are there. */
  write: () => void;
  /** By day it's bare steel with red on it, by night it's black. */
  dress: (day: boolean, sun: number) => void;
  end: () => void;
};

/** null where there's no card to ask, or it won't. */
export function makeMetal(canvas: HTMLCanvasElement): Metal | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power" });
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
  const at = Object.fromEntries(["lens", "turn", "at", "flip", "eye", "sun", "fire", "look", "over", "mark", "lampA", "lampB", "tip"].map((name) => [name, gl.getUniformLocation(program, name)]));

  const keep = ({ corners, order }: Mesh): Kept => {
    const array = gl.createVertexArray()!;
    gl.bindVertexArray(array);
    gl.bindBuffer(ARRAY, gl.createBuffer());
    gl.bufferData(ARRAY, corners, STATIC);
    gl.bindBuffer(ELEMENTS, gl.createBuffer());
    gl.bufferData(ELEMENTS, order, STATIC);
    [3, 3, 1].forEach((many, index) => {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, many, FLOAT, false, 28, [0, 12, 24][index]);
    });
    return { array, count: order.length };
  };
  const [round, rough] = [ROUND, ROUGH].map((around) => ({ plates: new Map(plates.map((plate) => [plate.kg, keep(plateShape(plate, around))])), sleeve: keep(sleeveShape(SLEEVE, around)) }));
  const [shaft, post, hook] = [shaftShape(), boxShape([-0.115, -0.76, 0.075], [0.07, 1.56, 0.07]), boxShape([-0.115, -0.0245, 0.0], [0.036, 0.018, 0.12])].map(keep);
  const pane = keep(paneShape());
  const marks = new Map(allPlates.map((kg) => [kg, gl.createTexture()!]));
  const write = () => marks.forEach((texture, kg) => {
    gl.bindTexture(TEXTURE, texture);
    gl.texImage2D(TEXTURE, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, markOf(kg));
    gl.generateMipmap(TEXTURE);
    gl.texParameteri(TEXTURE, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  });
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, GRIT, GRIT, GRIT, 0, gl.RED, gl.UNSIGNED_BYTE, grit());
  // It goes on where it ends, on every side, which is what happens if nobody says otherwise.
  for (const way of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, way, gl.LINEAR);
  gl.uniform1i(gl.getUniformLocation(program, "grit"), 1);
  gl.activeTexture(gl.TEXTURE0);
  write();
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);
  let day = 0;

  const put = ({ array, count }: Kept) => {
    gl.bindVertexArray(array);
    gl.drawElements(TRIANGLES, count, UNSIGNED_SHORT, 0);
  };
  const plate = ({ kg, id, at: place, turn, heat, ember = 0, shown = 1, over = [0, 0, 0] }: Cast, time: number, shapes = round) => {
    const { radius, thick } = plateOf(kg);
    gl.uniformMatrix3fv(at.turn, false, turn);
    gl.uniform3f(at.at, ...place);
    gl.uniform4f(at.fire, heat, ember, time, 0);
    gl.uniform4f(at.look, day, radius, kg + (id % 19) * 1.7, shown);
    gl.uniform4f(at.over, ...over, thick / 2);
    gl.bindTexture(TEXTURE, marks.get(kg)!);
    put(shapes.plates.get(kg)!);
  };

  const draw = (scene: Scene, camera: Camera, { width, height }: Stage, floor: number, wide = 0) => {
    const fine = canvas.width / width;
    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, Math.round(width * fine), Math.round(height * fine));
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(at.lens, false, lens(camera, { width, height }));
    gl.uniform3f(at.eye, ...camera.eye);
    const { lift, lean, casts, fire, time, tip = [9, 0], alone } = scene;
    const [sin, cos] = [Math.sin(lean), Math.cos(lean)];
    const tipped = [cos, sin, 0, -sin, cos, 0, 0, 0, 1];
    // The other end is the same thing, the other way round.
    const still = (shape: Kept, flip: number, x: number, turn: Turn, y: number) => {
      gl.uniformMatrix3fv(at.turn, false, turn);
      gl.uniform3f(at.at, x, y, 0);
      gl.uniform1f(at.flip, flip);
      gl.uniform4f(at.fire, 0, 0, time, floor * fine);
      gl.uniform4f(at.look, day, 110 * fine, 5, 1);
      put(shape);
    };
    // What's on each end is one lamp, in the middle of the large plates there: they're what's seen of it.
    const on = fire > 0 ? casts.filter(({ over, at: [x] }) => over && x > -0.6) : [];
    const large = Math.max(0, ...on.map(({ kg }) => plateOf(kg).radius));
    const ends = on.filter(({ kg }) => plateOf(kg).radius > large * 0.85).flatMap(({ kg, at: [x] }) => [x - plateOf(kg).thick / 2, x + plateOf(kg).thick / 2]);
    const [from, to] = ends.length ? [Math.min(...ends), Math.max(...ends)] : [0, 0];
    const near = (from + to) / 2;
    const far = -1.25 - near;
    gl.uniform4f(at.lampA, near, lift, 0, fire);
    gl.uniform4f(at.lampB, far, lift, 0, fire);
    gl.uniform4f(at.tip, ...tip, wide * fine, Math.min(104, width * 0.2) * fine);
    /** Its glow, on a pane that faces the eye. Behind everything, and then a breath of it in front: that's what's too bright to look at. */
    const glow = (much: number, front: boolean) => {
      if (fire <= 0.02) return;
      const { right, up, ahead } = camera;
      gl.uniformMatrix3fv(at.turn, false, [...ahead, ...up, ...right]);
      gl.uniform1f(at.flip, 1);
      gl.depthMask(false);
      if (front) gl.disable(gl.DEPTH_TEST);
      for (const x of front ? [near] : [far, near]) {
        gl.uniform3f(at.at, x - 0.011, lift, 0);
        gl.uniform4f(at.fire, fire, canvas.height - 2 * fine, time, canvas.height - 70 * fine);
        gl.uniform4f(at.look, day, large * Math.hypot(right[1], right[2]) + ((to - from) / 2) * Math.abs(right[0]), much, large);
        put(pane);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
    };
    glow(1, false);
    // The nearest first: what's behind it then needn't be worked out at all.
    gl.uniform1f(at.flip, 1);
    const shapes = (0.225 * camera.zoom * fine) / camera.away < 60 ? rough : round;
    for (const cast of casts) if (cast.shown === undefined) plate(cast, time, shapes);
    if (!alone) still(hook, 1, 0, UPRIGHT, 0);
    still(shaft, 1, 0, tipped, lift);
    still(shapes.sleeve, 1, 0, tipped, lift);
    if (!alone) still(shapes.sleeve, -1, -1.25 * cos, tipped, lift - 1.25 * sin);
    gl.uniform1f(at.flip, 1);
    // Then whatever can be seen through, over what's behind it. The posts go into the dark, and nothing may be cut off by one that's gone.
    for (const cast of casts) if (cast.shown !== undefined) plate(cast, time, shapes);
    if (!alone) for (const [flip, x] of [[-1, -1.25], [1, 0]]) still(post, flip, x, UPRIGHT, 0);
    glow(0.12, true);
  };

  const own = new WeakMap<Mesh, Kept>();
  const beside: Metal["beside"] = (laid, lamp, camera, { x, y, height }, size, time) => {
    const fine = canvas.width / size.width;
    // The card counts from the bottom, and sees the part as a picture of its own.
    const bottom = canvas.height - (y + height) * fine;
    gl.enable(gl.SCISSOR_TEST);
    // A bit lower than it stands, so that its light has nowhere to stop.
    gl.scissor(0, Math.max(0, bottom - 28 * fine), canvas.width, (height + 28) * fine);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(at.lens, false, lens({ ...camera, middle: { x: camera.middle.x + x, y: camera.middle.y + y } }, size));
    gl.uniform3f(at.eye, ...camera.eye);
    gl.uniform1f(at.flip, 1);
    gl.uniform4f(at.lampA, ...lamp.at, lamp.heat);
    gl.uniform4f(at.lampB, 0, 0, 0, 0);
    gl.uniform4f(at.tip, 9, 0, 0, 0);
    gl.enable(gl.CULL_FACE);
    laid.forEach(({ mesh, at: place, turn, heat = 0, under = [0, 0, 0, 0], shown = 1, stands }, index) => {
      if (!own.has(mesh)) own.set(mesh, keep(mesh));
      gl.uniformMatrix3fv(at.turn, false, turn);
      gl.uniform3f(at.at, ...place);
      gl.uniform4f(at.fire, heat, 0, time, bottom);
      gl.uniform4f(at.look, day, stands ? height * 0.3 * fine : 0, 3.7 + index, shown);
      gl.uniform4f(at.over, ...under);
      put(own.get(mesh)!);
    });
    gl.disable(gl.CULL_FACE);
    if (lamp.heat > 0.02) {
      const { right, up, ahead } = camera;
      // It's a small thing, so there's less light round it.
      gl.uniformMatrix3fv(at.turn, false, [...ahead, ...up, ...right].map((each) => each * 0.36));
      gl.uniform3f(at.at, ...lamp.at);
      gl.uniform4f(at.fire, lamp.heat, bottom + height * fine, time, bottom + height * 0.72 * fine);
      gl.uniform4f(at.look, day, 0.13, 0.7, 0.05);
      gl.depthMask(false);
      gl.disable(gl.DEPTH_TEST);
      put(pane);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
    }
    gl.disable(gl.SCISSOR_TEST);
  };

  /** All of the rack in one picture, because taking a picture off the card is what takes the time. */
  let rack: ReturnType<typeof stand> | null = null;
  const stand = (ratio: number) => {
    const [wide, high] = [canvas.width, canvas.height];
    const places = new Map<string, { kg: number; lit: boolean; x: number; y: number; size: number }>();
    let [x, y, row] = [0, 0, 0];
    for (const lit of [false, true])
      for (const kg of allPlates) {
        const size = Math.round(across(kg) * ratio);
        if (x + size > wide && x) [x, y, row] = [0, y + row, 0];
        places.set(`${kg}${lit}`, { kg, lit, x, y, size });
        [x, row] = [x + size, Math.max(row, size)];
      }
    const picture = document.createElement("canvas");
    [picture.width, picture.height] = [Math.max(wide, row), Math.max(high, y + row)];
    if (picture.width !== wide || picture.height !== high) [canvas.width, canvas.height] = [picture.width, picture.height];
    gl.disable(gl.SCISSOR_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(at.eye, 1.6, 0.25, -0.5);
    gl.uniform1f(at.flip, 1);
    gl.uniform4f(at.lampA, 0, 0, 0, 0);
    for (const { kg, lit, x, y, size } of places.values()) {
      // Less than nothing is a lamp overhead.
      gl.uniform4f(at.lampB, 0, 0, 0, lit ? -0.74 : 0);
      // Looked at from straight ahead and far off, so that it's round.
      const camera: Camera = { eye: [7, 0, 0], right: [0, 0, -1], up: [0, 1, 0], ahead: [-1, 0, 0], zoom: (size / 2 / (plateOf(kg).radius * 1.02)) * 7, middle: { x: size / 2, y: size / 2 }, away: 7 };
      gl.viewport(x, canvas.height - y - size, size, size);
      gl.uniformMatrix4fv(at.lens, false, lens(camera, { width: size, height: size }));
      plate({ kg, id: 0, at: [0, 0, 0], turn: UPRIGHT, heat: 0 }, 0);
    }
    picture.getContext("2d")!.drawImage(canvas, 0, 0);
    if (canvas.width !== wide || canvas.height !== high) [canvas.width, canvas.height] = [wide, high];
    return { ratio, picture, places };
  };

  return {
    slow: /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER))),
    draw,
    beside,
    portrait(kg, ratio, lit = false) {
      if (rack?.ratio !== ratio) rack = stand(ratio);
      const { picture, places } = rack;
      const { x, y, size } = places.get(`${kg}${lit}`)!;
      const one = document.createElement("canvas");
      one.width = one.height = size;
      one.getContext("2d")!.drawImage(picture, x, y, size, size, 0, 0, size, size);
      return one;
    },
    write() {
      write();
      rack = null;
    },
    dress(isDay, side) {
      day = Number(isDay);
      rack = null;
      const long = Math.hypot(0.62, 0.72, side * 0.9);
      // It stands where the theme's light does: the eye's left is the wall's far side.
      gl.uniform3f(at.sun, 0.62 / long, 0.72 / long, (-side * 0.9) / long);
    },
    end() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
