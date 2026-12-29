import * as THREE from 'three';

/** Work the graphics card must do before play: building shaders, taking in pictures and vertex data. Left to itself the
 * browser does all of it at the first sight of each thing, in the middle of a chase. */
export type WarmUp={
 renderer:THREE.WebGLRenderer;scene:THREE.Scene;camera:THREE.Camera;
 /** Where the scene is drawn during play. Shaders differ between a buffer and the screen. */target:THREE.WebGLRenderTarget|null;/** Builds shaders that belong to no object of the scene. */own?:()=>void;
 /** Settles when every picture and scanned object has arrived. */arrived:Promise<unknown>;
 /** Pictures the materials use now. */pictures:()=>Iterable<THREE.Texture>;
 /** Draws one frame that contains at least one of everything. */frame:()=>void;
 report?:(share:number)=>void;cancelled:()=>boolean;patience?:number;
};
const wait=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
/** Waits for `ms` in which the page was alive. A driver may hold it up for ten seconds, and nothing can arrive meanwhile. */
const patiently=async(ms:number,over:()=>boolean)=>{for(let left=ms;left>0&&!over();left-=50)await wait(Math.min(50,left));};
/** Waits until the driver has built the programs. three's own `compileAsync` asks for them from a timer that nobody can stop:
 * when the materials are given back meanwhile it throws where nobody can catch it, and never settles. */
async function built(renderer:THREE.WebGLRenderer,materials:Set<THREE.Material>,over:()=>boolean){
 while(!over()){
  for(const m of materials){const program=(renderer.properties.get(m) as {currentProgram?:{isReady():boolean}}).currentProgram;if(!program||program.isReady())materials.delete(m);}
  if(!materials.size)return;await wait(10);
 }
}
/** Lets the page draw a frame and hear a finger, then goes on. A timer would do as well, but after its fifth turn it sleeps for 4 ms each
 * time, and in a window nobody looks at for a whole second: over the seven hundred turns of a house that is a third of the waiting. */
export const breath=():Promise<void>=>typeof MessageChannel==='function'?new Promise(resolve=>{const {port1,port2}=new MessageChannel();port1.onmessage=()=>{port1.close();resolve();};port2.postMessage(0);}):wait(0);
/** What has just been put on the page has been drawn once. A window that is not looked at draws nothing, and is not waited for. */
export const shown=():Promise<void>=>typeof requestAnimationFrame!=='function'||typeof document!=='undefined'&&document.hidden?breath():new Promise(resolve=>{setTimeout(resolve,1000);requestAnimationFrame(()=>void breath().then(resolve));});
/** Milliseconds of work between two breaths: well under one picture of the curtain, with room for the lantern on it. */
const SLICE=8;
/** Goes through a list in slices. `false` when it was called off on the way. */
async function sliced<T>(list:Iterable<T>,work:(item:T)=>void,over:()=>boolean){
 let from=performance.now();
 for(const item of list){if(over())return false;work(item);if(performance.now()-from>SLICE){await breath();from=performance.now();}}
 return !over();
}
/** Asks the browser to unpack a photograph beside the page. Handed over as it came, it is unpacked in the middle of the upload, ten to forty
 * milliseconds each time. Old browsers unpack it upside down without a word; they keep the way they know. */
const BESIDE=typeof createImageBitmap==='function'&&typeof HTMLImageElement==='function'&&!/Firefox\/(\d|[1-8]\d|9[0-7])\./.test(navigator.userAgent)&&!/Version\/(\d|1[0-6])\..*Safari/.test(navigator.userAgent);
const unpack=(t:THREE.Texture):Promise<ImageBitmap|null>|null=>BESIDE&&t.image instanceof HTMLImageElement&&t.image.src?
 // From the file and not from the picture: a picture would be unpacked on the spot. The browser still has the file, nothing travels twice.
 fetch(t.image.currentSrc||t.image.src,{cache:'force-cache'}).then(r=>r.ok?r.blob():Promise.reject(new Error(r.statusText))).then(file=>createImageBitmap(file,{imageOrientation:t.flipY?'flipY':'from-image',premultiplyAlpha:t.premultiplyAlpha?'premultiply':'none',colorSpaceConversion:'none'})).catch(()=>null):null;
/** Uploads the unpacked sheet in the name of the photograph, which stays what it was for everybody else. */
function lend(renderer:THREE.WebGLRenderer,t:THREE.Texture,sheet:ImageBitmap){
 const {data}=t.source,{flipY}=t;t.source.data=sheet;t.flipY=false;
 try{renderer.initTexture(t);}finally{t.source.data=data;t.flipY=flipY;sheet.close();}
}
/** So many photographs are unpacked ahead of the one that is due. */
const AHEAD=4;
/** Longer than this, in ms, nobody waits for one of them. */
const LATE=2000;
/** A thing whose shape is wanted on the card and nothing else: seen from everywhere, never drawn. Whatever is asked of it the thing itself answers. */
const unseen={visible:false} as THREE.Material;
const stand=(o:THREE.Object3D)=>Object.create(o,{visible:{value:true},frustumCulled:{value:false},material:{value:unseen},children:{value:[]},customDepthMaterial:{value:undefined}}) as THREE.Object3D;
/** What stands behind a thing in the maps of its shadows. Three makes the plain ones itself and in private, but shaders are shared by what is
 * written in them, so others of the same kind will do. Sides and pictures are taken over as `WebGLShadowMap` takes them over. */
const TURNED={[THREE.FrontSide]:THREE.BackSide,[THREE.BackSide]:THREE.FrontSide,[THREE.DoubleSide]:THREE.DoubleSide} as const;
function shades(all:readonly Drawn[]){
 const plain=new Map<string,THREE.MeshDepthMaterial>(),list:THREE.Object3D[]=[];
 for(const o of all){
  const {material,customDepthMaterial:own}=o as unknown as THREE.Mesh;if(!o.castShadow||Array.isArray(material)||material.alphaTest>0)continue;
  const side=material.shadowSide??TURNED[material.side],map=(material as THREE.MeshStandardMaterial).map??null,key=side+(map?'m':'');let shade=own as THREE.MeshDepthMaterial|undefined;
  if(own)Object.assign(own,{side,map});else if(!(shade=plain.get(key)))plain.set(key,shade=new THREE.MeshDepthMaterial({side,map}));
  list.push(Object.create(o,{material:{value:shade}}) as THREE.Object3D);
 }
 return {list,dispose(){for(const m of plain.values())m.dispose();}};
}
type Drawn=THREE.Object3D&{geometry:THREE.BufferGeometry;isInstancedMesh?:boolean;isSprite?:boolean};
const drawnIn=(scene:THREE.Scene)=>{const all:Drawn[]=[];scene.traverse(o=>{const m=o as THREE.Mesh&{isPoints?:boolean;isLine?:boolean;isSprite?:boolean};if(m.isMesh||m.isPoints||m.isLine||m.isSprite)all.push(m as unknown as Drawn);});return all;};
/** Brings the vertices of everything to the card, a few shapes per breath. The first picture would fetch all of them at once. */
async function layIn(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.Camera,over:()=>boolean){
 const known=new Set<THREE.BufferGeometry>(),list=drawnIn(scene).filter(o=>{if(o.isSprite||known.has(o.geometry)&&!o.isInstancedMesh)return false;known.add(o.geometry);return true;});
 if(!list.length)return !over();
 const table=new THREE.Scene(),tile=new THREE.WebGLRenderTarget(1,1);table.matrixWorldAutoUpdate=false;
 try{return await sliced(list,o=>{
  table.children[0]=stand(o);const {autoUpdate}=renderer.shadowMap,previous=renderer.getRenderTarget();renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(tile);
  try{renderer.render(table,camera);}finally{renderer.setRenderTarget(previous);renderer.shadowMap.autoUpdate=autoUpdate;}
 },over);}finally{table.children.length=0;tile.dispose();}
}
export async function warmUp({renderer,scene,camera,target,own,arrived,pictures,frame,report,cancelled,patience=9000}:WarmUp){
 let told=0;const tell=(share:number)=>{if(share>told&&!cancelled())report?.(told=share);};report?.(0);
 const bound=<T,>(work:()=>T)=>{const previous=renderer.getRenderTarget();renderer.setRenderTarget(target);try{return work();}finally{renderer.setRenderTarget(previous);}};
 /** Asks the driver for the shaders of the whole scene. Only naming them takes a tenth of a second, so three is shown the scene a few
  * things at a time; the lights it counts are always those of the whole. They do not depend on the pictures (stand-ins hold their places), so the driver can work while these download. */
 const start=async(share:number,all:readonly THREE.Object3D[]=drawnIn(scene),plain=false)=>{
  // Shadows know of no fog, and a shader that does is another one.
  const compile=(o:THREE.Object3D)=>bound(()=>{const {fog}=scene;if(plain)scene.fog=null;try{return renderer.compile(o,camera,scene);}finally{scene.fog=fog;}});
  const asked=new Set<THREE.Material>();let at=0,until=0;
  const some={traverse(f:(o:THREE.Object3D)=>void){while(at<all.length&&performance.now()<until)f(all[at++]);},traverseVisible(){}} as unknown as THREE.Object3D;
  for(;;){
   until=performance.now()+SLICE;const before=at;for(const m of compile(some))asked.add(m);
   // A clock that stands still, or a slice that the lights alone have used up, must not hold this for ever.
   if(at===before&&at<all.length){until=Infinity;const one=all[at];for(const m of compile(one))asked.add(m);at++;}
   if(at>=all.length)return asked;tell(share*at/all.length);await breath();if(cancelled())return asked;
  }
 };
 /** True when the work ended by itself, well or badly; nothing here may hold the visitor up for longer than `patience`. */
 const within=async(work:(over:()=>boolean)=>Promise<unknown>)=>{let late=false;const stop=()=>late||cancelled(),ended=await Promise.race([work(stop).then(()=>true,()=>true),patiently(patience,stop).then(()=>false)]);late=true;return ended;};
 if(own)bound(own);const first=await start(.1);if(cancelled())return;
 const dark=renderer.shadowMap?.enabled?shades(drawnIn(scene)):null;
 try{
 if(dark)for(const m of await start(0,dark.list,true))first.add(m);if(cancelled())return;
 let done=told;const step=(work:(over:()=>boolean)=>Promise<unknown>,share:number)=>within(work).then(ended=>{done+=share;tell(done);return ended;});
 const [answers]=await Promise.all([step(stop=>built(renderer,first,stop),.4),step(()=>arrived,.25)]);
 if(cancelled())return;
 const sheets=[...new Set(pictures())],ahead=new Map<THREE.Texture,Promise<ImageBitmap|null>|null>(),drop=()=>{for(const p of ahead.values())void p?.then(b=>b?.close());};
 let slice=performance.now(),stalled=false;const from=told;
 for(let i=0;i<sheets.length;i++){
  if(cancelled())return drop();
  for(let k=i;k<Math.min(sheets.length,i+AHEAD);k++)if(!stalled&&!ahead.has(sheets[k]))ahead.set(sheets[k],unpack(sheets[k]));
  const picture=sheets[i],waiting=ahead.get(picture);let sheet:ImageBitmap|null=null;if(waiting){
   // A connection that hangs without an error would keep the book shut. After the first of them the pictures go up as they are.
   if(!stalled){let done=false;const asked=performance.now();sheet=await Promise.race([waiting,patiently(LATE,()=>done||cancelled()).then(()=>null)]);done=true;stalled=!sheet&&performance.now()-asked>=LATE;}
   if(!sheet)void waiting.then(b=>b?.close());slice=performance.now();ahead.set(picture,null);if(cancelled()){sheet?.close();return drop();}}
  if(sheet)lend(renderer,picture,sheet);else renderer.initTexture(picture);
  if(performance.now()-slice>SLICE){tell(from+(.88-from)*(i+1)/sheets.length);await breath();slice=performance.now();}
 }
 if(cancelled())return;tell(.9);await breath();if(cancelled())return;
 // Scanned things that came in after the first pass, and may stand nowhere near the start: what is known costs nothing here.
 const late=await start(0);if(cancelled())return;if(answers)await within(stop=>built(renderer,late,stop));if(cancelled())return;
 // The first use of a program asks the driver for the name of every number it takes, and waits for each answer.
 if(answers&&!await sliced([...(renderer.info?.programs??[])] as unknown as {isReady():boolean;getUniforms():unknown}[],p=>{if(p.isReady())p.getUniforms();},cancelled))return;
 if(!await layIn(renderer,scene,camera,cancelled))return;
 frame();tell(1);
 }finally{dark?.dispose();}
}
/** Finds shaders that slipped past the warm-up. `arm` once everything is warm; `check` then names each new one once.
 * A look at each of some hundred programs a frame, and nothing else while nothing happens. */
export function programGuard(renderer:Pick<THREE.WebGLRenderer,'info'>){
 type Program={name:string;type?:string};
 // The list has no order: a freed program leaves its place to the last one. Only the programs themselves tell what is new.
 const known=new WeakSet<object>(),none:Program[]=[],programs=()=>(renderer.info.programs??none) as unknown as readonly Program[],nothing:readonly string[]=[];let armed=false;
 return {
  arm(){for(const p of programs())known.add(p);armed=true;},
  check():readonly string[]{
   let fresh:string[]|undefined;
   if(armed)for(const p of programs())if(!known.has(p)){known.add(p);(fresh??=[]).push(p.name||p.type||'unnamed');}
   return fresh??nothing;
  },
 };
}
