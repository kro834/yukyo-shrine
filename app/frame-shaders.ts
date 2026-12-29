import {lampLevelGLSL} from './lamp-field-finish.ts';
import {AGX_GLSL} from './stage-grade.ts';

/** One triangle that covers the part of a target that is drawn into; `uv` runs 0..1 over that part. The load governor
 * shrinks the drawn part and leaves the textures alone, so every read goes through a `pane`: used share of the texture,
 * and the last coordinate whose filter does not reach the stale pixels beyond it. */
export const COVER=`precision highp float;
in vec3 position;out vec2 uv;
void main(){uv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.0,1.0);}`;
const HEAD=`precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;
in vec2 uv;out vec4 result;
uniform vec4 lens;
/** Distance along the view axis in metres. lens = tan of the half angles, near, far. */
float metres(float device){return lens.z*lens.w/(lens.w-device*(lens.w-lens.z));}
vec2 within(vec2 at,vec4 pane){return min(at*pane.xy,pane.zw);}
`;
/** Which full-resolution pixel a half-resolution pixel stands for: a checkerboard, so both sides of an edge survive. */
const PICK='ivec2 pick(ivec2 p){return p*2+ivec2((p.x+p.y)&1,(p.x+p.y)&1);}\n';

export const DEPTH=HEAD+PICK+`uniform sampler2D device;uniform ivec2 span;
void main(){ivec2 p=min(pick(ivec2(gl_FragCoord.xy)),span-1);result=vec4(metres(texelFetch(device,p,0).r),0.0,0.0,1.0);}`;

/** Contact shading in alpha and lamp light caught by the damp air in colour, both from depth alone. `lift`
 * is the layer of the lamp map that holds the height of the ground, where it rises. */
export const airShader=(lift:number|null)=>HEAD+PICK+`uniform sampler2D device,near;uniform ivec2 span;uniform vec2 size;uniform vec4 nearPane;uniform mat4 cameraWorld;uniform vec3 eye;
uniform sampler2DArray lampField,lampTint;uniform vec4 lampGrid,lampMix;uniform vec3 lampTone;uniform vec2 haze;uniform vec4 contact;
/** The flashlight: where it is held and its power in the air, where it points and the cosine of its cone. */
uniform vec4 torchFrom,torchWay;
const float PI=3.14159265;
${lampLevelGLSL(lift)}vec3 place(vec2 at,float z){return vec3((at*2.0-1.0)*lens.xy*z,-z);}
vec3 full(ivec2 p,ivec2 limit){p=clamp(p,ivec2(0),limit-1);return place((vec2(p)+.5)/vec2(limit),metres(texelFetch(device,p,0).r));}
float grain(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
#if SLICES>0
/** Horizon-based visibility: how much of the hemisphere above the surface stays open within contact.x metres. */
float contactOpen(vec3 P,vec3 N,float spin,float shift){
 vec3 V=normalize(-P);float reach=contact.x*size.y*.5/(lens.y*-P.z);
 if(reach<1.4)return 1.0;
 reach=min(reach,size.y*.22);float open=0.0;
 for(int s=0;s<SLICES;s++){
  float turn=(float(s)+spin)*PI/float(SLICES);vec2 way=vec2(cos(turn),sin(turn));
  vec3 across=vec3(way,0.0),level=across-V*dot(across,V),axis=normalize(cross(across,V)),flat_=N-axis*dot(N,axis);
  float len=length(flat_),cosN=clamp(dot(flat_,V)/max(len,1e-4),0.0,1.0),n=(dot(level,flat_)<0.0?-1.0:1.0)*acos(cosN);
  float lowA=cos(n+PI*.5),lowB=cos(n-PI*.5),a=lowA,b=lowB;
  for(int i=0;i<STEPS;i++){
   float t=(float(i)+shift)/float(STEPS);vec2 o=way*(1.3+t*t*reach)/size;
   vec2 ua=uv+o,ub=uv-o;
   vec3 A=place(ua,textureLod(near,within(ua,nearPane),0.0).r)-P,B=place(ub,textureLod(near,within(ub,nearPane),0.0).r)-P;
   float da=dot(A,A),db=dot(B,B),r2=contact.x*contact.x;
   a=max(a,mix(lowA,dot(A,V)*inversesqrt(da),clamp(1.0-da/r2,0.0,1.0)));
   b=max(b,mix(lowB,dot(B,V)*inversesqrt(db),clamp(1.0-db/r2,0.0,1.0)));
  }
  float ha=acos(clamp(a,-1.0,1.0)),hb=-acos(clamp(b,-1.0,1.0)),sinN=sin(n);
  open+=len*.25*((cosN+2.0*ha*sinN-cos(2.0*ha-n))+(cosN+2.0*hb*sinN-cos(2.0*hb-n)));
 }
 return clamp(open/float(SLICES),0.0,1.0);
}
#endif
#if MARCH>0
/** Light scattered toward the eye. Each stretch of the ray reads the lamp that rules it and integrates that lamp's
 * glow exactly, so a handful of stretches gives smooth halos that stop at walls. */
vec3 glow(vec3 way,float far,float shift){
 vec3 sum=vec3(0.0);float a=0.0,torch=0.0;
 for(int i=0;i<MARCH;i++){
  float f=(float(i)+1.0)/float(MARCH),b=far*f*sqrt(f),m=mix(a,b,shift);vec3 p=eye+way*m;
  float ground=lampGround(p),level=lampStorey(p.y-ground);vec3 at=vec3((p.xz-lampGrid.xy)*lampGrid.zw,level);
  vec4 l=textureLod(lampField,at,0.0);
  if(l.w>.02){
   vec3 o=l.xyz/l.w,v=vec3(p.x+o.x,ground+level*4.8+o.z,p.z+o.y)-eye;
   float t=dot(v,way),h=sqrt(max(dot(v,v)-t*t,0.0)+.05);
   vec3 hue=textureLod(lampTint,at,0.0).rgb;
   sum+=hue*hue*l.w*(atan((b-t)/h)-atan((a-t)/h))/h*exp(-haze.y*m);
  }
  if(torchFrom.w>0.0){
   vec3 o=p-torchFrom.xyz;float d=dot(o,o)+.35,c=dot(o,torchWay.xyz)*inversesqrt(d);
   if(c>torchWay.w){float r=(1.0/(c*c)-1.0)/(1.0/(torchWay.w*torchWay.w)-1.0);torch+=(b-a)*(exp(-14.0*r)+.12*(1.0-r))/d*exp(-haze.y*m);}
  }
  a=b;
 }
 return sum*lampTone*haze.x*lampMix.x+vec3(.93,.96,1.0)*torch*torchFrom.w*haze.x;
}
#endif
void main(){
 ivec2 limit=span,p=min(pick(ivec2(gl_FragCoord.xy)),limit-1);vec3 P=full(p,limit);
 vec2 cell=mod(floor(gl_FragCoord.xy),4.0);float spin=grain(gl_FragCoord.xy),shift=fract((cell.x*4.0+cell.y)*.4375+.03125);
 float open=1.0;vec3 lit=vec3(0.0);
 #if SLICES>0
 if(-P.z<contact.y){
  vec3 l=full(p-ivec2(1,0),limit),r=full(p+ivec2(1,0),limit),d=full(p-ivec2(0,1),limit),u=full(p+ivec2(0,1),limit);
  vec3 dx=abs(l.z-P.z)<abs(r.z-P.z)?P-l:r-P,dy=abs(d.z-P.z)<abs(u.z-P.z)?P-d:u-P;
  open=mix(contactOpen(P,normalize(cross(dx,dy)),spin,shift),1.0,smoothstep(contact.y*.6,contact.y,-P.z));
 }
 #endif
 #if MARCH>0
 if(haze.x>0.0){vec3 way=mat3(cameraWorld)*P;float far=length(way);lit=glow(way/far,min(far,46.0),shift);}
 #endif
 result=vec4(lit,open);
}`;

/** Four-pixel blur that stays on one side of an edge. */
export const SMOOTH=HEAD+`uniform sampler2D source,near;uniform ivec2 span,way;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy),limit=span-1;float z=texelFetch(near,p,0).r,sum=1.0;vec4 total=texelFetch(source,p,0);
 for(int i=-2;i<=2;i++){if(i==0)continue;ivec2 q=clamp(p+way*i,ivec2(0),limit);float w=(abs(i)==2?.5:1.0)*max(0.0,1.0-abs(texelFetch(near,q,0).r-z)/(.04*z+.02));total+=texelFetch(source,q,0)*w;sum+=w;}
 result=total/sum;
}`;

/** Halves the picture. The first step weighs down single hot pixels so they do not shimmer and averages the lamp tag of
 * the scene's alpha; the second lifts what the tag calls a lamp, so the step nearest to the picture stays a plain blur
 * and only the wide halos belong to flames and paper shades. */
export const SHRINK=HEAD+`uniform sampler2D source;uniform vec2 texel;uniform vec4 pane;uniform float calm,lift;
vec4 total;float weights=0.0;
void tap(vec2 o,float share){vec4 c=min(textureLod(source,min(uv*pane.xy+o*texel,pane.zw),0.0),vec4(60.0));float w=share*(calm>0.0?1.0/(1.0+max(c.r,max(c.g,c.b))):1.0);total+=vec4(c.rgb*w,clamp(c.a-calm,0.0,1.0)*share);weights+=w;}
void main(){total=vec4(0.0);tap(vec2(0.0),2.0);tap(vec2(-1.0,-1.0),1.0);tap(vec2(1.0,-1.0),1.0);tap(vec2(-1.0,1.0),1.0);tap(vec2(1.0,1.0),1.0);float lamp=total.a/6.0;result=vec4(total.rgb/weights*(1.0+lift*lamp),lamp);}`;
export const GROW=HEAD+`uniform sampler2D source,base;uniform vec2 texel;uniform vec4 pane,basePane;uniform float spread;
void main(){vec3 s=vec3(0.0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=textureLod(source,min(uv*pane.xy+vec2(x,y)*texel,pane.zw),0.0).rgb*float((2-abs(x))*(2-abs(y)));result=vec4(mix(textureLod(base,within(uv,basePane),0.0).rgb,s/16.0,spread),1.0);}`;

/** Everything that happens to a finished picture, once per screen pixel: contact shade, lit air, lens glow, exposure,
 * the place's own grade, what the visitor feels, and film. It replaces five blended page layers. */
export const FINISH=HEAD+`uniform sampler2D picture,air,near,device,halo,echo;uniform ivec2 span,nearSpan;uniform vec4 picturePane,haloPane,echoPane;
uniform float bloom,time,grain,exposure,saturation,menu,ripple,aspect,sharpen;uniform vec3 balance,shadowTint,highTint;
/** Contrast, saturation in the dark and in the light, corner shade. */uniform vec4 tone;/** Colour and strength of what is felt at the edge. */uniform vec4 edge;uniform vec2 outline;
const mat3 PRE=${AGX_GLSL[0]},OUTSET=${AGX_GLSL[1]},TO709=${AGX_GLSL[2]};
float light(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float noise(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
#if AIR_ON
/** The half-resolution air, taken from whichever neighbours lie at this pixel's own depth. */
vec4 airHere(vec2 at){
 ivec2 full=span;float z=metres(texelFetch(device,clamp(ivec2(at*vec2(full)),ivec2(0),full-1),0).r);
 vec2 p=at*vec2(full)*.5-.5,f=fract(p);ivec2 b=ivec2(floor(p)),limit=nearSpan-1;vec4 total=vec4(0.0);float sum=0.0;
 for(int i=0;i<4;i++){ivec2 o=ivec2(i&1,i>>1),q=clamp(b+o,ivec2(0),limit);float w=(o.x==1?f.x:1.0-f.x)*(o.y==1?f.y:1.0-f.y)+.02;w/=.002+abs(texelFetch(near,q,0).r-z)/z;total+=texelFetch(air,q,0)*w;sum+=w;}
 return total/sum;
}
#endif
vec3 raw(vec2 at){return min(textureLod(picture,within(at,picturePane),0.0).rgb,vec3(64.0));}
#if SOFTEN
/** Edge smoothing for devices without multisampling, and a touch of crispness when the picture is drawn small. */
#define SQUASH(c) ((c)/((c)+.5))
vec3 bent(vec2 at){return SQUASH(sqrt(raw(at)));}
vec3 flat_(vec3 c){c=.5*c/max(1.0-c,vec3(.002));return c*c;}
vec3 pictureHere(vec2 at){
 vec2 t=1.0/vec2(span);vec3 m=bent(at),a=bent(at-.5*t),b=bent(at+vec2(.5,-.5)*t),c=bent(at+vec2(-.5,.5)*t),d=bent(at+.5*t);
 float M=light(m),A=light(a),B=light(b),E=light(c),D=light(d),high=max(M,max(max(A,B),max(E,D))),low=min(M,min(min(A,B),min(E,D)));
 if(high-low<max(.035,high*.11))return flat_(clamp(m+(m-(a+b+c+d)*.25)*sharpen,min(min(a,b),min(c,min(d,m))),max(max(a,b),max(c,max(d,m)))));
 vec2 g=vec2((A+B)-(E+D),(B+D)-(A+E));g=clamp(g/(min(abs(g.x),abs(g.y))+max((A+B+E+D)*.03125,.0078)),-8.0,8.0)*t;
 vec3 n=(bent(at-g/6.0)+bent(at+g/6.0))*.5,w=n*.5+(bent(at-g*.5)+bent(at+g*.5))*.25;float L=light(w);return flat_(L<low||L>high?n:w);
}
#else
vec3 pictureHere(vec2 at){return raw(at);}
#endif
vec3 sigmoid(vec3 x){vec3 a=x*x,b=a*a;return 15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232;}
/** AgX with the grade between its curve and its outset, where colours cannot leave the gamut. */
vec3 develop(vec3 c){
 vec3 v=sigmoid(clamp((log2(max(PRE*c,vec3(1e-10)))+12.47393)/16.5,0.0,1.0));const float p=.22;float q=1.0/(1.0+(tone.x-1.0)*.35);
 v=mix(p*pow(max(v,0.0)/p,vec3(tone.x)),1.0-(1.0-p)*pow(max(1.0-v,0.0)/(1.0-p),vec3(q)),step(vec3(p),v));
 float l=light(v),h=smoothstep(.10,.55,l);v=l+(v-l)*mix(tone.y,tone.z,h)*saturation;
 v=max(v+shadowTint*(1.0-smoothstep(0.0,.42,l))*(.25+.75*smoothstep(0.0,.10,l))+highTint*h,0.0);
 return clamp(TO709*pow(max(OUTSET*v,0.0),vec3(2.2)),0.0,1.0);
}
void main(){
 vec2 at=uv,d=uv*2.0-1.0;
 // Time stops: one ring runs outward through the picture.
 if(ripple>0.0){float r=length(d*vec2(aspect,1.0)),w=(1.0-smoothstep(0.0,.12,abs(r-ripple*2.2)))*(1.0-ripple);at+=d/max(r,.05)*w*.010;}
 vec3 c=pictureHere(at);
 #if AIR_ON
 vec4 a=airHere(at);float shade=a.a;
 // Contact shading takes light away from what is lit softly, not from the lamps themselves.
 c*=mix(vec3(shade)/(1.0-(1.0-shade)*vec3(.34,.24,.16)),vec3(1.0),smoothstep(.6,2.4,light(c)));c+=a.rgb;
 #endif
 #if HALO_ON
 c=mix(c,textureLod(halo,within(at,haloPane),0.0).rgb,max(bloom,menu*.9));
 #endif
 float r2=dot(d*d,vec2(1.0,.8))/1.8;c*=balance*(1.0-tone.w*clamp((r2-.12)/.88,0.0,1.0))*exposure*(1.0-.45*menu);
 c=develop(c);vec3 s=mix(c*12.92,1.055*pow(max(c,vec3(1e-6)),vec3(1.0/2.4))-.055,step(vec3(.0031308),c));
 // A soft frame of rounded corners over at most .28 of the picture; what is felt never covers what is there.
 vec2 q=d*d;s=mix(s,edge.rgb,edge.a*smoothstep(.885,1.17,sqrt(sqrt(dot(q,q)))));
 // The mirror shows the unseen as pale outlines.
 if(outline.x>0.0){vec2 e=1.5*outline.y*vec2(1.0/aspect,1.0);float f=textureLod(echo,within(uv,echoPane),0.0).a,b=abs(f-textureLod(echo,within(uv+vec2(e.x,0.0),echoPane),0.0).a)+abs(f-textureLod(echo,within(uv+vec2(0.0,e.y),echoPane),0.0).a);s=mix(s,vec3(.66,.80,.79),outline.x*clamp(f*.35+b*1.6,0.0,.75));}
 float l=light(s),speck=noise(gl_FragCoord.xy+fract(time)*vec2(311.7,173.3)),fine=noise(gl_FragCoord.yx+fract(time*.77)*vec2(97.1,211.9));
 s+=(speck-.5)*grain*(1.0-.55*l)*(.35+.65*clamp(l*12.0,0.0,1.0))+(speck+fine-1.0)/255.0;
 result=vec4(s,1.0);
}`;
