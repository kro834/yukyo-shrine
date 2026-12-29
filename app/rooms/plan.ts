import {seededRandom} from '../seeded-random.ts';
import {RADIUS,type Obstacle} from '../movement.ts';
import {pointHits,segmentHits} from '../spatial.ts';
import type {Room} from '../shrine-layout.ts';
import type {StageId} from '../stage-profile.ts';

/** Which part of a room may be taken, and which sentence stands in it. Pure: no geometry, no kit.
 *
 * Every night is drawn from the list of crossings that are free: red and gold beads, homes, mirrors, notes. The first
 * furniture of the house stood on two corners of every room, so those two crossings were never on that list. Whatever is
 * put into a room now takes the same two and leaves every other one free: the same seed goes on being the same house. */
export type RoomSize=Pick<Room,'id'|'themeId'|'x1'|'x2'|'z1'|'z2'>;
/** `plot`: a square as large as a small house. `pillar`: one thing one can walk round. `bare`: only what hangs or leans on a wall. */
export type Ground='plot'|'pillar'|'bare';
/** A square in a room, in metres from its middle. `turn` quarter turns bring the walls behind it to +x and +z. */
export type Spot={x:number;z:number;half:number;turn:number};
export type Grounds={kind:Ground;taken:readonly [Spot,Spot];/** The corners where nothing stands in the way. */free:readonly [Spot,Spot];hw:number;hd:number};

const CELL=4;
/** Rooms of the first house whose pieces hung or lay flat, by their place in the list of names. */
const HUNG=new Set(['white-cord','drying-tabi','cocoons','rain-gutters','shadow-crossing','paper-cranes']);
/** Plain rooms that held a chair, a stool or a vase, by their number in rounds of nine. */
const SLIM=new Set([1,4,6,8]);
/** What stands free of the walls: from here inwards belongs to the wall and its posts. */
export const WALL=.18;
export const number=(room:Pick<Room,'id'>)=>Number(room.id.slice(-2));
const halves=(r:RoomSize)=>[(r.x2-r.x1+1)*CELL/2,(r.z2-r.z1+1)*CELL/2] as const;
/** Quarter turns for the corner with these signs: (x,z) → (−z,x) at every turn. */
const turnOf=(sx:number,sz:number)=>sx>0?sz>0?0:3:sz>0?1:2;
/** The wall at which both pieces of an error room stood, by its first name. */
const errorEnd=(themeId='')=>['error-noh','error-bridge','error-dressing'].includes(themeId)?-1:1;

export function groundsOf(room:RoomSize,stage:StageId):Grounds{
  const [hw,hd]=halves(room),spot=(sx:number,sz:number,cx:number,cz:number,half:number):Spot=>({x:sx*cx,z:sz*cz,half,turn:turnOf(sx,sz)});
  if(stage==='error'){
    const end=errorEnd(room.themeId),half=1.67,x=hw-.2-half,z=hd-.2-half;
    return {kind:'plot',hw,hd,taken:[spot(-1,end,x,z,half),spot(1,end,x,z,half)],free:[spot(-1,-end,x,z,half),spot(1,-end,x,z,half)]};
  }
  const kind:Ground=room.themeId?HUNG.has(room.themeId)?'bare':'plot':SLIM.has((number(room)-1)%9)?'pillar':'plot';
  const large=hw>6&&hd>6,half=kind==='plot'?large?1.55:1.85:.57,at=kind==='plot'&&!large?3.15:3;
  return {kind,hw,hd,taken:[spot(1,1,at,at,half),spot(-1,-1,at,at,half)],free:[spot(1,-1,at,at,half),spot(-1,1,at,at,half)]};
}
/** The corner of the large piece: drawn, except where a door would open onto it. */
export const mainOf=(room:RoomSize,stage:StageId,drawn:0|1):0|1=>stage!=='error'&&halves(room).some(h=>h>6)?0:drawn;
/** The boxes that stood in the room in the first house, round its middle: only their shadow on the list of crossings counts. */
export function firstBoxes(room:RoomSize,stage:StageId):Obstacle[]{
  const [hw,hd]=halves(room),box=(x:number,z:number,w:number,d:number):Obstacle=>({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});
  if(stage==='error'){const end=errorEnd(room.themeId);return [-1,1].map(s=>box(s*(hw-1.7),end*(hd-1.35),1.65,1.18));}
  const {kind}=groundsOf(room,stage);if(kind==='bare')return [];
  const slim=[0,1.025,0,0,.778,0,.46,0,1.025][(number(room)-1)%9],[w,d]=kind==='pillar'?[slim,slim]:room.themeId?[1.85,1.5]:[1.9,1.7];
  return [-1,1].map(s=>box(s*3,s*3,w,d));
}
/** Everything that the choice of places asks a room: which crossings are free, which have room for a body beside them, which
 * ways and which views lead from one to the next. Two sets of boxes with the same answer make the same night. */
export function answers(room:RoomSize,boxes:Obstacle[]):string{
  const [hw,hd]=halves(room),grown=boxes.map(o=>({minX:o.minX-RADIUS,maxX:o.maxX+RADIUS,minZ:o.minZ-RADIUS,maxZ:o.maxZ+RADIUS}));let out='';
  const free=(x:number,z:number)=>Math.abs(x)<hw&&Math.abs(z)<hd&&!pointHits(boxes,x,z,RADIUS);
  for(let x=CELL/2-hw;x<hw;x+=CELL)for(let z=CELL/2-hd;z<hd;z+=CELL){
    if(!free(x,z)){out+='x';continue;}
    out+=pointHits(boxes,x,z,.85)?'s':'o';
    for(const [dx,dz] of [[1,0],[0,1],[1,1],[1,-1]]){const p=x+dx*CELL,q=z+dz*CELL;if(!free(p,q)){out+='-';continue;}
      // Ways are cut by the boxes themselves, views by the boxes and the breadth of a body.
      out+=dx&&dz?segmentHits(grown,x,z,p,q)?'v':'w':segmentHits(boxes,x,z,p,q)?'c':segmentHits(grown,x,z,p,q)?'v':'w';}
  }
  // A blue bead lies as near to the middle as there is room for it.
  return out+(pointHits(boxes,0,0,.8)?'!':'');
}

/** What the deal has to know of a sentence. */
export type Card={id:string;ground:Ground;/** Hangs from the ceiling, so it needs one. */roofed?:boolean;/** Only for rooms with four cells one way. */large?:boolean;/** How often it may come, compared with others: 1 as a rule. */often?:number};
export type Deal={scene:string;/** Which of the two taken corners holds the large piece. */main:0|1;/** For the hands of the builder: every room its own. */seed:number};
/** The same number for the same house, read from the order in which its rooms were drawn. */
export function houseSeed(rooms:readonly RoomSize[]){let h=0x811c9dc5;for(const r of rooms)h=Math.imul(h^(number(r)*4096+(r.x1+64)*64+r.z1+64),0x01000193)>>>0;return h;}
/** One sentence for every room. Of those that fit, the one that was told least often and whose last telling lies farthest
 * away: a visitor who walks from door to door does not hear the same one twice in a row. */
export function dealScenes(rooms:readonly RoomSize[],stage:StageId,cards:readonly Card[],roofed:(room:RoomSize)=>boolean=()=>true,skip:(room:RoomSize)=>boolean=()=>false):Map<string,Deal>{
  const seed=houseSeed(rooms),random=seededRandom(seed^0x4ea12f),told=new Map<string,RoomSize[]>(),deals=new Map<string,Deal>();
  const middle=(r:RoomSize)=>[(r.x1+r.x2)*2,(r.z1+r.z2)*2] as const;
  for(const room of rooms){
    // Drawn for every room, furnished or not: one that is skipped moves nobody else's number.
    const luck=cards.map(()=>random()),main:0|1=random()<.5?0:1,own=Math.floor(random()*0x7fffffff);if(skip(room))continue;
    // The door in a side of four cells lies left of its middle: there the large piece stands on the right.
    const {kind,hw,hd}=groundsOf(room,stage),corner=mainOf(room,stage,main),sky=!roofed(room),[x,z]=middle(room);let best:Card|undefined,most=-Infinity;
    cards.forEach((card,i)=>{
      if(card.ground!==kind||card.roofed&&sky||card.large&&hw<7&&hd<7)return;
      const before=told.get(card.id)??[],near=before.reduce((d,r)=>{const [a,b]=middle(r);return Math.min(d,Math.hypot(a-x,b-z));},Infinity);
      // Forty metres apart is far enough: beyond that only the number of tellings counts.
      const worth=Math.min(near,40)*3-before.length*24/(card.often??1)+(card.large?30:0)+luck[i]*20;if(worth>most){most=worth;best=card;}
    });
    if(!best)continue;
    told.set(best.id,[...told.get(best.id)??[],room]);deals.set(room.id,{scene:best.id,main:corner,seed:own});
  }
  return deals;
}
