/* Numbers that look like chance, and everything that's far away: the air and its light, the world under it, and one sheet of cloud. */
export const sky = `float hash(vec2 p){uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u);return float((q.x^q.y)*1597334673u)/4294967295.;}
float noise(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
const mat2 TURN=mat2(1.6,1.2,-1.2,1.6);
float cloud(vec2 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*noise(p);p=TURN*p+17.3;a*=.5;}return s;}
mat2 spin(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}

/* How much air there is between a place and the end of a line from it, in kilometres of air as it is at the ground. */
float air(float h,float m){
  float x=(EARTH+h)/FALL,c=sqrt(1.5708*x);
  if(m>=0.)return exp(-h/FALL)*FALL*c/((c-1.)*m+1.);
  float y=sqrt(max(0.,1.-m*m))*x,d=sqrt(1.5708*y);
  return FALL*(2.*d*exp(min(18.,EARTH/FALL-y))-exp(-h/FALL)*c/(1.-(c-1.)*m));
}
/* High up there's a little blue-black gas that eats orange. A low sun comes a long way through it, and that's why dusk is blue and not brown. */
vec3 ozone(float h,float m){return exp(-vec3(.72,1.55,.10)*13e-3*min(38.,1./max(m,.026))*smoothstep(45.,18.,h));}
vec3 sunlight(float h,float m){return exp(-RED*air(max(h,0.),m)*1.1)*ozone(h,m);}

/* The light the air itself gives, along a line until it leaves it or hits something. through is what's left of whatever is behind. */
vec3 sky(vec3 d,float end,out vec3 through){
  float r=EARTH+high,b=d.y*r,c=(high-90.)*(2.*EARTH+high+90.),q=b*b-c;
  through=vec3(1);
  if(q<0.||(high>90.&&b>0.))return vec3(0);
  float from=high>90.?-b-sqrt(q):0.,to=min(end,-b+sqrt(q));
  float outside=step(90.,high),depth=0.;vec3 got=vec3(0);
  float last=from;
  for(int i=0;i<9;i++){
    float k=(float(i)+1.)/9.;k=mix(k*k,k,outside);
    float next=mix(from,to,k),t=(last+next)*.5,step_=next-last;last=next;
    vec3 p=vec3(0,r,0)+d*t;float l=length(p),h=max(0.,l-EARTH);
    float a=exp(-h/FALL)*step_;
    float up_=dot(p,sun)/l;vec3 lit=exp(-RED*(depth+a*.5+air(h,up_)*1.1))*ozone(h,up_);
    got+=lit*a;depth+=a;
  }
  through=exp(-RED*depth);
  float m=dot(d,sun);
  // Light that has bounced more than once isn't counted, and at dusk that's what turns the top of the sky blue.
  got*=mix(vec3(1),vec3(.42,.78,1.75),smoothstep(.02,-.08,sun.y)*smoothstep(.0,.36,d.y)*exp(-high/25.));
  return got*(RED*(.06+.06*m*m)*22.+vec3(.0042,.0036,.0030)*22.*.08*(1.-.62)/pow(1.70-1.57*m,1.5)*1.5);
}

/* The world under it: sea, some land, clouds over both, and towns where it's night. */
vec3 ground(vec3 d,float t,vec3 below){
  vec3 p=vec3(0,EARTH+high,0)+d*t;vec3 n=p/EARTH;
  float day=dot(n,sun);
  vec2 place=vec2(p.x+along,p.z);
  float land=smoothstep(.02,.06,cloud(place/900.+vec2(3.1,7.7),5)-.53)*lands;
  vec3 paint=mix(vec3(.006,.02,.034),vec3(.05,.055,.03)*(.6+.9*noise(place/60.)),land);
  vec3 lit=below*max(0.,day)*1.5+vec3(.012,.018,.03)*smoothstep(-.12,.2,day);
  vec3 c=paint*lit*9.;
  // The sun on the water, spread by the waves, and the sky in it where it's seen flat.
  vec3 back=reflect(d,n);
  float rough=mix(.03,.09,smoothstep(0.,60.,high));
  c+=(1.-land)*below*pow(max(0.,dot(back,sun)),2./rough)*.75*(.55+.45*noise(place*vec2(.9,.35)*(2.+40./(1.+high))+time*.2));
  float flat_=pow(1.-max(0.,-dot(d,n)),5.);
  vec3 none;vec3 over=high<60.?sky(normalize(vec3(back.x,abs(back.y)+.03,back.z)),1e9,none):vec3(.012,.022,.04)*smoothstep(-.12,.2,day)*2.;
  c+=(1.-land)*over*(.045+.75*flat_)*(.8+.4*noise(place*vec2(1.3,.4)*(1.+30./(1.+high))+time*.3));
  if(day<.1&&high>30.){
    float town=smoothstep(.58,.8,noise(place/70.+9.))*land;
    // Coarser the further they are, or they'd swim.
    float k=exp2(floor(log2(max(1.,t/260.))));vec2 g=place/(3.2*k*vec2(1.,2.));vec2 i=floor(g);
    float lamp=hash(i)*smoothstep(.42,.05,length(fract(g)-.5+.25*(hash(i+5.)-.5)));
    c+=HOT*vec3(1,1.25,1.9)*town*pow(lamp,3.)*1.7*smoothstep(.1,-.12,day)*exp(-t/1500.);
  }
  return c;
}

/* One sheet of cloud six kilometres up, seen from under it, from inside or from over it. */
vec4 sheet(vec3 d,float end){
  float h=high-6.2,b=d.y*(EARTH+high),c=h*(2.*EARTH+high+6.2),q=b*b-c;
  if(q<0.)return vec4(0);
  float t=h<0.?-b+sqrt(q):-b-sqrt(q);
  if(t<0.||t>end)return vec4(0);
  vec3 p=vec3(0,EARTH+high,0)+d*t;vec3 n=normalize(p);
  vec2 g=vec2(p.x+along+time*.006,p.z);
  float far=length(g-vec2(along,0.));
  // Seen flat it runs into streaks, and far away into nothing in particular.
  float w=cloud(g*vec2(.026,.075)+cloud(g*.05,3)*1.1,high>12.?6:5);
  float much=smoothstep(.47,.78,w)*exp(-far/mix(210.,900.,smoothstep(6.,80.,high)));
  float day=dot(n,sun);
  vec3 lit=sunlight(6.2,day)*(.32+1.3*max(0.,day)+.35*pow(max(0.,dot(d,sun)),6.))*2.2+vec3(.022,.034,.06)*smoothstep(-.2,.1,day)*2.+vec3(.006,.008,.013);
  return vec4(lit*(.65+.6*w),much*mix(.75,.92,smoothstep(6.,30.,high)));
}`;
