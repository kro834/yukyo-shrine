import type {MeshStandardMaterial} from 'three';
type Compile=MeshStandardMaterial['onBeforeCompile'];
const applied=new WeakMap<Compile,Set<string>>();
/** What a shader text has received so far. A hook that was wrapped by hand after a finish hides the set above, and the same
 * declarations written twice are a black surface. */
const written=new WeakMap<object,Set<string>>();

/** Adds one shader finish to a material, once. The set of finishes travels with the compile hook, so a texture
 * library that restores a material's base hook gets every finish back, and one that kept it gets nothing twice. */
export function composeFinish(material:MeshStandardMaterial,id:string,patch:Compile){
 const compile=material.onBeforeCompile,known=applied.get(compile);
 if(known?.has(id))return false;
 // Read now: three's own key is the source of the hook, and from the next line on that is the same text for every material.
 const key=material.customProgramCacheKey();
 const next:Compile=(shader,renderer)=>{
  compile.call(material,shader,renderer);let done=written.get(shader);if(!done)written.set(shader,done=new Set());
  if(!done.has(id)){done.add(id);patch.call(material,shader,renderer);}
 };
 material.onBeforeCompile=next;material.customProgramCacheKey=()=>`${id}-${key}`;
 applied.set(next,new Set([...known??[],id]));material.needsUpdate=true;return true;
}
