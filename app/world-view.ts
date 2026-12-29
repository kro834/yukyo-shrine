import * as THREE from 'three';
import type {CircusRuntime} from './circus-runtime.ts';
import {raiseGrain} from './crossing-lantern-mesh.ts';
import {finiteSceneFixtures,pendingFixtureFinish} from './finite-fixture.ts';
import {floorSheen} from './floor-mirror.ts';
import {raiseEnemies} from './enemy-figures.ts';
import {bodyOf} from './figures/company.ts';
import {roomMats} from './room-mats.ts';
import type {HotelElevator} from './hotel-elevator.ts';
import type {House} from './house/raise.ts';
import {createHouseMovers} from './house/movers.ts';
import {MoverRuntime} from './mover-motion.ts';
import {createItemMeshes} from './item-mesh.ts';
import {createMagatamaMeshes} from './magatama-mesh.ts';
import {createMirrorMeshes} from './mirror-mesh.ts';
import type {StructurePlan} from './structures/types.ts';
import {createGroundRender} from './ground-render.ts';
import {mountainGrade} from './mountain-terrain.ts';
import {createNoteMeshes} from './note-mesh.ts';
import type {Placement} from './placement.ts';
import type {GraphicsQuality,Preferences} from './preferences.ts';
import {createHand,type HandView} from './relics/hand.ts';
import {createRelics,relicNames,type RelicEye} from './relics/relics.ts';
import {ScreenMood} from './screen-mood.ts';
import type {createSectorLayout} from './sector-layout.ts';
import {ShadowCasters} from './shadow-casters.ts';
import {createEffects,highRange,renderEnemyEcho} from './shrine-effects.ts';
import type {Doors} from './shrine-gameplay.ts';
import {GOAL,type ShrineGoal} from './shrine-goal.ts';
import {rayDistance} from './spatial.ts';
import {flashAt,type Torch} from './torch.ts';
import {createAir} from './view/air.ts';
import {lampGlow,lampHalos} from './view/halos.ts';
import {createHour} from './view/hour.ts';
import {createLamps} from './view/lamps.ts';
import {createOutlook} from './view/outlook.ts';
import {createPasses,hideFromLampShadow} from './view/passes.ts';
import {createDoors,createRite,createSigns} from './view/places.ts';
import {leftOut,type Stage} from './view/stage.ts';
import {programGuard,warmUp} from './warm-up.ts';
import type {Search,Signals,ViewNow} from './world-contract.ts';
import type {Rules} from './world-rules.ts';
import {lowBend} from './structures/crouch.ts';
import {KINDS} from './structures/index.ts';
import {courtView} from './structures/kinds/court.ts';
import {createMovers} from './structures/movers.ts';
import {dressSurfaces} from './world-surfaces.ts';
export {openStage,type Stage} from './view/stage.ts';

/** What the page's scale of brightness means to the film. */
const EXPOSURE=.88;
/** Metres to which figures are drawn, on the lowest quality and above it. */
const FIGURES_TO=[80,125] as const;
/** What moves farther than this from a lamp does not change the shadows it throws. */
const LAMP_SHADOW=11;
/** How far ahead the flashlight feels for a wall. */
const TORCH_FEELS=36;
/** Share of the lamp that still reaches the house while the map is held into its light. */
const READING=.6;
/** Share of the finest shape that a figure has on a phone. */
const PHONE_FIGURES=.58;
const developing=!!(import.meta as unknown as {env?:{DEV?:boolean}}).env?.DEV;
const texturesOf=function*(root:THREE.Object3D){
  const seen=new Set<THREE.Material>();
  root.traverse(o=>{for(const m of [(o as THREE.Mesh).material??[]].flat())seen.add(m);});
  for(const m of seen)for(const v of Object.values(m) as (THREE.Texture|null)[])if(v?.isTexture&&v.image&&!v.isRenderTargetTexture)yield v;
};
export type ViewSite=Pick<Placement,'enemies'|'beads'|'mirrorPickups'|'notes'|'itemPickups'>&{
  open:Stage;layout:ReturnType<typeof createSectorLayout>;house:House;rules:Rules;doors:Doors;goal:ShrineGoal;torch:Torch;circus?:CircusRuntime;elevator?:HotelElevator;search:Search;signals:Signals;structures?:StructurePlan};
/** Everything that is seen but decides nothing: bodies, lamps, torch, air, picture. Reads the rules and the search, never
 * changes them. */
export function* raiseView({open,layout,house,rules,doors,goal,torch,circus,elevator,search,signals,enemies,beads,mirrorPickups,notes,itemPickups,structures}:ViewSite){
  const {canvas,stage,look,budget,offline,renderer,scene,camera,environment,lampUniforms,floorUniforms,lit,lift,ground,groundLayer}=open;
  const {mats,waterClock,syncBankPath,water,field,circusMeshes,anomalies,hotelBeds,elevatorMeshes,scannedProps,shrubs}=house;
  const {timeStop,mirrors,bells,wards,view:now}=rules,mountain=stage==='mountain';

  // ---- Raising, piece by piece: a page that shows its progress draws a frame at every `yield` ----------------------------
  const doorLeaves=createDoors(open,doors,house);
  yield 'doors';const figures=yield* raiseEnemies(scene,enemies,{design:bodyOf(stage==='ultrareal'),finish:lit,detail:budget.mobile?PHONE_FIGURES:1,ground,mats:roomMats(layout.rooms,stage),low:structures?lowBend(structures):undefined,later:['hatred','wrath']}),heights=createGroundRender(scene,camera,torch.beam,layout,layout.grid);
  // Whatever opens and shuts, besides the doors of the rooms: gates of the structures, moon doors, bell gates.
  const houseMovers=rules.houseMovers??new MoverRuntime(layout.movers),gates=[...rules.works.sightDoors,...houseMovers.sightDoors()];
  yield 'figures';const outlook=createOutlook({open,layout,house,doors,structures,gates}),{sees}=outlook;yield;const air=createAir(open),hour=createHour(look,lampUniforms.lampTone.value);
  yield 'air';const lamps=yield* createLamps({open,layout,house,doors,goal,now,search,signals,gates});torch.bind(lampUniforms);
  hideFromLampShadow(renderer,lamps.shadow.light,figures.withoutActors);
  yield 'lamps';const relics=createRelics({stage,phone:budget.mobile,lit,offline});yield* relics.prepare(relicNames(beads,itemPickups,mirrorPickups,notes));
  const rite=yield* createRite({relics,open,layout,goal,now,signals,walls:now.collision()});
  yield 'rite';yield* raiseGrain();const signs=createSigns({open,now,search});
  const glow=lampGlow(),beadMeshes=createMagatamaMeshes(scene,beads,relics,ground);
  yield 'beads';const mirrorMeshes=createMirrorMeshes(scene,mirrorPickups,relics),noteMeshes=createNoteMeshes(scene,notes,relics),itemMeshes=createItemMeshes(scene,itemPickups,relics,ground),hand=createHand(scene,relics,ground);
  yield 'things';const machines=createMovers(scene,layout.structures,KINDS,rules.works.pose,{finish:lit,mobile:budget.mobile,lift}),court=yield* courtView(layout.structures,{scene,fine:!budget.mobile,finish:lit,mirror:budget.mobile?undefined:floorUniforms,lamps:lampUniforms,beam:torch.beam});
  const leaves=createHouseMovers(scene,{plan:layout.movers,runtime:houseMovers,stage,mats,finish:lit,mobile:budget.mobile,ground});
  const courtFrame={eye:camera.position,seconds:0,sees,still:false,moon:1};signals.seen=(x,z)=>sees(x,z,0);
  yield 'machines';const surfaces=dressSurfaces({stage,mats,anisotropy:renderer.capabilities.getMaxAnisotropy(),mobile:budget.mobile,lit,lampUniforms,floorUniforms});
  lit(water.material);floorSheen(water.material,floorUniforms,!budget.mobile);finiteSceneFixtures(scene,lit);
  yield 'surfaces';const scanLighting=pendingFixtureFinish(scannedProps.ready,scene,lit),passes=createPasses({open,relief:layout.relief,house,outlook,lamps,court,hand:hand.root});
  field.sighted.add(torch.beam.shadow.camera);
  const effects=!offline&&highRange(renderer)?createEffects(renderer,scene,camera,lampUniforms,budget.mobile,groundLayer):undefined;
  if(effects){Object.assign(effects.pipeline.look,look);effects.pipeline.torch=torch.beam;Object.assign(effects.pipeline.skip,{air:leftOut('air'),glow:leftOut('glow')});}
  // Without a glow pass the paper lanterns need a drawn halo.
  const halos=effects||offline?undefined:lampHalos(scene,house.shaded,glow,lampUniforms,groundLayer);
  // Whether this night has the pool at all was decided when it was raised: without one its sheet would lie on the start court.
  if(stage==='circus'||mountain||stage==='ultrareal')water.visible=false;

  const mood=new ScreenMood(),casters=new ShadowCasters(),guard=developing?programGuard(renderer):undefined,way=new THREE.Vector3(),pictured=Promise.all([relics.arrived,surfaces.arrived,scanLighting.ready,shrubs.ready,hotelBeds.ready]);
  let chosen:GraphicsQuality='medium',quality:GraphicsQuality|null=null,last=0,sinceFlash=Infinity,soft=false,afresh=true,echoed=false,disposed=false,shown:ViewNow={};
  signals.burst=()=>{sinceFlash=0;torch.flash(soft);signs.flash(soft);};
  signals.mode=mode=>{afresh=true;figures.setEnabled(mode!=='gallery');};
  const resizeTargets=()=>{renderer.setPixelRatio(budget.pixelRatio(chosen,innerWidth,innerHeight,devicePixelRatio)*(effects?1:budget.scale));renderer.setSize(innerWidth,innerHeight);effects?.resize();passes.resize();};
  const echoing=()=>echoed||mirrors.active&&now.mode!=='gallery';
  /** One picture with everything in it, then the same as the hand mirror shows it, which has shaders of its own. */
  const rehearse=()=>{
    torch.rehearse();const draw=()=>{surface.render(last+16);echoed=true;try{surface.render(last+16);}finally{echoed=false;}};
    const still=()=>field.rehearse(()=>figures.rehearse(camera,()=>relics.rehearse(scene,camera,()=>itemMeshes.rehearse(camera,draw)))),turning=()=>machines.rehearse(()=>leaves.rehearse(still));
    casters.rehearse(scene,()=>doorLeaves.rehearse(()=>court?court.rehearse(turning):turning()));
  };

  // ---- The parts of one picture ------------------------------------------------------------------------------------------
  const ride=(seconds:number)=>{
    if(!circus||!circusMeshes)return;const status=circus.snapshot();circusMeshes.update(status,seconds,camera.position);
    if(mountain){const {cart}=circusMeshes,grade=mountainGrade(status.cart.z);cart.rotation.order='YXZ';cart.rotation.x=-Math.atan(grade*Math.cos(status.yaw));cart.rotation.z=-Math.atan(grade*Math.sin(status.yaw));}
  };
  /** Whether something moves in the light of the lamp at `from`: only then its shadows have to be drawn again. */
  const stirring=(from:THREE.Vector3)=>{
    const near=(x:number,z:number)=>Math.hypot(x-from.x,z-from.z)<LAMP_SHADOW,machine=circus?.snapshot();
    return machines.moving(near)||leaves.moving(near)||!!machine&&(machine.moving||machine.devices.some(d=>d.progress!==d.target))||doors.states.some(d=>d.progress>0&&d.progress<1&&near(d.spec.x,d.spec.z))
      ||goal.progress>0&&goal.progress<1&&near(goal.offset.x,GOAL.z+goal.offset.z);
  };
  // Filled anew in every frame, never made anew.
  const eye:RelicEye={camera,sees,eyes:1,torch:0,lessMotion:false,height:0},holding:HandView={camera,w:0,h:0,danger:false,lessMotion:false,torch:0};
  /** Everything that can be owned: on its cord, on the floor, in the hand. */
  const showThings=(time:number,view:ViewNow)=>{
    const seconds=now.environmentTime/1000,lessMotion=!!view.reducedMotion;eye.eyes=search.eyes;eye.torch=holding.torch=torch.visible?torch.beam.intensity:0;eye.lessMotion=holding.lessMotion=lessMotion;
    eye.height=effects?effects.pipeline.main.height:canvas.height;relics.step(seconds,eye);beadMeshes.update();itemMeshes.update(seconds,bells,wards);
    holding.w=innerWidth;holding.h=innerHeight;holding.slots=view.slots;holding.danger=now.danger.state!=='none'||now.hour.finale;hand.update(time/1000,holding);
  };
  /** A lamp held close to a wall or to the floor must not burn it out. */
  const carryTorch=(dt:number,view:ViewNow)=>{
    way.set(0,0,-1).applyQuaternion(camera.quaternion);const {x,y,z}=camera.position,fall=way.y<0?(y-now.elevation)/-way.y:Infinity;
    torch.update(camera,dt,{sway:view.sway,stride:view.stride,still:view.reducedMotion,dim:view.map?READING:undefined,free:Math.min(fall,rayDistance(now.collision(),x,y,z,way.x,way.y,way.z,TORCH_FEELS)),lift:heights.eye(x,z,y)});
  };
  const feel=(dt:number,view:ViewNow)=>{
    const {danger}=now,felt=mood.step(dt,{state:view.menu||goal.completed?'none':danger.state,gaze:goal.completed?0:danger.gaze,distance:danger.distance,timeStop:goal.completed?0:timeStop.remaining,gallery:now.mode==='gallery',
      lessMotion:!!view.reducedMotion,softFlash:!!view.softFlash,eyes:search.eyes,menu:!!view.menu,beatAge:view.beatAge??null});
    felt.exposure*=flashAt(sinceFlash,soft).exposure;sinceFlash+=dt;return felt;
  };
  const surface={
    get visibility(){return {field,sight:outlook.sight};},
    /** Moon doors, bell gates and blinds as they stand now. */
    houseMovers,
    /** Who hunts, as bodies: for whoever has to look at one of them. */
    figures,
    get lampFixtures(){return lamps.placed;},
    lampField:lampUniforms,get frame(){return effects?.pipeline;},floorUniforms,flashlight:torch,
    scannedReady:Promise.all([scanLighting.ready,shrubs.ready,hotelBeds.ready]),
    /** The picture is never made finer in the middle of a hunt: the change could cost the frame that matters. */
    observeFrame(ms:number,active:boolean){if(!budget.observe(ms,active,now.calm))return;if(effects)effects.pipeline.adapt(budget.scale,budget.tier);else resizeTargets();},
    configure(p:Preferences){
      rules.setStamina(p.stamina);renderer.toneMappingExposure=p.brightness*EXPOSURE;camera.fov=p.fov;camera.updateProjectionMatrix();
      if(effects)effects.pipeline.film=p.grain!==false;
      chosen=p.quality;const next=budget.quality(p.quality);if(quality===next)return;
      quality=house.seen.quality=next;air.configure(next);
      mats.circusRed.sheen=mats.circusIvory.sheen=next==='high'||next==='ultra'?.35:0;renderer.shadowMap.enabled=next!=='low';
      for(const part of [surfaces,doorLeaves,figures,scannedProps,shrubs])part.setQuality(next);
      torch.configure(next,renderer.capabilities.maxTextureSize??4096);lamps.configure(next);passes.configure(next);halos?.configure(next);resizeTargets();effects?.configure(next);
    },
    /** Gets the graphics card ready for the chosen quality. Call after `configure`, before play and after a change of
     * quality; until it settles the first sight of anything new may stall a frame. */
    async prepare(report?:(share:number)=>void){
      if(offline||disposed)return;const wanted=quality,cancelled=()=>disposed||quality!==wanted;
      await warmUp({renderer,scene,camera,target:effects?.pipeline.main??null,own:()=>effects?.pipeline.warm(),arrived:Promise.all([pictured,doorLeaves.arrived,figures.arrived]),pictures:()=>texturesOf(scene),report,cancelled,frame:rehearse});
      if(cancelled())return;
      // The rehearsal has left a picture of slivers on the canvas, and behind the pause book the next one may be long in coming.
      surface.render(last+16,shown);guard?.arm();
    },
    /** `view` is what only the page knows: menus, tastes, the heart and the steps of the visitor. */
    render(time:number,view:ViewNow={}){
      // No number at all would stay in fog, lamps and torch for the rest of the night.
      if(!Number.isFinite(time))time=last;
      const clock=now.environmentTime,{elevation}=now,gallery=now.mode==='gallery',far=quality==='low'?0:1,dt=Math.min(.1,Math.max(0,(time-last)/1000)),area=outlook.cell?.kind;
      last=time;shown=view;soft=!!(view.softFlash||view.reducedMotion);waterClock.value=clock/1000;
      syncBankPath();anomalies?.update(clock);ride(clock/1000);
      outlook.look(elevation);hour.step(dt,now.hour,afresh);
      air.step(dt,{area,share:hour.fill,scale:gallery?1:now.fogScale,seconds:clock/1000,omens:now.omens,skyOpen:outlook.skyOpen,atOnce:afresh});afresh=false;
      lamps.step(time,dt,sees,stirring);carryTorch(dt,view);
      machines.update(camera.position,house.reach('wood'),sees,outlook.skyOpen,waterClock.value);leaves.update({eye:camera.position,seconds:clock/1000,reach:house.reach('wood'),sees,still:!!view.reducedMotion,chased:now.danger.state==='chase'});courtFrame.seconds=clock/1000;courtFrame.still=!!view.reducedMotion;courtFrame.moon=now.omens.includes('newmoon')?0:1;court?.update(courtFrame);
      doorLeaves.update(camera.position,house.reach('wood'),sees);scannedProps.update(camera.position);shrubs.update(camera.position);hotelBeds.update(camera.position,!far);elevatorMeshes?.update(camera.position,!gallery);
      figures.update(clock,camera.position,FIGURES_TO[far],echoing(),sees);
      showThings(time,view);
      rite.step(sees,!!view.reducedMotion);signs.step(time,sees);
      passes.allot(time,elevation);lamps.own();
      heights.raise(elevation>=.5);
      try{
        air.float(clock,torch.visible,canvas.height||innerHeight);const shadowsReady=passes.draw(),felt=feel(dt,view);
        if(effects)effects.render(echoing(),{seconds:clock/1000,shadowsReady,mood:felt});
        else{renderer.render(scene,camera);if(echoing())renderEnemyEcho(renderer,scene,camera);}
      }finally{heights.lower();}
      for(const name of guard?.check()??[])console.warn('A shader was built during play: '+name);
    },
    resize(){resizeTargets();camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();},
    dispose(){
      disposed=true;scanLighting.cancel();circusMeshes?.group.removeFromParent();circusMeshes?.cart.removeFromParent();
      for(const part of [machines,leaves,court,hotelBeds,elevatorMeshes,anomalies,circusMeshes,scannedProps,shrubs,lamps,passes,air,rite,signs,halos,mirrorMeshes,noteMeshes,itemMeshes,beadMeshes,hand,relics,effects,environment,surfaces,doorLeaves,figures,casters,torch])part?.dispose();
      const geometries=new Set<THREE.BufferGeometry>();scene.traverse(o=>{if(o instanceof THREE.Mesh)geometries.add(o.geometry);});for(const g of geometries)g.dispose();
      for(const m of [...Object.values(mats),water.material]){if('map'in m)m.map?.dispose();m.dispose();}
      glow.dispose();renderer.dispose();
    },
  };
  return surface;
}
