import * as THREE from 'three';
import {DIR,type Dir,type Garden} from '../corridor-plans.ts';
import {leafCard} from '../garden-materials.ts';
import {ALL,NY,PY} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import {boulder,limb,set} from './court-shapes.ts';
import {edgeFrame} from './frame.ts';
import {Sheet,dealt,joined,squaresOf,survey,type Plot} from './ground-plan.ts';
/** The courts of the houses that have a roof over everything: the light wells of the opera and those of the hotel. */
const WELLS=0x5e08b7;
/** Who gets the chairs and who the pipes is settled once for the whole house. */
export type Cast={chairs:Garden|null;seats:readonly Seat[];pipes:{garden:Garden;row:readonly Plot[];dir:Dir}|null};
type Seat={x:number;z:number;yaw:number};
const CHAIRS=24,ROWS=[7,8,9] as const;
const plotsOf=(kit:Kit,g:Garden)=>(survey(kit.layout).of.get(g.id)??[]).filter(p=>!p.bridge);
export function castWells(kit:Kit):Cast{
  if(!kit.gothic)return {chairs:null,seats:[],pipes:null};
  const wells=kit.layout.plan.gardens.filter(g=>g.motif==='light').map(garden=>({garden,plots:plotsOf(kit,garden)})).sort((a,b)=>b.plots.length-a.plots.length||a.garden.id-b.garden.id);
  let chairs:Garden|null=null,seats:readonly Seat[]=[];for(const w of wells){if(w.plots.length<9)break;const s=arcs(kit,w.garden,w.plots);if(s.length>seats.length){seats=s;chairs=w.garden;}if(s.length===CHAIRS)break;}
  let pipes:Cast['pipes']=null;const map=survey(kit.layout);
  for(const w of wells){
    if(w.garden===chairs)continue;
    for(const p of w.plots)for(const dir of [0,1,2,3] as const){
      const [dx,dz]=DIR[dir],blind=(q:Plot|undefined)=>!!q&&q.garden===w.garden&&!q.bridge&&!q.deck&&map.side(q,dir)==='mass',row:Plot[]=[];if(!blind(p)||blind(map.at(p.x+dz,p.z+dx)))continue;
      for(let q:Plot|undefined=p;blind(q);q=map.at(q!.x-dz,q!.z-dx))row.push(q!);
      if(row.length>(pipes?.row.length??1))pipes={garden:w.garden,row:row.slice(0,3),dir};
    }
  }
  return {chairs,seats,pipes};
}
/** 24 empty chairs in three arcs. They look at the rail from which most eyes would look at them. */
function arcs(kit:Kit,garden:Garden,plots:readonly Plot[]):Seat[]{
  const own=new Set(plots.map(p=>p.x+','+p.z)),free=(x:number,z:number)=>[-.42,.42].every(a=>[-.42,.42].every(b=>own.has(Math.round((x+a)/4)+','+Math.round((z+b)/4)))),rails=[0,0,0,0];
  for(const e of kit.layout.plan.edges)if(e.garden===garden.id&&e.bay==='rail')rails[e.dir^1]++;
  const mx=plots.reduce((n,p)=>n+p.x*4,0)/plots.length,mz=plots.reduce((n,p)=>n+p.z*4,0)/plots.length,ways=([2,3,0,1] as const).slice().sort((a,b)=>rails[b]-rails[a]);let best:Seat[]=[];
  for(const d of ways)for(const ahead of [6.2,5,7.4]){
    const [dx,dz]=DIR[d],fx=mx+dx*ahead,fz=mz+dz*ahead,seats:Seat[]=[];
    ROWS.forEach((n,r)=>{const radius=4.6+r*1.45,step=.98/radius;for(let i=0;i<n;i++){const a=(i-(n-1)/2)*step,c=Math.cos(a),s=Math.sin(a),ox=-dx*c+dz*s,oz=-dz*c-dx*s,x=fx+ox*radius,z=fz+oz*radius;if(free(x,z))seats.push({x,z,yaw:Math.atan2(-ox,-oz)});}});
    if(seats.length>best.length)best=seats;if(best.length===CHAIRS)return best;
  }
  return best;
}
/** One chair with a narrow back, .94 m high. It looks towards +z before it is turned. */
function chair(kit:Kit,{x,z,yaw}:Seat,askew:number){
  const y=yaw+askew,put=(w:number,h:number,d:number,dx:number,dy:number,dz:number,key:'wood'|'parallelVelvet')=>{const g=new THREE.BoxGeometry(w,h,d);if(key==='parallelVelvet'){const uv=g.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.7,uv.getY(i)*.7);g.userData.surfaceUV='authored';}kit.add(set(g.translate(dx,dy,dz),x,0,z,y),key);};
  put(.42,.07,.4,0,.45,0,'parallelVelvet');
  if(kit.mobile){put(.4,.5,.04,0,.69,-.19,'wood');put(.36,.42,.32,0,.21,0,'wood');return;}
  put(.34,.26,.035,0,.74,-.185,'parallelVelvet');for(const s of [-1,1]){put(.04,.94,.04,s*.19,.47,-.19,'wood');put(.036,.42,.036,s*.18,.21,.17,'wood');}put(.38,.05,.04,0,.905,-.19,'wood');
}
/** A stand with one open sheet on it, lower than a hand on the rail: whoever was to play from it is not here. */
function musicStand(kit:Kit,x:number,z:number,yaw:number){
  const fine=!kit.mobile;kit.add(set(limb([[0,.1,0],[0,.9,0]],()=>.014,fine?6:4,{coat:'metre'}),x,0,z,yaw),'steel');
  for(const k of [0,1,2]){const a=k*Math.PI*2/3+.5;kit.add(set(limb([[0,.24,0],[Math.cos(a)*.27,.01,Math.sin(a)*.27]],()=>.011,fine?4:3,{coat:'metre'}),x,0,z,yaw),'steel');}
  const lean=-.42;kit.add(set(new THREE.BoxGeometry(.5,.32,.012).rotateX(lean).translate(0,.95,0),x,0,z,yaw),'steel');kit.add(set(new THREE.BoxGeometry(.4,.27,.004).rotateX(lean).translate(0,.956,.012),x,0,z,yaw),'paper');kit.add(set(new THREE.BoxGeometry(.5,.025,.05).translate(0,.8,.085),x,0,z,yaw),'steel');
}
/** Forty pipes in five towers on a chest: the shortest is taller than any head. */
function organ(kit:Kit,{row,dir}:NonNullable<Cast['pipes']>){
  const f=edgeFrame(kit,(row[0].x+row[row.length-1].x)/2,(row[0].z+row[row.length-1].z)/2,dir),width=row.length*4-.5,step=width/40,u=1.42;
  const pieces=Math.ceil(width/4);for(let i=0;i<pieces;i++){const w=width/pieces,t=-width/2+(i+.5)*w;f.box(t,.44,u,w,.88,.62,'wood',f.IN|(i===0?f.LEFT:0)|(i===pieces-1?f.RIGHT:0));f.box(t,.92,u-.02,w,.08,.72,'dark',f.IN|PY|NY|(i===0?f.LEFT:0)|(i===pieces-1?f.RIGHT:0));}
  for(let i=0;i<40;i++){
    // Towers of eight: the tallest pipe stands in the middle of each, the tallest tower in the middle of all.
    const tower=Math.floor(i/8),k=i%8,mid=1-Math.abs(k-3.5)/3.5,r=step*(.32+.13*mid),top=2.75+.55*(2-Math.abs(tower-2))+1.9*mid*(tower%2?.62:1),t=-width/2+(i+.5)*step,[x,z]=f.point(t,u-.04*mid);
    kit.add(limb([[x,.96,z],[x,1.22,z],[x,top,z]],j=>j?r:r*.35,kit.mobile?5:8,{coat:'metre'},true),i%8===3||i%8===4?'gold':'steel');
    if(!kit.mobile)f.box(t,1.33,u-.04*mid-r*.94,r*1.1,.1,.02,'black',f.IN);
  }
}
/** The floor of a well and what somebody left standing on it. */
export function* raiseLight(kit:Kit,garden:Garden,cast:Cast):Generator<void>{
  const plots=plotsOf(kit,garden);if(!plots.length)return;const random=dealt(kit,WELLS,garden.id),level=kit.layout.relief.gardens[garden.id].ground,s=new Sheet();kit.level(level);
  let n=0;for(const r of joined(plots.flatMap(p=>[...squaresOf(p,2)]),2)){s.level(r,0);s.into(kit,kit.hotel?'parallelTiles':'stone',kit.hotel?1/1.9:.3);if(++n%8===0)yield;}yield;
  const mx=plots.reduce((v,p)=>v+p.x*4,0)/plots.length,mz=plots.reduce((v,p)=>v+p.z*4,0)/plots.length,heart=plots.reduce((a,b)=>Math.hypot(b.x*4-mx,b.z*4-mz)<Math.hypot(a.x*4-mx,a.z*4-mz)-.01?b:a),x=heart.x*4,z=heart.z*4;kit.air='garden';
  if(kit.hotel){
    // The lamp court of a hotel: a pot with a fern that nobody waters, and the drain beside it.
    kit.add(set(new THREE.CylinderGeometry(.24,.17,.4,kit.mobile?8:14,1,true),x,.2,z),'parallelPaint');kit.add(set(new THREE.CircleGeometry(.225,kit.mobile?8:14).rotateX(-Math.PI/2),x,.36,z),'earth');
    for(let i=0;i<(kit.mobile?2:4);i++)kit.add(set(leafCard('fern',.8,.6),x,.34,z,i*Math.PI/(kit.mobile?2:4)+random()),'foliage');
    kit.box(x+.9,.008,z+.6,.3,.016,.3,'steel',PY);kit.add(set(boulder(.3,.07,.26,random,6,2),x+.36,-.01,z+.2,random()*6),'earth');
  }else if(garden===cast.chairs){let k=0;for(const seat of cast.seats){chair(kit,seat,random()<.12?(random()-.5)*.7:(random()-.5)*.06);if(++k%4===0){yield;kit.air='garden';}}}
  else if(garden===cast.pipes?.garden){organ(kit,cast.pipes);yield;kit.air='garden';if(plots.length>4)musicStand(kit,x,z,random()*6);}
  else musicStand(kit,x,z,random()*6);
  kit.air=null;yield;
}
