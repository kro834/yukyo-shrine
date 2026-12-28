import type {Wall} from './shrine-layout.ts';

/** A shared timber joint belongs to the building, not to each adjoining bay.
 * Keep it on the wall centre line so perpendicular faces meet without overlap. */
export function createWallPostCollector(){
 const posts=new Map<string,{x:number;z:number;/** Foot and head: neighbouring bays may stand on two terraces. */from:number;to:number}>();
 return {
  /** `ground` is the floor of the cell this bay belongs to. */
  add(w:Pick<Wall,'x'|'z'|'alongX'|'h'>,ground:(x:number,z:number)=>number=()=>0){
   for(const sign of [-1,1]){
    const x=w.x+(w.alongX?sign*2:0),z=w.z+(w.alongX?0:sign*2),key=x+','+z;
    const old=posts.get(key),foot=ground(x,z),head=foot+w.h;
    if(!old)posts.set(key,{x,z,from:foot,to:head});else{old.from=Math.min(old.from,foot);old.to=Math.max(old.to,head);}
   }
  },
  values:()=>[...posts.values()],
 };
}
