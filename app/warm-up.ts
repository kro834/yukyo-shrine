import type * as THREE from 'three';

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
export async function warmUp({renderer,scene,camera,target,own,arrived,pictures,frame,report,cancelled,patience=9000}:WarmUp){
 report?.(0);
 // Shaders do not depend on the pictures (stand-ins hold their places), so the driver can work while they download.
 const start=(also?:()=>void)=>{const previous=renderer.getRenderTarget();renderer.setRenderTarget(target);try{also?.();return renderer.compile(scene,camera);}finally{renderer.setRenderTarget(previous);}};
 /** True when the work ended by itself, well or badly; nothing here may hold the visitor up for longer than `patience`. */
 const within=async(work:(over:()=>boolean)=>Promise<unknown>)=>{let late=false;const stop=()=>late||cancelled(),ended=await Promise.race([work(stop).then(()=>true,()=>true),patiently(patience,stop).then(()=>false)]);late=true;return ended;};
 const first=start(own);
 let done=0;const step=(work:(over:()=>boolean)=>Promise<unknown>,share:number)=>within(work).then(ended=>{done+=share;if(!cancelled())report?.(done);return ended;});
 const [answers]=await Promise.all([step(stop=>built(renderer,first,stop),.5),step(()=>arrived,.3)]);
 let slice=performance.now();const seen=new Set<THREE.Texture>();
 for(const picture of pictures()){
  if(cancelled())return;if(seen.has(picture))continue;seen.add(picture);renderer.initTexture(picture);
  if(performance.now()-slice>12){await wait(0);slice=performance.now();}
 }
 if(cancelled())return;report?.(.9);await wait(0);if(cancelled())return;
 // Scanned things that came in after the first pass, and may stand nowhere near the start: what is known costs nothing here.
 const late=start();if(answers)await within(stop=>built(renderer,late,stop));if(cancelled())return;
 frame();report?.(1);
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
