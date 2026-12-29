import * as THREE from 'three';
import {seededRandom} from '../seeded-random.ts';
import {ALL,NY,PY} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import {circusRoofHeight} from '../circus-scenery.ts';
import {hangingCanvas} from '../circus-cloth.ts';
import {edgeFrame,type EdgeFrame} from './frame.ts';
import {archCard,wayCard} from './big-top-bills.ts';
import {limb,slack,turned,type V3} from './court-shapes.ts';

/** What stands over the ways and hangs under the cloth. Its feet are inside the pockets, and nothing is lower than 3.2 m
 * over a floor somebody walks on. */
const RIGGING_STREAM=0x19d3b5,ASIDE=2.42,CLEAR=3.2;
export function* raiseRigging(kit:Kit,seed:number):Generator<void>{
  const random=seededRandom(seed^RIGGING_STREAM);
  yield* proscenium(edgeFrame(kit,0,-3,3),kit,random);yield;
  // South, west and east; each board says what lies behind it, in the words of the small railway.
  for(const [way,x,z,dir] of [[1,0,3,2],[2,-3,0,1],[3,3,0,0]] as const){signpost(edgeFrame(kit,x,z,dir),way,random);yield;}
  yield* trapezes(kit,random);yield;
}
const local=(f:EdgeFrame,t:number,y:number,u:number):V3=>{const [x,z]=f.point(t,u);return [x,y,z];};
/** One glass bulb in its socket. Most have gone out long ago. */
function bulb(f:EdgeFrame,at:V3,lit:boolean,fine:boolean){const [t,y,u]=at,g=lit||fine?new THREE.IcosahedronGeometry(lit?.062:.052,lit?1:0):new THREE.TetrahedronGeometry(.06);f.put(g.translate(t,y,-u),lit?'circusGlow':'circusIvoryPaint');}
/** The painted arch over the way north. It frames からくり緞帳 for whoever comes in from the south. The night begins there, 28 m
 * away, behind the turning screen and the lamp over it: the arch hangs so high that its lower edge clears the one and its name the other. */
export const ARCH={width:10,low:4.45} as const;
function* proscenium(f:EdgeFrame,kit:Kit,random:()=>number):Generator<void>{
  const {IN,OUT,LEFT,RIGHT}=f,fine=!kit.mobile,width=ARCH.width,height=width*352/1024,{low}=ARCH,depth=2.46,wide=width/8.4;
  for(const s of [-1,1]){
    // A turned column on its box, in the two colours, with a gilt capital.
    const t=s*3.3,n=fine?12:8;f.box(t,.18,depth,.52,1.26,.52,'circusDark',ALL&~NY);f.box(t,.84,depth,.6,.08,.6,'circusBrass',ALL);
    const drums=9,tall=(low-.19-.88)/drums;for(let k=0;k<drums;k++)f.put(new THREE.CylinderGeometry(.19-(k+1)*.004,.19-k*.004,tall,n,1,true).translate(t,.88+(k+.5)*tall,-depth),k&1?'circusIvoryPaint':'circusPaint');
    f.put(turned([[.15,0],[.19,.04],[.18,.10],[.30,.24],[.30,.31],[0,.32]],n).translate(t,low-.21,-depth),'circusBrass');
    // Heavy cloth beside it, tied back at the height of a hand.
    const g=hangingCanvas(1.25,low+.15,s*1.7,.06,!fine),p=g.getAttribute('position');for(let i=0;i<p.count;i++){const y=p.getY(i),tie=Math.exp(-((y-1.25)**2)/.35);p.setX(i,p.getX(i)*(1-.45*tie)+s*.16*tie);}g.computeVertexNormals();f.put(g.translate(s*4.12,.05,-depth-.16),'circusRed');
    f.box(s*4.27,1.27,depth+.14,.74,.07,.2,'circusBrass',IN|OUT|LEFT|RIGHT|PY);yield;
  }
  const y=low+height/2;f.put(archCard(width,height).translate(0,y,-depth+.16),'circusBill');f.put(archCard(width,height).rotateY(Math.PI).translate(0,y,-depth-.03),'circusBill');
  // The laths behind the boards, by which it hangs.
  for(const t of [-3.4,0,3.4])f.box(t,low+height*.62+(t?-.12:.1),depth+.02,.07,height*.62,.05,'circusDark',ALL);
  for(const s of [-1,1])kit.add(limb([local(f,s*3.4,low+height*.76,depth+.05),local(f,s*3.8,circusRoofHeight(0,14.6)-.1,depth+.3)],()=>.016,3,{coat:'metre'}),'rope');
  yield;
  // Bulbs along the lower edge of the arch, and up both its sides. Three of them still burn.
  const line:V3[]=[],arch=(k:number):V3=>{const a=(k+.5)/16*2-1,rise=1-a*a;return [a*2.46*wide,low+(.20+rise*.60)*wide,depth-.21];};for(let k=0;k<16;k++)line.push(arch(k));for(const s of [-1,1])for(let k=0;k<4;k++)line.push([s*3.92*wide,low+(.24+k*.36)*wide,depth-.21]);
  const lit=new Set<number>();while(lit.size<3)lit.add(Math.floor(random()*line.length));line.forEach((p,i)=>bulb(f,p,lit.has(i),fine));
}
/** A board on two thin posts. Smaller than the arch, for the ways that are none. */
function signpost(f:EdgeFrame,way:number,random:()=>number){
  const {kit}=f,u=2.4,w=3.0,h=w*96/512,y=CLEAR+.05+h/2,tilt=(random()-.5)*.05,fine=!kit.mobile;
  for(const s of [-1,1]){const t=s*ASIDE;kit.add(limb([local(f,t,-.4,u),local(f,t,4.35,u)],()=>.055,fine?6:4,{coat:'metre'}),'circusIvoryPaint');for(const at of [1.5,2.2,2.9,3.6])kit.add(new THREE.CylinderGeometry(.06,.06,.22,fine?6:4,1,true).translate(...local(f,t,at,u)),'circusPaint');bulb(f,[t,4.43,u],false,fine);}
  f.box(0,4.2,u,ASIDE*2,.07,.07,'circusDark',ALL);
  for(const s of [-1,1])kit.add(limb([local(f,s*1.2,4.2,u),local(f,s*1.2,y+h/2-.03,u)],()=>.011,3,{coat:'metre'}),'rope');
  // Both sides, but whoever comes from outside only gets the bare board.
  f.put(new THREE.BoxGeometry(w-.03,h-.03,.045).rotateZ(tilt).translate(0,y,-u),'circusDark');f.put(wayCard(way,w,h).translate(0,0,.029).rotateZ(tilt).translate(0,y,-u),'circusBill');
}
/** Two trapezes over the ring: one hangs straight, the other has been drawn aside and tied. And lines, lines everywhere. */
function* trapezes(kit:Kit,random:()=>number):Generator<void>{
  const turn=random()<.5?1:-1,line=(points:readonly V3[],r:number)=>kit.add(limb(points,()=>r,3,{coat:'metre'}),'rope');
  for(const [x,z,y,lean] of [[turn*6.2,-4.6,5.0,0],[turn*6.2,4.4,6.6,1.5]] as const){
    const top=circusRoofHeight(x,z)-.35;for(const s of [-.42,.42])line([[x+s+lean,y,z],[x+s,top,z]],.013);
    kit.add(limb([[x+lean-.5,y,z],[x+lean+.5,y,z]],()=>.024,5,{coat:'metre'}),'circusIvoryPaint');if(lean)line([[x+lean+.4,y,z],[x+lean+turn*2.4,circusRoofHeight(x+lean+turn*2.4,z)-.4,z+1.5]],.01);
  }
  // Strings of pennants from the crown to the quarter poles, hanging tired.
  for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]] as const){
    yield;
    const points=slack([sx*.6,10.75,sz*.6],[sx*12.8,circusRoofHeight(12.8,12.8)-.55,sz*12.8],1.05,kit.mobile?6:10);line(points,.012);
    const flags:number[][]=[[],[]];points.slice(1,-1).forEach((p,i)=>{if((i+sx)%5===3)return;for(const o of kit.mobile?[0]:[0,.5]){const q=points[i+2],a:V3=[p[0]+(q[0]-p[0])*o,p[1]+(q[1]-p[1])*o,p[2]+(q[2]-p[2])*o],c=.24*Math.SQRT1_2;
      const l=[a[0]-c*sx,a[1]+.03,a[2]-c*sz],r=[a[0]+c*sx,a[1]-.03,a[2]+c*sz],d=[a[0]+.05,a[1]-.52,a[2]-.04];flags[(i+(o?1:0))&1].push(...l,...d,...r,...r,...d,...l);}});
    flags.forEach((p,i)=>{if(!p.length)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Array(p.length/3*2).fill(.4),2));g.computeVertexNormals();kit.add(g,i?'circusIvoryPaint':'circusPaint');});
  }
}
