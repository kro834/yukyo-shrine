import {sceneName} from './rooms/index.ts';
import {HOTEL_AREAS,HOTEL_ROOMS,hotelArea} from './hotel-layout.ts';
import {MOUNTAIN_AREAS,mountainArea,mountainAltitude} from './mountain-plan.ts';
import {PARALLEL_AREAS,parallelArea} from './parallel-world.ts';
import {CIRCUS_AREA_NAMES,circusRoomName} from './circus-rooms.ts';
import {ORCHESTRA_AREA_NAMES} from './orchestra-layout.ts';
import {LANDSCAPE_NAMES} from './outer-landform-plan.ts';
import {AREA_THEMES} from './expansion-areas.ts';
import {horrorArea} from './horror-areas.ts';
import {deckTheme} from './vertical-layout.ts';
import type {Position} from './movement.ts';
import type {Room} from './shrine-layout.ts';
import type {StageId} from './stage-profile.ts';
import type {createSectorLayout} from './sector-layout.ts';

const SHRINE_AREAS:Record<string,string>={yokocho:'宵闇横丁 · 最危険',factory:'廃工場',bath:'朽ちた湯殿',cistern:'地下水槽',shop:'駄菓子屋横丁',cave:'地底洞穴',field:'夜のあぜ道'};
const inside=(r:{x1:number;x2:number;z1:number;z2:number},p:Position)=>p.x>=r.x1*4-2&&p.x<=r.x2*4+2&&p.z>=r.z1*4-2&&p.z<=r.z2*4+2;
const storey=(elevation:number)=>elevation>9.3?2:elevation>4.5?1:0,STOREYS=['','二層 · ','三層 · '];

/** The name shown for the place somebody stands in: a structure is called by its own. */
export function createPlaceNames(stage:StageId,layout:ReturnType<typeof createSectorLayout>):(p:Position,elevation:number)=>string{
  const name=houseNames(stage,layout),{at,placed}=layout.structures;
  return (p,elevation)=>{const n=elevation<1?at(Math.round(p.x/4),Math.round(p.z/4)):-1;return n<0?name(p,elevation):placed[n].name;};
}
function houseNames(stage:StageId,layout:ReturnType<typeof createSectorLayout>):(p:Position,elevation:number)=>string{
  const cellAt=(p:Position)=>layout.grid.get(Math.round(p.x/4)+','+Math.round(p.z/4)),kindAt=(p:Position)=>cellAt(p)?.kind??'hall',roomAt=(p:Position)=>layout.rooms.find(r=>inside(r,p));
  const number=(r:Room)=>r.id.slice(-2);
  /** Corridors are called after their building, as the boards and the map call it: 廃工場 · 百柱の間, 宵闇横丁 · 双廊 · 最危険. The open country is called after its landscape. */
  const within=(area:string,p:Position)=>{const c=cellAt(p),b=c?.building===undefined?undefined:layout.plan.buildings[c.building];if(!b||b.form==='land')return area;const parts=area.split(' · ');parts.splice(1,0,b.name);return parts.join(' · ');};
  switch(stage){
    case 'ultrareal':return (p,elevation)=>{
      const theme=elevation<1?roomAt(p)?.themeId:undefined;
      return (Math.round(elevation/4.8)+1)+'F · '+(theme?.startsWith('hotel-')?HOTEL_ROOMS[theme.slice(6) as keyof typeof HOTEL_ROOMS]:elevation>9?'エグゼクティブ・ラウンジ':elevation>4?'客室棟・静寂の回廊':HOTEL_AREAS[hotelArea(kindAt(p))]);
    };
    case 'mountain':return p=>MOUNTAIN_AREAS[mountainArea(cellAt(p)??{x:0,z:0,kind:'hall'})]+' · 標高 '+mountainAltitude(p.z)+'m';
    case 'parallel':return (p,elevation)=>STOREYS[storey(elevation)]+PARALLEL_AREAS[parallelArea(kindAt(p))];
    case 'error':return (p,elevation)=>{
      if(elevation>4.5)return elevation>9.3?'三層 · 面裏の桟敷':'二層 · 終わらない橋掛かり';
      const r=roomAt(p);return r?sceneName(stage,layout,r)??horrorArea(r.themeId)?.name??'無終の能舞台':within('歪んだ舞台裏の回廊',p);
    };
    case 'circus':return (p,elevation)=>{
      if(elevation>4.5)return elevation>9.3?'三層 · 吊り道具の回廊':'二層 · 空中桟橋';
      const r=roomAt(p);return r?circusRoomName(r):within(CIRCUS_AREA_NAMES[kindAt(p)],p);
    };
  }
  const gothic=stage==='orchestra';
  return (p,elevation)=>{
    const level=storey(elevation);if(level)return STOREYS[level]+deckTheme(p,level===2?2:1);
    const r=layout.expansionAreas.find(r=>inside(r,p)),kind=cellAt(p)?.kind;
    if(gothic)return !r?within(ORCHESTRA_AREA_NAMES[kind??'hall']??'音楽堂',p):r.themeId?.startsWith('orchestra-')?horrorArea(r.themeId)?.name??'音楽堂':(ORCHESTRA_AREA_NAMES[kind??'hall']??'音楽堂')+' · '+number(r);
    if(r)return (layout.sectors.find(s=>inside(s,p))?.kind==='yokocho'?'宵闇横丁 · ':'')+(sceneName(stage,layout,r)??horrorArea(r.themeId)?.name??AREA_THEMES[(Number(number(r))-1)%9]+' · '+number(r));
    if(stage==='abyss'&&kind==='field')return within('埋没した排水路',p);
    if(stage==='abyss'&&kind==='yokocho')return within('地底の封鎖横丁 · 最危険',p);
    const landform=kind==='field'?layout.landforms.find(r=>Math.abs(p.x-r.cx*4)<=34&&Math.abs(p.z-r.cz*4)<=34):undefined;
    return landform?LANDSCAPE_NAMES[landform.identity]:within(SHRINE_AREAS[kind??'']??'祭殿回廊',p);
  };
}
