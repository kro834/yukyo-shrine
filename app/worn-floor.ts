import type * as THREE from 'three';
import {composeFinish} from './material-finish.ts';
import {LAMP_NOTES,PARS_END,type LampFieldUniforms} from './lamp-field-finish.ts';
import {WEAR_SPAN} from './lamp-field.ts';

const WORN=new Set(['planks','hotelOak']);
/** Smooth boards never turn into a mirror: below this the grain would vanish from the reflection. */
export const SMOOTHEST_FLOOR=.30;
/** Generations of feet have polished the middle of every corridor, which is where lamplight comes toward the eye. The
 * line follows bends and leads up to doors; it is read from the map, so the material needs the lamp field as well. */
export function wornFloor(material:THREE.MeshStandardMaterial,uniforms:LampFieldUniforms):boolean{
 if(!WORN.has(material.name))return false;
 return composeFinish(material,'worn-floor-v1',shader=>{
  shader.uniforms.lampNotes=uniforms.lampNotes;
  shader.fragmentShader=shader.fragmentShader
   .replace(PARS_END,PARS_END+'\n'+LAMP_NOTES)
   // The last word on roughness, after dirt, polish and water.
   .replace('#include <lights_physical_fragment>',`{
  vec3 wornAt=cameraPosition+(vec4(-vViewPosition,0.0)*viewMatrix).xyz;float wornAbove=wornAt.y-lampGround(wornAt),wornFloorAt=wornAbove-4.8*lampStorey(wornAbove);
  if((vec4(nonPerturbedNormal,0.0)*viewMatrix).y>.72&&abs(wornFloorAt)<.12){
   float off=lampNote(wornAt).r*${WEAR_SPAN.toFixed(1)};
   roughnessFactor=max(${SMOOTHEST_FLOOR.toFixed(2)},roughnessFactor*mix(.62,1.0,smoothstep(.45,1.35,off)));
  }
 }
 #include <lights_physical_fragment>`);
 });
}
