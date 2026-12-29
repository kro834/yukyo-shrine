import type {MeshStandardMaterial} from 'three';
/** Retain photographed linen microstructure while dyeing its measured albedo.
 * Mean linear luminance of the unmodified 1K source: .39933174.
 * Whatever hangs upright gets its small pleats, hem, seams and patches here: a sine a pixel instead of a thousand vertices a bay. */
export function circusFabric(material:MeshStandardMaterial){
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.customProgramCacheKey=()=>key+'-circus-linen-v4';
 material.onBeforeCompile=(shader,renderer)=>{
  previous.call(material,shader,renderer);
  shader.vertexShader='varying vec3 circusSurface;varying vec2 circusUv;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncircusSurface=(modelMatrix*vec4(position,1.0)).xyz;circusUv=uv;');
  shader.fragmentShader=`varying vec3 circusSurface;varying vec2 circusUv;
float canvasHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float canvasNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(canvasHash(i),canvasHash(i+vec2(1.0,0.0)),f.x),mix(canvasHash(i+vec2(0.0,1.0)),canvasHash(i+vec2(1.0)),f.x),f.y);}
`+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   #ifdef USE_MAP
    vec4 linenSample=texture2D(map,vMapUv);
    float linenY=dot(linenSample.rgb,vec3(.2126,.7152,.0722));
    diffuseColor.rgb*=clamp(linenY/.39933174,.60,1.45);
    diffuseColor.a*=linenSample.a;
   #endif
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float groundDirt=1.0-smoothstep(.05,.85,circusSurface.y);
   vec2 clothMetres=vec2(circusSurface.x+circusSurface.z*.71,circusSurface.y+circusSurface.z*.31);
   float broad=canvasNoise(clothMetres*.19+vec2(3.7,9.1));
   float weather=canvasNoise(clothMetres*.71+vec2(broad,-broad))*.65+broad*.35;
   float drip=canvasNoise(clothMetres*vec2(7.3,.4));
   float tide=1.0-smoothstep(.015,.09,abs(circusSurface.y-(.30+.16*weather)));
   float faded=smoothstep(.48,.78,weather)*.16;
   float dyeLuminance=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dyeLuminance),faded);
   diffuseColor.rgb*=vec3(.91,.90,.87)*(1.0-groundDirt*(.26+.26*drip)-tide*.10+(weather-.5)*.22);
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   {
    vec3 clothOut=transformDirectionByInverseViewMatrix(normal,viewMatrix);
    float hangs=1.0-smoothstep(.45,.80,abs(clothOut.y));vec2 clothFoot=fwidth(circusUv);
    float near=1.0-smoothstep(.004,.030,max(clothFoot.x,clothFoot.y));
    if(hangs>.01){
     // Pleats run together and part again on their way down. Far off they melt into their mean instead of crawling.
     float pleat=circusUv.x*17.0+2.6*canvasNoise(vec2(circusUv.x*1.7+circusSurface.x+circusSurface.z,circusUv.y*.45))+.5*sin(circusUv.y*1.3+circusUv.x*3.0);
     float keep=hangs*(1.0-smoothstep(.7,2.2,fwidth(pleat)));
     vec3 along=normalize(vec3(clothOut.z,0.0,-clothOut.x)+vec3(1e-5,0.0,0.0));
     float fold=sin(pleat),crease=fold*.5+.5;crease*=crease;
     normal=normalize(normal+(viewMatrix*vec4(along,0.0)).xyz*cos(pleat)*(.46+.18*drip)*keep);
     diffuseColor.rgb*=mix(1.0,mix(1.18,.52,crease),keep);
     // The hem is laid double and sewn down.
     float hem=1.0-smoothstep(.105,.112,circusSurface.y),thread=1.0-smoothstep(.004,.008,abs(circusSurface.y-.118));
     diffuseColor.rgb*=1.0-.16*hem*near-.30*thread*step(fract(circusUv.x*32.0),.62)*near;
    }
    // Every few metres somebody has mended it. The bay takes part in the lot, so that no two walls have the same patches.
    vec2 lay=vec2(circusUv.x*.56+.5,circusUv.y*.74),plot=floor(lay),bay=vec2(floor(circusSurface.x*.25+.33),floor(circusSurface.z*.25));
    float lot=canvasHash(plot*vec2(7.0,3.0)+bay*vec2(13.0,29.0)+hangs*5.0);
    if(lot>mix(.955,.88,hangs)&&circusSurface.y>0.0){
     vec2 q=(fract(lay)-.5)/vec2(.56,.74);float lean=(lot-.93)*5.0;q=mat2(cos(lean),-sin(lean),sin(lean),cos(lean))*q;
     vec2 rim=vec2(.17,.14)*(.8+3.0*(lot-.88))-abs(q);float inside=min(rim.x,rim.y),cover=smoothstep(-clothFoot.x,clothFoot.x,inside);
     float stitch=(1.0-smoothstep(.003,.007,abs(inside-.018)))*step(fract((abs(q.x)+abs(q.y))*30.0),.55)*near;
     diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(dyeLuminance),diffuseColor.rgb,.55)*(fract(lot*97.0)<.5?.66:1.36),cover*.8);
     diffuseColor.rgb*=1.0-.5*stitch;
    }
   }
  `);
 };
}
