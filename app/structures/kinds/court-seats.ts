import * as THREE from 'three';
import type {Kit} from '../../build-kit.ts';
import {bench,type P3} from '../joinery.ts';
import {planLift} from '../lift.ts';
import {box,flat,plan,ramp} from '../plan.ts';
import type {Placed,Plan,Skin} from '../types.ts';
import {bellRule,courtHour,type CourtView} from '../water.ts';
import type {Court,CourtSite} from './court.ts';
import {depth} from './court-tower.ts';

/** Two rows to a bank, ten seats to a side: a hundred and twenty in three pairs of banks. */
const ROWS=6,SIDE=10,WIDE=.62,HINGE=.44,TOP=.98;
/** Middle of a pair of banks. The crossings between them lie on the nodes of the plan, so nobody runs into a seat. */
const bankAt=(rows:number,k:number)=>rows*2-4-4*k;
/** A shallow bowl: down from the stage, then up again row by row, level only where the last seats have ended. */
function hall(rows:number):Plan{
  const cell=(j:number)=>rows===4?[flat(0),ramp(3,-.2,0),ramp(3,-.4,-.2),ramp(3,0,-.4)][j]:[flat(0),ramp(3,-.1,0),ramp(3,-.25,-.1),ramp(3,-.4,-.25),ramp(3,0,-.4)][j];
  const wide=[0,1,2,3,4];
  return plan({rows:wide.slice(0,rows).map(()=>'ooooo'),mouths:[...wide.map(i=>[i,0,3] as const),...wide.map(i=>[i,rows-1,1] as const)],need:2,stub:0,turns:[0],outer:()=>'rail',
    lifts:Object.fromEntries(wide.flatMap(i=>wide.slice(0,rows).map(j=>[i+','+j,cell(j)]))),
    boxes:[0,1,2].flatMap(k=>[-1,1].map(s=>box(s*4.1,bankAt(rows,k),6.2,2.5,1.05)))});
}
type Seat={x:number;y:number;z:number;/** toward the stage, a little inward */yaw:number;/** 0 is the row nearest the stage */row:number;/** as painted on the plate, 1–20 from the left as seen from the stage */no:number};
export function seatsOf(p:{plan:Plan}):Seat[]{
  const rows=depth(p),lift=planLift(p.plan),out:Seat[]=[];
  for(let r=0;r<ROWS;r++)for(let i=0;i<SIDE*2;i++){
    // Every row is an arc about the middle of the stage.
    const n=i-SIDE+.5,x=n*WIDE+Math.sign(n),z=bankAt(rows,r>>1)+(r&1?-.62:.60)+.004*x*x;out.push({x,y:lift(0,bankAt(rows,r>>1)+(r&1?-.8:.8))??0,z,yaw:-.008*x,row:r,no:i+1});}
  return out;
}
/** 十一番: first row, beside the aisle. At the beginning it is the only one that is down; at the end the only one that is not. */
export const ELEVEN=(s:Seat)=>s.row===0&&s.no===11;
export const sat=(s:Seat,hour:number)=>ELEVEN(s)?hour<3:hour>=3||hour===2&&s.row>=2||hour===1&&s.row===ROWS-1;
const inSeat=(s:Seat)=>{const c=Math.cos(s.yaw),n=Math.sin(s.yaw);return (x:number,y:number,z:number):P3=>[s.x+c*x+n*z,s.y+y,s.z-n*x+c*z];};

/** Upper edge of a back, hollow in the middle, shoulders rounded off: across, up, and how far it falls back. */
const crown=(w:number)=>[[-w,.86,0],[-w*.52,TOP,-.03],[w*.52,TOP,-.03],[w,.86,0]] as const;
function seat(b:ReturnType<typeof bench>,s:Seat,fine:boolean){
  const f=inSeat(s),w=WIDE/2-.045;
  if(fine){
    // Shell of the back; its cloth belongs to the cushions.
    const line=crown(w),foot=HINGE-.04;
    for(let k=0;k<3;k++){const [x0,h0,d0]=line[k],[x1,h1,d1]=line[k+1];
      b.quad('dark',f(x1,foot,-.05),f(x0,foot,-.05),f(x0,h0,-.15),f(x1,h1,-.15));b.quad('dark',f(x0,h0,-.09+d0*.4),f(x1,h1,-.09+d1*.4),f(x1,h1,-.15),f(x0,h0,-.15));}
    b.quad('dark',f(w,foot,.02),f(w,foot,-.05),f(w,.86,-.15),f(w,.86,-.09));b.quad('dark',f(-w,foot,-.05),f(-w,foot,.02),f(-w,.86,-.09),f(-w,.86,-.15));
  }else{b.quad('dark',f(w,.4,-.05),f(-w,.4,-.05),f(-w,.93,-.15),f(w,.93,-.15));b.quad('dark',f(-w,.93,-.09),f(w,.93,-.09),f(w,.93,-.15),f(-w,.93,-.15));}
  // One iron standard between two seats, one more at the end of a row, with a wooden rest on it.
  for(const u of s.no===SIDE||s.no===SIDE*2?[-WIDE/2,WIDE/2]:[-WIDE/2]){
    const t=.022,a=.034,h=.62;b.quad('steel',f(u+t,0,.30),f(u+t,0,-.06),f(u+t,h,-.06),f(u+t,h,.36));b.quad('steel',f(u-t,0,-.06),f(u-t,0,.30),f(u-t,h,.36),f(u-t,h,-.06));if(fine)b.quad('steel',f(u-t,0,.30),f(u+t,0,.30),f(u+t,h,.36),f(u-t,h,.36));
    b.quad('dark',f(u-a,h+.03,.38),f(u+a,h+.03,.38),f(u+a,h+.03,-.06),f(u-a,h+.03,-.06));b.quad('dark',f(u-a,h-.02,.38),f(u+a,h-.02,.38),f(u+a,h+.03,.38),f(u-a,h+.03,.38));
  }
}
/** The boxes with a light on behind them, by tier: without any the two tiers were a black board in the sky. */
const TAKEN=[[0,1,3,6],[2,3,5]] as const;
/** Two tiers of seven boxes over the far gallery. Nobody can get there; it is only that one looks up. */
function loges(b:ReturnType<typeof bench>,north:number,fine:boolean){
  const z=north-.7,w=1.96,deep=1.1;
  for(const [lo,hi] of [[4.6,7.2],[7.4,10]] as const)for(let i=0;i<7;i++){
    const x=(i-3)*w,l=x-w/2,r=x+w/2,rail=lo+.95,spring=hi-.95,n=fine?4:1;
    // Breast of the box, swelling a little toward the hall, with a gilt line under the rest.
    b.quad('dark',[l,lo,z],[r,lo,z],[r,lo+.5,z+(fine?.16:0)],[l,lo+.5,z+(fine?.16:0)]);if(fine){b.quad('dark',[l,lo+.5,z+.16],[r,lo+.5,z+.16],[r,rail,z+.05],[l,rail,z+.05]);b.quad('gold',[l+.12,rail-.14,z+.10],[r-.12,rail-.14,z+.10],[r-.12,rail-.10,z+.10],[l+.12,rail-.10,z+.10]);}
    b.quad('red',[l,rail,z+(fine?.05:0)],[r,rail,z+(fine?.05:0)],[r,rail,z-.16],[l,rail,z-.16]);
    b.quad((TAKEN[lo<6?0:1] as readonly number[]).includes(i)?'washiLit':'black',[l,lo,z-deep],[r,lo,z-deep],[r,hi,z-deep],[l,hi,z-deep]);
    // Posts and a flat arch.
    b.quad('dark',[l-.09,rail,z],[l+.09,rail,z],[l+.09,hi,z],[l-.09,hi,z]);if(i===6)b.quad('dark',[r-.09,rail,z],[r+.09,rail,z],[r+.09,hi,z],[r-.09,hi,z]);
    for(let k=0;k<n;k++){const u=(q:number)=>l+.09+(w-.18)*q,y=(q:number)=>n===1?hi-.35:spring+.62*Math.sin(Math.PI*q),q0=k/n,q1=(k+1)/n;b.quad('dark',[u(q0),y(q0),z],[u(q1),y(q1),z],[u(q1),hi,z],[u(q0),hi,z]);if(fine)b.quad('gold',[u(q0),y(q0),z+.02],[u(q1),y(q1),z+.02],[u(q1),y(q1)+.045,z+.02],[u(q0),y(q0)+.045,z+.02]);}
    if(fine)for(const s of [-1,1]){const u=x+s*(w/2-.10),v=x+s*(w/2-.46),d=z-.12;if(s<0)b.quad('red',[u,rail,d],[u+.20,rail,d],[v,hi,d],[u,hi,d]);else b.quad('red',[u-.20,rail,d],[u,rail,d],[u,hi,d],[v,hi,d]);}
    // Laid out as one, a tier would be longer than a corridor tile.
    if(i%3===2)b.done();
  }
  const l=-3.5*w-.09,r=-l;for(const [lo,hi] of [[4.6,7.4],[7.4,10.15]] as const){b.quad('dark',[l,lo,z-deep],[l,lo,z],[l,hi,z],[l,hi,z-deep]);b.quad('dark',[r,lo,z],[r,lo,z-deep],[r,hi,z-deep],[r,hi,z]);b.quad('dark',[r,lo,z-deep-.02],[l,lo,z-deep-.02],[l,hi,z-deep-.02],[r,hi,z-deep-.02]);
    b.quad('dark',[l,hi-.2,z+.06],[r,hi-.2,z+.06],[r,hi,z+.06],[l,hi,z+.06]);b.quad('dark',[l,lo,z-deep],[r,lo,z-deep],[r,lo,z],[l,lo,z]);}
  b.quad('dark',[l,10.15,z+.06],[r,10.15,z+.06],[r,10.15,z-deep-.02],[l,10.15,z-deep-.02]);
}
function* build(kit:Kit,p:Placed,skin:Skin){
  const b=bench(kit,p.centre.x,p.centre.z,p.turn),rows=depth(p),lift=planLift(p.plan),south=rows*2,{fine}=skin;
  // ---- floor: boards that go down and up again; the runner in the aisle is cloth and comes with the seats ----
  for(let j=0;j<rows;j++){
    const z0=-south+j*4,z1=z0+4,h0=lift(0,z0+.001)??0,h1=lift(0,z1-.001)??0;
    for(let i=0;i<5;i++){const x=-10+4*i;b.quad('planks',[x,h1,z1],[x+4,h1,z1],[x+4,h0,z0],[x,h0,z0]);}
    if(h0<0||h1<0)for(const x of [-10,10])b.quad('dark',...(x<0?[[x,h1,z1],[x,h0,z0],[x,0,z0],[x,0,z1]]:[[x,h0,z0],[x,h1,z1],[x,0,z1],[x,0,z0]]) as [P3,P3,P3,P3]);
  }
  // ---- footlights: shells of tin along the edge of the stage. They shine at the visitor, not at the seats ----
  for(let i=0;i<10;i++){
    const x=(i-4.5)*1.72+(i<5?-.25:.25),z=south-.42,y=lift(0,z)??0,r=.17;
    const rim=(k:number,h:number):P3=>{const a=Math.PI*k/(fine?4:2);return [x+Math.cos(a)*r,y+h,z-Math.sin(a)*r*.9];};
    for(let k=0;k<(fine?4:2);k++){b.quad('steel',rim(k,0),rim(k+1,0),rim(k+1,.24),rim(k,.24));b.quad('gold',rim(k+1,0),rim(k,0),rim(k,.24),rim(k+1,.24));}
    b.quad('light',[x-.07,y+.03,z-.05],[x+.07,y+.03,z-.05],[x+.05,y+.17,z-.06],[x-.05,y+.17,z-.06]);
  }
  // Their light is counted from a little above and before the shells, where the first row would catch it.
  for(const s of [-1,1])b.fixture(s*4.1,1.05,south-1.1,'#ffbe78',5);
  loges(b,-south,fine);b.done();yield;
  const all=seatsOf(p),[c]=all.filter(ELEVEN),f=inSeat(c);
  // The one number that can still be read.
  b.quad('gold',f(-.085,.74,-.008),f(.085,.74,-.008),f(.085,.86,-.036),f(-.085,.86,-.036));
  for(const [x0,x1,h0,h1] of [[-.062,-.012,.795,.807],[-.042,-.031,.765,.84],[.012,.062,.795,.807]] as const)b.quad('black',f(x0,h0,-.013),f(x1,h0,-.013),f(x1,h1,-.022),f(x0,h1,-.022));
  for(let i=0;i<all.length;i++){seat(b,all[i],fine);if(i%20===19){b.done();yield;}}
}
/** All upholstery, once for every hour. Backs and corners are shared; only which way a cushion lies differs, and that is a
 * matter of the index: every cushion is there folded and let down. */
export function cushions(p:{plan:Plan},fine:boolean):THREE.BufferGeometry[]{
  const at:number[]=[],normal:number[]=[],uv:number[]=[],hours:number[][]=[[],[],[],[]],w=WIDE/2-.045;
  const face=(q:readonly [P3,P3,P3,P3],when:(hour:number)=>boolean)=>{
    const o=at.length/3,u=[0,1,2].map(i=>q[1][i]-q[0][i]),v=[0,1,2].map(i=>q[3][i]-q[0][i]),k=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],m=Math.hypot(...k);
    for(const e of q){at.push(...e);normal.push(k[0]/m,k[1]/m,k[2]/m);}uv.push(0,0,1,0,1,1,0,1);hours.forEach((index,h)=>{if(when(h))index.push(o,o+1,o+2,o,o+2,o+3);});};
  const rows=depth(p),lift=planLift(p.plan),always=()=>true;
  for(let z=-rows*2;z<rows*2;z+=4){const h0=(lift(0,z+.001)??0)+.012,h1=(lift(0,z+3.999)??0)+.012;face([[-.82,h1,z+4],[.82,h1,z+4],[.82,h0,z],[-.82,h0,z]],always);}
  for(const s of seatsOf(p)){
    const f=inSeat(s),line=crown(w),foot=HINGE-.04,m=.70;
    if(fine)for(let k=0;k<3;k++){const [x0,h0,d0]=line[k],[x1,h1,d1]=line[k+1];face([f(x0,foot,.02+d0),f(x1,foot,.02+d1),f(x1,m,-.015+d1),f(x0,m,-.015+d0)],always);face([f(x0,m,-.015+d0),f(x1,m,-.015+d1),f(x1,h1,-.09+d1*.4),f(x0,h0,-.09+d0*.4)],always);}
    else face([f(-w,.4,.02),f(w,.4,.02),f(w,.93,-.09),f(-w,.93,-.09)],always);
    for(const down of [true,false]){
      const when=(h:number)=>sat(s,h)===down;if(![0,1,2,3].some(when))continue;
      const a=down?-.07:1.36,c=Math.cos(a),n=Math.sin(a),l=.41,t=.085,g=(x:number,d:number,h:number):P3=>f(x,HINGE+d*n+h*c,.035+d*c-h*n);
      // Rounded front edge at High; three faces are all a phone can tell apart.
      face([g(-w,l-.05,0),g(w,l-.05,0),g(w,0,0),g(-w,0,0)],when);face([g(-w,0,-t),g(w,0,-t),g(w,l-.03,-t),g(-w,l-.03,-t)],when);
      if(fine){face([g(-w,l,-.04),g(w,l,-.04),g(w,l-.05,0),g(-w,l-.05,0)],when);face([g(-w,l-.03,-t),g(w,l-.03,-t),g(w,l,-.04),g(-w,l,-.04)],when);face([g(w,l-.02,-t),g(w,0,-t),g(w,0,0),g(w,l-.02,-.02)],when);face([g(-w,0,-t),g(-w,l-.02,-t),g(-w,l-.02,-.02),g(-w,0,0)],when);}
      else face([g(-w,l-.03,-t),g(w,l-.03,-t),g(w,l-.05,0),g(-w,l-.05,0)],when);
    }
  }
  const shared={position:new THREE.Float32BufferAttribute(at,3),normal:new THREE.Float32BufferAttribute(normal,3),uv:new THREE.Float32BufferAttribute(uv,2)};
  return hours.map(index=>{const g=new THREE.BufferGeometry();for(const [name,a] of Object.entries(shared))g.setAttribute(name,a);g.setIndex(index);g.computeBoundingSphere();return g;});
}
/** Folding seats cannot lie in the static batch and would eat the movers' whole ration; with the cloth of the backs they are
 * one draw of their own, and between two bells nothing about them is touched. */
function* folding({scene,placed,fine,finish}:CourtSite):Generator<void,CourtView>{
  const hours=cushions(placed,fine);yield;
  const cloth=new THREE.MeshStandardMaterial({name:'court-cushions',color:'#651420',roughness:.88});finish?.(cloth);
  const mesh=new THREE.Mesh(hours[0],cloth);mesh.name='court-cushions';mesh.receiveShadow=true;mesh.position.set(placed.centre.x,0,placed.centre.z);mesh.updateMatrixWorld(true);mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false;scene.add(mesh);let rehearsing=false;
  return {hidden:[],
    update({sees}){let seen=rehearsing;for(let i=0;!seen&&i<placed.cells.length;i++)seen=sees(placed.cells[i].x*4,placed.cells[i].z*4,0);mesh.visible=seen;if(seen)mesh.geometry=hours[courtHour(placed)];},
    rehearse(draw){const was=mesh.visible;rehearsing=mesh.visible=true;try{draw();}finally{rehearsing=false;mesh.visible=was;}},
    dispose(){mesh.removeFromParent();for(const g of hours)g.dispose();cloth.dispose();}};
}
const seats:Court={
  name:'空の客席',plan:hall(4),plans:[hall(5),hall(4)],top:10.2,tris:{high:8000,phone:4000,crown:700},
  mark:['............','.##########.','#..........#','............','..########..','.#........#.','............','...######...','..#......#..','............','.....##.....','............'],
  build,rule:bellRule,view:folding,
};
export default seats;
