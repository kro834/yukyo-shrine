import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {finiteFixture} from '../finite-fixture.ts';
import {floorMirrorUniforms} from '../floor-mirror.ts';
import {lampFieldFinish,lampFieldUniforms} from '../lamp-field-finish.ts';
import {PerformanceBudget} from '../performance-budget.ts';
import type {GroundHeight} from '../relief.ts';
import {SPAWN} from '../shrine-layout.ts';
import {stageLook} from '../stage-look.ts';
import type {StageId} from '../stage-profile.ts';

/** The lamp map holds three storeys; the height of the land lies in the layer after them. */
const GROUND_LAYER=3;
/** `?cull=off&mirror=off&air=off&glow=off`: a report about load or a hole in the picture can leave out one part at a time. */
export type Part='cull'|'mirror'|'air'|'glow';
export const leftOut=(part:Part)=>typeof location!=='undefined'&&new URLSearchParams(location.search).get(part)==='off';
/** The canvas, its budget and the empty scene. `offline` marks a renderer that a test brought along: it draws nothing and
 * fetches no pictures. */
export function openStage(canvas:HTMLCanvasElement,rendererOverride:THREE.WebGLRenderer|undefined,stage:StageId,began?:(renderer:THREE.WebGLRenderer)=>void){
  const look=stageLook(stage),hotel=stage==='ultrareal',mountain=stage==='mountain',offline=!!rendererOverride;
  const device=typeof navigator!=='undefined'?navigator as Navigator&{deviceMemory?:number}:undefined;
  const budget=new PerformanceBudget({touch:(device?.maxTouchPoints??0)>1||/Android|iPhone|iPad/i.test(device?.userAgent??''),cores:device?.hardwareConcurrency,memory:device?.deviceMemory});
  const renderer=rendererOverride??new THREE.WebGLRenderer({canvas,antialias:false,stencil:false,powerPreference:'high-performance'});
  began?.(renderer);renderer.setPixelRatio(budget.pixelRatio('medium',innerWidth,innerHeight,devicePixelRatio));renderer.setSize(innerWidth,innerHeight);
  // The same film curve that the frame pipeline develops with, for the rare device that has to draw straight to the screen.
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.AgXToneMapping;renderer.shadowMap.type=THREE.PCFShadowMap;
  const scene=new THREE.Scene();scene.background=new THREE.Color(look.fog);scene.fog=new THREE.FogExp2(look.fog,look.density);
  const camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,.08,mountain?350:180);camera.position.set(SPAWN.x,1.68,SPAWN.z);camera.rotation.order='YXZ';
  let environment:THREE.WebGLRenderTarget|undefined;
  if(!offline){const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment();environment=pmrem.fromScene(room,.04);scene.environment=environment.texture;scene.environmentIntensity=look.reflection;room.dispose();pmrem.dispose();}
  const groundLayer=GROUND_LAYER;
  // One lighting model for every lit surface, wherever its material is made.
  const lampUniforms=lampFieldUniforms(),lit=(material:THREE.MeshStandardMaterial)=>{if(hotel)finiteFixture(material);lampFieldFinish(material,lampUniforms,{sag:hotel,lift:groundLayer});};
  return {canvas,stage,look,budget,offline,renderer,scene,camera,environment,lampUniforms,floorUniforms:floorMirrorUniforms(),lit,groundLayer,
    /** The land and what stands on it; known as soon as the place is planned. */
    lift:(()=>0) as GroundHeight,ground:(()=>0) as GroundHeight};
}
export type Stage=ReturnType<typeof openStage>;
