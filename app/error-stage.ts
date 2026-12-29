import type {Room} from './shrine-layout.ts';
import type {OuterBuilder} from './outer-areas.ts';
import {seededRandom} from './seeded-random.ts';
export const ERROR_ROOMS=[
 {id:'error-noh',name:'無終の能舞台',floor:'planks',wall:'dark',accent:'red',light:'#b77861'},
 {id:'error-mirror',name:'鏡裏の間',floor:'wood',wall:'plaster',accent:'black',light:'#c0bbaa'},
 {id:'error-dressing',name:'誰もいない楽屋',floor:'tatami',wall:'paper',accent:'dark',light:'#bca27c'},
 {id:'error-masks',name:'返らぬ面蔵',floor:'stone',wall:'plaster',accent:'wood',light:'#bd8d77'},
 {id:'error-bridge',name:'戻り橋掛かり',floor:'planks',wall:'dark',accent:'red',light:'#b6796a'},
 {id:'error-seam',name:'縫い閉じの座敷',floor:'tatami',wall:'paper',accent:'rope',light:'#b8ac93'},
] as const;
export function assignErrorRooms(rooms:Room[],seed:number){
 const random=seededRandom(seed^0x6e0e62);
 rooms.forEach((room,i)=>{const theme=ERROR_ROOMS[(i+Math.floor(random()*3))%ERROR_ROOMS.length];room.themeId=theme.id;room.style=theme.floor==='tatami'?'tatami':theme.floor==='stone'?'stone':'ritual';});
}
/** Every room of this place has a ceiling of its own, lower than that of the house. */
export const errorCeiling=(room:Pick<Room,'h'>)=>Math.min(3.58,room.h-.12);
export function buildErrorCeiling({box}:Pick<OuterBuilder,'box'>,room:Room){
 const x=(room.x1+room.x2)*2,z=(room.z1+room.z2)*2,hw=(room.x2-room.x1+1)*2,hd=(room.z2-room.z1+1)*2,y=errorCeiling(room);
 box(x,y,z,hw*2,.12,hd*2,'dark');
 for(let dx=-hw+.5;dx<hw;dx+=2)box(x+dx,y-.11,z,.11,.13,hd*2-.2,'wood');
}
/** Floor and ceiling. What stands in the room is told in app/rooms. */
export function buildErrorRoom(room:Room,b:Pick<OuterBuilder,'box'>){
 const theme=ERROR_ROOMS.find(t=>t.id===room.themeId);if(!theme)return false;
 b.box((room.x1+room.x2)*2,.029,(room.z1+room.z2)*2,(room.x2-room.x1+1)*4-.34,.026,(room.z2-room.z1+1)*4-.34,theme.floor);
 buildErrorCeiling(b,room);return true;
}
