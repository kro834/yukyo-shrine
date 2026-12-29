import * as THREE from 'three';
import type {Dress} from './dress.ts';
import {faultOf,numberOf} from './bays.ts';
import {figures,type Face} from './face.ts';
import {clock} from './office.ts';

/** 誰かの帰宅を待つ家: the inside of a small flat from forty years ago, as long as a street. Timber, plaster, a rail at the
 * height of a lintel; and everywhere somebody has just now left a light on. */
const LINTEL=2.06,OAK='hotelOak' as const,WARM='#f0c896';
const timber=(f:Face)=>{f.box(0,LINTEL,.03,4,.09,.05,OAK,f.IN|4|8);f.box(0,.06,.02,4,.12,.02,OAK,f.IN|4);f.box(0,2.82,.02,4,.07,.02,OAK,f.IN|8);for(const t of [-1.93,1.93])f.box(t,1.62,.026,.12,3.25,.03,OAK,f.IN|f.SIDES);};
const plaster=(f:Face,o?:Parameters<Face['wall']>[1])=>{f.wall('parallelCeiling',o);timber(f);f.stops(OAK,.13,.03);};
/** Upright boards to the hip. */
function wainscot(f:Face,from:number,to:number){const w=to-from;if(w<.1)return;f.strip((from+to)/2,.46,.004,w,.68,OAK);const n=Math.round(w/(f.fine?.22:.5));for(let i=1;i<n;i++)f.strip(from+i*w/n,.46,.007,.012,.68,'black');f.box((from+to)/2,.82,.025,w,.05,.025,OAK,f.IN|4|8);}
/** A sliding door of paper and laths, shut. */
function paper(f:Face,t:number,w:number,r:number){f.strip(t,1.06,r,w,1.90,'washiLit');const n=f.fine?4:2;for(let i=0;i<=n;i++)f.strip(t-w/2+i*w/n,1.06,r+.012,i%n?.014:.05,1.90,OAK);for(const y of f.fine?[.13,.5,.88,1.26,1.64,1.98]:[.13,.7,1.4,1.98])f.strip(t,y,r+.014,w,y===.13||y===1.98?.06:.014,OAK);}
function quiet(f:Face){
  if(f.bay.quiet===0){plaster(f);wainscot(f,-1.86,1.86);if(f.bay.chance<.55){const back=faultOf(f.seed)==='turned';for(let i=0;i<3;i++){const t=-.62+i*.62,y=1.52+(i===1?.10:0);f.solid(t,y,.03,.40,.52,.03,OAK);f.strip(t,y,.034,.32,.44,back?'planks':'parallelWindow');}}return;}
  plaster(f,{w:2.0,y0:.10,y1:2.01,d:.08,back:'parallelPaint',reveal:OAK});const b=Math.min(f.deep,.08),lit=f.bay.chance<.4;
  if(lit)for(const s of [-1,1])paper(f,s*.5,1.0,-b+(s>0?.03:.012));else for(const s of [-1,1]){f.strip(s*.5,1.06,-b+(s>0?.03:.012),1.0,1.9,'parallelCeiling');for(const y of [.14,1.97])f.strip(s*.5,y,-b+.04,1.0,.05,'black');for(const v of [-.475,.475])f.strip(s*.5+v,1.06,-b+.04,.05,1.9,'black');f.disc(s*.5+s*(faultOf(f.seed)==='hinge'?-.36:.36),1.0,-b+.044,.04,'black');}
  wainscot(f,-1.86,-1.06);wainscot(f,1.06,1.86);
}
/** The front door of a flat, inside the house: steel, a milk box beside it, a meter over it, a lit pane. */
function door(f:Face){
  plaster(f,{w:1.5,y0:0,y1:2.01,d:.42,back:'civicEnamel',reveal:'parallelPaint'});const d=Math.min(f.deep,.42),hand=faultOf(f.seed)==='hinge'?-1:1;
  for(const s of [-1,1])f.box(s*.55,1.0,-d+.05,.10,2.0,.05,'steel',f.IN|f.SIDES);f.strip(0,1.98,-d+.052,1.2,.08,'steel');f.strip(0,1.02,-d+.02,.98,1.9,'parallelBlue');f.strip(hand*-.18,1.50,-d+.03,.24,.62,'light');f.strip(hand*-.18,1.50,-d+.036,.03,.62,'steel');
  f.solid(hand*.36,.98,-d+.09,.05,.16,.06,'steel');f.strip(0,.76,-d+.03,.30,.06,'steel');f.solid(-1.12,.40,.04,.30,.34,.05,'candyYellow');f.solid(1.12,1.52,.04,.34,.20,.04,OAK);f.strip(1.12,1.52,.044,.28,.14,'parallelCeiling');figures(f,1.12,1.52,.047,.08,String(numberOf(f.seed,f.c.x,f.c.z)),'black');
  f.box(0,.05,-.02,1.46,.10,d-.03,'concrete',f.IN|4);for(const s of [-.1,.02])f.box(s+.3,.115,-.14,.09,.03,.25,'black',f.IN|f.SIDES|4);wainscot(f,-1.86,-.8);wainscot(f,.8,1.86);
  f.put(new THREE.SphereGeometry(.10,f.fine?14:8,f.fine?8:5,0,Math.PI*2,0,Math.PI/2).rotateX(Math.PI),0,2.0,-.18,'light');f.glow(0,2.0,.26,WARM);
}
/** The hatch to a kitchen. The lamp over the sink is on, the cups hang in a row, the tap has just been closed. */
function kitchen(f:Face){
  plaster(f,{w:2.5,y0:.90,y1:2.01,d:.66,back:'parallelTiles',reveal:OAK});const d=Math.min(f.deep,.66),n=f.fine?6:4;f.tiles(-1.25,1.25,.90,2.01,-d+.012);
  f.solid(0,.88,.04,2.62,.05,.30,OAK);f.box(0,1.86,-.10,2.5,.05,.22,OAK,f.IN|8);f.strip(0,1.80,-.13,1.2,.07,'light');for(let i=0;i<n;i++)f.put(new THREE.CylinderGeometry(.045,.035,.09,f.fine?10:6),-1.0+i*.24,1.95,-.2,i===2?'candyBlue':'parallelCeiling');
  f.solid(.72,1.02,-d+.30,.30,.22,.24,'candyYellow');f.strip(.72,1.20,-d+.30,.10,.09,'black');f.pipe(-.35,1.25,-d+.10,.014,.44,false,'steel');f.box(-.35,1.46,-d+.24,.025,.025,.16,'steel',f.IN|f.SIDES|8);f.solid(-.8,1.0,-d+.24,.42,.16,.18,'parallelCeiling');
  if(f.fine)for(let i=0;i<4;i++)f.pipe(.15+i*.10,1.60,-d+.05,.008,.34-i*.04,false,'steel');wainscot(f,-1.86,1.86);f.glow(.2,1.9,.26,WARM);
}
/** A window with its curtains drawn, and between them the light of a street that is not there. A clock ticks to nobody. */
function window(f:Face){
  plaster(f,{w:2.1,y0:.92,y1:2.01,d:.34,back:'coolLight',reveal:OAK});const d=Math.min(f.deep,.34),n=f.fine?6:4,gap=.14+f.bay.chance*.12,w=(1.05-gap)/n;
  f.strip(0,1.46,-d+.03,.045,1.10,OAK);f.strip(0,1.62,-d+.03,.7,.035,OAK);for(const s of [-1,1])for(let i=0;i<n;i++)f.box(s*(gap+(i+.5)*w),1.44,-.06-(i%2)*.05,w,1.04,.05,'parallelCeiling',f.IN|f.SIDES);
  f.box(0,1.98,-.02,2.16,.03,.03,'hotelBrass',f.IN|8);f.solid(0,.90,.04,2.24,.04,.14,OAK);f.put(new THREE.CylinderGeometry(.09,.065,.13,f.fine?12:7),.62,.985,-.03-.07,'rust');for(const a of f.fine?[-.5,-.15,.2,.55]:[-.3,.3])f.put(new THREE.PlaneGeometry(.05,.26).translate(0,.13,0).rotateZ(a),.62,1.04,-.09,'parallelGreen');
  wainscot(f,-1.86,1.86);clock(f,-1.42,1.66,.034,.15);f.glow(0,1.92,.28,'#c9d6d4');
}
/** The cupboard for shoes, with a telephone on it. The shoes stand in pairs, and in one kind of house toes to the wall. */
function shoes(f:Face){
  plaster(f,{w:2.3,y0:.12,y1:2.01,d:.46,back:'parallelPaint',reveal:OAK});const d=Math.min(f.deep,.46),n=f.fine?5:3,toes=faultOf(f.seed)==='turned'?-1:1;
  for(const y of [.14,.44,.74])f.box(0,y,-.03,2.26,.03,d-.05,OAK,f.IN|4);for(const s of [-1,0,1])f.box(s*1.12,.45,-.03,.03,.66,d-.05,OAK,f.IN|f.SIDES);
  for(let row=0;row<2;row++)for(let i=0;i<n;i++){const t=-.98+(i+.5)*1.96/n+(i>=n/2?.03:-.03),key=(['black','rust','civicEnamel'] as const)[(i*2+row)%3];for(const s of [-.05,.05]){f.box(t+s,.19+row*.30,-.08,.075,.05,.24,key,f.IN|f.SIDES|4);if(toes<0)f.box(t+s,.235+row*.30,-.08,.075,.06,.09,key,f.IN|f.SIDES|4);}}
  f.solid(-.45,.81,-.12,.26,.09,.20,'black');f.solid(-.45,.88,-.14,.34,.05,.07,'black');f.disc(-.45,.81,-.116,.05,'parallelCeiling');
  f.put(new THREE.CylinderGeometry(.09,.15,.18,f.fine?14:8,1,true),.62,1.18,-.22,'light');f.pipe(.62,.92,-.22,.016,.34,false,'hotelBrass');f.strip(0,1.52,-d+.012,.62,.72,'black');for(const s of [-1,1])f.strip(s*.33,1.52,-d+.018,.04,.80,OAK);
  wainscot(f,-1.86,-1.2);wainscot(f,1.2,1.86);f.glow(.62,1.36,.24,WARM);
}
/** A washing machine in its niche, with the drum full and the door shut, and a towel that has been hung up to dry. */
function laundry(f:Face){
  plaster(f,{w:1.9,y0:0,y1:2.01,d:.66,back:'parallelTiles',reveal:'parallelPaint'});const d=Math.min(f.deep,.66),t=-.42;f.tiles(-.95,.95,0,2.01,-d+.012);
  f.solid(t,.46,-.06,.74,.90,d-.12,'parallelCeiling');f.ring(t,.44,-.045,.23,.03,'steel');f.disc(t,.44,-.05,.22,'black');f.disc(t,.40,-.046,.15,'parallelCeiling',f.fine?10:6);f.strip(t,.82,-.054,.62,.09,'civicEnamel');f.strip(t+.2,.82,-.05,.12,.05,'coolLight');figures(f,t+.2,.82,-.047,.035,faultOf(f.seed)==='number'?String(numberOf(f.seed,0,0)):'000','black');
  f.box(0,1.46,-.14,1.88,.03,d-.18,OAK,f.IN|8|4);f.solid(-.55,1.56,-.22,.22,.17,.16,'candyBlue');f.solid(-.22,1.58,-.22,.18,.21,.16,'candyRed');f.pipe(.5,1.32,-.12,.012,.78,true,'steel');f.box(.5,1.02,-.10,.46,.62,.02,'parallelCeiling',f.IN);f.pipe(t,1.15,-d+.06,.018,.5,false,'steel');
  f.strip(0,1.94,-.12,.9,.07,'coolLight');wainscot(f,-1.86,-1.0);wainscot(f,1.0,1.86);f.glow(0,2.0,.28,'#dce0cc');
}
export const HOME:Dress={quiet,plain(f){plaster(f);wainscot(f,-1.86,1.86);},
  sconce(f){plaster(f);wainscot(f,-1.86,1.86);f.solid(0,1.68,.036,.24,.40,.05,OAK);f.strip(0,1.68,.04,.18,.34,'washiLit');f.glow(0,1.86,.26,WARM);},
  specials:[door,kitchen,window,shoes,laundry],color:WARM};
