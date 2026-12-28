import type {Kit} from '../build-kit.ts';
import {seededRandom} from '../seeded-random.ts';
import {bench} from './joinery.ts';
import {placeStructures,type PlaceInput} from './place.ts';
import {SIZE} from './plan.ts';
import {StructureRuntime} from './runtime.ts';
import type {Kind,Placed,RuleContext,StructurePlan} from './types.ts';
import azekura from './kinds/azekura.ts';
import butai from './kinds/butai.ts';
import court from './kinds/court.ts';
import grand from './kinds/grand.ts';
import hoist from './kinds/hoist.ts';
import narabi from './kinds/narabi.ts';
import rinzo from './kinds/rinzo.ts';
import sazae from './kinds/sazae.ts';
import shoro from './kinds/shoro.ts';
import suisha from './kinds/suisha.ts';
import taiko from './kinds/taiko.ts';
import yane from './kinds/yane.ts';

/** Everything a world may be given beside its rooms and corridors. */
export const KINDS:readonly Kind[]=[court,shoro,sazae,yane,taiko,butai,rinzo,azekura,suisha,narabi,grand,hoist];
const BY=new Map(KINDS.map(k=>[k.id,k])),SKIN_STREAM=0x5b1d2f;

/** Chooses kinds and sites. Pure and quick: before the walls are raised, because `joined` tells them where to stay away. */
export const planStructures=(input:PlaceInput,kinds:readonly Kind[]=KINDS):StructurePlan=>placeStructures(input,kinds);

/** Builds all of them, a few milliseconds at a time. */
export function* buildStructures(kit:Kit,plan:StructurePlan):Generator<void>{
  // The same kit with the dressing of a phone, for whatever had to be simplified to stay inside the budget.
  // What a builder switches on it (storey, clipping) must reach the real one.
  const plain:Kit=Object.create(kit,{mobile:{value:true},...Object.fromEntries((['ground','floor','roomProps'] as const).map(k=>[k,{get:()=>kit[k],set:(v:never)=>{kit[k]=v;}}]))});
  for(const p of plan.placed){
    const own=p.fine===false?plain:kit;
    yield* BY.get(p.kind)!.build(own,p,{stage:plan.stage,fine:!own.mobile,random:seededRandom((plan.seed^SKIN_STREAM^Math.imul(p.index+1,0x9e3779b1))>>>0)});
    if(p.mouths.some(m=>m.stub.length)){buildStubs(own,p);yield;}
  }
}
export const createStructureRuntime=(plan:StructurePlan,ctx:RuleContext,lessMotion?:()=>boolean)=>new StructureRuntime(plan,ctx,KINDS,lessMotion);

/** The stepping cells between a structure and its lane: a plank way on short stones with a hand rail, the same everywhere. */
function buildStubs(kit:Kit,p:Placed){
  for(const m of p.mouths)for(const [x,z] of m.stub){
    const b=bench(kit,x*SIZE,z*SIZE,(m.to+3&3)),fine=!kit.mobile;                      // local z runs along the way
    for(const u of [-1.55,0,1.55])b.box(u,-.28,0,.16,.2,SIZE,'dark');
    if(fine)for(let n=0;n<13;n++)b.box(0,-.09,-1.85+n*3.7/12,3.5,.09,.285,'planks');else b.box(0,-.09,0,3.5,.09,SIZE,'planks');
    for(const s of [-1,1]){
      for(const v of [-1.9,0,1.9]){b.box(s*1.82,-.6,v,.13,1.68,.13,'dark');if(fine)b.box(s*1.82,-.75,v,.36,.2,.36,'stone');}
      b.box(s*1.82,.98,0,.11,.09,SIZE,'dark');if(fine)b.box(s*1.82,.5,0,.05,.08,SIZE,'wood');
    }
    b.done();
  }
}
