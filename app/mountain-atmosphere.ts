import type * as THREE from 'three';
import {composeFinish} from './material-finish.ts';
/** Valley fog obscures low terrain while the high ridges remain silhouettes. */
export function mountainAtmosphere(material:THREE.MeshStandardMaterial){
 return composeFinish(material,'mountain-valley-fog-v1',shader=>{
  shader.vertexShader='varying float mountainWorldY;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\n mountainWorldY=(modelMatrix*vec4(transformed,1.)).y;');
  shader.fragmentShader='varying float mountainWorldY;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
   #ifdef USE_FOG
    float valleyDensity=fogDensity*exp(-max(0.,mountainWorldY-cameraPosition.y-3.)*.044);
    float valleyFog=1.-exp(-valleyDensity*valleyDensity*vFogDepth*vFogDepth);
    valleyFog=max(valleyFog,smoothstep(35.,220.,vFogDepth)*.25);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,valleyFog);
   #endif`);
 });
}
