import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {finiteFixture,finiteSceneFixtures} from '../app/finite-fixture.ts';
import {floorMirrorUniforms} from '../app/floor-mirror.ts';
import {lampFieldFinish,lampFieldUniforms} from '../app/lamp-field-finish.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';
import {createWorldMaterials} from '../app/world-materials.ts';
import {dressSurfaces} from '../app/world-surfaces.ts';

const context=new Proxy({},{get:(_,k)=>k==='createImageData'||k==='getImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4),width:w,height:h}):k==='createRadialGradient'||k==='createLinearGradient'?()=>({addColorStop(){}}):k==='measureText'?()=>({width:1}):()=>{},set:()=>true});
(globalThis as unknown as Record<string,unknown>).document={createElement:()=>({width:1,height:1,getContext:()=>context}),createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(_:string){}})};
/** A page keeps the pictures it has: the first stage waits for each of them, the second one gets them at once. */
const kept=new Set<string>(),arrivals:(()=>void)[]=[];
THREE.TextureLoader.prototype.load=function(url:string,done?:(t:THREE.Texture<HTMLImageElement>)=>void){const t=new THREE.Texture({width:4,height:4} as HTMLImageElement);if(kept.has(url))done?.(t);else arrivals.push(()=>{kept.add(url);done?.(t);});return t;};
const arrive=()=>{while(arrivals.length)for(const f of arrivals.splice(0))f();};
type Texts={vertexShader:string;fragmentShader:string};
const composed=(m:THREE.MeshStandardMaterial):Texts=>{const s={uniforms:{},defines:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};m.onBeforeCompile(s as never,{} as never);return s;};
/** What a text declares, with how often. */
function declared(text:string){const n=new Map<string,number>();for(const [,name] of text.matchAll(/^\s*(?:(?:flat|highp|mediump|lowp)\s+)*(?:attribute|varying|uniform|in|out)\s+(?:(?:highp|mediump|lowp)\s+)?\w+\s+(\w+)/gm))n.set(name,(n.get(name)??0)+1);return n;}

const all=Object.keys(STAGES) as StageId[],next=(s:StageId)=>all[(all.indexOf(s)+1)%all.length];
for(const first of all)test(`${first}, then ${next(first)} in the same page, from low to high and back: no shader declares a name twice, and no two texts share a key`,()=>{
 kept.clear();arrivals.length=0;
 // A renderer keeps its programs by key; one that finds another text under the same key paints a surface with the wrong shader.
 const texts=new Map<string,Texts>();let edged=0;
 for(const [n,stage] of [first,next(first)].entries()){
  // Every stage comes first once and second once, and one of the two is on a phone.
  const mobile=all.indexOf(first)%2>0;
  const hotel=stage==='ultrareal',{mats}=createWorldMaterials(stage==='outer'),lamps=lampFieldUniforms(),lit=(m:THREE.MeshStandardMaterial)=>{if(hotel)finiteFixture(m);lampFieldFinish(m,lamps,{sag:hotel,lift:3});};
  const scene=new THREE.Scene(),box=new THREE.BoxGeometry();for(const m of Object.values(mats))scene.add(new THREE.Mesh(box,m));
  const surfaces=dressSurfaces({stage,mats,anisotropy:4,mobile,lit,lampUniforms:lamps,floorUniforms:floorMirrorUniforms()});
  const sound=(when:string)=>{for(const [name,m] of Object.entries(mats))if(m instanceof THREE.MeshStandardMaterial){
   const s=composed(m),where=`${stage}${n?' second':''}, ${mobile?'phone':'computer'}, ${when}: ${name}`,key=stage+n+mobile+m.type+m.customProgramCacheKey(),known=texts.get(key);
   for(const [kind,text] of [['vertex',s.vertexShader],['fragment',s.fragmentShader]] as const)for(const [what,times] of declared(text))assert.equal(times,1,`${where} declares ${what} ${times} times in its ${kind} shader`);
   if(declared(s.vertexShader).has('aEdge'))edged++;
   if(known)assert.ok(known.vertexShader===s.vertexShader&&known.fragmentShader===s.fragmentShader,where+' shares a key with another text');else texts.set(key,s);
  }};
  sound('at first');finiteSceneFixtures(scene,lit);sound('lit');
  for(const quality of ['low','medium','high','ultra','high','low','high'] as const){surfaces.setQuality(quality);sound(quality);arrive();sound(quality+' with pictures');finiteSceneFixtures(scene,lit);sound(quality+' lit again');}
  surfaces.dispose();
 }
 assert.ok(edged>100,'edges are drawn at all');
});
