/*
 * One light, one room and what things are made of. The room is worked out and
 * not photographed: a big soft lamp on the sun's side, a sky that's bright by
 * day, a floor. Steel off a lathe sees it drawn out across its grooves, so light
 * stands on it like the hands of a clock.
 *
 * Two pictures are taken first, of nothing but how far away things are: one from
 * the sun, for the shadows, and one from right above, for how much of the sky
 * each place still sees. A shadow is sharp where it starts and soft further out.
 */

/** Some things aren't stiff. The cup gives as the cam goes round in it (1), the hairspring winds (2), and balls run in their race (3). */
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
`;
export const vertex = `${HEAD}
layout(location=0) in vec3 p;layout(location=1) in vec3 n;
uniform mat4 lens,place;uniform int way;uniform vec4 bend,more,stuff;
out vec3 w,f,o,b;invariant gl_Position;
void main(){
vec4 q=vec4(p,1);vec3 m=n;
if(way==2){float a=more.x-bend.x*(1.-p.x),r=bend.z+(bend.w-bend.z)*p.x+bend.y*4.*p.x*(1.-p.x)+p.y;vec2 e=vec2(cos(a),sin(a));q=vec4(e*r,p.z,1);m=vec3(e*n.y,n.z);}
if(way==3){float a=more.x+float(gl_InstanceID)*more.y,r=more.z+bend.x*cos(2.*(a-bend.y));q.xy+=vec2(cos(a),sin(a))*r;}
q=place*q;m=mat3(place)*m;
if(way==1){float a=atan(q.y,q.x),r=length(q.xy),s=bend.x*clamp((p.z-bend.z)/(bend.w-bend.z),0.,1.),t=2.*(a-bend.y);vec2 e=vec2(cos(a),sin(a)),d=vec2(-e.y,e.x);q.xy+=e*s*cos(t)-d*s*.5*sin(t);float l=1.5*s*sin(t)/60.;if(r>55.5)q.xy+=d*(r-60.)*l;float c=cos(l),k=sin(l);m.xy=mat2(c,k,-k,c)*m.xy;}
w=q.xyz;f=m;o=p;b=mat3(place)*(stuff.z>1.5?vec3(0,1,0):vec3(p.xy,0));gl_Position=lens*q;}`;

/** For the pictures of how far things are, which have no colour. */
export const nothing = `${HEAD}void main(){}`;

/** With few, a machine that draws every dot itself looks fewer times for each: the shadows are grainier, and it keeps moving. */
export const fragment = (few: boolean) => `${HEAD}
#define SEEK ${few ? 4 : 8}
#define SUN ${few ? 6 : 16}
#define SKY ${few ? 5 : 12}
#define SEEN ${few ? 3 : 5}
in vec3 w,f,o,b;out vec4 ink;
uniform vec3 eye,sun,color,paper,glint;
uniform vec4 stuff,lamp,look,span;
uniform mat4 sunLens,skyLens;
uniform sampler2DShadow sunNear;uniform sampler2D sunFar,skyFar;
#define metal stuff.x
#define rough stuff.y
#define brush stuff.z
#define coat stuff.w
#define night look.x
#define dim look.y
#define fine look.z
#define kind look.w
float even(){return fract(52.983*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));}
vec2 leaf(int i,float all,float turn){float a=float(i)*2.39996+turn;return vec2(cos(a),sin(a))*sqrt((float(i)+.5)/all);}
float lampAt(vec3 d,vec3 at,float wide,float soft){return smoothstep(wide-soft,wide+soft,dot(d,at));}
// What there is to see in a direction: a floor, a dark line where it ends, walls, and a big soft lamp where the sun is with a thin one across from it.
float room(vec3 d,float r){
vec2 s=normalize(sun.xy+1e-4),h=d.xy/(length(d.xy)+1e-3);
float side=dot(h,s),soft=.06+.5*r,key=lampAt(d,sun,.93-.16*r,.03+.3*r),strip=smoothstep(.9-.5*r,.98,-side)*smoothstep(-.05,.3,d.z)*smoothstep(1.,.7,d.z);
float low=smoothstep(soft,-soft,d.z+.04),line=exp(-pow((d.z-.06)/(.1+.4*r),2.));
float wall=mix(.3,.78,smoothstep(-.9,.9,side))*mix(1.,.6,smoothstep(.3,1.,d.z));
float day=mix(wall,.62+.16*side,low)*(1.-.62*line)+key*1.5+strip*.5;
float dark=mix(wall*.2+.05,.075,low)*(1.-.6*line)+key*1.25+strip*.42;
return mix(day,dark,night);}
// How far in the light it is, from 0 to 1. The further off what's in the way, the softer.
float lit(vec3 at,float turn){
vec3 q=(sunLens*vec4(at,1)).xyz*.5+.5;
if(any(greaterThan(abs(q.xy-.5),vec2(.499))))return 1.;
float near=0.,all=0.;
for(int i=0;i<SEEK;i++){float z=textureLod(sunFar,q.xy+leaf(i,float(SEEK),turn)*span.x*5.5,0.).r;if(z<q.z-.002){near+=z;all+=1.;}}
if(all<.5)return 1.;
float wide=clamp((q.z-near/all)*span.y*.085,.35,5.5)*span.x,sum=0.;
for(int i=0;i<SUN;i++)sum+=texture(sunNear,vec3(q.xy+leaf(i,float(SUN),turn)*wide,q.z-.0016));
return sum/float(SUN);}
float open_(vec3 at,float turn){
vec3 q=(skyLens*vec4(at,1)).xyz*.5+.5;
if(any(greaterThan(abs(q.xy-.5),vec2(.499))))return 1.;
float sum=0.;
for(int i=0;i<SKY;i++){vec2 e=leaf(i,float(SKY),turn);float over=(q.z-textureLod(skyFar,q.xy+e*span.z,0.).r)*span.y;sum+=smoothstep(.6+1.4*length(e),2.6+1.4*length(e),over)*smoothstep(110.,6.,over);}
return 1.-sum/float(SKY);}
void main(){
vec3 n=normalize(f),v=normalize(eye-w);
if(kind<.5&&dot(n,v)<0.)n=-n;
float turn=even()*6.283;
float flat_=dot(n,sun),shade=kind>.5||flat_>0.?lit(w+n*.35,turn):0.,sky=open_(w+n*1.6,turn+1.);
// The table it all stands on isn't there: only what falls on it is.
if(kind>.5){float far=smoothstep(1.7,.8,length(o.xy)),a=((1.-shade)*mix(.2,.5,night)+(1.-sky)*mix(.26,.5,night))*far*(1.-dim);ink=vec4(paper*.12*a*(1.-night),a);return;}
float facing=max(dot(n,v),.02),key=max(flat_,0.)*shade;
float fresnel=pow(1.-facing,5.);
float light=mix(mix(.42,.64,n.z*.5+.5),mix(.05,.13,n.z*.5+.5),night)*mix(.38,1.,sky)+key*mix(.4,.36,night);
vec3 paint=color*light;
// Turned things have grooves round their middle, and planed ones along: what they mirror is spread across them.
vec3 across=vec3(0);float grain=1.;
if(brush>.5&&abs(n.z)>.6){
float r=length(o.xy);across=normalize(b+1e-5);
float g=(brush>1.5?o.y:r)*5.,seen=clamp(1.4-fwidth(g)*1.6,0.,1.);grain=1.+(fract(sin(floor(g)*12.9898)*43758.55)-.5)*.13*seen;}
float mirror=0.;
for(int i=0;i<SEEN;i++){float k=float(i*2)/float(SEEN-1)-1.;vec3 m=normalize(n+across*k*.42);mirror+=room(reflect(-v,m),rough)*(1.-.25*abs(k));}
mirror/=${few ? "2.5" : "4.25"};
if(brush>.5&&abs(n.z)>.6)mirror+=pow(1.-pow(dot(normalize(sun+v),normalize(cross(across,n))),2.),34.)*mix(1.5,1.,night)*mix(.2,1.,shade)*(brush>1.5?.45:1.);
mirror*=grain*mix(.4,1.,sky)*mix(mix(.62,.5,night),1.,shade);
vec3 shine=mix(vec3(.04+.96*fresnel*(1.-rough)),color+(1.-color)*fresnel*.5,metal);
vec3 c=mix(paint,vec3(0),metal)+shine*mirror;
c+=coat*(.035+.7*fresnel)*room(reflect(-v,n),.04)*mix(.5,1.,sky);
// The lamp in the reader's hand.
if(lamp.w>0.){vec3 d=lamp.xyz-w;float far=length(d);d/=far;float falls=lamp.w/(1.+far*far*fine),half_=max(dot(n,normalize(d+v)),0.);
if(brush>.5&&abs(n.z)>.6)half_=max(half_,sqrt(max(0.,1.-pow(dot(normalize(d+v),normalize(cross(across,n)))*.98,2.)))*.985);
c+=glint*falls*(max(dot(n,d),0.)*color*(1.-metal)*.5+shine*pow(half_,mix(180.,14.,rough))*mix(.6,2.2,metal))*mix(.6,1.,sky);}
c=c/(1.+max(max(c.r,max(c.g,c.b))-.92,0.));
c=mix(c,paper,dim);
ink=vec4(pow(max(c,0.),vec3(.4545))+(even()-.5)/255.,1);}`;

/** What's looked at closely, where something stands in front of it: only its shape, in the light. */
export const through = `${HEAD}
in vec3 w,f,o;out vec4 ink;uniform vec3 eye,glint;uniform vec4 look;
void main(){float edge=1.-abs(dot(normalize(f),normalize(eye-w)));float a=look.y*(.1+.34*edge*edge);ink=vec4(glint*a,a);}`;
