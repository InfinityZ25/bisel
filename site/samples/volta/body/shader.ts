/*
 * How it's painted. The skin knows its own parts: `within` says how far inside a
 * door a place is, so the same skin is drawn once with the doors cut out, and
 * once for each door with everything else cut away. What shines in it is a room
 * with one long lamp in the ceiling and one along the wall.
 */
export const vertex = `#version 300 es
uniform mat4 view, part;uniform float mirror;
layout(location=0) in vec3 at;layout(location=1) in vec3 normal;layout(location=2) in float way;
out vec3 rest, place, facing;out float s;
void main(){
  rest=at;s=way;
  vec4 p=part*vec4(at,1.);
  facing=mat3(part)*normal;
  p.y*=mirror;facing.y*=mirror;
  place=p.xyz;
  gl_Position=view*p;
}`;

export const fragment = `#version 300 es
precision highp float;precision highp int;
in vec3 rest, place, facing;in float s;out vec4 ink;
uniform vec3 eye, paint, dark, lamp, inside;
uniform float night, mirror, lamps, cabin, glowing;
/** Which part this is: -1 the skin without them, 0 to 6 one of them, 7 what's in it, 8 a wheel, 9 the box over an axle. */
uniform int kind;
uniform float open[7], near[7];

float within(int part, vec3 p){
  float left=part==0||part==2?-p.z:p.z;
  if(part<=1){ // front doors
    float pane=s-5.;
    float lead=pane<0.?3.06-p.x:3.06-pane*.52-p.x;
    return min(min(min(lead,p.x-2.09),(p.y-.335)*1.),min(left-.3,(5.9-s)*.3));
  }
  if(part<=3){
    float arch=distance(p.xy,vec2(.86,.355))-.49;
    float pane=s-5.;
    float tail=pane<0.?p.x-1.12:p.x-1.12-pane*.16;
    return min(min(min(2.07-p.x,tail),p.y-.335),min(min(arch,left-.3),(5.9-s)*.3));
  }
  if(part==4) return min(min(4.2-p.x,p.x-3.5),(s-5.3)*.35);
  if(part==5) return min(min(.93-p.x,p.x-.09),(s-5.06)*.25);
  return min(min(min(.44-p.x,p.x-.27),min(p.y-.735,.855-p.y)),-p.z-.3);
}
vec3 studio(vec3 r){
  vec3 low=mix(vec3(.62,.6,.57),vec3(.012,.013,.016),night);
  vec3 high=mix(vec3(.86,.89,.93),vec3(.05,.055,.07),night);
  vec3 c=mix(low,high,smoothstep(-.12,.16,r.y));
  // The line where the floor meets the wall.
  c+=mix(vec3(-.2),vec3(.09,.1,.12),night)*exp(-pow((r.y-.015)*16.,2.));
  if(r.y>.04){
    vec2 q=r.xz/r.y;
    float strip=smoothstep(.62,.5,abs(q.y-.1))*smoothstep(3.6,2.6,abs(q.x));
    c+=strip*mix(vec3(.42),vec3(.72,.74,.78),night);
  }
  vec2 w=vec2(r.x,r.y)/max(.02,abs(r.z));
  float wall=smoothstep(.27,.31,w.y)*smoothstep(.47,.42,w.y)*smoothstep(2.4,1.7,abs(w.x));
  c+=wall*mix(vec3(.3),vec3(.42,.44,.48),night);
  return c;
}
void main(){
  vec3 n=normalize(facing)*(gl_FrontFacing==(mirror>0.)?1.:-1.);
  vec3 to=normalize(eye*vec3(1.,1.,1.)-place);
  vec3 r=reflect(-to,n);
  float edge=pow(1.-max(0.,dot(n,to)),mix(4.,3.,night));
  vec3 c;
  float sky=.5+.5*n.y;
  if(kind==7){
    c=inside*(.35+.55*sky+.25*max(0.,dot(n,normalize(vec3(.3,.8,-.5)))));
    c=mix(c*.45,c+lamp*.05*(1.-sky),cabin);
  } else if(kind==9){
    c=dark*(.35+.4*sky);
  } else if(kind==8){
    float a=atan(rest.y,rest.x);
    float spoke=abs(fract(a/6.2832*5.)-.5)*2.;
    float face=step(s,.7);
    float plate=face*smoothstep(.16,.2,spoke-s*.25)*step(.12,s)+face*step(s,.2);
    vec3 rim=mix(dark*.7,mix(vec3(.72),vec3(.44),night),plate);
    c=s>.7?vec3(mix(.17,.045,night))*(.5+sky):rim*(.45+.6*sky)+studio(r)*.16*plate;
    if(!gl_FrontFacing&&s<1.) c*=.4;
  } else {
    float wheel=min(distance(rest.xy,vec2(.86,.355)),distance(rest.xy,vec2(3.68,.355)));
    if(wheel<.412&&abs(rest.z)>.5&&s<4.7) discard;
    float line=1.;float mine=-1.;float touched=0.;
    for(int i=0;i<7;i++){
      float d=within(i,rest);
      if(kind==i) mine=d;
      else if(kind<0&&d>0.&&open[i]>.004) discard;
      line=min(line,abs(d));
      if(d>0.) touched=max(touched,near[i]);
    }
    if(kind>=0&&mine<0.) discard;
    bool back=gl_FrontFacing!=(mirror>0.);
    if(back){
      // The other side of the skin: cloth, and the lamp over the sill.
      bool window=s>5.02&&s<5.9||s>=5.9&&rest.x<3.49&&rest.x>.16;
      c=window?dark*(.5+.3*sky)+studio(r)*.06:inside*(.3+.35*sky)*(kind>=0?1.:.55);
      // The lamp you chose runs along the doors as well.
      float seam=exp(-pow((s-4.45)*7.,2.))*step(.3,abs(rest.z));
      if(!window&&kind<4) c+=lamp*(seam*(.25+.75*cabin)+.035*cabin);
      if(!window&&kind>=0&&kind<4) c*=.82+.18*smoothstep(.42,.46,abs(rest.y-.55)+.36);
      if(kind==6||kind<0&&min(distance(rest.xy,vec2(.86,.355)),distance(rest.xy,vec2(3.68,.355)))<.58) c=dark*.5;
    } else {
      float fine=fwidth(s)*.75;
      float glass=smoothstep(5.02-fine,5.02+fine,s)*step(rest.x,3.49)*step(.16,rest.x);
      float rail=smoothstep(.02,.0,abs(s-5.93)*.3-.012)*step(.16,rest.x)*step(rest.x,3.3);
      float skirt=max(step(s,1.75),smoothstep(.45,.444,wheel)*step(s,4.6));
      vec3 light=vec3(.42+.5*sky+.22*max(0.,dot(n,normalize(vec3(.25,.9,.35)))));
      vec3 seen=studio(r);
      vec3 body=paint*light+seen*(mix(.1,.17,night)+.8*edge);
      // By day it stands before something white: it stays a step below that, and turns away into a rim of its own.
      body=mix(min(body,vec3(.86))*(1.-.42*pow(1.-max(0.,dot(n,to)),2.4)),body,night);
      vec3 pane=dark*(.5+.3*sky)+seen*(mix(.1,.2,night)+.8*edge);
      c=mix(body,mix(pane,body,rail),glass);
      c=mix(c,dark*(.55+.5*sky)+seen*.03,skirt*(1.-glass));
      // Where one part ends: a gap, with a lit lip under it.
      float soft=min(.012,fwidth(line));
      float gap=1.-smoothstep(.0045,.0045+max(.002,soft*1.2),line);
      c=mix(c,vec3(mix(.12,.0,night)),gap*.85);
      c+=smoothstep(.016,.011,line)*(1.-gap)*mix(.05,.05,night);
      c+=lamp*touched*(.13+smoothstep(.05,.0,line)*.5);
      // One lamp all the way across, front and back.
      float mask=smoothstep(.052,.046,abs(rest.y-.655))*smoothstep(4.12,4.15,rest.x)+smoothstep(.05,.044,abs(rest.y-.795))*smoothstep(.22,.19,rest.x);
      c=mix(c,dark*.55+seen*.12,min(1.,mask)*(1.-glass));
      float brow=smoothstep(.0145,.0105,abs(rest.y-.655))*step(4.14,rest.x);
      float tail=smoothstep(.0145,.0105,abs(rest.y-.795))*step(rest.x,.2);
      c=mix(c,mix(dark,vec3(1.),lamps),brow);
      c=mix(c,mix(vec3(.35,.05,.05),vec3(1.,.2,.16),lamps),tail);
      if(lamps>.01) c+=lamps*(vec3(.85,.9,1.)*exp(-pow((rest.y-.655)*17.,2.))*step(4.14,rest.x)+vec3(1.,.1,.08)*exp(-pow((rest.y-.795)*17.,2.))*step(rest.x,.2))*.32*mix(.3,1.,night);
      if(kind==6||within(6,rest)>-.02&&kind<0&&glowing>.01) c+=lamp*glowing*.35;
    }
  }
  float shown=1.;
  if(mirror<0.) shown=.34*exp(-max(0.,-place.y)*1.9);
  c=min(c,vec3(1.));
  ink=vec4(c*shown,shown);
}`;

/** The floor: its shadow, the light of its lamps, and what falls out of an open door. */
export const floorVertex = `#version 300 es
uniform mat4 view;layout(location=0) in vec3 at;out vec2 p;
void main(){p=at.xz;gl_Position=view*vec4(at,1.);}`;
export const floorFragment = `#version 300 es
precision highp float;in vec2 p;out vec4 ink;
uniform vec3 lamp;uniform float night, lamps, sides[2];uniform vec2 size;
void main(){
  vec2 q=abs(p-vec2(2.25,0.))-vec2(1.95,.62);
  float d=length(max(q,0.))+min(max(q.x,q.y),0.);
  float shade=smoothstep(.62,-.35,d)*mix(.42,.86,night);
  // Two cones, wider as they go.
  float ahead=p.x-4.35;
  float beam=0.;
  for(float side=-1.;side<2.;side+=2.){float out_=(p.y-side*(.55+ahead*.06))/(.2+ahead*.3);beam+=exp(-out_*out_*1.6);}
  beam*=smoothstep(0.,.5,ahead)*exp(-ahead*.55)*smoothstep(5.2,2.6,ahead)*lamps*mix(.5,.62,night);
  float behind=smoothstep(.12,-.45,p.x)*exp(p.x*1.5)*exp(-p.y*p.y*1.3)*lamps*.34*mix(.4,1.,night);
  float spill=0.;
  spill+=sides[0]*exp(-pow((p.x-2.2)*.8,2.))*smoothstep(-.6,-1.,p.y)*exp((p.y+.9)*1.7);
  spill+=sides[1]*exp(-pow((p.x-2.2)*.8,2.))*smoothstep(.6,1.,p.y)*exp((.9-p.y)*1.7);
  // Light goes on top of the shadow and never takes its place. By day a lamp only warms the floor.
  beam*=mix(.2,1.,night);behind*=mix(.5,1.,night);
  vec3 c=mix(vec3(1.,.9,.7),vec3(.95,.97,1.),night)*beam+vec3(1.,.16,.12)*behind+lamp*spill*mix(.42,.55,night);
  float lit=min(1.,mix(beam+behind+spill*.42,max(c.r,max(c.g,c.b)),night));
  float a=mix(1.-(1.-shade)*(1.-lit),max(shade,lit),night);
  // The floor ends before the picture does.
  vec2 rim=min(gl_FragCoord.xy,size-gl_FragCoord.xy)/(size*.12);
  ink=vec4(c,a)*smoothstep(0.,1.,min(1.,rim.x))*smoothstep(0.,1.,min(1.,rim.y));
}`;
