import * as THREE from 'three';
import type {FloorMirrorUniforms} from '../floor-mirror.ts';
import type {LampFieldUniforms} from '../lamp-field-finish.ts';
import type {P3} from './joinery.ts';
import type {Placed} from './types.ts';

/** The pond stands a hand below the boards, and the way across it lies two centimetres under water: slabs above the
 * surface would hide what hangs below it exactly from the place where everybody first looks at it. */
export const WATER=-.14,SUNK=-.16;
/** The sunk way as the eye finds it: cut slabs, or the open grating of a cistern. */
export type PondLook='mirror'|'clear';

// ---- What the bells have changed ---------------------------------------------------------------------------------------
const hours=new WeakMap<Placed,number>();
/** Bells that have reached a court, 0–3. The rule writes it once nobody looks, the picture reads it. */
export const courtHour=(p:Placed)=>hours.get(p)??0;
export const setCourtHour=(p:Placed,count:number)=>{hours.set(p,count);};
/** Every court that only counts bells has this rule. */
export const bellRule=(p:Placed)=>{setCourtHour(p,0);return {state:()=>courtHour(p),toll:(count:1|2|3)=>setCourtHour(p,count),reset:()=>setCourtHour(p,0)};};

// ---- Painted timber: geometry that carries its own light ----------------------------------------------------------------
export type Rgb=readonly [number,number,number];
/** From which bell to which, both included. */
export type Hours=readonly [from:number,to:number];
export const ALWAYS:Hours=[0,3],NEVER:Hours=[9,9];
/** A flame that colours what stands near it. `rgb` is radiance on white at one metre. */
export type Flame=readonly [x:number,y:number,z:number,rgb:Rgb];
export type Paint={rgb:Rgb;/** Share of moonlight that gets here. */open?:number;/** Shines by itself. */glow?:Rgb;/** Mark for the lens glow. */lamp?:number;/** Seen from both sides. */both?:boolean;/** Ground: neighbouring pieces hardly differ. */even?:boolean;
  /** Bells during which it stands there, and during which its flames burn. */show?:Hours;burn?:Hours};
type Night={sky:Rgb;ground:Rgb;moon:Rgb;from:P3};
/** Skylight, light from below and moon, as radiance on white; the moon stands as in open-sky.ts. */
export const MOONLIT:Night={sky:[.050,.082,.170],ground:[.012,.013,.018],moon:[.115,.150,.215],from:[-.187,.438,-.879]};
export const DROWNED:Night={sky:[.034,.100,.094],ground:[.012,.036,.034],moon:[.050,.135,.122],from:[0,1,0]};
const TOP=4,pack=(v:number)=>Math.round(255*Math.sqrt(Math.min(1,Math.max(0,v)/TOP)));

/** Collects quads in metres above the water (`mirrored`) or above the bed and turns them into one geometry with one draw.
 * What hangs in the water is a picture, not a building: the flashlight must not light it, and lamps up here do not
 * reach it. So its light is worked out once while the world is built, and the phone only mixes two colours. */
export class Below{
  private p:number[]=[];private cold:number[]=[];private warm:number[]=[];private hours:number[]=[];private index:number[]=[];
  private paint:Paint={rgb:[.1,.1,.1]};private flames:readonly Flame[]=[];
  constructor(private readonly mirrored:boolean,private readonly night:Night,private readonly random:()=>number,/** Height of the bed when nothing is mirrored. */private readonly bed=0){}
  get triangles(){return this.index.length/3;}
  use(paint:Paint){this.paint=paint;return this;}
  light(flames:readonly Flame[]){this.flames=flames;return this;}
  /** Corners anticlockwise from the visible side. */
  quad(a:P3,b:P3,c:P3,d:P3){
    this.put(a,b,c,d);if(this.paint.both)this.put(b,a,d,c);
  }
  private put(a:P3,b:P3,c:P3,d:P3){
    const {rgb,open=0,glow,lamp=0,show=ALWAYS,burn=ALWAYS,even}=this.paint,{sky,ground,moon,from}=this.night,o=this.p.length/3;
    const ux=c[0]-a[0],uy=c[1]-a[1],uz=c[2]-a[2],vx=d[0]-b[0],vy=d[1]-b[1],vz=d[2]-b[2];
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
    // No two boards take light alike; without it large painted faces look moulded.
    const worn=even?.96+.08*this.random():.84+.32*this.random(),facing=open*Math.max(0,nx*from[0]+ny*from[1]+nz*from[2]);
    for(const q of [a,b,c,d]){
      this.p.push(q[0],this.mirrored?WATER-q[1]:this.bed+q[1],q[2]);
      for(let i=0;i<3;i++)this.cold.push(pack(rgb[i]*worn*(sky[i]*(.5+.5*ny)*(.35+.65*open)+ground[i]*(.5-.5*ny)+moon[i]*facing)));this.cold.push(255);
      let r=glow?.[0]??0,g=glow?.[1]??0,e=glow?.[2]??0;
      if(!glow)for(const [x,y,z,f] of this.flames){
        const dx=x-q[0],dy=y-q[1],dz=z-q[2],s=dx*dx+dy*dy+dz*dz,k=Math.max(0,(dx*nx+dy*ny+dz*nz)/Math.sqrt(s+1e-6)+.18)/1.18/(s+.12)*worn;r+=f[0]*k*rgb[0];g+=f[1]*k*rgb[1];e+=f[2]*k*rgb[2];}
      this.warm.push(pack(r),pack(g),pack(e),Math.round(lamp*255));this.hours.push(show[0],show[1],burn[0],burn[1]);
    }
    if(this.mirrored)this.index.push(o,o+2,o+1,o,o+3,o+2);else this.index.push(o,o+1,o+2,o,o+2,o+3);
  }
  build():THREE.BufferGeometry{
    const g=new THREE.BufferGeometry(),n=this.p.length/3;
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(this.p),3));g.setAttribute('cold',new THREE.BufferAttribute(new Uint8Array(this.cold),4,true));g.setAttribute('warm',new THREE.BufferAttribute(new Uint8Array(this.warm),4,true));
    g.setAttribute('hours',new THREE.BufferAttribute(new Uint8Array(this.hours),4));g.setIndex(new THREE.BufferAttribute(n<65536?new Uint16Array(this.index):new Uint32Array(this.index),1));
    this.p=[];this.cold=[];this.warm=[];this.hours=[];this.index=[];g.computeBoundingSphere();return g;
  }
}
/** One side of something square: `u` runs along it, `out` away from its middle, `h` up. */
export type Side=(u:number,out:number,h:number)=>P3;
export const SIDES:readonly Side[]=([[1,0],[0,1],[-1,0],[0,-1]] as const).map(([a,b])=>(u:number,out:number,h:number):P3=>[a*u+b*out,h,-b*u+a*out]);
export const shift=(f:Side,x:number,z:number):Side=>(u,out,h)=>{const p=f(u,out,h);return [p[0]+x,p[1],p[2]+z];};
/** The same upright rectangle, underside and top on any side. */
export const face=(b:Below,f:Side,u0:number,u1:number,h0:number,h1:number,out:number)=>b.quad(f(u0,out,h0),f(u1,out,h0),f(u1,out,h1),f(u0,out,h1));
export const under=(b:Below,f:Side,u0:number,u1:number,o0:number,o1:number,h:number)=>b.quad(f(u1,o1,h),f(u0,o1,h),f(u0,o0,h),f(u1,o0,h));
export const over=(b:Below,f:Side,u0:number,u1:number,o0:number,o1:number,h:number)=>b.quad(f(u0,o1,h),f(u1,o1,h),f(u1,o0,h),f(u0,o0,h));
/** A member that stands out from o0 to o1. The side nobody can see is named by the caller and left out. */
export const stick=(b:Below,f:Side,u0:number,u1:number,h0:number,h1:number,o0:number,o1:number,parts:string)=>{
  if(parts.includes('f'))face(b,f,u0,u1,h0,h1,o1);
  if(parts.includes('s')){b.quad(f(u0,o0,h0),f(u0,o1,h0),f(u0,o1,h1),f(u0,o0,h1));b.quad(f(u1,o1,h0),f(u1,o0,h0),f(u1,o0,h1),f(u1,o1,h1));}
  if(parts.includes('u'))under(b,f,u0,u1,o0,o1,h0);if(parts.includes('t'))over(b,f,u0,u1,o0,o1,h1);
};

// ---- The two shaders ----------------------------------------------------------------------------------------------------
/** Slope of the surface: three long swells, slow enough that nobody waits for something to rise. */
const RIPPLE=`uniform float clock,calm;
vec2 ripple(vec2 p){float a=dot(p,vec2(2.1,.8))-clock*.55+sin(p.y*.43)*1.7,b=dot(p,vec2(-1.3,3.3))+clock*.41+sin(p.x*.37)*1.3,c=dot(p,vec2(4.9,-3.7))-clock*.93;
 return calm*(cos(a)*vec2(.0110,.0042)+cos(b)*vec2(-.0032,.0082)+cos(c)*vec2(.0032,-.0024));}
`;
const OUT=`#include <tonemapping_fragment>
 #include <colorspace_fragment>`;
const BELOW_VERTEX=`attribute vec4 cold,warm,hours;uniform float hour,level,thick;uniform vec4 lampMix;uniform vec3 lampTone;varying vec4 light;varying float murk;
${RIPPLE}#include <fog_pars_vertex>
void main(){
 vec4 world=modelMatrix*vec4(position,1.0);float down=level-world.y,above=max(cameraPosition.y-level,.05),share=above/(above+max(down,0.0));
 // The swell bends the ray where it passes the surface, so everything seen through one spot of water moves together.
 world.xz+=ripple(mix(cameraPosition.xz,world.xz,share))*min(max(down,0.0),7.0)*1.1;
 vec4 mvPosition=viewMatrix*world;gl_Position=projectionMatrix*mvPosition;
 // Not there at this hour: all corners fall into one point behind the eye.
 if(hour<hours.x-.5||hour>hours.y+.5)gl_Position=vec4(0.0,0.0,-2.0,1.0);
 float burns=step(hours.z-.5,hour)*step(hour,hours.w+.5);
 // These lamps hang in no list of the house, but they burn low with all others when the bell strikes, and turn cold with them.
 burns*=lampMix.w;
 light=vec4(cold.rgb*cold.rgb*${TOP}.0+warm.rgb*warm.rgb*${TOP}.0*burns*lampTone,warm.a*burns);
 murk=thick>0.0?exp(-thick*distance(cameraPosition,world.xyz)*(1.0-share)):1.0;
 #include <fog_vertex>
}`;
const BELOW_FRAGMENT=`uniform vec3 deep;varying vec4 light;varying float murk;
#include <common>
#include <fog_pars_fragment>
void main(){
 gl_FragColor=vec4(mix(deep,light.rgb,murk),1.0);
 #include <fog_fragment>
 // Alpha above one marks lamps for the lens glow.
 gl_FragColor.a=1.0+light.a*murk;
 ${OUT}
}`;
/** Way: up to three rectangles x1,z1,x2,z2 of the sunk path. Beam: the visitor's flashlight. */
const POND_FRAGMENT=(clear:boolean,mirror:boolean)=>`varying vec3 at;uniform vec4 way[3],beamAt,beamWay;uniform vec3 tint,moonWay,moonColor;uniform float moon,lit;uniform vec4 shine;
${RIPPLE}uniform vec4 streakLamp[8],lampMix;uniform vec3 streakColor[8],lampTone;uniform int streakCount;
${mirror?'uniform sampler2D floorMirror;uniform mat4 floorMatrix;uniform vec3 floorPlane;':''}
#include <common>
#include <fog_pars_fragment>
float chance(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float inside(vec2 p,vec4 r,float soft){vec2 d=max(r.xy-p,p-r.zw);return 1.0-smoothstep(-soft,soft,max(d.x,d.y));}
void main(){
 vec3 eye=cameraPosition-at;float far=length(eye);eye/=far;float steep=clamp(eye.y,0.0,1.0),grazing=pow(1.0-steep,5.0);
 vec2 slope=ripple(at.xz),fine=calm*.006*vec2(cos(at.x*13.0+at.z*7.0-clock*1.9),cos(at.z*15.0-at.x*6.0+clock*1.6))/(1.0+.02*far*far);
 vec3 up=normalize(vec3(-slope.x-fine.x,1.0,-slope.y-fine.y)),c=tint;float cover=${clear?'mix(.20,.62,grazing)':'mix(.34,.12,grazing)'};c*=cover;
 // ---- the way under two centimetres of water: clear under one's feet, gone a few steps on ----
 float soft=max(fwidth(at.x),fwidth(at.z))+.012,stone=0.0,tone=1.0;
 ${clear?`for(int i=0;i<3;i++)stone=max(stone,inside(at.xz,way[i],soft));
 // Bars of the grating, a flat mean where they are finer than a pixel.
 vec2 bars=abs(fract(at.xz*vec2(9.0,2.2))-.5),w=fwidth(at.xz*vec2(9.0,2.2))+.02;vec2 line=mix(smoothstep(vec2(.36)-w,vec2(.36)+w,bars),vec2(.30,.16),smoothstep(.25,.7,w));
 stone*=max(line.x,line.y*.9);tone=.75+.5*chance(floor(at.xz*2.0));`
 :`for(int i=0;i<3;i++){vec4 r=way[i];vec2 p=at.xz;float n=floor((p.y-r.y)/1.24),wide=r.z-r.x>3.0?1.24:9.0,m=floor((p.x-r.x)/wide);vec2 cell=vec2(n,m+float(i)*17.0);
  // Hand-cut: no slab quite as wide as the last, joints a finger too broad.
  float nibble=wide>3.0?.13*chance(cell+3.1):0.0;vec4 s=vec4(max(r.x+nibble,r.x+m*wide+.03),r.y+n*1.24+.03,min(r.z-nibble*.7,r.x+(m+1.0)*wide-.03),min(r.w,r.y+(n+1.0)*1.24)-.03);
  float here=inside(p,s,soft);if(here>stone){stone=here;tone=.72+.5*chance(cell);}}
 // Algae, as slow stains; a grain of single points would look like tiles.
 tone*=1.0+.16*sin(at.x*5.1+sin(at.z*3.7)*2.0)*sin(at.z*4.3+sin(at.x*2.9)*2.2);`}
 stone*=smoothstep(.10,.55,steep)*(1.0-smoothstep(${clear?'9.0,17.0':'5.0,10.5'},far))*(1.0-grazing);
 vec3 light=shine.rgb;float torch=0.0;
 if(beamAt.w>0.0){vec3 to=at-beamAt.xyz;float r2=dot(to,to);torch=beamAt.w*smoothstep(beamWay.w,mix(beamWay.w,1.0,.45),dot(to,beamWay.xyz)*inversesqrt(r2))*max(-to.y,.0)*inversesqrt(r2)/(r2+.6)*.3183;}
 // Never so bright that the slabs win over what hangs beneath them: two fingers of water keep most of it.
 light+=vec3(.95,.97,1.0)*torch/(1.0+7.0*torch);
 float veil=stone*${clear?'.44':'.38'};c=mix(c,${clear?'vec3(.10,.12,.115)':'vec3(.135,.145,.140)'}*tone*light,veil);cover=1.0-(1.0-cover)*(1.0-veil);
 ${clear?`// The lamp down there lights the water itself. Seen flat, from the galleries, whoever crosses is black before it; seen from above it gives way to the garden.
 vec2 off=(at.xz-shineAt.xy)/shineAt.zw;c+=vec3(.007,.062,.057)*lit*lampMix.w*exp(-dot(off,off))*(.05+.95*pow(1.0-steep,2.6));`:''}
 // ---- what stands above it ----
 vec3 half_=normalize(eye+moonWay);float glint=max(dot(up,half_),0.0);
 // As small as the moon is; anything wider reads as smoke over the water.
 c+=moonColor*moon*(pow(glint,24000.0)*.9+pow(glint,400.0)*.0025);
 for(int i=0;i<streakCount;i++){vec3 to=streakLamp[i].xyz-at;float r2=dot(to,to);to*=inversesqrt(r2);if(to.y<=0.0)continue;vec3 h=normalize(eye+to);
  // Drawn out toward the eye, as every lamp over water is.
  float d=max(dot(up,h),0.0);c+=streakColor[i]*lampTone*lampMix.x*streakLamp[i].w*(.03+.97*pow(1.0-clamp(dot(eye,h),0.0,1.0),5.0))*(pow(d,1400.0)*9.0+pow(d,180.0)*.5)*to.y/(r2+2.0);}
 ${mirror?`// A picture taken from an upper storey shows other things, ten metres off.
 if(floorPlane.y>0.0&&abs(floorPlane.x-at.y)<1.0){
  // The picture was taken from the storey's floor, a little above this water: shift the ray by the difference of the two mirrored eyes.
  vec4 seen=floorMatrix*vec4(at.x,2.0*floorPlane.x-at.y,at.z,1.0);vec2 bend=(viewMatrix*vec4(up.x,0.0,up.z,0.0)).xy*.35;
  c+=textureLod(floorMirror,seen.xy/seen.w+bend,1.2).rgb*floorPlane.y*.5*(.10+.90*grazing);}`:''}
 gl_FragColor=vec4(c,cover);
 #ifdef USE_FOG
  float haze=1.0-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*cover,haze);
 #endif
 ${OUT}
}`;
const POND_VERTEX=`varying vec3 at;
#include <fog_pars_vertex>
void main(){vec4 world=modelMatrix*vec4(position,1.0);at=world.xyz;vec4 mvPosition=viewMatrix*world;gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`;

// ---- The pond in the scene ----------------------------------------------------------------------------------------------
/** What the picture needs of the frame. `sees`: whether a cell, in metres, is in sight. */
export type CourtFrame={eye:THREE.Vector3;seconds:number;sees:(x:number,z:number,floor:number)=>boolean;/** Less motion wanted. */still?:boolean;/** Share of the moon that hangs in the sky, 0 at new moon; all of it when left out. */moon?:number};
/** Seconds after which every wave above stands as at the beginning: their speeds are whole hundredths. A large number loses
 * its last digits in the shader, and one cut off anywhere else would make the whole pond jump. */
export const SWELL=200*Math.PI;
export type CourtView={/** Left out of mirrors: they would show the pond in itself. */hidden:readonly THREE.Object3D[];update(frame:CourtFrame):void;/** Shows everything during `draw`, so that its shaders exist before play. */rehearse(draw:()=>void):void;dispose():void};
export type PondSite={scene:THREE.Scene;placed:Placed;look:PondLook;/** What hangs in it, in metres round the court. */below:THREE.BufferGeometry;
  /** Half width of the water, its north and south edge, in local metres, and the sunk way. */half:number;north:number;south:number;way:readonly (readonly [x1:number,z1:number,x2:number,z2:number])[];
  /** Colour of the surface, colour of the depth and how fast it swallows light, light on the slabs, share of the moon. */tint:Rgb;deep:Rgb;thick:number;shine:Rgb;moon:number;/** Light in the water itself: middle and reach. */murk?:readonly [x:number,z:number,w:number,d:number];
  mirror?:FloorMirrorUniforms;lamps?:LampFieldUniforms;beam?:THREE.SpotLight};
/** Two draws: what hangs below, opaque and unlit, and one transparent plane after everything opaque and the sky. */
export function createPond(o:PondSite):CourtView{
  const {scene,placed,look}=o,clear=look==='clear',c=placed.centre,clock={value:0},calm={value:1},foot=placed.level??0,level={value:foot+WATER};
  const v3=(a:Rgb|P3)=>({value:new THREE.Vector3(a[0],a[1],a[2])}),fog=()=>THREE.UniformsUtils.clone(THREE.UniformsLib.fog) as Record<string,THREE.IUniform>;
  const none={streakLamp:{value:Array.from({length:8},()=>new THREE.Vector4())},streakColor:{value:Array.from({length:8},()=>new THREE.Color(0,0,0))},streakCount:{value:0},lampTone:{value:new THREE.Vector3(1,1,1)},lampMix:{value:new THREE.Vector4(0,0,0,1)}},from=o.lamps??none,burning={lampTone:from.lampTone,lampMix:from.lampMix};
  const below=new THREE.ShaderMaterial({name:'court-below',fog:true,uniforms:{...fog(),clock,calm,level,hour:{value:0},thick:{value:o.thick},deep:v3(o.deep),...burning},vertexShader:BELOW_VERTEX,fragmentShader:BELOW_FRAGMENT});
  const way=Array.from({length:3},(_,i)=>{const r=o.way[i];return r?new THREE.Vector4(c.x+r[0],c.z+r[1],c.x+r[2],c.z+r[3]):new THREE.Vector4(9e3,9e3,9e3,9e3);});
  const m=o.murk??[0,0,1,1],beamAt=new THREE.Vector4(),beamWay=new THREE.Vector4(0,-1,0,1),glow={value:1};
  const water=new THREE.ShaderMaterial({name:'court-water',fog:true,transparent:true,depthWrite:false,
    // Colour is already weighed; the picture's alpha belongs to the lens glow and must survive.
    blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
    uniforms:{...fog(),clock,calm,tint:v3(o.tint),way:{value:way},beamAt:{value:beamAt},beamWay:{value:beamWay},moonWay:v3(MOONLIT.from),moonColor:v3([.80,.90,1]),moon:{value:o.moon},shine:{value:new THREE.Vector4(...o.shine,0)},shineAt:{value:new THREE.Vector4(c.x+m[0],c.z+m[1],m[2],m[3])},lit:glow,
      streakLamp:from.streakLamp,streakColor:from.streakColor,streakCount:from.streakCount,...burning,...o.mirror},
    vertexShader:POND_VERTEX,fragmentShader:(clear?'uniform vec4 shineAt;\n':'')+POND_FRAGMENT(clear,!!o.mirror)});
  const hang=new THREE.Mesh(o.below,below),plane=new THREE.Mesh(new THREE.PlaneGeometry(o.half*2,o.south-o.north).rotateX(-Math.PI/2),water);
  hang.name='court-below';plane.name='court-water';
  // Before everything else one can look through: dust, halos and flames hang in front of the water, never behind it, and
  // sorted by distance they would lose light to it as soon as the visitor turns.
  plane.renderOrder=-1;
  hang.position.set(c.x,foot,c.z);plane.position.set(c.x,foot+WATER,c.z+(o.north+o.south)/2);
  for(const mesh of [hang,plane]){mesh.castShadow=mesh.receiveShadow=false;mesh.updateMatrixWorld(true);mesh.matrixAutoUpdate=false;mesh.matrixWorldAutoUpdate=false;scene.add(mesh);}
  const show=(on:boolean)=>{hang.visible=plane.visible=on;},target=new THREE.Vector3();let rehearsing=false;
  return {hidden:[hang,plane],
    update({eye,seconds,sees,still,moon=1}){
      const near=Math.abs(eye.x-c.x)<16&&Math.abs(eye.z-c.z)<16;let seen=near||rehearsing;
      for(let i=0;!seen&&i<placed.cells.length;i++){const k=placed.cells[i];seen=sees(k.x*4,k.z*4,0);}
      show(seen);if(!seen)return;
      clock.value=Number.isFinite(seconds)?seconds%SWELL:0;water.uniforms.moon.value=o.moon*moon;calm.value=still?.3:1;below.uniforms.hour.value=courtHour(placed);glow.value=courtHour(placed)>2?.12:1;
      const beam=o.beam;beamAt.w=0;if(beam?.visible&&beam.intensity>0){beam.getWorldPosition(target);beamAt.set(target.x,target.y,target.z,beam.intensity);beam.target.getWorldPosition(target);target.x-=beamAt.x;target.y-=beamAt.y;target.z-=beamAt.z;target.normalize();beamWay.set(target.x,target.y,target.z,Math.cos(beam.angle));}
    },
    // The rehearsal draws a whole frame, which asks `update` again: from afar that would put the pond away before it is drawn.
    rehearse(draw){const was=hang.visible;rehearsing=true;show(true);try{draw();}finally{rehearsing=false;show(was);}},
    dispose(){for(const mesh of [hang,plane]){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();}}};
}
