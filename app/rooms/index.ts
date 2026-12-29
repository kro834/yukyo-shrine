import type {Kit} from '../build-kit.ts';
import type {Cell,Room} from '../shrine-layout.ts';
import type {StageId} from '../stage-profile.ts';
import {isRoom} from '../structures/shell.ts';
import type {Placed} from '../structures/types.ts';
import {matOf} from '../room-mats.ts';
import {TATAMI,createTatamiGeometry,tatamiPlacementsForRectangle} from '../tatami-geometry.ts';
import {ALL,NY,PY} from '../static-batch.ts';
import {buildErrorCeiling} from '../error-stage.ts';
import {dealScenes,groundsOf,type Deal,type RoomSize} from './plan.ts';
import {setting,type Scene} from './setting.ts';
import {dress} from './dressing.ts';
import {clogs,dolls,hearth,litter,loom} from './feast.ts';
import {bedding,bells,cranes,drum,hut,rope,sleeve,trap,well} from './house-scenes.ts';
import {barber,float,mill,phone,post,silk,tickets,umbrellas} from './town-scenes.ts';
import {anchor,beds,boat,drop,nets,pails,ribs,sluice,spine,wax,windlass} from './deep-scenes.ts';
import {boxes,nine,sewn,stage,stairs,trapdoor,twelve,twice} from './error-scenes.ts';

type Told=Scene&{stages:readonly StageId[]};
export const SCENES:readonly Told[]=[
  {id:'litter',name:'花嫁の輿の間',stages:['shrine'],ground:'plot',floor:'tatami',build:litter},
  {id:'clogs',name:'揃え履物の間',stages:['shrine'],ground:'plot',floor:'planks',build:clogs},
  {id:'hearth',name:'高吊りの囲炉裏',stages:['shrine','outer'],ground:'plot',floor:'planks',roofed:true,build:hearth},
  {id:'loom',name:'黒髪の機屋',stages:['shrine','outer'],ground:'plot',floor:'planks',build:loom},
  {id:'dolls',name:'逆さ雛の座敷',stages:['shrine'],ground:'plot',floor:'tatami',roofed:true,build:dolls},
  {id:'drum',name:'破れ太鼓の間',stages:['shrine'],ground:'plot',floor:'planks',build:drum},
  {id:'bedding',name:'積み布団の間',stages:['shrine','outer'],ground:'plot',floor:'tatami',build:bedding},
  {id:'sleeve',name:'長袖の間',stages:['shrine'],ground:'plot',floor:'tatami',build:sleeve},
  {id:'rope',name:'切れた大綱の間',stages:['shrine'],ground:'plot',floor:'planks',roofed:true,large:true,build:rope},
  {id:'well',name:'封じ井戸の間',stages:['shrine','outer'],ground:'pillar',floor:'planks',build:well},
  {id:'trap',name:'伏せ籠の間',stages:['shrine','outer'],ground:'pillar',floor:'planks',build:trap},
  {id:'hut',name:'灯籠小屋の間',stages:['shrine'],ground:'pillar',floor:'tatami',build:hut},
  {id:'bells',name:'鈴緒の間',stages:['shrine','abyss'],ground:'bare',floor:'planks',build:bells},
  {id:'cranes',name:'千羽鶴の間',stages:['shrine','outer'],ground:'bare',floor:'tatami',build:cranes},
  {id:'silk',name:'蚕の抜けた部屋',stages:['outer'],ground:'plot',floor:'planks',build:silk},
  {id:'float',name:'出られない山車',stages:['outer'],ground:'plot',floor:'planks',build:float},
  {id:'tickets',name:'列車の来ない切符売場',stages:['outer'],ground:'plot',floor:'planks',build:tickets},
  {id:'mill',name:'茶碗挽きの水車',stages:['outer'],ground:'plot',floor:'planks',build:mill},
  {id:'barber',name:'鏡を塞いだ床屋',stages:['outer'],ground:'plot',floor:'planks',build:barber},
  {id:'phone',name:'受話器の外れた座敷',stages:['outer'],ground:'pillar',floor:'tatami',build:phone},
  {id:'post',name:'溢れた郵便受け',stages:['outer'],ground:'pillar',floor:'planks',build:post},
  {id:'umbrellas',name:'傘干しの間',stages:['outer'],ground:'bare',floor:'planks',build:umbrellas},
  {id:'boat',name:'吊り舟の間',stages:['abyss'],ground:'plot',floor:'stone',roofed:true,build:boat},
  {id:'pails',name:'九つの桶の井戸',stages:['abyss'],ground:'plot',floor:'stone',build:pails},
  {id:'beds',name:'岩の寝棚',stages:['abyss'],ground:'plot',floor:'stone',build:beds},
  {id:'windlass',name:'八人巻きの轆轤',stages:['abyss'],ground:'plot',floor:'planks',build:windlass},
  {id:'spine',name:'背骨の塔',stages:['abyss'],ground:'plot',floor:'stone',build:spine},
  {id:'sluice',name:'孕んだ水門',stages:['abyss'],ground:'plot',floor:'stone',build:sluice},
  {id:'ribs',name:'肋の広間',stages:['abyss'],ground:'plot',floor:'planks',roofed:true,large:true,build:ribs},
  {id:'wax',name:'一本残りの蝋山',stages:['abyss'],ground:'pillar',floor:'stone',build:wax},
  {id:'drop',name:'触れ合わぬ石',stages:['abyss'],ground:'pillar',floor:'stone',roofed:true,build:drop},
  {id:'anchor',name:'陸の錨',stages:['abyss'],ground:'pillar',floor:'planks',roofed:true,build:anchor},
  {id:'nets',name:'浮き玉の網の間',stages:['abyss'],ground:'bare',floor:'planks',roofed:true,build:nets},
  {id:'twice',name:'二度目の座敷',stages:['error'],ground:'plot',floor:'tatami',build:twice},
  {id:'twelve',name:'背を向けた十二席',stages:['error'],ground:'plot',floor:'planks',build:twelve},
  {id:'trapdoor',name:'床に入った襖',stages:['error'],ground:'plot',floor:'planks',build:trapdoor},
  {id:'nine',name:'九つ大きさの提灯',stages:['error'],ground:'plot',floor:'tatami',build:nine},
  {id:'stairs',name:'天井への階段',stages:['error'],ground:'plot',floor:'planks',build:stairs},
  {id:'boxes',name:'空の面箱',stages:['error'],ground:'plot',floor:'planks',build:boxes},
  {id:'sewn',name:'縫われた壁',stages:['error'],ground:'plot',floor:'tatami',build:sewn},
  {id:'stage',name:'舞台の中の舞台',stages:['error'],ground:'plot',floor:'planks',build:stage},
];
const byId=new Map(SCENES.map(s=>[s.id,s]));
type Cells={grid:ReadonlyMap<string,Pick<Cell,'kind'>>;rooms:readonly Room[];structures?:{placed:readonly Placed[]}};
/** The places whose rooms are furnished here; the others have builders of their own. */
const HERE:ReadonlySet<StageId>=new Set(['shrine','outer','abyss','error']);
/** Rooms of 外縁 that keep a memory of the land outside have furniture of their own. */
const elsewhere=(room:RoomSize)=>!room.id.startsWith('expansion-')||!!room.themeId?.startsWith('outer-');
/** Whether every cell of a room has a ceiling: over alleys and open ground there is the night sky. */
function roofed(cells:Cells['grid'],stage:StageId,room:RoomSize){
  if(stage==='abyss'||stage==='error')return true;
  for(let x=room.x1;x<=room.x2;x++)for(let z=room.z1;z<=room.z2;z++){const kind=cells.get(x+','+z)?.kind;if(kind==='yokocho'||kind==='field')return false;}
  return true;
}
const NONE:ReadonlyMap<string,Deal>=new Map(),dealt=new WeakMap<readonly Room[],Map<string,Deal>>();
/** Which sentence stands in which room. Asked again for the same house it answers without counting again. */
export function scenesOf(stage:StageId,cells:Cells):ReadonlyMap<string,Deal>{
  if(!HERE.has(stage))return NONE;const {grid,rooms,structures}=cells;
  let deals=dealt.get(rooms);if(deals)return deals;
  // The builders are handed a house without the rooms that a great structure took, the signs one with them: both must deal alike.
  const taken=new Set(structures?.placed.filter(isRoom).flatMap(p=>p.cells.map(c=>c.x+','+c.z)));
  dealt.set(rooms,deals=dealScenes(rooms.filter(r=>!taken.has(r.x1+','+r.z1)),stage,SCENES.filter(s=>s.stages.includes(stage)),r=>roofed(grid,stage,r),elsewhere));return deals;
}
/** What the sign of a room says; undefined for rooms that were not furnished here. */
export const sceneName=(stage:StageId,cells:Cells,room:Pick<Room,'id'>)=>byId.get(scenesOf(stage,cells).get(room.id)?.scene??'')?.name;

const filled=new WeakMap<readonly Room[],Set<string>>();
/** Whether something large stands on the middle of this cell: the house hangs no lamp of its own there. */
export function overFurniture(kit:Kit,c:Pick<Cell,'x'|'z'>){
  const {rooms}=kit.layout;let cells=filled.get(rooms);
  if(!cells){filled.set(rooms,cells=new Set());const deals=scenesOf(kit.stage,kit.layout);for(const room of rooms){if(!deals.has(room.id))continue;const {kind,taken}=groundsOf(room,kit.stage),s=taken[deals.get(room.id)!.main];if(kind!=='bare')cells.add(Math.round((room.x1+room.x2)/2+s.x/4)+','+Math.round((room.z1+room.z2)/2+s.z/4));}}
  return cells.has(c.x+','+c.z);
}
/** Metres that a floor stays away from the walls of its room, both sides together. */
const RIM=.38;
function layFloor(kit:Kit,x:number,z:number,w:number,d:number,y:number,key:Told['floor']){
  if(key!=='tatami'){kit.box(x,y/2,z,w,y,d,key);return;}
  // As the kit lays them, but without the sides that lean against each other: mats would be a third of what a room may cost.
  const mats=createTatamiGeometry(tatamiPlacementsForRectangle({x,z,width:w,depth:d,floorY:y-TATAMI.maxRise,inset:.08,variation:kit.seed+x*.7+z}),kit.mobile?'plain':'inner');
  kit.add(mats.reed,'tatami');kit.add(mats.border,'tatamiTrim');kit.box(x,(y-.006)/2,z,w,y-.006,d,'wood',ALL&~NY&~PY);kit.box(x,y-TATAMI.maxRise,z,w,.002,d,'wood',PY);
}
/** Floor, lamp and furniture of one room. `reserved`: the altar stands in it, and only the floor and a lamp are laid. False if the room is none of ours. */
export function furnish(kit:Kit,room:Room,reserved:boolean,deal=scenesOf(kit.stage,kit.layout).get(room.id)):boolean{
  const scene=deal&&byId.get(deal.scene);if(!scene)return false;
  const r=setting(kit,room,deal,roofed(kit.layout.grid,kit.stage,room)),x=(room.x1+room.x2)*2,z=(room.z1+room.z2)*2,y=matOf(room);
  layFloor(kit,x,z,(room.x2-room.x1+1)*4-RIM,(room.z2-room.z1+1)*4-RIM,y,scene.floor);
  if(kit.stage==='error')buildErrorCeiling(kit,room);
  if(reserved)r.andon(r.corners()[0],-1.1,-1.1,{tall:.9,wide:.34});
  else{const before=kit.obstacles.length;scene.build(r);dress(kit,r,room,deal,scene.floor,kit.obstacles.slice(before));}
  r.done();return true;
}
