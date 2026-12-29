import * as THREE from 'three';

type Caster=THREE.Mesh<THREE.BufferGeometry,THREE.Material|THREE.Material[]>;
const perforated=(m:THREE.Material)=>m.alphaTest>0||m.alphaToCoverage||!!(m as THREE.MeshStandardMaterial).alphaMap;
const kindOf=(o:Caster)=>o instanceof THREE.InstancedMesh?o.instanceColor?'tinted':'instanced':o instanceof THREE.SkinnedMesh?'skinned':'plain';

/** The shaders of shadows. By itself three.js draws every solid caster with one depth material, and whenever an instanced
 * body follows a plain one it works out the program of that material anew: many times in every shadow pass, and with a result
 * that depends on who came before, so that a shader may be built in the middle of a night. Here every kind of body has a
 * depth material of its own, whose program is settled with the first shadow it throws. */
export class ShadowCasters{
  private readonly own=new Map<string,THREE.MeshDepthMaterial>();
  private depthOf(kind:string){let m=this.own.get(kind);if(!m){m=new THREE.MeshDepthMaterial();m.name='shadow-'+kind;this.own.set(kind,m);}return m;}
  /** During `draw` one body of every kind throws its shadow, wherever it is: neither the eye nor the lamps nearest to the
   * start may meet them all. Who stands there is settled when a picture begins; until then each part of the house still
   * decides who is in sight. */
  rehearse(scene:THREE.Scene,draw:()=>void){
    scene.traverse(o=>{const c=o as Caster;if(c.isMesh&&c.castShadow&&kindOf(c)!=='plain'&&![c.material].flat().some(perforated))c.customDepthMaterial??=this.depthOf(kindOf(c));});
    const met=new Set<string>(),first:{body:Caster;visible:boolean;frustumCulled:boolean}[]=[],before=scene.onBeforeRender;
    // What a hidden group holds would stay hidden all the same: figures have a rehearsal of their own.
    const walk=(o:THREE.Object3D)=>{
      const body=o as Caster;
      if(body.isMesh&&body.castShadow){
        const kind=[kindOf(body),...[body.material].flat().filter(perforated).map(m=>m.uuid)].join();
        if(!met.has(kind)){met.add(kind);first.push({body,visible:body.visible,frustumCulled:body.frustumCulled});}
      }
      if(o.visible)o.children.forEach(walk);
    };
    walk(scene);scene.onBeforeRender=()=>{for(const {body} of first){body.visible=true;body.frustumCulled=false;}};
    try{draw();}finally{scene.onBeforeRender=before;for(const {body,visible,frustumCulled} of first)Object.assign(body,{visible,frustumCulled});}
  }
  dispose(){for(const m of this.own.values())m.dispose();this.own.clear();}
}
