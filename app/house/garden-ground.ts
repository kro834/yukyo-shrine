import {NX,NZ,PX,PY,PZ} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import {raiseCeilings} from './ground-above.ts';
import {raiseBasin,raisePath,raiseStanding,raiseTsubo,raiseTurf,raiseWeeds,yardOf} from './ground-dry.ts';
import {raiseLanterns} from './ground-lantern.ts';
import {castWells,raiseLight} from './ground-light.ts';
import {raiseBanks,raisePond,raisePosts,raiseWater} from './ground-water.ts';
/** The quiet gardens: moat, pond, moss, standing stones, basins, tsubo, the light wells of the roofed stages, what hangs over
 * a garden without sky, and the stone lanterns on the northern rims. */
export function* raiseGardenGround(kit:Kit):Generator<void>{
  const {gardens}=kit.layout.plan??{};if(!gardens?.length)return;
  yield* raiseWater(kit);yield* raiseBanks(kit);yield* raisePosts(kit);
  const cast=castWells(kit),led=new Set<number>();yield;
  for(const g of gardens){
    if(g.motif==='pond')yield* raisePond(kit,g,led);
    else if(g.motif==='tsubo')yield* raiseTsubo(kit,g);
    else if(g.motif==='light')yield* raiseLight(kit,g,cast);
    else if(g.motif==='moss'||g.motif==='stone'||g.motif==='basin'){
      const yard=yardOf(kit,g);yield;if(!yard)continue;
      yield* raiseTurf(yard);
      if(g.motif!=='moss'){yield* raisePath(yard);yield* (g.motif==='stone'?raiseStanding(yard):raiseBasin(yard));}
      yield* raiseWeeds(yard,g.motif==='moss'?.46:.4);
    }
  }
  yield* raiseLanterns(kit);yield* raiseCeilings(kit);poolRim(kit);yield;
}
/** The rim of the old cistern's pool. Its water, 4.85 by 6.85 m, lies a hand above that of the pond around it. */
function poolRim(kit:Kit){
  const {plan,relief}=kit.layout,{pool}=plan;if(!pool)return;const court=plan.gardens.find(g=>g.cells.some(([x,z])=>Math.abs(x*4-pool.x)<=2&&Math.abs(z*4-pool.z)<=2));if(!court)return;
  const W=4.85/2,D=6.85/2,B=.34,low=-.42,high=.13,h=high-low,y=(high+low)/2;kit.level(relief.gardens[court.id].ground);
  // The long sides take the corners; each is cut in two, no stone being longer than a cell.
  for(const s of [-1,1]){
    for(const e of [-1,1])kit.box(pool.x+s*(W+B/2-.03),y,pool.z+e*(D+B)/2,B,h,D+B,'stone',PY|PX|NX|(e>0?PZ:NZ));
    kit.box(pool.x,y-.012,pool.z+s*(D+B/2-.03),W*2-.06,h-.024,B,'stone',PY|PZ|NZ);
  }
}
