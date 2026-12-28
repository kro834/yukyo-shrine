import * as THREE from 'three';
import {FramePipeline,type FrameView} from './frame-pipeline.ts';
import type {LampFieldUniforms} from './lamp-field-finish.ts';
import type {GraphicsQuality} from './preferences.ts';
/** Draws the figures that only the hand mirror shows, through walls, over whatever is bound. */
export function renderEnemyEcho(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.PerspectiveCamera){
 const background=scene.background,mask=camera.layers.mask,autoClear=renderer.autoClear,shadowUpdate=renderer.shadowMap.autoUpdate;
 scene.background=null;camera.layers.set(1);renderer.autoClear=false;renderer.shadowMap.autoUpdate=false;
 try{renderer.clearDepth();renderer.render(scene,camera);}
 finally{scene.background=background;camera.layers.mask=mask;renderer.autoClear=autoClear;renderer.shadowMap.autoUpdate=shadowUpdate;}
}
/** Whether this device can draw into a high-range picture. The rare one that cannot gets the scene straight on screen. */
export const highRange=(renderer:THREE.WebGLRenderer)=>renderer.extensions?.has('EXT_color_buffer_float')||renderer.extensions?.has('EXT_color_buffer_half_float');
/** The frame as the player sees it. `lift` is the layer of the lamp map with the height of the ground, where it rises. */
export function createEffects(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.PerspectiveCamera,lamps:LampFieldUniforms,mobile=false,lift:number|null=null){
 const pipeline=new FramePipeline(renderer,scene,camera,lamps,mobile,lift),echo=()=>renderEnemyEcho(renderer,scene,camera);
 return {
  pipeline,
  configure(quality:GraphicsQuality){pipeline.configure(quality);},
  resize(){pipeline.resize();},
  render(reveal=false,view:Omit<FrameView,'echo'>={}){pipeline.render({...view,echo:reveal?echo:undefined});},
  dispose(){pipeline.dispose();},
 };
}
