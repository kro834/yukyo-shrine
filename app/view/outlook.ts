import type * as THREE from 'three';
import {parallelOpen} from '../parallel-world.ts';
import type {GraphicsQuality} from '../preferences.ts';
import type {createSectorLayout} from '../sector-layout.ts';
import type {Doors} from '../shrine-gameplay.ts';
import {floorBand} from '../vertical-layout.ts';
import {lookoutAt} from '../structures/look.ts';
import type {StructurePlan} from '../structures/types.ts';
import type {SightDoor} from '../sightlines.ts';
import {createSight} from '../world-sight.ts';
import type {House} from '../house/raise.ts';
import {leftOut,type Stage} from './stage.ts';

const CELL=4,/** Cells around the visitor that a floor worth a mirror may lie in. */AROUND=3;
/** The farthest that anything of the fixed world is drawn, and the ridges of the mountain. */
const REACH={house:110,mountain:300};
export type Sees=(x:number,z:number,floor:number)=>boolean;
/** What can be seen from where the visitor stands. Everything that is drawn asks here first. */
export function createOutlook({open,layout,house,doors,structures,gates=[]}:{open:Stage;layout:ReturnType<typeof createSectorLayout>;house:House;doors:Doors;structures?:StructurePlan;/** Gates of the structures. */gates?:readonly SightDoor[]}){
  const {stage,camera,scene}=open,{field,staticTiles,reach,seen}=house,sight=leftOut('cull')?null:createSight(stage,layout,[...doors.states,...gates]);
  const sees:Sees=(x,z,floor)=>!sight||sight.sees(x,z,floor>9?2:floor>4?1:0);
  // Whoever sees one of these sees the sky: alleys and fields, bare bridges, courts and moats, and the open country.
  const roofless:{x:number;z:number}[]=[...layout.walked.filter(c=>c.section==='structure'||c.sky||(stage==='parallel'?parallelOpen(c.kind):stage!=='circus'&&(c.kind==='field'||c.kind==='yokocho'))),
    ...layout.plan.gardens.filter(g=>g.sky).flatMap(g=>g.cells.map(([x,z])=>({x,z}))),...layout.plan.lowered];
  const manned=structures?lookoutAt(structures,house.lookouts):()=>null;
  const fog=scene.fog as THREE.FogExp2;let x=NaN,z=NaN,quality:GraphicsQuality|null=null,skyOpen=true;
  return {
    sight,sees,
    get cell(){return layout.grid.get(Math.round(camera.position.x/CELL)+','+Math.round(camera.position.z/CELL));},
    /** Whether any sky can be in the picture. A generous answer is cheap: a covered sky costs no pixels. */
    get skyOpen(){return skyOpen;},
    /** Chooses the parts of the house to draw. Nothing is worked out again while the visitor stands still, no door moves and
     * the air stays as it is: what the fog has swallowed is not drawn. */
    look(elevation:number){
      const at=camera.position,storey=Math.round(floorBand(elevation)/4.8);sight?.alsoSee(storey?null:manned(at.x,at.z,layout.raised(at.x,at.z)??0));const changed=!!sight?.look(at.x,at.z,storey);
      // Rounded down, so that everything is drawn a little too far rather than too short.
      const density=Math.floor(fog.density*1000)/1000;if(!changed&&at.x===x&&at.z===z&&seen.quality===quality&&seen.density===density)return;
      if(changed)skyOpen=storey>0||roofless.some(c=>sees(c.x*CELL,c.z*CELL,0));
      x=at.x;z=at.z;quality=seen.quality;seen.density=density;field.look(sight,house.tile,x,z,stage==='mountain'?REACH.mountain:REACH.house);
      for(const t of staticTiles)t.mesh.visible=field.visible(t.region,reach(t.material));
    },
    /** The ground cells around the visitor that are in view. */
    *near():Generator<{kind:string;distance:number}>{
      const {x,z}=camera.position,cx=Math.round(x/CELL),cz=Math.round(z/CELL);
      for(let i=-AROUND;i<=AROUND;i++)for(let j=-AROUND;j<=AROUND;j++){
        const c=layout.grid.get((cx+i)+','+(cz+j));if(c&&sees(c.x*CELL,c.z*CELL,0))yield {kind:c.kind,distance:Math.hypot(c.x*CELL-x,c.z*CELL-z)};
      }
    },
  };
}
export type Outlook=ReturnType<typeof createOutlook>;
