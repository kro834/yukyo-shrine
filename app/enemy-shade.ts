import * as THREE from 'three';
import type {Ground} from './figures/stride.ts';

/** The darkness where a body meets the floor. The lamps of the house are worked out per point and know nothing of whoever stands
 * under them, and without this a being looks pasted onto the picture. One call for everybody. */
const PER=5,RINGS:readonly (readonly [radius:number,dark:number])[]=[[0,.74],[.28,.60],[.55,.30],[.80,.08],[1,0]],AROUND=14;
/** Metres above the floor: enough for the depth of a far picture, too little to be seen from the side. */
const ABOVE=.012;
function disc(){
 const at:number[]=[],tint:number[]=[],index:number[]=[];
 for(const [r,a] of RINGS)for(let i=0;i<AROUND;i++){const w=i/AROUND*Math.PI*2;at.push(Math.sin(w)*r,0,Math.cos(w)*r);tint.push(0,0,0,a);}
 for(let k=1;k<RINGS.length;k++)for(let i=0;i<AROUND;i++){const a=(k-1)*AROUND+i,b=(k-1)*AROUND+(i+1)%AROUND,c=a+AROUND,d=b+AROUND;if(k>1)index.push(a,d,b);index.push(a,c,d);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(at,3));g.setAttribute('color',new THREE.Float32BufferAttribute(tint,4));g.setIndex(index);return g;
}
/** A foot as it is drawn: where it is in the world, and how high the sole stands there. */
export type Print={x:number;z:number;y:number};
export type ShadeOf={feet:readonly Print[];x:number;y:number;z:number;yaw:number;/** Share of the body that is there. */presence:number};
export class FloorShade{
 readonly mesh:THREE.InstancedMesh;private n=0;private m=new THREE.Matrix4();
 constructor(beings:number){
  const material=new THREE.MeshBasicMaterial({name:'enemy-shade',color:'#000000',vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const mesh=this.mesh=new THREE.InstancedMesh(disc(),material,beings*PER);mesh.name='enemy-shade';mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count=0;mesh.visible=mesh.castShadow=mesh.receiveShadow=mesh.frustumCulled=false;mesh.renderOrder=1;mesh.userData.lift=0;
 }
 begin(){this.n=0;}
 /** A wide soft one under the body, which follows the slope, and a small one under each foot that fades as the foot rises. */
 add(b:ShadeOf,ground:Ground){
  if(b.presence<.05)return;const {x,y,z}=b;
  // On steps the tilt would be that of a single edge; there only the feet are shaded.
  const e=.22,right=ground(x+e,z)-ground(x-e,z),ahead=ground(x,z+e)-ground(x,z-e),floor=ground(x,z);
  if(Math.abs(right)<.18&&Math.abs(ahead)<.18&&Math.abs(y-floor)<.06)this.put(x,floor,z,.56*b.presence,right/(2*e),ahead/(2*e),b.yaw,1);
  for(let i=0;i<b.feet.length&&i<PER-1;i++){const f=b.feet[i],on=ground(f.x,f.z),near=1-Math.max(0,f.y-on-.02)*9;if(near>.1&&Math.abs(y-on)<.4)this.put(f.x,on,f.z,.17*Math.min(1,near)*b.presence,right/(2*e),ahead/(2*e),b.yaw,1.45);}
 }
 private put(x:number,y:number,z:number,size:number,tiltX:number,tiltZ:number,yaw:number,long:number){
  if(this.n>=this.mesh.instanceMatrix.count)return;const s=Math.sin(yaw)*size,c=Math.cos(yaw)*size,l=long;
  // Columns: to its side, up, to its front; heights follow the slope.
  this.m.set(c,0,s*l,x,c*tiltX-s*tiltZ,1,(s*tiltX+c*tiltZ)*l,y+ABOVE,-s,0,c*l,z,0,0,0,1);this.mesh.setMatrixAt(this.n++,this.m);
 }
 end(){const {mesh}=this;mesh.count=this.n;mesh.visible=this.n>0;if(!this.n)return;mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,this.n*16);mesh.instanceMatrix.needsUpdate=true;}
 dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();(this.mesh.material as THREE.Material).dispose();this.mesh.dispose();}
}
