import * as THREE from 'three';
import {StaticBatch,ALL,NY,PY,type BoxUV} from './static-batch.ts';
import {floorBoards,wallBoards} from './board-courses.ts';
import {HOTEL_MATERIALS} from './hotel-scenery.ts';
import {belowUpperDeck} from './ground-clearance.ts';
import {surfaceUV} from './surface-uv.ts';
import {mountainGeometry} from './mountain-terrain.ts';
import {createTatamiGeometry,tatamiPlacementsForRectangle,TATAMI} from './tatami-geometry.ts';
import {ceramicJar,ceramicSeal} from './ceramic-jar.ts';
import {lanternBody} from './lantern-body.ts';
import {seededRandom} from './seeded-random.ts';
import type {MaterialKey} from './world-materials.ts';
import type {Obstacle} from './movement.ts';
import type {StageId} from './stage-profile.ts';
import type {createSectorLayout} from './sector-layout.ts';
import type {createCaveSurfaces} from './cave-surfaces.ts';
import type {createOuterLandformSurfaces} from './outer-landform-surfaces.ts';
import type {createCivicSites} from './civic-placement.ts';

/** What the ground looks like before anything stands on it. */
export type Site={cave:ReturnType<typeof createCaveSurfaces>;landforms?:ReturnType<typeof createOuterLandformSurfaces>;civic:ReturnType<typeof createCivicSites>};
export type KitOptions={stage:StageId;seed:number;layout:ReturnType<typeof createSectorLayout>;mobile:boolean;obstacles:Obstacle[];site:Site};

/** Everything a piece of architecture needs: solid shapes, lamps and collision. A piece is written as if the floor were
 * flat; stage finishes, terrain and the ceiling under the upper decks are applied here. */
export function createBuildKit({stage,seed,layout,mobile,obstacles,site}:KitOptions){
  const gothic=stage==='orchestra',circus=stage==='circus',parallel=stage==='parallel',mountain=stage==='mountain',hotel=stage==='ultrareal';
  /** `ground`: pieces belong to the ground storey and stop under the decks. `floor`: storey of the next lamps. */
  const kit={ground:true,floor:0,roomProps:false};
  const batch=new StaticBatch();
  // Ordinary walls hide what stays below them; anything taller can show over them from an open-air cell.
  batch.placing=(minY,maxY)=>{const y=(minY+maxY)/2,level=kit.ground||y<4.4?0:y<9.3?1:2;return {level,tall:level>0||maxY>(circus?3.4:4.5)};};
  // Every stage keeps the shared builders and swaps their finishes here.
  const finish=(m:MaterialKey):MaterialKey=>{
    if(hotel)return m==='paper'||m==='plaster'||m==='red'?'parallelPaint':m==='wood'||m==='dark'||m==='rope'?'hotelOak':m==='tatami'?'parallelCarpet':m==='gold'?'hotelBrass':m;
    if(mountain)return m==='paper'||m==='plaster'||m==='red'?'concreteWall':m==='tatami'?'concrete':m==='dark'?'steel':m;
    if(parallel)return m==='paper'||m==='plaster'||m==='red'?'parallelPaint':m==='dark'||m==='wood'?'steel':m==='tatami'?'parallelCarpet':m;
    if(circus)return m==='tatami'?'planks':m==='paper'||m==='plaster'?'circusIvory':m==='red'?'circusPaint':m;
    if(gothic)return m==='tatami'?'stone':m==='paper'&&!kit.roomProps?'red':m==='plaster'?'concrete':m;
    return m;
  };
  // World-scale UVs avoid stretched grain on walls, beams and long pipes.
  const metreUV:Partial<Record<MaterialKey,BoxUV>>={pavement:{scale:1/2.4},rust:{scale:1/2.2},concreteWall:{scale:1/2.16},concrete:{scale:1/3},planks:{scale:1/1.5,grain:'floor'},rock:{scale:1/2.7},plaster:{scale:1/2},earth:{scale:1},wood:{scale:.38,grain:'timber-photo'},dark:{scale:.38,grain:'timber-photo'},red:{scale:.38,grain:'timber'},tile:{scale:.3},steel:{scale:.3},stone:{scale:.3},paper:{scale:.3},tatami:{scale:.3},circusRed:{scale:1},circusIvory:{scale:1},linen:{scale:1},
    ...(hotel||parallel?{parallelPaint:{scale:.5},parallelCarpet:{scale:1/.6},parallelVelvet:{scale:1/.6},parallelTiles:{scale:1/1.9},parallelBlue:{scale:.5},parallelCeiling:{scale:.5},parallelWindow:{scale:.5},parallelGreen:{scale:.5}}:{}),
    ...(hotel?Object.fromEntries(Object.keys(HOTEL_MATERIALS).map(key=>[key,{scale:key==='hotelLinen'?3.5:key==='hotelOak'?.35:1}])):{})};
  const add=(g:THREE.BufferGeometry,key:MaterialKey)=>{
    let m=finish(key);
    if(!gothic&&m==='concrete'){
      g.computeBoundingBox();const b=g.boundingBox!;
      if(b.max.y-b.min.y>.6&&Math.min(b.max.x-b.min.x,b.max.z-b.min.z)<1.25)m='concreteWall';
    }
    if(kit.ground&&!g.userData.caveSurface){g.computeBoundingBox();const b=g.boundingBox!;
      if(b.max.y>4.5&&belowUpperDeck(b.min.x,b.max.x,b.min.z,b.max.z)){
        if(b.min.y>=4.5){g.dispose();return;}
        const position=g.getAttribute('position');for(let i=0;i<position.count;i++)position.setY(i,Math.min(4.5,position.getY(i)));g.computeVertexNormals();
      }
    }
    const uv=metreUV[m];if(uv&&g.userData.surfaceUV!=='authored')surfaceUV(g,uv.scale,uv.grain);
    if(mountain){if(!g.index)g.setIndex(Array.from({length:g.getAttribute('position').count},(_,i)=>i));mountainGeometry(g);}
    g.computeBoundingBox();batch.geometry(m,g);g.dispose();
  };
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,key:MaterialKey,faces=ALL)=>{
    const finishedY=y+h/2;
    if(key==='planks'&&w>=1.5&&d>=1.5&&h<=.30&&finishedY>=-.001&&Math.abs(finishedY/4.8-Math.round(finishedY/4.8))<.003&&!mountain){
      floorBoards(batch,'planks',x,z,w,d,finishedY);
      // Only a floor with a storey beneath it needs the underside and the edges of its slab.
      if(finishedY>1)box(x,y-.002,z,w,Math.max(.001,h-.004),d,'dark',ALL&~PY);
      return;
    }
    if(key==='tatami'&&!gothic&&!circus&&!parallel&&!mountain&&!hotel&&h<=.065&&w>=1.5&&d>=1.5){
      const placements=tatamiPlacementsForRectangle({x,z,width:w,depth:d,floorY:y+h/2-TATAMI.maxRise,inset:.08,variation:seed+x*.7+z});
      if(placements.length){
        const floor=createTatamiGeometry(placements);add(floor.reed,'tatami');add(floor.border,'tatamiTrim');
        // Keep the old finished height and let the lower perimeter frame support each mat.
        box(x,y-TATAMI.maxRise/2,z,w,Math.max(.002,h-TATAMI.maxRise),d,'wood',ALL&~NY);return;
      }
    }
    if(mountain){add(new THREE.BoxGeometry(w,h,d).translate(x,y,z),key);return;}
    let m=finish(key);if(!gothic&&m==='concrete'&&h>.6&&Math.min(w,d)<1.25)m='concreteWall';
    if(kit.ground&&finishedY>4.5&&belowUpperDeck(x-w/2,x+w/2,z-d/2,z+d/2)){
      const bottom=y-h/2;if(bottom>=4.5)return;
      h=4.5-bottom;y=bottom+h/2;
    }
    batch.box(m,x,y,z,w,h,d,metreUV[m]??null,faces);
  };
  const cylinder=(x:number,y:number,z:number,r:number,h:number,m:MaterialKey,r2=r)=>add(new THREE.CylinderGeometry(r,r2,h,12).translate(x,y,z),m);
  const jar=(x:number,y:number,z:number)=>{add(ceramicJar().translate(x,y,z),'pottery');const seal=ceramicSeal(x*.7+z);add(seal.paper.translate(x,y,z),'paper');add(seal.cord.translate(x,y,z),'rope');};
  const block=(x:number,z:number,w:number,d:number,maxY=3.4)=>obstacles.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,maxY});
  const natureRandom=seededRandom(seed^0x72851);
  const rock=(x:number,y:number,z:number,w:number,h:number,d:number)=>{
    const g=new THREE.BoxGeometry(w,h,d,3,3,3),p=g.getAttribute('position');
    for(let i=0;i<p.count;i++){const px=p.getX(i),py=p.getY(i),pz=p.getZ(i),noise=Math.sin((px+x)*3.17+(py+y)*4.11+(pz+z)*2.37)*.11;p.setXYZ(i,px+noise,py+noise,pz+noise);}
    g.computeVertexNormals();g.translate(x,y,z);add(g,'rock');
  };
  const lanterns:THREE.Vector3[]=[];
 const fixtureFloors=new Map<THREE.Vector3,number>();
  const fixtureColors=new Map<THREE.Vector3,string>();
  const fixtureShadowPositions=new Map<THREE.Vector3,THREE.Vector3>();
  const fixturePowers=new Map<THREE.Vector3,number>();
  const fixture=(x:number,y:number,z:number,color:string,floor=kit.floor,shadowDrop=0,power=7)=>{if(kit.ground&&y>4.5&&belowUpperDeck(x-.5,x+.5,z-.5,z+.5))return;const p=new THREE.Vector3(x,kit.ground&&belowUpperDeck(x-.5,x+.5,z-.5,z+.5)?Math.min(y,3.6):y,z);lanterns.push(p);fixtureColors.set(p,color);fixtureFloors.set(p,floor);fixturePowers.set(p,power);if(shadowDrop&&p.y-shadowDrop>floor+1.9)fixtureShadowPositions.set(p,p.clone().add(new THREE.Vector3(0,-shadowDrop,0)));};
  // Put the pooled shadow emitter below the fitted cap so the housing cannot
  // eclipse its own light. Reuse the existing single desktop shadow atlas.
  const circusFixture=(x:number,y:number,z:number,color:string)=>fixture(x,y,z,color,kit.floor,.31);
  const lanternTemplates=[lanternBody(),lanternBody(true)];
  const lantern=(x:number,y:number,z:number,large=false)=>{
    const r=large?.42:.22,h=large?.95:.6;if(kit.ground&&y+h/2>4.5&&belowUpperDeck(x-r,x+r,z-r,z+r))return;
    const template=lanternTemplates[large?1:0];
    add(template.shade.clone().translate(x,y,z),'light');add(template.caps.clone().translate(x,y,z),'dark');add(template.ribs.clone().translate(x,y,z),'wood');
    const point=new THREE.Vector3(x,kit.ground&&belowUpperDeck(x-.5,x+.5,z-.5,z+.5)?Math.min(y,3.6):y,z);lanterns.push(point);fixtureFloors.set(point,kit.floor);if(point.y-h/2-.08>kit.floor+1.9)fixtureShadowPositions.set(point,point.clone().add(new THREE.Vector3(0,-h/2-.08,0)));
  };
  const dispose=()=>{for(const body of lanternTemplates){body.shade.dispose();body.caps.dispose();body.ribs.dispose();}};
  /** Vertical boards on a wall whose room side faces (nx,nz). Courses, gaps and end cuts are real geometry. */
  const boards=(x:number,z:number,nx:number,nz:number,width:number,bottom:number,top:number,pitch:number,variation:number,m:MaterialKey='wood')=>wallBoards(batch,m,x,z,nx,nz,width,bottom,top,pitch,variation);
  /** One entry per lamp of the baked light field. */
  const lamps=()=>lanterns.map((position,id)=>({id,position,floor:fixtureFloors.get(position)??0,color:fixtureColors.get(position)??'#ffc184',shadowPosition:fixtureShadowPositions.get(position),power:fixturePowers.get(position)??7}));
  return Object.assign(kit,{stage,seed,layout,mobile,hotel,mountain,parallel,circus,gothic,site,batch,obstacles,add,box,boards,cylinder,jar,block,rock,fixture,circusFixture,lantern,lamps,dispose,
    /** Lamps that show a paper shade of their own and therefore a halo when no glow pass runs. */
    shaded:()=>lanterns.filter(p=>!fixtureColors.has(p))});
}
export type Kit=ReturnType<typeof createBuildKit>;
