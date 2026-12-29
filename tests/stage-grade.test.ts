import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {AGX_GLSL,gradeColor} from '../app/stage-grade.ts';
import {stageLook,type Rgb} from '../app/stage-look.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';
import type {Bead} from '../app/magatama.ts';
import {createMagatamaMeshes} from '../app/magatama-mesh.ts';
import {createRelics} from '../app/relics/relics.ts';
import {DEFAULTS} from '../app/preferences.ts';
import {RANGE_LIMITS} from '../app/view-controls.ts';

const STAGE_IDS=Object.keys(STAGES) as StageId[],USUAL=DEFAULTS.brightness*.88,SETTINGS=[RANGE_LIMITS.brightness.min*.88,USUAL,RANGE_LIMITS.brightness.max*.88];
const linear=(v:number)=>v<=.04045*255?v/255/12.92:((v/255+.055)/1.055)**2.4,luminance=(c:Rgb)=>.2126*linear(c[0])+.7152*linear(c[1])+.0722*linear(c[2]);
/** Brightness of a picture colour on the screen's own scale of 0..255. */
const brightness=(c:Rgb)=>new THREE.Color().setScalar(luminance(c)).convertLinearToSRGB().r*255;
/** CIE L*a*b* (D65). A distance of 2.3 between two colours is just visible. */
const lab=(c:Rgb)=>{
 const [r,g,b]=c.map(linear),f=(t:number)=>t>216/24389?Math.cbrt(t):(24389/27*t+16)/116,x=f((.4124*r+.3576*g+.1805*b)/.9505),y=f(.2126*r+.7152*g+.0722*b),z=f((.0193*r+.1192*g+.9505*b)/1.089);
 return new THREE.Vector3(116*y-16,500*(x-y),200*(y-z));
};

test('every stage has a grade of its own and a complete look, and a look can be adjusted without touching the next world',()=>{
 assert.equal(new Set(STAGE_IDS.map(id=>{const {exposure,contrast,satLo,satHi,shadow,high,vignette}=stageLook(id);return JSON.stringify([exposure,contrast,satLo,satHi,shadow,high,vignette]);})).size,STAGE_IDS.length);
 assert.deepEqual(stageLook('nowhere' as StageId),stageLook('shrine'));
 for(const id of STAGE_IDS){
  const look=stageLook(id),untouched=JSON.stringify(look);assert.deepEqual(Object.keys(look).sort(),Object.keys(stageLook('shrine')).sort());
  for(const [name,v] of Object.entries(look))if(typeof v==='string')assert.match(v,/^#[0-9A-F]{6}$/);else if(Array.isArray(v))assert.ok(v.length===3&&v.every(x=>Math.abs(x)<.05),`${id} ${name}`);else assert.ok(Number.isFinite(v)&&v>=0,`${id} ${name}`);
  assert.ok(look.lamps>0&&look.eye>0&&look.exposure>0&&look.bloom<=1);
  Object.assign(look,{lamps:0,haze:9});look.shadow[0]=look.high[2]=9;assert.equal(JSON.stringify(stageLook(id)),untouched);
 }
});

test('black stays black and more light never makes anything darker, in every stage and at every brightness setting',()=>{
 for(const exposure of SETTINGS)for(const id of STAGE_IDS){
  const grade=stageLook(id);for(const v of gradeColor([0,0,0],exposure,grade))assert.ok(v>=0&&v<.5,`black is ${v.toFixed(2)} of 255 in ${id}`);
  for(const tint of [[1,1,1],[1,.55,.25],[.12,.35,.6],[.6,.1,.12],[1,0,0],[0,1,0],[0,0,1]]){
   let highest=0;
   for(let stop=-14;stop<=4;stop+=.02){
    const shown=gradeColor(tint.map(t=>t*2**stop) as Rgb,exposure,grade),b=brightness(shown);
    assert.ok(shown.every(v=>v>=0&&v<=255));assert.ok(b>highest-.5,`${id}: ${tint.join('/')} at ${stop.toFixed(2)} stops falls from ${highest.toFixed(1)} to ${b.toFixed(1)}`);highest=Math.max(highest,b);
   }
  }
  for(let stop=-8;stop<=0;stop++){const [dim,twice]=[stop,stop+1].map(s=>brightness(gradeColor([2**s,2**s,2**s],exposure,grade)));assert.ok(twice>dim+1,`${id}: twice the light must show, ${dim.toFixed(1)} and ${twice.toFixed(1)}`);}
 }
});

test('an evenly lit grey wall lies in the middle of the range in every stage, tinted but still grey',()=>{
 for(const exposure of SETTINGS)for(const id of STAGE_IDS){const wall=gradeColor([.18,.18,.18],exposure,stageLook(id));assert.ok(Math.min(...wall)>90&&Math.max(...wall)<190&&Math.max(...wall)-Math.min(...wall)<20,`${id} ${wall.map(Math.round).join('/')}`);}
});

test("without a grade the picture is three's own AgX, and the shader is given the very same matrices",()=>{
 const chunk=THREE.ShaderChunk.tonemapping_pars_fragment,numbers=(text:string)=>text.replace(/\s|vec3|mat3/g,'').match(/-?\d+\.\d+/g)!.map(Number);
 const [outOf2020,to2020,inset,outset]=['LINEAR_REC2020_TO_LINEAR_SRGB','LINEAR_SRGB_TO_LINEAR_REC2020','AgXInsetMatrix','AgXOutsetMatrix'].map(name=>new THREE.Matrix3().fromArray(numbers(chunk.split(name+' = ')[1].split(';')[0])));
 const curve=(x:number)=>{const t=THREE.MathUtils.clamp((Math.log2(Math.max(x,1e-10))+12.47393)/16.5,0,1);return (((((15.5*t-40.14)*t+31.96)*t-6.868)*t+.4298)*t+.1191)*t-.00232;},each=(v:THREE.Vector3,f:(x:number)=>number)=>v.set(f(v.x),f(v.y),f(v.z));
 const agx=(c:Rgb,exposure:number)=>{const v=each(each(new THREE.Vector3(...c).multiplyScalar(exposure).applyMatrix3(to2020).applyMatrix3(inset),curve).applyMatrix3(outset),x=>Math.max(0,x)**2.2).applyMatrix3(outOf2020).clampScalar(0,1);return new THREE.Color(v.x,v.y,v.z).convertLinearToSRGB().toArray().map(x=>x*255);};
 for(const exposure of SETTINGS)for(const c of [[0,0,0],[.002,.001,.0005],[.18,.18,.18],[.5,.3,.1],[.05,.2,.6],[0,0,1],[1,0,0],[3,1.5,.6],[30,20,10]] as Rgb[])gradeColor(c,exposure,null).forEach((v,i)=>assert.ok(Math.abs(v-agx(c,exposure)[i])<.01,`${c.join('/')} becomes ${gradeColor(c,exposure,null).join('/')} instead of ${agx(c,exposure).join('/')}`));
 [inset.clone().multiply(to2020),outset,outOf2020].forEach((m,i)=>numbers(AGX_GLSL[i]).forEach((v,k)=>assert.ok(Math.abs(v-m.elements[k])<1e-6,`matrix ${i}, number ${k}: ${v} instead of ${m.elements[k]}`)));
});

/** The numbers behind `text` in a shader, up to its closing bracket: the test follows the stone when it is cut anew. */
const numbersAfter=(source:string,text:string)=>{const at=source.indexOf(text);assert.ok(at>=0,text+' is gone from the shader of the beads');return source.slice(at+text.length).split(')')[0].split(',').map(Number) as Rgb;};
/** What the middle of each bead sends to the eye, by the formulas of its own shader without their noise and highlights. */
function stones(scene:THREE.Scene,colors:readonly string[]){
 const relics=createRelics({stage:'shrine',phone:false,lit(){},offline:true});createMagatamaMeshes(scene,colors.map(color=>({id:color,color,floor:0,collected:false,offered:false,position:{x:0,z:0},home:{x:0,z:0,floor:0}})) as Bead[],relics);
 const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader},first=scene.getObjectByName('magatama-'+colors[0]) as THREE.Mesh;
 (first.material as THREE.Material).onBeforeCompile(shader as never,null as never);const source=shader.fragmentShader,part=(kind:number)=>source.slice(source.indexOf(kind===1?'float swirl=':'float pack='));
 const made=colors.map((color,n)=>{
  const {tone,aux}=(scene.getObjectByName('magatama-'+color) as THREE.Mesh).geometry.attributes,own=[...Array(aux.count).keys()].filter(i=>Math.round(aux.getX(i))===n+1&&aux.getY(i)>0).sort((a,b)=>aux.getY(a)-aux.getY(b)),i=own[Math.floor(own.length*.8)];
  return {base:[tone.getX(i)**2,tone.getY(i)**2,tone.getZ(i)**2] as Rgb,deep:2.3*aux.getY(i)};
 });
 // A dark stretch of the night between two of its lamps lies behind the stone.
 const behind:Rgb=[.13,.14,.155],pass=(kind:number,by:number)=>numbersAfter(part(kind),'vec3 T=exp(-vec3(').map(a=>Math.exp(-a*made[kind-1].deep*by)) as Rgb;
 const blue=pass(1,1.03),red=pass(2,1.6),glow=numbersAfter(part(1),'(1.0-.5*bubbles)+vec3('),ember=numbersAfter(part(2),'mix(vec3('),core=numbersAfter(part(2),'vec3(.20,.020,.007),vec3(');
 relics.dispose();
 return {glow:[blue.map((v,i)=>v*behind[i]*.98+glow[i]*.6),red.map((v,i)=>v*behind[i]*.62+ember[i]*.77),made[2].base.map(v=>v*.070+v*.02)] as Rgb[],
  // Glass keeps little of the light on its skin; gilding throws back half of it from an uneven face.
  skin:[made[0].base.map((v,i)=>v*[.05,.09,.13][i]),core.map(v=>v*.55),made[2].base.map(v=>v*.5)] as Rgb[]};
}

test('blue, red and gold beads keep their colours and lie at least 25 L*a*b* apart in every stage, and 15 at the extreme brightness settings',()=>{
 const colors=['blue','red','gold'] as const,{glow,skin}=stones(new THREE.Scene(),colors);
 const lights:Record<string,Rgb>={'the dark':[0,0,0],'a distant lamp':[.12,.075,.035],'lamp light':[.35,.22,.10],'a lamp close by':[1.05,.66,.30],'the flashlight':[1.2,1.25,1.3],'the flashlight close by':[3,3.1,3.2]};
 for(const id of STAGE_IDS)for(const exposure of SETTINGS)for(const [where,light] of Object.entries(lights)){
  const shown=glow.map((g,k)=>lab(gradeColor(g.map((v,i)=>v+skin[k][i]*light[i]) as Rgb,exposure,stageLook(id)))),hue=shown.map(v=>Math.atan2(v.z,v.y)*180/Math.PI),least=exposure===USUAL?25:15;
  for(const [a,b] of [[0,1],[0,2],[1,2]])assert.ok(shown[a].distanceTo(shown[b])>=least,`${colors[a]} and ${colors[b]} are only ${shown[a].distanceTo(shown[b]).toFixed(1)} apart in ${where} of ${id}`);
  [[-110,-60],[5,45],[60,105]].forEach(([from,to],i)=>assert.ok(hue[i]>from&&hue[i]<to&&Math.hypot(shown[i].y,shown[i].z)>10,`the ${colors[i]} bead has hue ${hue[i].toFixed(0)} in ${where} of ${id}`));
 }
});
