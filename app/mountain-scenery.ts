import * as THREE from 'three';
import {DIR,type Dir} from './corridor-plans.ts';
import {mountainGeometry,mountainHeight} from './mountain-terrain.ts';
import {siteOf,HOUSE,OPEN,UNDER} from './mountain/site.ts';
import {raiseBay,raiseCell} from './mountain/inside.ts';
import {raiseBack,raiseHouseRoof,raiseRoof} from './mountain/roofs.ts';
import {raiseBank,raiseEdge,raiseGround} from './mountain/terrace.ts';
import {raiseCanopy,raiseFront} from './mountain/fronts.ts';
import {raiseRoom} from './mountain/rooms.ts';
import type {Kit} from './build-kit.ts';
import type {Cell,Room,Wall} from './shrine-layout.ts';
import type {CircusPlan} from './circus-types.ts';

type Add=Kit['add'];
type Fixture=(x:number,y:number,z:number,color:string)=>void;
/** Without decks above there is nothing to be cut off at their underside: a roof may pass beside one. */
const free=(kit:Kit,make:()=>void)=>{const {ground}=kit;kit.ground=false;try{make();}finally{kit.ground=ground;}};
/** Ground, roof and lamp of a cell. The plan says which cells carry a lamp. */
export function buildMountainCell(kit:Kit,c:Cell){
 const site=siteOf(kit),{x,z}=c,at=site.at(x,z),lit=c.lamp===true;
 if(at===UNDER||at===HOUSE)raiseCell(kit,c,lit);
 if(at===UNDER)free(kit,()=>raiseRoof(kit,x,z));
 if(at!==OPEN)return;raiseGround(kit,x,z,lit);
 for(let d=0;d<4;d++){const [dx,dz]=DIR[d];if(site.side(x,z,d)==='door'&&site.at(x+dx,z+dz)===HOUSE)raiseCanopy(kit,x,z,d as Dir);}
}
/** Both sides of a wall, each as the place before it is built, and its back where there is no other side. */
export function buildMountainWall(kit:Kit,w:Wall){
 const site=siteOf(kit),d=DIR.findIndex(([dx,dz])=>dx===-w.insideX&&dz===-w.insideZ) as Dir,x=Math.round((w.x+w.insideX*2)/4),z=Math.round((w.z+w.insideZ*2)/4);
 const face=(cx:number,cz:number,q:Dir)=>{const at=site.at(cx,cz);if(at===OPEN){if(site.side(cx,cz,q)==='rail')raiseEdge(kit,cx,cz,q);else raiseFront(kit,cx,cz,q);}else if((at===UNDER||at===HOUSE)&&!site.lined(cx,cz))raiseBay(kit,cx,cz,q);};
 face(x,z,d);if(w.twoSided)face(x-w.insideX,z-w.insideZ,(d^1) as Dir);else if(site.side(x,z,d)==='lone')raiseBack(kit,x,z,d);
}
/** The two sides of a lane that is only 2.72 m wide: a lining under a roof, a cutting under the sky. */
export function buildMountainLane(kit:Kit,n:{x:number;z:number;alongX:boolean}){
 const x=Math.round(n.x/4),z=Math.round(n.z/4),way=n.alongX?2:0;if(siteOf(kit).at(x,z)===OPEN)raiseBank(kit,x,z,way);else for(const d of [way,way+1] as Dir[])raiseBay(kit,x,z,d);
}
export function buildMountainRoom(kit:Kit,r:Room,reserved:boolean){free(kit,()=>raiseHouseRoof(kit,r));if(!reserved)raiseRoom(kit,r);}
/** Rows of ground and crags between two frames. */
const AT_A_TIME=24;
/** Points of the track in one piece of rail: two metres, as long as the slopes allow. */
const PIECE=4;
export function* buildMountainRail(plan:CircusPlan,add:Add,fixture:Fixture){
 const points=plan.track,n=points.length;let done=0;
 const piece=(from:number,to:number)=>{
  const a=points[from],b=points[to%n],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);if(l<.01)return;
  // Three faces are all that anybody sees of a rail, and of a sleeper.
  const g=new THREE.BufferGeometry(),pos:number[]=[],index:number[]=[],strip=(off:number,wide:number,top:number,start:number,length:number,foot=0)=>{
   const tx=dx/l,tz=dz/l,nx=-tz,nz=tx,at=(s:number,o:number,y:number)=>pos.push(a.x+tx*s+nx*o,y,a.z+tz*s+nz*o),e=start+length;
   for(const [o0,y0,o1,y1] of [[off-wide,foot,off-wide,top],[off-wide,top,off+wide,top],[off+wide,top,off+wide,foot]] as const){const i=pos.length/3;at(start,o0,y0);at(e,o0,y0);at(e,o1,y1);at(start,o1,y1);index.push(i,i+1,i+2,i,i+2,i+3);}
  };
  for(const side of [-1,1])strip(.41*side,.028,.101,0,l);
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(pos.flatMap((_,i)=>i%3?[]:[(pos[i]+pos[i+2])*.3,pos[i+1]*.3]),2));g.setIndex(index);g.userData.surfaceUV='authored';add(g,'steel');
 };
 for(let i=0;i<n;){
  let j=i+1;const a=points[i],b=points[j%n],turn=Math.atan2(b.x-a.x,b.z-a.z);while(j<n&&j-i<PIECE){const c=points[j%n],e=points[(j+1)%n],t=Math.atan2(e.x-c.x,e.z-c.z);if(Math.abs(Math.atan2(Math.sin(t-turn),Math.cos(t-turn)))>.02)break;j++;}
  piece(i,j);if(++done%AT_A_TIME===0)yield;i=j;
 }
 for(let i=0;i<n;i+=2){if(i%(AT_A_TIME*4)===0)yield;const a=points[i],b=points[(i+2)%n],dx=b.x-a.x,dz=b.z-a.z;if(!Math.hypot(dx,dz))continue;
  const g=new THREE.BoxGeometry(1.25,.07,.16).rotateY(Math.atan2(dx,dz)).translate(a.x,.014,a.z);g.userData.faces=4|16|32;add(g,'wood');}
 for(const s of plan.stations){
  // 乗り場: a yellow line to stand behind, a lamp on a post, and the board that names the stop without a word.
  const {x,z}=s.exit;
  const g=(w:number,h:number,d:number,y:number,m:Parameters<Add>[1])=>add(new THREE.BoxGeometry(w,h,d).translate(x,y,z+2),m);add(new THREE.BoxGeometry(.45,.02,3).translate(x,.01,z),'gold');g(.08,2.2,.08,1.1,'steel');g(.40,.24,.3,2.27,'coolLight');g(.52,.05,.42,2.42,'steel');fixture(x,2.12,z+2,'#b5cace');
 }
}
/** A tooth of rock, broken and leaning a little. Every face gets its picture straight from the front, so that nothing runs down it in stripes. */
function crag(x:number,z:number,h:number,seed:number){
 const g=new THREE.IcosahedronGeometry(1,1),p=g.getAttribute('position'),a=x*1.3+seed,b=z*.9-seed,lean=Math.sin(a*2.1)*.9,sums=new Map<string,THREE.Vector3>(),name=(i:number)=>Math.round(p.getX(i)*400)+','+Math.round(p.getY(i)*400)+','+Math.round(p.getZ(i)*400);
 for(let i=0;i<p.count;i++){
  const px=p.getX(i),py=p.getY(i),pz=p.getZ(i),k=.5+.5*py,wild=Math.sin(px*3.3+a)*Math.cos(pz*2.9+b)+.6*Math.sin(py*5.1+px*2.3+pz*3.7+a),r=3.3*(1-.58*k**1.5)*(1+.16*wild);
  const wx=x+px*r+lean*k*k,wz=z+pz*r*.86;p.setXYZ(i,wx,-2.5+h*k**.9+.5*wild*k+mountainHeight(wz),wz);
 }
 g.computeVertexNormals();const n=g.getAttribute('normal'),uv=g.getAttribute('uv'),v=new THREE.Vector3();for(let i=0;i<p.count;i++){const k=name(i);v.fromBufferAttribute(n,i);sums.get(k)?.add(v)??sums.set(k,v.clone());}
 for(const s of sums.values())s.normalize();
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(n,i);const flat=Math.hypot(v.x,v.z),top=flat<.45;if(top)uv.setXY(i,p.getX(i)/2.7,p.getZ(i)/2.7);else uv.setXY(i,(p.getX(i)*-v.z+p.getZ(i)*v.x)/flat/2.7,p.getY(i)/flat/2.7);
  // Halfway between a cut stone and a round one.
  v.add(sums.get(name(i))!).normalize();n.setXYZ(i,v.x,v.y,v.z);
 }
 g.userData.surfaceUV='authored';g.userData.mountainTerrain=true;return g;
}
/** Squares of ground in one piece, along each side. */
const FIELD=10;
/** Eight ways to look for the next cell of the house. */
const AROUND=[[0,1],[0,-1],[1,0],[-1,0],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]] as const;
export function* buildMountainLandscape(grid:Map<string,Cell>,add:Add,seed:number){
 const n=110,step=4,positions:number[]=[],uv:number[]=[],indices:number[]=[];
 // Asked half a million times: by number, not by text.
 const spot=(x:number,z:number)=>x*4096+z,cells=new Set<number>();for(const k of grid.keys()){const i=k.indexOf(',');cells.add(spot(+k.slice(0,i),+k.slice(i+1)));}
 const occupied=(x:number,z:number)=>cells.has(spot(Math.round(x/4),Math.round(z/4)));let rows=0,teeth=0;
 for(let iz=0;iz<=n;iz++){if(iz%3===2)yield;for(let ix=0;ix<=n;ix++){
  const x=(ix-n/2)*step,z=(iz-n/2)*step;let clearance=0;
  for(let radius=0;radius<=24;radius+=4){if(AROUND.some(([dx,dz])=>occupied(x+dx*radius,z+dz*radius)))break;clearance=radius;}
  const wave=Math.sin(x*.041+seed)*Math.cos(z*.036)+.45*Math.sin(x*.096+z*.073)+.20*Math.cos(x*.23-z*.19),edge=Math.min(1,clearance/16);
  positions.push(x,-.4+edge*(-10+wave*18),z);uv.push(x/2.7,z/2.7);
 }}
 yield;
 // Its light and its height are worked out for the whole, and then it is cut into fields of forty metres: so the camera draws only those
 // it looks at, and no seam shows. What lies wholly under floors is not kept at all.
 for(let iz=0;iz<n;iz++)for(let ix=0;ix<n;ix++){const a=iz*(n+1)+ix;indices.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);}
 const whole=new THREE.BufferGeometry();whole.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));whole.setIndex(indices);mountainGeometry(whole);yield;
 const p=whole.getAttribute('position').array,normals=whole.getAttribute('normal').array,floor=new Uint8Array((n+1)**2);for(let i=0;i<floor.length;i++)floor[i]=+occupied((i%(n+1)-n/2)*step,(Math.floor(i/(n+1))-n/2)*step);
 for(let fz=0;fz<n;fz+=FIELD){for(let fx=0;fx<n;fx+=FIELD){
  const index:number[]=[],use=new Map<number,number>(),own=(i:number)=>{let k=use.get(i);if(k===undefined)use.set(i,k=use.size);return k;};
  for(let iz=fz;iz<Math.min(n,fz+FIELD);iz++)for(let ix=fx;ix<Math.min(n,fx+FIELD);ix++){const a=iz*(n+1)+ix;if(floor[a]&&floor[a+1]&&floor[a+n+1]&&floor[a+n+2])continue;for(const i of [a,a+n+1,a+1,a+1,a+n+1,a+n+2])index.push(own(i));}
  if(!index.length)continue;const pos=new Float32Array(use.size*3),nor=new Float32Array(use.size*3),tex=new Float32Array(use.size*2);
  for(const [i,k] of use){pos.set([p[i*3],p[i*3+1],p[i*3+2]],k*3);nor.set([normals[i*3],normals[i*3+1],normals[i*3+2]],k*3);tex.set([uv[i*2],uv[i*2+1]],k*2);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));g.setIndex(index);g.userData.surfaceUV='authored';g.userData.mountainTerrain=true;add(g,'rock');yield;
 }}
 whole.dispose();
 // Close crags occupy only voids. Radius tests keep every path and room clear.
 for(let x=-188;x<=188;x+=8)for(let z=-188;z<=188;z+=8){
  if(++rows%(AT_A_TIME*4)===0)yield;
  if(Math.abs(Math.sin(x*1.17+z*.39+seed))<.86)continue;
  if(Array.from({length:16},(_,i)=>i*Math.PI/8).some(a=>occupied(x+Math.cos(a)*5,z+Math.sin(a)*5))||occupied(x,z))continue;
add(crag(x,z,8+9*(.5+.5*Math.sin(x*.1-z*.17)),seed),'rock');if(++teeth%8===0)yield;
 }
 yield;
 // A continuous fractured ridgeline avoids isolated cone-shaped mountains.
 const ridgeP:number[]=[],ridgeUV:number[]=[],ridgeI:number[]=[],angles=256,rings=12;
 for(let r=0;r<=rings;r++)for(let j=0;j<=angles;j++){
  const a=j/angles*Math.PI*2,rr=192+r*13;
  const profile=Math.sin(Math.PI*r/rings)**1.5;
  const peaks=75+25*Math.sin(a*5+.8)+17*Math.sin(a*11+seed*.1)+8*Math.sin(a*23+2);
  const fracture=Math.sin(a*37+r*1.8)*2.3+Math.cos(a*53-r*.6)*1.4;
  const radius=rr+Math.sin(a*7)*8*Math.sin(Math.PI*r/rings);
  ridgeP.push(Math.cos(a)*radius,-15+profile*peaks+fracture*profile,Math.sin(a)*radius);
  // Seen from two hundred metres a picture two metres wide turns into a weave: here one stone is a cliff, and the rows wander.
  ridgeUV.push(j/angles*72+.4*Math.sin(a*9+r*.9),r*.75+.5*Math.sin(a*13));
 }
 for(let r=0;r<rings;r++)for(let j=0;j<angles;j++){const i=r*(angles+1)+j;ridgeI.push(i,i+1,i+angles+1,i+1,i+angles+2,i+angles+1);}
 const ridge=new THREE.BufferGeometry();ridge.setAttribute('position',new THREE.Float32BufferAttribute(ridgeP,3));ridge.setAttribute('uv',new THREE.Float32BufferAttribute(ridgeUV,2));ridge.setIndex(ridgeI);ridge.computeVertexNormals();ridge.userData.surfaceUV='authored';add(ridge,'rock');
}
