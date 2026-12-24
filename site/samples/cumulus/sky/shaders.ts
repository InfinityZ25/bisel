/*
 * The sky as programs for the graphics card. Four of them, one after the other:
 * a block of noise that clouds are cut from, made once; the sky and its clouds,
 * small and soft; the water on the glass; and the window, which is all of it
 * seen through that glass, sharp.
 */

/** Everything they're told, four numbers to a line. */
export const LINES = 24;
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;
uniform vec4 U[${LINES}];
#define SIZE U[0].xy
#define SCALE U[0].z
#define TIME U[0].w
#define SUN U[1]
#define MOON U[2]
#define TOP U[3].rgb
#define MIDDLE U[4].rgb
#define FAR U[5].rgb
#define NEAR U[6].rgb
#define SUNNY U[7].rgb
#define BRIGHT U[8].rgb
#define SHADE U[9].rgb
#define HAZE U[10].rgb
#define NIGHT U[3].a
#define DIRECT U[4].a
#define DAY U[5].a
#define COVER U[6].a
#define VEIL U[7].a
#define THICK U[8].a
#define RAIN U[9].a
#define WHITE U[10].a
#define FOG U[11].x
#define FLASH U[11].y
#define BOLT U[11].z
#define KEEP U[11].w
#define DRIFT U[12].xy
#define LEAN U[12].z
#define WIND U[12].w
#define MIST U[13].x
#define LYING U[13].y
#define TIDE U[13].z
#define LAMP U[13].w
#define SEA U[14].x
#define LOOK U[14].y
#define CHANGE U[14].z
#define GLASS U[14].w
#define BEAM U[15]
#define PART U[16].w
#define ZOOM U[1].w
#define STORM U[17].x
#define EYES U[17].y
#define BULB U[17].zw
const float HORIZON=.27;
float hash(vec2 p){uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u);return float((q.x^q.y)*1597334673u)/4294967295.;}
vec2 hash2(vec2 p){float a=hash(p);return vec2(a,hash(p+vec2(37.,a*977.)));}
float noise(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`;
export const FULL = "#version 300 es\nout vec2 at;void main(){at=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(at*2.-1.,0,1);}";

/** A block that repeats every way: billows in red, and finer curls to eat at their edges in green. */
export const NOISE = `#version 300 es
precision highp float;precision highp int;
uniform float slice;in vec2 at;out vec4 o;
uvec3 mixed(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 dice(vec3 p,float n){return vec3(mixed(uvec3(mod(p,n))))/4294967295.;}
float cells(vec3 p,float n){p*=n;vec3 i=floor(p),f=p-i;float d=1.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z),r=g+dice(i+g,n)-f;d=min(d,dot(r,r));}return 1.-sqrt(d);}
float grad(vec3 p,float n){p*=n;vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);float s=0.;for(int c=0;c<8;c++){vec3 e=vec3(c&1,(c>>1)&1,c>>2),w=mix(1.-u,u,e);s+=w.x*w.y*w.z*dot(dice(i+e,n)*2.-1.,f-e);}return s;}
void main(){vec3 p=vec3(at,slice);
float soft=0.,a=.6;for(float n=3.;n<30.;n*=2.){soft+=a*grad(p,n);a*=.5;}
float puffs=cells(p,4.)*.6+cells(p,8.)*.28+cells(p,16.)*.12;
float curls=cells(p,8.)*.55+cells(p,16.)*.3+cells(p,30.)*.15;
o=vec4(clamp(mix(puffs,soft*1.1+.5,.42)*1.12-.06,0.,1.),curls,0,1);}`;

/** Which way a place in the window looks. The sun's own way comes from where it's drawn, so the two agree. */
const WAYS = `
vec3 way(vec2 q){return normalize(vec3(q.x*.86,q.y*1.02,1.));}
vec2 heights(vec2 uv){return vec2((uv.x-.5)*SIZE.x/SIZE.y,uv.y-HORIZON)*ZOOM;}
vec2 sunAt(){return vec2((SUN.x-.5)*SIZE.x/SIZE.y,SUN.y)*ZOOM;}
vec2 moonAt(){return vec2((MOON.x-.5)*SIZE.x/SIZE.y,MOON.y)*ZOOM;}
`;

/** The air, and the clouds in it, walked through a step at a time. Alpha is how much of what's behind them can be seen. */
export const SKY = `${HEAD}${WAYS}
uniform sampler3D BLOCK;uniform sampler2D BEFORE;in vec2 at;out vec4 o;
const float BASE=.5;
float billow(vec3 p,float fine,float lod){
float h=(p.y-BASE)/THICK;if(h<0.||h>1.)return 0.;
vec3 q=vec3(p.x+DRIFT.x,p.y*1.1,p.z+DRIFT.y);
float lump=textureLod(BLOCK,q*.2,lod-1.5).r*.8+textureLod(BLOCK,q*.063+.31,0.).r*.36;
float need=mix(.8,.36,COVER)+.3*pow(h,1.6)*(1.-.5*smoothstep(.75,1.,COVER));
float d=lump-need;if(d<=0.)return 0.;
if(fine>0.)d-=((1.-textureLod(BLOCK,q*.83+vec3(TIME*.0007,0,0),lod).g)*.34+(1.-textureLod(BLOCK,q*2.3,lod+1.).g)*.17)*mix(1.,.4,smoothstep(0.,.3,d))*.66;
return clamp(d*5.,0.,1.)*smoothstep(0.,.07,h);}
void main(){vec2 uv=at,q=heights(uv);vec2 su=sunAt();
float low=max(q.y,0.);vec3 d=way(vec2(q.x,max(q.y,.012)));vec3 s=way(su);
float side=exp(-abs(q.x-su.x)*1.25)*exp(-low*1.4);
vec3 edge=mix(FAR,NEAR,clamp(side*1.25,0.,1.));
vec3 c=mix(edge,MIDDLE,smoothstep(0.,.36,low));c=mix(c,TOP,smoothstep(.14,.86,low));
float near=max(dot(d,s),0.);
float up=smoothstep(-.14,.02,SUN.y);
c+=max(vec3(0),1.05-c)*mix(SUNNY,vec3(1),.6*smoothstep(.1,.6,SUN.y))*up*(pow(near,7.)*.16+pow(near,42.)*.26+pow(near,420.)*.6)*(1.-.75*smoothstep(.5,1.,COVER))*(1.-.6*FOG);
vec3 ms=way(moonAt());c+=vec3(.36,.45,.7)*NIGHT*MOON.w*smoothstep(-.05,.1,MOON.y)*(pow(max(dot(d,ms),0.),24.)*.05+pow(max(dot(d,ms),0.),260.)*.16);
/* The Milky Way, for eyes that are used to the dark. */
if(NIGHT>.5){vec2 r=vec2(dot(q-vec2(.25,.42),vec2(.8,.6)),dot(q-vec2(.25,.42),vec2(-.6,.8)));
float a=texture(BLOCK,vec3(r*.32,.13)).r,b=texture(BLOCK,vec3(r*.95+a*.12,.57)).r;float wide=r.y+(a-.5)*.16;
float band=exp(-wide*wide*46.)*(.35+1.1*a)*smoothstep(.02,.3,low);float lane=smoothstep(.2,.62,b+.5*exp(-wide*wide*900.));
c+=mix(vec3(.30,.36,.62),vec3(.74,.62,.56),exp(-wide*wide*240.)*.7)*band*mix(1.,.34,lane)*NIGHT*(.018+.13*EYES*EYES)*(1.-.75*MOON.w*smoothstep(-.02,.1,MOON.y));}
float clear=1.;
if(VEIL>.01){vec2 v=d.xz/(d.y+.09)*.62+DRIFT*.16;float a=texture(BLOCK,vec3(v.x*.05,.37,v.y*.21)).r,b=texture(BLOCK,vec3(v.x*.17+a*.2,.71,v.y*.5)).r;
float wisp=smoothstep(.42-.3*VEIL,.95-.1*VEIL,a*.7+b*.42)*VEIL*smoothstep(.0,.16,low);
c=mix(c,mix(BRIGHT,c,.18)+SUNNY*up*pow(near,18.)*.3,wisp*.72);clear*=1.-wisp*.55;}
if(COVER>.02){
vec3 l=normalize(vec3(s.x*1.25,max(s.y,.1)+.42,.16));
float from=BASE/max(d.y,.03),to=min((BASE+THICK)/max(d.y,.03),from+5.5);
float steps=THICK>1.2?26.:20.,len=(to-from)/steps;
float jump=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+KEEP*.61803399);
float t=from+len*jump,see=1.;vec3 sum=vec3(0);float deep=0.;
float gold=pow(near,10.);
for(float i=0.;i<steps;i++){vec3 p=d*t;float lod=log2(max(t,.25)*1.1);float f=billow(p,1.,lod);
if(f>.004){float dark=billow(p+l*.05,1.,lod)*.07+billow(p+l*.15,1.,lod+1.)*.13+billow(p+l*.4,0.,1.)*.3;
float h=clamp((p.y-BASE)/THICK,0.,1.);
float lit=exp(-dark*(6.5+3.*COVER))*.84+.16*exp(-dark*1.5);
lit*=1.-.3*exp(-f*7.);
vec3 body=mix(SHADE,mix(SHADE,MIDDLE,.45),h*.85)+BRIGHT*lit*(1.12+gold*1.1*up);
float a=1.-exp(-f*len*16.);sum+=see*a*body;deep+=see*a*t;see*=1.-a;if(see<.02)break;}
t+=len;}
float solid=1.-see;
if(solid>.004){float far=deep/solid;vec3 body=sum/solid;body=mix(body,mix(edge,HAZE,.5),1.-exp(-max(0.,far-1.6)*.1));
float k=solid*smoothstep(.0,.06,low);c=mix(c,body,k);clear*=1.-k;}}
float lid=max(FOG,min(1.,RAIN*.075));
c=mix(c,HAZE*mix(1.,.94,RAIN*.04),lid*mix(.96,.42+.4*FOG,smoothstep(0.,.75,low)));clear*=1.-lid*.85;
/* Under a storm the lid ends before the horizon does, and there's light there. */
if(STORM>.01){float ragged=low+(noise(vec2(q.x*2.6+DRIFT.x*.6,3.))-.5)*.07+(noise(vec2(q.x*9.+DRIFT.x,9.))-.5)*.018;float gap=smoothstep(.2,.045,ragged)*STORM*(1.-.75*FOG);
c=mix(c,mix(HAZE,vec3(.80,.83,.70),.72)*(.3+1.1*DAY),gap*.86);c*=mix(vec3(1),vec3(.68,.76,.8),STORM*smoothstep(.1,.3,ragged)*(1.-.45*smoothstep(.35,.8,low)));}
c+=vec3(.55,.62,.95)*FLASH*(.22+.8*exp(-pow((q.x-BOLT)*1.3,2.))*exp(-abs(low-.34)*1.7))*(.35+.65*(1.-clear));
vec4 now=vec4(max(c,0.),clear);
o=CHANGE>=1.?now:mix(texture(BEFORE,at),now,CHANGE);}`;

/** Drops, each a square: where its corner goes, and its curve. */
export const DROP = `#version 300 es
precision highp float;uniform vec4 U[${LINES}];layout(location=0) in vec4 a;out vec2 c;flat out float r;
void main(){c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;r=a.z;vec2 p=a.xy+c*vec2(a.z,a.z*a.w)*1.08;p/=U[0].xy;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1);}`;
/** Its slope in red and green, how thick it is in blue. */
export const BEAD = `#version 300 es
precision highp float;in vec2 c;flat in float r;out vec4 o;
void main(){vec2 p=c*1.08;p.x*=1.+.16*p.y;float d=length(p);float e=min(.5,1.4/r);float k=1.-smoothstep(1.-e,1.,d);if(k<=0.)discard;
float h=sqrt(max(0.,1.-d*d));o=vec4(p*(.35+.65*d)*.5+.5,mix(.35,1.,h),1.)*k;}`;
/** The same drops wiping the mist they run through, and a hand that does it on purpose. */
export const WIPE = `#version 300 es
precision highp float;in vec2 c;flat in float r;out vec4 o;void main(){float k=1.-smoothstep(.55,1.,length(c));o=vec4(k);}`;
export const EVEN = `#version 300 es
precision highp float;out vec4 o;void main(){o=vec4(1);}`;

/** The view through the glass. */
export const WINDOW = `${HEAD}${WAYS}
uniform sampler2D SKY,LAND,WAS,WATER,CLEARED,DYE,WASDYE;in vec2 at;out vec4 o;
vec3 moonFace(vec2 p,float r){vec2 f=p/r;float d=length(f);if(d>1.)return vec3(0);
float z=sqrt(1.-d*d),a=MOON.z*6.2831853;vec3 l=vec3(sin(a),0.,-cos(a));float lit=smoothstep(-.06,.2,dot(vec3(f,z),l));
float seas=noise(f*2.1+7.)*.6+noise(f*4.7+3.)*.4;return vec3(.98,.97,.92)*lit*mix(.66,1.05,smoothstep(.36,.66,seas))+vec3(.018,.024,.04);}
vec2 spot(vec2 q){return vec2(.5+(q.x+LOOK)/3.6,(q.y+HORIZON)/.8);}
vec4 landAt(vec2 q,float lod){vec2 t=spot(q);if(t.y>1.)return vec4(0);
float l=max(lod+.4,0.);vec4 a=textureLod(LAND,t,l);return CHANGE<1.&&PART<1.?mix(textureLod(WAS,t,l),a,PART):a;}
/* What a thing is painted with, in the light there is: some from the whole sky, and the sun's on whatever faces it. */
vec3 painted(vec2 q,vec4 v,float lod){
vec2 t=spot(q);float l=max(lod-.6,0.);vec4 d=textureLod(DYE,t,l);if(CHANGE<1.&&PART<1.)d=mix(textureLod(WASDYE,t,l),d,PART);
vec3 pig=d.rgb/max(d.a,.02);pig*=pig;float dist=v.r/v.a,face=v.b/v.a,grey=dot(pig,vec3(.3,.6,.1));
pig=mix(pig,vec3(grey)*vec3(.92,1.,1.1),clamp(.5*dist*dist+.42*smoothstep(.5,1.,COVER)+.3*STORM,0.,.86));
vec3 over=mix(MIDDLE,HAZE,.5)*(1.-.45*STORM);
vec3 k=pig*(over*(.26+.3*face)+SUNNY*DIRECT*(.05+.95*face))*(.2+.8*DAY);
k+=(vec3(.007,.010,.018)+pig*vec3(.5,.62,.95)*(.012+.1*face*MOON.w*smoothstep(0.,.12,MOON.y)*(1.-.85*COVER)))*(1.-DAY)*(1.+1.6*EYES);
return mix(k,(mix(SHADE,BRIGHT,.62)*.86+.02)*(.75+.4*face),clamp(LYING,0.,1.)*smoothstep(.16,.62,face)*.94);}
vec3 scene(vec2 uv,float lod){
vec2 q=heights(uv);vec4 s=textureLod(SKY,uv,lod);vec3 c=s.rgb;float clear=s.a*s.a;
float sharp=1.-smoothstep(1.,3.5,lod);
if(q.y>-.01&&sharp>0.){
if(NIGHT>.02){vec2 g=q*31.;vec2 i=floor(g),f=g-i;vec2 h=hash2(i+11.);float b=hash(i+51.);float e=length(f-.2-.6*h);
float star=smoothstep(.034+.062*b*b*b,0.,e)*step(.7,b)*(.16+1.1*pow(b,12.))*(1.+.35*sin(TIME*(1.2+3.*h.x)+h.y*6.3));
if(EYES>.02){g=q*63.+5.;i=floor(g);f=g-i;h=hash2(i+23.);b=hash(i+87.);star+=smoothstep(.075,0.,length(f-.2-.6*h))*step(.52,b)*(.1+.34*b*b)*EYES;}
c+=vec3(.9,.95,1.1)*star*(1.+.9*EYES)*NIGHT*NIGHT*clear*smoothstep(.02,.3,q.y)*sharp;}
vec2 sp=q-sunAt();float sd=length(sp);float up=smoothstep(-.06,.0,SUN.y);
c+=SUNNY*up*clear*sharp*(.12+.88*smoothstep(0.,.42,DIRECT))*(smoothstep(.036,.029,sd)*2.6+.2*exp(-sd*26.));
vec2 mp=q-moonAt();vec3 m=moonFace(mp,.05);float over=smoothstep(.0505,.0485,length(mp));
float shown=clear*sharp*(.35+.65*NIGHT);c=mix(c,mix(c,m*1.12/(1.+.55*EYES),step(.001,dot(m,vec3(1)))),over*shown*mix(clamp(dot(m,vec3(.7)),0.,1.),1.,NIGHT));}
if(FLASH>.01){float x=BOLT,a=.16;for(int i=0;i<5;i++){x+=(noise(vec2(q.y*(5.*pow(2.1,float(i)))+BOLT*40.,float(i)*7.+BOLT*13.))-.5)*a;a*=.52;}
float d=abs(q.x-x),on=smoothstep(-.005,.02,q.y)*smoothstep(.62,.36,q.y);c+=vec3(.86,.9,1.)*on*FLASH*FLASH*(smoothstep(.0055,.0,d)*1.7*sharp+.0035/(d+.012))*(1.-FOG*.7);}
if(q.y<.0&&SEA>.0){
float depth=-q.y/HORIZON,far=1./(depth+.045);
vec2 w=vec2(q.x*far*2.6,far*3.4);float chop=.5+WIND*.018;
float r1=noise(w*vec2(2.1,1.)+vec2(TIME*.24*chop,TIME*.55*chop)),r2=noise(w*vec2(5.3,2.3)+vec2(-TIME*.35*chop,TIME*.8*chop));
float rip=(r1-.5)*.65+(r2-.5)*.45;
vec2 m=vec2(uv.x+rip*.018*(.3+depth),HORIZON-q.y/ZOOM*.85+.012+abs(rip)*.09*(.25+depth));
vec3 mir=textureLod(SKY,m,max(lod,1.2)).rgb;
/* What stands on the shore stands in the water too, upside down, and the sea breaks it up. */
float still=smoothstep(64.,8.,WIND)*(1.-.6*min(1.,RAIN*.3)),wave=rip*(.022+.02*chop)*(.3+1.5*depth);
vec2 below=vec2(q.x+wave,-q.y*.92+abs(rip)*.05*(.2+depth));float soft=max(lod,.9+2.8*depth);
vec4 v=landAt(below,soft);
if(v.a>.01){float dist=v.r/v.a;mir=mix(mir,mix(painted(below,v,soft)*.8,HAZE*.8,clamp(dist*dist*.7,0.,.8)),v.a*(.42+.5*still)*(1.-.45*depth));}
vec3 body=mix(TOP,vec3(.012,.05,.062)*(.12+1.1*DAY),.62)*(.55+.3*DAY);
c=mix(body,mir*vec3(.86,.93,.97),mix(.82,.34,smoothstep(0.,.9,depth))+rip*.3*depth);
float g=r1*.55+r2*.55;vec2 su=sunAt(),mo=moonAt();
float lane=exp(-pow((q.x-su.x)/(.035+.2*depth+.1*clamp(SUN.y*2.,0.,1.)),2.));
c+=SUNNY*DIRECT*lane*smoothstep(.56,.86,g+.12*(1.-depth))*(1.5-.4*depth);
float glim=exp(-pow((q.x-mo.x)/(.03+.13*depth),2.));c+=vec3(.7,.8,1.)*glim*NIGHT*MOON.w*(1.-COVER*.9)*smoothstep(0.,.06,MOON.y)*smoothstep(.6,.86,g)*(.5+.4*EYES);
/* Lamps on the shore are drawn out into the water, as long as they're high. */
if(DAY<.62){float on=0.;for(int i=0;i<3;i++){float k=float(i);vec4 a=landAt(vec2(q.x+wave*(1.+k*.5),-q.y*(.72-.24*k)+.004),1.2+k*.75+2.*depth);on+=a.g*(1.-.55*a.r)*(.75-.17*k);}
float broken=.32+1.5*smoothstep(.42,.72,g);c+=vec3(1.5,.82,.32)*on*broken*(.45+.55*still)*(1.-.5*depth)*smoothstep(.62,.16,DAY)*(1.-.6*FOG);}
float caps=smoothstep(26.,62.,WIND)*smoothstep(.75,.9,noise(w*vec2(3.2,2.8)+vec2(TIME*.7,TIME*.5))*.7+r2*.42);c=mix(c,vec3(.8,.87,.98)*(.07+.95*DAY),caps*.6*smoothstep(0.02,.2,depth));
if(BEAM.w>0.){float s=sin(TIME*.62);vec2 b=vec2(q.x+LOOK-BEAM.x,depth);c+=vec3(1.,.86,.6)*BEAM.w*exp(-pow(b.x/(.02+.16*depth),2.))*smoothstep(.5,.8,g)*(.12+.9*pow(abs(cos(TIME*.62)),24.))*(1.-.4*depth)*(.4+.6*still);}
c=mix(c,HAZE,exp(-depth*(9.-6.5*max(FOG,RAIN*.06)))*.5*(1.-.4*DIRECT)+FOG*.45*(1.-depth*.5));}
vec4 v=landAt(q,lod);
if(v.a>.002){float dist=v.r/v.a,win=v.g/v.a;vec3 k=painted(q,v,lod);
float thick=clamp(pow(dist,1.3)*(.86-.2*DIRECT)+(FOG*1.1+RAIN*.044*(1.-.4*WHITE)+WHITE*min(RAIN*.1,.3))*(.16+.9*dist),0.,.985);
vec3 air=mix(HAZE,MIDDLE,.18*(1.-FOG));k=mix(k,mix(air,air*vec3(.52,.58,.64),STORM*(1.-FOG)),thick);
float on=win*smoothstep(.62,.16,DAY)*(1.-thick*.75)*(1.+.5*EYES);
k=mix(k,vec3(1.35,.78,.33)*(1.+.35*EYES),clamp(on,0.,1.));k+=vec3(.5,.24,.07)*on*.35;
c=mix(c,k,v.a);}
if(BEAM.w>0.){vec2 b=q-BEAM.xy+vec2(LOOK,0);float turn=TIME*.62;float l=length(b)+.0001;
for(int i=0;i<2;i++){float a=turn+float(i)*3.14159;float face=cos(a);vec2 e=vec2(sin(a),.02);float along=dot(b,normalize(e));float wide=abs(dot(b,normalize(vec2(-e.y,e.x))));
float beam=smoothstep(.012+.1*max(along,0.),0.,wide)*step(0.,along)*exp(-along*(1.3+2.*FOG))*(abs(e.x));c+=vec3(1.,.9,.66)*beam*BEAM.w*(.16+.12*EYES+.3*FOG+.2*min(1.,RAIN*.3));
c+=vec3(1.,.9,.7)*BEAM.w*pow(max(face,0.),14.)*(.0022/(l*l+.0012))*.42;}
c+=vec3(1.,.86,.6)*BEAM.w*.5*exp(-l*70.);}
return c*(1.+.55*EYES*NIGHT);}
/* What comes down, on the far side of the glass. */
vec3 falling(vec3 c,vec2 q){
float wet=RAIN*(1.-WHITE),dry=RAIN*WHITE;
if(wet>.05){float sum=0.;for(int i=0;i<3;i++){float k=float(i);float s=mix(17.,46.,k*.5);vec2 g=vec2(q.x+q.y*LEAN,q.y);g.x*=s;float col=floor(g.x);float h=hash(vec2(col,k*13.+3.));
g.y=g.y*mix(3.1,6.,k*.5)+TIME*mix(5.8,7.4,k*.5)*(1.+h*.35)+h*31.;float row=floor(g.y),f=g.y-row;float on=step(1.-min(.86,.16+wet*.1),hash(vec2(col+k*101.,row)));
float x=abs(fract(g.x)-.5-.3*(h-.5));sum+=on*smoothstep(.09+.05*k,.0,x)*smoothstep(0.,.55,f)*smoothstep(1.,.93,f)*mix(.42,.2,k*.5)*(.5+.5*h);}
/* Low down it falls in front of the light, and catches it. */
c=mix(c,mix(HAZE,mix(MIDDLE,BRIGHT,.4),.55)*(1.08+.7*STORM*exp(-abs(q.y-.04)*6.))+.01,min(.66,sum*(.42+.09*min(wet,5.))));}
if(dry>.03){float sum=0.;for(int i=0;i<5;i++){float k=float(i),s=mix(7.5,30.,k/4.);vec2 g=q*s;g.x+=TIME*(LEAN*2.6*(1.-k*.12))*1.1+sin(TIME*.55+k*2.+q.y*3.)*.35;g.y+=TIME*mix(1.05,1.9,k/4.);
vec2 e=floor(g),f=g-e;vec2 h=hash2(e+k*71.);float on=step(1.-min(.9,.3+dry*.22),hash(e+k*19.+5.));vec2 r=f-.22-.56*h;sum+=on*smoothstep(mix(.1,.08,k/4.)*(.45+h.x*1.1),.0,length(r))*mix(1.1,.6,k/4.);}
c=mix(c,mix(SHADE,BRIGHT,.8)+.2*DAY+.05,min(.94,sum));}
return c;}
/* Small drops that sit where they landed until they've dried. */
vec3 beads(vec2 p,float size,float much,float salt){vec2 g=p/size,i=floor(g),f=g-i;vec2 h=hash2(i+salt);float life=fract(hash(i+salt+9.)+TIME*.021);
float r=(.09+.2*h.x*h.y)*smoothstep(0.,.05,life)*smoothstep(1.,.62,life)*step(1.-much,hash(i+salt+4.));vec2 d=(f-.28-.44*h)/max(r,.0001);float l=length(d);
return l<1.?vec3(d*(.3+.7*l),smoothstep(1.,.72,l)):vec3(0);}
void main(){vec2 uv=at,p=vec2(at.x,1.-at.y)*SIZE;
vec4 w=texture(WATER,at);float open=texture(CLEARED,at).r;
vec2 n=vec2(0);float bead=0.;
if(w.a>.01){n=w.rg/w.a*2.-1.;bead=w.a;}
float damp=GLASS;
if(bead<.5&&damp>.01){vec3 one=beads(p,21.,min(.8,damp*.75),3.);vec3 two=beads(p,9.,min(.62,damp*.6),17.);vec3 b=one.z>0.?one:two;if(b.z>bead){n=b.xy;bead=b.z*.9;}}
/* Glass is coldest low down and in its corners, and that's where the mist is thick. A hand leaves a wet edge, and most of it underneath. */
vec2 in2=min(at,1.-at)*vec2(SIZE.x/SIZE.y,1.);float cold=exp(-in2.y*3.2)*.5*step(at.y,.5)+.42*exp(-(in2.x+in2.y)*2.6);
float all=clamp(MIST*(.8+cold)*(.86+.2*noise(p*.012)),0.,.96),mist=all*(1.-open)*(1.-bead);
float under=MIST>.02?smoothstep(.16,.6,texture(CLEARED,at+vec2(0.,7./SIZE.y)).r-open)*all:0.;
float bend=bead;vec2 to=uv+vec2(n.x*-.075*SIZE.y/SIZE.x,n.y*.16)*bend;to=clamp(to,.5/SIZE,1.-.5/SIZE);
float lod=mist*4.4+bead*1.3;
vec3 c=scene(to,lod);
if(bead<.4)c=falling(c,heights(uv));
if(mist>.003){float grain=noise(p*.9)*.6+noise(p*2.3)*.4;vec3 milk=mix(HAZE*1.3+.05*DAY,vec3(.11,.098,.088)*(.35+.9*LAMP)+HAZE*.5,NIGHT);c=mix(c,milk*(.94+.1*grain),mist*(.8+.05*grain));}
c=mix(c,c*.72,under*.7);c+=(mix(HAZE,BRIGHT,.6)*.3+.02)*smoothstep(.35,.9,under);
if(bead>.02){float edge=smoothstep(.55,1.,length(n));c*=1.-.34*edge*bead;vec2 s=normalize(vec2((SUN.x-uv.x)*2.,.9));float glint=smoothstep(.34,.1,length(n-vec2(s.x,-s.y)*.52));c+=mix(HAZE,BRIGHT,.7)*glint*bead*(.55+.4*DAY);c+=mix(HAZE,MIDDLE,.3)*.16*smoothstep(-.1,.9,n.y)*bead;
if(LAMP>.02){vec2 e=normalize((BULB-uv)*vec2(SIZE.x/SIZE.y,1.)+vec2(0,.0001));c+=vec3(1.,.66,.32)*LAMP*bead*smoothstep(.4,.08,length(n-vec2(e.x,-e.y)*.5))*.8*exp(-length(BULB-uv)*1.6);}}
/* The lamp in the room is in the glass too, a little further off than it is. */
if(LAMP>.0){vec2 e=(at-BULB)*vec2(SIZE.x/SIZE.y,1.);float l=dot(e,e);c+=vec3(1.,.66,.34)*LAMP*(.62*smoothstep(.052,.03,length(e*vec2(1.,3.4)))+.15*exp(-l*110.)+.022*exp(-l*16.));}
c=c/(1.+max(vec3(0),c-.82)*.62);
o=vec4(pow(max(c,0.),vec3(.4545))+(fract(52.983*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.,1);}`;
