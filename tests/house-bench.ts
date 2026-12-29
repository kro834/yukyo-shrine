import {createBuildKit,type Kit,type Site} from '../app/build-kit.ts';
import {caveDeckLimit,createCaveSurfaces} from '../app/cave-surfaces.ts';
import {createCivicSites} from '../app/civic-placement.ts';
import type {Obstacle} from '../app/movement.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import type {StageId} from '../app/stage-profile.ts';
import {SECOND_DECK} from '../app/vertical-layout.ts';
/** Raises one part of the house without a renderer and writes down every piece of it. Not a test by itself. */
export const STAGES:readonly StageId[]=['shrine','abyss','outer','orchestra','circus','error','parallel','mountain','ultrareal'];
const layouts=new Map<string,ReturnType<typeof createSectorLayout>>();
export const layoutOf=(stage:StageId,seed:number)=>{const k=stage+seed;let l=layouts.get(k);if(!l){if(layouts.size>5)layouts.clear();l=createSectorLayout(seed,stage);layouts.set(k,l);}return l;};
/** Bounds as the builder wrote them, over a floor at height 0; `lift` is the ground under the middle of the piece. */
export type Piece={material:string;min:readonly [number,number,number];max:readonly [number,number,number];lift:number;triangles:number;garden:boolean};
export function raised(stage:StageId,seed:number,raise:(kit:Kit)=>Iterable<unknown>,{mobile=false}={}){
  const layout=layoutOf(stage,seed),obstacles:Obstacle[]=[],pieces:Piece[]=[];let cave:Site['cave']|undefined,civic:Site['civic']|undefined;
  const site={get cave(){return cave??=createCaveSurfaces(layout.cells,layout.walls,seed,{detail:mobile?'low':'high',ceilingLimit:caveDeckLimit(SECOND_DECK.cells)});},get civic(){return civic??=createCivicSites(layout);}} as Site;
  const kit=createBuildKit({stage,seed,layout,mobile,obstacles,site}),{batch}=kit,{box,board,geometry}=batch;
  const note=(material:string,min:Piece['min'],max:Piece['max'],triangles:number)=>pieces.push({material,min,max,triangles,garden:kit.air==='garden',lift:batch.lift?.((min[0]+max[0])/2,(min[2]+max[2])/2)??0});
  batch.box=(m,x,y,z,w,h,d,uv,faces=63,style)=>{let n=0;for(let f=0;f<6;f++)n+=faces>>f&1;note(m,[x-w/2,y-h/2,z-d/2],[x+w/2,y+h/2,z+d/2],n*2);box.call(batch,m,x,y,z,w,h,d,uv,faces,style);};
  batch.board=(m,axis,sign,plane,min,max,...rest)=>{const a=axis===0?1:0,c=axis===2?1:2,lo=[plane,plane,plane] as [number,number,number],hi=[plane,plane,plane] as [number,number,number];lo[a]=min[0];lo[c]=min[1];hi[a]=max[0];hi[c]=max[1];note(m,lo,hi,2);board.call(batch,m,axis,sign,plane,min,max,...rest);};
  batch.geometry=(m,g)=>{if(!g.boundingBox)g.computeBoundingBox();const {min,max}=g.boundingBox!;note(m,min.toArray(),max.toArray(),(g.index?.count??g.getAttribute('position').count)/3);geometry.call(batch,m,g);};
  const {slab}=batch;batch.slab=(m,x,y,z,w,h,d,scale)=>{note(m,[x-w/2,y-h/2,z-d/2],[x+w/2,y+h/2,z+d/2],12);slab.call(batch,m,x,y,z,w,h,d,scale);};
  let slices=0;for(const _ of raise(kit))slices++;
  const triangles:Record<string,number>={};let total=0;for(const p of pieces){triangles[p.material]=(triangles[p.material]??0)+p.triangles;total+=p.triangles;}
  const lamps=kit.lamps();kit.dispose();return {kit,layout,pieces,obstacles,lamps,triangles,total,slices};
}
/** Triangles by the cell in whose square the middle of each piece lies. */
export function perCell(pieces:readonly Piece[]){const cells=new Map<string,number>();for(const p of pieces){const k=Math.round((p.min[0]+p.max[0])/8)+','+Math.round((p.min[2]+p.max[2])/8);cells.set(k,(cells.get(k)??0)+p.triangles);}return cells;}
