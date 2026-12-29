import * as THREE from 'three';
import type {Cell} from '../shrine-layout.ts';
import {SECOND_DECK,THIRD_DECK,HIGH_STAIRS,highCaps,deckTheme} from '../vertical-layout.ts';
import {hotelSofa} from '../hotel-scenery.ts';
import {hotelShaftCell} from '../hotel-layout.ts';
import {raiseHotelCell} from '../hotel/cells.ts';
import {lineHotelStair,raiseUpperSide} from '../hotel/lanes.ts';
import {DIR} from '../corridor-plans.ts';
import {NX,NY,NZ,PX,PY,PZ} from '../static-batch.ts';
import {deckParapet,layDeck} from '../parallel/deck.ts';
import type {MaterialKey} from '../world-materials.ts';
import type {Kit} from '../build-kit.ts';

export const DECKS=[[SECOND_DECK,4.8,1],[THIRD_DECK,9.6,2]] as const;
export type Deck=(typeof DECKS)[number];
const overStair=(x:number,z:number)=>HIGH_STAIRS.some(s=>x>=s.minX&&x<=s.maxX&&z>=s.minZ&&z<=s.maxZ);
const SIDE=[PX,NX,PZ,NZ] as const;

/** Floor, ceiling and lamp of one deck cell. */
export function buildDeckCell(kit:Kit,[deck,y,level]:Deck,c:Cell,gap?:{x:number;z:number}){
  const {hotel,mountain,parallel,box,lantern}=kit;
  const x=c.x*4,z=c.z*4,stairOpening=overStair(x,z),hole=level===2&&stairOpening;
  const theme=deckTheme({x,z},level),floor:MaterialKey=theme==='濡れ縁'?'stone':theme==='石蔵'?'concrete':'planks';
  if(hotel){
    // A passage can be open over the stairs or lift without a full slab against this edge.
    let floorFaces=PY|NY;
    const open=DIR.map(([dx,dz],d)=>{
      const next=deck.grid.get((c.x+dx)+','+(c.z+dz));
      if(!next||hotelShaftCell(next)||level===2&&overStair(next.x*4,next.z*4))floorFaces|=SIDE[d];
      return !!next;
    });
    const stair=stairOpening&&level===1;
    raiseHotelCell(kit,{...c,kind:level===2?'yokocho':'passage'},{floor:y,open,floorFaces,bare:hole,runner:false,ceiling:!stair,lit:(c.x*3+c.z*5)%5===0});
    if(stair)lineHotelStair(kit,c.x,c.z,y,open,!overStair(x,z-4));
    return;
  }
  if(parallel){layDeck(kit,c,deck.grid,y,hole);return;}
  // Walls and a ceiling close these storeys: only where the 水昇り swings in does one see into them from below.
  const inner=!mountain&&!(gap&&level===1&&Math.hypot(gap.x-x,gap.z-z)<16);
  kit.inner=inner&&floor==='planks';if(!hole)box(x,y-.12,z,4,.24,4,floor);kit.inner=false;
  if(!mountain&&(!stairOpening||level===2))box(x,y+4.3,z,4,.2,4,'dark');
  kit.inner=inner;if(!hole)box(x,y+.005,z,.02,.012,4,'dark');
  if(!stairOpening){if(!mountain&&(c.x+c.z)%2===0){box(x,y+4.02,z,4,.18,.13,'wood');box(x,y+4.05,z,.12,.12,4,'wood');}if((c.x+c.z)%5===0){lantern(x,y+3.2,z);box(x,y+3.86,z,.02,.70,.02,'dark');}}
  kit.inner=false;
}

/** A wall of the upper hotel, once for each side that somebody can stand on. */
function hotelDeckWall(kit:Kit,deck:Deck[0],y:number,level:number,x:number,z:number,alongX:boolean){
  for(const s of [-1,1]){const cx=Math.round((x+(alongX?0:s*2))/4),cz=Math.round((z+(alongX?s*2:0))/4);if(deck.grid.has(cx+','+cz))raiseUpperSide(kit,cx,cz,alongX?s>0?3:2:s>0?1:0,level===2?'yokocho':'passage',y,level);}
}
/** `gap`: where the 水昇り swings in and closes the edge by itself. Drawing only: the wall still stops a body. */
export function* buildDeckWalls(kit:Kit,[deck,y,level]:Deck,gap?:{x:number;z:number}){
  const {hotel,mountain,parallel,box}=kit;
  let done=0;for(const w of deck.walls){if(++done%10===0)yield;if(gap&&level===1&&Math.abs((w.minX+w.maxX)/2-gap.x)<.3&&Math.abs((w.minZ+w.maxZ)/2-gap.z)<.3)continue;if(hotel){hotelDeckWall(kit,deck,y,level,(w.minX+w.maxX)/2,(w.minZ+w.maxZ)/2,w.maxX-w.minX>1);continue;}if(parallel){deckParapet(kit,w,y);continue;}const x=(w.minX+w.maxX)/2,z=(w.minZ+w.maxZ)/2,theme=deckTheme({x,z},level),m:MaterialKey=theme==='石蔵'?'concrete':theme==='鏡廊'?'steel':theme==='朱塗りの間'?'red':'plaster';box(x,y+(mountain?.6:2.1),z,w.maxX-w.minX,mountain?1.2:4.2,w.maxZ-w.minZ,mountain?'steel':m);box(x,y+.25,z,w.maxX-w.minX+.02,.5,w.maxZ-w.minZ+.02,'dark');}
}

export function buildDeckFurniture(kit:Kit){
  const {hotel,add,box,cylinder}=kit;
  for(const [,y,level] of DECKS){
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

/** The stairs between the decks, with a light post at both of their ends; the two flights of the great hall are drawn with the hall. */
export function buildHighStairs(kit:Kit){
  const {add,box,fixture}=kit;
  for(const s of HIGH_STAIRS){
    for(let i=0;i<24;i++){const d=(s.maxZ-s.minZ)/24,h=(i+1)*4.8/24;box((s.minX+s.maxX)/2,4.8+h/2,s.minZ+(i+.5)*d,4,h,d,'wood');}
    for(const x of [s.minX,s.maxX]){const curve=new THREE.LineCurve3(new THREE.Vector3(x,5.9,s.minZ),new THREE.Vector3(x,10.7,s.maxZ));add(new THREE.TubeGeometry(curve,1,.06,6,false),'gold');}
  }
  for(const w of highCaps)box((w.minX+w.maxX)/2,10.15,(w.minZ+w.maxZ)/2,4,1.1,.2,'dark');
  for(const stair of HIGH_STAIRS.map(s=>({...s,low:4.8,high:9.6}))){
    const mid=(stair.minX+stair.maxX)/2;
    for(let i=0;i<24;i++){const z=stair.minZ+(i+.02)*(stair.maxZ-stair.minZ)/24,y=stair.low+(i+1)*(stair.high-stair.low)/24;box(mid,y+.012,z,stair.maxX-stair.minX-.12,.028,.07,'gold');}
    for(const [z,y,color] of [[stair.minZ-1,stair.low,'#8daebe'],[stair.maxZ+1,stair.high,'#e7af68']] as const){
      for(const x of [stair.minX+.08,stair.maxX-.08]){box(x,y+1.15,z,.06,2.3,.07,'gold');box(x,y+1.45,z,.085,.64,.09,'washiLit');fixture(x,y+1.7,z,color,y);}
      box(mid,y+2.8,z,stair.maxX-stair.minX,.14,.18,'wood');
    }
  }
}
