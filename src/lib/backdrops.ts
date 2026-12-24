import type { BackdropKind } from "./gl.js";

/** Noise on noise, four times over. */
const CLOUD = "float cloud(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=p*mat2(1.6,1.2,-1.2,1.6)+7.;a*=.5;}return s;}";

/** Curtains of light. */
export const aurora: BackdropKind = {
  tones: ["accent", "highlight", "third"],
  fine: 0.75,
  rate: 30,
  still: "radial-gradient(46% 42% at 24% 100%, var(--bisel-canvas) 88%, transparent), radial-gradient(34% 54% at 66% 104%, var(--bisel-canvas) 88%, transparent), radial-gradient(30% 36% at 98% 98%, var(--bisel-canvas) 86%, transparent), linear-gradient(var(--bisel-canvas) 4%, transparent 52% 62%, var(--bisel-canvas) 82%), repeating-linear-gradient(91deg, color-mix(in oklab, var(--bisel-canvas) 70%, transparent) 0 2px, transparent 7px 13px, color-mix(in oklab, var(--bisel-canvas) 45%, transparent) 17px 19px, transparent 31px), repeating-linear-gradient(89deg, transparent 0 23px, color-mix(in oklab, var(--bisel-canvas) 80%, transparent) 47px 61px, transparent 83px), linear-gradient(90deg, color-mix(in oklab, var(--a) 30%, transparent), color-mix(in oklab, var(--a) 70%, transparent) 16%, color-mix(in oklab, var(--b) 34%, transparent) 34%, color-mix(in oklab, var(--a) 62%, transparent) 52%, color-mix(in oklab, var(--b) 40%, transparent) 72%, color-mix(in oklab, var(--a) 66%, transparent) 88%, color-mix(in oklab, var(--a) 24%, transparent))",
  count: () => 1200,
  put: `vec2 at(float s,float r){float t=time*.022,k=s*2.4+r*7.;
return (vec2(s+.24*noise(vec2(k*1.2+t,r))+.07*noise(vec2(k*3.7-t*2.,r+9.)),.74-.17*r+.26*noise(vec2(k*1.2+t,r+20.))+.05*noise(vec2(k*3.7-t*2.,r+31.)))-vec2(.5,0))*vec2(max(R.x,R.y*.8),R.y)+vec2(.5*R.x,0);}
vec2 put(vec2 c,int i){
float r=float(i/400),e=.004,s=float(i%400)*e-.3,y=c.y*.5+.5,tall=(.16+.6*max(0.,.45+noise(vec2(s*6.5+r*19.,time*.044+r))))*(1.-.2*r);
vec2 a=at(s,r),b=at(s+e,r),m=(a+b)*.5,d=b-a;
float h=max(abs(d.x),1.8/R.z);
v=vec4(s+e*(c.x+.5),y*(tall+.03)-.03,tall,r);
m+=vec2(h*(d.x<0.?-c.x:c.x),d.y*c.x-v.y*R.y);
m.x+=(R.x*.5-m.x)*.3*y*tall;
vec3 w=wave(m);f=vec4(w.z,L.z*exp(-pow((m.x-L.x)/R.x*6.,2.)),min(4.,e*R.x/h),s+e*.5);
return m+w.xy*vec2(30,60);}`,
  ink: `vec4 ink(){float s=v.x*2.4+v.w*7.,u=v.y,
ray=max(0.,.5+.75*noise(vec2(s*19.,time*.14+v.w*3.))+.6*noise(vec2(s*61.,time*.22))+.25*noise(vec2(s*170.,time*.3))),
k=smoothstep(-.03,.012,u)*(1.-smoothstep(v.z*.3,v.z,u))*exp(-max(u,0.)/(v.z*.5))*(.12+ray)*f.z*(1.-abs(v.x-f.w)*250.)*(1.+f.x*2.+f.y)*(1.-.25*v.w),q=smoothstep(.04,.4,u);
return vec4(k*(1.-q),k*q,k*exp(-u*u*2e3),0);}`,
  draw: `vec3 draw(vec2 p){vec4 s=seen(p)*.6;if(!dark)s=1.-exp(-s*1.8);
return lay(lay(lay(P,A,s.r),B,s.g*.7),mix(C,vec3(1),.5),s.b*.16);}`,
};

const SLOPE = `vec2 slope(vec2 p){vec2 s=vec2(0),d=vec2(1,0);float k=.013,a=1.;p+=sin(p.yx*.011+vec2(time*.12,9))*22.;for(float i=0.;i<8.;i++){s+=d*cos(dot(d,p)*k+time*sqrt(k)*7.+i*i)*a;d*=mat2(-.737,-.675,.675,-.737);k*=1.27;a*=.9;}return s+wave(p).xy*2.5;}`;

/*
 * The light is cast and not drawn: some thousands of soft dots, each let fall where the water above it bends it. Where
 * many land together it's bright. Bending a net of cells instead tears it into slivers wherever the light folds over itself.
 */
/** The floor of a pool. */
export const water: BackdropKind = {
  tones: ["accent", "accent", "white"],
  fine: 0.75,
  rate: 30,
  still: "linear-gradient(90deg, color-mix(in oklab, var(--c) 18%, transparent) 1px, transparent 1px) 0 0 / 72px 72px, linear-gradient(color-mix(in oklab, var(--c) 18%, transparent) 1px, transparent 1px) 0 0 / 72px 72px, linear-gradient(160deg, color-mix(in oklab, var(--a) 14%, transparent), color-mix(in oklab, var(--a) 44%, transparent))",
  count: (width, height, scale) => {
    const cell = Math.max(2.25 / scale, Math.sqrt(((width + 120) * (height + 120)) / 6e4));
    return Math.floor((width + 120) / cell) * Math.floor((height + 120) / cell);
  },
  put: `${SLOPE}vec2 put(vec2 c,int i){vec2 b=R.xy+120.;float z=max(2.25/R.z,sqrt(b.x*b.y/6e4));int n=int(b.x/z);vec2 o=vec2(i%n,i/n)*z-60.;v.xy=c;return o+slope(o)*15.+c*z*2.3;}`,
  ink: "vec4 ink(){float k=max(0.,1.-dot(v.xy,v.xy));return vec4(.18*k*k);}",
  draw: `${SLOPE}
vec3 draw(vec2 p){
vec2 s=slope(p),q=p+s*5.,g=abs(fract(q/72.)-.5),h=fract(q/72.);
s*=dark?.9:.5;vec3 k=vec3(seen(q+s).r,seen(q).r,seen(q-s).r);
k=pow(max(k-.5,0.)*.36,vec3(1.35));
float grout=smoothstep(.475,.5,max(g.x,g.y)),deep=clamp(p.y/R.y+p.x/R.x*.4-.2,0.,1.),near=L.z*exp(-dot(p-L.xy,p-L.xy)/5e4);
vec3 tone=mix(A,B,deep*.25),c=lay(P,tone,(dark?.09-.05*deep:.3+.35*deep)*(1.-.08*hash(floor(q/72.))));
c=mix(c,dark?c*.4:P,grout*(dark?.7:.4));
k*=1.+near;return c+(1.-c)*(1.-exp(-(dark?mix(tone,C,.16)*.75:vec3(1.4))*k));}`,
};

/** Folded cloth. */
export const silk: BackdropKind = {
  tones: ["accent", "third", "white"],
  fine: 0.75,
  rate: 30,
  weight: 250,
  still: "linear-gradient(112deg, color-mix(in oklab, var(--a) 8%, transparent) 0%, color-mix(in oklab, var(--a) 34%, transparent) 9%, color-mix(in oklab, var(--a) 6%, transparent) 15%, color-mix(in oklab, var(--a) 12%, transparent) 24%, color-mix(in oklab, var(--a) 42%, transparent) 33%, color-mix(in oklab, var(--a) 4%, transparent) 38%, color-mix(in oklab, var(--a) 26%, transparent) 52%, color-mix(in oklab, var(--a) 8%, transparent) 57%, color-mix(in oklab, var(--a) 38%, transparent) 71%, color-mix(in oklab, var(--a) 5%, transparent) 76%, color-mix(in oklab, var(--a) 16%, transparent) 88%, color-mix(in oklab, var(--a) 36%, transparent) 100%)",
  draw: `float cloth(vec2 q){
float t=time*.02;q+=vec2(noise(q*.9+t),noise(q*.9+vec2(9,-t)))*.27;
vec2 d=q-vec2(-.9,-1.3);float a=atan(d.y,d.x)*21.+noise(q*vec2(.8,.5)+t)*2.2,r=length(d)*.4,m=.6+.6*noise(q*1.1+11.),
b=a*2.7+noise(q*1.7+20.)*3.;
return r*(m*sin(a+.7*sin(a+.6))*.075+(1.1-m)*.022*sin(b+.6*sin(b)))+.03*noise(q*2.+t);}
vec3 draw(vec2 p){
float z=sqrt(R.x*R.y);vec2 q=(p-R.xy*.5)/z,e=vec2(.004,0);
float h=cloth(q)+wave(p).z*.03;vec2 g=vec2(cloth(q+e)-cloth(q-e),cloth(q+e.yx)-cloth(q-e.yx))/e.x*.5-wave(p).xy*.45;
vec2 l=mix(vec2(K.x*.8-.45,-.8),(L.xy-p)/z*4.,L.z*.85*exp(-dot(L.xy-p,L.xy-p)/6e4));l/=sqrt(dot(l,l)+.06);
float k=dot(g,l)/sqrt(.1+dot(g,g)),s=.55*exp(-pow((k-.45)*(k<.45?3.4:1.4),2.)),n=.6*exp(-pow((k-.58)*8.,2.)),d=smoothstep(-.95,.6,k)*(.75+2.6*h);
vec3 tone=mix(A,B,.3*smoothstep(-.1,.9,g.x/sqrt(.1+dot(g,g)))),c=lay(P,tone,dark?.015+.2*d*d:clamp(.78*(1.-d),0.,.8));
return c+(dark?tone*s+mix(tone,C,.45)*n*.7:(1.-c)*(s+n))*clamp(d+.1,0.,1.);}`,
};

/** Pins. */
export const field: BackdropKind = {
  tones: ["accent", "highlight", "ink"],
  fine: 2,
  rate: 60,
  still: "radial-gradient(52% 70% at 22% 24%, color-mix(in oklab, var(--bisel-canvas) 78%, transparent), transparent), radial-gradient(40% 60% at 84% 88%, color-mix(in oklab, var(--bisel-canvas) 72%, transparent), transparent), radial-gradient(1px 5px, color-mix(in oklab, var(--a) 64%, transparent) 70%, transparent) 0 0 / 24px 24px",
  count: (width, height) => (Math.floor(width / 24) + 3) * (Math.floor(height / 24) + 3) * 2,
  put: `vec2 put(vec2 c,int i){
int n=int(R.x/24.)+3,j=i/2;vec2 b=vec2(j%n,j/n)*24.,d=L.xy-b;b.x-=float((j/n)&1)*12.;
float r=length(d)+1.;
vec3 w=wave(b);
vec2 l=vec2(noise(b*.003+time*.09),noise(b*.003+40.-time*.07))*.6+d/r*L.z*min(r/60.,1.)*exp(-r*r/5e4)*1.1;
l=l*max(0.,1.-length(w.xy)*2.5)+w.xy*2.6;l/=max(1.,length(l));
float z=sqrt(1.-dot(l,l)*.98);
vec2 t=l*20.;
if((i&1)<1)t=mix(vec2(K.x*-1.+.25,1.)*8.,-d/r*14.,L.z*exp(-r*r/9e4))*z+t*.8;
float m=length(t);t/=m;
f=vec4(m*.5,i&1,length(l),w.z);v.xy=c*vec2(m*.5+4.,4.);
return b+t*(m*.5+v.x)+vec2(-t.y,t.x)*v.y;}`,
  ink: `vec4 ink(){float g=v.x/f.x*.5+.5,d=length(vec2(max(abs(v.x)-f.x,0.),v.y)),k=clamp((mix(.7,1.5,clamp(g,0.,1.))-d)*R.z+.5,0.,1.);
return f.y>.5?vec4(k,0,k*f.z,k*max(f.w,0.)*4.):vec4(0,clamp(1.6-d,0.,1.)*(1.-g*.7),0,0);}`,
  draw: `vec3 draw(vec2 p){vec4 s=seen(p);vec3 c=mix(P,vec3(0),s.g*.18);
return mix(c,mix(mix(mix(P,C,.32),A,min(1.,s.b*1.4)),B,min(1.,s.a)),s.r);}`,
};

const BAND = `${CLOUD}float band(vec2 q){float g=cloud(q*2.3+3.);return max(0.,exp(-pow((dot(q,vec2(.5,.87))+g*.16)*3.6,2.))*(.62+g*1.1));}`;

/** The night sky, and by day a chart of it. */
export const stars: BackdropKind = {
  tones: ["accent", "third", "ink"],
  fine: 2,
  rate: 30,
  still: "radial-gradient(circle at 23% 31%, color-mix(in oklab, var(--c) 80%, transparent) 1.4px, transparent 1.9px) 0 0 / 367px 311px, radial-gradient(circle at 71% 64%, color-mix(in oklab, var(--c) 70%, transparent) 1px, transparent 1.5px) 0 0 / 229px 271px, radial-gradient(circle at 38% 82%, color-mix(in oklab, var(--c) 56%, transparent) 0.9px, transparent 1.4px) 0 0 / 193px 157px, radial-gradient(circle at 84% 17%, color-mix(in oklab, var(--c) 48%, transparent) 0.8px, transparent 1.3px) 0 0 / 139px 211px, radial-gradient(circle at 52% 47%, color-mix(in oklab, var(--c) 34%, transparent) 0.7px, transparent 1.2px) 0 0 / 113px 89px, radial-gradient(circle at 11% 72%, color-mix(in oklab, var(--c) 30%, transparent) 0.6px, transparent 1.1px) 0 0 / 79px 127px, radial-gradient(circle at 66% 9%, color-mix(in oklab, var(--c) 26%, transparent) 0.6px, transparent 1.1px) 0 0 / 97px 61px, linear-gradient(118deg, transparent 24%, color-mix(in oklab, var(--a) 12%, transparent) 42%, color-mix(in oklab, var(--b) 9%, transparent) 54%, transparent 74%)",
  count: (width, height) => Math.min(4000, (width * height) / 420),
  put: `${BAND}vec2 put(vec2 c,int i){vec2 n=vec2(i,1);float z=hash(n),m=pow(hash(n+n.yy),14.);n.y=5.;
vec2 b=fract(vec2(hash(n),hash(n+vec2(0,1)))+vec2(time*.0005,0)*(.3+z))*(R.xy+60.)-30.;
if(m<.04&&hash(n+vec2(0,2))>.2+band((b-R.xy*.5)/sqrt(R.x*R.y)))return vec2(-99);
b-=(L.xy-R.xy*.5)*L.z*.04*(.1+z*z);
vec3 w=wave(b);b+=w.xy*26.;
float r=dark?.7+m*1.6:.42+pow(m,.7)*3.,t=hash(n+vec2(0,3))>.93?.7+.6*noise(vec2(time*2.3,i)):1.;
f=vec4(mix(C,hash(n+vec2(0,4))>.4?A:B,.5),(.1+z*.4+m*1.6)*t*(1.+max(w.z,0.)*3.));
v=vec4(c*r*6.,r,m);return b+c*r*6.;}`,
  ink: `vec4 ink(){float d=length(v.xy);
return dark?vec4(f.rgb*f.w*(exp(-d*d/v.z/v.z)+v.w*.14*exp(-d*.8)),0):vec4(clamp((v.z-d)*R.z+.5,0.,1.)*min(1.,.35+f.w),clamp((v.z+2.2-d)*R.z+.5,0.,1.)*step(.1,v.w),0,0);}`,
  draw: `${BAND}vec3 draw(vec2 p){vec4 s=seen(p);
vec2 q=(p-R.xy*.5)/sqrt(R.x*R.y)-wave(p).xy*.02;float k=band(q);
vec3 c=lay(P,mix(A,B,clamp(.25+noise(q*3.)*.8,0.,1.)),k*(dark?.055*(1.+cloud(q*9.)):.26));
if(dark)return c+s.rgb;
vec2 o=p-vec2(R.x*.72,-R.y*.55),u=vec2(length(o)/90.,atan(o.x,o.y)*18.),l=clamp((.6-(.5-abs(fract(u)-.5))/fwidth(u)/R.z)*R.z+.4,0.,1.);
c=mix(c,C,max(l.x,l.y)*.16);
return mix(mix(c,P,min(s.g,1.)),C,min(s.r,1.)*.85);}`,
};

/** Heat, and what flies up in it. */
export const ember: BackdropKind = {
  tones: ["warn", "bad", "ink"],
  fine: 2,
  rate: 30,
  still: "radial-gradient(90% 60% at 50% 112%, color-mix(in oklab, var(--a) 50%, transparent), color-mix(in oklab, var(--b) 18%, transparent) 50%, transparent)",
  count: (width) => Math.min(260, width / 5),
  put: `vec2 at(float n,float t){return vec2(hash(vec2(n,1))*R.x+noise(vec2(t*2.2,n))*110.*t+noise(vec2(t*8.,n))*16.,R.y*(1.-t*(.3+.85*hash(vec2(n,7)))));}
vec2 put(vec2 c,int i){float n=float(i),z=step(.96,hash(vec2(n,2))),l=5.+5.*hash(vec2(n,3)),t=time/l+hash(vec2(n,5));n+=floor(t)*331.;t=fract(t);
vec2 b=at(n,t),d=at(n,t+.004)-b;b+=wave(b).xy*50.+(L.xy-R.xy*.5)*L.z*z*.08;
float r=.7+hash(vec2(n,4))*.8+z*4.,h=pow(1.-t,1.2)*(.75+.7*noise(vec2(time*5.,n)))*smoothstep(0.,.04,t);
f=vec4(mix(B,mix(A,vec3(1),h*h*.35),h),h*(1.-z*.75));v.xy=c*3.;
return b+(d/length(d)*c.x*(1.8-z*.8)+vec2(-d.y,d.x)/length(d)*c.y)*r*3.;}`,
  ink: `vec4 ink(){float k=exp(-dot(v.xy,v.xy)*(dark?1.2:.7))*f.w;if(!dark)k=min(1.,k*2.);return vec4(f.rgb*k*(dark?2.4:.9),k);}`,
  draw: `${CLOUD}vec3 coal(vec2 p){vec2 i=floor(p),f=p-i;vec3 m=vec3(9,9,0);for(int k=0;k<9;k++){vec2 o=vec2(k%3,k/3)-1.,d=o+vec2(hash(i+o),hash(i+o+57.))-f;float l=length(d);m.y=min(m.y,max(m.x,l));if(l<m.x)m.xz=vec2(l,p.y+d.y);}return m;}
vec3 draw(vec2 p){vec2 q=p/sqrt(R.x*R.y);float v=p.y/R.y;
vec2 r=vec2(q.x*2.6,q.y*1.2+time*.13);r+=cloud(r*1.4+time*.04)*.5;
float z=cloud(r),y=z-cloud(r+vec2(.09,.03)),g=exp((v-1.)*4.+z*1.3)*(1.+2.*max(wave(p).z,0.))+L.z*.3*exp(-dot(p-L.xy,p-L.xy)/3e4);
vec4 s=seen(p+vec2(z,y)*16.*v);
vec3 c=lay(P,mix(B,A,min(.7,g*.8)),g*(dark?.2:.5)),k=vec3(-9);
if(p.y>R.y-72.)k=coal(vec2(p.x,p.y-R.y)/vec2(40,24)+noise(p/26.)*.25);
if(!dark)c*=1.+y*(.1+.5*v);
c=c*(1.-min(s.a,1.)*(dark?.3:1.))+s.rgb;
float e=k.y-k.x,w=step(-1.8,k.z),hot=(.65+.7*noise(q*5.-time*.15))*exp(-e*8.)*(.35+.65*smoothstep(-1.9,-.6,k.z));
return mix(c,(dark?P*.3:mix(P,C,.3+.6*k.x-.3*e))*(.6+.4*smoothstep(0.,.3,e))+mix(B,A,min(1.,hot*1.4))*hot*1.5,w*smoothstep(.02,.07,e+smoothstep(-1.5,-1.2,k.z)));}`,
};

/** A map that never settles. */
export const topo: BackdropKind = {
  tones: ["accent", "third", "ink"],
  fine: 2,
  rate: 30,
  weight: 250,
  still: "repeating-radial-gradient(80% 90% at 30% 20%, transparent 0 22px, color-mix(in oklab, var(--c) 14%, transparent) 23px 24px)",
  draw: `float high(vec2 p){vec2 q=p/430.;float t=time*.012;return noise(q+t)+.5*noise(q*2.1-t*1.7+5.)+.13*noise(q*5.3+t)+wave(p).z*.25+L.z*.45*exp(-dot(p-L.xy,p-L.xy)/2.4e4);}
vec3 draw(vec2 p){
float h=high(p),e=h*12.;vec2 g=vec2(high(p+vec2(2,0)),high(p+vec2(0,2)))-h;
float m=length(g)*6.+1e-4,a=.5-abs(fract(e)-.5),b=2.5-abs(fract(e/5.)*5.-2.5),
thin=clamp((.4-a/m)*R.z+.5,0.,1.),bold=clamp((.9-b/m)*R.z+.5,0.,1.),s=dot(g,normalize(vec2(K.x*1.4-.7,-.8)))*58.;
vec3 c=lay(P,mix(A,B,smoothstep(-.4,.9,h)),(dark?.05:.16)*smoothstep(-.9,1.1,h));
c*=1.+clamp(s,-1.,1.)*(dark?.5:.07);
c=mix(c,C,thin*(dark?.17:.3));return mix(c,A,bold*(dark?.7:.85));}`,
};

type Drop = { x: number; y: number; r: number; v: number };

/** A window in the rain, misted over. A hand wipes it clear, and it mists over again. */
export const rain: BackdropKind = {
  tones: ["accent", "third", "white"],
  fine: 1.5,
  rate: 60,
  still: "radial-gradient(circle at 30% 40%, color-mix(in oklab, var(--a) 60%, transparent) 3px, transparent 3.5px) 0 0 / 211px 173px, radial-gradient(circle at 74% 66%, color-mix(in oklab, var(--a) 44%, transparent) 1.6px, transparent 2.1px) 0 0 / 137px 109px, radial-gradient(circle at 16% 83%, color-mix(in oklab, var(--a) 34%, transparent) 1px, transparent 1.5px) 0 0 / 61px 71px, linear-gradient(transparent 45%, color-mix(in oklab, var(--a) 26%, transparent) 65%)",
  live: () => {
    let drops: Drop[] = [];
    /** Where the mist is off the glass, dab by dab, behind a drop or a hand: x, y, how wide, and from -1 up to 0, when it has closed again. */
    let clear: number[][] = [];
    let hand: readonly number[] = [0, 0, 0];
    const { random, hypot } = Math;
    const drop = (x: number, y: number, r: number, v = 0) => void drops.push({ x, y, r, v });
    return (seconds, width, height, stirred, lamp) => {
      const want = Math.min(700, (width * height) / 1700);
      const first = !drops.length;
      if (first) seconds = 0.05;
      while (drops.length < want && (first || random() < seconds * 40)) drop(random() * width, random() * height, 1.5 + random() ** 4 * 6.5, first && random() < 0.03 ? 70 : 0);
      for (const { x, y, power } of stirred) for (const each of drops) {
        const near = 1 - hypot(each.x - x, each.y - y) / 260;
        if (near > 0) {
          each.v = 260 * near * power;
          each.r += 2 * near;
        }
      }
      // From where the hand was, unless it has only just come. It takes the drops along, and some of the water runs down from it.
      const [x, y] = lamp;
      const far = hand[2] && hypot(x - hand[0], y - hand[1]);
      for (let at = 0; at < far; at += 9) {
        const dab = [x + ((hand[0] - x) * at) / far, y + ((hand[1] - y) * at) / far, 26, -1];
        clear.push(dab);
        for (const each of drops) if (hypot(each.x - dab[0], each.y - dab[1]) < 24) each.r = 0;
        if (random() < 0.05) drop(dab[0], dab[1] + 28, 8);
      }
      hand = lamp;
      // It has rained for a few seconds before anyone looks.
      for (let times = first ? 90 : 1; times--; ) {
        for (const each of drops) {
          each.r += seconds * 0.05;
          if (each.v || each.r > 7.6) {
            each.v += ((each.r - 4.6) * 60 * random() - each.v) * seconds * 3;
            const step = each.v * seconds;
            each.y += step;
            each.x += Math.sin(each.y * 0.04 + each.r) * step * 0.12;
            each.r -= step * 0.004;
            if (each.y % 3 < step) clear.push([each.x, each.y, each.r * 0.7, -1]);
            if (random() < step / 45) drop(each.x, each.y - each.r * 2.4, 1.1 + random() * 1.8);
            for (const other of drops) if (other !== each && other.r && hypot(other.x - each.x, other.y - each.y) < each.r + other.r * 0.7) {
              each.r = Math.cbrt(each.r ** 3 + other.r ** 3);
              other.r = 0;
            }
            if (each.r < 4.4) each.v = 0;
          }
        }
        drops = drops.filter(({ r, y }) => r > 1 && y < height + 20);
        // Held still it never closes, so there's a limit.
        clear = clear.filter((dab) => (dab[3] += seconds / 6) < 0).slice(-2e3);
      }
      return new Float32Array([...clear, ...drops.map(({ x, y, r }) => [x, y, r, 1])].flat());
    };
  },
  put: "vec2 put(vec2 c,int i){f=a;v.xy=c;return a.xy+c*a.z*1.5;}",
  ink: "vec4 ink(){float k=max(0.,1.-dot(v.xy,v.xy));return f.w>0.?vec4(k*k,0,0,0):vec4(0,-k*f.w*2.5,0,0);}",
  draw: `vec3 view(vec2 p,float b){vec2 q=p/R.y;float hill=.6+.13*noise(vec2(q.x*2.1))+.03*noise(vec2(q.x*9.));
vec3 c=lay(P,A,dark?.13*q.y:.05+.14*q.y);c=mix(c,dark?P*.5:lay(P,A,.62),smoothstep(-b,b,q.y-hill));
for(float i=0.;i<14.;i++){vec2 o=q-vec2(hash(vec2(i,3))*R.x/R.y,.62+.2*hash(vec2(i,4)));float k=hash(vec2(i,9)),r=.004+.006*k+b*.55;k=exp(-dot(o,o)/r/r)*.0004/r/r*(.1+k*k);c+=dark?(i<7.?B:A)*k:(1.-c)*min(k,1.);}return c;}
vec3 draw(vec2 p){vec2 e=vec2(.8,0),l=L.xy-p;vec4 s=seen(p);
vec2 n=vec2(seen(p-e).r-seen(p+e).r,seen(p-e.yx).r-seen(p+e.yx).r)*2.8;
vec3 far=view(p+wave(p).xy*30.,.07),c=mix(mix(P,far,dark?.7:.5)*(1.+.04*noise(p*.8)),view(p,.008),min(1.,s.g)*.9),
d=view(vec2(p.x-n.x*R.y*.6,R.y*(.62-n.y*.55)),.03)*(dark?2.2:1.)*(1.-.5*smoothstep(.4,1.,length(n)));
d+=C*(pow(clamp(dot(n,normalize(vec2(K.x-.5,-1)+l*L.z*.05*exp(-dot(l,l)/4e4))),0.,1.),5.)*.6+smoothstep(.3,.9,n.y)*(dark?.05:.2));
return mix(c,d,smoothstep(.16,.24,s.r));}`,
};

/** A sheet made by hand, in raking light. */
export const paper: BackdropKind = {
  tones: ["accent", "third", "ink"],
  fine: 2,
  rate: 0,
  still: "radial-gradient(circle at 50% 180%, transparent 25px, color-mix(in oklab, var(--a) 60%, transparent) 26px, transparent 27px) 14% 22% / 34px 16px no-repeat, radial-gradient(circle at 160% 40%, transparent 21px, color-mix(in oklab, var(--b) 50%, transparent) 22px, transparent 23px) 71% 13% / 16px 30px no-repeat, radial-gradient(circle at 40% -90%, transparent 29px, color-mix(in oklab, var(--c) 34%, transparent) 30px, transparent 31px) 43% 38% / 30px 18px no-repeat, radial-gradient(circle at -70% 50%, transparent 27px, color-mix(in oklab, var(--a) 44%, transparent) 28px, transparent 29px) 88% 52% / 18px 34px no-repeat, radial-gradient(circle at 60% 200%, transparent 27px, color-mix(in oklab, var(--c) 30%, transparent) 28px, transparent 29px) 27% 69% / 40px 16px no-repeat, radial-gradient(circle at 30% -120%, transparent 30px, color-mix(in oklab, var(--b) 46%, transparent) 31px, transparent 32px) 62% 83% / 36px 15px no-repeat, radial-gradient(circle at 170% 60%, transparent 20px, color-mix(in oklab, var(--c) 28%, transparent) 21px, transparent 22px) 8% 90% / 14px 26px no-repeat, radial-gradient(70% 60% at 30% 0, color-mix(in oklab, var(--bisel-surface) 80%, transparent), transparent), linear-gradient(350deg, color-mix(in oklab, var(--c) 7%, transparent), transparent 55%)",
  count: (width, height) => Math.min(6000, (width * height) / 260),
  put: `vec2 put(vec2 c,int i){vec2 n=vec2(i,1);float a=hash(n)*6.283,l=8.+34.*pow(hash(n+vec2(0,1)),2.),w=.5+hash(n+vec2(0,2))*.9,k=(hash(n+vec2(0,3))-.5)*l*.7;
f=vec4(l,w,k,hash(n+vec2(0,4)));v.xy=c*vec2(l,abs(k)+4.);vec2 d=vec2(cos(a),sin(a));
return vec2(hash(n+vec2(0,5)),hash(n+vec2(0,6)))*R.xy+d*v.x+vec2(-d.y,d.x)*v.y;}`,
  ink: `vec4 ink(){float x=v.x/f.x,y=(v.y-f.z*(x*x-.5))/f.y,k=exp(-y*y)*(1.-smoothstep(.7,1.,abs(x)));return vec4(k*(.4+f.y*.6),k*step(.99,f.w),k*step(f.w,.007),0);}`,
  draw: `${CLOUD}float high(vec2 p){float o=seen(p).r*.5+noise(p*.55)*.35+noise(p*.21+9.)*.5+cloud(p*.035)*1.1;
for(int i=8;i<20&&U[i].w>0.;i++){vec4 w=U[i];float d=length(p-w.xy)-18.-30.*w.w;o-=(4.+5.*w.w)*min(1.,w.z*9.)*exp(-w.z)*(1.-smoothstep(-7.,0.,d)-.35*exp(-d*d/60.));}return o;}
vec3 draw(vec2 p){vec2 e=vec2(.7,0),g=vec2(high(p+e)-high(p-e),high(p+e.yx)-high(p-e.yx))/1.4,d=L.xy-p;vec4 s=seen(p);
float far=length(d),near=L.z*exp(-far*far/9e4);
vec2 l=mix(normalize(vec2(K.x*1.5-.5,-1)),d/(far+30.),min(1.,near*1.6));
float k=clamp(dot(g,l)*-1.,-1.,1.),w=1.+.05*(.5-p.y/R.y)+cloud(p*.004)*.03;
vec3 c=dark?P*(1.5+k*(3.2+near*6.))*w+P*near*2.:min(P*(w+k*(.17+near*.12)+near*.02),1.);
return mix(mix(c,dark?c+A*.12:c*A,min(1.,s.g)*.5),dark?c+B*.12:c*B,min(1.,s.b)*.5);}`,
};

/** A street at night, out of focus, in the rain. */
export const city: BackdropKind = {
  tones: ["warn", "accent", "bad"],
  fine: 2,
  rate: 30,
  still: "radial-gradient(circle at 9% 24%, color-mix(in oklab, var(--a) 42%, transparent) 17px, transparent 18px), radial-gradient(circle at 21% 33%, color-mix(in oklab, var(--a) 36%, transparent) 13px, transparent 14px), radial-gradient(circle at 30% 39%, color-mix(in oklab, var(--a) 30%, transparent) 10px, transparent 11px), radial-gradient(circle at 37% 44%, color-mix(in oklab, var(--a) 26%, transparent) 8px, transparent 9px), radial-gradient(circle at 92% 22%, color-mix(in oklab, var(--a) 42%, transparent) 18px, transparent 19px), radial-gradient(circle at 79% 32%, color-mix(in oklab, var(--a) 36%, transparent) 13px, transparent 14px), radial-gradient(circle at 70% 39%, color-mix(in oklab, var(--a) 30%, transparent) 10px, transparent 11px), radial-gradient(circle at 63% 44%, color-mix(in oklab, var(--a) 26%, transparent) 8px, transparent 9px), radial-gradient(circle at 56% 58%, color-mix(in oklab, var(--c) 44%, transparent) 7px, transparent 8px), radial-gradient(circle at 62% 63%, color-mix(in oklab, var(--c) 48%, transparent) 11px, transparent 12px), radial-gradient(circle at 71% 70%, color-mix(in oklab, var(--c) 44%, transparent) 16px, transparent 17px), radial-gradient(circle at 84% 14%, color-mix(in oklab, var(--b) 26%, transparent) 7px, transparent 8px), radial-gradient(circle at 74% 18%, color-mix(in oklab, var(--b) 22%, transparent) 6px, transparent 7px), linear-gradient(transparent 12%, color-mix(in oklab, var(--b) 26%, transparent) 58%, color-mix(in oklab, var(--b) 16%, transparent))",
  count: () => 130,
  put: `vec2 put(vec2 c,int i){float n=float(i),h=hash(vec2(n,1)),k=hash(vec2(n,2)),z,s=(i&1)<1?-1.:1.,u=R.y;vec2 b=vec2(.42,.56);vec3 t=A;float r=.05,e=.7;
if(i<24){z=1.2+float(i/2)*.75;b+=vec2(s*1.15,-.78)/z;e=1.1;}
else if(i<54){z=fract(h+s*time*.012*(1.+k));z=1.7+8.*z*z;b+=vec2(s*(.28+.16*step(.5,k)),.2+.1*step(.5,k))/z+vec2(float((i/2)&1)*.09/z,0);t=s<0.?mix(A,vec3(1),.6):C;e=1.3;r=.03;}
else{b+=vec2(s*(.16+h*.9),-.03-.42*k*k-.1*h);t=k>.6?B:h>.75?C:mix(A,vec3(1),.3);e=.18+.35*hash(vec2(n,5));r=.02;z=3.+4.*h;}
r=(r*.55+.035/z)*u;e*=(1.-smoothstep(7.,10.,z))*(.9+.1*noise(vec2(time*3.,n)));
f=vec4(t,e);v=vec4(c*1.02,(b-.5)*vec2(1,1.4)*.5);
b=vec2(R.x*.5+(b.x-.5)*u*1.25,b.y*u)+(L.xy-R.xy*.5)*L.z*.02/z;return b+wave(b).xy*20.+c*r*1.02;}`,
  ink: `vec4 ink(){float a=mod(atan(v.y,v.x)+.3,.8976)-.4488,d=length(v.xy),g=mix(d,d*cos(a)/.901,.6),w=fwidth(g);
return vec4(f.rgb*f.w*(1.-smoothstep(1.-w*1.5,1.,g))*(.55+.45*smoothstep(.55,.95,g))*(1.-smoothstep(1.-w*2.,1.05,length(v.xy+v.zw*1.6))),0)*.62;}`,
  draw: `vec3 draw(vec2 p){float d=p.y/R.y-.655,v=d+.655;vec3 s=seen(p).rgb,m=vec3(0);
if(d>0.){for(float i=even();i<12.;i++){float o=i/12.-.5;m+=seen(vec2(p.x+(noise(vec2(p.x*.012+o,p.y*.045/(d+.25)+o*2.-time*.35))+.4*noise(vec2(p.x*.05,p.y*.3+o*9.)))*(5.+46.*d),p.y-d*R.y*(1.9+o*1.5)-o*50.)).rgb;}s+=m*.09*(1.-d*1.4)*smoothstep(0.,.03,d);}
vec3 far=lay(P,mix(A,B,dark?.6:.7),(dark?.07:.9)*exp(-pow((v-.58)*(dark?4.:v<.58?2.4:1.),2.)));
vec2 q=vec2(p.x+p.y*.12,p.y);float x=floor(q.x/3.),h=hash(vec2(x,1)),t=fract(q.y/(260.+200.*h)-time*(1.6+h)+h*7.),rain=smoothstep(.9,1.,t)*step(.55,hash(vec2(x,floor(q.y/(260.+200.*h)-time*(1.6+h)+h*7.))))*(1.-abs(fract(q.x/3.)*2.-1.));
s+=(dark?.25:.4)*rain*(seen(p+vec2(0,-20)).rgb+.05);
float k=max(s.r,max(s.g,s.b))+.01;return dark?far+s:mix(far,sqrt(s/k),1.-exp(-k*1.5));}`,
};
