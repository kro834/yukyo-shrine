import * as THREE from 'three';
import {STAIRS} from '../annex.ts';
import {createBuildKit} from '../build-kit.ts';
import {caveDeckLimit,createCaveSurfaces} from '../cave-surfaces.ts';
import {createCircusDynamics} from '../circus-dynamics.ts';
import type {CircusPlan} from '../circus-types.ts';
import {buildCircusScenery} from '../circus-scenery.ts';
import {createCivicSites} from '../civic-placement.ts';
import {buildCivicScene} from '../civic-scene.ts';
import {exteriorRoof,exteriorRoofSites} from '../exterior-roofs.ts';
import {fieldSurfaceHeight} from '../field-ground.ts';
import {buildFieldFoliage} from '../field-landscape.ts';
import {belowUpperDeck} from '../ground-clearance.ts';
import {HotelBeds} from '../hotel-beds.ts';
import type {HotelElevator} from '../hotel-elevator.ts';
import {createHotelElevatorMeshes} from '../hotel-scenery.ts';
import {buildMountainLandscape,buildMountainRail} from '../mountain-scenery.ts';
import type {Obstacle} from '../movement.ts';
import {createOuterLandformSurfaces} from '../outer-landform-surfaces.ts';
import {createParallelAnomalies} from '../parallel-anomalies.ts';
import {buildParallelSkyline} from '../parallel-world.ts';
import type {Preferences} from '../preferences';
import {ScannedProps} from '../scanned-props.ts';
import type {createSectorLayout} from '../sector-layout.ts';
import {ShrubMeshes} from '../shrub-meshes.ts';
import {shrubPlacements} from '../shrub-placement.ts';
import type {StageId} from '../stage-profile.ts';
import {StaticField} from '../static-field.ts';
import {SECOND_DECK} from '../vertical-layout.ts';
import {createWallPostCollector} from '../wall-posts.ts';
import {waterFinish} from '../water-finish.ts';
import {createWorldMaterials,type MaterialKey} from '../world-materials.ts';
import {buildCell,buildThresholds,fieldCells} from './cells.ts';
import {buildCloister,buildPaddies} from './courts.ts';
import {buildNarrow} from './narrows.ts';
import {buildRoom,type Furnishings} from './rooms.ts';
import {DECKS,buildAnnexFloor,buildAnnexStair,buildAnnexWalls,buildDeckCell,buildDeckFurniture,buildDeckWalls,buildHighStairs} from './storeys.ts';
import {buildPosts,buildTransoms,buildWall,buildWallFittings} from './walls.ts';
export type HouseSite={
  stage:StageId;seed:number;scene:THREE.Scene;layout:ReturnType<typeof createSectorLayout>;
  /** Boxes of the ground floor: the house adds its furniture to them. */
  obstacles:Obstacle[];
  /** Phones get plainer geometry; `offline` marks a world without a graphics card, which fetches no pictures. */
  mobile:boolean;offline:boolean;altarRoomId:string;lit:(material:THREE.MeshStandardMaterial)=>void;circusPlan?:CircusPlan;elevator?:HotelElevator;
};
/** Raises the whole house piece by piece: materials, cells, walls, rooms, stage scenery, storeys, and the furniture that
 * is drawn on its own. Every `yield` is a point where the browser may draw a frame before going on. */
export function* raiseHouse({stage,seed,scene,layout,obstacles,mobile,offline,altarRoomId,lit,circusPlan,elevator}:HouseSite){
  const gothic=stage==='orchestra',circus=stage==='circus',parallel=stage==='parallel',mountain=stage==='mountain',hotel=stage==='ultrareal';
  const cave=createCaveSurfaces(layout.cells,layout.walls,seed,{detail:mobile?'low':'high',ceilingLimit:caveDeckLimit(SECOND_DECK.cells)});
  const landforms=stage==='outer'?createOuterLandformSurfaces(layout.grid,layout.landforms,{belowUpperDeck,subdivisions:mobile?4:6}):undefined;
  yield;const civicSites=createCivicSites(layout);
  // How far a tile may be drawn depends on the quality and on the open land the visitor stands in: the view fills this in.
  const seen={quality:null as Preferences['quality']|null,area:undefined as string|undefined};
  const {mats,waterClock,waterReflection,syncBankPath}=createWorldMaterials(stage,stage==='outer'&&!mobile&&!offline);
  const kit=createBuildKit({stage,seed,layout,mobile,obstacles,site:{cave,landforms,civic:civicSites}}),{add,box,fixture,circusFixture,batch}=kit,isFieldCell=fieldCells(kit);
  if(stage==='outer')box(0,-2.75,0,440,.3,440,'earth');
  if(landforms)for(const surface of landforms.surfaces)add(surface.geometry,surface.material);
  for(const c of layout.cells){yield;buildCell(kit,c);}
  const posts=createWallPostCollector();
  for(const w of layout.walls){yield;buildWall(kit,w,posts);}
  buildPosts(kit,posts);if(!circus)buildTransoms(kit);
  for(const n of layout.narrows){yield;buildNarrow(kit,n);}
  const cisternSector=layout.sectors.find(s=>s.kind==='cistern')!,poolPosition={x:(cisternSector.x1+cisternSector.x2)*2,z:(cisternSector.z1+cisternSector.z2)*2};
  const water=new THREE.Mesh(new THREE.PlaneGeometry(4.85,6.85),new THREE.MeshPhysicalMaterial({color:'#17332f',metalness:0,roughness:.13,ior:1.333,clearcoat:0}));water.material.name='pool';water.rotation.x=-Math.PI/2;water.position.set(poolPosition.x,.024,poolPosition.z);scene.add(water);
  waterFinish(water.material,waterClock);
  const furnishings:Furnishings={scanned:[],beds:[]};
  if(stage==='outer')for(const r of exteriorRoofSites(layout.rooms,layout.cells)){
    const x=(r.x1+r.x2)*2,z=(r.z1+r.z2)*2,y=r.h+.24;
    const roof=exteriorRoof((r.x2-r.x1+1)*4+.5,(r.z2-r.z1+1)*4+.5);
    add(roof.metal.translate(x,y,z),'roofMetal');add(roof.gables.translate(x,y,z),'wood');add(roof.trim.translate(x,y,z),'dark');
  }
  for(const room of layout.rooms){yield;buildRoom(kit,room,room.id===altarRoomId,furnishings);}
  if(!circus)for(const court of layout.courts){yield;buildCloister(kit,court);}
  if(!circus)buildPaddies(kit);
  if(!circus&&!parallel&&!mountain&&!hotel)buildWallFittings(kit);
  yield;if(landforms){
    obstacles.push(...buildCivicScene(civicSites,(g,m)=>add(g,m==='planks'?'wood':m==='dark'?'civicPaint':m==='enamel'?'civicEnamel':m==='glass'?'civicGlass':m),landforms.height));
    for(const s of civicSites)if(s.id==='railway-underpass-bay'){
      const a=s.quarterTurns*Math.PI/2;fixture(s.x+1.58*Math.cos(a),2.78,s.z+1.58*Math.sin(a),'#a0b6b8');
    }
  }
  yield;if(circusPlan&&!mountain)buildCircusScenery(circusPlan,layout,add,circusFixture);
  yield;if(!circus&&!parallel&&!mountain&&!hotel)buildFieldFoliage(layout,seed,(x,z)=>fieldSurfaceHeight(x,z,seed,isFieldCell),obstacles,g=>add(g,'grass'),landforms?.height,!mobile);
  yield;if(mountain){kit.ground=false;buildMountainRail(circusPlan!,add,(x,y,z,color)=>fixture(x,y,z,color,0,.14,7));buildMountainLandscape(new Map([...layout.grid,...SECOND_DECK.cells.map(c=>[c.x+','+c.z,c] as const)]),add,seed);}
  if(parallel){kit.ground=false;buildParallelSkyline(add,seed);}
  buildAnnexFloor(kit);for(const s of STAIRS){yield;buildAnnexStair(kit,s);}
  buildAnnexWalls(kit);
  kit.ground=true;kit.floor=0;buildThresholds(kit);kit.ground=false;
  const staticTiles:{mesh:THREE.Mesh;region:number;material:MaterialKey}[]=[];
  for(const deck of DECKS){kit.floor=deck[1];for(const c of deck[0].cells){yield;buildDeckCell(kit,deck,c);}buildDeckWalls(kit,deck);}
  buildDeckFurniture(kit);buildHighStairs(kit);
  yield 'batch';const field=new StaticField(batch.regions),farTerrain=(m:MaterialKey)=>mountain&&m==='rock';
  const reach=(m:MaterialKey)=>farTerrain(m)?300:m==='grass'?(seen.quality==='low'?36:seen.quality==='ultra'?72:60):seen.quality==='low'?(seen.area==='field'?85:72):110;
  // Glass, light pools and foliage need back-to-front order or their own range: they stay in tiles.
  for(const {material,geometry,ranges} of batch.build(m=>{const x=mats[m as MaterialKey];return x.transparent||x.side===THREE.DoubleSide||m==='grass'||m==='water';})){
    yield;const m=material as MaterialKey,mesh=new THREE.Mesh(geometry,mats[m]);mesh.name='static-'+m;mesh.castShadow=!['light','coolLight','grass'].includes(m);mesh.receiveShadow=mesh.castShadow||m==='grass';
    mesh.updateMatrixWorld(true);mesh.matrixAutoUpdate=false;mesh.matrixWorldAutoUpdate=false;mesh.userData.mountainTerrain=mountain;geometry.computeBoundingSphere();scene.add(mesh);
    const x=mats[m];if(x.transparent||x.side===THREE.DoubleSide||m==='grass'||m==='water')staticTiles.push({mesh,region:ranges[0].region,material:m});else field.add(mesh,ranges,()=>reach(m));
  }
  kit.dispose();
  const circusMeshes=circusPlan?createCircusDynamics(circusPlan,mountain?{...mats,circusPaint:mats.rust,circusBrass:mats.steel,circusDark:mats.steel}:mats):undefined;if(circusMeshes){scene.add(circusMeshes.group);if(mountain){const cart=circusMeshes.group.getObjectByName('circus-rideable-cart');if(cart){circusMeshes.group.remove(cart);scene.add(cart);}circusMeshes.group.userData.mountainTerrain=true;}}
  yield 'fields';const anomalies=parallel?createParallelAnomalies(scene,layout.cells,mats.parallelWindow):undefined;
  const hotelBeds=new HotelBeds(scene,furnishings.beds,mats.hotelLinen,mats.hotelOak,!offline);
  const elevatorMeshes=elevator?createHotelElevatorMeshes(scene,mats,elevator):undefined;
  yield 'dynamics';const scannedProps=new ScannedProps(scene,furnishings.scanned,!offline);
  const shrubs=new ShrubMeshes(scene,landforms?shrubPlacements(layout,seed,landforms.height,obstacles):[],mobile,!offline,lit);
  yield 'props';
  return {mats,waterClock,waterReflection,syncBankPath,water,landforms,field,staticTiles,tile:batch.tile,reach,seen,lamps:kit.lamps(),shaded:kit.shaded(),circusMeshes,anomalies,hotelBeds,elevatorMeshes,scannedProps,shrubs};
}
/** Everything a raised house hands to the picture. */
export type House=ReturnType<typeof raiseHouse> extends Generator<unknown,infer H>?H:never;
