import * as THREE from 'three';
import {StaticBatch,ALL,NY,PY,type BoxUV} from './static-batch.ts';
import {floorBoards,wallBoards} from './board-courses.ts';
import {HOTEL_MATERIALS} from './hotel-scenery.ts';
import {underUpperDeck,UNDER_DECK} from './ground-clearance.ts';
import {surfaceUV} from './surface-uv.ts';
import {mountainGeometry,mountainHeight} from './mountain-terrain.ts';
import {FLAT} from './relief.ts';
import {GARDEN_UV} from './garden-materials.ts';
import {createTatamiGeometry,tatamiPlacementsForRectangle,TATAMI} from './tatami-geometry.ts';
import {ceramicJar,ceramicSeal} from './ceramic-jar.ts';
import {lanternBody} from './lantern-body.ts';
import {areaLamp,hex,linear,type Rgb} from './stage-look.ts';
import type {MaterialKey} from './world-materials.ts';
import type {LightPool} from './lamp-field.ts';
import type {Obstacle} from './movement.ts';
import type {StageId} from './stage-profile.ts';
import type {createSectorLayout} from './sector-layout.ts';
import type {createCaveSurfaces} from './cave-surfaces.ts';
import type {createOuterLandformSurfaces} from './outer-landform-surfaces.ts';
import type {createCivicSites} from './civic-placement.ts';

/** Candela of an ordinary lamp. The strengths in the stage's table are multiples of it. */
export const ORDINARY_POWER=7;
/** The same light at its brightest: a grey bulb is a weak lamp, not a coloured one. */
const fullLight=(color:string)=>{const c=linear(color),peak=Math.max(...c,1e-6);return hex(c.map(v=>v/peak) as Rgb);};
/** What the ground looks like before anything stands on it. */
export type Site={cave:ReturnType<typeof createCaveSurfaces>;landforms?:ReturnType<typeof createOuterLandformSurfaces>;civic:ReturnType<typeof createCivicSites>};
export type KitOptions={stage:StageId;seed:number;layout:ReturnType<typeof createSectorLayout>;mobile:boolean;obstacles:Obstacle[];site:Site};

const EVEN=[0,0] as const;
/** Leaves only the asked faces of a box, which come in the order of the batch: pictures have been laid by then, and the backs that lie on a wall are not worth lifting. */
function keepFaces(g:THREE.BufferGeometry,faces:number){
  const kept=[0,1,2,3,4,5].filter(f=>faces>>f&1);for(const [name,size] of [['position',3],['normal',3],['uv',2]] as const){const a=g.getAttribute(name).array,out=new Float32Array(kept.length*4*size);kept.forEach((f,i)=>out.set(a.subarray(f*4*size,(f+1)*4*size),i*4*size));g.setAttribute(name,new THREE.BufferAttribute(out,size));}
  g.setIndex(kept.flatMap((_,i)=>[0,2,1,2,3,1].map(k=>i*4+k)));
}
/** Takes any geometry and lets it go. `slab` is for plain boxes, which need none of their own. */
type Add=((g:THREE.BufferGeometry,key:MaterialKey)=>void)&{slab?:(x:number,y:number,z:number,w:number,h:number,d:number,key:MaterialKey)=>void};
/** Everything a piece of architecture needs: solid shapes, lamps and collision. A piece is written as if the floor were
 * flat; stage finishes, terrain and the ceiling under the upper decks are applied here. */
export function createBuildKit({stage,seed,layout,mobile,obstacles,site}:KitOptions){
  const gothic=stage==='orchestra',circus=stage==='circus',parallel=stage==='parallel',mountain=stage==='mountain',hotel=stage==='ultrareal';
  /** `ground`: pieces belong to the ground storey and stop under the decks. `floor`: storey of the next lamps. `air`: what is
   * written next dresses a garden, however deep or high it is, and is drawn only from near by. */
  const kit={ground:true,floor:0,roomProps:false,air:null as 'garden'|null,/** What stands inside the closed upper storeys: nobody sees it from the gardens round them, which show the shell alone. */inner:false};
  const batch=new StaticBatch();
  // Ordinary walls hide what stays below them; anything taller can show over them from an open-air cell.
  batch.placing=(minY,maxY)=>{if(kit.air)return {level:0,tall:false,garden:true};const y=(minY+maxY)/2,level=kit.ground||y<4.4?0:y<9.3?1:2;return {level,tall:!kit.inner&&(level>0||maxY>(circus?3.4:parallel?2.9:4.57))};};
  const relief=layout.relief??FLAT;
  /** What is written next stands on ground of this height. On the mountain every piece is bent onto its terrace by `add`; to lift it here as well would hang it in the sky. */
  const level=(y:number)=>{batch.lift=y&&!mountain?()=>y:null;batch.tilt=EVEN;};
  /** What is written next stands on the floor of this cell, which may climb. */
  const stand=(cx:number,cz:number)=>{
    if(relief.flat)return;
    const floor=relief.plane(cx,cz),x=cx*4,z=cz*4,sx=floor(x+1,z)-floor(x-1,z),sz=floor(x,z+1)-floor(x,z-1);
    if(!sx&&!sz){level(floor(x,z));return;}
    batch.lift=floor;batch.tilt=[sx/2,sz/2];
  };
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
  const metreUV:Partial<Record<MaterialKey,BoxUV>>={...GARDEN_UV,pavement:{scale:1/2.4},rust:{scale:1/2.2},concreteWall:{scale:1/2.16},concrete:{scale:1/3},planks:{scale:1/1.5,grain:'floor'},rock:{scale:1/2.7},plaster:{scale:1/2},earth:{scale:1},wood:{scale:.38,grain:'timber-photo'},dark:{scale:.38,grain:'timber-photo'},red:{scale:.38,grain:'timber'},tile:{scale:.3},steel:{scale:.3},stone:{scale:.3},paper:{scale:.3},tatami:{scale:.3},circusRed:{scale:1},circusIvory:{scale:1},linen:{scale:1},
    ...(hotel||parallel?{parallelPaint:{scale:.5},parallelCarpet:{scale:1/.6},parallelVelvet:{scale:1/.6},parallelTiles:{scale:1/1.9},parallelBlue:{scale:.5},parallelCeiling:{scale:.5},parallelWindow:{scale:.5},parallelGreen:{scale:.5}}:{}),
    ...(hotel?Object.fromEntries(Object.keys(HOTEL_MATERIALS).map(key=>[key,{scale:key==='hotelLinen'?3.5:key==='hotelOak'?.35:1}])):{})};
  const add:Add=(g,key)=>{
    let m=finish(key);
    if(!gothic&&m==='concrete'){
      g.computeBoundingBox();const b=g.boundingBox!;
      if(b.max.y-b.min.y>.6&&Math.min(b.max.x-b.min.x,b.max.z-b.min.z)<1.25)m='concreteWall';
    }
    if(kit.ground&&!g.userData.caveSurface){g.computeBoundingBox();const b=g.boundingBox!;
      if(b.max.y>UNDER_DECK&&underUpperDeck(b.min.x,b.max.x,b.min.z,b.max.z)){
        if(b.min.y>=UNDER_DECK){g.dispose();return;}
        const position=g.getAttribute('position');for(let i=0;i<position.count;i++)position.setY(i,Math.min(UNDER_DECK,position.getY(i)));g.computeVertexNormals();
      }
    }
    const uv=metreUV[m];if(uv&&g.userData.surfaceUV!=='authored')surfaceUV(g,uv.scale,uv.grain);
    if(g.userData.faces)keepFaces(g,g.userData.faces);
    if(mountain){if(!g.index)g.setIndex(Array.from({length:g.getAttribute('position').count},(_,i)=>i));mountainGeometry(g);}
    g.computeBoundingBox();batch.geometry(m,g);g.dispose();
  };
  /** `add(new THREE.BoxGeometry(w,h,d).translate(x,y,z),key)` without the geometry, wherever nothing about it has to be bent. */
  const slab=(x:number,y:number,z:number,w:number,h:number,d:number,key:MaterialKey)=>{
    const m=finish(key),uv=metreUV[m];
    if(mountain||m==='concrete'||uv?.grain||kit.ground&&y+h/2>UNDER_DECK-.01&&underUpperDeck(x-w/2-.001,x+w/2+.001,z-d/2-.001,z+d/2+.001)){add(new THREE.BoxGeometry(w,h,d).translate(x,y,z),key);return;}
    batch.slab(m,x,y,z,w,h,d,uv?.scale??null);
  };
  add.slab=slab;
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,key:MaterialKey,faces=ALL)=>{
    const finishedY=y+h/2;
    if(key==='planks'&&w>=1.5&&d>=1.5&&h<=.30&&finishedY>=-.001&&Math.abs(finishedY/4.8-Math.round(finishedY/4.8))<.003&&!mountain){
      floorBoards(batch,'planks',x,z,w,d,finishedY);
      // Only a floor with a storey beneath it needs the underside and the edges of its slab.
      if(finishedY>1){const inner=kit.inner;kit.inner=false;box(x,y-.002,z,w,Math.max(.001,h-.004),d,'dark',ALL&~PY);kit.inner=inner;}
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
    if(mountain){if(!faces)return;const g=new THREE.BoxGeometry(w,h,d).translate(x,y,z);if(faces!==ALL)g.userData.faces=faces;add(g,key);return;}
    let m=finish(key);if(!gothic&&m==='concrete'&&h>.6&&Math.min(w,d)<1.25)m='concreteWall';
    if(kit.ground&&finishedY>UNDER_DECK&&underUpperDeck(x-w/2,x+w/2,z-d/2,z+d/2)){
      const bottom=y-h/2;if(bottom>=UNDER_DECK)return;
      h=UNDER_DECK-bottom;y=bottom+h/2;
    }
    batch.box(m,x,y,z,w,h,d,metreUV[m]??null,faces);
  };
  const cylinder=(x:number,y:number,z:number,r:number,h:number,m:MaterialKey,r2=r)=>add(new THREE.CylinderGeometry(r,r2,h,12).translate(x,y,z),m);
  const jar=(x:number,y:number,z:number)=>{add(ceramicJar().translate(x,y,z),'pottery');const seal=ceramicSeal(x*.7+z);add(seal.paper.translate(x,y,z),'paper');add(seal.cord.translate(x,y,z),'rope');};
  const block=(x:number,z:number,w:number,d:number,maxY=3.4)=>obstacles.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,maxY});
  const rock=(x:number,y:number,z:number,w:number,h:number,d:number)=>{
    const g=new THREE.BoxGeometry(w,h,d,3,3,3),p=g.getAttribute('position');
    for(let i=0;i<p.count;i++){const px=p.getX(i),py=p.getY(i),pz=p.getZ(i),noise=Math.sin((px+x)*3.17+(py+y)*4.11+(pz+z)*2.37)*.11;p.setXYZ(i,px+noise,py+noise,pz+noise);}
    g.computeVertexNormals();g.translate(x,y,z);add(g,'rock');
  };
  /** Every lamp the house hangs, in the order of building: a lamp is known by its place in this list for good. Without a
   * `color` of its own it burns in the light of its quarter. */
  type Lamp={position:THREE.Vector3;floor:number;/** Height of the ground that it was hung over. */lift:number;color?:string;shadowPosition?:THREE.Vector3;power:number;/** Has a paper shade. */paper:boolean};
  const hung:Lamp[]=[];
  // Under the edge of a deck a lamp may not hang inside the slab, and one that would hang above it is not there at all.
  const underfoot=(x:number,z:number)=>mountain?mountainHeight(z):batch.lift?.(x,z)??0;
  // Fill from a fixed diffuser is part of the finish. Giving it a fixture ID would reshuffle which lamps go out.
  const pools:LightPool[]=[];
  const pool=(x:number,y:number,z:number,radius:number,color:string,power:number,floor=kit.floor,shape:LightPool['shape']='round')=>{
    pools.push({x,y,z,radius,color:linear(color),power,floor,lift:underfoot(x,z),shape});
  };
  const hang=(x:number,y:number,z:number,shadowDrop:number,o:Pick<Lamp,'floor'|'power'|'paper'|'color'>)=>{
    const position=new THREE.Vector3(x,kit.ground&&underUpperDeck(x-.5,x+.5,z-.5,z+.5)?Math.min(y,3.6):y,z),below=position.y-shadowDrop;
    // The one lamp that casts a live shadow does so from below its own housing, which would otherwise eclipse it.
    hung.push({...o,position,lift:underfoot(x,z),shadowPosition:shadowDrop>0&&below>o.floor+1.9?new THREE.Vector3(x,below,z):undefined});
  };
  const fixture=(x:number,y:number,z:number,color?:string,floor=kit.floor,shadowDrop=0,power=ORDINARY_POWER)=>{if(!(kit.ground&&y>4.5&&underUpperDeck(x-.5,x+.5,z-.5,z+.5)))hang(x,y,z,shadowDrop,{floor,power,color,paper:false});};
  /** Lamps that something may turn up or down later, by the name their builder gave them. */
  const named=new Map<string,number[]>();
  /** Names the lamp hung last. */
  const lampName=(name:string)=>{if(!hung.length)return;const list=named.get(name);if(list)list.push(hung.length-1);else named.set(name,[hung.length-1]);};
  const circusFixture=(x:number,y:number,z:number,color:string)=>fixture(x,y,z,color,kit.floor,.31);
  const round=mobile?14:24,/** The upper storeys show over every garden, up to a hundred metres away, with a lamp in every fifth cell: theirs are plainer. */lanternTemplates=[lanternBody(false,round),lanternBody(true,round),lanternBody(false,mobile?8:12)];
  const lantern=(x:number,y:number,z:number,large=false,power=ORDINARY_POWER)=>{
    const r=large?.42:.22,h=large?.95:.6;if(kit.ground&&y+h/2>4.5&&underUpperDeck(x-r,x+r,z-r,z+r))return;
    const template=lanternTemplates[large?1:kit.ground?0:2];
    add(template.shade.clone().translate(x,y,z),'light');add(template.caps.clone().translate(x,y,z),'dark');add(template.ribs.clone().translate(x,y,z),'wood');
    hang(x,y,z,h/2+.08,{floor:kit.floor,power,paper:true});
  };
  const dispose=()=>{for(const body of lanternTemplates){body.shade.dispose();body.caps.dispose();body.ribs.dispose();}};
  /** Vertical boards on a wall whose room side faces (nx,nz). Courses, gaps and end cuts are real geometry. */
  const boards=(x:number,z:number,nx:number,nz:number,width:number,bottom:number,top:number,pitch:number,variation:number,m:MaterialKey='wood')=>wallBoards(batch,m,x,z,nx,nz,width,bottom,top,pitch,variation);
  /** One entry per lamp of the baked light field. A colour says what light it is; how much of it, the power. */
  const lamps=()=>hung.map(({position,floor,color,shadowPosition,power,lift},id)=>({id,position,floor,shadowPosition,power,lift,
    color:fullLight(color??areaLamp(stage,floor?'hall':layout.grid.get(Math.round(position.x/4)+','+Math.round(position.z/4))?.kind??'hall'))}));
  return Object.assign(kit,{stage,seed,layout,mobile,hotel,mountain,parallel,circus,gothic,site,batch,obstacles,stand,level,add,box,boards,cylinder,jar,block,rock,fixture,circusFixture,lantern,lamps,pools,pool,lampName,named:named as ReadonlyMap<string,readonly number[]>,dispose,
    /** Lamps that show a paper shade of their own and therefore a halo when no glow pass runs. */
    shaded:()=>hung.filter(l=>l.paper).map(({position:{x,y,z},lift})=>new THREE.Vector3(x,y+lift,z))});
}
export type Kit=ReturnType<typeof createBuildKit>;
