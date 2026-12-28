import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createEffects} from '../app/shrine-effects.ts';
import {CALM} from '../app/frame-pipeline.ts';
import {lampFieldUniforms} from '../app/lamp-field-finish.ts';
import {lanternBody} from '../app/lantern-body.ts';

/** A WebGL 2 context that draws nothing but keeps the books on every object it hands out. */
function bookkeeper(){
 const names:string[]=[],live=new Map<object,string>(),twice:string[]=[],code=(name:string)=>names.indexOf(name)+1||names.push(name),limits:Record<string,unknown>={VERSION:'WebGL 2.0',SHADING_LANGUAGE_VERSION:'WebGL GLSL ES 3.00',MAX_SAMPLES:4,SCISSOR_BOX:[0,0,1,1],VIEWPORT:[0,0,1,1]};
 const answers:Record<string,(first:never,second:never)=>unknown>={getParameter:(p:number)=>limits[names[p-1]]??4096,getExtension:(name:string)=>name==='EXT_color_buffer_float'?{}:null,getSupportedExtensions:()=>[],getContextAttributes:()=>({}),getShaderPrecisionFormat:()=>({precision:23}),
  getProgramParameter:(_:object,p:number)=>names[p-1].startsWith('ACTIVE')?0:true,getShaderParameter:()=>true,getProgramInfoLog:()=>'',getShaderInfoLog:()=>'',checkFramebufferStatus:()=>code('FRAMEBUFFER_COMPLETE'),getUniformLocation:()=>null,getAttribLocation:()=>-1};
 const gl=new Proxy({},{get:(_,name:string)=>/^[A-Z][A-Z\d_]*$/.test(name)?code(name):(a:never,b:never)=>{
  if(name in answers)return answers[name](a,b);if(name.startsWith('create')){const made={};live.set(made,name.slice(6));return made;}
  if(name.startsWith('delete')&&a&&!live.delete(a))twice.push(name);
 }});
 return {canvas:{style:{},addEventListener(){},removeEventListener(){},getContext:(kind:string)=>kind==='webgl2'?gl:null} as unknown as HTMLCanvasElement,twice,
  /** What the graphics card still holds. three drops the sources of a shader only when it is first drawn with. */
  held(){const n:Record<string,number>={};for(const kind of live.values())if(kind!=='Shader')n[kind]=(n[kind]??0)+1;return n;}};
}

test('a frame pipeline releases every render target, depth texture and material exactly once after any sequence of quality changes',t=>{
 const card=bookkeeper(),renderer=new THREE.WebGLRenderer({canvas:card.canvas,antialias:false}),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(70,16/9,.08,180);renderer.setSize(320,180,false);renderer.render(scene,camera);
 const empty=card.held(),used=new Map<THREE.Material,number>(),compile=renderer.compile,dispose=THREE.Material.prototype.dispose;let seed=11,most=0;const random=(n:number)=>Math.floor((seed=(seed*16807)%2147483647)/2147483647*n);
 t.mock.method(renderer,'compile',function(this:THREE.WebGLRenderer,...a:Parameters<typeof compile>){const m=(a[0] as THREE.Mesh).material as THREE.Material;if(!used.has(m))used.set(m,0);return compile.apply(this,a);});
 t.mock.method(THREE.Material.prototype,'dispose',function(this:THREE.Material){if(used.has(this))used.set(this,used.get(this)!+1);dispose.call(this);});
 for(let round=0;round<60;round++){
  const effects=createEffects(renderer,scene,camera,lampFieldUniforms(),round%2===1),told:string[]=[];used.clear();effects.pipeline.warm();
  const does:[string,()=>void][]=[...(['low','medium','high','ultra'] as const).map(q=>[q,()=>effects.configure(q)] as [string,()=>void]),['shrink',()=>effects.pipeline.adapt([1,.84,.7][random(3)],random(4))],['window',()=>{renderer.setSize(200+random(300),100+random(200),false);effects.resize();}],['warm',()=>effects.pipeline.warm()],...['frame','frame','mirror','menu'].map(kind=>[kind,()=>effects.render(kind==='mirror',{mood:kind==='menu'?{...CALM,menu:1}:CALM})] as [string,()=>void])];
  for(let steps=random(20);steps>0;steps--){const [name,act]=does[random(does.length)];told.push(name);act();most=Math.max(most,card.held().Texture);}
  effects.dispose();assert.deepEqual(card.held(),empty,'left behind after '+told.join(', '));assert.deepEqual(card.twice,[],'released twice after '+told.join(', '));assert.equal(used.size,6);for(const [m,times] of used)assert.equal(times,1,m.uuid);
 }
 assert.ok(most>empty.Texture+13,'the pictures really were on the card');
});

test('a lower quality gives back the pictures that only the higher one needed',()=>{
 const card=bookkeeper(),renderer=new THREE.WebGLRenderer({canvas:card.canvas,antialias:false}),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(70,16/9,.08,180),all=['low','medium','high','ultra'] as const;renderer.setSize(320,180,false);
 for(const mobile of [false,true]){
  const pictures=(...qualities:(typeof all)[number][])=>{const effects=createEffects(renderer,scene,camera,lampFieldUniforms(),mobile);for(const q of qualities){effects.configure(q);effects.render();}const {Texture,Renderbuffer=0}=card.held();effects.dispose();return Texture+Renderbuffer;};
  // One small step of the glow may stay: the higher quality has drawn it, and the lower one merely keeps it.
  const alone=all.map(q=>pictures(q));all.forEach((before,i)=>all.forEach((after,j)=>{const extra=pictures(before,after)-alone[j];assert.ok(extra===0||extra===1&&i>j,`${extra} pictures too many for ${after} after ${before} on a ${mobile?'phone':'computer'}`);}));
 }
});

test('both fitted lantern bodies have nondegenerate indexed surfaces and visible outward faces',()=>{
 for(const large of [false,true]){
  const body=lanternBody(large);
  const shadePosition=body.shade.getAttribute('position'),shadeUV=body.shade.getAttribute('uv');
  body.shade.computeBoundingBox();const {min,max}=body.shade.boundingBox!;
  for(let i=0;i<shadeUV.count;i++)assert.ok(Math.abs(shadeUV.getY(i)-(shadePosition.getY(i)-min.y)/(max.y-min.y))<1e-6,'each shade must map bottom-to-top independently of its size');
  const placed=body.shade.clone().translate(76,7.5,-152);
  assert.deepEqual(Array.from(placed.getAttribute('uv').array),Array.from(shadeUV.array),'placing a lantern must preserve its internal light gradient');placed.dispose();
  for(const g of [body.shade,body.caps,body.ribs]){
   assert.ok(g.index);const p=g.getAttribute('position'),n=g.getAttribute('normal');
   for(let i=0;i<p.count;i++){assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)));assert.ok(Math.abs(new THREE.Vector3().fromBufferAttribute(n,i).length()-1)<.001);assert.ok(p.getY(i)>=body.bottom-1e-6&&p.getY(i)<=body.top+1e-6);}
   for(let i=0;i<g.index.count;i+=3){const a=new THREE.Vector3().fromBufferAttribute(p,g.index.getX(i)),b=new THREE.Vector3().fromBufferAttribute(p,g.index.getX(i+1)),c=new THREE.Vector3().fromBufferAttribute(p,g.index.getX(i+2));assert.ok(b.sub(a).cross(c.sub(a)).length()>1e-9);}
  }
  const mesh=new THREE.Mesh(body.shade,new THREE.MeshBasicMaterial());mesh.updateMatrixWorld();assert.ok(new THREE.Raycaster(new THREE.Vector3(0,0,2),new THREE.Vector3(0,0,-1)).intersectObject(mesh).length>0);mesh.material.dispose();body.shade.dispose();body.caps.dispose();body.ribs.dispose();
 }
});
