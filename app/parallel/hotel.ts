import * as THREE from 'three';
import type {Dress} from './dress.ts';
import {chance,faultOf,numberOf} from './bays.ts';
import {figures,type Face} from './face.ts';
import {flushDoor} from './office.ts';

/** ホテル: oak to the hip, cloth above it, a brass line round everything, and a light of its own for every door behind
 * which nobody has ever slept. */
const HIP=.98,FRIEZE=2.92,BRASS='hotelBrass' as const,OAK='hotelOak' as const;
const above=(f:Face)=>{f.box(0,FRIEZE+.05,.05,4,.10,.05,OAK,f.IN|8);f.box(0,3.17,.12,4,.10,.12,OAK,f.IN|8);f.strip(0,3.115,.122,4,.016,BRASS);};
/** Oak and cloth between two points of the wall. */
function cloth(f:Face,from=-1.86,to=1.86){
  const w=to-from,t=(from+to)/2,b=Math.min(f.deep,.06);if(w<.2)return;
  f.strip(t,(.14+HIP)/2,-b+.004,w,HIP-.14,OAK);f.strip(t,(HIP+FRIEZE)/2,-b+.004,w,FRIEZE-HIP,'parallelVelvet');
  const n=Math.max(1,Math.round(w/.93)),step=w/n;
  for(let i=0;i<n;i++){const at=from+(i+.5)*step;f.box(at,.555,-b+.03,step-.16,.60,.026,OAK,f.IN|f.SIDES|4|8);if(!f.fine)continue;for(const s of [-1,1])f.strip(at,1.95+s*.78,-b+.010,step-.18,.018,BRASS);for(const s of [-1,1])f.strip(at+s*(step/2-.09),1.95,-b+.010,.018,1.56,BRASS);}
  f.box(t,HIP,-b+.055,w,.06,.055,OAK,f.IN|4|8);f.strip(t,HIP+.045,-b+.058,w,.018,BRASS);
}
const room=(f:Face)=>{f.wall(OAK,{w:3.72,y0:.14,y1:FRIEZE,d:.06,back:'parallelVelvet',reveal:OAK});f.stops(OAK,.16,.014);above(f);};
/** The lamp beside a door: a paper cylinder between two brass caps. */
function candle(f:Face,t:number,y:number,r:number){const n=f.fine?10:6;f.put(new THREE.CylinderGeometry(.055,.07,.24,n,1,true),t,y,r,'light');for(const s of [-1,1])f.box(t,y+s*.13,r+.075,.15,.02,.15,BRASS,f.IN|f.SIDES|(s>0?4:8));f.box(t,y-.13,r+.02,.03,.03,.3,BRASS,f.SIDES|4);}
function plate(f:Face,t:number,y:number,r:number){f.strip(t,y,r,.26,.12,BRASS);figures(f,t,y,r+.004,.075,String(numberOf(f.seed,f.c.x,f.c.z)),'black');}
function quiet(f:Face){
  room(f);if(f.bay.quiet===0){cloth(f);return;}
  const t=f.bay.chance<.5?-.55:.55,b=Math.min(f.deep,.06);cloth(f,-1.86,t-.56);cloth(f,t+.56,1.86);
  f.strip(t,2.58,-b+.004,1.12,.66,'parallelVelvet');flushDoor(f,t,-b,OAK,2.14,.94);if(f.fine)for(const [y,h] of [[.55,.7],[1.45,.86]] as const)for(const s of [-1,1])f.box(t+s*.21,y+.03,-b+.05,.32,h,.014,OAK,f.IN|f.SIDES|4|8);plate(f,t,1.98,-b+.056);
}
/** The door stands back in its own little porch between two candles. Someone has put out a tray. */
function porch(f:Face){
  f.wall('parallelVelvet',{w:1.5,y0:0,y1:2.5,d:.40,back:OAK,reveal:OAK});above(f);f.stops(OAK,.16,.014);const d=Math.min(f.deep,.4);
  for(const s of [-1,1]){f.strip(s*1.37,.52,.004,1.24,.92,OAK);f.box(s*1.37,HIP,.03,1.24,.05,.03,OAK,f.IN|4|8);f.strip(s*.79,1.27,.02,.08,2.54,BRASS);}f.strip(0,2.54,.02,1.66,.08,BRASS);
  flushDoor(f,0,-d,OAK,2.16,.98);plate(f,0,1.72,-d+.042);f.box(0,.006,-.02,1.2,.012,.34,'parallelCarpet',4|f.IN);
  if(f.bay.chance<.5){f.box(.42,.05,-.05,.42,.02,.28,BRASS,4|f.IN);f.put(new THREE.CylinderGeometry(.09,.05,.07,f.fine?12:7),.36,.095,-.17,'hotelPorcelain');f.put(new THREE.CylinderGeometry(.10,.12,.10,f.fine?12:7),.54,.11,-.2,BRASS);}
  for(const s of [-1,1])candle(f,s*.62,1.86,-.10);f.glow(-.62,1.98,.24,'#e8c49c');
}
/** A mirror over a console. It has gone dim enough to show nothing that stands before it. */
function mirror(f:Face){
  f.wall('parallelVelvet',{w:2.2,y0:.14,y1:2.7,d:.36,back:OAK,reveal:OAK});above(f);f.stops(OAK,.16,.014);const d=Math.min(f.deep,.36);
  for(const s of [-1,1]){f.strip(s*1.55,.55,.004,.9,.82,OAK);f.box(s*1.55,HIP,.03,.9,.05,.03,OAK,f.IN|4|8);}
  f.strip(0,1.72,-d+.012,1.36,1.62,BRASS);f.strip(0,1.72,-d+.016,1.22,1.48,faultOf(f.seed)==='turned'?'planks':'hotelGlass');if(faultOf(f.seed)==='turned')for(const s of [-1,1])f.strip(s*.3,1.72,-d+.02,.07,1.48,OAK);
  f.solid(0,.80,-.02,1.9,.05,d-.04,'parallelTiles');f.box(0,.71,-.03,1.8,.12,.02,OAK,f.IN|8);for(const s of [-1,1])f.solid(s*.82,.40,-.06,.05,.76,.05,BRASS);
  const n=f.fine?14:8;f.put(new THREE.LatheGeometry([[.05,0],[.10,.10],[.07,.22],[.035,.32],[.05,.36]].map(([x,y])=>new THREE.Vector2(x,y)),n),.52,.825,-.18,'hotelPorcelain');
  f.put(new THREE.CylinderGeometry(.12,.17,.24,n,1,true),-.55,1.24,-.18,'light');f.put(new THREE.CylinderGeometry(.03,.05,.30,n),-.55,.97,-.18,BRASS);f.glow(-.5,1.42,.24,'#e8c49c');
}
/** Curtains that do not quite meet. What stands behind them is neither day nor a street lamp. */
function curtains(f:Face){
  f.wall('parallelVelvet',{w:2.7,y0:.14,y1:2.8,d:.46,back:'coolLight',reveal:OAK});above(f);f.stops(OAK,.16,.014);const d=Math.min(f.deep,.46),n=f.fine?8:5,gap=.13+f.bay.chance*.16,w=(1.35-gap)/n;
  for(const s of [-1,1])for(let i=0;i<n;i++)f.box(s*(gap+(i+.5)*w),1.46,-.10-(i%2)*.09,w,2.64,.10,'circusRed',f.IN|f.SIDES);
  f.strip(0,1.47,-d+.05,.05,2.66,'black');f.strip(0,1.75,-d+.05,.6,.05,'black');
  f.box(0,2.70,.02,2.76,.24,.14,OAK,f.IN|8);f.strip(0,2.60,.024,2.76,.02,BRASS);for(const s of [-1,1]){f.strip(s*1.68,.55,.004,.62,.82,OAK);f.solid(s*1.05,1.1,-.07,.34,.05,.05,BRASS);}
  f.glow(0,2.1,.30,'#c9d6d4');
}
/** The lift has been on its way for a long time. Light stands in the gap between its doors. */
function lift(f:Face){
  f.wall('parallelPaint',{w:1.7,y0:0,y1:2.36,d:.26,back:'light',reveal:BRASS});above(f);f.stops(OAK,.16,.014);const d=Math.min(f.deep,.26);
  for(const s of [-1,1]){f.box(s*.434,1.18,-d+.05,.836,2.36,.03,'civicEnamel',f.IN|(s>0?f.LEFT:f.RIGHT));f.strip(s*.434,1.18,-d+.056,.62,2.0,BRASS);f.strip(s*.434,1.18,-d+.059,.57,1.95,'civicEnamel');f.strip(s*1.42,.55,.004,1.12,.86,OAK);f.box(s*1.42,HIP,.03,1.12,.05,.03,OAK,f.IN|4|8);}
  for(const s of [-1,1])f.strip(s*.93,1.24,.03,.12,2.48,BRASS);f.strip(0,2.54,.03,1.98,.24,BRASS);f.strip(0,2.55,.034,.5,.17,'black');figures(f,0,2.55,.037,.11,faultOf(f.seed)==='number'?String(numberOf(f.seed,0,0)).slice(0,1):String(4+Math.floor(chance(f.seed,f.c.x,2)*5)),'light');
  f.strip(1.22,1.12,.03,.10,.20,BRASS);f.strip(1.22,1.12,.034,.04,.04,'light');f.glow(0,2.44,.34,'#e8c49c');
}
/** A place to wait: a buttoned bench in its own alcove, a reading lamp, and a picture. */
function settee(f:Face){
  f.wall('parallelVelvet',{w:2.7,y0:0,y1:2.6,d:.62,back:'parallelVelvet',reveal:OAK});above(f);f.stops(OAK,.16,.014);const d=Math.min(f.deep,.62),n=f.fine?6:3,w=2.5/n;
  f.solid(0,.20,-.05,2.56,.30,d-.08,OAK);f.solid(0,.40,-.03,2.52,.13,d-.06,'circusRed');for(let i=0;i<n;i++)f.solid(-1.25+(i+.5)*w,.80,-d+.13,w-.025,.62,.11,'circusRed');f.solid(0,1.14,-d+.15,2.6,.06,.15,OAK);
  const back=faultOf(f.seed)==='turned';f.solid(-.25,1.82,-d+.05,1.0,.72,.05,BRASS);f.strip(-.25,1.82,-d+.054,.88,.60,back?'planks':'hotelGlass');if(back){f.strip(-.25,1.82,-d+.058,.05,.60,OAK);f.strip(-.25,1.82,-d+.058,.88,.05,OAK);}
  f.put(new THREE.CylinderGeometry(.11,.17,.25,f.fine?14:8,1,true),1.02,1.62,-.28,'light');f.pipe(1.02,1.0,-.28,.014,1.1,false,BRASS);f.glow(1.0,1.80,.22,'#e8c49c');
}
/** On a climb, and where the wall is shared: the same cloth, and between two panels a lamp that lies flat. */
function sconce(f:Face){room(f);cloth(f);const b=Math.min(f.deep,.06);f.box(0,1.95,-b+.05,.22,.62,.05,BRASS,f.IN|f.SIDES|4|8);f.strip(0,1.95,-b+.054,.15,.54,'light');f.glow(0,2.02,.26,'#e8c49c');}
export const HOTEL:Dress={quiet,sconce,plain(f){room(f);cloth(f);},specials:[porch,mirror,curtains,lift,settee],color:'#e8c49c'};
