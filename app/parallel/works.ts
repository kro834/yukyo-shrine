import * as THREE from 'three';
import type {Dress} from './dress.ts';
import {chance,faultOf,numberOf} from './bays.ts';
import {figures,type Face} from './face.ts';

/* ---- 配管の臓腑 ---- */
/** Raw concrete with everything that keeps a house alive in one long chase: pipes run on behind the piers from bay to bay. */
const BULB='#e6bf84',PIPES=[[2.50,.075,'rust'],[2.31,.055,'steel'],[2.17,.035,'candyRed'],[.34,.09,'steel']] as const;
const chase=(f:Face)=>{f.wall('concreteWall',{w:3.56,y0:.12,y1:2.68,d:.20,back:'concrete',reveal:'concreteWall'});f.box(0,.12,.03,4,.24,.03,'concrete',f.IN|4);};
function runs(f:Face,from=-1.78,to=1.78){
  if(f.deep<.18){for(const [y,r,key] of PIPES)f.strip((from+to)/2,y,.03,to-from,r*1.6,key);return;}
  for(const [y,r,key] of PIPES)f.pipe((from+to)/2,y,-.11,r,to-from,true,key);
  for(const t of f.fine?[-1.2,0,1.2]:[0])if(t>from&&t<to){f.box(t,2.33,-.02,.05,.56,.02,'steel',f.IN|f.SIDES);f.box(t,.34,-.01,.05,.24,.03,'steel',f.IN|f.SIDES);}
}
/** A dial. All dials of the house show the same. */
function dial(f:Face,t:number,y:number,r:number,size:number){f.disc(t,y,r,size*1.16,'steel',f.fine?14:9);f.disc(t,y,r+.004,size,'parallelCeiling',f.fine?14:9);const a=2.2+chance(f.seed,5,5)*2;f.put(new THREE.PlaneGeometry(size*.10,size*.95).translate(0,size*.36,0).rotateZ(a),t,y,r+.008,'candyRed');}
function wheel(f:Face,t:number,y:number,r:number,size:number){f.ring(t,y,r,size,size*.13,'candyRed');for(const a of f.fine?[0,Math.PI/3,-Math.PI/3]:[0,Math.PI/2])f.put(new THREE.BoxGeometry(size*2,size*.14,.02).rotateZ(a),t,y,r,'candyRed');f.pipe(t,y,r-.09,size*.18,size*.5,false,'steel');}
function serviceQuiet(f:Face){
  chase(f);runs(f);
  if(f.bay.quiet===1&&f.deep>.18){
    const t=f.bay.chance<.5?-.7:.7;f.solid(t,1.22,-.03,.72,.94,.14,'civicEnamel');f.strip(t,1.22,-.026,.62,.84,'steel');f.strip(t+.22,1.22,-.02,.03,.14,'black');f.strip(t-.05,1.50,-.02,.26,.10,'candyYellow');f.pipe(t,1.93,-.10,.02,.5,false,'steel');
  }else for(const t of f.fine?[-1.3,-1.18]:[-1.24])f.pipe(t,1.28,-.12,.03,1.8,false,'steel');
}
/** Red wheels, one closed for every pipe, and dials over them that agree with each other. */
function valves(f:Face){
  f.wall('concreteWall',{w:2.9,y0:.12,y1:2.68,d:.46,back:'concrete',reveal:'concreteWall'});f.box(0,.12,.03,4,.24,.03,'concrete',f.IN|4);
  for(const [t,r,key] of [[-1.05,.11,'rust'],[-.35,.14,'steel'],[.35,.11,'rust'],[1.05,.14,'steel']] as const){f.pipe(t,1.40,-.29,r,2.56,false,key);for(const y of [.62,1.92])f.pipe(t,y,-.29,r*1.4,.07,false,'steel');}
  f.pipe(0,.98,-.32,.07,2.9,true,'steel');[[-1.05,1.22,.19],[-.35,1.05,.23],[.35,1.30,.19],[1.05,1.10,.23]].forEach(([t,y,s])=>{wheel(f,t,y,-.08,s);dial(f,t,1.76,-.10,.10);});
  f.solid(0,2.50,-.06,.5,.10,.10,'steel');f.strip(0,2.44,-.05,.42,.09,'light');f.glow(0,2.42,.34,BULB);
}
/** A cabinet whose door has been left open. Small lamps, all of them on, none of them red. */
function cabinet(f:Face){
  f.wall('concreteWall',{w:2.5,y0:.12,y1:2.44,d:.42,back:'civicEnamel',reveal:'steel'});f.box(0,.12,.03,4,.24,.03,'concrete',f.IN|4);const d=Math.min(f.deep,.42);
  f.solid(-.62,1.26,-.03,1.16,2.20,.03,'civicEnamel');f.strip(-.62,1.26,-.026,1.02,2.06,'steel');f.strip(-.16,1.3,-.02,.03,.18,'black');figures(f,-.62,2.0,-.02,.10,String(numberOf(f.seed,f.c.x,f.c.z)),'parallelCeiling');
  const n=f.fine?6:4;for(let j=0;j<n;j++){const y=2.12-j*1.7/n;f.solid(.62,y,-d+.08,1.08,.05,.06,'steel');for(let i=0;i<(f.fine?7:4);i++){const on=chance(f.seed,i+j*9,f.c.x)<.6;f.strip(.62+(i-(f.fine?3:1.5))*.145,y-.09,-d+.03,.07,.05,on?(i%3?'coolLight':'light'):'black');}}
  // The door stands open across the wall beside it, flat against the concrete.
  f.solid(1.62,1.26,.03,.66,2.2,.03,'steel');f.strip(1.62,1.26,.034,.56,2.06,'civicEnamel');f.box(0,2.52,.04,1.2,.10,.12,'steel',f.IN|8|f.SIDES);f.strip(0,2.47,.044,1.1,.05,'light');f.glow(0,2.46,.36,BULB);
}
/** A great fan before a lit shaft. It stands still, and one can hear nothing. */
function fan(f:Face){
  f.wall('concreteWall',{w:2.1,y0:.34,y1:2.44,d:.62,back:'light',reveal:'steel'});f.box(0,.12,.03,4,.24,.03,'concrete',f.IN|4);const d=Math.min(f.deep,.62),r=-d+.24,n=6;
  f.strip(0,1.39,-d+.03,2.1,2.1,'black');f.disc(0,1.39,-d+.04,.98,'light',f.fine?28:16);
  for(let i=0;i<n;i++)f.put(new THREE.CircleGeometry(.90,f.fine?5:3,-.36,.72).rotateY(.22).rotateZ(i/n*Math.PI*2),0,1.39,r,'black');f.disc(0,1.39,r+.03,.19,'steel');f.ring(0,1.39,r+.10,.97,.05,'steel');
  const bars=f.fine?9:5;for(let i=0;i<bars;i++)f.box(0,.44+(i+.5)*1.9/bars,-.04,2.1,.022,.02,'steel',f.IN);for(const t of [-.5,.5])f.box(t,1.39,-.03,.05,2.1,.03,'steel',f.IN|f.SIDES);
  for(const s of [-1,1])f.box(s*1.42,1.4,.03,.05,2.5,.03,'steel',f.IN|f.SIDES);f.glow(0,1.95,.34,BULB);
}
/** The boiler: a round door, a glass in it, and a fire that is only a colour. */
function boiler(f:Face){
  f.wall('concreteWall',{w:2.3,y0:0,y1:2.5,d:.70,back:'concrete',reveal:'concreteWall'});const n=f.fine?22:12;
  f.put(new THREE.CylinderGeometry(.92,.92,.42,n,1,true).rotateX(Math.PI/2),0,1.18,-.36,'rust');f.disc(0,1.18,-.15,.92,'steel',n);f.ring(0,1.18,-.14,.88,.05,'rust');f.ring(0,1.02,-.11,.36,.05,'steel');f.disc(0,1.02,-.12,.34,'black',n);f.disc(0,1.02,-.11,.24,'light',n);
  for(const v of [-.09,.09])f.strip(0,1.02+v,-.10,.5,.02,'black');for(const [t,y] of [[-.42,1.72],[.42,1.72]] as const)dial(f,t,y,-.12,.11);f.solid(.52,1.02,-.09,.22,.05,.04,'steel');
  for(const t of [-.55,0,.55])f.pipe(t,2.28,-.36,t?.07:.12,.62,false,t?'steel':'rust');f.box(0,.13,-.12,1.9,.26,.40,'concrete',f.IN|4);wheel(f,1.52-.55,.62,-.08,.12);f.glow(0,1.7,.34,'#f0b070');
}
export const SERVICE:Dress={quiet:serviceQuiet,plain(f){f.wall('concreteWall');f.box(0,.12,.03,4,.24,.03,'concrete',f.IN|4);},
  sconce(f){chase(f);runs(f);const b=f.deep>.18?.02:-.02;f.box(0,1.86,-b,.26,.34,.03,'steel',f.IN|f.SIDES|4|8);f.strip(0,1.86,-b+.004,.18,.26,'light');for(const v of [-.06,.06])f.strip(0,1.86+v,-b+.008,.24,.012,'black');f.glow(0,1.95,.28,BULB);},
  specials:[valves,cabinet,fan,boiler],color:BULB};

/* ---- 裏返った商店街 ---- */
/** Shutters under blank signs. All of them are down, though not all of them quite to the ground. */
const STREET='#c9d3cf',SIGN=3.02;
/** A box over the shops, where the name would be. */
function sign(f:Face,lit:boolean,t=0,w=3.5){f.solid(t,SIGN,.30,w,.42,.30,'steel');f.strip(t,SIGN,.304,w-.10,.32,lit?'coolLight':'parallelCeiling');}
const front=(f:Face,o:{w:number;y0:number;y1:number;d:number;back:Parameters<Face['box']>[6]|null;t?:number})=>{f.wall('parallelTiles',{...o,reveal:'steel'},true);f.stops('steel',.12,.012);};
/** The curtain of a shutter from its box down to `low`. */
function curtain(f:Face,t:number,w:number,low:number,high:number,r:number,key:'civicEnamel'|'parallelBlue'|'parallelCeiling'){
  f.box(t,(low+high)/2,r,w,high-low,.03,key,f.IN|8);const n=Math.max(1,Math.round((high-low)/(f.fine?.17:.34)));for(let i=1;i<n;i++)f.strip(t,low+i*(high-low)/n,r+.004,w,.022,'steel');f.box(t,low+.03,r+.02,w,.06,.05,'steel',f.IN|8);
}
const paint=(f:Face)=>(['civicEnamel','parallelBlue','parallelCeiling'] as const)[Math.floor(chance(f.seed,f.c.x>>1,f.c.z>>1)*3)];
function arcadeQuiet(f:Face){
  const q=f.bay.quiet;front(f,{w:3.3,y0:0,y1:2.56,d:.12,back:q?'black':'steel'});const r=-Math.min(f.deep,.12)+.05;curtain(f,0,3.28,.03+(q?f.bay.chance*.22:0),2.5,r,paint(f));
  if(q)f.strip(-.9,1.30,r+.01,.36,.50,'parallelCeiling');sign(f,false);
}
/** One shutter has stopped half way. There is light behind it and swept floor, and that is all. */
function ajar(f:Face){
  const low=.72+f.bay.chance*.5;front(f,{w:3.3,y0:0,y1:2.56,d:.88,back:'light'});const d=Math.min(f.deep,.88);curtain(f,0,3.28,low,2.5,-.06,paint(f));f.strip(0,.03,-d+.03,3.3,.06,'black');
  f.box(0,.005,-.03,3.28,.01,d-.04,'parallelTiles',4);for(const t of [-.9,.75])for(const s of [-1,1])f.box(t+s*.18,.36,-d+.22,.035,.72,.035,'black',f.IN|f.SIDES);sign(f,false);f.glow(0,.95,.18,'#f0cf9c',5);
}
/** The one machine that still sells: rows of cans in four colours, and every button lit. */
function vending(f:Face){
  const t=.72*(f.bay.chance<.5?-1:1);front(f,{t,w:1.5,y0:0,y1:2.2,d:.62,back:'black'});f.box(t,1.02,-.05,1.24,2.04,.5,'candyRed',f.IN|f.SIDES|4);f.strip(t,1.42,-.044,1.10,1.02,'coolLight');
  const turned=faultOf(f.seed)==='turned',keys=['candyRed','candyYellow','candyBlue','parallelGreen'] as const,n=f.fine?8:5;
  for(let row=0;row<3;row++){const y=1.70-row*.33;f.strip(t,y-.145,-.036,1.10,.045,'steel');for(let i=0;i<n;i++){const at=t+(i-(n-1)/2)*1.04/n;f.box(at,y,-.02,.52/n*1.15,.19,.02,turned?'civicEnamel':keys[Math.floor(chance(f.seed,row*3+(i>>1),4)*4)],f.IN);f.strip(at,y-.145,-.032,.05,.02,row===1&&i===2?'candyRed':'coolLight');}}
  f.strip(t,.38,-.044,.84,.24,'black');f.strip(t+.42,.76,-.044,.16,.14,'black');figures(f,t+.42,.77,-.04,.06,faultOf(f.seed)==='number'?String(numberOf(f.seed,0,0)):'120','coolLight');f.strip(t-.18,.76,-.044,.6,.12,'parallelCeiling');
  curtain(f,-t*1.52,1.3,.05,2.3,.03,paint(f));sign(f,false);f.glow(t,1.75,.32,'#dfe8e2');
}
/** A greengrocer's stand. The lamps over the crates burn low and warm, and the crates are empty. */
function stand(f:Face){
  front(f,{w:3.3,y0:0,y1:2.5,d:.80,back:'washiLit'});const d=Math.min(f.deep,.8);
  for(let row=0;row<3;row++){f.solid(0,.42+row*.30,-.08-row*.17,3.2,.05,.20,'hotelOak');for(let i=0;i<(f.fine?6:4);i++){const w=3.1/(f.fine?6:4);f.solid(-1.55+(i+.5)*w,.51+row*.30,-.10-row*.17,w-.08,.13,.15,i+row&1?'parallelGreen':'candyBlue');if(row<2)f.strip(-1.55+(i+.5)*w,.53+row*.30,-.096-row*.17,.13,.07,'parallelCeiling');}}
  f.box(0,.20,-.10,3.2,.40,.05,'hotelOak',f.IN);for(let i=0;i<(f.fine?3:2);i++){const t=f.fine?(i-1)*1.05:(i-.5)*1.5;f.pipe(t,2.33,-d/2,.008,.34,false,'black');f.put(new THREE.CylinderGeometry(.04,.13,.11,f.fine?12:7,1,true),t,2.13,-d/2,'steel');f.put(new THREE.SphereGeometry(.055,8,6),t,2.07,-d/2,'light');}
  const n=f.fine?9:5;for(let i=0;i<n;i++)f.put(new THREE.PlaneGeometry(3.5/n,.40).rotateX(-1.0).translate(0,0,.17),-1.75+(i+.5)*3.5/n,2.92,.0,i&1?'parallelCeiling':'circusRed');f.solid(0,SIGN+.18,.05,3.5,.24,.05,'steel');f.glow(0,2.2,.30,'#f0c88c');
}
/** A barber's: the pole beside the door has stopped, and the glass is papered over from the inside. */
function barber(f:Face){
  front(f,{w:2.9,y0:0,y1:2.36,d:.30,back:'washiLit'});const d=Math.min(f.deep,.3);
  for(const t of [-1.42,-.35,.72])f.box(t,1.18,-.03,.07,2.36,.06,'hotelOak',f.IN|f.SIDES);f.box(-.35,2.32,-.03,2.2,.08,.06,'hotelOak',f.IN|8);f.strip(1.10,1.18,-d+.03,.70,2.36,'hotelOak');f.box(-.9,.42,-.05,1.0,.84,.05,'hotelOak',f.IN|4);f.box(.19,.22,-.05,1.0,.44,.05,'hotelOak',f.IN|4);
  for(let i=0;i<(f.fine?4:2);i++)f.strip(-1.18+i*.62*(f.fine?1:2),1.35+(i&1)*.12,-d+.02,.58,.9,'parallelCeiling');f.solid(.62,1.12,-.02,.03,.34,.03,'hotelBrass');
  const n=f.fine?14:8,y0=1.05,rise=1.0;f.pipe(1.10,1.55,-.15,.115,rise,false,'coolLight');for(let i=0;i<(f.fine?6:4);i++){const g=new THREE.PlaneGeometry(.20,.075).rotateZ(.62);f.put(g,1.10,y0+(i+.5)*rise/(f.fine?6:4),-.028,i&1?'candyBlue':'candyRed');}
  for(const y of [y0-.03,y0+rise+.03])f.put(new THREE.CylinderGeometry(.13,.13,.07,n),1.10,y,-.15,'hotelBrass');sign(f,false);f.glow(1.1,1.9,.34,'#e4e2d4');
}
export const ARCADE:Dress={quiet:arcadeQuiet,plain(f){front(f,{w:3.3,y0:0,y1:2.56,d:.0,back:null});curtain(f,0,3.28,.03,2.5,.03,'civicEnamel');},
  sconce(f){front(f,{w:3.3,y0:0,y1:2.56,d:.12,back:'steel'});curtain(f,0,3.28,.03,2.5,-Math.min(f.deep,.12)+.05,paint(f));sign(f,true);f.glow(0,2.92,.48,STREET);},
  specials:[ajar,vending,stand,barber,arcadeSign],color:STREET};
/** A bay whose sign burns although it says nothing. */
function arcadeSign(f:Face){ARCADE.sconce(f);for(const s of [-1,1]){f.solid(s*1.2,SIGN-.36,.02,.5,.28,.03,'steel');f.strip(s*1.2,SIGN-.36,.024,.42,.20,s>0?'candyYellow':'parallelCeiling');}}
