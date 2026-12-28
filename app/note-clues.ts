import type {Position} from './movement.ts';
import type {Bead} from './magatama.ts';
import {COLOUR_WORDS,type District,type DistrictOf} from './districts.ts';
export type NoteClue={kana:string;colour:'red'|'gold';district:number;text:string};
/** What somebody scribbled into the margin. `order` counts the notes found before this one: the first names the gold's
 * district, later ones the nearest red not named yet; when a colour has nothing left to say, the other speaks. */
export function noteClue(order:number,note:Position,beads:readonly Bead[],named:ReadonlySet<number>,at:DistrictOf):NoteClue|null{
 for(const colour of order>0?['red','gold'] as const:['gold','red'] as const){
  let best:{district:District;d:number;id:string}|null=null;
  for(const b of beads){
   if(b.color!==colour||b.collected||b.offered||b.dropped||b.floor>=1)continue;
   const district=at(b.position,colour);if(named.has(district.index))continue;
   const d=Math.hypot(b.position.x-note.x,b.position.z-note.z);
   if(!best||d<best.d||d===best.d&&b.id<best.id)best={district,d,id:b.id};
  }
  if(best)return {kana:best.district.kana,colour,district:best.district.index,text:'余白に一字『'+best.district.kana+'』。'+COLOUR_WORDS[colour]+'の眠る辻か'};
 }
 return null;
}
