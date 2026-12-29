import * as THREE from 'three';
import type {Dress} from './dress.ts';
import {chance,faultOf,numberOf} from './bays.ts';
import {figures,type Face} from './face.ts';
import {clock} from './office.ts';

/** 屋内プール and 地下駅 are both clad with small white tiles; what is let into them tells them apart. */
const WHITE='parallelTiles' as const,TEAL='#a9d8d0',PLATFORM='#c4d2d6';
/* ---- 屋内プール ---- */
const line=(f:Face,y=2.62,h=.06)=>f.strip(0,y,.004,4,h,'parallelBlue');
function poolQuiet(f:Face){
  if(f.bay.quiet===0){
    // A warm bench runs along the wall. It is always dry.
    f.wall(WHITE,{w:3.25,y0:.44,y1:2.36,d:.20,back:WHITE},true);if(f.deep>.1)f.box(0,.435,.02,3.25,.03,.22,'parallelBlue',f.IN|4|8);
  }else{
    f.wall(WHITE,undefined,true);f.strip(0,.41,.004,4,.70,'parallelBlue');
    // The depth, as it stands at the rim of a pool: the floor here lies under water that is not there.
    f.strip(.8,1.02,.004,.62,.30,'parallelCeiling');figures(f,.8,1.02,.008,.17,faultOf(f.seed)==='number'?'14':String(8+Math.floor(chance(f.seed,f.c.x,f.c.z)*28)).padStart(2,'0'),'black');
  }
  line(f);f.stops(WHITE,.12,.012);
}
/** A half round of light over an arched opening, in flat steps small enough to pass for a curve. */
function arch(f:Face,y:number,radius:number,r:number,key:'coolLight'|'parallelTiles'|'black'){f.put(new THREE.CircleGeometry(radius,f.fine?18:10,0,Math.PI),0,y,r,key);}
/** A fountain in an arched niche. The basin is lit from below, and the light stands still. */
function basin(f:Face){
  f.wall(WHITE,{w:1.5,y0:.30,y1:2.30,d:.44,back:WHITE},true);line(f);f.stops(WHITE,.12,.012);const d=Math.min(f.deep,.44),n=f.fine?20:10;
  f.put(new THREE.RingGeometry(.75,.86,n,1,0,Math.PI),0,2.30,.006,'parallelBlue');arch(f,2.30,.75,.004,'coolLight');for(const a of f.fine?[.25,.5,.75]:[.5])f.put(new THREE.PlaneGeometry(.03,.75).translate(0,.375,0).rotateZ((a-.5)*Math.PI),0,2.30,.007,'steel');
  f.solid(0,.62,-.02,1.46,.30,.10,'parallelCeiling');f.box(0,.70,-.06,1.44,.01,d-.08,'coolLight',4);f.strip(0,.38,-.03,1.2,.03,'coolLight');
  f.solid(0,1.22,-d+.05,.16,.22,.05,'steel');f.pipe(0,1.18,-d+.12,.022,.16,false,'steel');f.box(0,.94,-d+.13,.014,.42,.014,'coolLight',f.IN|f.SIDES);f.glow(0,2.42,.32,TEAL);
}
/** Three showers. One has been left running so finely that one only sees it. */
function showers(f:Face){
  f.wall(WHITE,{w:3.1,y0:.06,y1:2.42,d:.46,back:WHITE},true);line(f);f.stops(WHITE,.12,.012);const d=Math.min(f.deep,.46),runs=Math.floor(f.bay.chance*3);
  for(let i=0;i<3;i++){const t=-1.03+i*1.03;f.pipe(t,1.72,-d+.05,.016,1.1,false,'steel');f.box(t,2.24,-.10,.03,.03,d-.14,'steel',f.IN|f.SIDES|8);f.put(new THREE.CylinderGeometry(.03,.09,.06,f.fine?12:7),t,2.20,-.12,'steel');f.solid(t,1.15,-d+.09,.16,.05,.08,'steel');f.strip(t,.075,-.1,.18,.02,'steel');if(i===runs)f.box(t,1.12,-.10,.10,2.05,.004,'parallelWindow');}
  for(const s of [-1,1])f.box(s*.515,.84,-.02,.05,1.56,d-.03,'civicEnamel',f.IN|f.SIDES|4);
  f.strip(0,2.52,.012,3.1,.09,'coolLight');f.glow(.3,2.5,.36,TEAL);
}
/** Changing cabins with doors that end above the floor. Under one of them the light is on. */
function cabins(f:Face){
  f.wall(WHITE,{w:3.3,y0:0,y1:2.3,d:.62,back:'black',reveal:WHITE},true);line(f);f.stops(WHITE,.12,.012);const d=Math.min(f.deep,.62),lit=Math.floor(f.bay.chance*3);
  for(let i=0;i<3;i++){
    const t=-1.1+i*1.1;for(const s of i?[1]:[-1,1])f.box(t+s*.55,1.15,-.02,.07,2.3,d-.04,'civicEnamel',f.IN|f.SIDES);
    if(i===lit){f.strip(t,1.15,-d+.02,1.02,2.3,'coolLight');}
    f.box(t,1.14,-.06,1.0,1.72,.03,'parallelBlue',f.IN|4|8);f.strip(t+(faultOf(f.seed)==='hinge'?-.4:.4),1.12,-.055,.05,.14,'steel');f.strip(t,1.78,-.055,.22,.13,'parallelCeiling');figures(f,t,1.78,-.05,.08,String(faultOf(f.seed)==='number'?14:i+1+(f.c.x&7)),'black');
  }
  f.glow(-1.1+lit*1.1,2.45,.36,TEAL);
}
/** Glass bricks from hand to hand: behind them it is day in a bath that is shut. */
function bricks(f:Face){
  const nx=f.fine?11:6,ny=f.fine?5:3,w=2.75,h=1.25,y0=1.02;f.wall(WHITE,{w,y0,y1:y0+h,d:.10,back:'black',reveal:'parallelBlue'},true);line(f);f.stops(WHITE,.12,.012);
  const b=Math.min(f.deep,.1),dead=Math.floor(f.bay.chance*nx*ny);for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)f.strip(-w/2+(i+.5)*w/nx,y0+(j+.5)*h/ny,-b+.02,w/nx*.88,h/ny*.88,i+j*nx===dead?'parallelWindow':'coolLight');
  f.strip(0,.41,.004,4,.70,'parallelBlue');f.glow(0,2.36,.36,TEAL);
}
/** An opening low over the ground, and behind it the pool: a plane of light water that comes up to the sill, and a ladder. */
function pool(f:Face){
  f.wall(WHITE,{w:2.9,y0:.34,y1:2.0,d:.88,back:WHITE},true);line(f);f.stops(WHITE,.12,.012);const d=Math.min(f.deep,.88);
  f.box(0,.52,-.05,2.9,.01,d-.05,'coolLight',4);f.strip(0,.62,-d+.02,2.9,.20,'coolLight');for(let i=0;i<(f.fine?5:3);i++)f.box(-1.16+i*(f.fine?.58:1.16),.526,-.05,.05,.01,d-.05,'parallelBlue',4);
  f.strip(0,1.86,-d+.02,2.9,.16,'parallelBlue');f.strip(0,2.10,.012,2.9,.07,'coolLight');f.box(0,.36,.03,3.0,.05,.14,'parallelBlue',f.IN|4|8);
  for(const s of [-1,1]){f.pipe(.75+s*.2,.80,-.16,.02,.9,false,'steel');f.box(.75+s*.2,1.24,-.10,.035,.035,.28,'steel',f.IN|f.SIDES|4);}for(const y of [.62,.84])f.box(.75,y,-.15,.4,.03,.05,'steel',f.IN|4);
  f.glow(0,2.18,.36,TEAL);
}
/** Under a vault and on the wall of a neighbour: one round lamp behind wire, let into the tiles. */
function round(f:Face,color:string){f.disc(0,2.05,.006,.20,'steel');f.disc(0,2.05,.010,.165,'coolLight');for(const v of [-.055,.055]){f.strip(0,2.05+v,.014,.34,.012,'steel');f.strip(v,2.05,.017,.012,.34,'steel');}f.glow(0,2.08,.28,color);}
export const POOL:Dress={quiet:poolQuiet,sconce(f){f.wall(WHITE,undefined,true);f.strip(0,.41,.004,4,.70,'parallelBlue');line(f);f.stops(WHITE,.12,.012);round(f,TEAL);},plain(f){f.wall(WHITE,undefined,true);line(f);f.stops(WHITE,.12,.012);},specials:[basin,showers,cabins,bricks,pool],color:TEAL};

/* ---- 地下駅 ---- */
const STRIPE=2.18;
const platform=(f:Face)=>{f.strip(0,.10,.004,4,.20,'steel');f.strip(0,STRIPE,.004,4,.20,'candyYellow');f.strip(0,STRIPE+.16,.004,4,.05,'black');};
/** The name of the station, where it would stand. */
function name(f:Face,t:number){f.solid(t,1.62,.03,1.5,.46,.03,'steel');f.strip(t,1.66,.034,1.42,.34,'parallelCeiling');f.strip(t,1.45,.034,1.42,.05,'candyYellow');}
function stationQuiet(f:Face){
  if(f.bay.quiet===0){
    // Two frames for bills. The light in them is on, the bills have been taken out.
    f.wall(WHITE,undefined,true);for(const s of [-1,1]){f.solid(s*.95,1.24,.03,1.34,1.46,.03,'steel');f.strip(s*.95,1.24,.034,1.22,1.34,'parallelWindow');}
  }else{f.wall(WHITE,{w:3.3,y0:.42,y1:2.02,d:.12,back:WHITE},true);if(f.deep>.1)f.box(0,.415,.02,3.3,.03,.14,'steel',f.IN|4);name(f,0);}
  platform(f);f.stops(WHITE,.12,.012);
}
/** A bench let into the wall, and over it the one sign that still burns. It is empty. */
function waiting(f:Face){
  f.wall(WHITE,{w:3.2,y0:0,y1:2.02,d:.60,back:WHITE},true);platform(f);f.stops(WHITE,.12,.012);const d=Math.min(f.deep,.6),n=5,turned=faultOf(f.seed)==='turned';
  for(let i=0;i<n;i++){const t=-1.24+i*.62;f.solid(t,.43,-.06,.52,.05,.42,'candyBlue');if(turned)f.solid(t,.68,-.04,.52,.42,.04,'candyBlue');else f.solid(t,.70,-d+.10,.52,.46,.05,'candyBlue');}
  f.solid(0,.36,-.18,3.0,.06,.06,'steel');for(const t of [-1.2,0,1.2])f.solid(t,.17,-.2,.06,.34,.05,'steel');
  f.solid(0,2.42,.04,2.2,.30,.04,'steel');f.strip(0,2.42,.044,2.1,.22,'coolLight');f.glow(0,2.40,.36,PLATFORM);
}
/** The gate to the other platform is shut. Over there the light is still on. */
function grille(f:Face){
  f.wall(WHITE,{w:2.8,y0:0,y1:2.04,d:.88,back:'coolLight',reveal:WHITE},true);platform(f);f.stops(WHITE,.12,.012);const d=Math.min(f.deep,.88),n=f.fine?19:11;
  for(let i=0;i<n;i++)f.box(-1.4+(i+.5)*2.8/n,1.02,-.06,.026,2.0,.026,'steel',f.IN|f.SIDES);for(const y of [.08,1.02,1.94])f.box(0,y,-.05,2.8,.06,.05,'steel',f.IN|4|8);f.box(0,1.02,-.03,.12,.20,.05,'hotelBrass',f.IN|f.SIDES|4|8);
  // Steps beyond it lead up, and the light comes down over them.
  if(d>.5)for(let i=0;i<4;i++)f.box(0,.13+i*.26,-.34-i*.13,2.8,.26,.13,'concrete',f.IN|4);
  f.solid(0,2.42,.04,1.5,.30,.04,'steel');f.strip(0,2.42,.044,1.42,.22,'coolLight');f.glow(0,2.40,.36,PLATFORM);
}
/** Machines for tickets. All of them ask for the same amount. */
function tickets(f:Face){
  f.wall(WHITE,{w:3.1,y0:.0,y1:2.0,d:.30,back:'civicEnamel',reveal:'steel'},true);platform(f);f.stops(WHITE,.12,.012);
  for(let i=0;i<3;i++){const t=-1.03+i*1.03;f.solid(t,1.0,-.02,.94,1.94,.26,'civicEnamel');f.strip(t,1.36,-.014,.72,.46,'black');figures(f,t+.04,1.40,-.010,.15,faultOf(f.seed)==='number'?String(numberOf(f.seed,0,0)):'140','coolLight');f.strip(t-.18,.96,-.014,.36,.12,'coolLight');f.strip(t+.24,.96,-.014,.16,.03,'black');f.strip(t,.46,-.014,.56,.18,'black');f.strip(t,1.80,-.014,.94,.12,'candyBlue');}
  f.solid(0,2.42,.04,2.2,.30,.04,'steel');f.strip(0,2.42,.044,2.1,.22,'coolLight');f.glow(0,2.40,.36,PLATFORM);
}
/** Stairs that go up as far as the ceiling allows, and end at the tiles. */
function nowhere(f:Face){
  f.wall(WHITE,{w:2.1,y0:0,y1:2.04,d:.88,back:WHITE},true);platform(f);f.stops(WHITE,.12,.012);const n=5;
  for(let i=0;i<n;i++){f.box(0,.13+i*.26,-.05-i*.16,2.1,.26,.16,WHITE,f.IN|4);f.strip(0,.245+i*.26,-.046-i*.16,2.1,.03,'candyYellow');}
  for(const s of [-1,1])f.pipe(s*.94,1.15,-.12,.022,.9,false,'steel');f.solid(0,1.60,-.10,1.96,.045,.045,'steel');
  f.solid(-1.52,1.5,.03,.5,.7,.03,'steel');clock(f,-1.52,1.62,.036,.19);f.strip(0,1.98,-.5,2.0,.06,'coolLight');
  f.solid(0,2.42,.04,1.5,.30,.04,'steel');f.strip(0,2.42,.044,1.42,.22,'coolLight');f.glow(0,2.40,.36,PLATFORM);
}
export const STATION:Dress={quiet:stationQuiet,sconce(f){f.wall(WHITE,undefined,true);platform(f);f.stops(WHITE,.12,.012);round(f,PLATFORM);},plain(f){f.wall(WHITE,undefined,true);platform(f);f.stops(WHITE,.12,.012);},specials:[waiting,grille,tickets,nowhere],color:PLATFORM};
