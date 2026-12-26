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
uniform vec4 moon;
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
  if(moon.w>1e-4){
    vec4 got=moonball(d,moon.xyz/moon.w,light.xyz,dot_);
    c=mix(c,got.rgb*through,got.a*(1.-hidden*step(high,1e4)));hidden=max(hidden,got.a);
  }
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
