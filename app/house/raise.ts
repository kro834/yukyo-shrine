import * as THREE from 'three';
import {STAIRS} from '../annex.ts';
import {createBuildKit} from '../build-kit.ts';
import {caveDeckLimit,createCaveSurfaces} from '../cave-surfaces.ts';
import {createCircusDynamics} from '../circus-dynamics.ts';
import type {CircusPlan} from '../circus-types.ts';
import {buildCircusScenery} from '../circus-scenery.ts';
import {createCivicSites} from '../civic-placement.ts';
import {raiseCivicScene} from '../civic-scene.ts';
import {exteriorRoof,exteriorRoofSites} from '../exterior-roofs.ts';
import {fieldSurfaceHeight} from '../field-ground.ts';
import {buildFieldFoliage} from '../field-landscape.ts';
import {belowUpperDeck} from '../ground-clearance.ts';
import {HotelBeds} from '../hotel-beds.ts';
import type {HotelElevator} from '../hotel-elevator.ts';
import {createHotelElevatorMeshes} from '../hotel-scenery.ts';
import {buildMountainLandscape,buildMountainRail} from '../mountain-scenery.ts';
import type {Obstacle} from '../movement.ts';
import {raiseOuterLandformSurfaces} from '../outer-landform-surfaces.ts';
import {createParallelAnomalies} from '../parallel-anomalies.ts';
import {buildParallelSkyline} from '../parallel-world.ts';
import type {Preferences} from '../preferences';
import {ScannedProps} from '../scanned-props.ts';
import type {createSectorLayout} from '../sector-layout.ts';
import {ShrubMeshes} from '../shrub-meshes.ts';
import {shrubPlacements} from '../shrub-placement.ts';
import type {StageId} from '../stage-profile.ts';
import {needsTiles} from '../static-batch.ts';
import {raiseSkyNoise} from '../sky-noise.ts';
import {StaticField} from '../static-field.ts';
import {buildRoofscape,inSet,lookoutSets} from '../structures/look.ts';
import type {StructurePlan} from '../structures/types.ts';
import {SECOND_DECK} from '../vertical-layout.ts';
import {buildStructures,withoutStructures} from '../structures/index.ts';
import {createWallPostCollector} from '../wall-posts.ts';
import {waterFinish} from '../water-finish.ts';
import {raiseLeaves} from '../leaf-picture.ts';
import {createWorldMaterials,type MaterialKey} from '../world-materials.ts';
import {fogReach} from '../world-sight.ts';
import {buildCell,buildThresholds,fieldCells} from './cells.ts';
import {buildCloister,buildPaddies} from './courts.ts';
import {buildNarrow} from './narrows.ts';
import {buildRoom,type Furnishings} from './rooms.ts';
import {DECKS,buildAnnexFloor,buildAnnexStair,buildAnnexWalls,buildDeckCell,buildDeckFurniture,buildDeckWalls,buildHighStairs} from './storeys.ts';
import {buildPosts,buildTransoms,buildWall,buildWallFittings,insideOf} from './walls.ts';
import {raiseBoards,signPicture} from './boards.ts';
import {raiseEaves} from './eaves.ts';
import {raiseEnds} from './ends.ts';
import {raiseGardenGround} from './garden-ground.ts';
import {raiseRails,roofedCells} from './gardens.ts';
import {raiseGreatCourts} from './great-courts.ts';
import {raiseGateFrames} from './movers.ts';
import {raiseSections} from './sections.ts';
import {withYards} from './yards.ts';
import {raiseYardThings} from './yard-things.ts';
export type HouseSite={
  stage:StageId;seed:number;scene:THREE.Scene;layout:ReturnType<typeof createSectorLayout>;
  /** Boxes of the ground floor: the house adds its furniture to them. */
  obstacles:Obstacle[];
  /** Phones get plainer geometry; `offline` marks a world without a graphics card, which fetches no pictures. */
  mobile:boolean;offline:boolean;altarRoomId:string;lit:(material:THREE.MeshStandardMaterial)=>void;circusPlan?:CircusPlan;elevator?:HotelElevator;structures?:StructurePlan;
};
/** Height of the eaves over ordinary walls. */
const ROOF=4.6;
/** Metres to which a phone draws the dressing of the gardens. */
const GARDENS_ON_PHONES=36;
/** What throws no shadow of its own: lamps, water, and what lies flat or is too fine for a shadow map. */
const SHADOWLESS=new Set<MaterialKey>(['light','coolLight','grass','moss','gravel','pond','foliage','sign','circusBill']);
/** Once a buffer lies on the graphics card, its copy in memory has done its work: some two hundred megabytes, which a phone
 * needs for other things. A lost card ends the night anyway, so nobody will ever ask for the copy again. */
function letGo(this:THREE.BufferAttribute){this.array=new Float32Array(0);}
/** Raises the whole house piece by piece: materials, cells, walls, rooms, stage scenery, storeys, and the furniture that
 * is drawn on its own. Every `yield` is a point where the browser may draw a frame before going on. */
export function* raiseHouse({stage,seed,scene,layout:place,obstacles,mobile,offline,altarRoomId,lit,circusPlan,elevator,structures}:HouseSite){
  const gothic=stage==='orchestra',circus=stage==='circus',parallel=stage==='parallel',mountain=stage==='mountain',hotel=stage==='ultrareal';
  // A room that became a structure is drawn by that alone.
  yield;const layout=withYards(withoutStructures(place));
  yield;
  if(stage==='outer')yield 'land';const cave=createCaveSurfaces(layout.cells,layout.walls,seed,{detail:mobile?'low':'high',ceilingLimit:caveDeckLimit(SECOND_DECK.cells)});
  const landforms=stage==='outer'?yield* raiseOuterLandformSurfaces(layout.grid,layout.landforms,{belowUpperDeck,subdivisions:mobile?4:6}):undefined;
  yield;const civicSites=createCivicSites(layout);yield;
  // What gardens, sky and air read, before anybody asks for it.
  yield* raiseSkyNoise(128);yield* raiseSkyNoise();
  // How far a surface is worth drawing depends on the air and on what the visitor's machine can carry: the view fills this in.
  const seen={quality:null as Preferences['quality']|null,density:0};
  yield* raiseLeaves();
  const {mats,waterClock,waterReflection,syncBankPath}=createWorldMaterials(stage==='outer'&&!mobile&&!offline,mobile);
  const kit=createBuildKit({stage,seed,layout,mobile,obstacles,site:{cave,landforms,civic:civicSites}}),{add,box,fixture,circusFixture,batch}=kit,isFieldCell=fieldCells(kit);
  const names=signPicture(layout.plan.buildings.map(b=>b.name));if(names){mats.sign.map=names;mats.sign.color.set('#ffffff');}
  if(stage==='outer')box(0,-2.75,0,440,.3,440,'earth');
  if(landforms)for(const surface of landforms.surfaces)add(surface.geometry,surface.material);
  yield 'cells';for(const c of layout.cells){yield;kit.stand(c.x,c.z);buildCell(kit,c);}
  const posts=createWallPostCollector();
  // Where the house opens onto a garden there is no wall: rails and lattices come with their roofs.
  for(const w of layout.walls){if(w.open)continue;yield;kit.stand(...insideOf(w));buildWall(kit,w,posts);}
  yield;buildPosts(kit,posts);yield;if(!circus)buildTransoms(kit);
  for(const n of layout.narrows){yield;kit.stand(Math.round(n.x/4),Math.round(n.z/4));buildNarrow(kit,n);}
  kit.level(0);
  for(const raise of [raiseSections,raiseEnds,raiseBoards,raiseRails,raiseEaves,raiseGreatCourts,raiseGardenGround,raiseYardThings,raiseGateFrames]){yield* raise(kit);kit.level(0);kit.air=null;kit.ground=true;kit.floor=0;}
  // The pool of the old cistern lies in a court of its building; a world without such a court has none.
  const {pool,gardens:courts}=layout.plan,poolCourt=pool?courts.find(g=>g.cells.some(([x,z])=>Math.abs(x*4-pool.x)<=2&&Math.abs(z*4-pool.z)<=2)):undefined;
  const water=new THREE.Mesh(new THREE.PlaneGeometry(4.85,6.85),new THREE.MeshPhysicalMaterial({color:'#17332f',metalness:0,roughness:.13,ior:1.333,clearcoat:0}));water.material.name='pool';water.rotation.x=-Math.PI/2;water.visible=!!poolCourt;if(pool&&poolCourt)water.position.set(pool.x,(layout.relief.gardens[poolCourt.id]?.ground??0)+.024,pool.z);scene.add(water);
  waterFinish(water.material,waterClock);
  const furnishings:Furnishings={scanned:[],beds:[]};
  if(stage==='outer')for(const r of exteriorRoofSites(layout.rooms,layout.cells)){
    const x=(r.x1+r.x2)*2,z=(r.z1+r.z2)*2,y=r.h+.24;
    const roof=exteriorRoof((r.x2-r.x1+1)*4+.5,(r.z2-r.z1+1)*4+.5);kit.level(layout.land(x,z));
    add(roof.metal.translate(x,y,z),'roofMetal');add(roof.gables.translate(x,y,z),'wood');add(roof.trim.translate(x,y,z),'dark');
  }
  yield 'rooms';for(const room of layout.rooms){yield;kit.level(layout.land((room.x1+room.x2)*2,(room.z1+room.z2)*2));buildRoom(kit,room,room.id===altarRoomId,furnishings);}
  kit.level(0);
  if(!circus)for(const court of layout.courts){yield;buildCloister(kit,court);}
  yield;if(!circus)buildPaddies(kit);
  yield;if(!circus&&!parallel&&!mountain&&!hotel)buildWallFittings(kit);
  yield;if(landforms){
    obstacles.push(...yield* raiseCivicScene(civicSites,(g,m)=>add(g,m==='planks'?'wood':m==='dark'?'civicPaint':m==='enamel'?'civicEnamel':m==='glass'?'civicGlass':m),landforms.height));
    for(const s of civicSites)if(s.id==='railway-underpass-bay'){
      const a=s.quarterTurns*Math.PI/2;fixture(s.x+1.58*Math.cos(a),2.78,s.z+1.58*Math.sin(a),'#a0b6b8');
    }
  }
  yield;if(circusPlan&&!mountain)buildCircusScenery(circusPlan,layout,add,circusFixture);
  yield;const plants=circus||parallel||mountain||hotel?undefined:yield* buildFieldFoliage(layout,seed,(x,z)=>fieldSurfaceHeight(x,z,seed,isFieldCell)+layout.land(x,z),obstacles,g=>add(g,'grass'),landforms?.height,!mobile);
  yield;if(mountain){kit.ground=false;yield* buildMountainRail(circusPlan!,add,(x,y,z,color)=>fixture(x,y,z,color,0,.14,7));yield;yield* buildMountainLandscape(new Map([...layout.grid,...SECOND_DECK.cells.map(c=>[c.x+','+c.z,c] as const)]),add,seed);}
  if(parallel){kit.ground=false;buildParallelSkyline(add,seed);}
  yield 'storeys';buildAnnexFloor(kit);for(const s of STAIRS){yield;buildAnnexStair(kit,s);}
  yield;buildAnnexWalls(kit);
  yield;kit.ground=true;kit.floor=0;buildThresholds(kit);kit.ground=false;
  const staticTiles:{mesh:THREE.Mesh;region:number;material:MaterialKey}[]=[];
  const hoist=structures?.placed.find(p=>p.kind==='hoist')?.point(0,2);
  for(const deck of DECKS){kit.floor=deck[1];for(const c of deck[0].cells){yield;buildDeckCell(kit,deck,c);}yield;yield* buildDeckWalls(kit,deck,hoist);yield;}
  buildDeckFurniture(kit);yield;buildHighStairs(kit);yield;
  if(structures){kit.ground=true;kit.floor=0;yield* buildStructures(kit,structures);kit.ground=false;}
  const roofed=new Set(stage==='outer'?exteriorRoofSites(layout.rooms,layout.cells).flatMap(r=>{const out:string[]=[];for(let x=r.x1;x<=r.x2;x++)for(let z=r.z1;z<=r.z2;z++)out.push(x+','+z);return out;}):[]);for(const k of roofedCells(layout))roofed.add(k);
  yield;const lookouts=structures?lookoutSets(structures,layout,ROOF):[];
  yield;if(lookouts.length)for(const _ of buildRoofscape(kit,layout,(x,z)=>!roofed.has(x+','+z)&&lookouts.some(l=>inSet(l.cells,x,z))))yield;
  yield 'batch';const field=new StaticField(batch.regions);if(mobile)field.gardens=GARDENS_ON_PHONES;
  const reach=(m:MaterialKey)=>{
    const far=fogReach(stage,seen.density,m),low=seen.quality==='low';if(mountain&&m==='rock')return far;
    return m==='grass'?Math.min(far,low?36:seen.quality==='ultra'?72:60):low?Math.min(far,72):far;
  };
  // Glass, light pools and foliage need back-to-front order or their own range: they stay in tiles.
  for(const built of batch.packing(m=>needsTiles(m,mats[m as MaterialKey]))){
    yield;if(!built)continue;const {material,geometry,ranges}=built,m=material as MaterialKey,mesh=new THREE.Mesh(geometry,mats[m]);mesh.name='static-'+m;mesh.castShadow=!SHADOWLESS.has(m);mesh.receiveShadow=m!=='light'&&m!=='coolLight';
    mesh.updateMatrixWorld(true);mesh.matrixAutoUpdate=false;mesh.matrixWorldAutoUpdate=false;mesh.userData.mountainTerrain=mountain;scene.add(mesh);
    for(const a of [...Object.values(geometry.attributes) as THREE.BufferAttribute[],geometry.index!])a.onUpload(letGo);
    if(needsTiles(m,mats[m]))staticTiles.push({mesh,region:ranges[0].region,material:m});else field.add(mesh,ranges,()=>reach(m));
  }
  kit.dispose();
  const circusMeshes=circusPlan?yield* createCircusDynamics(circusPlan,mountain?{...mats,circusPaint:mats.rust,circusBrass:mats.steel,circusDark:mats.steel}:mats):undefined;if(circusMeshes){scene.add(circusMeshes.group);if(mountain){const cart=circusMeshes.group.getObjectByName('circus-rideable-cart');if(cart){circusMeshes.group.remove(cart);scene.add(cart);}circusMeshes.group.userData.mountainTerrain=true;}}
  yield 'fields';const anomalies=parallel?createParallelAnomalies(scene,layout.cells,mats.parallelWindow,layout.land):undefined;
  const elevatorMeshes=elevator?createHotelElevatorMeshes(scene,mats,elevator):undefined;
  // From here on models are on their way. Whoever calls the house off can only stop them once he holds it: no stop before that.
  yield 'dynamics';yield 'props';const hotelBeds=new HotelBeds(scene,furnishings.beds.map(b=>({...b,y:layout.land(b.x,b.z)})),mats.hotelLinen,mats.hotelOak,!offline);
  const scannedProps=new ScannedProps(scene,furnishings.scanned.map(p=>({...p,y:p.y+layout.land(p.x,p.z)})),!offline);
  const shrubs=new ShrubMeshes(scene,landforms?shrubPlacements(layout,seed,landforms.height,obstacles,plants):[],mobile,!offline,lit);
  return {mats,waterClock,waterReflection,syncBankPath,water,landforms,field,staticTiles,tile:batch.tile,reach,seen,lamps:kit.lamps(),namedLamps:kit.named,shaded:kit.shaded(),circusMeshes,anomalies,hotelBeds,elevatorMeshes,scannedProps,shrubs,lookouts};
}
/** Everything a raised house hands to the picture. */
export type House=ReturnType<typeof raiseHouse> extends Generator<unknown,infer H>?H:never;
