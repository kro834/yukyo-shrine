import * as THREE from 'three';
import type {Room} from '../shrine-layout.ts';
import {buildHorrorArea} from '../horror-areas.ts';
import {overhead} from '../opera/overhead.ts';
import {buildHotelRoom,type HotelBed} from '../hotel-scenery.ts';
import {buildMountainRoom} from '../mountain-scenery.ts';
import {furnishRoom} from '../parallel/room.ts';
import {buildCircusRoom} from '../circus-rooms.ts';
import {propFootprint,type ScannedPlacement} from '../scanned-props.ts';
import {secondPiece} from './stores.ts';
import {furnish} from '../rooms/index.ts';
import {dressRoom} from '../room-dress/index.ts';
import type {MaterialKey} from '../world-materials.ts';
import type {Kit} from '../build-kit.ts';

/** Pieces that are drawn by their own meshes instead of the static batch. */
export type Furnishings={scanned:ScannedPlacement[];beds:HotelBed[]};

/** A lacquered gate with its rope and paper streamers. */
export function buildGate(kit:Kit,x:number,z:number,width:number,h:number){
  const {add,box,cylinder,block}=kit;
  for(const sign of [-1,1]){
    cylinder(x+sign*width/2,h/2,z,.22,h,'red',.26);cylinder(x+sign*width/2,.17,z,.29,.34,'black');
    cylinder(x+sign*width/2,h-.45,z,.245,.1,'gold');block(x+sign*width/2,z,.6,.6);
  }
  box(x,h,z,width+1.4,.28,.45,'red');box(x,h+.18,z,width+1.6,.12,.56,'black');box(x,h-.65,z,width+.6,.17,.28,'red');
  const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(x-width/2,h-.45,z+.17),new THREE.Vector3(x,h-1,z+.17),new THREE.Vector3(x+width/2,h-.45,z+.17)]);
  add(new THREE.TubeGeometry(curve,24,.055,6,false),'rope');
  for(const offset of [-.7,0,.7]){
    const g=new THREE.BoxGeometry(.16,.25,.015);g.rotateZ(.35);g.translate(x+offset,h-1.13,z+.17);add(g,'paper');
    const g2=new THREE.BoxGeometry(.16,.22,.015);g2.rotateZ(-.35);g2.translate(x+offset+.025,h-1.31,z+.17);add(g2,'paper');
  }
}

export function buildAltar(kit:Kit,x:number,z:number,scale=1){
  const {add,box,cylinder,block,lantern}=kit;
  box(x,.2,z,4*scale,.4,1.8,'black');box(x,.7,z,3.3*scale,1,1.2,'red');box(x,1.28,z,4*scale,.14,1.5,'gold');
  box(x,1.42,z,3.9*scale,.1,1.45,'black');block(x,z,4*scale,1.8);
  const disk=new THREE.CylinderGeometry(.75*scale,.75*scale,.09,48);disk.rotateX(Math.PI/2);disk.translate(x,2.65,z-.15);add(disk,'gold');
  const ring=new THREE.TorusGeometry(.82*scale,.055,8,48);ring.translate(x,2.65,z-.1);add(ring,'gold');
  for(const side of [-1,1]){cylinder(x+side*1.3*scale,1.8,z,.07,.65,'gold');cylinder(x+side*1.3*scale,2.16,z,.06,.12,'light');lantern(x+side*3*scale,2.5,z,true);cylinder(x+side*3*scale,1,z,.09,2,'dark');}
}

/** Furniture of one room, kept off the circulation axis through its doors. */
export function buildRoom(kit:Kit,room:Room,altarRoom:boolean,out:Furnishings){
  buildPieces(kit,room,altarRoom,out);
  // Plain rooms of the concert hall end in several places; all of them get their trade afterwards.
  if(kit.gothic&&!room.themeId&&!altarRoom)dressRoom(kit,room);
}
function buildPieces(kit:Kit,room:Room,altarRoom:boolean,out:Furnishings){
  const {hotel,mountain,parallel,circus,gothic,obstacles,add,box,cylinder,jar,block,fixture,circusFixture,lantern}=kit;
  const {scanned:scannedPlacements,beds:hotelBedSites}=out;
  if(hotel){buildHotelRoom(room,add,(x,y,z,color)=>fixture(x,y,z,color,0,0,6.5),block,hotelBedSites,altarRoom,kit);return;}
  if(parallel){furnishRoom(kit,room,altarRoom);if(!altarRoom)dressRoom(kit,room);return;}
  if(mountain){buildMountainRoom(kit,room,altarRoom);if(!altarRoom)dressRoom(kit,room);return;}
  if(circus){buildCircusRoom(room,add,block,circusFixture,altarRoom);if(!altarRoom)dressRoom(kit,room);return;}
  // Shrine, outer land, abyss and the broken stage tell a sentence in every room; from here on the concert hall furnishes its own.
  if(furnish(kit,room,altarRoom))return;
  if(room.themeId){kit.roomProps=room.themeId.startsWith('orchestra-');buildHorrorArea(room,{box,cylinder,fixture,block,jar,second:(x,z,w,d,h)=>{const number=Number(room.id.slice(-2)),piece=secondPiece(number);piece?.(kit,{x,z,w,d,h,seed:kit.seed^number*7919});return !!piece;}},altarRoom);kit.roomProps=false;if(gothic&&!altarRoom){overhead(kit,room);dressRoom(kit,room);}return;}
  if(altarRoom)return;
  const cx=(room.x1+room.x2)*2,cz=(room.z1+room.z2)*2;
  lantern(cx,room.h-.7,cz,room.h>=3.7);box(cx,room.h-.2,cz,.03,.8,.03,'dark');
  if(gothic)overhead(kit,room);
  if(room.id.startsWith('expansion-')){
    const number=Number(room.id.slice(-2)),theme=(number-1)%9;
    const accents:MaterialKey[]=['steel','gold','red','stone','wood','water','paper','dark','gold'];
    const m=accents[theme];
    box(cx,.012,cz,(room.x2-room.x1+1)*4-1,.024,(room.z2-room.z1+1)*4-1,theme===4?'tatami':theme===3?'stone':'planks');
    for(const side of [-1,1]){
      const x=cx+side*3,z=cz+side*3;
      if([1,4,6,8].includes(theme)){
        const kind=theme===4?'stool':theme===6?'vase':'chair',y=kind==='vase'?.82:.024;
        const placement:ScannedPlacement={kind,x,y,z,yaw:side<0?Math.PI/4:-Math.PI*3/4},foot=propFootprint(placement);
        const stand=side>0?secondPiece(number):null,size={x,z,w:foot.maxX-foot.minX,d:foot.maxZ-foot.minZ,h:foot.maxY!,seed:kit.seed^number*7919};
        if(kind==='vase')block(x,z,.46,.46,.82);
        obstacles.push(foot);
        if(kind==='vase'){if(stand)stand(kit,{...size,w:.46,d:.46});else{box(x,.42,z,.46,.8,.46,'wood');scannedPlacements.push(placement);}}
        else if(stand)stand(kit,size);
        else scannedPlacements.push(placement);
        continue;
      }
      const maxY=theme===2?room.h:theme===0?3:theme===5?.8:2.3,stand=side>0&&theme!==2?secondPiece(number):null;
      block(x,z,1.9,1.7,maxY);
      if(stand){stand(kit,{x,z,w:1.9,d:1.7,h:maxY-(theme===0?.6:0),seed:kit.seed^number*7919});continue;}
      if(theme===0){box(x,1.55,z,1.7,2.8,.12,'steel');box(x,3,z,1.9,.13,.22,'gold');}
      else if(theme===2){cylinder(x,room.h/2,z,.28,room.h,'red');}
      else if(theme===5){box(x,.35,z,2,.7,1.5,'stone');box(x,.72,z,1.8,.03,1.3,'water');}
      else if(theme===7){for(const sx of [-.8,.8])for(const sz of [-.45,.45])box(x+sx,1.02,z+sz,.07,2.04,.07,'dark');for(const y of [.5,1.2,1.9]){box(x,y,z,1.7,.1,1,'wood');for(let j=0;j<6;j++)box(x-.65+j*.24,y+.18,z,.15,.28,.65,'paper');}}
      else {cylinder(x,.7,z,.55,1.4,m,.7);cylinder(x,1.5,z,.7,.18,'gold');}
    }
    return;
  }
  if(room.style==='tatami'){
    for(let x=room.x1*4-1;x<=room.x2*4+1;x+=2)for(let z=room.z1*4;z<=room.z2*4;z+=4){box(x,.025,z,1.96,.05,3.96,'tatami');box(x-.96,.055,z,.035,.01,3.95,'dark');}
    const offset=Math.min(5,(room.z2-room.z1+1)*2-3),cushion=Math.min(7,(room.z2-room.z1+1)*2-1.5);
    for(const dz of [-offset,offset]){box(cx,.37,cz+dz,3.2,.13,1.8,'black');block(cx,cz+dz,3.2,1.8,.45);for(const sx of [-1.3,1.3])for(const sz of [-.6,.6])box(cx+sx,.17,cz+dz+sz,.09,.34,.09,'dark');}
    for(const dz of [-cushion,cushion])for(const dx of [-2,0,2])box(cx+dx,.1,cz+dz,.9,.15,.85,'red');
  }else if(room.style==='store'){
    for(const dz of [-6,6]){
      for(const dx of [-6,-2,2,6]){box(cx+dx,1.35,cz+dz,.14,2.7,.14,'dark');}
      for(const y of [.3,1.25,2.2]){box(cx,y,cz+dz,12,.1,1.2,'wood');for(const dx of [-5,-3,-1,1,3,5])cylinder(cx+dx,y+.3,cz+dz,.21,.48,'stone',.28);}
      block(cx,cz+dz,12,1.3);
    }
  }else if(room.style==='ritual'){
    buildAltar(kit,cx,cz-6,1.05);buildGate(kit,cx,cz-3,5.4,room.h-.3);
    for(const dx of [-6,6]){lantern(cx+dx,2.3,cz+5,true);cylinder(cx+dx,.9,cz+5,.18,1.8,'stone');block(cx+dx,cz+5,.5,.5);}
  }else{
    for(const dz of [-5,5]){box(cx,.3,cz+dz,5,.6,2.5,'stone');box(cx,.62,cz+dz,4.6,.05,2.1,'black');block(cx,cz+dz,5,2.5);}
    for(const dx of [-6,6])for(const dz of [-6,6]){lantern(cx+dx,2.1,cz+dz,true);cylinder(cx+dx,.7,cz+dz,.18,1.4,'stone');}
  }
}
