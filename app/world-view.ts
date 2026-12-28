import * as THREE from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createAirborneDust} from './airborne-dust.ts';
import type {CircusRuntime} from './circus-runtime.ts';
import type {HotelElevator} from './hotel-elevator.ts';
import {finiteFixture,finiteSceneFixtures,pendingFixtureFinish} from './finite-fixture.ts';
import {FixtureLighting} from './fixture-lighting.ts';
import {FixtureShadow} from './fixture-shadow.ts';
import {FloorMirror,floorMirrorUniforms,floorSheen} from './floor-mirror.ts';
import {createGoalMeshes} from './goal-mesh.ts';
import {HotelAtmosphere} from './hotel-atmosphere.ts';
import {hotelDoors} from './hotel-doors.ts';
import type {House} from './house/raise.ts';
import {createItemMeshes} from './item-mesh.ts';
import {LampField} from './lamp-field.ts';
import {lampFieldFinish,lampFieldTextures,lampFieldUniforms} from './lamp-field-finish.ts';
import {lampHaloFinish} from './lamp-finish.ts';
import {createMagatamaMeshes} from './magatama-mesh.ts';
import {createMirrorMeshes} from './mirror-mesh.ts';
import {mountainGrade,mountainHeight,mountainRender} from './mountain-terrain.ts';
import {prepareNightSky} from './night-sky.ts';
import {createNoteMeshes} from './note-mesh.ts';
import {OutdoorReflection} from './outdoor-reflection.ts';
import {PerformanceBudget} from './performance-budget.ts';
import type {Placement} from './placement.ts';
import type {Preferences} from './preferences';
import {ScreenMood} from './screen-mood.ts';
import type {createSectorLayout} from './sector-layout.ts';
import {createDoorMeshes,createEnemyMeshes} from './shrine-actors.ts';
import {createEffects,highRange,renderEnemyEcho} from './shrine-effects.ts';
import type {Doors} from './shrine-gameplay.ts';
import {GOAL,type ShrineGoal} from './shrine-goal.ts';
import {SPAWN} from './shrine-layout.ts';
import {heartbeat} from './soundscape.ts';
import {stageGrade} from './stage-grade.ts';
import {stageLook} from './stage-look.ts';
import {STAGES,type StageId} from './stage-profile.ts';
import type {Torch} from './torch.ts';
import {floorBand} from './vertical-layout.ts';
import {warmUp} from './warm-up.ts';
import type {Search,Signals,ViewNow} from './world-contract.ts';
import type {Rules} from './world-rules.ts';
import {createLampSight,createSight} from './world-sight.ts';
import {dressSurfaces} from './world-surfaces.ts';
type Quality=Preferences['quality'];
/** The canvas, its budget and the empty scene. `offline` marks a renderer that a test brought along: it draws nothing and fetches no pictures. */
export function openStage(canvas:HTMLCanvasElement,rendererOverride:THREE.WebGLRenderer|undefined,stage:StageId,began?:(renderer:THREE.WebGLRenderer)=>void){
  const look=stageLook(stage),hotel=stage==='ultrareal',offline=!!rendererOverride;
  const device=typeof navigator!=='undefined'?navigator as Navigator&{deviceMemory?:number}:undefined;
  const budget=new PerformanceBudget({touch:(device?.maxTouchPoints??0)>1||/Android|iPhone|iPad/i.test(device?.userAgent??''),cores:device?.hardwareConcurrency,memory:device?.deviceMemory});
  const renderer=rendererOverride??new THREE.WebGLRenderer({canvas,antialias:false,stencil:false,powerPreference:'high-performance'});
  began?.(renderer);renderer.setPixelRatio(budget.pixelRatio('medium',innerWidth,innerHeight,devicePixelRatio));renderer.setSize(innerWidth,innerHeight);
  // A wider highlight shoulder retains pale lacquer, linen and warm lamp colour
  // in the flashlight without raising the dark exposure of the entire scene.
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.AgXToneMapping;renderer.toneMappingExposure=1.1;
  const scene=new THREE.Scene(),backgroundColor=new THREE.Color('#050809');scene.background=backgroundColor;scene.fog=new THREE.FogExp2('#080c0d',.027);
  const camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,.08,stage==='mountain'?350:180);camera.position.set(SPAWN.x,1.68,SPAWN.z);camera.rotation.order='YXZ';
  let environment:THREE.WebGLRenderTarget|undefined;
  if(!offline){const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment();environment=pmrem.fromScene(room,.04);scene.environment=environment.texture;scene.environmentIntensity=look.reflection;room.dispose();pmrem.dispose();}
  scene.add(new THREE.HemisphereLight(look.sky,look.ground,look.ambient));
  const moon=new THREE.DirectionalLight('#8c9aa6',STAGES[stage].moon);moon.position.set(-10,18,5);scene.add(moon);
  // One lighting model for every lit surface, wherever its material is made.
  const lampUniforms=lampFieldUniforms(),lit=(material:THREE.MeshStandardMaterial)=>{if(hotel)finiteFixture(material);lampFieldFinish(material,lampUniforms,hotel);};
  return {canvas,stage,look,budget,offline,renderer,scene,camera,backgroundColor,environment,lampUniforms,lit};
}
export type Stage=ReturnType<typeof openStage>;
const materialsOf=(root:THREE.Object3D)=>{const found=new Set<THREE.Material>();root.traverse(o=>{for(const m of [(o as THREE.Mesh).material??[],(o as THREE.Mesh).customDepthMaterial??[]].flat())found.add(m);});return found;};
/** A soft round glow for the lamps that have a paper shade of their own. */
function lampGlow(){
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;const ctx=canvas.getContext('2d')!;
  const grad=ctx.createRadialGradient(32,32,0,32,32,32);grad.addColorStop(0,'rgba(255,178,78,.36)');grad.addColorStop(.3,'rgba(255,112,31,.10)');grad.addColorStop(1,'rgba(255,100,20,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
  return new THREE.CanvasTexture(canvas);
}
export type ViewSite=Pick<Placement,'enemies'|'beads'|'mirrorPickups'|'notes'|'itemPickups'>&{
  open:Stage;layout:ReturnType<typeof createSectorLayout>;house:House;rules:Rules;doors:Doors;goal:ShrineGoal;torch:Torch;circus?:CircusRuntime;elevator?:HotelElevator;search:Search;signals:Signals};
/** Everything that is seen but decides nothing: bodies, lamps, torch, air, picture. Reads the rules, never changes them. */
export function* raiseView({open,layout,house,rules,doors,goal,torch,circus,elevator,search:_search,signals,enemies,beads,mirrorPickups,notes,itemPickups}:ViewSite){
  const {canvas,stage,look,budget,offline,renderer,scene,camera,backgroundColor,environment,lampUniforms,lit}=open;
  const {mats,waterClock,waterReflection,syncBankPath,water,landforms,field,staticTiles,reach,seen,lamps:lightFixtures,circusMeshes,anomalies,hotelBeds,elevatorMeshes,scannedProps,shrubs}=house;
  const {run,timeStop,mirrors,bells,wards,view:now}=rules;
  const profile=STAGES[stage],stageFog=new THREE.Color(profile.fog),gothic=stage==='orchestra',mountain=stage==='mountain',parallel=stage==='parallel',hotel=stage==='ultrareal',circusStage=stage==='circus';
  const hotelAtmosphere=hotel?new HotelAtmosphere():undefined;
  const floorUniforms=floorMirrorUniforms(),floorMirror=budget.mobile||offline?undefined:new FloorMirror(floorUniforms);
  const doorMeshes=hotel?hotelDoors(scene,doors,mats.parallelPaint,mats.hotelOak,mats.hotelBrass):createDoorMeshes(scene,doors,gothic,parallel||mountain,lit);
  yield 'doors';const enemyMeshes=createEnemyMeshes(scene,enemies,hotel,lit);
  yield 'figures';const goalMeshes=createGoalMeshes(scene,goal);
  const outdoorReflection=landforms&&!budget.mobile&&!offline?new OutdoorReflection(waterReflection,landforms.tilemetadata):undefined;
  const reflectionExcluded=[...staticTiles.filter(c=>c.material==='water').map(c=>c.mesh),water];
  const dustParticles=createAirborneDust(scene);

  // ---- Lamps: every one is baked, the nearest four also cast a live shadow --------------------------------------------
  const fixtureLighting=new FixtureLighting(),fixtureShadow=new FixtureShadow(scene),lampPower=(gothic?3.8:7)*(hotel?.78:1),lampColor=new THREE.Color();
  // The field owns its own copies of the doors: it opens them when their light starts to spill.
  const lampDoors=doors.states.map(d=>({spec:d.spec,progress:0}));
  const lampField=new LampField(createLampSight(stage,layout,lampDoors),lightFixtures.map(f=>{const c=lampColor.set(f.color);return {x:f.position.x,y:f.position.y,z:f.position.z,floor:f.floor,color:[c.r,c.g,c.b] as const,power:lampPower*f.power/7};}),lampDoors,budget.mobile?4:8,look.pale);
  const lampTextures=lampFieldTextures(lampUniforms,lampField,look.lamps);lampUniforms.lampMix.value.z=look.eye;
  yield 'lamps';
  renderer.shadowMap.type=THREE.PCFShadowMap;
  const glowTex=lampGlow(),glowMat=new THREE.PointsMaterial({map:glowTex,color:'#ffffff',size:1.1,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  lampHaloFinish(glowMat);
  const glowGeometry=new THREE.BufferGeometry().setFromPoints(house.shaded);scene.add(new THREE.Points(glowGeometry,glowMat));
  yield 'torch';const beadMeshes=createMagatamaMeshes(scene,beads,glowTex);
  // The fixture's shadow atlas is drawn without the pursuers (the flashlight shadows them), so a figure moving near a
  // lamp never forces that extra scene pass every other frame. The shadow pass runs inside renderer.render, after the
  // frame's render lists are built, so hiding the actors here touches only the fixture's map.
  const shadowPass=renderer.shadowMap as Partial<THREE.WebGLShadowMap>;
  if(typeof shadowPass.render==='function'){const drawShadows=shadowPass.render.bind(renderer.shadowMap);shadowPass.render=(lights,shadowScene,view)=>{const fixture=fixtureShadow.light;
    if(lights.includes(fixture)&&fixture.shadow.needsUpdate){enemyMeshes.withoutActors(()=>drawShadows([fixture],shadowScene,view));lights=lights.filter(l=>l!==fixture);}
    drawShadows(lights,shadowScene,view);};}
  yield 'beadMeshes';const mirrorMeshes=createMirrorMeshes(scene,mirrorPickups),noteMeshes=createNoteMeshes(scene,notes);
  yield 'noteMeshes';const itemMeshes=createItemMeshes(scene,itemPickups,glowTex,mountain?mountainHeight:undefined);
  if(hotelAtmosphere)for(const m of [mats.hotelBulb,mats.hotelLampShade])hotelAtmosphere.finish(m);
  yield 'itemMeshes';const surfaces=dressSurfaces({stage,mats,anisotropy:renderer.capabilities.getMaxAnisotropy(),mobile:budget.mobile,lit,floorUniforms});
  yield 'surfaces';

  // ---- What can be seen from where the visitor stands ------------------------------------------------------------------
  const sight=createSight(stage,layout,doors.states),fieldEye=new THREE.Vector3(NaN,0,0),sees=(x:number,z:number,floor:number)=>!sight||sight.sees(x,z,floor>9?2:floor>4?1:0);
  field.sighted.add(torch.beam.shadow.camera);if(floorMirror)field.sighted.add(floorMirror.camera);
  lit(water.material);floorSheen(water.material,floorUniforms,!budget.mobile);finiteSceneFixtures(scene,lit);
  const scanLighting=pendingFixtureFinish(scannedProps.ready,scene,lit);

  const moods={shop:new THREE.Color('#17100b'),factory:new THREE.Color('#090f14'),bath:new THREE.Color('#0c1715'),cistern:new THREE.Color('#071114'),cave:new THREE.Color('#070d10'),field:new THREE.Color('#17212b'),shrine:new THREE.Color('#100c09')};
  const screenMood=new ScreenMood(),moodTarget=new THREE.Color('#080c0d');
  let effects:ReturnType<typeof createEffects>|undefined,disposed=false;
  let nightSky:THREE.Texture|undefined,nightSkyTarget:THREE.WebGLRenderTarget|undefined,skyRequested=false;
  let selectedQuality:Quality='medium',configuredQuality:Quality|null=null,fieldQuality:Quality|null=null;
  let fogBlend=1,lastRenderTime=0,lastShadowClock=-1,lastLight=-Infinity,lastLightFrame=0;
  signals.burst=hits=>screenMood.flash(hits>0);
  signals.mode=mode=>{fogBlend=1;enemyMeshes.setEnabled(mode!=='gallery');};
  const resizeTargets=()=>{renderer.setPixelRatio(budget.pixelRatio(selectedQuality,innerWidth,innerHeight,devicePixelRatio)*(effects?1:budget.scale));renderer.setSize(innerWidth,innerHeight);effects?.resize();floorMirror?.resize(renderer,selectedQuality==='ultra'?.6:.45);};
  const cellKind=()=>layout.grid.get(Math.round(camera.position.x/4)+','+Math.round(camera.position.z/4))?.kind;
  const echoing=()=>mirrors.active&&now.mode!=='gallery';

  // ---- The parts of one picture, in the order in which `render` runs them ------------------------------------------------
  const drawAir=(area:string|undefined,frameSeconds:number)=>{
    moodTarget.copy(area==='shop'||area==='factory'||area==='bath'||area==='cistern'||area==='cave'||area==='field'?moods[area]:moods.shrine);
    if(stage!=='shrine')moodTarget.lerp(stageFog,.72);
    scene.fog!.color.lerp(moodTarget,.025);backgroundColor.lerp(moodTarget,.025);
    fogBlend+=(now.fogScale-fogBlend)*(1-Math.exp(-frameSeconds/1.35));
    (scene.fog as THREE.FogExp2).density=(stage==='shrine'?(area==='field'?.019:configuredQuality==='low'?.027:.0205):Math.max(profile.density,configuredQuality==='low'?.027:0))*(now.mode==='gallery'?1:fogBlend);
  };
  const chooseTiles=(elevation:number)=>{
    const level=elevation>9.3?2:elevation>4.5?1:0;
    if(!(sight?.look(camera.position.x,camera.position.z,level)||camera.position.x!==fieldEye.x||camera.position.z!==fieldEye.z||fieldQuality!==configuredQuality))return;
    fieldEye.copy(camera.position);fieldQuality=configuredQuality;field.look(sight,house.tile,camera.position.x,camera.position.z,mountain?300:110);
    for(const t of staticTiles)t.mesh.visible=field.visible(t.region,reach(t.material));
  };
  const lightLamps=(time:number,elevation:number)=>{
    if(time-lastLight>220){fixtureLighting.select(camera.position,floorBand(elevation),lightFixtures,now.collision(),4);lastLight=time;}
    const lightDt=lastLightFrame?Math.min(.1,Math.max(0,(time-lastLightFrame)/1000)):.016;fixtureLighting.step(lightDt);lastLightFrame=time;
    if(lampField.follow(doors.states,camera.position,lightDt)&&!offline)lampTextures.update(renderer);
    torch.update(camera,lightDt);
    const from=fixtureShadow.light.position,near=(x:number,z:number)=>Math.hypot(x-from.x,z-from.z)<11,clock=now.environmentTime,clockMoved=clock!==lastShadowClock;lastShadowClock=clock;
    // Pursuers never enter the fixture's shadow atlas (the flashlight shadows them), so their motion does not
    // force a second scene pass every other frame; only doors, devices and bobbing beads refresh it.
    const movingShadow=!!circus&&(circus.snapshot().moving||circus.snapshot().devices.some(d=>d.progress!==d.target))||doors.states.some(d=>d.progress>0&&d.progress<1&&near(d.spec.x,d.spec.z))||clockMoved&&beads.some(b=>!b.collected&&Math.abs(b.floor-from.y)<5&&near(b.position.x,b.position.z))||goal.progress>0&&goal.progress<1&&near(goal.offset.x,GOAL.z+goal.offset.z);
    fixtureShadow.update(fixtureLighting.slots,camera.position,lightDt,time,movingShadow);
    if(gothic)fixtureShadow.light.intensity*=.55;
    if(hotelAtmosphere)fixtureShadow.light.intensity*=hotelAtmosphere.gain(fixtureShadow.light.position);
    const owned=fixtureShadow.owned;lampUniforms.lampOwner.value.set(owned?.position.x??0,owned?.position.y??-99,owned?.position.z??0,fixtureShadow.share);lampUniforms.lampSag.value.set(clock/1000,now.mode==='gallery'?0:1);
  };
  const surface={
    get visibility(){return {field,sight};},
    get lampFixtures(){return lightFixtures.map(f=>({x:f.position.x,y:f.position.y,z:f.position.z,floor:f.floor,color:[1,.5,.2] as const,power:f.power}));},
    lampField:lampUniforms,get frame(){return effects?.pipeline;},floorUniforms,flashlight:torch,
    scannedReady:Promise.all([scanLighting.ready,shrubs.ready,hotelBeds.ready]),
    observeFrame(ms:number,active:boolean){if(!budget.observe(ms,active))return;if(effects)effects.pipeline.adapt(budget.scale,budget.tier);else resizeTargets();},
    configure(p:Preferences){
      rules.setStamina(p.stamina);
      renderer.toneMappingExposure=p.brightness*.88;
      camera.fov=p.fov;camera.updateProjectionMatrix();
      selectedQuality=p.quality;const quality=budget.quality(p.quality);
      if(stage==='outer'){
        if(quality!=='low'&&!nightSky&&!skyRequested&&!offline){skyRequested=true;new HDRLoader().load('/materials/outer/qwantani_moonrise_puresky_1k.hdr',texture=>{if(disposed){texture.dispose();return;}try{nightSkyTarget=prepareNightSky(renderer,texture);nightSky=nightSkyTarget.texture;}finally{texture.dispose();}if(configuredQuality!=='low'){scene.background=nightSky;mats.water.envMap=nightSky;mats.water.envMapIntensity=.018;mats.water.needsUpdate=true;}});}
        scene.background=quality!=='low'&&nightSky?nightSky:backgroundColor;scene.backgroundIntensity=.018;const waterSky=quality!=='low'?nightSky??null:null;if(mats.water.envMap!==waterSky){mats.water.envMap=waterSky;mats.water.needsUpdate=true;}mats.water.envMapIntensity=waterSky?.018:0;
      }
      if(effects)effects.pipeline.film=p.grain!==false;
      if(configuredQuality===quality)return;
      const high=quality==='high'||quality==='ultra';mats.circusRed.sheen=mats.circusIvory.sheen=high?.35:0;
      configuredQuality=seen.quality=quality;dustParticles.setQuality(quality);lastLight=-Infinity;surfaces.setQuality(quality);doorMeshes.setQuality(quality);enemyMeshes.setQuality(quality);scannedProps.setQuality(quality);shrubs.setQuality(quality);
      if(!effects&&!offline&&highRange(renderer)){effects=createEffects(renderer,scene,camera,lampUniforms,budget.mobile);Object.assign(effects.pipeline.look,look);effects.pipeline.grade=stageGrade(stage);effects.pipeline.torch=torch.beam;}
      resizeTargets();
      renderer.shadowMap.enabled=quality!=='low';
      torch.configure(quality,renderer.capabilities.maxTextureSize??4096);fixtureShadow.configure(quality,budget.mobile);camera.fov=p.fov;camera.updateProjectionMatrix();
      water.visible=!circusStage&&!mountain&&!hotel;
      effects?.configure(quality);glowMat.opacity=quality==='low'?.26:.12;
    },
    /** Gets the graphics card ready for the chosen quality. Call after `configure`, before play and after a change of
     * quality; until it settles the first sight of anything new may stall a frame. */
    async prepare(report?:(share:number)=>void){
      if(offline||disposed)return;const quality=configuredQuality;
      const pictures=function*(){for(const m of materialsOf(scene))for(const v of Object.values(m))if((v as THREE.Texture|null)?.isTexture&&(v as THREE.Texture).image&&!(v as THREE.Texture).isRenderTargetTexture)yield v as THREE.Texture;};
      await warmUp({renderer,scene,camera,target:effects?.pipeline.main??null,own:()=>effects?.pipeline.warm(),arrived:Promise.all([surfaces.arrived,scanLighting.ready,shrubs.ready,hotelBeds.ready]),pictures,report,cancelled:()=>disposed||configuredQuality!==quality,
        frame:()=>{
          // Shadow shaders differ for instanced and for perforated bodies; the lamps nearest to the start may shade neither.
          const culled:THREE.Mesh[]=[];scene.traverse(o=>{if(o instanceof THREE.Mesh&&o.castShadow&&o.frustumCulled&&(o instanceof THREE.InstancedMesh||[o.material].flat().some(m=>m.alphaTest>0||m.alphaMap))){o.frustumCulled=false;culled.push(o);}});
          try{torch.rehearse();field.rehearse(()=>enemyMeshes.rehearse(camera,()=>surface.render(lastRenderTime+16)));}finally{for(const o of culled)o.frustumCulled=true;}
        }});
    },
    /** `view` is what the page knows: whether a menu lies over the picture, and when the heart was last heard. */
    render(time:number,view:ViewNow={}){
      const clock=now.environmentTime,elevation=now.elevation,gallery=now.mode==='gallery';
      waterClock.value=clock/1000;dustParticles.update(clock,camera,torch.visible,canvas.height||innerHeight);
      syncBankPath();anomalies?.update(clock);hotelAtmosphere?.update(clock/1000,!gallery);
      if(circus){const status=circus.snapshot();circusMeshes?.update(status,clock/1000,camera.position);if(mountain&&circusMeshes){const cart=circusMeshes.cart,grade=mountainGrade(status.cart.z);cart.rotation.order='YXZ';cart.rotation.x=-Math.atan(grade*Math.cos(status.yaw));cart.rotation.z=-Math.atan(grade*Math.sin(status.yaw));}}
      const area=cellKind(),frameSeconds=Math.min(.1,Math.max(0,(time-lastRenderTime)/1000));lastRenderTime=time;
      drawAir(area,frameSeconds);seen.area=area;chooseTiles(elevation);lightLamps(time,elevation);
      doorMeshes.update(camera.position,configuredQuality==='low'?72:110,sees);
      scannedProps.update(camera.position);shrubs.update(camera.position);hotelBeds.update(camera.position,configuredQuality==='low');elevatorMeshes?.update(camera.position,!gallery);
      enemyMeshes.update(clock,camera.position,configuredQuality==='low'?80:125,echoing(),sees);mirrorMeshes.update(clock);itemMeshes.update(clock,bells,wards);
      beadMeshes.update(clock);noteMeshes.update(clock);goalMeshes.update();
      outdoorReflection?.update(renderer,scene,camera,time,configuredQuality==='ultra'&&area==='field'&&elevation<3,reflectionExcluded);
      const restoreTerrain=mountain?mountainRender(scene,camera,torch.beam):undefined;
      const storey=elevation>9.3?9.6:elevation>4.5?4.8:0,reflected=!!floorMirror&&!!effects&&budget.tier<1&&(configuredQuality==='high'||configuredQuality==='ultra')&&Math.abs(elevation-storey)<1.1;
      try{
        if(mountain)dustParticles.update(clock,camera,torch.visible,canvas.height||innerHeight);
        if(reflected)floorMirror!.render(renderer,scene,camera,storey,1-THREE.MathUtils.smoothstep(Math.abs(elevation-storey),.25,1.1),reflectionExcluded);else floorMirror?.off();
        if(effects){
          const threat=run.snapshot(),beat=view.beatAge??(threat.state==='chase'?time/1000%(60/heartbeat(threat.pressure,true,false)!.bpm):null);
          effects.render(echoing(),{seconds:clock/1000,shadowsReady:reflected,mood:screenMood.step(frameSeconds,{state:view.menu||goal.completed?'quiet':threat.state,gaze:now.danger.gaze,timeStop:timeStop.remaining,gallery,reducedMotion:!!view.reducedMotion,torch:torch.visible,menu:!!view.menu,beatAge:beat})});
        }else{renderer.render(scene,camera);if(echoing())renderEnemyEcho(renderer,scene,camera);}
      }finally{restoreTerrain?.();}
    },
    resize(){resizeTargets();camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();},
    dispose(){
      disposed=true;hotelBeds.dispose();elevatorMeshes?.dispose();anomalies?.dispose();scanLighting.cancel();circusMeshes?.group.removeFromParent();circusMeshes?.dispose();circusMeshes?.cart.removeFromParent();scannedProps.dispose();shrubs.dispose();fixtureShadow.dispose();outdoorReflection?.dispose();nightSkyTarget?.dispose();mirrorMeshes.dispose();noteMeshes.dispose();itemMeshes.dispose();goalMeshes.dispose();beadMeshes.dispose();effects?.dispose();environment?.dispose();surfaces.dispose();
      const geometries=new Set<THREE.BufferGeometry>();scene.traverse(o=>{if(o instanceof THREE.Mesh)geometries.add(o.geometry);});geometries.forEach(g=>g.dispose());
      Object.values(mats).forEach(m=>{if('map'in m)m.map?.dispose();m.dispose();});doorMeshes.dispose(false);enemyMeshes.dispose();floorMirror?.dispose();dustParticles.dispose();water.material.dispose();glowGeometry.dispose();glowMat.dispose();glowTex.dispose();torch.dispose();lampTextures.dispose();renderer.dispose();
    },
  };
  return surface;
}
