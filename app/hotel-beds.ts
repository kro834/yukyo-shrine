import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import type {HotelBed} from './hotel-scenery.ts';

/** Keep the top under the mattress and the head against the headboard. The foot stuck through the
 * cloth by 20 mm, and its lining is another 18 mm deep. Only the plinth moves, down to the carpet. */
function fitBase(g:THREE.BufferGeometry){
 if(!g.boundingBox)g.computeBoundingBox();
 const {min,max}=g.boundingBox!,carpet=.012,inset=.04;
 const sy=(max.y-carpet)/(max.y-min.y),sz=1-inset/(max.z-min.z);
 g.applyMatrix4(new THREE.Matrix4().makeScale(1,sy,sz).setPosition(0,max.y*(1-sy),min.z*(1-sz)));
}

/** The cloth simulation ran past the floor at the foot. Keep even the triangles that just touch it:
 * their tips and normals form the visible folds. Compact the private index once for all instances. */
function trimDuvet(g:THREE.BufferGeometry){
 if(!g.index)return;
 const ids=g.index.array,p=g.getAttribute('position');let kept=0;
 for(let i=0;i<ids.length;i+=3){
  const a=ids[i],b=ids[i+1],c=ids[i+2];
  if(p.getY(a)<0&&p.getY(b)<0&&p.getY(c)<0)continue;
  ids[kept++]=a;ids[kept++]=b;ids[kept++]=c;
 }
 if(kept<ids.length)g.setIndex(new THREE.BufferAttribute(ids.subarray(0,kept),1));
}

/** One shared simulated cover, instanced locally; texture resources belong to the world. */
export class HotelBeds {
 readonly ready:Promise<void>;private disposed=false;private meshes:THREE.InstancedMesh[]=[];private geometries:THREE.BufferGeometry[]=[];
 constructor(private scene:THREE.Scene,private beds:HotelBed[],private linen:THREE.MeshStandardMaterial,private wood:THREE.MeshStandardMaterial,enabled=true){
  this.ready=enabled&&beds.length?this.load():Promise.resolve();
 }
 private async load(){
  try{
   const gltf=await new GLTFLoader().loadAsync('/models/hotel/settled-bed-v64.glb');gltf.scene.updateMatrixWorld(true);
   const groups=new Map<string,HotelBed[]>();
   for(const p of this.beds){const key=Math.floor(p.x/24)+':'+Math.floor(p.z/24);if(!groups.has(key))groups.set(key,[]);groups.get(key)!.push(p);}
   gltf.scene.traverse(o=>{if(!(o instanceof THREE.Mesh))return;
    if(!this.disposed){const geometry=o.geometry.clone().applyMatrix4(o.matrixWorld);const uv=geometry.getAttribute('uv');if(uv)for(let i=0;i<uv.count;i++)uv.setY(i,1-uv.getY(i));
     if(o.name==='bed_base')fitBase(geometry);else if(o.name==='duvet')trimDuvet(geometry);
     this.geometries.push(geometry);
     for(const group of groups.values()){const mesh=new THREE.InstancedMesh(geometry,o.name==='bed_base'?this.wood:this.linen,group.length),matrix=new THREE.Matrix4();mesh.name='hotel-bed-'+o.name;mesh.castShadow=mesh.receiveShadow=true;
      group.forEach((p,i)=>{matrix.compose(new THREE.Vector3(p.x,p.y??0,p.z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),p.yaw),new THREE.Vector3(p.width/1.65,1,1));mesh.setMatrixAt(i,matrix);});mesh.computeBoundingSphere();this.scene.add(mesh);this.meshes.push(mesh);
     }
    }
    o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());
   });
  }catch(e){if(!this.disposed)console.warn('Hotel bed load failed',e);}
 }
 update(p:{x:number;z:number},low:boolean){for(const m of this.meshes){const b=m.boundingSphere!;m.visible=Math.hypot(p.x-b.center.x,p.z-b.center.z)<(low?40:70)+b.radius;m.castShadow=!low;}}
 dispose(){this.disposed=true;for(const m of this.meshes){m.removeFromParent();m.dispose();}this.geometries.forEach(g=>g.dispose());}
}
