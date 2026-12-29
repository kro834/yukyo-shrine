import * as THREE from 'three';

/** Half of the flash's real angle, and how far it still shows on the floor. */
export const FAN={half:Math.PI/3,reach:10,seconds:.35,opacity:.35,soft:.46};
const RINGS=12,SPOKES=20;
/** The flash as the floor receives it: the visitor sees exactly the ground on which a mask is struck. The mesh stays in the
 * scene, so its shader is ready before the first flash. `ground` gives heights of sloping land. */
export function createBurstFan(scene:THREE.Scene,ground?:(x:number,z:number,floor?:number)=>number):{fire(origin:THREE.Vector3,yaw:number,floor:number,seconds:number,soft:boolean):void;update(seconds:number):void;dispose():void}{
 const place=new Float32Array((RINGS+1)*(SPOKES+1)*3),uv=new Float32Array((RINGS+1)*(SPOKES+1)*2),index:number[]=[];
 for(let i=0,k=0;i<=RINGS;i++)for(let j=0;j<=SPOKES;j++,k++){
  uv[k*2]=j/SPOKES*2-1;uv[k*2+1]=i/RINGS;const r=FAN.reach*(i/RINGS)**1.4,a=uv[k*2]*FAN.half;place[k*3]=Math.sin(a)*r;place[k*3+2]=-Math.cos(a)*r;
  if(i<RINGS&&j<SPOKES){const n=k+SPOKES+1;index.push(k,k+1,n,k+1,n+1,n);}
 }
 const geometry=new THREE.BufferGeometry(),position=new THREE.BufferAttribute(place,3);geometry.setAttribute('position',position);geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));geometry.setIndex(index);
 const material=new THREE.ShaderMaterial({uniforms:{light:{value:0}},transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.SrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
  vertexShader:'varying vec2 fan;varying float far;\nvoid main(){fan=uv;far=length(position.xz);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:`varying vec2 fan;varying float far;uniform float light;
   void main(){
    // Falls off like the lamp it comes from, but the edge of the reach stays legible.
    float side=1.0-smoothstep(.86,1.0,abs(fan.x)),edge=1.0-smoothstep(${(FAN.reach*.93).toFixed(2)},${FAN.reach.toFixed(2)},far),rim=smoothstep(${(FAN.reach*.80).toFixed(2)},${(FAN.reach*.95).toFixed(2)},far);
    float a=light*side*edge*smoothstep(.25,1.1,far)*(.9/(1.0+.16*far*far)+.10+.16*rim);
    // Alpha is the gain on what already lies there: light brings out the grain of the boards, a veil of white buries it.
    // Eight bits cannot hold a gain above one, so there the added light has to do. The picture's own alpha is left alone.
    #ifdef TONE_MAPPING
     gl_FragColor=vec4(vec3(.21,.19,.165)*a,1.0);
    #else
     gl_FragColor=vec4(vec3(.085,.080,.072)*a,1.0+7.0*a);
    #endif
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
 material.name='burst-fan';const mesh=new THREE.Mesh(geometry,material);mesh.name='burst-fan';mesh.visible=false;mesh.renderOrder=3;scene.add(mesh);let fired=-Infinity,power=0;
 return {
  fire(origin,yaw,floor,seconds,soft){
   mesh.position.set(origin.x,floor+.035,origin.z);mesh.rotation.y=yaw;fired=seconds;power=FAN.opacity*(soft?FAN.soft:1);
   if(ground){const base=ground(origin.x,origin.z,floor),c=Math.cos(yaw),s=Math.sin(yaw);for(let k=0;k<position.count;k++){const x=place[k*3],z=place[k*3+2];place[k*3+1]=ground(origin.x+x*c+z*s,origin.z-x*s+z*c,floor)-base;}position.needsUpdate=true;geometry.computeBoundingSphere();}
   material.uniforms.light.value=power;mesh.visible=true;
  },
  update(seconds){if(!mesh.visible)return;const age=(seconds-fired)/FAN.seconds;/* A clock a frame behind the shutter is no reason to skip the flash. */if(!(age>-1&&age<1)){mesh.visible=false;return;}material.uniforms.light.value=power*(1-Math.max(0,age))**2;},
  dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();},
 };
}
