import type * as THREE from 'three';
import type {Kind,Plan,Placed,Skin,StructurePlan} from '../types.ts';
import type {Kit} from '../../build-kit.ts';
import type {FloorMirrorUniforms} from '../../floor-mirror.ts';
import type {LampFieldUniforms} from '../../lamp-field-finish.ts';
import type {StageId} from '../../stage-profile.ts';
import {seededRandom} from '../../seeded-random.ts';
import type {CourtView} from '../water.ts';
import tower from './court-tower.ts';
import bottom from './court-bottom.ts';
import seats from './court-seats.ts';
import hanging from './court-hanging.ts';
import pines from './court-pines.ts';

/** What a court may use of the finished house. Whatever is missing costs shine and nothing else. */
export type CourtSite={scene:THREE.Scene;placed:Placed;fine:boolean;random:()=>number;/** The common light finish of the world, as the movers take it. */finish?:(material:THREE.MeshStandardMaterial)=>void;mirror?:FloorMirrorUniforms;lamps?:LampFieldUniforms;beam?:THREE.SpotLight};
/** One picture for the court in which a night begins: 5 × 4 or 5 × 5 cells from x −2, z −2. */
export type Court={name:string;plan:Plan;/** The same court for other depths; the placer takes the one that fits best. */plans?:readonly Plan[];top:number;tris:Kind['tris'];mark:readonly string[];build:(kit:Kit,p:Placed,skin:Skin)=>Generator<void>;movers?:Kind['movers'];rule?:Kind['rule'];
  /** Whatever cannot lie in the static batch: water, and what a bell changes. */view?:(site:CourtSite)=>Generator<void,CourtView>};
/** 投入堂 and 回転扉 come from the plans of `butai` and `rinzo`; 外縁 and サーカス have no court. */
export const COURTS:Partial<Record<StageId,Court>>={shrine:tower,abyss:bottom,orchestra:seats,parallel:hanging,error:pines};
export const courtPlans=(stage:StageId):readonly Plan[]=>{const c=COURTS[stage];return c?c.plans??[c.plan]:[];};
const VIEW=0x7c0a7;
/** Raises the part of the first court that is drawn on its own. Nothing where the stage has none. */
export function* courtView(plan:Pick<StructurePlan,'stage'|'seed'|'placed'>,site:Omit<CourtSite,'placed'|'random'>):Generator<void,CourtView|undefined>{
  const placed=plan.placed.find(p=>p.kind==='court'),view=COURTS[plan.stage]?.view;
  return placed&&view?yield* view({...site,fine:site.fine&&placed.fine!==false,placed,random:seededRandom(plan.seed^VIEW)}):undefined;
}
const kind:Kind={id:'court',name:stage=>COURTS[stage]?.name??'',plans:Object.values(COURTS).flatMap(c=>c.plans??[c.plan]),max:1,top:3,underDeck:false,tris:{high:8000,phone:4000,crown:0},mark:stage=>COURTS[stage]?.mark??[],
  *build(kit,p,skin){const c=COURTS[skin.stage];if(c)yield* c.build(kit,p,skin);},
  // A Kind knows its stage only through the thing placed, and that carries the name of its court.
  movers:(p,skin)=>COURTS[skin.stage]?.movers?.(p,skin)??[],rule:(p,ctx)=>courtOf(p)?.rule?.(p,ctx)??{state:()=>0}};
const courtOf=(p:Placed)=>Object.values(COURTS).find(c=>c.name===p.name);
export default kind;
