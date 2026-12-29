import type {Kit} from '../build-kit.ts';
import type {Room} from '../shrine-layout.ts';
import type {StageId} from '../stage-profile.ts';
import {matOf} from '../room-mats.ts';
import type {Deal} from './plan.ts';
import {setting,type Scene} from './setting.ts';
import {clogs,dolls,hearth,litter,loom} from './feast.ts';
import {bedding,cranes,drum,hut,rope,sleeve,trap,well} from './house-scenes.ts';

export type Told=Scene&{stages:readonly StageId[]};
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
  {id:'cranes',name:'千羽鶴の間',stages:['shrine'],ground:'bare',floor:'tatami',roofed:true,build:cranes},
];
const byId=new Map(SCENES.map(s=>[s.id,s]));
export function furnish(kit:Kit,room:Room,deal:Deal,reserved:boolean,roofed:boolean){
  const scene=byId.get(deal.scene);if(!scene)return;
  const r=setting(kit,room,deal,roofed),x=(room.x1+room.x2)*2,z=(room.z1+room.z2)*2,y=matOf(room);
  kit.box(x,y/2,z,(room.x2-room.x1+1)*4-1,y,(room.z2-room.z1+1)*4-1,scene.floor);
  if(!reserved)scene.build(r);r.done();
}
