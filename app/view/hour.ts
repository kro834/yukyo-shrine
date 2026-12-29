import type * as THREE from 'three';
import {linear,nightLook,type StageLook} from '../stage-look.ts';
import type {RulesView} from '../world-contract.ts';

/** Seconds in which the light of one hour turns into that of the next. */
const TURN=4;
/** The night does two things to the light of a place: it shifts the colour of all lamps at once, because they were baked
 * with the colour of dusk, and it takes a little from the dark between them. How bright the lamps burn is not said here:
 * that is the common breath of the lamps. */
export function createHour(look:StageLook,tone:THREE.Vector3){
  const dusk=linear(look.lamp),want=tone.clone();let named='',fill=1,wanted=1;
  return {
    /** Share of the hemisphere light that is left. */
    get fill(){return fill;},
    /** `at` once a night begins anew, otherwise eased. */
    step(dt:number,{phase,finale}:RulesView['hour'],atOnce:boolean){
      const name=phase+(finale?'!':'');
      if(name!==named){named=name;const night=nightLook(look,phase,finale),[r,g,b]=linear(night.lamp);want.set(r/dusk[0],g/dusk[1],b/dusk[2]);wanted=night.fill;}
      const share=atOnce?1:1-Math.exp(-dt/TURN);tone.lerp(want,share);fill+=(wanted-fill)*share;
    },
  };
}
