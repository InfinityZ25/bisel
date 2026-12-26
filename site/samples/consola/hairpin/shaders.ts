/*
 * How it's painted. A thing is in the light or out of it, with hardly
 * anything in between, as if it had been cut from card. By day there's one sun
 * and it throws shades. By night there are headlamps, and a road that's wet enough
 * to give back what stands over it.
 */
import { part } from "./parts.js";
import { stuff, STUFFS } from "./tones.js";

/** What everybody has to know: where it's seen from, where the light is, how far one can see. */
const LIGHT = `
uniform vec3 eye, sun, haze, ridge;
uniform float night, fog, air, shaded, texel;
uniform mat4 shadeView;uniform sampler2DShadow shades;
uniform vec4 lampAt[4], lampTo[4];
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
/** How much of the sun gets there. */
float open(vec3 p,vec3 n){
  if(shaded<.5) return 1.;
  vec3 q=(shadeView*vec4(p+n*texel*1.6,1.)).xyz*.5+.5;
  vec2 e=abs(q.xy-.5)*2.;float side=max(e.x,e.y);
  if(side>=1.||q.z>=1.) return 1.;
  float o=.6/float(textureSize(shades,0).x);
  float s=texture(shades,q+vec3(o,o,0))+texture(shades,q+vec3(-o,o,0))+texture(shades,q+vec3(o,-o,0))+texture(shades,q+vec3(-o,-o,0));
  return mix(s*.25,1.,smoothstep(.8,1.,side));
}
/** What the headlamps throw on it. */
float beams(vec3 p,vec3 n){
  float all=0.;
  for(int i=0;i<4;i++){
    if(lampTo[i].w<=0.) continue;
    vec3 d=p-lampAt[i].xyz;
    float on=dot(d,lampTo[i].xyz);
    if(on<.1||on>120.) continue;
    vec3 off=d-lampTo[i].xyz*on;
    // Wide, and low: what's over the driver's eyes stays dark.
    float wide=length(off*vec3(1.,1.7,1.))/(1.25+on*.36);wide*=wide;
    float k=exp(-wide*.55-wide*wide*.9)*smoothstep(0.,5.,on)*(exp(-on*.019)*.95+.05*smoothstep(120.,60.,on));
    all+=k*lampTo[i].w*(.72+.5*max(0.,dot(n,-normalize(d))));
  }
  return min(all,1.25);
}
vec3 away(vec3 c,vec3 p){float d=length(p-eye);return mix(c,haze,(1.-exp(-pow(d*fog,1.7)))*air);}
`;

export const worldVertex = `
uniform mat4 view;uniform float mirror, time, cheer;
uniform vec3 lit[${STUFFS}], shade[${STUFFS}], beam[${STUFFS}];
layout(location=0) in vec3 at;layout(location=1) in vec3 normal;layout(location=2) in float of;
layout(location=3) in vec4 place;layout(location=4) in vec4 more;
out vec3 P,N;flat out vec3 A,B,C;flat out float own;out float rise;
void main(){
  vec3 p=at,n=normal;int m=int(of+.5);
  // Sails of a mill go round, and those who watch hop.
  if(more.z>0.){float a=more.y*6.+time*more.z;mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));p.yz=r*p.yz;n.yz=r*n.yz;p.y+=35.4;}
  p*=more.x;
  if(more.w>.2) p.y+=max(0.,sin(time*(6.+more.w*3.)+more.y*40.))*.5*cheer;
  else if(more.w>0.) p.y+=sin(time*1.2+more.y*30.)*.16;
  rise=p.y;
  float c=cos(place.w),s=sin(place.w);
  p=vec3(p.x*c-p.z*s,p.y*mirror,p.x*s+p.z*c);
  N=vec3(n.x*c-n.z*s,n.y*mirror,n.x*s+n.z*c);
  P=p+place.xyz;
  float t=.94+.12*more.y;
  A=lit[m]*t;B=shade[m]*t;C=beam[m];
  own=m>=${stuff("pane")}&&m<=${stuff("arrow")}?1.:0.;
  if(m==${stuff("someone")}){vec3 h=.7+.26*cos(6.283*(more.y+vec3(0.,.35,.67)));A*=h;B*=h;C*=h;}
  gl_Position=view*vec4(P,1.);
}`;
export const worldFragment = `${LIGHT}
in vec3 P,N;flat in vec3 A,B,C;flat in float own;in float rise;out vec4 ink;
uniform float mirror;
void main(){
  vec3 n=normalize(N),to=normalize(eye-P);
  if(dot(n,to)<-.3) n=-n;
  float k=smoothstep(-.06,.12,dot(n,sun));
  if(night<.5&&mirror>0.) k*=open(P,n);
  vec3 c=mix(B,A,k)*(.95+.05*n.y);
  if(night>.5){
    // The moon runs along whatever is round.
    c+=ridge*pow(1.-max(0.,dot(n,to)),3.)*.16*smoothstep(-.4,.6,n.y+dot(n,sun));
    c+=C*beams(P,n);
  }
  c=mix(c,mix(B,A,.5+.5*k)+C*beams(P,n)*night*.7,own);
  c=away(c,P);
  ink=vec4(c,1.)*(mirror<0.?exp(-max(0.,rise)*.16):1.);
}`;
/** How far away it is, for the shades. */
export const nothing = `void main(){}`;

export const landVertex = `
uniform mat4 view;layout(location=0) in vec3 at;layout(location=1) in vec3 normal;out vec3 P,N;
void main(){P=at;N=normal;gl_Position=view*vec4(at,1.);}`;
export const landFragment = `${LIGHT}
in vec3 P,N;out vec4 ink;
uniform vec3 field, fieldDark, furrow, meadow, stone, gravel;uniform float sea;
void main(){
  vec3 n=normalize(N);
  vec2 q=mat2(.92,.39,-.39,.92)*P.xz/vec2(58.,41.);
  vec2 i=floor(q),f=fract(q);
  float one=hash(i),two=hash(i+9.7);
  vec3 c=mix(field,fieldDark,step(.45,one)*.62+two*.3);
  // Some are ploughed, one way or the other.
  float g=(two>.5?q.x*58.:q.y*41.)/3.1,w=fwidth(g);
  c=mix(c,furrow,smoothstep(.66-w,.66+w,abs(fract(g)-.5)*2.)*(1.-smoothstep(.25,.7,w))*step(.4,one)*.5);
  // Between two of them it was never mown.
  vec2 e=min(f,1.-f)*vec2(58.,41.);float hem=min(e.x,e.y),h=max(.5,fwidth(hem));
  c=mix(fieldDark*.93,c,smoothstep(.7,.7+h,hem));
  c=mix(c,stone,smoothstep(.86,.72,n.y));
  if(sea>.5) c=mix(gravel,c,smoothstep(1.1,2.2,P.y));
  float k=dot(n,sun);
  if(night<.5) c*=mix(.8,1.,open(P,n))*(.84+.2*smoothstep(-.05,.75,k));
  else c=c*(.8+.4*smoothstep(0.,.9,k))+meadow*beams(P,n)*.95;
  ink=vec4(away(c,P),1.);
}`;

export const waterFragment = `${LIGHT}
in vec3 P,N;out vec4 ink;
uniform vec3 water, waterNear, glitter;uniform float time;
void main(){
  vec3 to=normalize(eye-P);
  float low=pow(1.-max(0.,to.y),3.);
  vec3 c=mix(waterNear,water,low);
  float d=length(P-eye);
  // Short lines that come and go, as many as the eye can hold apart.
  vec2 q=vec2(P.x*.11+P.z*.02,P.z*.42);float row=floor(q.y);
  float s=fract(q.x+hash(vec2(row,3.))*7.+time*.012*(hash(vec2(row,8.))-.5));
  float line=smoothstep(.36,.3,abs(fract(q.y)-.5)*2.+.02)*step(s,.2*hash(vec2(row,floor(q.x))))*(1.-smoothstep(.3,1.1,fwidth(q.y)));
  vec3 half_=normalize(to+sun);
  float path=pow(max(0.,half_.y),night>.5?70.:46.);
  c=mix(c,glitter,line*(night>.5?.1:.42)+path*(.35+.65*line)*(night>.5?.42:.6));
  ink=vec4(away(c,P),1.);
}`;

/** `u` is how far to the right of its middle, `s` how far along it. */
export const roadVertex = `
uniform mat4 view;layout(location=0) in vec3 at;layout(location=1) in vec3 normal;layout(location=2) in vec4 way;
out vec3 P,N;out vec4 W;
void main(){P=at;N=normal;W=way;gl_Position=view*vec4(at,1.);}`;
export const roadFragment = `${LIGHT}
in vec3 P,N;in vec4 W;out vec4 ink;
uniform vec3 road, roadFar, roadLit, seam, paint, kerb, gravel, field, skyLow, skyMid, meadow;
uniform float half_, gloss;uniform sampler2D mirrored;uniform vec2 size,corner,filled;
/** A line this wide, no harder than the picture is fine. */
float line(float d,float wide){float w=fwidth(d)*.75;return 1.-smoothstep(wide-w,wide+w,abs(d));}
void main(){
  vec3 n=normalize(N),to=normalize(eye-P);
  float u=W.x,s=W.y,bend=W.z,a=abs(u);
  float d=length(P-eye);
  float tar=1.-smoothstep(half_-fwidth(u),half_+fwidth(u),a);
  vec3 c=mix(road,roadFar,smoothstep(10.,170.,d)*air);
  // Where everybody drives it's darker, and every so often one day's work ends.
  c*=1.-.075*exp(-pow((u-W.w)/1.5,2.));
  c=mix(c,seam,line(mod(s,38.)-19.,.07)*.8);
  float marks=line(a-half_+.42,.1);
  marks=max(marks,line(u,.075)*step(abs(mod(s,11.)-5.5),2.));
  // The line it all begins at, and a place for each of them before it.
  vec2 q=vec2(u,s)/.72;
  if(s<1.44&&s>=0.&&a<half_-.4) marks=mod(floor(q.x)+floor(q.y),2.);
  c=mix(c,paint,marks*(night>.5?.86:.95));
  // The kerb, where there's something to cut.
  float bent=smoothstep(.0085,.0125,abs(bend));
  float w=fwidth(s)/2.4;
  float two=smoothstep(.25-w,.25+w,abs(fract(s/4.8)-.5));
  vec3 edge=mix(gravel,mix(kerb,paint,two),bent);
  vec3 grass=mix(field,meadow*(night>.5?.3:1.),night>.5?.35:.22);
  float out_=a-half_;
  vec3 beside=mix(edge,grass,smoothstep(.9-fwidth(u),.9+fwidth(u),out_));
  c=mix(beside,c,tar);
  float sunny=open(P,n);
  float b=beams(P,n);
  if(night<.5) c*=mix(.66,1.,sunny)*(.95+.08*dot(n,sun));
  vec3 full=mix(roadLit*mix(1.,1.75,marks),mix(mix(gravel*2.4,mix(kerb,paint,two)*1.25,bent),meadow,smoothstep(.85,.95,out_)),1.-tar);
  c+=full*b*night*(.8+.5*tar);
  // Wet: it gives back the sky, and whatever stands over it, drawn out towards whoever looks.
  float wet=gloss*tar*(.2+.8*pow(1.-max(0.,dot(n,to)),2.6));
  if(wet>.004){
    vec3 r=reflect(-to,n);
    vec3 back_=mix(skyLow,skyMid,smoothstep(0.,.35,r.y));
    vec2 at=(gl_FragCoord.xy-corner)/size;
    float rough=(hash(floor(P.xz*9.))-.5);
    vec4 seen=vec4(0);
    for(int i=0;i<6;i++){float t=(float(i)-1.5+rough)*.011;seen+=texture(mirrored,min(at+vec2(rough*.0016,t),1.)*filled);}
    seen/=6.;
    c=mix(c,back_*.9,wet*.42);
    c=c*(1.-seen.a*wet*.8)+seen.rgb*wet*1.5;
  }
  ink=vec4(away(c,P),1.);
}`;

export const skyVertex = `
out vec2 q;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(q,.99999,1.);}`;
export const skyFragment = `
in vec2 q;out vec4 ink;
uniform vec3 forward, right, up, sun, skyHigh, skyMid, skyLow, sunTone, cloud, cloudShade, hillFar, hillMid, hillNear, ridge, field, fieldDark, water, haze;
uniform float night, air, sea, rough, time;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
/** Hills all the way round, that come back to where they began. */
float crest(float a,float seed){return sin(a*3.+seed)*.5+sin(a*7.+seed*2.3)*.27+sin(a*13.+seed*4.1)*.15+sin(a*29.+seed*1.7)*.06;}
void hill(inout vec3 c,float e,float top,vec3 tone,float edge){
  float w=fwidth(e)*.8;
  float in_=1.-smoothstep(top-w,top+w,e);
  c=mix(c,tone,in_);
  c=mix(c,ridge,in_*smoothstep(top-w*2.6,top-w*1.2,e)*edge);
}
void main(){
  vec3 r=normalize(forward+right*q.x+up*q.y);
  float e=r.y,a=atan(r.z,r.x);
  vec3 c=mix(skyLow,skyMid,smoothstep(-.01,.2,e));
  c=mix(c,skyHigh,smoothstep(.13,.72,e));
  float near=dot(r,sun);
  if(night>.5){
    // Few of them, and they stay where they are.
    vec2 g=vec2(a*42.,e*42.),i=floor(g);
    float one=hash(i);
    vec2 at=vec2(hash(i+3.1),hash(i+7.7))*.7+.15;
    c+=smoothstep(.055,.0,length(fract(g)-at))*step(.86,one)*(one-.8)*3.2*smoothstep(.09,.34,e)*vec3(.9,.93,1.);
    c+=sunTone*(pow(max(0.,near),900.)*.2+pow(max(0.,near),60.)*.075);
    // A bite out of it: it isn't full.
    c=mix(c,sunTone,smoothstep(.99935,.99945,near)*(1.-smoothstep(.9994,.99955,dot(r,normalize(sun+cross(sun,vec3(0,1,0))*.021+vec3(0,.009,0))))));
  } else {
    c=mix(c,sunTone,pow(max(0.,near),7.)*.42);
    c=mix(c,sunTone,smoothstep(.9985,.9988,near));
  }
  // Clouds cut out along the bottom.
  for(int i=0;i<9;i++){
    float k=float(i),big=.055+.06*hash(vec2(k,1.));
    vec2 o=vec2(mod(a-(k*.698+hash(vec2(k,5.))*.4+time*.0012)+3.1416,6.2832)-3.1416,e-(.17+.2*hash(vec2(k,2.))))/big;
    if(abs(o.x)>2.6||abs(o.y)>1.8) continue;
    float puff=min(min(length(o-vec2(-.95,.18))-.55,length(o-vec2(-.1,.5))-.86),min(length(o-vec2(.85,.24))-.64,length(o-vec2(1.5,.06))-.36));
    puff=max(puff,-.12-o.y);
    puff=min(puff,length(vec2(max(0.,abs(o.x-.1)-1.55),o.y+.02))-.14);
    float w=fwidth(o.y)*1.2;
    float in_=1.-smoothstep(-w,w,puff);
    c=mix(c,mix(cloud,cloudShade,smoothstep(.5,-.12,o.y+.18*sin(o.x*2.+k))),in_);
    c=mix(c,ridge,in_*smoothstep(-w*2.4,-w*.6,puff)*step(0.,o.y)*(night>.5?.3:.0));
  }
  // The sea has no hills on it.
  float open_=sea*smoothstep(-.25,.35,sin(a)-.18*cos(a));
  float calm=1.-open_;
  hill(c,e,(.052+.034*crest(a,1.)*rough)*calm-.004*open_,hillFar,.8);
  hill(c,e,(.03+.02*crest(a,4.2)*rough)*calm-.004*open_,hillMid,.55);
  hill(c,e,(.012+.009*crest(a,8.6)*rough)*calm-.004*open_,hillNear,.3);
  vec3 ground=mix(mix(haze,field,.45),fieldDark,smoothstep(0.,-.16,e));
  ground=mix(ground,mix(haze,water,.8),open_);
  float w=fwidth(e);
  c=mix(ground,c,smoothstep(-w,w,e));
  // Eight bits aren't enough for slopes this long.
  c+=(hash(gl_FragCoord.xy)-.5)/255.;
  ink=vec4(c,1.)*air;
}`;

/* The car. What each corner of it is made of comes along with it. */
export const carVertex = `
uniform mat4 view, part;uniform float mirror, ground;
layout(location=0) in vec3 at;layout(location=1) in vec3 normal;layout(location=2) in float of;
out vec3 rest,P,N;flat out int kind;
void main(){
  rest=at;kind=int(of+.5);
  vec4 p=part*vec4(at,1.);vec3 n=mat3(part)*normal;
  if(mirror<0.){p.y=2.*ground-p.y;n.y=-n.y;}
  P=p.xyz;N=n;gl_Position=view*p;
}`;
export const carFragment = `${LIGHT}
in vec3 rest,P,N;flat in int kind;out vec4 ink;
uniform vec3 coat, second, helmet, band, tail, head, skyHigh, skyMid, skyLow, road, charge;
uniform float braking, pushing, mirror, clear, low;
/** What shines in it: the sky, and the road under it. */
vec3 round_(vec3 r){return r.y>0.?mix(skyLow,mix(skyMid,skyHigh,smoothstep(.2,.8,r.y)),smoothstep(0.,.3,r.y)):mix(skyLow,road,smoothstep(0.,-.12,r.y));}
void main(){
  vec3 n=normalize(N),to=normalize(eye-P);
  if(dot(n,to)<0.) n=-n;
  vec3 r=reflect(-to,n);
  float edge=pow(1.-max(0.,dot(n,to)),3.5);
  float k=smoothstep(-.1,.25,dot(n,sun));
  if(night<.5&&mirror>0.) k*=open(P,n);
  float sky=.5+.5*n.y;
  vec3 dark=vec3(night>.5?.034:.1);
  vec3 c;float lit=0.,takes=.4;
  if(kind==${part("tail")}){c=mix(tail*.7,min(vec3(1.),tail*1.25+.12),braking);lit=1.;}
  else if(kind==${part("head")}){c=head;lit=1.;}
  else if(kind==${part("tyre")}){c=dark*(.72+.5*sky+.35*k);takes=.12;}
  else if(kind==${part("band")}) c=band*(night>.5?.5+.4*sky:.75+.3*k);
  else if(kind==${part("rim")}){
    // Five openings in it, so that it's seen to go round.
    float a=atan(rest.y,rest.x),far=length(rest.xy);
    float slot=smoothstep(.62,.7,abs(fract(a/6.2832*5.)-.5)*2.)*smoothstep(.2,.26,far)*smoothstep(.6,.54,far);
    c=mix(vec3(night>.5?.2:.44),dark*.6,slot)*(.55+.6*sky);
  }
  else if(kind==${part("carbon")}){c=dark*(.85+.7*sky+.5*k)+round_(r)*edge*.3;takes=.16;}
  else if(kind==${part("metal")}){c=vec3(night>.5?.2:.56)*(.55+.55*sky+.3*k)+round_(r)*(night>.5?.4:.34);takes=.5;}
  else if(kind==${part("visor")}) c=dark*.6+round_(r)*(.35+.6*edge);
  else {
    vec3 paint=kind==${part("second")}?second:kind==${part("helmet")}?helmet:coat;
    c=paint*(night>.5?.4+.44*sky+.24*k:.62+.2*sky+.3*k)+round_(r)*((night>.5?.12:.07)+.7*edge);
    // Lacquer: what's overhead runs along whatever is round.
    c+=smoothstep(.86,.97,dot(normalize(to+vec3(0.,1.,0.)+sun*.3),n))*(night>.5?.16:.2);
  }
  // While the battery is let out it glows from under itself.
  c+=charge*pushing*smoothstep(low+.29,low+.03,rest.y)*step(float(kind),2.5)*.7;
  c+=vec3(.9,.92,.98)*beams(P,n)*night*takes*(1.-lit);
  c=away(min(c,vec3(1.)),P);
  ink=vec4(c,1.)*(mirror<0.?.95:clear);
}`;

/** What lies on the road round the car: how fast, as far round as it is, and the same in figures. `p` is in metres, to the right and ahead. */
export const dialVertex = `
uniform mat4 view, part;layout(location=0) in vec3 at;out vec2 p;out vec3 P;
void main(){p=at.zx;vec4 w=part*vec4(at,1.);P=w.xyz;gl_Position=view*w;gl_Position.z-=.0006*gl_Position.w;}`;
export const dialFragment = `
in vec2 p;in vec3 P;out vec4 ink;
uniform vec3 dial, dialEdge, figure, charge;uniform float speed, shown, night;
uniform vec4 digits;uniform sampler2D print;
const float T=6.28318;
void lay(inout vec4 o,vec3 c,float a){o=vec4(c*a,a)+o*(1.-a);}
void main(){
  float r=length(p),w=fwidth(r)*.8;
  float a=atan(-p.x,-p.y)/T;a+=a<0.?1.:0.;
  float turn=fwidth(r)/(max(r,.1)*T);
  const float IN=3.86,OUT=4.24,ALL=.8125;
  vec4 o=vec4(0);
  float band=smoothstep(IN-w,IN+w,r)*(1.-smoothstep(OUT-w,OUT+w,r));
  lay(o,dial,band*(night>.5?.82:.5));
  lay(o,dial,(1.-smoothstep(IN-w,IN+w,r))*(night>.5?.3:.1));
  float to=speed*ALL;
  float run=(1.-smoothstep(to-turn,to+turn,a))*band;
  lay(o,mix(figure,charge,.55+.45*smoothstep(to-.3,to,a)),run*(.2+.75*smoothstep(to-.42,to,a)));
  float rim=1.-smoothstep(.014,.014+w*1.4,min(abs(r-IN),abs(r-OUT)));
  lay(o,dialEdge,rim*(night>.5?.75:.95));
  // One for every twenty, and a longer one for every hundred.
  float n=a/ALL*15.,near=abs(n-round(n))/15.*ALL,long_=mod(round(n),5.)<.5?.42:.24;
  float tick=(1.-smoothstep(.0011,.0011+turn*1.4,near))*step(OUT+.13,r)*step(r,OUT+.13+long_)*step(n,15.4);
  lay(o,dialEdge,tick*.95);
  float hand=(1.-smoothstep(.034,.034+w,abs(sin((a-to)*T)*r)))*step(0.,cos((a-to)*T))*smoothstep(IN-.32-w,IN-.32,r)*(1.-smoothstep(OUT+.44,OUT+.44+w,r));
  lay(o,figure,hand);
  // The figures, drawn out as whatever is written on a road is.
  vec2 g=vec2(p.x/.66+1.5-digits.w,(-p.y-2.42)/1.24);
  vec2 gx=dFdx(g),gy=dFdy(g);
  if(g.y>0.&&g.y<1.&&g.x>0.&&g.x<3.){
    int i=int(g.x);float d=i==0?digits.x:i==1?digits.y:digits.z;
    if(d>=0.) lay(o,figure,textureGrad(print,vec2((d+fract(g.x))/11.,g.y),gx/vec2(11.,1.),gy/vec2(11.,1.)).r);
  }
  ink=o*shown*(1.-smoothstep(4.95,5.,r));
}`;

/*
 * Everything that's only light, or only a shade: from one place to another and
 * so wide at each. If both are the same place it's round. `own` is the ground
 * under it, for its picture in the road, and what kind it is: 0 soft, 1 with a
 * core, 2 a ray, 3 lying round on the ground, 4 lying there as a strip, 5 the
 * same with both its ends cut off, so that the next one can go on from there.
 */
export const glowVertex = `
uniform mat4 view;uniform vec2 lens;uniform float mirror;uniform vec3 eye;
layout(location=1) in vec4 a;layout(location=2) in vec4 b;layout(location=3) in vec4 tone;layout(location=4) in vec2 own;
out vec2 q;out vec4 T;flat out int kind;out float d;
void main(){
  int j=gl_VertexID;
  q=vec2(j==1||j==2||j==4?1.:-1.,j==2||j==4||j==5?1.:-1.);
  T=tone;kind=int(own.y+.5);
  vec3 p0=a.xyz,p1=b.xyz;
  if(mirror<0.){p0.y=2.*own.x-p0.y;p1.y=2.*own.x-p1.y;}
  // A little nearer than the ground is, or that would come through it.
  if(kind==3){vec3 p=p0+vec3(q.x,0.,q.y)*a.w;gl_Position=view*vec4(p+normalize(eye-p)*.7,1.);}
  else if(kind>3){
    vec3 on=p1-p0;vec3 side=normalize(vec3(-on.z,0.,on.x)+1e-5);
    gl_Position=view*vec4(mix(p0,p1,q.y*.5+.5)+side*q.x*mix(a.w,b.w,q.y*.5+.5),1.);gl_Position.z-=.0003*gl_Position.w;
  } else {
    vec4 c0=view*vec4(p0,1.),c1=view*vec4(p1,1.);
    if(kind<2) {gl_Position=c0+vec4(q*a.w*lens,0.,0.);gl_Position.z-=.35*c0.w/max(c0.w,1.)*.004;}
    else {
      vec2 on=(c1.xy/max(c1.w,.1)-c0.xy/max(c0.w,.1))/lens;on=normalize(on+1e-6);
      gl_Position=mix(c0,c1,q.y*.5+.5)+vec4(vec2(-on.y,on.x)*q.x*mix(a.w,b.w,q.y*.5+.5)*lens,0.,0.);
      if(min(c0.w,c1.w)<.3) gl_Position=vec4(2.,2.,2.,1.);
    }
  }
  d=gl_Position.w;
}`;
export const glowFragment = `
in vec2 q;in vec4 T;flat in int kind;in float d;out vec4 ink;
uniform float fog, air;
void main(){
  float r=length(q),k;
  if(kind==0) k=max(0.,exp(-r*r*3.6)-.027);
  else if(kind==1) k=smoothstep(.22,.17,r)*1.3+max(0.,exp(-r*r*5.)-.007)*.6;
  else if(kind==2) k=exp(-q.x*q.x*4.)*(1.-smoothstep(.5,1.,abs(q.x)))*(.5-.5*q.y)*(.5-.5*q.y);
  else if(kind==3) k=pow(max(0.,1.-r),1.7);
  else {vec2 e=smoothstep(vec2(1.),vec2(.45,.72),abs(q));k=e.x*(kind==5?1.:e.y);}
  ink=T*k*(kind>3?1.:mix(1.,exp(-pow(d*fog*.7,1.7)),air));
}`;
