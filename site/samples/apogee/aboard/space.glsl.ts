import { sky } from "../sky.glsl.js";

/*
 * Everything too far away to go to: the stars, the sun, the world with its air
 * and the Moon. The world is the same one that's seen from the pad, for as long
 * as it's near. From further off it's a ball, with weather on it.
 */
export const everywhere = `#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,1.,1);}`;

export const space = `#version 300 es
precision highp float;
uniform mat3 look;
uniform mat3 turned;
uniform vec4 lens;
uniform vec4 world;
uniform vec4 light;
uniform vec4 ball[2];
uniform vec4 kind[2];
uniform vec3 skin[6];
uniform vec4 low;
uniform vec4 high_;
uniform vec4 twin;
uniform vec3 tone;
uniform vec4 how;
out vec4 o;
const float EARTH=6371.,FALL=8.;
const vec3 RED=vec3(5.8,13.5,33.1)*1e-3;
const vec3 HOT=vec3(1.,.47,.15);
float high,time,along,lands;vec3 sun;

${sky}
float hash3(vec3 p){uvec3 q=uvec3(ivec3(p))*uvec3(1597334673u,3812015801u,2798796415u);return float((q.x^q.y^q.z)*1597334673u)/4294967295.;}
float lump(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+1.),f.x),f.y),f.z);}
float lumps(vec3 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*lump(p);p=p.zxy*2.03+vec3(7.1,3.3,5.7);a*=.5;}return s;}

/* A star is a dot, wherever it is: the sky's cut into small squares on the faces of a die, and some of them have one. */
vec3 stars(vec3 d,float dot_){
  vec3 a=abs(d);float m=max(a.x,max(a.y,a.z));
  vec3 f=a.x==m?vec3(d.yz/d.x,sign(d.x)):a.y==m?vec3(d.zx/d.y,3.*sign(d.y)):vec3(d.xy/d.z,5.*sign(d.z));
  vec3 got=vec3(0);
  for(int k=0;k<2;k++){
    float many=k==0?34.:95.;vec2 g=f.xy*many;vec2 i=floor(g);vec3 key=vec3(i+200.,f.z*9.+60.+float(k)*31.);
    float n=hash3(key);if(n<(k==0?.72:.62))continue;
    vec2 where=.2+.6*vec2(hash3(key+7.),hash3(key+13.));
    float bright=pow(hash3(key+3.),k==0?5.:7.),size=dot_*many*(k==0?1.15+1.1*bright:.95);
    float off=length(g-i-where);
    vec3 tone=mix(vec3(1.,.82,.62),vec3(.68,.82,1.),hash3(key+19.));
    got+=tone*(k==0?.10+1.5*bright:.05+.45*bright)*smoothstep(size,size*.25,off);
  }
  // The rest of them are too many to be dots.
  float band=exp(-pow(dot(d,normalize(vec3(.42,.72,.35)))*3.6,2.));
  return got*(1.+band)+vec3(.013,.014,.019)*band*(.25+1.5*smoothstep(.35,.75,lumps(d*5.+3.,4)));
}

/* The world from far enough to see all of it. c is where its middle is, in halves of itself across. */
vec4 globe(vec3 d,vec3 c,vec3 s,float spin_,float dot_){
  float b=dot(d,c),q=b*b-dot(c,c)+1.,far=sqrt(max(0.,dot(c,c)-b*b));
  vec3 halo=vec3(0);
  float day_=dot(normalize(d*b-c),s);
  // The air sticks out a little past the edge of it, and that's the blue.
  if(b>0.)halo=vec3(.22,.46,1.)*exp(-max(0.,far-1.)*85.)*smoothstep(-.35,.35,day_)*.55*step(1.,far);
  float edge=b>0.?clamp(.5+(1.-far)*length(c)/dot_*.5/length(c),0.,1.):0.;
  if(q<0.||b<0.)return vec4(halo,0.);
  vec3 n=d*(b-sqrt(q))-c;float day=dot(n,s),flat_=1.-max(0.,-dot(n,d));
  // Whoever looks is over the middle of it, and the ice is at the top.
  vec3 t=vec3(n.x,.36*n.y-.933*n.z,.933*n.y+.36*n.z);
  float cs=cos(spin_),sn=sin(spin_);vec3 p=vec3(t.x*cs+t.z*sn,t.y,t.z*cs-t.x*sn);
  float high_=lumps(p*1.55+vec3(1.7,4.2,.3),6);
  float land=smoothstep(.505,.53,high_);
  float cold=smoothstep(.78,.93,abs(p.y)+.12*(lumps(p*6.,3)-.5));
  vec3 paint=mix(vec3(.008,.035,.085),mix(vec3(.05,.085,.03),vec3(.22,.16,.08),smoothstep(.35,.62,lumps(p*3.1+9.,4))),land);
  paint=mix(paint,vec3(.75,.8,.85),cold);
  vec3 swirl=p+.24*vec3(lump(p*3.+1.),lump(p*3.+5.),lump(p*3.+8.));
  float w=lumps(swirl*vec3(3.4,6.2,3.4)+vec3(0,0,time*.004),7);
  // Seen from near enough there's more to it than swirls.
  float cover=smoothstep(.53,.80,w)*(.40+.60*smoothstep(.35,.62,lumps(p*vec3(21.,34.,21.)+w*4.,5)));
  float lit=smoothstep(-.09,.24,day)*max(day,.0)+.02*smoothstep(-.2,.1,day);
  vec3 h=normalize(s-d);
  vec3 col=paint*lit*2.9+vec3(1.,.9,.72)*(1.-land)*pow(max(0.,dot(n,h)),110.)*.30*step(0.,day);
  col=mix(col,vec3(.93,.95,1.)*(lit*1.2+.004),cover*.9);
  // Morning and evening go round it as a thin red line.
  col*=mix(vec3(1.5,.72,.42),vec3(1),smoothstep(-.02,.24,day));
  col+=HOT*vec3(1.,1.2,1.7)*land*(1.-cover)*smoothstep(.05,-.16,day)*pow(lump(p*46.),7.)*.5;
  col=mix(col,vec3(.24,.5,1.)*(lit*1.5+.004),pow(flat_,3.2)*.85);
  return vec4(col+halo*edge,edge);
}

/* Craters, each with its rim. */
float craters(vec3 p){
  vec3 i=floor(p),f=p-i;float got=0.;
  for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){
    vec3 g=vec3(x,y,z);vec3 at=g+.15+.7*vec3(hash3(i+g+100.),hash3(i+g+117.),hash3(i+g+131.))-f;
    float r=.14+.34*pow(hash3(i+g+149.),3.),k=length(at)/r;
    if(k<1.7)got+=(k<1.?mix(-1.,.55,k*k*k):.55*exp(-(k-1.)*5.))*r;
  }
  return got;
}
vec4 moonball(vec3 d,vec3 c,vec3 s,float dot_){
  float b=dot(d,c),q=b*b-dot(c,c)+1.;
  if(b<0.)return vec4(0);
  float far=sqrt(max(0.,dot(c,c)-b*b)),edge=clamp(.5+(1.-far)/dot_*.5/max(.2,b),0.,1.);
  if(q<0.)return vec4(0,0,0,0);
  float t=b-sqrt(q);vec3 n=d*t-c;
  float near=smoothstep(3.,.12,t);
  float e=.012;
  #define H(p) (craters((p)*3.1)*.050+craters((p)*8.3+4.)*.020+near*(craters((p)*24.+9.)*.0075+craters((p)*70.+3.)*.0026))
  vec3 u=normalize(cross(n,vec3(.31,.9,.2))),v=cross(n,u);
  float h=H(n);e=mix(.012,.0035,near);
  vec3 m=normalize(n-(u*(H(n+u*e)-h)+v*(H(n+v*e)-h))/e*1.15);
  float day=dot(m,s),round_=dot(n,s);
  // It's dust all the way, and dust is nearly as bright seen flat as seen from above.
  float lit=max(0.,day)/(max(0.,day)*.55+max(.0,-dot(n,d))*.45+.08)*smoothstep(-.04,.10,round_);
  float sea_=smoothstep(.46,.60,lumps(n*1.45+vec3(2.2,8.1,5.),5));
  vec3 paint=mix(vec3(.40,.385,.365),vec3(.165,.162,.165),sea_)*(.82+.36*lumps(n*9.,4));
  return vec4(paint*lit*1.25+vec3(.0012,.0016,.0024),edge);
}

/* Any other. c is where its middle is, in halves of itself across, and what comes back is already as much as there is of it. */
vec4 orb(vec3 d,vec3 c,vec3 s,float dot_,vec4 k,vec3 dark,vec3 pale,vec3 third){
  if(k.x<.5)return moonball(d,c,s,dot_);
  float b=dot(d,c),cc=dot(c,c),q=b*b-cc+1.,far=sqrt(max(0.,cc-b*b)),t=1e9;
  vec4 got=vec4(0);
  if(b>0.){
    float day_=dot(normalize(d*b-c),s);
    vec3 rim=k.x>4.5?mix(third,vec3(.4,.65,1.),.35):k.x>2.5&&k.x<3.5?third:mix(pale,third,.5);
    got.rgb=rim*exp(-max(0.,far-1.)*mix(130.,34.,k.w))*smoothstep(-.4,.35,day_)*k.w*.85*step(1.,far);
    float edge=clamp(.5+(1.-far)/dot_*.5/max(.2,b),0.,1.);
    if(q>0.&&edge>0.){
      t=b-sqrt(q);vec3 n=d*t-c;
      float round_=dot(n,s),turn=k.y*1.7+time*.012;
      vec3 l=vec3(n.x,.94*n.y-.34*n.z,.94*n.z+.34*n.y);float cs=cos(turn),sn=sin(turn);
      vec3 p=vec3(l.x*cs+l.z*sn,l.y,l.z*cs-l.x*sn),paint;vec3 m=n;float gloss=0.;
      if(k.x<1.5){
        // Dust, darker where the wind has taken it, a canyon or two, and ice at the ends.
        float g=lumps(p*2.1+k.y,6),fine=lumps(p*8.+k.y*3.,4);
        paint=mix(dark,pale,smoothstep(.36,.6,g+.25*(fine-.45)))*(.82+.4*fine);
        paint=mix(paint,dark*.5,smoothstep(.018,.0,abs(lumps(p*1.7+k.y*2.+20.,4)-.47))*smoothstep(.7,.3,abs(p.y))*.8);
        paint=mix(paint,third*1.15,smoothstep(.84,.9,abs(p.y)+.10*(fine-.45))*step(.2,k.w));
        float e=.01,h=lumps(p*9.,4);m=normalize(n-(vec3(lumps(p*9.+vec3(e*9.,0,0),4),lumps(p*9.+vec3(0,e*9.,0),4),lumps(p*9.+vec3(0,0,e*9.),4))-h)/e*.018);
      }else if(k.x<2.5){
        // Ice, and every crack there ever was in it.
        float g=lumps(p*2.6+k.y,5);paint=mix(dark,pale,smoothstep(.3,.62,g));
        float a=abs(lumps(p*2.2+k.y+3.,3)-.45),b_=abs(lumps(p.zxy*3.7+k.y+9.,3)-.45),f=abs(lumps(p.yzx*7.+5.,3)-.45);
        paint=mix(paint,third,min(1.,smoothstep(.022,.003,a)*.85+smoothstep(.016,.002,b_)*.7+smoothstep(.02,.0,f)*.35+.35*smoothstep(.12,.0,a)*smoothstep(.4,.6,g)));gloss=.35;
      }else if(k.x<3.5){
        paint=mix(dark,pale,smoothstep(-.6,.8,p.y+.12*lumps(p*3.,3)))*(.96+.08*lump(p*vec3(2.,14.,2.)));
      }else if(k.x<4.5){
        // Nothing but weather, going round and round.
        float wind=lumps(vec3(p.x*1.4,p.y*3.4,p.z*1.4)+k.y,4),y=p.y+.050*(lumps(p*vec3(3.5,9.,3.5)+vec3(time*.01,k.y,0),5)-.5)+.02*sin(atan(p.x,p.z)*6.+p.y*30.)*wind;
        float belt=lump(vec3(1.5,y*6.5+k.y,4.))*.62+lump(vec3(7.,y*17.+k.y,2.))*.38;
        paint=mix(dark,pale,smoothstep(.28,.66,belt));paint=mix(paint,third,smoothstep(.55,.75,lump(vec3(4.,y*9.+k.y*2.,8.)))*.55);
        vec2 eye_=vec2(atan(p.x,p.z)-.5,(p.y+.34)*2.1);float storm=length(eye_*vec2(1.,1.25));
        paint=mix(paint,third*1.1,smoothstep(.27,.19,storm)*(.75+.25*sin(storm*70.+atan(eye_.y,eye_.x)*2.)));
        paint*=.93+.14*lumps(vec3(p.x*6.,y*40.,p.z*6.),3);
      }else{
        // A sea, some land, and cloud over both.
        float g=lumps(p*1.7+k.y,6),land=smoothstep(.49,.52,g);
        paint=mix(dark*(.6+.6*smoothstep(.36,.49,g)),pale*(.6+.9*lumps(p*6.+k.y,4)),land);gloss=1.-land;
        paint=mix(paint,vec3(.86,.9,.94),smoothstep(.86,.95,abs(p.y)+.12*(lumps(p*6.,3)-.5)));
        float cover=smoothstep(.52,.76,lumps(p*vec3(3.,5.2,3.)+.3*lumps(p*6.,3)+k.y*2.+vec3(0,0,time*.004),6));
        paint=mix(paint,vec3(.9,.92,.95),cover*.85);gloss*=1.-cover;
      }
      float soft_=.03+.16*k.w,lit=max(0.,mix(dot(m,s),round_,k.w*.5))*smoothstep(-soft_*.4,soft_,round_)+.10*k.w*smoothstep(-.25,.2,round_);
      vec3 col=paint*lit*1.75;
      // Morning and evening are redder, where there's air for it.
      col*=mix(vec3(1.),mix(vec3(1.35,.8,.55),vec3(1),smoothstep(0.,.3,round_)),k.w);
      col+=vec3(1.,.95,.85)*gloss*pow(max(0.,dot(n,normalize(s-d))),90.)*.35*step(0.,round_);
      float side=pow(1.-max(0.,-dot(n,d)),3.);col=mix(col,rim*(max(0.,round_)*1.2+.03*step(-.2,round_)),side*k.w*.8);
      col+=vec3(.0012,.0016,.0024);
      if(k.z>.5){
        // What goes round it throws its shadow on it.
        vec3 r=normalize(vec3(.30,.90,.34));float up=-dot(n,r)/dot(s,r);vec3 at=n+s*up;float w=length(at);
        if(up>0.)col*=1.-.75*smoothstep(1.34,1.4,w)*smoothstep(2.25,2.2,w)*(.35+.65*lump(vec3(w*17.,k.y,3.)));
      }
      got=vec4(got.rgb*(1.-edge)+col*edge,edge);
    }
  }
  if(k.z>.5){
    vec3 r=normalize(vec3(.30,.90,.34));float side=dot(d,r),t_=dot(c,r)/side;vec3 at=d*t_-c;float w=length(at);
    if(t_>0.&&t_<t&&w>1.3&&w<2.3){
      float many=.30+.70*lump(vec3(w*17.,k.y,3.));many*=.55+.45*lump(vec3(w*60.,k.y,7.));
      many*=smoothstep(1.34,1.39,w)*smoothstep(2.24,2.18,w)*(1.-.85*smoothstep(.035,.02,abs(w-1.94)));
      float on=dot(at,s),shade_=on<0.?smoothstep(.93,1.03,length(at-s*on)):1.;
      vec3 col=mix(pale,vec3(.85,.8,.72),.35)*(.10+1.05*shade_);
      float a=clamp(many*.92,0.,1.);got=vec4(got.rgb*(1.-a)+col*a,got.a+(1.-got.a)*a);
    }
  }
  return got;
}

void main(){
  vec2 p=(gl_FragCoord.xy/lens.zw*2.-1.)*lens.xy;
  vec3 d=normalize(look*vec3(p,-1.));
  float dot_=2.*lens.y/lens.w;
  high=world.x;along=world.y;lands=1.;time=how.y;sun=turned*light.xyz;
  vec3 c=vec3(0),e=turned*d,through=vec3(1);
  float hidden=0.;
  float r=EARTH+high,near=1.-smoothstep(1400.,3600.,high);
  if(world.z>.5&&near>0.){
    float b=e.y*r,h2=high*(2.*EARTH+high),q=b*b-h2;
    float hit=b<0.&&q>0.?h2/(-b+sqrt(q)):1e9;
    float is=clamp(.5-(e.y+sqrt(h2)/r)/dot_,0.,1.);
    vec3 got=vec3(0);
    if(is>0.){
      float t=hit<1e8?hit:sqrt(h2);vec3 c_;
      if(high<.25){
        // From just over it the sea is the sky again, broken up.
        float wave=noise(vec2(p.x*60.,p.y*900.+time*.5))-.5;
        vec3 back=normalize(vec3(e.x,abs(e.y)*2.2+.012+.03*wave*wave,e.z));
        c_=sky(back,1e9,through)*vec3(.20,.30,.36)*(.55+1.1*pow(1.-abs(e.y),24.))*(.85+.4*wave)+vec3(.004,.02,.03);
      }else{c_=sky(e,t,through);vec3 n=normalize(vec3(0,r,0)+e*t);c_+=through*ground(e,t,sunlight(0.,dot(n,sun)));}
      got+=c_*is;
    }
    if(is<1.)got+=sky(e,1e9,through)*(1.-is);
    vec4 over=sheet(e,hit);
    got=mix(got,over.rgb*mix(vec3(1),through,.6),over.a);
    got=got*got/(got+.30)*vec3(.92,.98,1.04);c+=got*near;hidden=max(is,over.a)*near;through=mix(vec3(1),through,near);
  }
  if(world.z>.5&&near<1.){
    vec4 got=globe(e,vec3(0,-r/EARTH,0),sun,along/EARTH+2.2,dot_);
    c+=got.rgb*(1.-near);hidden=max(hidden,got.a*(1.-near));
  }
  // The second of them is behind the first.
  for(int i=1;i>=0;i--){
    if(ball[i].w<1e-4)continue;
    vec4 got=orb(d,ball[i].xyz/ball[i].w,light.xyz,dot_,kind[i],skin[i*3],skin[i*3+1],skin[i*3+2]);
    float seen_=1.-hidden*step(high,1e4)*step(.5,world.z);
    c=mix(c,vec3(0),got.a*seen_)+got.rgb*through*seen_*(kind[i].x<.5?got.a:1.);hidden=max(hidden,got.a);
  }
  if(low.w>0.){
    // Under a sky: brightest low down, and brighter round whatever shines in it.
    float up=max(0.,d.y),m=max(0.,dot(d,light.xyz));
    vec3 air_=mix(low.rgb,high_.rgb,1.-exp(-up*4.2));
    if(high_.w>0.&&d.y>.01){vec2 q=d.xz/(d.y+.12);float w=lumps(vec3(q*1.1+vec2(time*.012,0.),2.),5);air_=mix(air_,low.rgb*1.35+.04*tone,smoothstep(.46,.78,w)*high_.w*smoothstep(.01,.16,d.y));}
    air_+=tone*(pow(m,220.)*.55+pow(m,18.)*.10+pow(m,4.)*.035);
    float much=low.w*mix(1.,.86,smoothstep(.0,.6,up));
    c=c*(1.-much*(.62+.38*(1.-hidden)))+air_*much*(1.-.35*hidden);hidden=max(hidden,much);
  }
  if(twin.w>.5){float from=acos(min(1.,max(0.,dot(d,twin.xyz))));c+=vec3(1.,.55,.30)*(smoothstep(.030,.026,from)*7.+.020/(from*from*60.+.03)*exp(-from*4.))*(1.-.8*step(.999,hidden)*step(low.w,.01));}
  if(hidden<1.){
    float m=max(0.,dot(d,light.xyz)),from=acos(min(1.,m));
    // A small sun with a hard edge, and what an eye makes of it.
    vec3 it=vec3(1.,.97,.90)*(smoothstep(.0135,.0115,from)*40.+.055/(from*from*90.+.05)*exp(-from*3.4)+pow(m,9.)*.05)*light.w;
    c+=(it+stars(d,dot_)*how.z*exp(-dot(c,vec3(7.))))*through*(1.-hidden);
  }
  c=1.-exp(-c*how.x);
  c=pow(c,vec3(.4545));
  c+=(hash(gl_FragCoord.xy+floor(mod(time,4.)*8.))-.5)/200.;
  o=vec4(c,1);
}`;
