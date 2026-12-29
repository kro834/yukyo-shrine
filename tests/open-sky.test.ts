import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {CLOUD_DIM,MOON,OpenSky,skyNoise,skyTexture} from '../app/open-sky.ts';import {skyNoise as light} from '../app/sky-noise.ts';import {STAGES,type StageId} from '../app/stage-profile.ts';import {createBurstFan,FAN} from '../app/burst-fan.ts';
const noise=skyNoise(),fog=new THREE.Color('#0D121C');
test('the noise is the same on every call, fills its range and closes without a seam',()=>{
 assert.equal(light,skyNoise);assert.equal(noise.length,256*256*4);assert.deepEqual(skyNoise(),noise);
 for(let c=0;c<4;c++){
  let low=255,high=0,inner=0,seam=0;const at=(x:number,y:number)=>noise[((y&255)*256+(x&255))*4+c];
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){low=Math.min(low,at(x,y));high=Math.max(high,at(x,y));if(x<255)inner=Math.max(inner,Math.abs(at(x+1,y)-at(x,y)));}
  for(let k=0;k<256;k++)seam=Math.max(seam,Math.abs(at(255,k)-at(256,k)),Math.abs(at(k,255)-at(k,256)));
  assert.equal(low,0);assert.equal(high,255);assert.ok(seam<=inner*1.25,`channel ${c}: ${seam} across the seam, ${inner} within`);
 }
});
test('the moon shines where there is sky, never under a roof and never at a new moon',()=>{
 const roofed=new Set<StageId>(['abyss','orchestra','ultrareal']),texture=skyTexture(noise),strength:Partial<Record<StageId,number>>={shrine:.6,outer:.9,mountain:.9,parallel:.6,error:.15,circus:.5};
 for(const stage of Object.keys(STAGES) as StageId[]){
  const sky=new OpenSky({noise:texture,stage});let low=Infinity,high=-Infinity;
  for(let t=0;t<20000;t+=97){sky.update(t,fog,{newmoon:false,visible:true});low=Math.min(low,sky.moon.intensity);high=Math.max(high,sky.moon.intensity);}
  if(roofed.has(stage)){assert.equal(high,0,stage);assert.equal(sky.mesh.visible,false,stage);}
  else{const full=strength[stage]!;assert.ok(high<=full+1e-9&&high>full*.9,stage+' '+high);assert.ok(low>=full*(1-CLOUD_DIM)-1e-9&&low<full*.8,stage+' '+low);assert.equal(sky.mesh.visible,true);}
  sky.update(5,fog,{newmoon:true,visible:true});assert.equal(sky.moon.intensity,0,stage+' new moon');
  sky.update(5,fog,{newmoon:false,visible:false});assert.equal(sky.mesh.visible,false);
  assert.ok(sky.moon.direction.distanceTo(MOON)<1e-9);sky.dispose();
 }
});
test('the dome stays behind everything, costs less on Low and repeats without a jump',()=>{
 const sky=new OpenSky({noise:skyTexture(noise),stage:'outer'}),m=sky.mesh.material;
 assert.match(m.vertexShader,/1\.0,1\.0\);\}$/);assert.equal(m.depthWrite,false);assert.equal(m.transparent,false);assert.ok(sky.mesh.renderOrder>100);assert.equal(sky.mesh.geometry.getAttribute('position').count,3);
 sky.configure('low');assert.equal(m.defines!.SKY_FULL,0);sky.configure('ultra');assert.equal(m.defines!.SKY_FULL,1);
 sky.update(3,fog,{newmoon:false,visible:true});const early=sky.moon.intensity;sky.update(20003,fog,{newmoon:false,visible:true});assert.ok(Math.abs(sky.moon.intensity-early)<1e-6);
 for(const speed of [.0011,.0004,.0017,.0006])assert.ok(Math.abs(speed*20000-Math.round(speed*20000))<1e-9,'whole tiles');
 for(const bad of [NaN,Infinity,-5]){sky.update(bad,fog,{newmoon:false,visible:true});assert.ok(Number.isFinite(sky.moon.intensity));}
});
test('the flash lies on the floor ahead, 120° wide and ten metres deep, and is gone after .35 s',()=>{
 const scene=new THREE.Scene(),fan=createBurstFan(scene),mesh=scene.getObjectByName('burst-fan') as THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>,light=()=>mesh.material.uniforms.light.value as number;
 assert.equal(mesh.visible,false);const yaw=.7,origin=new THREE.Vector3(3,1.6,-4);fan.fire(origin,yaw,2.4,10,false);assert.equal(mesh.visible,true);assert.ok(Math.abs(light()-FAN.opacity)<1e-9);
 mesh.updateMatrixWorld();const p=mesh.geometry.getAttribute('position'),v=new THREE.Vector3(),ahead=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));let reach=0,widest=0;
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);assert.ok(Math.abs(v.y-2.435)<1e-6);v.sub(origin).setY(0);const d=v.length();reach=Math.max(reach,d);if(d>1)widest=Math.max(widest,v.angleTo(ahead));}
 assert.ok(Math.abs(reach-10)<1e-4&&Math.abs(widest-Math.PI/3)<1e-4,`${reach} ${widest}`);
 fan.update(9.99);assert.equal(mesh.visible,true,'a clock one frame behind');fan.update(10.1);const later=light();assert.ok(later>0&&later<FAN.opacity);fan.update(10.36);assert.equal(mesh.visible,false);
 fan.fire(origin,yaw,0,20,true);assert.ok(light()<FAN.opacity*.6);fan.dispose();assert.equal(scene.children.length,0);
});
test('the moonlight dims with the very clouds of the picture, and a new moon leaves more stars',()=>{
 const sky=new OpenSky({noise:skyTexture(noise),stage:'outer'}),shader=sky.mesh.material.fragmentShader,layers=[...shader.matchAll(/texture2D\(cloud,uv\*([.\d]+)([+-])clock\*vec2\(([-.\d]+),([-.\d]+)\)\)\.([rg])\*([.\d]+)/g)].slice(0,2).map(m=>({scale:+m[1],x:+(m[2]+'1')*+m[3],z:+(m[2]+'1')*+m[4],channel:m[5]==='r'?0:1,share:+m[6]}));assert.equal(layers.length,2);
 const texel=(x:number,y:number,c:number)=>noise[((y&255)*256+(x&255))*4+c]/255,read=(u:number,v:number,c:number)=>{const x=u*256-.5,y=v*256-.5,i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;return (texel(i,j,c)*(1-a)+texel(i+1,j,c)*a)*(1-b)+(texel(i,j+1,c)*(1-a)+texel(i+1,j+1,c)*a)*b;};
 const X=MOON.x/(MOON.y+.16),Z=MOON.z/(MOON.y+.16);
 for(const t of [0,333,4711,15000]){sky.update(t,fog,{newmoon:false,visible:true});const n=layers.reduce((sum,l)=>sum+l.share*read(X*l.scale+t*l.x,Z*l.scale+t*l.z,l.channel),0),k=Math.max(0,Math.min(1,(n-.44)/.28));assert.ok(Math.abs(sky.moon.intensity-.9*(1-CLOUD_DIM*k*k*(3-2*k)))<1e-6,`${t}`);}
 for(const l of layers)for(const v of [l.x,l.z])assert.ok(Math.abs(v*20000-Math.round(v*20000))<1e-9,'whole tiles when the clock starts over');
 const u=sky.mesh.material.uniforms,stars=u.stars.value;sky.update(5,fog,{newmoon:true,visible:true});assert.ok(Math.abs(u.stars.value/stars-1.6)<1e-9);assert.equal(u.moonAt.value.w,0);
});
test('the flash lights the boards instead of veiling them, and never marks the floor as a lamp',()=>{
 const scene=new THREE.Scene(),fan=createBurstFan(scene),m=(scene.getObjectByName('burst-fan') as THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>).material;
 assert.equal(m.blendDst,THREE.SrcAlphaFactor,'what lies there is multiplied');assert.equal(m.blendSrcAlpha,THREE.ZeroFactor);assert.equal(m.blendDstAlpha,THREE.OneFactor,'alpha is the lamp tag of the picture');
 const [direct,film]=m.fragmentShader.split('#else').map(part=>part.match(/gl_FragColor=vec4\([^;]*,(1\.0(?:\+[\d.]+\*a)?)\);/)![1]);assert.equal(direct,'1.0','eight bits keep the floor as it is');assert.match(film,/\+/);fan.dispose();
});
