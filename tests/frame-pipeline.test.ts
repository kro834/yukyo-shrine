import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {FramePipeline,framePlan} from '../app/frame-pipeline.ts';
import {lampFieldUniforms} from '../app/lamp-field-finish.ts';
import type {GraphicsQuality} from '../app/preferences.ts';

type Pass={kind:'scene'|'quad';material?:THREE.RawShaderMaterial;to:THREE.WebGLRenderTarget|null;area:string};
/** Records what is drawn where, and refuses what WebGL refuses: reading a texture that is being drawn into. */
function studio(quality:GraphicsQuality,{w=1600,h=900,mobile=false,lift=null as number|null}={}){
 const log:Pass[]=[],info={autoReset:true};let target:THREE.WebGLRenderTarget|null=null;const size={w,h};
 const renderer={autoClear:true,shadowMap:{autoUpdate:true},info,toneMappingExposure:1,capabilities:{maxSamples:4},
  getDrawingBufferSize:(v:THREE.Vector2)=>v.set(size.w,size.h),setRenderTarget(t:THREE.WebGLRenderTarget|null){target=t;},clear(){},getClearColor:(c:THREE.Color)=>c,getClearAlpha:()=>1,setClearColor(){},compile(){},
  render(o:THREE.Object3D){
   const scene=o.type==='Scene',material=scene?undefined:(o as THREE.Mesh).material as THREE.RawShaderMaterial;
   for(const u of Object.values(material?.uniforms??{}))assert.ok(!target||u.value!==target.texture&&(!target.depthTexture||u.value!==target.depthTexture),'reads what it draws into');
   log.push({kind:scene?'scene':'quad',material,to:target,area:target?`${target.viewport.z}x${target.viewport.w}`:'canvas'});
  }};
 const scene=new THREE.Scene(),pipeline=new FramePipeline(renderer as unknown as THREE.WebGLRenderer,scene,new THREE.PerspectiveCamera(70,w/h,.08,180),lampFieldUniforms(),mobile,lift);
 pipeline.configure(quality);
 const targets=()=>{const found=new Set<THREE.WebGLRenderTarget>();for(const v of Object.values(pipeline))for(const t of Array.isArray(v)?v:[v])if(t instanceof THREE.WebGLRenderTarget)found.add(t);return [...found];};
 const materials=()=>(pipeline as unknown as {materials:THREE.RawShaderMaterial[]}).materials;
 return {scene,pipeline,log,size,renderer,targets,materials,frame:(view={})=>{log.length=0;pipeline.render(view);return log;}};
}
const passes=(q:GraphicsQuality,mobile:boolean,pixels:number)=>{const p=framePlan(q,mobile,pixels),air=p.slices>0||p.march>0;return 1+(air?4:0)+(p.halo?2*p.halo-1:0)+1;};

test('every quality draws the scene once and then exactly what its plan pays for',()=>{
 for(const [quality,mobile,count] of [['low',false,7],['low',true,7],['medium',false,13],['high',false,15],['ultra',false,15],['medium',true,11]] as const){
  const s=studio(quality,{mobile}),log=s.frame();
  assert.equal(log.filter(p=>p.kind==='scene').length,1);assert.equal(log[0].kind,'scene');assert.equal(log.length,passes(quality,mobile,1440000),quality);assert.equal(log.length,count,quality);
  assert.equal(log.at(-1)!.to,null);assert.equal(log.filter(p=>p.to===null).length,1,'the page is touched once');
  assert.equal(log.filter(p=>p.area==='1600x900').length,1,'only the scene is drawn at full size off screen');
  s.pipeline.dispose();
 }
});
test('the load governor changes what is drawn, never a texture, a sample count or a shader',()=>{
 const s=studio('high');s.frame();let freed=0;for(const t of s.targets())t.addEventListener('dispose',()=>freed++);
 const before=s.targets().map(t=>[t.width,t.height,t.samples].join()),versions=s.materials().map(m=>m.version);
 for(const [scale,tier] of [[.95,0],[.8,0],[.7,1],[.7,2],[.7,3],[1,0],[.7,0]]){s.pipeline.adapt(scale,tier);s.frame();}
 assert.equal(freed,0);assert.deepEqual(s.targets().map(t=>[t.width,t.height,t.samples].join()),before);assert.deepEqual(s.materials().map(m=>m.version),versions);
 assert.equal(s.log[0].area,'1120x630');assert.ok(s.log.some(p=>p.area==='560x315'));assert.equal(s.log.at(-1)!.area,'canvas');
 const u=s.log.at(-1)!.material!.uniforms,pane=u.picturePane.value as THREE.Vector4;assert.ok(Math.abs(pane.x-.7)<1e-9&&pane.z<.7&&pane.z>.699,'the filter never reaches the stale rest of the texture');assert.deepEqual((u.span.value as THREE.Vector2).toArray(),[1120,630]);
 s.pipeline.adapt(.7,3);assert.equal(s.frame().length,2,'air and glow are gone, the scene and the finish stay');
 s.pipeline.adapt(1,0);s.pipeline.skip.air=true;assert.equal(s.frame().length,2*5-1+2,'a report leaves out the air');s.pipeline.skip.glow=true;assert.equal(s.frame().length,2);
 s.pipeline.skip.air=false;assert.equal(s.frame().length,6);assert.deepEqual(s.materials().map(m=>m.version),versions);
});
test('a new page size or quality reallocates, and dispose releases everything once',()=>{
 const s=studio('ultra');s.frame();s.size.w=1000;s.size.h=701;s.pipeline.resize();assert.equal(s.frame()[0].area,'1000x701');assert.ok(s.log.some(p=>p.area==='500x351'),'odd sizes are covered to the last pixel');
 s.pipeline.configure('low');s.pipeline.configure('high');s.frame();
 const freed=new Map<object,number>(),watch=(o:THREE.WebGLRenderTarget|THREE.Material)=>(o as THREE.EventDispatcher<{dispose:object}>).addEventListener('dispose',()=>freed.set(o,(freed.get(o)??0)+1)),all=[...s.targets(),...s.materials()];
 for(const o of all)watch(o);s.pipeline.dispose();for(const o of all)assert.equal(freed.get(o),1);
});
test('every uniform a shader declares is supplied, with and without relief',()=>{
 for(const lift of [null,3])for(const q of ['low','medium','high','ultra'] as const)for(const m of studio(q,{lift}).materials()){
  const names=[...m.fragmentShader.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/uniform\s+(?:highp\s+)?\w+\s+([^;]+);/g)].flatMap(x=>x[1].split(',').map(n=>n.trim()));
  assert.ok(names.length>0);for(const n of names)assert.ok(m.uniforms[n],n+' is missing');for(const n in m.uniforms)assert.ok(names.includes(n),n+' is never read');
 }
});
test('look and mood arrive in the last pass; the stage itself has no white balance',()=>{
 const s=studio('high');Object.assign(s.pipeline.look,{exposure:1.5,contrast:1.2,satLo:.5,satHi:.7,vignette:.3,shadow:[.01,.02,.03],high:[0,0,0]});
 const u=s.frame().at(-1)!.material!.uniforms;assert.deepEqual((u.balance.value as THREE.Vector3).toArray(),[1,1,1]);assert.equal(u.exposure.value,1.5);assert.deepEqual((u.tone.value as THREE.Vector4).toArray(),[1.2,.5,.7,.3]);
 s.frame({mood:{exposure:.5,wb:[.8,.9,1.1],sat:.3,vignette:.1,edge:[1,0,0,.2],ripple:0,menu:0,frozen:false}});assert.equal(u.exposure.value,.75);assert.deepEqual((u.balance.value as THREE.Vector3).toArray(),[.8,.9,1.1]);assert.equal((u.edge.value as THREE.Vector4).w,.2);
});
test('only the step after the first halving lifts the lamps, and the flashlight shows in the air on the upper levels only',()=>{
 const lifts:number[]=[];const s=studio('high'),render=s.renderer.render;s.renderer.render=o=>{render(o);const m=s.log.at(-1)!.material;if(m?.uniforms.lift)lifts.push(m.uniforms.lift.value);};s.frame();
 assert.equal(lifts.length,5);assert.ok(lifts[1]>1);assert.deepEqual(lifts.filter((_,i)=>i!==1),[0,0,0,0]);
 for(const [q,on] of [['medium',false],['high',true]] as const){const w=studio(q);w.pipeline.torch=new THREE.SpotLight('#fff',126);const air=w.frame().find(p=>p.material?.uniforms.torchFrom)!;assert.equal((air.material!.uniforms.torchFrom.value as THREE.Vector4).w>0,on,q);}
});
test('the mirror echo is drawn only on request and leaves the renderer as it was',()=>{
 const s=studio('high');let echoes=0;s.frame({echo:()=>{echoes++;}});assert.equal(echoes,1);s.frame();assert.equal(echoes,1);
 assert.ok(s.renderer.autoClear&&s.renderer.shadowMap.autoUpdate&&s.renderer.info.autoReset);
});
test('halos of the scene never count as lamps, not even those that join after the first configure',()=>{
 const s=studio('medium'),halo=()=>{const m=new THREE.SpriteMaterial({blending:THREE.AdditiveBlending}),o=new THREE.Sprite(m);o.visible=false;s.scene.add(o);return m;},pair=new THREE.Mesh(new THREE.BufferGeometry(),[new THREE.MeshBasicMaterial({blending:THREE.AdditiveBlending}),new THREE.MeshBasicMaterial()]);
 const early=halo();s.scene.add(pair);s.pipeline.configure('high');const late=halo();s.pipeline.warm();
 for(const m of [early,late,(pair.material as THREE.Material[])[0]]){assert.equal(m.blending,THREE.CustomBlending);assert.equal(m.blendSrcAlpha,THREE.ZeroFactor);assert.equal(m.blendDstAlpha,THREE.OneFactor);}
 assert.equal((pair.material as THREE.Material[])[1].blending,THREE.NormalBlending);
});
test('shadows an earlier pass has drawn are not drawn again, and stopped time holds the film still',()=>{
 const s=studio('medium'),during:boolean[]=[],render=s.renderer.render;s.renderer.render=o=>{render(o);during.push(s.renderer.shadowMap.autoUpdate);};
 s.frame({shadowsReady:true});assert.ok(during.every(on=>!on));assert.equal(s.renderer.shadowMap.autoUpdate,true,'and the switch goes back');
 during.length=0;s.frame();assert.deepEqual([during[0],during.slice(1).some(Boolean)],[true,false],'the scene draws them, the screen passes never do');
 const calm={exposure:1,wb:[1,1,1],sat:1,vignette:0,edge:[0,0,0,0],ripple:0,menu:0},time=()=>s.log.at(-1)!.material!.uniforms.time.value;
 s.frame({seconds:3,mood:{...calm,frozen:false}});assert.equal(time(),3);s.frame({seconds:4,mood:{...calm,frozen:true}});assert.equal(time(),3);s.frame({seconds:5,mood:{...calm,frozen:false}});assert.equal(time(),5);
});
