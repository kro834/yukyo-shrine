import * as THREE from 'three';
import {createAirborneDust} from '../airborne-dust.ts';
import {FIRST_SKY,OpenSky,skyTexture} from '../open-sky.ts';
import type {GraphicsQuality} from '../preferences.ts';
import {areaLamp} from '../stage-look.ts';
import type {OmenId} from '../run-omens.ts';
import type {Stage} from './stage.ts';

/** On the lowest quality the air is never thinner than this: it hides where the world ends early. */
const LOW_AIR=.027;
/** Seconds until the colour of another quarter has taken over, and until the hour has thickened the air. */
const COLOUR_TURN=.9,DENSITY_TURN=1.35;
/** How much of a quarter's own lamplight hangs in its air. */
const TINT=.25,TINT_LIGHT=.05;
/** Corridors have the plain air of the place. */
const PLAIN=new Set(['hall','passage']);
/** Light from the sky, the sky itself, fog and dust: everything between the lamps. */
export function createAir({scene,look,stage,camera}:Stage){
  const fill=new THREE.HemisphereLight(look.above,look.below,look.ambient),noise=skyTexture(),sky=new OpenSky({noise,stage}),dust=createAirborneDust(scene);
  scene.add(fill,sky.mesh);
  // A place under a roof has no moon, and a light that never shines would still be paid for by every pixel.
  const moon=sky.moon.intensity>0?new THREE.DirectionalLight(sky.moon.color,sky.moon.intensity):null;
  if(moon){moon.position.copy(sky.moon.direction).multiplyScalar(40);scene.add(moon);}
  const fog=scene.fog as THREE.FogExp2,background=scene.background as THREE.Color,plain=new THREE.Color(look.fog),want=new THREE.Color(),tint=new THREE.Color();
  let base=look.density,thicker=1;
  return {
    configure(quality:GraphicsQuality){base=Math.max(look.density,quality==='low'?LOW_AIR:0);sky.configure(quality);dust.setQuality(quality);},
    /** `share` is what the hour leaves of the fill light, `scale` how much it has thickened the air. */
    step(dt:number,o:{area:string|undefined;share:number;scale:number;seconds:number;omens:readonly OmenId[];skyOpen:boolean;atOnce:boolean}){
      want.copy(plain);if(o.area&&!PLAIN.has(o.area))want.lerp(tint.set(areaLamp(stage,o.area)).multiplyScalar(TINT_LIGHT),TINT);
      const turn=o.atOnce?1:1-Math.exp(-dt/COLOUR_TURN);fog.color.lerp(want,turn);background.copy(fog.color);
      thicker+=(o.scale-thicker)*(o.atOnce?1:1-Math.exp(-dt/DENSITY_TURN));fog.density=base*thicker;
      fill.intensity=look.ambient*o.share;
      sky.update(FIRST_SKY+o.seconds,fog.color,{newmoon:o.omens.includes('newmoon'),visible:o.skyOpen});if(moon)moon.intensity=sky.moon.intensity;
    },
    /** Dust floats around the eye, wherever the picture has lifted it to. */
    float(milliseconds:number,torch:boolean,height:number){dust.update(milliseconds,camera,torch,height);},
    dispose(){sky.dispose();noise.dispose();dust.dispose();},
  };
}
