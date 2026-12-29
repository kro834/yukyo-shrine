import type {Position} from './movement.ts';
/** The ground floor is a syllabary: 25 districts, each called by one kana of the iroha and coloured by what sleeps there. */
export type Colour='blue'|'red'|'gold';
export const KANA='いろはにほへとちりぬるをわかよたれそつねならむうゐ';
export type District={index:number;kana:string;colour:Colour;kind:string;centre:Position};
type Plan={id:string;row:number;col:number;x1:number;x2:number;z1:number;z2:number;kind:string};
const colourOf=(kind:string):Colour=>kind==='hall'||kind==='passage'||kind==='stone'?'blue':kind==='yokocho'?'gold':'red';
export type DistrictOf=(p:Position,colour?:Colour)=>District;
// The rectangles stay out of the public type: everything outside this file asks by position.
const plans=new WeakMap<readonly District[],readonly Plan[]>();
/** One entry per sector in reading order from the north-west, so `list[d.index]===d`. */
export function districts(sectors:readonly Plan[]):readonly District[]{
 const plan=[...sectors].sort((a,b)=>a.row-b.row||a.col-b.col);
 const list=plan.map((s,index):District=>({index,kana:KANA[index%KANA.length],colour:colourOf(s.kind),kind:s.kind,centre:{x:(s.x1+s.x2)*2,z:(s.z1+s.z2)*2}}));
 plans.set(list,plan);return list;
}
/** Every point belongs to a district: to the one whose cells contain it, otherwise to the one with the nearest centre.
 * Lanes reach one cell into their neighbour, and a bead may lie there: asked with its `colour`, the answer is the district
 * it came from, so that the lantern there counts it. */
export function districtAt(list:readonly District[],p:Position,colour?:Colour):District{
 const x=Math.round(p.x/4),z=Math.round(p.z/4),plan=plans.get(list);let best=list[0],near=Infinity;
 for(let i=0;i<list.length;i++){
  if(colour&&list[i].colour!==colour)continue;
  const s=plan?.[i];if(s&&x>=s.x1&&x<=s.x2&&z>=s.z1&&z<=s.z2)return list[i];
  const d=Math.hypot(p.x-list[i].centre.x,p.z-list[i].centre.z);if(d<near){near=d;best=list[i];}
 }
 return best;
}
export const OCTANTS=['北','北東','東','南東','南','南西','西','北西'] as const;
/** The eighth of the compass in which `to` lies: 0 north (−z), then clockwise. */
export function octant(from:Position,to:Position):number{
 const a=Math.atan2(to.x-from.x,from.z-to.z);return Number.isFinite(a)?((Math.round(a/(Math.PI/4))%8)+8)%8:0;
}
/** `COUNT_WORDS[n-1]` counts n things. */
export const COUNT_WORDS:readonly string[]=['一','二','三','四','五','六'];
export const COLOUR_WORDS:Readonly<Record<Colour,string>>={blue:'青',red:'赤',gold:'金'};
type Read={colour:Colour;count:number;lean:number|null;upstairs:boolean};
/** Said while no lantern of the house burns. */
export const LIGHT_ONE='消えた辻行灯に火を移せ';
/** The line under the first objective. `reading` is what the lantern of the visitor's own district says, null while it is dark. */
export function searchLine(s:{elapsed:number;floor:number;kana:string;colour:Colour;anyLit:boolean;reading:Read|null}):string{
 if(s.elapsed<12)return '青は青い辻の襖の奥、赤は赤い辻、金は横丁';
 if(!s.anyLit)return LIGHT_ONE;
 if(s.floor>=1)return 'この層に行灯はない。闇で探せ';
 const r=s.reading;if(!r)return s.kana+'の辻 · 行灯はまだ暗い';
 const word=COLOUR_WORDS[r.colour];
 if(r.count>0)return s.kana+'の辻 · '+word+'があと'+COUNT_WORDS[Math.min(COUNT_WORDS.length,Math.round(r.count))-1]+'つ';
 if(r.lean!==null)return '次は'+OCTANTS[r.lean]+'の辻';
 return s.kana+'の辻 · '+(r.upstairs?'残る'+word+'は上の層に':word+'はもう尽きた');
}
