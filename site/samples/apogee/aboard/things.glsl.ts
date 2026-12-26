import { HATCH, PORTS } from "./shape.js";
import { PAINT as P } from "./paints.js";

/*
 * Everything near enough to touch. One light far away with a shadow, one lamp
 * in the cabin with another, and whatever the world or the Moon throws back.
 * What a thing is made of is worked out from where on it one looks: nothing's
 * a picture.
 */
export const PARTS = 24;
const head = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
`;
/** The holes in her wall, as the middle of each on a cylinder, and how wide. */
const ports = PORTS.map(({ turn, high, wide }) => `if(port(p,vec4(${Math.sin(turn).toFixed(4)},${Math.cos(turn).toFixed(4)},${high.toFixed(2)},${wide.toFixed(2)})))return true;`).join("");
const holes = `
bool port(vec3 p,vec4 w){float along=dot(p.xz,w.xy);return along>0.&&length(vec2(p.x*w.y-p.z*w.x,p.y-w.z))<w.w;}
bool hole(vec3 p){${ports}
  vec2 d=abs(vec2(p.z,p.y-(${HATCH.y.toFixed(2)})))-vec2(${(HATCH.wide / 2 - 0.2).toFixed(3)},${(HATCH.high / 2 - 0.2).toFixed(3)});
  return p.x>2.&&length(max(d,0.))+min(max(d.x,d.y),0.)<.2;}`;

export const thing = {
  vertex: `${head}
layout(location=0)in vec3 at;layout(location=1)in vec3 way;layout(location=2)in uvec4 kind;
uniform mat4 seen;uniform mat4 B[${PARTS}];uniform mat4 shades[2];uniform vec4 cut;uniform vec4 how;
out vec3 W;flat out vec3 O;out vec3 N;out vec3 L;out vec3 M;out vec4 S;out vec4 R;flat out int paint;
void main(){
  // What a thing has of its own that isn't in its shape comes along in the row of its place that's always nothing.
  mat4 b=B[kind.x];vec3 own=vec3(b[0].w,b[1].w,b[2].w);b[0].w=0.;b[1].w=0.;b[2].w=0.;
  vec3 p=at,n=way;paint=int(kind.y);
  // Where she's cut open, the face of the cut goes wherever the cut is.
  if(paint==${P.cut}){p.z=cut.x;p.x=sign(at.x)*sqrt(max(0.,at.x*at.x-cut.x*cut.x));}
  vec3 raw=paint==${P.cut}||paint==${P.fur}?vec3(float(kind.z)/255.,0.,0.):paint==${P.slime}?vec3(float(kind.z)/255.,own.xy):paint==${P.bolt}?own:way;
  if(paint==${P.sea}){vec2 w=p.xz;float t=how.y;p.y+=.16*sin(w.x*.42+t*1.1)+.11*sin(w.y*.55-t*.9+w.x*.2)+.05*sin(w.x*1.3-w.y*.9+t*2.);
    n=normalize(vec3(-.067*cos(w.x*.42+t*1.1)-.022*cos(w.y*.55-t*.9+w.x*.2)-.065*cos(w.x*1.3-w.y*.9+t*2.),1.,-.06*cos(w.y*.55-t*.9+w.x*.2)+.045*cos(w.x*1.3-w.y*.9+t*2.)));}
  if(paint==${P.flag}){float k=clamp(at.x,0.,1.6),wave=sin(k*5.2+how.y*.0)*.05*k+sin(k*2.6+at.y*2.)*.05*k;p.z+=wave;n=normalize(vec3(-.26*cos(k*5.2)*k,0.,1.)*sign(way.z));}
  vec4 w=b*vec4(p,1.);W=w.xyz;O=b[3].xyz;L=p;N=mat3(b)*n;M=raw;S=shades[0]*w;R=shades[1]*w;
  gl_Position=seen*w;
}`,
  /** The shadow only has to know what lets light through. */
  shadow: `${head}
in vec3 L;flat in int paint;
${holes}
void main(){if((paint==${P.hull}||paint==${P.quilt})&&hole(L))discard;if(paint==${P.cut})discard;}`,
  fragment: `${head}
in vec3 W;flat in vec3 O;in vec3 N;in vec3 L;in vec3 M;in vec4 S;in vec4 R;flat in int paint;
uniform vec3 eye;uniform vec4 light;uniform vec3 warm;uniform vec3 over;uniform vec3 under;uniform vec3 nadir;uniform vec4 cut;uniform vec4 how;
uniform vec3 soil[3];uniform vec4 ground;uniform vec3 leaf;uniform vec3 bloom;
uniform vec3 stripe;uniform vec4 lamp;uniform mat4 home;uniform vec4 room;uniform vec4 heat;uniform vec4 more;uniform vec3 fire;uniform vec4 fog;
uniform sampler2DShadow shade;uniform sampler2DShadow shade2;
out vec4 o;
${holes}
float hash(vec2 p){uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u);return float((q.x^q.y)*1597334673u)/4294967295.;}
float hash3(vec3 p){uvec3 q=uvec3(ivec3(p))*uvec3(1597334673u,3812015801u,2798796415u);return float((q.x^q.y^q.z)*1597334673u)/4294967295.;}
float lump(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+1.),f.x),f.y),f.z);}
float lumps(vec3 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*lump(p);p=p.zxy*2.03+vec3(7.1,3.3,5.7);a*=.5;}return s;}
/* Which way a bumpy thing leans, from how high it is here and next to here. */
vec3 bump(vec3 p,vec3 n,float e,float much){float h=lump(p);return normalize(n-much*(vec3(lump(p+vec3(e,0,0)),lump(p+vec3(0,e,0)),lump(p+vec3(0,0,e)))-h)/e);}
float line(float x,float each,float wide){float f=abs(fract(x/each+.5)-.5)*each,w=fwidth(x);return smoothstep(wide+w,wide-w*.2,f)*min(1.,wide*2./max(w,.0001));}

float shadowed(sampler2DShadow map,vec4 s,vec3 n,vec3 l,float dot_){
  vec3 p=s.xyz*.5+.5;if(any(lessThan(p.xy,vec2(.002)))||any(greaterThan(p.xy,vec2(.998)))||p.z>1.)return 1.;
  float lean=clamp(1.-dot(n,l),0.,1.);p.z-=.0006+.0016*lean;
  float got=0.;
  for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)got+=texture(map,vec3(p.xy+vec2(x,y)*dot_*1.2,p.z));
  return got/9.;
}
/* Four letters, as strokes. */
float stroke(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
float name(vec2 p){
  p.y+=.5;p.x+=1.94;
  float d=min(min(stroke(p,vec2(0,1),vec2(.2,0)),stroke(p,vec2(.2,0),vec2(.4,.72))),min(stroke(p,vec2(.4,.72),vec2(.6,0)),stroke(p,vec2(.6,0),vec2(.8,1))));
  vec2 q=p-vec2(1.24,0.);float bowl=max(abs(length(vec2(max(q.x-.3,0.),q.y-.72))-.28),.0);
  d=min(d,min(stroke(q,vec2(0,0),vec2(0,1)),min(stroke(q,vec2(0,1),vec2(.3,1)),stroke(q,vec2(0,.44),vec2(.3,.44)))));
  if(q.x>.3)d=min(d,bowl);d=min(d,stroke(q,vec2(.24,.44),vec2(.6,0)));
  q=p-vec2(2.28,0.);d=min(d,min(stroke(q,vec2(0,0),vec2(0,1)),min(stroke(q,vec2(0,1),vec2(.52,1)),min(stroke(q,vec2(0,.5),vec2(.44,.5)),stroke(q,vec2(0,0),vec2(.52,0))))));
  q=p-vec2(3.22,0.);return min(d,min(stroke(q,vec2(0,0),vec2(0,1)),min(stroke(q,vec2(0,1),vec2(.6,0)),stroke(q,vec2(.6,0),vec2(.6,1)))));
}
vec3 shine(vec3 n,vec3 v,vec3 l,vec3 f0,float rough){
  vec3 h=normalize(v+l);float a=rough*rough,nh=max(0.,dot(n,h)),lh=max(.12,dot(l,h)),k=nh*nh*(a*a-1.)+1.;
  return f0*min(60.,a*a/(k*k*lh*lh*(a*4.+2.)*3.1416));
}
/* What a thing sees in itself: below there's a world or a Moon, above there's nothing much, and indoors there's the room. */
vec3 around(vec3 d,float rough,float in_){
  float k=dot(d,nadir),soft=mix(.04,.9,rough);
  vec3 out_=mix(over,under*(1.+1.5*exp(-abs(k+more.w)*7.)*(1.-rough)),smoothstep(-soft,soft,k+more.w));
  float top=smoothstep(.35-soft*.6,.75+soft*.5,d.y);
  vec3 inside_=mix(vec3(.20,.165,.13),vec3(1.5,1.28,1.02),top)*room.x;
  inside_+=vec3(.10,.17,.28)*smoothstep(.75,.97,-d.z)*(1.-rough);
  return mix(out_,inside_,in_);
}

void main(){
  vec3 n=normalize(N),v=normalize(eye-W),l=light.xyz;
  if(!gl_FrontFacing)n=-n;
  bool skin=paint==${P.hull}||paint==${P.quilt};
  if(skin&&hole(L))discard;
  vec3 at=(home*vec4(W,1.)).xyz;
  // Her near side, when she's looked into.
  if(more.x>.5&&at.z>cut.x&&at.y>cut.y&&at.y<cut.z&&length(at.xz)>(skin?2.2:paint==${P.panel}?2.95:2.84))discard;
  if(paint==${P.cut}&&(cut.x>cut.w||more.x<.5))discard;
  float round_=length(at.xz)+max(0.,at.y-1.1)*.16;
  float in_=paint==${P.hull}||paint==${P.shield}||paint==${P.ground}?0.:room.w*(1.-smoothstep(3.02,3.16,round_))*step(-2.75,at.y)*step(at.y,3.05);
  vec3 base=vec3(.5),glow=vec3(0);float rough=.6,metal=0.,dust=0.,soft=0.;
  float turn=atan(L.x,L.z);

  if(paint==${P.hull}){
    base=vec3(.80,.79,.75);rough=.34;
    float around_=turn*3.2;
    float seams=max(line(L.y+.42,1.32,.007),line(around_+step(.0,sin(L.y*4.76+1.2))*.6,1.2566*2.,.007)*step(L.y,2.9));
    vec2 rivet=vec2(fract(around_/.1257+.5)-.5,(abs(fract((L.y+.42)/1.32+.5)-.5)*1.32-.055)/.1257);
    float studs=smoothstep(.17,.08,length(rivet))*step(L.y,2.9);
    float sheet_=hash(vec2(floor((around_+step(.0,sin(L.y*4.76+1.2))*.6)/2.5132+20.),floor((L.y+.42)/1.32+20.)));
    base*=(.90+.12*lumps(vec3(around_,L.y,1.)*1.6,4)+.05*sheet_)*(1.-.5*seams)*(1.-.22*studs);
    // A band of her own colour, and one of black, and she's hers.
    float band=smoothstep(.006,-.006,abs(L.y-2.28)-.16);
    base=mix(base,stripe,band);
    base=mix(base,vec3(.045),smoothstep(.006,-.006,abs(L.y-2.02)-.045));
    base=mix(base,vec3(.05),smoothstep(.006,-.006,abs(L.y+2.72)-.1));
    // Her name, between the windows.
    float ink=name(vec2(turn*3.27,L.y-.75)*2.05);base=mix(base,vec3(.05),smoothstep(fwidth(L.y)*1.6,-.004,ink-.105)*step(abs(turn),.5));
    rough+=.12*seams;
    // Coming home leaves its marks, from below.
    base=mix(base,vec3(.06,.045,.035),fire.y*smoothstep(1.2+1.4*lumps(vec3(around_*2.,L.y*.4,3.),3),-2.6,L.y)*.85);
  }else if(paint==${P.stripe}){base=stripe;rough=.36;}
  else if(paint==${P.metal}){base=vec3(.42,.42,.43);metal=1.;rough=.34+.14*lump(L*vec3(9.,60.,9.));}
  else if(paint==${P.foil}){
    // Foil, crumpled by hand: small flat faces, and none like the one beside it.
    vec3 c=L*vec3(5.2,6.4,5.2)+.6*lump(L*3.);vec3 i=floor(c+.5*lump(c*1.7));
    vec3 lean=vec3(hash3(i+11.),hash3(i+23.),hash3(i+37.))-.5;
    n=normalize(n+lean*.62+.35*(vec3(lump(L*13.),lump(L*13.+9.),lump(L*13.+17.))-.5));
    base=vec3(1.,.64,.22);metal=1.;rough=.27;
    float seam=max(line(turn*2.95,1.158,.012),line(L.y+.1,.72,.010));base*=1.-.55*seam;
  }else if(paint==${P.cells}){
    vec2 g=L.xy;float grid=max(line(g.x,.31,.006),line(g.y,.31,.006)),fine=line(g.y,.0517,.0016);
    vec2 i=floor(g/.31);
    base=mix(vec3(.012,.022,.075)*(.7+.7*hash(i+60.)),vec3(.42,.42,.40),max(grid,fine*.28));rough=.22;metal=.25*grid;
    base+=vec3(.02,.05,.16)*pow(1.-max(0.,dot(n,v)),2.);
  }else if(paint==${P.suit}){
    base=vec3(.86,.855,.83);rough=.88;soft=1.;
    // Cloth over air: it gives where it's bent, and has a weave when you're close.
    n=bump(L*vec3(9.,21.,9.)+3.,n,.35,.10);n=bump(L*vec3(26.,34.,26.),n,.5,.05);
    base*=.92+.1*lump(L*vec3(150.,150.,150.));
    base=mix(base,vec3(.42,.39,.35),how.z*.75*smoothstep(-.15,-.62,L.y+.25*lump(L*14.))*step(L.y,.0));
  }else if(paint==${P.rubber}){base=vec3(.085,.088,.095);rough=.62;base=mix(base,vec3(.33,.31,.28),how.z*.7*lump(L*21.));}
  else if(paint==${P.visor}){base=vec3(1.,.70,.30);metal=1.;rough=.055;}
  else if(paint==${P.quilt}){
    // Padding, sewn down in squares.
    vec2 g=vec2(turn*3.02,L.y);vec2 toward=fract(g/.3954+.5)-.5;vec2 f=.1977-abs(toward)*.3954;float d=min(f.x,f.y);
    base=vec3(.80,.745,.65);rough=.9;soft=.7;
    float puff=smoothstep(0.,.05,d);base*=.74+.26*puff;
    vec3 side=normalize(vec3(n.z,0.,-n.x));
    n=normalize(n+(side*sign(toward.x)*exp(-f.x*24.)+vec3(0,1,0)*sign(toward.y)*exp(-f.y*24.))*.42);
    base*=.94+.12*lump(L*vec3(40.));
    base=mix(base,stripe*.8,smoothstep(.004,-.004,abs(L.y+.62)-.035));
  }else if(paint==${P.panel}){base=vec3(.235,.24,.235);rough=.5;base*=1.-.4*max(line(L.x,.5,.004),line(L.y,.42,.004));}
  else if(paint==${P.lamp}){base=vec3(.9);glow=mix(vec3(1.,.80,.52),vec3(1.,.93,.82),room.x)*(.12+3.4*room.x)*1.1;}
  else if(paint==${P.sign}){
    // A screen: lines that go by, and a few lamps under them.
    vec2 g=L.xy;base=vec3(.012,.016,.016);rough=.12;
    float y=g.y*7.+sin(g.x*9.+how.y*1.6)*.5;float trace_=smoothstep(.16,.0,abs(fract(y)-.5)-.02)*step(.38,hash(vec2(floor(g.x*22.+how.y*2.),floor(y)+50.)));
    glow=(stripe*1.6+.05)*trace_*(.15+.85*room.x)*1.3+vec3(.02,.03,.03);
  }else if(paint==${P.cut}){
    // What she's cut through: skin, stuffing, skin.
    base=vec3(.90,.86,.76);rough=.8;float k=M.x;
    base=mix(vec3(.13,.13,.125),base,smoothstep(.13,.16,k)*smoothstep(.87,.84,k));
    base*=1.-.22*step(.5,fract((L.x*sign(L.x)+L.y)*5.5))*step(.16,k)*step(k,.84);
  }else if(paint==${P.brass}){base=vec3(1.,.70,.32);metal=1.;rough=.22+.1*lump(L*30.);}
  else if(paint==${P.leaf}){base=vec3(.11,.27,.06)*(.7+.6*lump(L*20.));rough=.5;soft=.4;}
  else if(paint==${P.flag}){float k=L.x,h=L.y;base=mix(stripe,vec3(.86,.84,.78),step(.0,abs(h)-.13));base=mix(base,vec3(.86,.84,.78),smoothstep(.20,.19,length(vec2(k-.42,h))));base=mix(base,stripe,smoothstep(.115,.105,length(vec2(k-.42,h))));rough=.8;soft=.5;}
  else if(paint==${P.crate}){base=vec3(.50,.34,.18)*(.85+.3*lump(L*vec3(4.,40.,40.)));rough=.75;float strap=max(smoothstep(.045,.04,abs(L.x)),smoothstep(.045,.04,abs(L.z)));base=mix(base,vec3(.80,.78,.72),strap);}
  else if(paint==${P.rock}||paint==${P.ground}||(paint>=${P.pale}&&paint<=${P.print})||paint==${P.soil}){
    dust=1.;rough=1.;
    float far=length(eye-W),close=smoothstep(60.,6.,far);
    float g=lumps(W*vec3(.35,.35,.35)+7.,4);
    base=mix(soil[0],soil[1],smoothstep(.34,.66,g))*(.66+.68*g);
    // Laid down a layer at a time, where it's steep enough to see them.
    if(ground.w>.0){float steep=smoothstep(.12,.45,1.-abs(N.y));float bed=lump(vec3(3.,W.y*1.15+1.2*lump(W*.09),9.));base*=1.+ground.w*steep*(1.1*bed-.62);base=mix(base,base*vec3(1.12,.86,.74),ground.w*steep*step(.5,fract(W.y*.23+.3*lump(W*.05))));}
    vec2 vein_=vec2(0);
    if(ground.x>.0){
      float broad=abs(lumps(vec3(W.x*.085,W.y*.05,W.z*.085)+31.,3)-.44),fine=abs(lumps(vec3(W.x*.27,W.y*.2,W.z*.27)+57.,3)-.44);
      vein_=vec2(smoothstep(.020,.004,broad)+.22*smoothstep(.055,.0,broad),smoothstep(.016,.003,fine))*ground.x;
      base=mix(base,soil[2]*(ground.y>.5?.35:1.),min(1.,vein_.x*.8+vein_.y*.5));
      glow+=soil[2]*ground.y*min(1.,vein_.x*.7+vein_.y*.6)*(.55+.25*sin(how.y*.7+W.x*.22))*smoothstep(150.,30.,far);
    }
    base*=.86+.28*lump(W*31.)*close+.10*lump(W*9.);
    // Small stones and small holes, as many as anyone cares to look at.
    vec3 q=W;n=bump(q*2.1,n,.12,.10);n=bump(q*7.,n,.2,.05*close+.02);n=bump(q*27.,n,.25,.035*close);
    if(paint!=${P.ground}&&paint!=${P.print}){base*=.92+.3*lumps(L*9.,3);n=bump(L*7.,n,.2,.13);n=bump(L*21.,n,.2,.07);}
    if(paint==${P.soil})base=mix(base,vec3(.62,.27,.08),.75);
    if(paint==${P.pale})base=mix(base,vec3(.70,.68,.64),.8);
    if(paint==${P.green})base=mix(base,vec3(.10,.30,.17),.7);
    // Pressed in, and darker for it, with the lines of a sole.
    if(paint==${P.print}){base*=.62+.2*smoothstep(.3,.6,abs(fract(L.x*22.)-.5)*2.);n=normalize(n-(W-O)*3.4);}
    // Ice, or something else that's wet: it takes the light as glass does, a patch at a time.
    if(ground.z>.05&&paint!=${P.soil}){float sheen=ground.z*(.45+.55*smoothstep(.35,.62,lump(W*vec3(.6,.4,.6)+4.)))*(1.-min(1.,vein_.x*.6));dust=1.-smoothstep(.12,.5,sheen);rough=mix(1.,.24,sheen);}
  }else if(paint==${P.chute}){float k=fract((turn/6.2832)*8.);base=mix(vec3(.86,.84,.78),stripe,step(.5,k));base*=.8+.2*smoothstep(.0,.08,abs(fract(k*2.)-.5));rough=.8;soft=1.;}
  else if(paint==${P.bell}){base=vec3(.16,.15,.15)*(1.-.4*line(L.y,.11,.008));metal=.8;rough=.42;glow=vec3(1.,.28,.07)*heat.x*heat.x*2.2*smoothstep(-6.4,-5.2,L.y);}
  else if(paint==${P.red}){base=vec3(.62,.05,.03);rough=.3;}
  else if(paint==${P.cloth}){base=stripe*.9*(.85+.2*lump(L*60.));rough=.95;soft=1.;n=bump(L*8.,n,.3,.12);}
  else if(paint==${P.yellow}){base=vec3(.93,.58,.05);rough=.35;}
  else if(paint==${P.teal}){base=vec3(.03,.36,.40);rough=.32;}
  else if(paint==${P.enamel}){base=vec3(.82,.81,.77);rough=.34;}
  else if(paint==${P.shield}){base=vec3(.085,.06,.045)*(.7+.6*lumps(L*4.,3));rough=.8;glow=vec3(1.,.30,.07)*heat.y*(1.2+1.6*lumps(L*2.4+vec3(0,how.y*3.,0),3));}
  else if(paint==${P.picture}){
    // Somebody small drew this, and it came along.
    vec2 q=L.xy;base=vec3(.93,.92,.88);rough=.9;
    float sky_=step(-.10,q.y);base=mix(vec3(.93,.92,.88),vec3(.55,.76,.90),sky_*(.72+.28*step(.4,fract((q.x+q.y*.4)*26.))));
    float hill=q.y+.10-.03*sin(q.x*16.);base=mix(base,vec3(.25,.60,.24),step(hill,.0)*(.75+.25*step(.45,fract((q.x-q.y*.6)*24.))));
    base=mix(base,vec3(1.,.76,.08),step(length(q-vec2(.15,.13))+.012*sin(atan(q.y-.13,q.x-.15)*9.),.05));
    vec2 r=q-vec2(-.05,.0);float body=max(abs(r.x)-.035*(1.-smoothstep(.04,.13,r.y)),abs(r.y-.02)-.11);
    base=mix(base,vec3(.86,.20,.12),step(body,.0));base=mix(base,vec3(.97),step(length(r-vec2(0.,.045)),.016));
    base=mix(base,vec3(1.,.55,.08),step(abs(r.x)*1.6+abs(r.y+.125)*.8,.036));
  }
  else if(paint==${P.sea}){base=vec3(.012,.05,.065);rough=.10;}
  else if(paint==${P.crystal}){
    // Lit from inside, and most where it's looked at along an edge.
    float nv_=max(0.,dot(n,v));base=vec3(.03,.42,.46);rough=.07;
    float face=dot(n,normalize(vec3(-.45,.75,.5)));
    glow=vec3(.02,.40,.46)*(.45+.55*face)+vec3(.30,1.2,1.15)*pow(max(0.,face),3.)*.75+vec3(.2,.9,.9)*pow(1.-nv_,3.)*.6+vec3(.02,.30,.38)*smoothstep(.2,-.3,L.y)*.5;
  }
  else if(paint==${P.leafy}){base=leaf*(.62+.7*lump(L*vec3(9.,3.,9.)));rough=.55;soft=.7;glow=leaf*ground.y*.12;}
  else if(paint==${P.bloom}){
    float spot=smoothstep(.62,.7,lump(L*7.5+3.));base=mix(bloom,vec3(.9,.88,.8),spot*.7)*(.8+.35*lump(L*3.));rough=.42;soft=.8;
    glow=bloom*ground.y*(.32+.5*spot+.18*sin(how.y*.9+W.x*.3))+bloom*pow(1.-max(0.,dot(n,v)),2.)*.12;
  }
  else if(paint==${P.fur}){
    // Tufts. Light goes a little way into them, and comes out again at the edge.
    float hue=M.x;base=.42+.40*cos(6.2832*(hue-vec3(0.,.333,.667)));base=mix(base,vec3(.95,.90,.82),smoothstep(.12,.26,L.z+.06*lump(L*22.))*smoothstep(.02,.1,L.y)*smoothstep(.34,.24,L.y)*.8);
    base*=.68+.55*lump(L*vec3(74.,38.,74.));rough=1.;soft=1.;n=bump(L*vec3(30.,17.,30.),n,.3,.24);
  }
  else if(paint==${P.slime}){
    // Jelly. Light goes in on one side and comes out of the other, and there are bubbles in it. M: its colour, how lately it was hit, how cold it is.
    vec3 tint_=.5+.5*cos(6.2832*(M.x-vec3(0.,.333,.667)));float nv_=max(0.,dot(n,v));
    base=mix(tint_,vec3(dot(tint_,vec3(.4))),.08)*(.72+.3*smoothstep(-.5,.4,L.y));rough=.16;soft=1.;
    float bubble=smoothstep(.66,.74,lump(L*9.+3.));base=mix(base,vec3(1.),bubble*.22);
    glow=tint_*(.10+.34*pow(1.-nv_,2.)+.16*bubble)+tint_*tint_*.22*smoothstep(.5,-.5,dot(n,l));
    base=mix(base,vec3(.72,.88,.96),M.z*.8);glow=mix(glow,vec3(.10,.24,.30)*(1.+pow(1.-nv_,2.)),M.z);
    glow+=vec3(1.1,1.,.9)*M.y;
  }
  else if(paint==${P.bolt}){
    // Nothing but light: its own colour, and white in the middle. M: its colour, and how strong.
    float nv_=max(0.,dot(n,v));vec3 tint_=.5+.5*cos(6.2832*(M.x-vec3(0.,.333,.667)));
    base=vec3(0.);rough=1.;soft=0.;glow=mix(tint_*tint_*2.1+tint_*.35,vec3(4.),pow(nv_,2.4)*.72)*M.y;
  }
  else if(paint==${P.frost}){base=vec3(.60,.76,.84)*(.85+.3*lump(L*6.));rough=.13;glow=vec3(.05,.13,.17)*(.4+pow(1.-max(0.,dot(n,v)),2.));n=bump(L*5.,n,.2,.1);}

  vec3 f0=mix(vec3(.04),base,metal),flesh=base*(1.-metal);
  float nv=max(.02,dot(n,v)),nl=dot(n,l);
  float lit=shadowed(shade,S,normalize(N),l,1./${2048}.);
  vec3 c=glow;
  // The sun. On dust it lies flat: seen from where it shines from there's hardly a shape to be seen.
  float fall=mix(mix(max(0.,nl),max(0.,(nl+.28)/1.28)*smoothstep(-.28,.1,nl),soft*.6),smoothstep(.0,.05,nl)*max(0.,nl)/(max(0.,nl)*.5+nv*.38+.12)*.80,dust);
  vec3 sun_=warm*lit;
  c+=flesh*sun_*fall+shine(n,v,l,f0,max(rough,.05))*sun_*max(0.,nl)*(1.-dust);
  // The lamps of the cabin.
  if(in_>.0){
    float lit2=shadowed(shade2,R,normalize(N),lamp.xyz,1./1024.);
    vec3 warm_=vec3(1.,.83,.62)*room.x*in_;
    float nl2=mix(max(0.,dot(n,lamp.xyz)),max(0.,(dot(n,lamp.xyz)+.3)/1.3),soft*.7);
    c+=(flesh*nl2+shine(n,v,lamp.xyz,f0,max(rough,.12))*max(0.,dot(n,lamp.xyz))*.8)*warm_*mix(.18,1.,lit2)*1.45;
    // The windows' own light, blue from the world.
    vec3 w=normalize(vec3(0.,.8,-3.)-at);c+=flesh*max(0.,dot(n,w))*under*room.y*in_*.5;
  }
  // Corners are darker. There's only so much room for light in them.
  float wall=3.05-length(at.xz),low=at.y+2.6,top_=2.8-at.y;
  float ao=mix(1.,(.45+.55*smoothstep(0.,.85,wall))*(.42+.58*smoothstep(0.,.9,low))*(.6+.4*smoothstep(0.,.5,top_)),in_);
  if(skin||paint==${P.panel})ao=mix(1.,(.42+.58*smoothstep(0.,.9,low))*(.6+.4*smoothstep(0.,.5,top_)),in_);
  c+=flesh*around(n,1.,in_)*ao*mix(1.,.35,dust);
  vec3 bounce=around(reflect(-v,n),rough,in_);
  float k=pow(1.-nv,5.);vec3 see=f0+(max(vec3(1.-rough),f0)-f0)*k;
  if(paint==${P.foil})bounce=mix(bounce,vec3(dot(bounce,vec3(.4,.4,.2)))*vec3(1.15,1.,.85),.75);
  if(paint==${P.visor})bounce=mix(bounce,vec3(dot(bounce,vec3(.3,.45,.25))),.6);
  c+=bounce*see*mix(1.,ao,.7)*(1.-dust);
  if(soft>.0)c+=base*around(-v*.2+n,1.,in_)*pow(1.-nv,3.)*.35*soft*ao;
  // Whatever burns, below.
  vec3 lit_=vec3(0.,-7.4,0.)-at;float off=dot(lit_,lit_);
  c+=(flesh+f0*.4)*fire.x*vec3(1.,.62,.36)*(max(0.,dot(n,lit_)/sqrt(off))*.75+.12)*(1.-in_)*(dust>.5?26./(off+20.)*1.1:2.2*exp(-max(0.,at.y+6.)*.22));
  c+=(flesh+f0)*heat.y*vec3(1.,.36,.10)*(max(0.,-n.y*.5+.5)*2.2+k*1.4)*(1.-in_);
  if(paint==${P.sea}){
    vec3 r=reflect(-v,n);float f=.02+.98*pow(1.-nv,5.);
    c=base*(under*1.4+warm*.10)+mix(under*1.1,over,smoothstep(-.05,.5,r.y))*f+warm*pow(max(0.,dot(r,l)),220.)*5.*lit;
    float ring=length(W.xz)-3.1-.25*sin(atan(W.z,W.x)*7.+how.y);float foam=smoothstep(.9,.0,abs(ring))*smoothstep(.35,.7,lump(vec3(W.xz*2.6,how.y*.7)));
    c=mix(c,vec3(.75,.80,.82)*(warm*.35+under),foam*.6);
  }
  // Seen from inside, with the wall gone, the last of it fades out where the cut goes through.
  float gone=1.-exp(-pow(length(W-eye)*fog.w,2.));
  c=mix(c,fog.rgb,fog.w>0.?gone:0.);
  c=1.-exp(-c*how.x);
  c=pow(c,vec3(.4545));
  c+=(hash(gl_FragCoord.xy+floor(mod(how.y,4.)*8.))-.5)/220.;
  o=vec4(c,1.);
}`,
};

/** Light, gas and dust: a soft round spot each, in front of whatever's behind it. */
export const spot = {
  vertex: `${head}
layout(location=0)in vec2 corner;layout(location=1)in vec4 at;layout(location=2)in vec4 tone;layout(location=3)in vec2 kind;
uniform mat4 seen;uniform vec3 right;uniform vec3 up;out vec2 Q;out vec4 T;out vec2 K;
void main(){Q=corner;T=tone;K=kind;float c=cos(kind.y),s=sin(kind.y);vec2 q=mat2(c,s,-s,c)*corner;gl_Position=seen*vec4(at.xyz+(right*q.x+up*q.y)*at.w,1.);}`,
  fragment: `${head}
in vec2 Q;in vec4 T;in vec2 K;uniform vec4 how;out vec4 o;
float hash(vec2 p){uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u);return float((q.x^q.y)*1597334673u)/4294967295.;}
float noise(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
  float d=length(Q);if(d>1.)discard;float a;
  if(K.x<.5)a=pow(1.-d,2.)*.6+exp(-d*9.);           // light
  else if(K.x<1.5)a=(1.-d*d)*(1.-d)*(.55+.9*noise(Q*2.4+K.y*7.+20.));  // gas and dust
  else if(K.x<2.5)a=smoothstep(1.,.7,d);            // a grain
  else{a=smoothstep(1.,.86,d)*smoothstep(.62,.80,d);}  // a ring
  vec3 c=1.-exp(-T.rgb*how.x*a);
  // Light adds to what's there. Dust is in front of it.
  float over=K.x>.5&&K.x<2.5?1.:0.;
  c=over>.5?pow(1.-exp(-T.rgb*how.x),vec3(.4545))*T.a*a:pow(c,vec3(.72))*T.a;
  o=vec4(c,over*T.a*a);
}`,
};

/** Fire, on a sheet that stands along it. In nothing it opens like a flower; coming home it's all round. */
export const blaze = {
  vertex: `${head}
uniform mat4 seen;uniform mat4 where;uniform vec4 size;out vec2 Q;out float high;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);Q=vec2(c.x*2.-1.,c.y);vec4 w=where*vec4(Q.x*size.x,-Q.y*size.y+size.z,0.,1.);high=w.y;gl_Position=seen*w;}`,
  fragment: `${head}
in vec2 Q;in float high;uniform vec4 how;uniform vec4 size;uniform vec4 burn;out vec4 o;
float hash(vec2 p){uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u);return float((q.x^q.y)*1597334673u)/4294967295.;}
float noise(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
  float t=how.y;vec3 c;
  if(burn.x>.0){
    float x=Q.x*size.x,d=Q.y*size.y,r=burn.z;
    float w=r*(.95+1.9*pow(d/size.y,.8)),reach=size.y*.42*burn.x;
    float curl=noise(vec2(x*1.3/r,d*.5/r-t*13.))-.5;
    float k=x/w+curl*.10*d/size.y;
    float side=exp(-k*k*2.6),core=exp(-k*k*13.)*exp(-pow(d/(reach*.42),1.3)),fade=exp(-pow(d/reach,1.25)*1.4);
    float edge=exp(-pow((abs(k)-.92)*4.2,2.))*.35;
    float knots=1.+.8*pow(.5+.5*cos(d/(r*1.9)*3.14),4.)*exp(-d/(r*3.2));
    c=(vec3(.34,.34,.62)*(side*.55+edge)*fade+vec3(1.,.74,.44)*core*knots*2.4+vec3(1.,.42,.14)*side*exp(-d/(reach*.45))*.5)*burn.x;
    c*=(.94+.06*noise(vec2(t*21.,3.)))*smoothstep(how.z-.1,how.z+1.5,high);
  }else{
    // The air it can't get out of the way of.
    vec2 p=vec2(Q.x*size.x,-Q.y*size.y+size.z);p.x*=1.;
    float r=burn.z;vec2 q=p-vec2(0.,burn.w+r*.62);
    float a=atan(q.x,-q.y),far=length(q*vec2(1.,1.08));
    float shell=r*1.05,off=far-shell;
    float below=smoothstep(1.9,.2,abs(a));
    float bow=exp(-pow(max(0.,off-.12)*1.5,1.2))*smoothstep(-.25,.08,off)*below;
    float up=p.y-burn.w,x=abs(p.x)-r*(1.02-.018*up);
    float n=noise(vec2(p.x*.8,up*.22-t*9.))*.6+noise(vec2(p.x*1.9,up*.5-t*16.))*.4;
    float wake=smoothstep(-.4,1.2,up)*exp(-max(0.,up)*.105)*exp(-pow((x-.25+(n-.5)*1.1)*(.95-.03*up),2.))*(.4+.9*n);
    c=(vec3(1.,.62,.36)*bow*1.9+vec3(1.,.30,.10)*bow*bow*1.4+mix(vec3(1.,.34,.10),vec3(.75,.35,.75),smoothstep(2.,14.,up))*wake*1.0)*(-burn.x);
    c*=.5*smoothstep(1.,.86,abs(Q.x))*smoothstep(0.,.03,Q.y)*smoothstep(1.,.95,Q.y);
  }
  c=1.-exp(-c*how.x*1.15);
  o=vec4(pow(c,vec3(.75)),0.);
}`,
};

/** Clear things: window glass and water. Only what they catch. */
export const clear = {
  fragment: `${head}
in vec3 W;in vec3 N;in vec3 L;in vec3 M;flat in int paint;
uniform vec3 eye;uniform vec4 light;uniform vec3 over;uniform vec3 under;uniform vec3 nadir;uniform vec4 how;uniform vec4 room;uniform vec4 cut;
out vec4 o;
void main(){
  // The panes on her near side go when the wall does.
  if(paint==${P.glass}&&cut.x<3.2&&L.z>0.)discard;
  vec3 n=normalize(N),v=normalize(eye-W);if(!gl_FrontFacing)n=-n;
  vec3 r=reflect(-v,n);float k=.04+.96*pow(1.-max(0.,dot(n,v)),4.);
  bool water=paint==${P.water};
  vec3 room_=mix(vec3(.10,.09,.08),vec3(1.9,1.7,1.4)*room.x,smoothstep(.45,.6,r.y));
  vec3 it=mix(mix(over,under,smoothstep(-.1,.1,dot(r,nadir))),room_,water?1.:.35*room.w);
  vec3 c=it*k*(water?1.6:1.)+vec3(1.)*pow(max(0.,dot(r,light.xyz)),700.)*8.*(water?.6:1.);
  if(water)c+=vec3(.45,.75,.95)*.30*pow(1.-max(0.,dot(n,v)),1.6)*(.3+room.x)+vec3(1.,.95,.85)*pow(max(0.,dot(r,normalize(vec3(-.4,.8,.5)))),60.)*2.2;
  else{float streak=smoothstep(.10,.0,abs(L.x*.8+L.y*.6-.05))*.05+smoothstep(.05,.0,abs(L.x*.8+L.y*.6-.24))*.04;c+=vec3(.7,.85,1.)*streak*(.3+.7*room.x);}
  c=1.-exp(-c*how.x);
  o=vec4(pow(c,vec3(.6)),water?.10:.05);
}`,
};
