import type * as THREE from 'three';
import {raisePlace} from '../app/shrine-world.ts';
import type {StageId} from '../app/stage-profile.ts';
import type {SearchStep,Signals} from '../app/world-contract.ts';
import type {Position} from '../app/movement.ts';
import {openStage} from '../app/world-view.ts';
/** A canvas and a renderer that draw nothing, and the few things of a page that building asks for. */
export function stagedCanvas(){
  const gradient=()=>({addColorStop(){}}),pen={createRadialGradient:gradient,createLinearGradient:gradient,fillRect(){},drawImage(){},createImageData:(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}};
  const canvas={getContext:()=>pen,style:{},addEventListener(){},removeEventListener(){}};
  Object.assign(globalThis,{innerWidth:1280,innerHeight:720,devicePixelRatio:1,document:{addEventListener(){},removeEventListener(){},createElement:()=>({...canvas}),createElementNS:()=>({...canvas})}});
  const renderer={setPixelRatio(){},setSize(){},shadowMap:{},capabilities:{getMaxAnisotropy:()=>1},dispose(){}};
  return {canvas:canvas as unknown as HTMLCanvasElement,renderer:renderer as unknown as THREE.WebGLRenderer};
}
/** The real place with its furniture, lamps, masks and lanterns, but without rules and picture. */
export function raisedPlace(stage:StageId,seed:number){
  const {canvas,renderer}=stagedCanvas(),work=raisePlace(openStage(canvas,renderer,stage),seed);
  for(;;){const step=work.next();if(step.done)return step.value;}
}
export type RaisedPlace=ReturnType<typeof raisedPlace>;
/** A visitor who can be moved about by hand, and everything that is told to the search about them in one step. */
export function visitor(place:RaisedPlace,position:Position):SearchStep{
  return {dt:.05,liveDt:.05,position:{...position},yaw:0,elevation:0,walls:place.obstacles,torch:false,running:false,move:0,struck:false,finale:false,gallery:false,night:{state:'calm',left:60,phase:0,finale:false,still:false},hearers:2};
}
/** What the picture is told, by lamp and by lantern. */
export type Told={lamps:Map<number,number>;flames:Map<number,number>};
export function listen(signals:Signals):Told{
  const told:Told={lamps:new Map(),flames:new Map()};
  signals.lamp=(id,share)=>{told.lamps.set(id,share);};signals.lantern=(site,light)=>{told.flames.set(site,light.power);};
  return told;
}
