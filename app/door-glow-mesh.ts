import * as THREE from 'three';
import {DARK,type GlowDoor} from './dark-sight.ts';
import {FLAME} from './crossing-lanterns.ts';

/** The faint light of a bead at the foot of a closed door: a wash up the paper and a tongue across the corridor floor.
 * One additive draw, drawn on the visitor's side of the leaf only; nothing at all is submitted in the light. */
export function createDoorGlow(scene:THREE.Scene,doors:readonly GlowDoor[],paper:boolean,o:{width?:number;/** Height of relief above the flat floor. */lift?:(x:number,z:number,floor?:number)=>number}={}):{update(data:Float32Array,count:number,seconds:number):void;dispose():void}{
 // Added to paper that some lamp already lights, a pale tint would only look like more lamp: the glow is deeper than the flame.
 const tint=(hex:string,gain:number)=>{const c=new THREE.Color(hex);return c.setRGB(c.r*(.35+.65*c.r)*gain,c.g*(.35+.65*c.g)*gain,c.b*(.35+.65*c.b)*gain);};
 const width=o.width??2.9,geometry=new THREE.InstancedBufferGeometry(),at=(count:number,size:number)=>new THREE.InstancedBufferAttribute(new Float32Array(count*size),size).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
 // y is the height on the leaf, z the way out over the floor; the two sheets share the sill.
 geometry.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1.9,0,-.5,1.9,0,-.5,0,0,.5,0,0,.5,0,1.6,-.5,0,1.6],3));geometry.setIndex([0,1,2,0,2,3,4,6,5,4,7,6]);
 const place=at(DARK.capacity,4),light=at(DARK.capacity,3);geometry.setAttribute('glowPlace',place);geometry.setAttribute('glowLight',light);
 const material=new THREE.ShaderMaterial({uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),glowTime:{value:0},glowPaper:{value:paper?1:0},glowWidth:{value:width},glowTints:{value:[tint(FLAME.blue,1.9),tint(FLAME.red,1.65),tint(FLAME.gold,1.4)]}},
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,
  vertexShader:`attribute vec4 glowPlace;attribute vec3 glowLight;uniform float glowTime,glowWidth;uniform vec3 glowTints[3];varying vec3 vAt;varying vec3 vGlow;varying float vSheet;
#include <fog_pars_vertex>
void main(){
 bool x=glowPlace.w>.5;float side=(x?cameraPosition.z-glowPlace.z:cameraPosition.x-glowPlace.x)<0.0?-1.0:1.0,outward=side*(.082+position.z);
 vAt=vec3(position.x*glowWidth,position.y,position.z);vSheet=gl_VertexID<4?0.0:1.0;
 vGlow=glowTints[int(glowLight.x+.5)]*glowLight.y*(.85+.15*sin(glowTime*2.02683+glowLight.z));
 vec4 mvPosition=viewMatrix*vec4(glowPlace.xyz+vec3(x?vAt.x:outward,vAt.y+vSheet*.012,x?outward:vAt.x),1.0);gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`,
  fragmentShader:`uniform float glowPaper,glowWidth,glowTime;varying vec3 vAt;varying vec3 vGlow;varying float vSheet;
#include <fog_pars_fragment>
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0)),f.x),f.y);}
void main(){
 float a,edge=1.0-smoothstep(glowWidth*.30,glowWidth*.5,abs(vAt.x)+vAt.z*.10),cloud=.72+.56*noise(vec2(vAt.x*2.2,(vAt.y+vAt.z)*2.6-glowTime*.11));
 if(vSheet<.5){
  // The sill is the brightest line; above it only paper lets light through, dimmed by its lattice.
  float sill=exp(-vAt.y/.022)*1.5,wood=smoothstep(.0,.01,vAt.y)*(1.0-smoothstep(.10,.13,vAt.y))*.10;
  vec2 grid=abs(fract(vec2(vAt.x/.245+.5,vAt.y/.32))-.5)*vec2(.245,.32);float bars=smoothstep(.006,.014,min(grid.x,grid.y));
  // Eyes that are used to the dark see even the last of it, so it has to end before the sheet does.
  a=sill+wood+glowPaper*step(.12,vAt.y)*exp(-(vAt.y-.12)/.35)*(1.0-smoothstep(.9,1.85,vAt.y))*(.25+.75*bars);
 }else a=exp(-vAt.z/.55)*(1.0-smoothstep(1.25,1.6,vAt.z))+.5*exp(-vAt.z/.03);
 vec3 c=vGlow*(.55*a*edge*cloud);
 #ifdef USE_FOG
  c*=exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
 #endif
 gl_FragColor=vec4(c,1.0);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`});
 material.name='door-glow';const mesh=new THREE.Mesh(geometry,material);mesh.name='door-glow';mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.renderOrder=2;mesh.userData.mountainLifted=mesh.userData.mountainTerrain=true;scene.add(mesh);
 const byIndex=new Map(doors.map(d=>[d.index,{d,y:d.floor+(o.lift?.(d.x,d.z,d.floor)??0)}]));let frames=0;
 return {
  update(data,count,seconds){
   material.uniforms.glowTime.value=seconds%4096;let n=0;
   for(let i=0;i<Math.min(count,DARK.capacity);i++){const door=byIndex.get(data[i*3]);if(!door)continue;const {d,y}=door;place.setXYZW(n,d.x,y,d.z,d.alongX?1:0);light.setXYZ(n,data[i*3+1],data[i*3+2],d.phase);n++;}
   // One unlit door in the first frames lets the warm-up build the shader; after that an empty list costs nothing.
   const first=doors[0];if(!n&&first&&frames<8){place.setXYZW(0,first.x,first.floor,first.z,first.alongX?1:0);light.setXYZ(0,0,0,0);n=1;}
   frames++;geometry.instanceCount=n;mesh.visible=n>0;if(n)for(const b of [place,light]){b.clearUpdateRanges();b.addUpdateRange(0,n*b.itemSize);b.needsUpdate=true;}
  },
  dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();},
 };
}
