import type {MeshStandardMaterial} from 'three';
export type SurfaceFinish='paper'|'plaster'|'tatami'|'lacquer'|'stone'|'tile'|'wood';
/** Metre-scale detail. Local fibres follow moving doors; only actual ground-level walls get damp hems. */
export function agedFinish(material:MeshStandardMaterial,kind:SurfaceFinish){
 const previous=material.onBeforeCompile,previousKey=material.customProgramCacheKey();
 material.customProgramCacheKey=()=> 'aged-interior-v6-'+kind+'-'+previousKey;
 material.onBeforeCompile=(shader,renderer)=>{
  previous.call(material,shader,renderer);
  shader.vertexShader='varying vec3 agedPosition;\nvarying vec3 agedSurfaceNormal;\nvarying float agedWorldY;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nagedPosition=transformed;agedSurfaceNormal=objectNormal;agedWorldY=(modelMatrix*vec4(transformed,1.0)).y;');
  shader.fragmentShader=`varying vec3 agedPosition;
varying vec3 agedSurfaceNormal;
varying float agedWorldY;
float agedHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float agedNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(agedHash(i),agedHash(i+vec2(1.0,0.0)),f.x),mix(agedHash(i+vec2(0.0,1.0)),agedHash(i+vec2(1.0)),f.x),f.y);}
vec2 agedNoiseGradient(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.0-2.0*f),du=6.0*f*(1.0-f);float v0=agedHash(i),v1=agedHash(i+vec2(1.0,0.0)),v2=agedHash(i+vec2(0.0,1.0)),v3=agedHash(i+vec2(1.0));return vec2(mix(v1-v0,v3-v2,u.y)*du.x,mix(v2-v0,v3-v1,u.x)*du.y);}
float agedVisibility(vec2 p){return 1.0-smoothstep(.15,.5,max(fwidth(p.x),fwidth(p.y)));}
float agedFilteredNoise(vec2 p){return mix(.5,agedNoise(p),agedVisibility(p));}
float agedWave(float cycles){return sin(6.2831853*cycles)*(1.0-smoothstep(.15,.5,fwidth(cycles)));}
`+shader.fragmentShader;
  const finishes:Record<SurfaceFinish,string>={
   tatami:`float reed=agedWave(agedSurface.x*330.0),binding=agedWave(agedSurface.y*38.0);
     diffuseColor.rgb*=.99+.024*reed+.006*binding+.035*(agedMacro-.5);
     agedRoughnessDelta=.018*reed+.025*(agedMacro-.5);agedGradient=vec2(.00016*330.0*6.2831853*cos(agedSurface.x*330.0*6.2831853)*(1.0-smoothstep(.15,.5,fwidth(agedSurface.x*330.0))),.00004*38.0*6.2831853*cos(agedSurface.y*38.0*6.2831853)*(1.0-smoothstep(.15,.5,fwidth(agedSurface.y*38.0))));`,
   paper:`float fibre=agedFilteredNoise(agedSurface*vec2(280.0,22.0))-.5,crossFibre=agedFilteredNoise(agedSurface*vec2(31.0,210.0))-.5;
     diffuseColor.rgb*=.98+.05*(agedMacro-.5)+.045*fibre+.018*crossFibre;
     agedRoughnessDelta=.035*fibre+.025*(agedMacro-.5);agedGradient=.0003*vec2(280.0,22.0)*agedNoiseGradient(agedSurface*vec2(280.0,22.0))*agedVisibility(agedSurface*vec2(280.0,22.0))+.00015*vec2(31.0,210.0)*agedNoiseGradient(agedSurface*vec2(31.0,210.0))*agedVisibility(agedSurface*vec2(31.0,210.0));`,
   plaster:`diffuseColor.rgb*=.98+.045*(agedMacro-.5);agedRoughnessDelta=.025*(agedMacro-.5);`,
   lacquer:`float wear=smoothstep(.54,.79,.6*agedNoise(agedSurface*2.8)+.4*agedMacro);
     float scratches=smoothstep(.65,.83,agedFilteredNoise(agedSurface*vec2(420.0,8.0)));
     diffuseColor.rgb*=1.0-.10*wear-.025*scratches;agedRoughnessDelta=.24*wear+.045*scratches;`,
   stone:`float wet=smoothstep(.48,.8,agedNoise(agedSurface*.43))*(1.0-smoothstep(.14,1.4,max(agedWorldY,0.0)));
     diffuseColor.rgb*=1.0-.2*wet;agedRoughnessDelta=-.38*wet;`,
   wood:`float wear=agedNoise(agedSurface*.37);diffuseColor.rgb*=.97+.065*(wear-.5);agedRoughnessDelta=.07*(wear-.5);`,
   // The glaze of an old bath: hand-set squares that catch the lamp each a little differently, indigo up to the hip, with
   // joints whose share of a pixel is worked out, so that they grow faint with distance instead of breaking into dashes. Dishes and jars wear the same glaze without joints.
   tile:`vec2 tileUV=agedSurface*6.6667,tileCell=floor(tileUV),tileWide=fwidth(tileUV),tileDrawn=max(vec2(.05),tileWide);
     vec2 tileEdge=1.0-abs(fract(tileUV)*2.0-1.0),tileLine=(1.0-smoothstep(tileDrawn-tileWide,tileDrawn+tileWide,tileEdge))*.05/tileDrawn;
     float tileFlat=step(.985,max(agedN.y,max(agedN.x,agedN.z))),seam=max(tileLine.x,tileLine.y)*tileFlat,tileNear=agedVisibility(tileUV),tileOne=mix(.5,agedHash(tileCell+7.13),tileNear),tileLost=step(.988,tileOne)*tileNear*tileFlat;
     float tileWall=1.0-smoothstep(.2,.65,agedN.y),tileHip=tileFlat*tileWall*(1.0-smoothstep(1.095,1.1,agedWorldY));
     float tileRun=tileWall*smoothstep(.55,.95,agedNoise(vec2(agedSurface.x*5.0,agedSurface.y*.35)))*smoothstep(.45,.75,agedMacro);
     diffuseColor.rgb*=mix(vec3(1.0),vec3(.13,.21,.26),tileHip)*(.86+.24*tileOne);
     diffuseColor.rgb*=1.0-tileRun*vec3(.30,.38,.44);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.058,.052),max(seam*.85,tileLost));
     agedRoughnessDelta=.55*max(seam,tileLost)+.12*tileRun+.08*(tileOne-.5);agedGradient=tileNear*(1.0-tileLost)*.05*(vec2(tileOne,agedHash(tileCell+3.7))-.5);`,
  };
  const common=`vec3 agedN=abs(normalize(agedSurfaceNormal));
    vec2 agedSurface=agedN.y>max(agedN.x,agedN.z)?agedPosition.xz:agedN.x>agedN.z?agedPosition.zy:agedPosition.xy;
    float agedMacro=agedNoise(agedSurface*.8),agedRoughnessDelta=0.0;vec2 agedGradient=vec2(0.0);
    ${finishes[kind]}
    float vertical=1.0-smoothstep(.2,.65,agedN.y);
    float damp=vertical*(1.0-smoothstep(.12,1.05,max(agedWorldY,0.0)))*smoothstep(.25,.8,agedNoise(agedSurface*.7));
    diffuseColor.rgb*=1.0-.13*damp;agedRoughnessDelta-=.04*damp;
    ${['wood','plaster'].includes(kind)?`float wallAlong=agedN.x>agedN.z?agedPosition.z:agedPosition.x;
    float moistureHeight=.15+.40*agedNoise(vec2(wallAlong*1.15,13.7))+.09*agedNoise(vec2(wallAlong*8.3,7.1));
    float groundMask=vertical*(1.0-smoothstep(1.0,1.1,agedWorldY))*step(-.02,agedWorldY);
    float moisture=groundMask*(1.0-smoothstep(moistureHeight-.06,moistureHeight+.10,agedWorldY));
    float tideDistance=(agedWorldY-moistureHeight)/.025;float tide=groundMask*exp(-tideDistance*tideDistance)*.08;
    diffuseColor.rgb*=mix(vec3(1.0),vec3(.72,.74,.70),moisture);diffuseColor.rgb*=1.0-tide;agedRoughnessDelta-=.07*moisture;`:''}`;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+common);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+agedRoughnessDelta,.08,1.0);');
  if(['tatami','paper','tile'].includes(kind))shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 agedDx=dFdx(-vViewPosition),agedDy=dFdy(-vViewPosition),agedR1=cross(agedDy,normal),agedR2=cross(normal,agedDx);
    float agedDet=dot(agedDx,agedR1),agedReliefDx=dot(agedGradient,dFdx(agedSurface)),agedReliefDy=dot(agedGradient,dFdy(agedSurface));
    if(abs(agedDet)>1e-12)normal=normalize(abs(agedDet)*normal-sign(agedDet)*(agedReliefDx*agedR1+agedReliefDy*agedR2));`);
 };
}


