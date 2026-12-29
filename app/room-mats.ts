import type {Room} from './shrine-layout.ts';

/** Many rooms have a floor of their own laid over the ground of the rules: boards, mats, slabs, up to four centimetres thick.
 * The visitor never notices, but feet would stand inside them and the shade under a body would lie beneath them. The
 * thicknesses are those of the builders, and the test holds the two together. */
const THICK:readonly (readonly [prefix:string,metres:number])[]=[['error-',.042],['orchestra-',.041],['outer-',.040]],OLDER=.0305,PLAIN=.024;
/** Metres that a floor stays away from the walls of its room. */
const RIM=.19,CELL=4,WIDE=1024;
const key=(cx:number,cz:number)=>(cx+WIDE/2)*WIDE+cz+WIDE/2;
export function matOf(room:Pick<Room,'id'|'themeId'>){
 const {id,themeId}=room;if(!themeId)return id.startsWith('expansion-')?PLAIN:0;
 for(const [prefix,metres] of THICK)if(themeId.startsWith(prefix))return metres;return OLDER;
}
/** Places whose rooms are furnished in another way and have nothing laid over their ground. */
const BARE:ReadonlySet<string>=new Set(['ultrareal','parallel','mountain','circus']);
/** Thickness of what covers the ground floor at a point. Asked for every foot in every picture: it makes nothing. */
export function roomMats(rooms:readonly Room[],stage:string):((x:number,z:number)=>number)|undefined{
 if(BARE.has(stage))return undefined;const found=new Map<number,{x1:number;x2:number;z1:number;z2:number;y:number}>();
 for(const r of rooms){const y=matOf(r);if(!y)continue;const inside={x1:r.x1*CELL-CELL/2+RIM,x2:r.x2*CELL+CELL/2-RIM,z1:r.z1*CELL-CELL/2+RIM,z2:r.z2*CELL+CELL/2-RIM,y};for(let x=r.x1;x<=r.x2;x++)for(let z=r.z1;z<=r.z2;z++)found.set(key(x,z),inside);}
 return (x,z)=>{const r=found.get(key(Math.round(x/CELL),Math.round(z/CELL)));return r&&x>r.x1&&x<r.x2&&z>r.z1&&z<r.z2?r.y:0;};
}
