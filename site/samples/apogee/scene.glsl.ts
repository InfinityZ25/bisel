import { sky } from "./sky.glsl.js";

/*
 * The view from the window, worked out for every dot of it. Two places at once:
 * the pad and what's near it are in metres round the rocket, and the sea, the
 * air and the stars are a real sphere with a real skin of air on it, seen from
 * as high as the rocket is. So the sky goes black and the horizon bends by
 * themselves, when it's high enough for them to.
 */
export const vertex = `#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}`;

export const LINES = 13;
export const fragment = `#version 300 es
precision highp float;
uniform vec4 U[${LINES}];
uniform sampler2D S;
out vec4 o;
#define SIZE U[0].xy
#define time U[0].z
#define dark U[0].w
#define wide U[1].x
#define pitch U[1].y
#define high U[1].z
#define seen U[1].w
#define sun U[2].xyz
#define flood U[2].w
#define at U[3].xy
#define scale U[3].z
#define tilt U[3].w
#define LONG U[4].x
#define ROUND U[4].y
#define SPLIT U[4].z
#define KIND U[4].w
#define push U[5].x
#define thick U[5].y
#define up U[5].z
#define blue U[5].w
#define apart U[6].x
#define tumble U[6].y
#define upper U[6].z
#define parted U[6].w
#define smoke U[7].x
#define trail U[7].y
#define vapour U[7].z
#define tower U[7].w
#define SIGN U[8]
#define glow U[9].rgb
#define lamps U[9].w
#define boom U[10].x
#define big U[10].y
#define frost U[10].z
#define veil U[10].w
#define along U[11].x
#define lands U[11].y
#define heat U[11].z
#define stripe U[12].rgb

const float EARTH=6371.,FALL=8.;
const vec3 RED=vec3(5.8,13.5,33.1)*1e-3;
const vec3 HOT=vec3(1.,.47,.15);

${sky}
float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}

/* Half as wide as it is at that height, for each of the three. Below nought is the engine. */
float girth(float y){
  float nose=KIND<.5?.24:KIND<1.5?.2:.27,from=1.-nose,k=y/LONG;
  float fat=KIND>.5&&KIND<1.5?1.22:1.;
  float w=ROUND;
  if(KIND>.5&&KIND<1.5)w*=mix(1.,fat,smoothstep(from-.08,from-.05,k));
  if(KIND>1.5)w*=1.+.16*smoothstep(.09,0.,k);
  if(k>from){float n=(k-from)/nose;n=max(0.,(n-.28)/.72);w*=sqrt(max(0.,1.-pow(n,KIND<.5?1.9:2.1)));}
  return w;
}
/* A stretch of the rocket, from one height to another, lit from the left and by whatever burns under it. */
vec4 body(vec2 q,float from,float to,float e){
  if(abs(q.x)>ROUND*2.6||q.y<from-ROUND*1.7||q.y>to+1.)return vec4(0);
  float w=girth(max(q.y,0.)),lower=step(from,.01);
  float edge=max(abs(q.x)-w,max(from-q.y,q.y-to));
  float in_=smoothstep(e,-e,edge);
  float k=q.y/LONG;
  vec3 paint=vec3(.80,.79,.75);
  // The band between the stages is bare and black, and the lower half of the first is patched like a chessboard, to see it turn.
  float split=SPLIT*LONG;
  paint=mix(paint,vec3(.045),smoothstep(e,-e,abs(q.y-split)-ROUND*.55));
  float turn=q.x/max(w,.01);float angle=asin(clamp(turn,-1.,1.));
  if(KIND<.5)paint=mix(paint,stripe,smoothstep(e,-e,abs(q.y-LONG*.70)-LONG*.028));
  else if(KIND<1.5)paint=mix(paint,vec3(.05),step(0.,angle+.2)*step(q.y,LONG*.2)*step(LONG*.02,q.y)),paint=mix(paint,stripe,smoothstep(e,-e,abs(q.y-LONG*.735)-LONG*.012));
  else{float row=floor(q.y/(LONG*.09));paint=mix(paint,vec3(.05),step(.5,fract((angle+3.)*.32+row*.5))*step(row,1.5));paint=mix(paint,stripe,smoothstep(e,-e,abs(q.y-LONG*.62)-LONG*.02));}
  // Frost on whatever holds the cold: white, and rougher than paint.
  float cold=smoothstep(LONG*.27,LONG*.3,q.y)*smoothstep(split-ROUND,split-ROUND*1.6,q.y);
  paint=mix(paint,vec3(.93,.96,1.)*(.78+.3*noise(q*vec2(9.,5.))),frost*cold*.85*smoothstep(.2,.55,noise(q*vec2(2.5,.8)+3.)+.25));
  paint*=1.-.1*smoothstep(.96,1.,sin(q.y*(KIND>1.5?2.4:3.4)));
  // Fins, on the two that have them.
  float fin=KIND>.5&&KIND<1.5?1e3:max(max(abs(q.x)-ROUND*(KIND<.5?2.1:1.75)*(1.-q.y/(ROUND*(KIND<.5?3.4:2.6))*.55),-q.y-ROUND*.1),q.y-ROUND*(KIND<.5?3.4:2.4)+abs(q.x)*1.2);
  float fins=smoothstep(e,-e,fin)*lower*step(from,q.y+ROUND*.2);
  // What it stands on: bells, dark inside, red when they're hot.
  float bells=KIND<.5?3.:KIND<1.5?2.:4.;
  float each=ROUND*1.8/bells,bx=mod(q.x+ROUND*.9,each)-each*.5;
  float down=from-q.y,bell=max(abs(bx)-each*(.22+.26*sqrt(clamp(down/(ROUND*.62),0.,1.))),max(-down,down-ROUND*(from>.01?1.1:.62)));
  if(from>.01){bx=q.x;bell=max(abs(bx)-ROUND*(.12+.5*sqrt(clamp(down/(ROUND*1.1),0.,1.))),max(-down,down-ROUND*1.15));}
  float engine=smoothstep(e,-e,bell)*step(abs(q.x),ROUND*.98);
  vec3 n=vec3(turn,0.,sqrt(max(0.,1.-turn*turn)));
  if(fins>in_){n=vec3(-.35,0,.93);paint=vec3(.10);}
  float lamp=max(0.,dot(n,normalize(vec3(-.86,.12,.5))));
  vec3 lit=sunlight(high,sun.y)*step(-.08-high*.0009,sun.y)*(lamp*2.6+.05);
  lit+=vec3(.10,.13,.19)*(.25+.5*n.z)*smoothstep(-.18,.12,sun.y)*exp(-high/40.)*2.2+vec3(.010,.013,.02)*mix(1.,4.5,smoothstep(60.,150.,high));
  // Lamps on the ground, while there's ground near.
  lit+=vec3(1.,.93,.82)*flood*(.05+.42*pow(max(0.,dot(n,vec3(-.8,0,.6))),1.5)+.30*pow(max(0.,dot(n,vec3(.95,0,.3))),1.5))*exp(-max(0.,q.y)/LONG*.8)*1.15;
  // And the fire, from below.
  lit+=HOT*push*(from>.01?0.:1.)*mix(.25,1.,thick)*(1.6*exp(-max(0.,q.y)/(LONG*.32))*(.35+.65*abs(turn))+.12);
  vec3 c=paint*lit;
  float a=max(in_,fins);
  vec3 metal=vec3(.09)*lit*(1.4-abs(bx)/each)+HOT*vec3(1.,.55,.3)*heat*clamp(down/ROUND,0.,1.)*1.5;
  c=mix(metal,c,a);
  return vec4(c,1.)*max(a,engine);
}

/* Hot gas. Near the ground the air holds it in, and it's a blade with knots of light in it; higher up there's nothing to, and it opens like a flower. */
vec3 flame(vec2 q,float r,float cold){
  float d=-q.y;if(d<-r||push<.01)return vec3(0);d=max(d,0.);
  float open=1.-thick;
  // It leaves as wide as the bells, and is torn up by the air further down.
  float w=r*(.9+.2*open)*(1.+d/(r*mix(11.,2.6,pow(open,1.4))));
  float reach=LONG*mix(1.55,1.5,open)*push*(1.-.3*cold);
  float torn=smoothstep(r*2.,r*22.,d)*thick;
  float curl=noise(vec2(q.x*1.1/r,d*.42/r-time*17.))+.5*noise(vec2(q.x*2.6/r,d*1.1/r-time*31.))-.75;
  float x=q.x/w+curl*torn*1.1;
  float fade=exp(-pow(d/reach,1.5)*1.5)*(1.+curl*torn*.9);
  float side=exp(-x*x*2.4),core=exp(-x*x*8.)*exp(-pow(d/(reach*.55),1.4));
  float knots=1.+.6*thick*(1.-cold)*pow(.5+.5*cos(d/(r*2.6)*3.14),3.)*exp(-d/(r*9.));
  vec3 air_=mix(HOT*vec3(1.25,.78,.5),vec3(.30,.24,.36),smoothstep(.3,.95,open));
  vec3 c=mix(air_,vec3(.16,.26,.55),cold)*side*fade*mix(1.55,.34,open)+vec3(1.,.80,.5)*core*knots*mix(2.6,.55,open);
  return max(c,0.)*push*mix(1.,.6,cold*open);
}

/* Steam and smoke out of the trench, to both sides, lit from inside. x is how thick, y how much of the fire gets there. */
vec2 billow(vec2 w){
  if(smoke<0.)return vec2(0);
  float s=smoke,grown=1.-exp(-s/3.4);
  float spread=3.+34.*grown+s*1.5,tall=1.6+11.*grown+s*.32;
  vec2 q=vec2(abs(w.x),w.y+2.4);
  if(q.x>spread*2.2||q.y>tall*3.2||q.y<-1.)return vec2(0);
  // It rolls: what goes out along the ground comes up and back.
  vec2 roll=vec2(w.x*.085-sign(w.x)*s*.55,w.y*.1-s*.32);
  float warp=cloud(roll*1.3+vec2(0,s*.11),3);
  float f=cloud(roll+warp*1.15+5.,5);
  float shape=1.-length(vec2(max(0.,q.x-spread*.35)/(spread*.85),q.y/(tall*(1.05+.35*sin(q.x*.22+s*.12)))));
  float body_=smoothstep(.0,.42,shape+(f-.46)*1.5);
  float near=exp(-length(vec2(w.x*.55,w.y-1.))/(8.+4.*push));
  return vec2(body_*min(1.,s*.9),near*(1.4-f)*1.3);
}

/* Everything that stands by the water, over what's behind it. w is in metres from the foot of the rocket. */
vec3 pad(vec2 w,vec3 behind,float e,float mirrored){
  vec3 c=behind;
  float day=smoothstep(-.1,.12,sun.y);
  vec3 warm=sunlight(0.,max(sun.y,.02))*day,cool=vec3(.05,.075,.12)*mix(.35,1.6,day);
  float fire=push*mix(1.,0.,smoothstep(0.,260.,up));

  // The count: figures as tall as houses, lit from inside, and what they do to the air round them.
  vec2 s=(w-SIGN.xy)/SIGN.zw;
  if(lamps>0.&&s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.){
    vec2 t=vec2(s.x,1.-s.y);
    vec2 rim=smoothstep(vec2(0),vec2(.12,.2),.5-abs(s-.5));
    float soft=(textureLod(S,t,4.4).r*.5+textureLod(S,t,5.6).r*.8+textureLod(S,t,6.6).r*.6)*rim.x*rim.y;
    float inside=1.;
    float bias=log2(max(1.,e*2./SIGN.w*512.));
    float shape=textureLod(S,t,bias).r*inside;
    // Each has a side, away from the light, as deep as its stroke.
    float side=0.;for(int i=1;i<6;i++){vec2 off=vec2(-.0024,.0042)*float(i);side=max(side,textureLod(S,t+off,bias).r*inside);}
    vec3 flank=mix(glow*.055,vec3(.012,.015,.014)*(warm+cool*3.),day);
    c=mix(c,flank+HOT*fire*.25,side*(1.-shape));
    float mid=textureLod(S,t,3.2).r;
    // By day they're dark enamel with the sky in it, and their edge catches the sun.
    float cut=shape*(1.-textureLod(S,t+vec2(-.0036,.0),bias).r);
    vec3 enamel=vec3(.035,.045,.042)*(warm+cool*3.)+cool*.10*smoothstep(.2,.8,s.y)+warm*vec3(1.,.95,.86)*cut*1.6;
    vec3 lit_=mix(glow*(.42+.62*mid*mid)+vec3(1.,.8,.5)*pow(mid,6.)*.12,glow*vec3(1.02,1.12,.75),day);
    c=mix(c,mix(lit_*lamps,enamel+lit_*lamps*U[12].w,day),shape);
    c+=glow*soft*lamps*mix(.12,.10*U[12].w,day);
    // What it stands on.
  }
  // What they stand on: a rail on posts.
  float foot=SIGN.y+SIGN.w*.25,wide_=SIGN.z*U[11].w*.5;vec2 post=vec2(w.x-SIGN.x-SIGN.z*.5,w.y);
  if(lamps>0.){
    float gap=SIGN.w*.17,legs=max(abs(mod(post.x+gap*.5,gap)-gap*.5)-.09,max(w.y-foot,-2.8-w.y));
    legs=max(min(legs,abs(w.y-foot+.05)-.14),abs(post.x)-wide_);
    c=mix(c,mix(vec3(.010),vec3(.10,.10,.09)*(warm+cool),day),smoothstep(e,-e,legs)*.95);
  }

  // Beams from the ground, crossed on it.
  if(flood>0.)for(int i=0;i<2;i++){
    float k=i==0?-1.:1.;vec2 foot=vec2(k*(ROUND*7.+7.),-2.2);vec2 aim=normalize(vec2(-k*.42,1.));vec2 l=w-foot;
    float d=dot(l,aim),x=abs(l.x*aim.y-l.y*aim.x);
    if(d>0.)c+=vec3(.95,.92,.85)*flood*.042*smoothstep(1.,.1,x/(.5+d*.075))*exp(-d/38.)*(.75+.5*noise(l*.14-time*.12));
    c+=vec3(1.,.95,.85)*flood*exp(-dot(l,l)*1.6)*1.2;
  }

  // The tower that holds it up until it's time to lean away.
  vec2 hinge=vec2(ROUND+1.15,-1.);vec2 v=spin(tower*.2)*(w-hinge);
  float top=LONG*.86,half_=.95+.55*(1.-v.y/top);
  if(v.y>0.&&v.y<top+1.&&v.x>-1.&&v.x<4.){
    float rail=min(abs(v.x-.12),abs(v.x-half_*1.6-.1))-.12;
    float bay=2.1,y=mod(v.y,bay)/bay,x=(v.x-.12)/(half_*1.6);
    float cross_=min(abs(x-y),abs(1.-x-y))*bay*.55-.05;
    float floor_=abs(y-.5)*bay-bay*.5+.09;
    float web=max(min(cross_,floor_),max(-x,x-1.)*2.);
    float d=max(min(rail,web),v.y-top);
    float a=smoothstep(e,-e,d);
    vec3 steel=vec3(.10,.10,.095);
    vec3 lit=warm*.9*(1.-.5*x)+cool*1.6+vec3(1.,.93,.8)*flood*.28*exp(-v.y*.05)+HOT*fire*3.*exp(-v.y/9.);
    c=mix(c,steel*lit*1.7,a);
  }
  // Two arms, let go of before it leaves.
  float arm=1.-smoothstep(.55,1.,tower);
  if(arm>0.)for(int i=0;i<2;i++){float y=LONG*(i==0?.42:.74);float d=box(w-vec2(ROUND+1.*arm,y-.6*(1.-arm)),vec2(1.1*arm,.13));c=mix(c,vec3(.06)*(warm+cool*2.+flood),smoothstep(e,-e,d)*arm);}

  // The spit of land it all stands on, and the deck.
  float grass=noise(vec2(w.x*2.3,1.))*.35+noise(vec2(w.x*.11,4.))*1.3;
  float shore=w.y+1.9-grass*step(ROUND*2.4,abs(w.x));
  float ends=smoothstep(-SIGN.z*1.6-60.,-SIGN.z*1.6-30.,w.x-SIGN.x*0.);
  vec3 earth_=mix(vec3(.0015,.0022,.0024),vec3(.060,.074,.050)*(.55+.6*noise(w*vec2(1.5,5.)))*(warm*1.15+cool*2.2),day)+HOT*fire*.35*exp(-abs(w.x)/24.)+glow*lamps*.02*(1.-day)*exp(-abs(w.x-SIGN.x-SIGN.z*.5)/SIGN.z*3.)*smoothstep(-2.6,-1.,w.y);
  c=mix(c,earth_,smoothstep(e,-e,shore)*ends);
  float deck=box(w-vec2(.4,-1.6),vec2(ROUND*2.+2.4,.75));
  deck=max(deck,-box(w-vec2(0.,-2.2),vec2(ROUND*1.2,1.)));
  c=mix(c,vec3(.09)*(warm*1.2+cool*2.+flood*.38)+HOT*fire*.7,smoothstep(e,-e,deck));
  return c;
}

void main(){
  vec2 p=gl_FragCoord.xy/SIZE.y;
  float e=.75/(SIZE.y*scale);
  vec2 w=(p-at)/scale;w.y+=up;
  // The water in front of it is what's over it, upside down.
  float water=0.,shore=-3.1;
  if(w.y<shore&&up<900.){
    float deep=shore-w.y;water=1.;
    float ripple=noise(vec2(w.x*.35,deep*2.6+time*.9))-.5+.5*(noise(vec2(w.x*.9,deep*5.-time*1.3))-.5);
    w.y=shore+deep*1.02+ripple*.25*(1.+deep*.25);w.x+=ripple*(.5+deep*.16);
    p=at+vec2(w.x,w.y-up)*scale;
  }
  float x=(p.x-SIZE.x/SIZE.y*.5)*wide,y=(p.y-.5)*wide;
  vec3 d=normalize(vec3(x,y*cos(pitch)+sin(pitch),y*sin(pitch)-cos(pitch)));

  float r=EARTH+high,b=d.y*r,q=b*b-high*(2.*EARTH+high);
  float hit=b<0.&&q>0.?(high*(2.*EARTH+high))/(-b+sqrt(q)):1e9;
  vec3 through;vec3 c=vec3(0);
  vec3 lit=sunlight(0.,sun.y);
  // How much of this dot is world, so that the horizon is a line and not a stair.
  float world=clamp(.5-(d.y+sqrt(high*(2.*EARTH+high))/r)*SIZE.y/wide,0.,1.);
  if(world>0.){
    float t=hit<1e8?hit:sqrt(high*(2.*EARTH+high));
    vec3 c_=vec3(0);
    if(high<.25){
      // From down here the sea is the sky again, broken up, and darker the nearer it is.
      float wave=noise(vec2(p.x*60.,p.y*900.+time*.5))-.5;
      vec3 back=normalize(vec3(d.x,abs(d.y)*2.2+.012+.03*wave*wave,d.z));
      c_=sky(back,1e9,through)*(.30+.5*pow(1.-abs(d.y),40.))*(.85+.4*wave);
      c_+=lit*smoothstep(-.01,.03,sun.y)*exp(-abs(d.x/d.z-sun.x/sun.z)*14.)*smoothstep(-.1,.45,wave)*1.1;
    }else{c_=sky(d,t,through);vec3 n=normalize(vec3(0,r,0)+d*t);c_+=through*ground(d,t,sunlight(0.,dot(n,sun)));}
    c+=c_*world;
  }
  if(world<1.){
    vec3 c_=sky(d,1e9,through);
    float m=dot(d,sun);
    // The sun is as far away as anything gets, and a lens would draw it out to an egg at the side. It's put on the picture round.
    vec3 s=vec3(sun.x,sun.y*cos(pitch)+sun.z*sin(pitch),sun.y*sin(pitch)-sun.z*cos(pitch));
    float disc=s.z>0.?smoothstep(.0128,.0112,length(vec2(x,y)-s.xy/s.z)/wide):0.;
    c_+=through*(vec3(1.,.96,.88)*disc*30.+vec3(1.,.82,.6)*(pow(max(0.,m),2600.)*.5+pow(max(0.,m),300.)*.10+pow(max(0.,m),40.)*.012));
    vec2 g=d.xy/(-d.z)*95.;vec2 i=floor(g);float n=hash(i+40.);
    float star=n>.976?smoothstep(.34,.0,length(g-i-.5-.3*(vec2(hash(i+7.),hash(i+13.))-.5)))*(.25+3.*pow(hash(i+3.),6.)):0.;
    c_+=through*star*vec3(.8,.9,1.)*.42*exp(-dot(c_,vec3(9.)))*(.8+.2*sin(time*(1.+n*3.)+n*90.)*thick);
    c+=c_*(1.-world);
  }
  vec4 over=sheet(d,hit);
  c=mix(c,over.rgb*mix(vec3(1),through,.6),over.a);

  float low=1.-smoothstep(700.,900.,up);
  if(low>0.)c=pad(w,c,e,water);

  // Its own frame: upright along it, whatever way it points.
  vec2 v=spin(tilt)*(p-at)/scale;if(water>.5)v=vec2(w.x,w.y-up);
  float cut=SPLIT*LONG;
  float from=upper>.5?cut:0.;

  // What it leaves behind, thin and lit from one side.
  if(trail>.0&&up>4.){
    float behind=-v.y-LONG*.12;
    if(behind>0.){
      float old=min(behind/(LONG*3.),6.);
      float wander=(noise(vec2((w.y)*.012,3.))-.5)*old*6.+(noise(vec2(w.y*.05,9.))-.5)*old*1.6;
      float half_=ROUND*(1.1+old*1.25);
      float curl=cloud(vec2(v.x,w.y)*.16/ROUND+vec2(0.,-time*.05),4);
      float a=smoothstep(1.,.15,abs(v.x-wander)/half_+(curl-.5)*1.1)*smoothstep(0.,LONG*.55,behind)*trail*step(-2.,w.y);
      float left=clamp(.5-(v.x-wander)/half_*.5,0.,1.);
      vec3 t=sunlight(high,sun.y)*step(-.05,sun.y)*(.25+1.5*left)*.8+vec3(.09,.12,.17)*smoothstep(-.16,.1,sun.y)+HOT*push*exp(-behind/(LONG*1.1))*1.5+vec3(.006);
      c=mix(c,t*(.55+.75*curl),a*.86);
    }
  }
  // The cold coming off it while it waits.
  if(vapour>.0&&abs(w.x)<26.&&w.y>-3.1&&up<1.){
    for(int i=0;i<2;i++){
      vec2 l=w-vec2(-ROUND*.6,LONG*(i==0?.46:.66));l.x=-l.x;
      float d_=l.x;if(d_<-.5||d_>22.)continue;
      float n=cloud(vec2(d_*.32-time*.55,l.y*.7+d_*.12+float(i)*9.),4);
      float a=smoothstep(.75,.0,abs(l.y+d_*d_*.02+(n-.5)*2.)/(.35+d_*.16))*exp(-d_/6.)*smoothstep(-.4,.6,d_)*smoothstep(22.,9.,d_)*smoothstep(.25,.6,n);
      vec3 t=lit*smoothstep(-.02,.08,sun.y)*1.1+vec3(.16,.2,.28)*smoothstep(-.15,.1,sun.y)+vec3(1.,.95,.86)*flood*.55+vec3(.01);
      c=mix(c,t,a*vapour*.8);
    }
  }

  if(boom<.0||boom<.12){
    vec4 it=body(v,from,LONG,e);
    // The fire lights the air as well, and most of that's behind it.
    float n=length((v-vec2(0.,from-ROUND*(upper>.5?1.1:.6)))*vec2(1.,.55)+vec2(0.,LONG*.16));
    vec3 haze=HOT*push*mix(.02,1.,thick)*(.10/(1.+n*n*.006)+.36*exp(-n/(LONG*.24)))*(upper>.5?.12:1.)*step(boom,0.);
    c=mix(c+haze,it.rgb/max(it.a,.001)+haze*.22,it.a);
    if(upper>.5&&parted<40.){
      vec2 l=spin(tumble)*(v+vec2(apart*.05,apart)-vec2(0,cut*.5))+vec2(0,cut*.5);
      vec4 old=body(l,0.,cut,e);c=mix(c,old.rgb/max(old.a,.001),old.a);
      // What pushed them apart.
      float puff=exp(-parted*1.5)*(1.-exp(-parted*9.));vec2 g=v-vec2(0.,cut-apart*.5);
      c+=vec3(.75,.82,.95)*puff*exp(-dot(g,g)/(6.+90.*parted*parted))*(.35+cloud(g*.35/(1.+parted)+7.,4))*.9;
    }
    vec2 l=v-vec2(0.,from-ROUND*(upper>.5?1.1:.6));
    if(up<LONG*1.5&&water<.5)l.y=max(l.y,-1e3);
    float gate=up<200.?smoothstep(-2.6,-1.6,w.y):1.;
    c+=flame(l,ROUND*(upper>.5?.62:.9),blue*step(.5,upper))*gate;
  }

  vec2 puff=low>0.?billow(w):vec2(0);
  if(puff.x>0.){
    float day=smoothstep(-.1,.1,sun.y);
    float close=push/(1.+up*up*.0016);
    float grain=cloud(vec2(w.x*.22,w.y*.25-smoke*.4),3);
    vec3 t=lit*day*(1.05-.35*grain+.25*smoothstep(6.,-6.,w.x))*1.15+vec3(.13,.16,.22)*mix(.25,1.6,day)+HOT*vec3(1.,.9,.75)*puff.y*close*3.4+HOT*close*.10;
    c=mix(c,t*(.62+.62*grain),puff.x*.94);
  }

  // The end of it: fire that turns to smoke, from the middle out.
  if(boom>=0.){
    vec2 l=(p-at)/scale-vec2(0.,LONG*.4);float g=big*(1.-exp(-boom*2.4))*(1.+boom*.10);
    float n=cloud(l/g*2.1+vec2(3.,-boom*.24),5),dist=length(l)/g;
    float a=smoothstep(1.,.35,dist+(n-.5)*1.25)*exp(-max(0.,boom-3.)*.16);
    // By day the smoke is cold and grey, and cream where the sun gets at it. It burns on in pockets, deeper as they go out, and longest in the middle.
    float day=smoothstep(-.06,.1,sun.y),bright=dot(lit,vec3(.3,.5,.2)),faces=clamp(.46-l.x/g*.8+l.y/g*.3+(n-.5)*2.2,0.,1.);
    vec3 t=mix(vec3(.010,.011,.014),vec3(.040,.050,.068),day)*(.5+1.3*n)+vec3(1.,.90,.72)*bright*day*faces*faces*1.5;
    float n_=cloud(l/g*2.7+vec2(9.1,-boom*.34),4),heat_=exp(-boom*.42)*clamp(1.2-dist*1.2,0.,1.);
    float fire=smoothstep(.0,.42,heat_*1.25+(n_-.62)*1.5)*smoothstep(.02,.22,heat_)*smoothstep(.45,.95,a);
    vec3 burns=mix(vec3(1.,.17,.02)*.9,HOT*4.6,smoothstep(.25,.8,heat_))+vec3(1.,.85,.55)*exp(-boom*1.1)*4.*smoothstep(.5,1.,heat_);
    t=mix(t,burns*(.4+1.1*n_),fire);
    c=mix(c,t,a);
    c+=HOT*exp(-boom*1.7)*.9*exp(-length(l)/(g*1.7+.1));
    for(int i=0;i<9;i++){
      float k=float(i),turn=k*2.39+.6;vec2 v_=vec2(cos(turn),sin(turn)+.35)*(8.+17.*hash(vec2(k,3.)));
      float t0=boom*1.1;vec2 at_=v_*(1.-exp(-t0*.9))/.9-vec2(0.,1.1*t0*t0);vec2 before_=v_*(1.-exp(-max(0.,t0-.45)*.9))/.9-vec2(0.,1.1*pow(max(0.,t0-.45),2.));
      vec2 ab=at_-before_,ap=l-before_;float h=clamp(dot(ap,ab)/max(dot(ab,ab),.001),0.,1.);
      c+=mix(HOT,vec3(1.,.8,.5),h)*smoothstep(.55,.0,length(ap-ab*h)/(.25+.4*h))*exp(-boom*.55)*2.*h;
    }
  }
  // Through the cloud there's nothing to see.
  c=mix(c,vec3(.9,.92,.95)*(lit*.6*step(-.02,sun.y)+vec3(.14,.17,.22)*mix(.25,1.5,smoothstep(-.12,.1,sun.y)))*(.7+.5*cloud(p*vec2(3.,1.2)+vec2(0.,time*2.2),4)),veil);
  if(water>.5)c=c*vec3(.52,.58,.62)+vec3(.002,.005,.008);

  c=1.-exp(-c*seen);
  c=pow(c,vec3(.4545));
  c+=(hash(gl_FragCoord.xy+floor(mod(time,4.)*8.))-.5)/200.;
  o=vec4(c,1);
}`;
