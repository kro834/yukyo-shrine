import type {MeshStandardMaterial} from 'three';
type Compile=MeshStandardMaterial['onBeforeCompile'];
const applied=new WeakMap<Compile,Set<string>>();

/** Adds one shader finish to a material, once. The set of finishes travels with the compile hook, so a texture
 * library that restores a material's base hook gets every finish back, and one that kept it gets nothing twice. */
export function composeFinish(material:MeshStandardMaterial,id:string,patch:Compile){
 const compile=material.onBeforeCompile,known=applied.get(compile);
 if(known?.has(id))return false;
 const key=material.customProgramCacheKey;
 const next:Compile=(shader,renderer)=>{compile.call(material,shader,renderer);patch.call(material,shader,renderer);};
 material.onBeforeCompile=next;material.customProgramCacheKey=()=>`${id}-${key.call(material)}`;
 applied.set(next,new Set([...known??[],id]));material.needsUpdate=true;return true;
}
