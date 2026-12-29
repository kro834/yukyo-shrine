import type {Motif} from '../corridor-plans.ts';
import {raiseBigTop} from './big-top.ts';
import type {Kit} from '../build-kit.ts';
import type {StageId} from '../stage-profile.ts';
import {carousel} from './court-carousel.ts';
import {cherry} from './court-cherry.ts';
import {shaft,well} from './court-depths.ts';
import {jizo,ninepins} from './court-figures.ts';
import {firstCourt} from './court-gate.ts';
import {courtOf,type Court} from './court-ground.ts';
import {bamboo,tentPoles} from './court-grove.ts';
import {gravel,threshing,tubs} from './court-stones.ts';
import {hoops,vermilion} from './court-sunken.ts';

type Dress=(court:Court)=>Generator<void>;
const MOTIFS:Partial<Record<Motif,Dress>>={torii:firstCourt,cherry,vermilion,gravel,bamboo,jizo,shaft,well};
/** What the same court is in another place. */
const READINGS:Partial<Record<StageId,Partial<Record<Motif,Dress>>>>={circus:{cherry:carousel,vermilion:hoops,gravel:tubs,bamboo:tentPoles,jizo:ninepins},outer:{gravel:threshing}};
export const dressOf=(stage:StageId,motif:Motif):Dress|undefined=>MOTIFS[motif]&&(READINGS[stage]?.[motif]??MOTIFS[motif]);
/** The great courts: the first court with its gate, the dead cherry, the red gates, raked gravel, bamboo, the rows of jizo,
 * the shaft and the well; and under its canvas the ring of the big top. */
export function* raiseGreatCourts(kit:Kit):Generator<void>{yield* raiseCourts(kit);yield* raiseBigTop(kit);kit.level(0);}
/** The courts under the sky alone. */
export function* raiseCourts(kit:Kit):Generator<void>{
  const plan=kit.layout.plan;if(!plan)return;
  for(const garden of plan.gardens){
    const dress=dressOf(kit.stage,garden.motif);if(!dress)continue;
    const court=courtOf(kit,garden);kit.level(kit.layout.relief.gardens[garden.id].ground);
    if(court.cells.length||garden.motif==='torii')yield* dress(court);kit.air=null;
  }
  kit.level(0);
}
