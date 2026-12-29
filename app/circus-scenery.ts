// Outside-Site import for verification. Root integration: import * as THREE from 'three'.
import * as THREE from 'three';
import {hangingCanvas} from './circus-cloth.ts';
import {buildCircusLamp} from './circus-lamp.ts';
import type {CircusPlan,CircusPoint} from './circus-types.ts';

export const CIRCUS_MATERIALS={
 circusRed:{color:'#53252b',roughness:.96,metalness:0,side:THREE.DoubleSide},
 circusIvory:{color:'#aa9676',roughness:.97,metalness:0,side:THREE.DoubleSide},
 circusDark:{color:'#30272b',roughness:.92,metalness:0},
 circusPaint:{color:'#51232a',roughness:.43,metalness:.08},
 circusIvoryPaint:{color:'#b4a68f',roughness:.57,metalness:.02},
 circusMetal:{color:'#62666a',roughness:.61,metalness:.72},
 circusBrass:{color:'#947047',roughness:.48,metalness:.66},
 // Luminous frosted glass, independent of the unchanged room-light intensity.
 circusGlow:{color:'#9a927e',emissive:'#ffd5a0',emissiveIntensity:1.05,roughness:.74},
} as const;
export type CircusMaterial=keyof typeof CIRCUS_MATERIALS|'wood'|'planks'|'rope';
export type CircusAdd=(g:THREE.BufferGeometry,material:CircusMaterial)=>void;
type Cell={x:number;z:number;h:number;kind:string;section?:string;lamp?:boolean};
type Wall={x:number;z:number;h:number;alongX:boolean;insideX:number;insideZ:number;twoSided?:boolean;open?:unknown};
type Layout={grid:Map<string,Cell>;walls?:readonly Wall[];rooms?:readonly {x1:number;x2:number;z1:number;z2:number}[]};
const box=(add:CircusAdd,x:number,y:number,z:number,w:number,h:number,d:number,m:CircusMaterial)=>add(new THREE.BoxGeometry(w,h,d).translate(x,y,z),m);
const cylinder=(add:CircusAdd,x:number,y:number,z:number,r:number,h:number,m:CircusMaterial,rb=r,segments=12)=>add(new THREE.CylinderGeometry(r,rb,h,segments).translate(x,y,z),m);
function rod(add:CircusAdd,a:THREE.Vector3,b:THREE.Vector3,r:number,m:CircusMaterial){const delta=b.clone().sub(a),g=new THREE.CylinderGeometry(r,r,delta.length(),6);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()));g.translate(...a.clone().add(b).multiplyScalar(.5).toArray());add(g,m);}
export const circusCentral=(x:number,z:number)=>Math.abs(x)<=34&&Math.abs(z)<=34;
export const circusRoofHeight=(x:number,z:number)=>6.15+5.85*(1-Math.min(1,Math.max(Math.abs(x),Math.abs(z))/34));

/** Height of the cloth over a cell: the canopy over the ring (but the low ways behind the seats end where their lining does, and
 * the canopy is seen above them), the real height of the plan over halls, crossings and the file
 * of hoops, and the low backstage canvas of 4.25 m, where the walls end, over everything else. */
export function circusCeiling(c:Cell){
 if(circusCentral(c.x*4,c.z*4))return c.section==='low'?c.h:circusRoofHeight(c.x*4,c.z*4);
 return c.section==='hall'?c.h:c.section==='crossing'||c.section==='torii'?Math.min(c.h,5):Math.min(c.h,4.25);
}
/** Without `o` the cell of the old lattice. `bare`: the floor is somebody else's; `open`: so is the ceiling; `dark`: no lamp;
 * `beside`: where the lamp hangs when the middle has to stay clear for tall masks.
 * The central roof is emitted separately, including above nonwalkable gaps. */
export function buildCircusCell(c:Cell,add:CircusAdd,fixture?:(x:number,y:number,z:number,color:string)=>void,o:{bare?:boolean;open?:boolean;dark?:boolean;beside?:readonly [x:number,z:number]}={}){
 const x=c.x*4,z=c.z*4,central=circusCentral(x,z),ceiling=circusCeiling(c);
 if(!o.bare)box(add,x,-.13,z,4,.26,4,'planks');
 // Small sunk board joints; no floor geometry rises into the walking surface.
 if(!central&&!o.open){
  box(add,x,ceiling+.035,z,4,.07,4,(Math.floor(c.x/3)+Math.floor(c.z/3))%2?'circusDark':'circusRed');
  // A low ceiling keeps its batten above the cloth, where no mask can touch it.
  if(ceiling>=3)box(add,x,ceiling-.10,z,4,.13,.08,'circusMetal');
 }
 const lit=central?(c.x===0||c.z===0)&&(c.x+c.z)%4===0:c.section&&c.section!=='room'&&c.section!=='stair'?c.lamp===true:(c.x+c.z)%7===0;
 if(lit&&!o.dark){
  const [lx,lz]=central||!o.beside?[x,z]:o.beside,y=Math.min(3.38,ceiling-.48);
  buildCircusLamp(add,lx,y,lz);
  rod(add,new THREE.Vector3(lx,y+.282,lz),new THREE.Vector3(lx,ceiling-.05,lz),.012,'rope');
  fixture?.(lx,y-.04,lz,'#cda16d');
 }
 return true;
}

/** Pleated canvas at the SAME footprint as the layout wall. No extra floor blockers.
 * A room partition keeps its old height. The big-top exterior reaches its canopy.
 */
export function buildCircusWall(w:Wall,add:CircusAdd,lightweight=false){
 const tentBoundary=!w.twoSided&&circusCentral(w.x,w.z)&&Math.max(Math.abs(w.x),Math.abs(w.z))>=33.9;
 const top=tentBoundary?circusRoofHeight(w.x,w.z):Math.min(w.h,4.25);
 const g=hangingCanvas(4.06,top,w.x*.31+w.z*.17,.062,lightweight);
 if(!w.alongX)g.rotateY(Math.PI/2);
 g.translate(w.x,0,w.z);
 const stripe=((Math.round(w.x/4)+Math.round(w.z/4))%4+4)%4;add(g,stripe===0?'circusIvory':'circusRed');
 // The rope it hangs from stays in the wall's own thickness and shows on both of its sides; the hem is sewn by the fabric's finish.
 const rope=new THREE.CylinderGeometry(.036,.036,4,lightweight?4:5,1,true);if(w.alongX)rope.rotateZ(Math.PI/2);else rope.rotateX(Math.PI/2);add(rope.translate(w.x,Math.max(.3,top-.15),w.z),'rope');
 for(const t of [-1.75,1.75]){
  const x=w.x+(w.alongX?t:0)+w.insideX*.09,z=w.z+(w.alongX?0:t)+w.insideZ*.09;
  const eye=new THREE.CircleGeometry(.032,5);eye.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(w.insideX,0,w.insideZ)));eye.translate(x,top-.11,z);add(eye,'circusBrass');
 }
 return true;
}

/** Twenty actual radial cloth panels. Color boundaries are straight seams instead
 * of quantized triangle-centroid colors. Angular cuts at square corners keep the
 * roof precisely inside +/-34 m; adjacent panels share their full edge positions.
 */
function buildCanopyPanels(add:CircusAdd){
 const panelCount=20,radialSteps=24,angularSteps=8;
 for(let panel=0;panel<panelCount;panel++){
  const a0=panel*Math.PI*2/panelCount,a1=(panel+1)*Math.PI*2/panelCount,angles:number[]=[];
  for(let j=0;j<=angularSteps;j++)angles.push(a0+(a1-a0)*j/angularSteps);
  for(let corner=0;corner<4;corner++){const a=Math.PI/4+corner*Math.PI/2;if(a>a0+1e-9&&a<a1-1e-9&&!angles.some(v=>Math.abs(v-a)<1e-9))angles.push(a);}
  angles.sort((a,b)=>a-b);const columns=angles.length,p:number[]=[],uv:number[]=[],idx:number[]=[];
  for(let radial=0;radial<=radialSteps;radial++)for(const angle of angles){
   const t=radial/radialSteps,r=34/Math.max(Math.abs(Math.sin(angle)),Math.abs(Math.cos(angle))),x=Math.sin(angle)*r*t,z=Math.cos(angle)*r*t;
   // Sag is zero at every seam and at apex/eave, continuous across every panel.
   const panelU=(angle-a0)/(a1-a0);
   const sag=(.60*Math.sin(Math.PI*t)+.035*Math.sin(6*Math.PI*t))*Math.sin(Math.PI*panelU);
   p.push(x,circusRoofHeight(x,z)-sag,z);uv.push(x,z);
  }
  for(let radial=0;radial<radialSteps;radial++)for(let j=0;j<columns-1;j++){
   const a=radial*columns+j,b=a+columns;idx.push(a,b,b+1);if(radial>0)idx.push(a,b+1,a+1);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.userData.surfaceUV='authored';g.userData.circusCanopyPanel=panel;add(g,panel%2?'circusRed':'circusIvory');
  // Sewn-in reinforcing cord follows each shared radial seam beneath the cloth.
  // Stop short of the crown so twenty cords cannot pile up at one vertex.
  const seamRadius=34/Math.max(Math.abs(Math.sin(a0)),Math.abs(Math.cos(a0)));
  const seamPoint=(r:number)=>{const x=Math.sin(a0)*r,z=Math.cos(a0)*r;return new THREE.Vector3(x,circusRoofHeight(x,z)-.035,z);};
  rod(add,seamPoint(.8),seamPoint(seamRadius-.06),.018,'rope');
 }
}
/** The side cloth that closes the tent between the eaves of the canopy and whatever ends lower: another house's wall, or a way out. */
function buildSideCloth(layout:Layout,add:CircusAdd){
 if(!layout.walls)return;
 const walls=new Map(layout.walls.map(w=>[w.x+','+w.z,w])),edge=34;
 for(let bay=-8;bay<=8;bay++)for(const [x,z] of [[bay*4,-edge],[bay*4,edge],[-edge,bay*4],[edge,bay*4]]){
  const w=walls.get(x+','+z),shut=w&&!w.open;if(shut&&!w.twoSided)continue;
  const low=shut?Math.min(w.h,4.25)-.12:4.18,top=circusRoofHeight(x,z)+.02;if(top-low<.2)continue;
  const g=hangingCanvas(4.02,top-low,x*.23+z*.41,.05,true);if(Math.abs(x)===edge)g.rotateY(Math.PI/2);
  // A hand inside the edge, so that it hangs in front of the lower wall and not in it.
  add(g.translate(x-Math.sign(Math.abs(x)===edge?x:0)*.13,low,z-Math.sign(Math.abs(z)===edge?z:0)*.13),(bay&3)===0?'circusIvory':'circusRed');
 }
}
/** Points of the route, half a metre apart, that one straight rail covers. */
const RAIL_POINTS=8;
/** Static rails, boarding marks, control hardware and a complete radial-panel big top.
 * Every geometry is in world space. No new movement obstacles are introduced.
 * Functional moving apparatus is provided by circus-dynamics.ts.
 */
export function buildCircusScenery(plan:CircusPlan,layout:Layout,add:CircusAdd,fixture:(x:number,y:number,z:number,color:string)=>void){
 if(!plan.track.length)return;
 const total=plan.track.length,step=(i:number)=>{const a=plan.track[i%total],b=plan.track[(i+1)%total];return {a,dx:b.x-a.x,dz:b.z-a.z,len:Math.hypot(b.x-a.x,b.z-a.z)};};
 // On a straight one length of rail lies over eight points of the route.
 for(let i=0;i<total;){
  const {a,dx,dz,len}=step(i);if(len<1e-6){i++;continue;}
  let run=1,whole=len;while(run<RAIL_POINTS&&i+run<total){const n=step(i+run);if(Math.abs(n.dx*dz-n.dz*dx)>1e-9*len||n.len<1e-6)break;whole+=n.len;run++;}
  const ux=dx/len,uz=dz/len,yaw=Math.atan2(dx,dz);
  for(const side of [-1,1])add(new THREE.BoxGeometry(.055,.045,whole+.006).rotateY(yaw).translate(a.x+ux*whole/2-uz*side*.41,.027,a.z+uz*whole/2+ux*side*.41),'circusMetal');
  i+=run;
 }
 for(let i=0;i<total;i+=2){
  const {a,dx,dz,len}=step(i);if(len<1e-6)continue;const nx=-dz/len,nz=dx/len,yaw=Math.atan2(dx,dz);
  add(new THREE.BoxGeometry(1.12,.027,.12).rotateY(yaw).translate(a.x,.01,a.z),'wood');
  // Heads of the spikes: from above, and nobody ever sees them otherwise, a square of brass is enough.
  for(const side of [-1,1])add(new THREE.PlaneGeometry(.05,.05).rotateX(-Math.PI/2).rotateY(yaw+.4).translate(a.x+nx*side*.47,.030,a.z+nz*side*.47),'circusBrass');
 }
 for(const station of plan.stations){
  // Boarding area is paint/inlay flush with the existing floor, never a raised box.
  const tangent={x:station.position.z===0?0:1,z:station.position.x===0?0:1};
  const normal={x:(station.exit.x-station.position.x)/1.25,z:(station.exit.z-station.position.z)/1.25};
  const yaw=Math.atan2(tangent.x,tangent.z);
  add(new THREE.BoxGeometry(.30,.012,2.8).rotateY(yaw).translate(station.exit.x,.011,station.exit.z),'circusIvoryPaint');
  // A larger caged lantern marks each station, leaving track/crossings clear.
  const x=station.position.x+normal.x*1.30,z=station.position.z+normal.z*1.30;
  buildCircusLamp(add,x,3.22,z,true);
  rod(add,new THREE.Vector3(x,3.63,z),new THREE.Vector3(x,circusRoofHeight(x,z)-.05,z),.014,'rope');fixture(x,3.05,z,'#d4a269');
 }
 for(const device of plan.devices){
  // Mark the user's safe operating point without placing a pedestal in that point.
  const x=device.control.x,z=device.control.z;
  const ring=new THREE.RingGeometry(.29,.34,20);ring.rotateX(-Math.PI/2);ring.translate(x,.012,z);add(ring,'circusBrass');
  const plaque=new THREE.RingGeometry(.12,.19,4);plaque.rotateX(-Math.PI/2);plaque.rotateY(device.yaw);plaque.translate(x,.014,z);add(plaque,'circusIvoryPaint');
 }
 // The central 68 m canopy stays clear of upper decks beginning at 50 m.
 buildCanopyPanels(add);buildSideCloth(layout,add);
 // Four masts stand only in actual nonwalkable pockets. No pole at the turntable.
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const x=sx*28.3,z=sz*28.3;
  if(layout.grid.has(Math.round(x/4)+','+Math.round(z/4)))continue;
  cylinder(add,x,3.5,z,.10,7,'circusMetal');
  rod(add,new THREE.Vector3(x,7,z),new THREE.Vector3(0,11.9,0),.026,'rope');
  cylinder(add,x,7.07,z,.15,.07,'circusBrass');
 }
 // A suspended rigging crown makes the square canopy read as an old circus tent.
 const crown=new THREE.TorusGeometry(.7,.045,6,24);crown.rotateX(Math.PI/2);crown.translate(0,10.9,0);add(crown,'circusMetal');
}



