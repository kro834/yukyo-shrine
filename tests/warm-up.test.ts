import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {WebGLLights} from 'three/src/renderers/webgl/WebGLLights.js';
import {WebGLPrograms} from 'three/src/renderers/webgl/WebGLPrograms.js';
import {breath,warmUp,type WarmUp} from '../app/warm-up.ts';
import {SurfaceLibrary,type SurfaceOptions} from '../app/surface-library.ts';
import {lampFieldFinish,lampFieldUniforms} from '../app/lamp-field-finish.ts';
import {agedFinish} from '../app/surface-finish.ts';
import {seededRandom} from '../app/seeded-random.ts';

const buffer=new THREE.WebGLRenderTarget(8,8),picture=(name:string)=>{const t=new THREE.Texture();t.name=name;return t;};
/** What three keeps of a material whose program the driver is building: it can be asked, and it can fail. */
const program=(work:Promise<unknown>)=>{let state:unknown=false;work.then(()=>{state=true;},(e:unknown)=>{state=e;});return {currentProgram:{isReady(){if(state instanceof Error)throw state;return state;}}};};
/** Runs the preparation against a renderer that logs every call; `heard` sees each entry as it is written. */
function prepare(over:Partial<WarmUp>&{before?:THREE.WebGLRenderTarget|null;compile?:()=>Promise<unknown>}={},heard:(log:string[])=>void=()=>{}){
 const log:string[]=[],say=(entry:string)=>{log.push(entry);heard(log);};let bound=over.before??null;
 const renderer={getRenderTarget:()=>bound,setRenderTarget(t:THREE.WebGLRenderTarget|null){bound=t;say(t===buffer?'bind buffer':'bind back');},properties:{get:(m:object)=>m},compile(){say('compile for '+(bound===buffer?'buffer':'screen'));return new Set([program((over.compile??(()=>Promise.resolve()))())]);},initTexture(t:THREE.Texture){say('upload '+t.name);}} as unknown as THREE.WebGLRenderer;
 const done=warmUp({renderer,scene:new THREE.Scene(),camera:new THREE.Camera(),target:buffer,own:()=>say('own for '+(bound===buffer?'buffer':'screen')),arrived:Promise.resolve(),pictures:()=>[],frame:()=>say('frame'),report:share=>say('report '+share),cancelled:()=>false,patience:300,...over});
 return {log,done,bound:()=>bound};
}
const shares=(log:string[])=>log.filter(e=>e.startsWith('report ')).map(e=>Number(e.slice(7)));

test('shaders are built for the buffer the game is drawn into, and the target bound before is back before anything else can draw',async()=>{
 for(const before of [null,new THREE.WebGLRenderTarget(2,2)]){
  const run=prepare({before});assert.equal(run.bound(),before);assert.deepEqual(run.log.filter(e=>/ for /.test(e)),['own for buffer','compile for buffer']);await run.done;assert.equal(run.bound(),before);
  // Scanned things may have joined the scene since: they are built for the same buffer.
  assert.deepEqual(run.log.filter(e=>/ for /.test(e)),['own for buffer','compile for buffer','compile for buffer']);
  const lost=prepare({before,compile(){throw new Error('context lost');}});await lost.done.catch(()=>{});assert.equal(lost.bound(),before);
 }
});

test('the bar starts empty, only grows and is full once every picture is on the card and the first frame is drawn',async()=>{
 const later=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms)),shared=picture('b');
 for(const [compile,arrive] of [[1,15],[15,1],[0,0]]){
  const pictures=[picture('a'),shared,picture('c'),shared];let there=false;const {log,done}=prepare({compile:()=>later(compile),arrived:later(arrive).then(()=>{there=true;}),pictures:function*(){assert.ok(there);yield*pictures;}});await done;
  const bar=shares(log);assert.equal(bar[0],0);assert.equal(bar.at(-1),1);assert.ok(bar.length>3);bar.forEach((v,i)=>assert.ok(!i||v>bar[i-1],bar.join()));
  assert.deepEqual(log.filter(e=>/upload|frame/.test(e)),['upload a','upload b','upload c','frame']);assert.deepEqual(log.slice(-2),['frame','report 1']);
 }
});

test('a picture that never arrives or a driver that never answers holds the visitor up for ten seconds at most, a failed download not at all',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});const never=new Promise<never>(()=>{}),refused=()=>Promise.reject(new Error('404'));
 const cases:[()=>Parameters<typeof prepare>[0],number][]=[[()=>({arrived:never}),10],[()=>({compile:()=>never}),10],[()=>({arrived:never,compile:()=>never}),10],[()=>({arrived:refused()}),1],[()=>({compile:refused}),1]];
 for(const [trouble,most] of cases){
  const {log,done}=prepare({...trouble(),pictures:()=>[picture('a')],patience:undefined});let seconds=0,ended=false;void done.then(()=>{ended=true;});
  while(!ended&&seconds<60){await new Promise(r=>setImmediate(r));t.mock.timers.tick(50);seconds+=.05;await new Promise(r=>setImmediate(r));}
  assert.ok(seconds<=most,seconds+' s');assert.deepEqual(log.filter(e=>!e.startsWith('bind')).slice(-5),['upload a','report 0.9','compile for buffer','frame','report 1']);
 }
});

test('photographs that hang on their way back from the shelf of the browser cost two seconds once, and go up as they are',async()=>{
 class Picture{src='http://x/a.webp';currentSrc='';}
 const G=globalThis as unknown as Record<string,unknown>,old={HTMLImageElement:G.HTMLImageElement,createImageBitmap:G.createImageBitmap,fetch:G.fetch},agent=Object.getOwnPropertyDescriptor(globalThis,'navigator');let asked=0;
 Object.assign(G,{HTMLImageElement:Picture,createImageBitmap:async()=>({close(){}}),fetch:()=>{asked++;return new Promise(()=>{});}});Object.defineProperty(globalThis,'navigator',{value:{userAgent:'Chrome/130.0.0.0 Safari/537.36'},configurable:true});
 try{
  // The module looks at the browser once, when it is loaded.
  const {warmUp}=await import('../app/warm-up.ts?hanging' as string) as typeof import('../app/warm-up.ts');let up=0,frames=0,bound:unknown=null;
  const pictures=Array.from({length:9},(_,i)=>{const t=picture('p'+i);t.image=new Picture();return t;}),renderer={getRenderTarget:()=>bound,setRenderTarget(x:unknown){bound=x;},properties:{get:()=>({})},compile:()=>new Set(),initTexture(){up++;}};
  const from=performance.now();await warmUp({renderer:renderer as never,scene:new THREE.Scene(),camera:new THREE.Camera() as never,target:null,arrived:Promise.resolve(),pictures:()=>pictures,frame:()=>{frames++;},cancelled:()=>false});
  assert.ok(asked>0,'the photographs were asked for');assert.equal(up,9);assert.equal(frames,1);assert.ok(performance.now()-from<4000,'one wait, not nine');
 }finally{Object.assign(G,old);if(agent)Object.defineProperty(globalThis,'navigator',agent);}
});

test('cancelled at any moment it uploads nothing more, draws no frame and leaves the bar alone',async()=>{
 const pictures=['a','b','c'].map(picture),whole=prepare({pictures:()=>pictures}),started=whole.log.length;await whole.done;assert.ok(whole.log.length>started+6);
 // The frame and the full bar that follows it are one step, and so is asking the driver; nothing can come between them.
 for(let stop=started;stop<whole.log.length-1;stop++){
  if(/^bind buffer|^compile/.test(whole.log[stop-1]))continue;
  let gone=false;const {log,done}=prepare({pictures:()=>pictures,cancelled:()=>gone},l=>{if(l.length===stop)gone=true;});if(stop===started)gone=true;
  await done;assert.equal(log.length,stop,'after '+log[stop-1]);assert.deepEqual(log,whole.log.slice(0,stop));
 }
});

test('shadows are built as they will be drawn: without fog, turned as the maps turn them, and the fog is back at once',async()=>{
 const scene=new THREE.Scene(),fog=scene.fog=new THREE.FogExp2('#000000',.03),picture=new THREE.Texture(),box=new THREE.BoxGeometry(),own=new THREE.MeshDepthMaterial(),seen:string[]=[];
 const cast=(m:THREE.Material,custom?:THREE.Material)=>{const o=new THREE.Mesh(box,m);o.castShadow=true;if(custom)o.customDepthMaterial=custom;scene.add(o);};
 cast(new THREE.MeshStandardMaterial());cast(new THREE.MeshStandardMaterial({map:picture,side:THREE.DoubleSide}));cast(new THREE.MeshStandardMaterial({map:picture}),own);scene.add(new THREE.Mesh(box,new THREE.MeshStandardMaterial()));
 const renderer={shadowMap:{enabled:true,autoUpdate:true},getRenderTarget:()=>null,setRenderTarget(){},properties:{get:()=>({})},render(){},compile(some:THREE.Object3D,_:unknown,lit:THREE.Scene){some.traverse(o=>{const m=(o as THREE.Mesh).material as THREE.MeshDepthMaterial;if(m.isMeshDepthMaterial){assert.equal(lit.fog,null);seen.push((m===own?'own ':'plain ')+m.side+(m.map?' map':''));}else assert.equal(lit.fog,fog);});return new Set();}} as unknown as THREE.WebGLRenderer;
 await warmUp({renderer,scene,camera:new THREE.Camera(),target:null,arrived:Promise.resolve(),pictures:()=>[],frame(){},cancelled:()=>false});
 assert.equal(scene.fog,fog);assert.deepEqual(seen,['plain '+THREE.BackSide,'plain '+THREE.DoubleSide+' map','own '+THREE.BackSide+' map']);
});

test('a visitor who leaves while the driver builds takes the materials along, and nobody asks for them again',async()=>{
 let gone=false,asked=0;const never={currentProgram:{isReady(){assert.equal(gone,false,'asked after the materials were given back');asked++;return false;}}};
 const renderer={getRenderTarget:()=>null,setRenderTarget(){},properties:{get:(m:object)=>m},compile:()=>new Set([never])} as unknown as THREE.WebGLRenderer;
 const done=warmUp({renderer,scene:new THREE.Scene(),camera:new THREE.Camera(),target:null,arrived:Promise.resolve(),pictures:()=>[],frame:()=>assert.fail('no frame'),cancelled:()=>gone});
 await new Promise(r=>setTimeout(r,40));assert.ok(asked>1);const {currentProgram}=never;gone=true;Reflect.set(never,'currentProgram',undefined);const from=performance.now();await done;assert.ok(performance.now()-from<1500,'the world is let go at once, not after the patience');Reflect.set(never,'currentProgram',currentProgram);await new Promise(r=>setTimeout(r,40));
});

test('uploading pauses every few milliseconds so that the page keeps breathing, and no oftener',async t=>{
 let clock=0,turn=0,alive=true;t.mock.method(performance,'now',()=>clock);const beat=()=>{turn++;if(alive)void breath().then(beat);};beat();
 const perTurn=new Map<number,number>(),{log,done}=prepare({pictures:()=>Array.from({length:60},(_,i)=>picture(String(i)))},l=>{if(l.at(-1)!.startsWith('upload')){clock+=5;perTurn.set(turn,(perTurn.get(turn)??0)+1);}});
 await done;alive=false;assert.equal(log.filter(e=>e.startsWith('upload')).length,60);assert.ok(Math.max(...perTurn.values())*5<=20&&perTurn.size<=30,[...perTurn.values()].join());
});

type Order={url:string;arrive:(t:THREE.Texture)=>void;fail:()=>void};
function shop(){
 const orders:Order[]=[];Object.assign(globalThis,{document:{createElement:()=>({width:0,height:0,getContext:()=>({drawImage(){}})})}});
 const loader={load(url:string,arrive:Order['arrive'],_:unknown,fail:()=>void){orders.push({url,arrive,fail});return new THREE.Texture();}} as unknown as THREE.TextureLoader;return {orders,loader};
}
/** Three's own key for the shader of a mesh with this material. */
const shaders=new WebGLPrograms({getRenderTarget:()=>null,state:{buffers:{depth:{getReversed:()=>false}}},shadowMap:{enabled:true,type:THREE.PCFShadowMap},outputColorSpace:THREE.SRGBColorSpace,toneMapping:THREE.AgXToneMapping} as never,{get:()=>null} as never,{has:()=>false} as never,{precision:'highp',logarithmicDepthBuffer:false} as never,{} as never,{numPlanes:0,numIntersection:0} as never);
const dark=new WebGLLights({has:()=>false} as never),box=new THREE.BoxGeometry(),keyOf=(m:THREE.Material)=>shaders.getProgramCacheKey(shaders.getParameters(m,dark.state,[],new THREE.Scene(),new THREE.Mesh(box,m),[]));
const SLOTS=['map','bumpMap','normalMap','roughnessMap','metalnessMap'] as const,QUALITIES=['low','medium','high','ultra'] as const;
const SURFACES:SurfaceOptions[]=[{},{bump:.01,tint:'#aaa9a2'},{normal:'n',roughness:'r'},{normal:'n',roughness:'r',metalness:'m',preserveFinish:true},{normal:'n',roughness:'r',lowSize:256,ultra:{full:'2f',normal:'2n',roughness:'2r'}},{normal:'n',roughness:'r',preserveFinish:true,ultra:{full:'2f',normal:'2n',roughness:'2r'}}];

test('the shader of a surface depends on the quality alone: pictures may come late, in any order or never',()=>{
 const random=seededRandom(21),uniforms=lampFieldUniforms(),furnish=(options:SurfaceOptions)=>{
  const {orders,loader}=shop(),material=new THREE.MeshStandardMaterial();agedFinish(material,'stone');const library=new SurfaceLibrary([material],16,loader);library.setLightingFinish(m=>lampFieldFinish(m,uniforms));library.add('photo',[material],options);return {orders,material,library};
 };
 for(const options of SURFACES){
  const keys=new Map(QUALITIES.map(q=>{const {material,library}=furnish(options);library.setQuality(q);return [q,keyOf(material)];}));
  assert.notEqual(keys.get('low'),keys.get('high'));
  for(let round=0;round<12;round++){
   const {orders,material,library}=furnish(options),used=new Set<THREE.Texture>(),freed=new Set<THREE.Texture>(),watch=(t:THREE.Texture)=>{if(!used.has(t)){used.add(t);t.addEventListener('dispose',()=>freed.add(t));}return t;};let quality:(typeof QUALITIES)[number]='medium',failed=0;library.setQuality(quality);let key=keyOf(material),version=material.version;
   const look=()=>{const now=keyOf(material);assert.equal(now,keys.get(quality),`${JSON.stringify(options)} at ${quality} with ${orders.length} on the way`);assert.equal(material.version>version,now!==key,'three looks for another shader exactly when it needs one');key=now;version=material.version;for(const slot of SLOTS)if(material[slot])watch(material[slot]);};
   for(let i=0;i<30;i++){
    if(orders.length&&random()<.5){const [order]=orders.splice(Math.floor(random()*orders.length),1);if(random()<.15){order.fail();failed++;}else order.arrive(watch(picture(order.url)));}
    else{quality=QUALITIES[Math.floor(random()*4)];library.setQuality(quality);}
    look();
   }
   while(orders.length){orders.pop()!.arrive(watch(picture('late')));look();}
   library.setQuality(quality='ultra');while(orders.length){orders.pop()!.arrive(watch(picture('late')));look();}look();
   if(!failed)for(const slot of SLOTS)assert.notEqual(material[slot]?.name,'stand-in');
   library.dispose();for(const t of used)assert.ok(freed.has(t),'freed with the world: '+t.name);material.dispose();
  }
 }
});

test('until its photograph arrives a surface shows its own colour, evenly and without dents, and then the colour meant for the photograph',()=>{
 const {orders,loader}=shop(),material=new THREE.MeshStandardMaterial(),bumpy=new THREE.MeshStandardMaterial(),library=new SurfaceLibrary([material,bumpy],16,loader);library.add('photo',[material],{normal:'n',roughness:'r',metalness:'m'});library.add('plank',[bumpy],{bump:.01,tint:'#aaa9a2'});library.setQuality('high');
 const texel=(t:THREE.Texture|null)=>{const {data,width,height}=t!.image as {data:Uint8Array;width:number;height:number};assert.equal(width*height,1);assert.ok(t!.version>0,'sent to the card');return Array.from(data);};
 for(const t of [material.map,material.roughnessMap,material.metalnessMap,bumpy.map])assert.deepEqual(texel(t),[255,255,255,255]);
 const [x,y,z]=texel(material.normalMap).map(v=>v/127.5-1);assert.ok(Math.hypot(x,y)<.01&&z>.99);assert.equal(texel(bumpy.bumpMap).length,4);assert.equal(material.map!.colorSpace,THREE.SRGBColorSpace);assert.equal(material.normalMap!.colorSpace,THREE.NoColorSpace);
 assert.equal(bumpy.color.getHexString(),'ffffff');for(const order of orders)order.arrive(picture(order.url));assert.equal(bumpy.color.getHexString(),'aaa9a2');assert.equal(material.color.getHexString(),'ffffff');library.dispose();
});

test('the loading screen waits for the fine pictures that a coarse one calls for, but not for a missing file',async()=>{
 const {orders,loader}=shop(),material=new THREE.MeshStandardMaterial(),library=new SurfaceLibrary([material],16,loader);let ready=false;await library.arrived;
 library.add('photo',[material],{normal:'n',roughness:'r',ultra:{full:'2f',normal:'2n',roughness:'2r'}});library.setQuality('ultra');const waiting=library.arrived.then(()=>{ready=true;}),turn=()=>new Promise(r=>setTimeout(r,0));
 const asked=[];while(orders.length){await turn();assert.equal(ready,false,orders.length+' on the way');const order=orders.shift()!;asked.push(order.url);if(asked.length%3===2)order.fail();else order.arrive(picture(order.url));}
 await waiting;assert.deepEqual(asked.sort(),['2f','2n','2r','n','photo','r']);await library.arrived;library.dispose();
});
