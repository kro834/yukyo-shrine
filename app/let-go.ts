import * as THREE from 'three';
type Polished={uniforms?:{dfgLUT?:{value:THREE.Texture|null}}};
/** Two things inside three.js outlive every world: the square that all sprites share, and the table of reflections that all polished
 * materials read. Every renderer hangs a listener on them, and over it a finished night would stay in memory as a whole. Whoever
 * still draws with them loads them again by himself. Call it before the materials are disposed: the table is only found through them. */
export function letGo(scene:THREE.Object3D,renderer:Pick<THREE.WebGLRenderer,'properties'>){
 new THREE.Sprite().geometry.dispose();
 let table:THREE.Texture|null=null;
 scene.traverse(o=>{if(!table&&o instanceof THREE.Mesh)for(const m of [o.material].flat())table??=(renderer.properties.get(m) as Polished).uniforms?.dfgLUT?.value??null;});
 (table as THREE.Texture|null)?.dispose();
}
