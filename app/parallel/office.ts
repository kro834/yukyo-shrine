import * as THREE from 'three';
import type {Dress} from './dress.ts';
import {faultOf,minuteOf,numberOf} from './bays.ts';
import {figures,type Face} from './face.ts';

/** 事務棟: demountable partitions with dark joints, a frosted transom over them that somebody forgot to switch off, and a
 * window here and there behind which it is always the same pale afternoon. */
const HEAD=2.62;
/** Partition panels between two posts; `left` and `right` say where they stop for something else. */
function panels(f:Face,left=-1.82,right=1.82){
  const b=Math.min(f.deep,.07),w=right-left,t=(left+right)/2;
  f.strip(t,1.18,-b+.004,w,2.12,'parallelPaint');for(const s of f.fine?[-1,1]:[0])if(w>3)f.strip(t+s*(f.fine?.61:0),1.18,-b+.007,.022,2.12,'black');
  f.strip(t,2.42,-b+.004,w,.30,'parallelWindow');for(const s of f.fine?[-1.22,-.61,0,.61,1.22]:[-.9,0,.9])if(Math.abs(s)<w/2)f.strip(t+s,2.42,-b+.008,.03,.30,'steel');
  f.box(t,2.255,-b+.03,w,.035,.03,'steel',f.IN|8);f.box(t,.90,-b+.035,w,.07,.035,'hotelOak',f.IN|4|8);
}
const partition=(f:Face)=>{f.wall('parallelCeiling',{w:3.64,y0:.11,y1:HEAD,d:.07,back:'parallelPaint',reveal:'steel'});f.strip(0,.055,.004,4,.11,'steel');f.stops('steel',.10,.012);};
/** A flush door like all the others. In one kind of house its handle sits on the side of its hinges. */
export function flushDoor(f:Face,t:number,r:number,leaf:'civicEnamel'|'hotelOak'|'parallelBlue',high=2.06,wide=.88){
  const lame=faultOf(f.seed)==='hinge'?-1:1,metal=leaf==='hotelOak'?'hotelBrass':'steel';
  f.solid(t,high/2+.03,r+.03,wide+.14,high+.06,.03,metal==='steel'?'steel':'hotelOak');f.box(t,high/2,r+.034,wide,high,.004,leaf);
  f.solid(t+lame*(wide/2-.09),1.02,r+.036+.05,.13,.022,.022,metal);f.box(t+lame*(wide/2-.09),1.02,r+.04,.045,.17,.005,metal);
  for(const y of [.25,high-.25])f.box(t-wide/2-.012,y,r+.045,.024,.11,.012,metal,f.IN|f.SIDES);
}
function quiet(f:Face){
  partition(f);const b=Math.min(f.deep,.07);
  if(f.bay.quiet===0||f.bay.chance<.2){panels(f);return;}
  const s=f.bay.chance<.6?-1:1,t=s*.72;panels(f,s>0?-1.82:t+.52,s>0?t-.52:1.82);
  f.strip(t+s*.81,1.36,-b+.004,.58,2.44,'parallelPaint');f.strip(t,2.37,-b+.004,1.04,.42,'parallelPaint');flushDoor(f,t,-b,'civicEnamel');
  f.strip(t,1.62,-b+.04,.30,.12,'black');figures(f,t,1.62,-b+.044,.07,String(numberOf(f.seed,f.c.x,f.c.z)),'parallelCeiling');
}
/** A window, lit from behind through closed blinds; one slat has come off its cord. */
function blinds(f:Face){
  f.wall('parallelPaint',{w:2.6,y0:.92,y1:2.38,d:.26,back:'coolLight',reveal:'parallelCeiling'});f.strip(0,.055,.004,4,.11,'steel');f.stops('steel',.10,.012);
  const d=Math.min(f.deep,.26),n=f.fine?15:9,step=1.42/n,loose=2+Math.floor(f.bay.chance*(n-5));
  for(let i=0;i<n;i++)if(i!==loose)f.strip(0,.95+(i+.5)*step,-d+.09,2.56,step*.80,'parallelCeiling');
  if(d>.1){for(const t of [-.65,.65])f.strip(t,1.65,-d+.094,.016,1.46,'steel');for(const t of [-1.29,0,1.29])f.box(t,1.65,-d+.05,.05,1.46,.05,'steel',f.IN|f.SIDES);}
  f.solid(0,.90,.03,2.76,.04,.12,'parallelCeiling');f.solid(0,2.41,.02,2.72,.06,.05,'steel');f.glow(0,2.05,.34,'#d3dcc0');
}
/** Lockers under a lit cornice. One of them has no door, and in it hangs what one hangs a coat on. */
function lockers(f:Face){
  f.wall('parallelPaint',{w:2.94,y0:.10,y1:2.02,d:.40,back:'black',reveal:'steel'});f.strip(0,.05,.004,4,.10,'steel');f.stops('steel',.10,.012);
  const open=Math.floor(f.bay.chance*7),turned=faultOf(f.seed)==='turned';
  for(let i=0;i<7;i++){
    const t=-1.26+i*.42;f.box(t+.21,1.06,-.03,.02,1.92,.3,'steel',f.IN|f.SIDES);if(i===open){f.box(t,1.70,-.18,.40,.03,.03,'steel',f.IN|8);f.pipe(t,1.55,-.2,.008,.26,false,'steel');continue;}
    f.box(t,1.06,-.04,.385,1.88,.02,'civicEnamel',f.IN|f.SIDES);if(f.fine&&!turned)for(const y of [1.68,1.73,1.78])f.strip(t,y,-.036,.20,.014,'black');
    f.strip(t+.13,1.10,-.034,.03,.10,'steel');if(!turned)f.strip(t,1.55,-.034,.11,.05,'parallelCeiling');
  }
  f.solid(0,2.16,.04,3.1,.05,.12,'steel');f.strip(0,2.235,-.0,2.9,.07,'coolLight');f.glow(-.4,2.30,.42,'#c3d0b1');
}
/** The corner everybody goes to for a minute: water that has gone still, a clock, and a board with nothing left to say. */
function pause(f:Face){
  const t=-.95;f.wall('parallelPaint',{t,w:1.15,y0:0,y1:2.2,d:.44,back:'civicEnamel',reveal:'parallelCeiling'});f.strip(.75,.05,.004,2.5,.10,'steel');f.stops('steel',.10,.012);
  f.solid(t-.1,.52,-.07,.36,1.04,.30,'parallelCeiling');f.pipe(t-.1,1.25,-.22,.135,.36,false,'candyBlue');f.box(t-.1,1.44,-.09,.27,.012,.27,'candyBlue',4);f.strip(t-.1,.86,-.066,.22,.16,'black');f.strip(t-.17,.90,-.062,.03,.03,'coolLight');
  f.pipe(t+.28,1.0,-.2,.04,.5,false,'parallelCeiling');f.strip(t,2.15,-.12,1.1,.05,'coolLight');
  f.solid(.75,1.52,.03,1.7,1.02,.03,'hotelOak');f.strip(.75,1.52,.034,1.62,.94,'parallelCarpet');
  const n=f.fine?6:4;for(let i=0;i<n;i++){const q=(f.bay.chance*13+i*.618)%1;f.strip(.1+(i%3)*.62+q*.10,1.74-Math.floor(i/3)*.44+q*.08,.038,.21+q*.06,.30,'parallelCeiling');}
  clock(f,.75,2.42,.034,.19);f.glow(-.7,2.28,.40,'#cfdcc8');
}
/** All clocks of a house stand at the same minute. */
export function clock(f:Face,t:number,y:number,r:number,radius:number){
  const m=minuteOf(f.seed);f.disc(t,y,Math.min(r,f.proud),radius,'steel');f.disc(t,y,Math.min(r,f.proud)+.003,radius*.90,'parallelCeiling');
  for(const [turn,long,wide] of [[m/720,.50,.09],[m%60/60,.78,.06]]){const a=turn*Math.PI*2,g=new THREE.PlaneGeometry(radius*wide,radius*long).translate(0,radius*long*.4,0).rotateZ(-a);f.put(g,t,y,Math.min(r,f.proud)+.006,'black');}
}
/** A counter behind a hatch. The light is on in there, the bell stands ready, the chair looks the other way. */
function hatch(f:Face){
  f.wall('parallelPaint',{w:2.0,y0:1.0,y1:2.2,d:.88,back:'washiLit',reveal:'parallelCeiling'});f.strip(0,.05,.004,4,.10,'steel');f.stops('steel',.10,.012);
  const d=Math.min(f.deep,.88);f.solid(0,.98,.04,2.16,.05,Math.min(d,.5),'hotelOak');for(const s of [-1,1])f.box(s*1.03,1.6,.02,.07,1.26,.05,'steel',f.IN|f.SIDES);f.solid(0,2.24,.02,2.13,.08,.05,'steel');
  const n=f.fine?5:3;for(let i=0;i<n;i++)f.box(0,2.18-i*.055,-.03,1.98,.045,.01,'civicEnamel',f.IN|8);
  f.put(new THREE.SphereGeometry(.055,f.fine?10:6,4,0,Math.PI*2,0,Math.PI/2),.55,1.005,-.12,'hotelBrass');
  if(d>.5){f.solid(-.35,1.36,-.52,.46,.50,.05,'black');f.solid(-.35,1.03,-.42,.05,.2,.05,'steel');f.solid(.42,1.33,-.70,.50,.62,.10,'civicEnamel');f.pipe(.85,1.25,-.6,.02,.5,false,'steel');}
  else f.strip(-.35,1.3,-d+.02,.46,.5,'black');
  f.solid(0,2.46,.03,1.1,.22,.03,'steel');f.strip(0,2.46,.034,1.02,.16,'coolLight');f.glow(0,2.40,.36,'#dcd6b4');
}
/** Where nothing may stand out and nothing can be dug in: a lit tube in a tray over the panels. */
function sconce(f:Face){partition(f);panels(f);const b=Math.min(f.deep,.07);f.box(0,1.98,-b+.05,1.3,.10,.05,'steel',f.IN|4|8);f.strip(0,1.98,-b+.054,1.22,.055,'coolLight');f.glow(0,2.02,.26,'#c3d0b1');}
export const OFFICE:Dress={quiet,sconce,plain(f){partition(f);panels(f);},specials:[blinds,lockers,pause,hatch,sconce],color:'#c3d0b1'};
