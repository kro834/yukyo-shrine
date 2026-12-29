import type {Dir} from '../corridor-plans.ts';
import {parallelOpen,type ParallelArea} from '../parallel-world.ts';
import {dirOf,insideOf} from '../house/panels.ts';
import type {Kit} from '../build-kit.ts';
import type {Cell,Wall} from '../shrine-layout.ts';
import {bayAt,linedAt} from './bays.ts';
import {faceOf,type Face} from './face.ts';
import {HOME} from './home.ts';
import {HOTEL} from './hotel.ts';
import {OFFICE} from './office.ts';
import {gardenWall,rail} from './open.ts';
import {ARCADE,SERVICE} from './works.ts';
import {POOL,STATION} from './wet.ts';
import {footing} from './below.ts';

/** How the walls of one part of the parallel house are dressed. */
export type Dress={
  /** An ordinary bay, in one of two manners. */quiet(f:Face):void;/** A wall on which something else will hang. */plain(f:Face):void;
  /** The lamp of a stretch where nothing can be let into the wall: on climbs and on walls that two lanes share. */sconce(f:Face):void;
  /** Bays one remembers; each hangs the lamp of its stretch where one sees it burn. */specials:readonly ((f:Face)=>void)[];/** Light of its lamps. */color:string};
export const DRESSES:Partial<Record<ParallelArea,Dress>>={office:OFFICE,hotel:HOTEL,pool:POOL,station:STATION,service:SERVICE,home:HOME,arcade:ARCADE};
/** Metres that a special bay needs behind the plane of its wall. */
export const NEEDS=.4;
export type Manner='plain'|'special'|'sconce'|'quiet';
export function mannerOf(f:Pick<Face,'bay'|'dir'|'main'|'deep'>):Manner{
  const {bay}=f;if(bay.ends[f.dir])return 'plain';if(!f.main)return 'quiet';
  return bay.special>=0&&f.deep>=NEEDS&&!bay.sloping?'special':'sconce';
}
function dress(f:Face){
  const d=DRESSES[f.bay.area]!,m=mannerOf(f);if(m==='special')d.specials[f.bay.special](f);else d[m](f);f.done();
}
function side(kit:Kit,x:number,z:number,dir:Dir,twoSided:boolean){
  const c=kit.layout.grid.get(x+','+z);if(!c)return;const bay=bayAt(kit.layout,kit.seed,c);
  if(parallelOpen(c.kind)){if(twoSided)gardenWall(kit,c,dir,bay);else rail(kit,c,dir,bay);return;}
  const f=faceOf(kit,c,dir,bay);if(!twoSided){f.coping();footing(kit,c,dir);}
  // Behind an inner lining nobody will ever see the face of the wall: only its outer skin is left.
  if(linedAt(kit.layout,x,z,dir)){if(!twoSided)f.skin();return;}
  dress(f);
}
/** One bay of wall between the parallel house and what lies outside, or between two of its lanes. */
export function dressWall(kit:Kit,w:Wall){
  const [x,z]=insideOf(w),dir=dirOf(-w.insideX,-w.insideZ);side(kit,x,z,dir,!!w.twoSided);
  if(w.twoSided){kit.stand(x-w.insideX,z-w.insideZ);side(kit,x-w.insideX,z-w.insideZ,(dir^1) as Dir,true);kit.stand(x,z);}
}
/** Both sides of a lane that is only 2.72 m wide. Between its lining and the wall lies half a metre for whatever is let in. */
export function dressLining(kit:Kit,c:Cell,alongX:boolean){
  const bay=bayAt(kit.layout,kit.seed,c);for(const dir of (alongX?[2,3]:[0,1]) as Dir[]){const f=faceOf(kit,c,dir,bay,true);dress(f);}
}
