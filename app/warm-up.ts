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
export async function warmUp({renderer,scene,camera,target,own,arrived,pictures,frame,report,cancelled,patience=9000}:WarmUp){
 report?.(0);
 // Shaders do not depend on the pictures (stand-ins hold their places), so the driver can work while they download.
 const previous=renderer.getRenderTarget();renderer.setRenderTarget(target);let built:Promise<unknown>;
 try{own?.();built=renderer.compileAsync(scene,camera);}finally{renderer.setRenderTarget(previous);}
 let done=0;const step=(work:Promise<unknown>,share:number)=>Promise.race([work.catch(()=>{}),wait(patience)]).then(()=>{done+=share;if(!cancelled())report?.(done);});
 await Promise.all([step(built,.5),step(arrived,.3)]);
 let slice=performance.now();const seen=new Set<THREE.Texture>();
 for(const picture of pictures()){
  if(cancelled())return;if(seen.has(picture))continue;seen.add(picture);renderer.initTexture(picture);
  if(performance.now()-slice>12){await wait(0);slice=performance.now();}
 }
 if(cancelled())return;report?.(.9);await wait(0);if(cancelled())return;
 frame();report?.(1);
}
/** Finds shaders that slipped past the warm-up. `arm` once everything is warm; `check` then names each new one once.
 * One integer comparison a frame while nothing happens. */
export function programGuard(renderer:Pick<THREE.WebGLRenderer,'info'>){
 const known=new Set<string>(),programs=()=>(renderer.info.programs??[]) as unknown as readonly {name:string;type?:string;cacheKey:string}[];let armed=false,count=0,last:unknown;
 return {
  arm(){known.clear();for(const p of programs())known.add(p.cacheKey);armed=true;count=programs().length;last=programs().at(-1);},
  check(){
   const list=programs();
   // New programs are appended, so a freed one and a new one in the same frame still change the end of the list.
   if(!armed||list.length===count&&list.at(-1)===last)return [];
   count=list.length;last=list.at(-1);const fresh:string[]=[];
   for(const p of list)if(!known.has(p.cacheKey)){known.add(p.cacheKey);fresh.push(p.name||p.type||'unnamed');}
   return fresh;
  },
 };
}
