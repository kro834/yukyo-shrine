import * as THREE from 'three';
import type {Cell} from '../shrine-layout.ts';
import {UPPER_HEIGHT,STAIRS,upperPartitions,upperBarriers} from '../annex.ts';
import {SECOND_DECK,THIRD_DECK,HIGH_STAIRS,highCaps,deckTheme} from '../vertical-layout.ts';
import {buildHotelCell,buildHotelWall,hotelLamp,hotelSofa} from '../hotel-scenery.ts';
import type {MaterialKey} from '../world-materials.ts';
import type {Kit} from '../build-kit.ts';

export const DECKS=[[SECOND_DECK,4.8,1],[THIRD_DECK,9.6,2]] as const;
export type Deck=(typeof DECKS)[number];

/** The floor of the annex, one storey above the ground. */
export function buildAnnexFloor(kit:Kit){
  const {hotel,add,box,fixture,lantern}=kit;
  kit.ground=false;kit.floor=4.8;
  for(let x=12;x<=23;x++)for(let z=0;z<=8;z++){
    if(hotel){buildHotelCell({x,z,kind:'passage',h:3.1},SECOND_DECK.grid,add,(px,py,pz,color)=>fixture(px,py,pz,color,4.8,.08,4),4.8,(x===13||x===22)&&z>=2&&z<=6);continue;}
    if((x===13||x===22)&&z>=2&&z<=6)continue;
    box(x*4,UPPER_HEIGHT-.12,z*4,4,.24,4,'planks');
    if((x+z)%4===0){if(hotel){box(x*4,7.8,z*4,.18,.06,.18,'light');fixture(x*4,7.6,z*4,'#c9b696',4.8,0,3.6);}else lantern(x*4,7.8,z*4);}
  }
}

export function buildAnnexStair(kit:Kit,s:(typeof STAIRS)[number]){
  const {add,box}=kit;
  for(let i=0;i<24;i++){
    const depth=(s.maxZ-s.minZ)/24,height=(i+1)*UPPER_HEIGHT/24,z=s.minZ+(i+.5)*depth;
    box((s.minX+s.maxX)/2,height/2,z,s.maxX-s.minX,height,depth,'wood');
    box((s.minX+s.maxX)/2,height+.007,z-depth/2+.025,s.maxX-s.minX,.025,.05,'gold');
  }
  for(const x of [s.minX,s.maxX]){
    for(let i=0;i<=10;i++){const z=s.minZ+i*2,y=i*UPPER_HEIGHT/10;box(x,y+.55,z,.1,1.1,.1,'red');}
    const curve=new THREE.LineCurve3(new THREE.Vector3(x,1.1,s.minZ),new THREE.Vector3(x,UPPER_HEIGHT+1.1,s.maxZ));
    add(new THREE.TubeGeometry(curve,1,.065,6,false),'gold');
  }
  box((s.minX+s.maxX)/2,UPPER_HEIGHT+.55,s.minZ,s.maxX-s.minX,1.1,.14,'dark');
}

export function buildAnnexWalls(kit:Kit){
  const {hotel,add,box,fixture,lantern}=kit;
  for(const wall of upperPartitions){
    const x=(wall.minX+wall.maxX)/2,z=(wall.minZ+wall.maxZ)/2,w=wall.maxX-wall.minX,d=wall.maxZ-wall.minZ;
    box(x,UPPER_HEIGHT+1.8,z,w,3.6,d,'paper');box(x,UPPER_HEIGHT+.4,z,w+.03,.8,d+.03,'dark');
    box(x,UPPER_HEIGHT+3.45,z,w+.04,.18,d+.04,'red');
  }
  for(const barrier of upperBarriers){const x=(barrier.minX+barrier.maxX)/2,z=(barrier.minZ+barrier.maxZ)/2;box(x,UPPER_HEIGHT+(hotel?1.55:.55),z,barrier.maxX-barrier.minX,hotel?3.1:1.1,barrier.maxZ-barrier.minZ,'dark');}
  for(const x of [64,76]){for(let dx=-4;dx<=4;dx+=2)for(const z of [4,8,12])box(x+dx,UPPER_HEIGHT+.018,z,1.95,.036,3.95,'tatami');if(hotel){hotelSofa(add,x,4.8,10,2.5);hotelLamp(add,x+2,5.6,11,(px,py,pz,color)=>fixture(px,py,pz,color,4.8,0,3.6));}else lantern(x,7.5,8,true);}
}

/** Floor, ceiling and lamp of one deck cell. */
export function buildDeckCell(kit:Kit,[deck,y,level]:Deck,c:Cell){
  const {hotel,mountain,parallel,add,box,fixture,lantern}=kit;
  const x=c.x*4,z=c.z*4,hole=level===2&&HIGH_STAIRS.some(s=>x>=s.minX&&x<=s.maxX&&z>=s.minZ&&z<=s.maxZ);
  const theme=deckTheme({x,z},level),floor:MaterialKey=theme==='濡れ縁'?'stone':theme==='石蔵'?'concrete':'planks';
  if(hotel){const stairOpen=HIGH_STAIRS.some(s=>x>=s.minX&&x<=s.maxX&&z>=s.minZ&&z<=s.maxZ);buildHotelCell({...c,kind:level===2?'yokocho':'passage'},deck.grid,add,(px,py,pz,color)=>fixture(px,py,pz,color,y,.08,3.5),y,hole,stairOpen&&level===1);return;}
  if(!hole)box(x,y-.12,z,4,.24,4,floor);
  const stairOpening=HIGH_STAIRS.some(s=>x>=s.minX&&x<=s.maxX&&z>=s.minZ&&z<=s.maxZ);
  if(!mountain&&!parallel&&(!stairOpening||level===2))box(x,y+4.3,z,4,.2,4,'dark');
  if(!hole)box(x,y+.005,z,.02,.012,4,'dark');
  if(!stairOpening){if(!mountain&&!parallel&&(c.x+c.z)%2===0){box(x,y+4.02,z,4,.18,.13,'wood');box(x,y+4.05,z,.12,.12,4,'wood');}if((c.x+c.z)%5===0)lantern(x,y+3.2,z);}
}

/** `gap`: where the 水昇り swings in and closes the edge by itself. Drawing only: the wall still stops a body. */
export function* buildDeckWalls(kit:Kit,[deck,y,level]:Deck,gap?:{x:number;z:number}){
  const {hotel,mountain,parallel,add,box,fixture}=kit;
  let done=0;for(const w of deck.walls){if(++done%10===0)yield;if(gap&&level===1&&Math.abs((w.minX+w.maxX)/2-gap.x)<.3&&Math.abs((w.minZ+w.maxZ)/2-gap.z)<.3)continue;if(hotel){const x=(w.minX+w.maxX)/2,z=(w.minZ+w.maxZ)/2,alongX=w.maxX-w.minX>1,dx=alongX?0:deck.grid.has(Math.round((x+2)/4)+','+Math.round(z/4))?1:-1,dz=alongX?(deck.grid.has(Math.round(x/4)+','+Math.round((z+2)/4))?1:-1):0;buildHotelWall({x,z,alongX,h:3.1,insideX:dx,insideZ:dz},level===2?'yokocho':'passage',add,(px,py,pz,color)=>fixture(px,py,pz,color,y,0,3.4),y);continue;}const x=(w.minX+w.maxX)/2,z=(w.minZ+w.maxZ)/2,theme=deckTheme({x,z},level),m:MaterialKey=theme==='石蔵'?'concrete':theme==='鏡廊'?'steel':theme==='朱塗りの間'?'red':'plaster';box(x,y+(mountain||parallel?.6:2.1),z,w.maxX-w.minX,mountain||parallel?1.2:4.2,w.maxZ-w.minZ,mountain||parallel?'steel':m);box(x,y+.25,z,w.maxX-w.minX+.02,.5,w.maxZ-w.minZ+.02,'dark');}
}

export function buildDeckFurniture(kit:Kit){
  const {hotel,add,box,cylinder}=kit;
  for(const [deck,y,level] of DECKS){
    for(let row=0;row<3;row++)for(let col=0;col<4;col++){
      const x=(-19+col*12)*4,z=(19+row*12)*4,theme=deckTheme({x,z},level);
      for(const side of [-1,1]){const px=x+side*7,pz=z+7;
        if(hotel){hotelSofa(add,px,y,pz,1.8);continue;}
        if(theme==='鏡廊'){box(px,y+1.6,pz,1.5,2.7,.2,'steel');box(px,y+.2,pz,1.8,.4,.6,'dark');}
        else if(theme==='濡れ縁'||theme==='石蔵'){box(px,y+.35,pz,2,.7,1.8,'stone');box(px,y+.71,pz,1.7,.02,1.5,'water');}
        else {box(px,y+1,pz,1.8,2,.7,'wood');for(const h of [.4,1,1.6]){box(px,y+h,pz-.4,1.8,.08,.9,'dark');for(let i=-1;i<=1;i++)cylinder(px+i*.5,y+h+.25,pz-.35,.14,.4,theme==='祭具庫'?'gold':'rope');}}

      }
    }
  }
}

/** Stairs between the decks and the light posts at both ends of every stair. */
export function buildHighStairs(kit:Kit){
  const {add,box,fixture}=kit;
  for(const s of HIGH_STAIRS){
    for(let i=0;i<24;i++){const d=(s.maxZ-s.minZ)/24,h=(i+1)*4.8/24;box((s.minX+s.maxX)/2,4.8+h/2,s.minZ+(i+.5)*d,4,h,d,'wood');}
    for(const x of [s.minX,s.maxX]){const curve=new THREE.LineCurve3(new THREE.Vector3(x,5.9,s.minZ),new THREE.Vector3(x,10.7,s.maxZ));add(new THREE.TubeGeometry(curve,1,.06,6,false),'gold');}
  }
  for(const w of highCaps)box((w.minX+w.maxX)/2,10.15,(w.minZ+w.maxZ)/2,4,1.1,.2,'dark');
  for(const stair of [...STAIRS.map(s=>({...s,low:0,high:4.8})),...HIGH_STAIRS.map(s=>({...s,low:4.8,high:9.6}))]){
    const mid=(stair.minX+stair.maxX)/2;
    for(let i=0;i<24;i++){const z=stair.minZ+(i+.02)*(stair.maxZ-stair.minZ)/24,y=stair.low+(i+1)*(stair.high-stair.low)/24;box(mid,y+.012,z,stair.maxX-stair.minX-.12,.028,.07,'gold');}
    for(const [z,y,color] of [[stair.minZ-1,stair.low,'#8daebe'],[stair.maxZ+1,stair.high,'#e7af68']] as const){
      for(const x of [stair.minX+.08,stair.maxX-.08]){box(x,y+1.15,z,.06,2.3,.07,'gold');box(x,y+1.45,z,.085,.64,.09,'washiLit');fixture(x,y+1.7,z,color,y);}
      box(mid,y+2.8,z,stair.maxX-stair.minX,.14,.18,'wood');
    }
  }
}
