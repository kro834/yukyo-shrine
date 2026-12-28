import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {areaLamp,linear,nightLook,stageLook,type Rgb} from '../app/stage-look.ts';
import {gradeColor} from '../app/stage-grade.ts';
import {TONES,materialTone} from '../app/material-tone.ts';
import {sparesTag,surfaceTag} from '../app/surface-tag.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';

const stages=Object.keys(STAGES) as StageId[],HEX=/^#[0-9A-F]{6}$/;
const hue=([r,g,b]:Rgb)=>{const top=Math.max(r,g,b),low=Math.min(r,g,b),d=top-low;if(d<1e-9)return null;const h=top===r?(g-b)/d:top===g?2+(b-r)/d:4+(r-g)/d;return (h*60+360)%360;};
const times=(a:Rgb,b:Rgb)=>a.map((v,i)=>v*b[i]) as Rgb;

test('every stage has a complete and plausible entry of its own',()=>{
 const seen=new Set<string>();
 for(const stage of stages){
  const l=stageLook(stage);
  for(const key of ['lamp','above','below','fog','accent'] as const)assert.match(l[key],HEX,`${stage}.${key}`);
  for(const [key,v] of Object.entries(l))if(typeof v==='number')assert.ok(Number.isFinite(v)&&v>=0,`${stage}.${key}`);
  for(const tint of [l.shadow,l.high])assert.ok(tint.length===3&&tint.every(v=>Math.abs(v)<.05),stage+' tint');
  assert.ok(l.satLo<=l.satHi&&l.contrast>=1&&l.exposure>.5&&l.exposure<2.5&&l.bloom<.3,stage);
  seen.add(l.lamp+l.above+l.fog);
 }
 assert.equal(seen.size,stages.length,'no two places share lamp, sky and fog');
 stageLook('shrine').shadow[0]=9;assert.ok(stageLook('shrine').shadow[0]<1,'the table is not handed out');
});
test('neither fill nor lamp turns plaster or timber green',()=>{
 for(const stage of stages){
  const l=stageLook(stage);
  for(const [name,[tint]] of Object.entries(TONES[stage]))for(const light of [l.above,l.below,l.lamp]){
   const h=hue(times(linear(light),linear(tint)));assert.ok(h===null||h<95||h>170,`${stage} ${name} under ${light}: ${h?.toFixed(0)}`);
  }
 }
});
test('plaster and timber are no longer one orange-brown',()=>{
 // Mean of the two photographs in linear light, blue as the unit: equally dark, equally orange.
 const photo={plaster:[.170,.103,.045],wood:[.188,.098,.041]} as Record<string,Rgb>,Y=[.2126,.7152,.0722],light=(c:Rgb)=>c.reduce((a,v,i)=>a+v*Y[i],0);
 const paint=(stage:StageId,name:string)=>{const [tint,grey,lift=1]=TONES[stage][name],c=photo[name],l=light(c);return times(c.map(v=>lift*(v+(l-v)*grey)) as Rgb,linear(tint));};
 for(const stage of stages)if(TONES[stage].plaster&&TONES[stage].wood){
  const wall=paint(stage,'plaster'),beam=paint(stage,'wood');assert.ok(light(wall)>light(beam)*1.8,stage+': walls are lighter than beams');assert.ok(beam[0]/beam[2]>wall[0]/wall[2]*1.2,stage+': and beams are warmer');
  for(const c of [wall,beam])for(const from of ['above','lamp'] as const){const h=hue(times(c,linear(stageLook(stage)[from])));assert.ok(h===null||h<95||h>170,`${stage} ${from} ${h?.toFixed(0)}`);}
 }
});
test('a grey ramp never falls and black stays black in every grade',()=>{
 for(const stage of stages){
  const s=stageLook(stage);assert.ok(Math.max(...gradeColor([0,0,0],1.012,s))<=3.5,stage);
  let last=-1;for(let i=0;i<=64;i++){const v=2**(-12+i*.25),l=gradeColor([v,v,v],1.012,s).reduce((a,b)=>a+b)/3;assert.ok(l>=last-.05,`${stage} falls at ${v}`);last=l;}
 }
});
test("without a grade the twin is three's own AgX",()=>{
 // AgXToneMapping of three r185, transcribed column by column from tonemapping_pars_fragment.
 const col=(m:number[][],v:number[])=>[0,1,2].map(r=>m[0][r]*v[0]+m[1][r]*v[1]+m[2][r]*v[2]),chunk=THREE.ShaderChunk.tonemapping_pars_fragment,from=chunk.indexOf('LINEAR_SRGB_TO_LINEAR_REC2020');
 const matrix=(name:string)=>{const at=chunk.indexOf(name+' = mat3(');assert.ok(at>0&&from>0,name);const body=chunk.slice(at+name.length+8,chunk.indexOf(');',at)),n=[...body.replace(/vec3/g,'').replace(/- +/g,'-').matchAll(/-?\d*\.?\d+(?:e-?\d+)?/g)].map(m=>+m[0]);assert.equal(n.length,9,name);return [n.slice(0,3),n.slice(3,6),n.slice(6,9)];};
 const to=matrix('LINEAR_SRGB_TO_LINEAR_REC2020'),back=matrix('LINEAR_REC2020_TO_LINEAR_SRGB'),inset=matrix('AgXInsetMatrix'),outset=matrix('AgXOutsetMatrix');
 const three=(c:Rgb,exposure:number)=>{
  let v=col(inset,col(to,c.map(x=>x*exposure))).map(x=>{const t=Math.min(1,Math.max(0,(Math.log2(Math.max(x,1e-10))+12.47393)/16.5)),a=t*t,b=a*a;return 15.5*b*a-40.14*b*t+31.96*b-6.868*a*t+.4298*a+.1191*t-.00232;});
  v=col(back,col(outset,v).map(x=>Math.max(0,x)**2.2)).map(x=>Math.min(1,Math.max(0,x)));return v.map(x=>255*(x<=.0031308?x*12.92:1.055*x**(1/2.4)-.055));
 };
 for(const c of [[0,0,0],[.18,.18,.18],[1,1,1],[4,4,4],[.4,.2,.05],[.02,.05,.2],[8,3,.5]] as Rgb[]){const a=gradeColor(c,1.012,null),b=three(c,1.012);a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<=.5,`${c}: ${v} against ${b[i]}`));}
});
test('quarters colour the lamps of a place without taking its own light away',()=>{
 assert.equal(areaLamp('shrine','hall'),stageLook('shrine').lamp);assert.notEqual(areaLamp('shrine','bath'),stageLook('shrine').lamp);
 for(const stage of stages)for(const kind of ['hall','toString','constructor','unknown'])assert.equal(areaLamp(stage,kind),stageLook(stage).lamp);
 for(const kind of ['factory','bath','cistern','shop','cave','yokocho'])assert.equal(new Set(stages.map(s=>areaLamp(s,kind))).size,stages.length,kind);
});
test('the night cools the lamps, the finale carries the accent',()=>{
 for(const stage of stages){
  const l=stageLook(stage),warmth=(h:string)=>{const [r,,b]=linear(h);return r/b;};
  assert.deepEqual(nightLook(l,0,false),{lamp:l.lamp,gain:1,fill:1});
  assert.ok(warmth(nightLook(l,1,false).lamp)>warmth(l.lamp),stage+' burns lower at midnight');assert.ok(warmth(nightLook(l,2,false).lamp)<warmth(l.lamp),stage);
  assert.deepEqual(nightLook(l,0,true),nightLook(l,2,true),'the finale looks the same whenever it comes');
  for(const n of [nightLook(l,1,false),nightLook(l,2,false),nightLook(l,2,true)])assert.ok(HEX.test(n.lamp)&&n.gain>.8&&n.gain<=1&&n.fill>.9&&n.fill<=1);
 }
});

type Shader={uniforms:Record<string,{value:unknown}>;vertexShader:string;fragmentShader:string};
const build=(m:THREE.MeshStandardMaterial)=>{const s:Shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};m.onBeforeCompile(s as never,null as never);return s;};
const expand=(s:string):string=>s.replace(/^[ \t]*#include +<([\w\d./]+)>/gm,(_,n)=>expand((THREE.ShaderChunk as Record<string,string>)[n]));
test('the tone follows the photograph, replaces the paint and is applied once',()=>{
 const a=new THREE.MeshStandardMaterial({color:'#ff0000'}),b=new THREE.MeshStandardMaterial();
 assert.equal(materialTone(a,'shrine','plaster'),true);assert.equal(materialTone(a,'shrine','plaster'),false);assert.equal(materialTone(b,'shrine','wood'),true);
 assert.equal(a.customProgramCacheKey(),b.customProgramCacheKey(),'toned surfaces share a program');
 const f=expand(build(a).fragmentShader),at=f.indexOf('surfaceTone.w');
 assert.equal(f.split('surfaceTone.w').length,2);assert.ok(f.indexOf('texture2D( map')<at&&at<f.indexOf('float roughnessFactor'));assert.notDeepEqual(build(a).uniforms.surfaceTone.value,build(b).uniforms.surfaceTone.value);
 const c=new THREE.MeshStandardMaterial(),before=c.onBeforeCompile;for(const name of ['','gold','toString'])assert.equal(materialTone(c,'shrine',name),false);assert.equal(c.onBeforeCompile,before);
});
test('the lamp tag reads what it needs after it exists, and nothing later rewrites alpha',()=>{
 for(const lib of [THREE.ShaderLib.standard,THREE.ShaderLib.physical]){
  const m=new THREE.MeshStandardMaterial();assert.equal(surfaceTag(m),true);const s:Shader={uniforms:{},vertexShader:'',fragmentShader:lib.fragmentShader};m.onBeforeCompile(s as never,null as never);
  const f=expand(s.fragmentShader),at=f.indexOf('gl_FragColor.a=1.0+surfaceLampGain');assert.ok(at>0&&f.split('gl_FragColor.a=1.0+surfaceLampGain').length===2);
  assert.ok(f.indexOf('vec3 totalEmissiveRadiance')<at&&f.lastIndexOf('totalEmissiveRadiance +=',at)<at&&f.indexOf('totalEmissiveRadiance *=',at)<0);
  // Tone mapping and colour space are identities in a linear target; premultiplied alpha belongs to transparent things.
  const later=f.slice(at+40).replace(/#ifdef PREMULTIPLIED_ALPHA[\s\S]*?#endif/g,'').match(/gl_FragColor(\.a)?\s*=[^=][^;]*;/g)??[];
  assert.ok(later.every(l=>/linearToOutputTexel|sRGBTransferOETF/.test(l)),later.join(' '));
 }
});
test('a gain is remembered, can change without a new shader, and survives nonsense',()=>{
 const m=new THREE.MeshStandardMaterial();surfaceTag(m,0);const key=m.customProgramCacheKey(),value=()=>build(m).uniforms.surfaceLampGain.value;
 assert.equal(value(),0);assert.equal(surfaceTag(m),false);assert.equal(value(),0,'a later call without a gain keeps the first');
 const live=build(m).uniforms.surfaceLampGain;surfaceTag(m,.5);assert.equal(live.value,.5);surfaceTag(m,NaN);assert.equal(live.value,1);assert.equal(m.customProgramCacheKey(),key);
 const own=new THREE.MeshStandardMaterial();own.userData.surface={lampGain:0};surfaceTag(own);assert.equal(build(own).uniforms.surfaceLampGain.value,0);
});
test('light laid over the picture keeps its colours and leaves the lamp tag alone',()=>{
 for(const premultipliedAlpha of [false,true]){
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,premultipliedAlpha});assert.equal(sparesTag(m),true);
  assert.deepEqual([m.blending,m.blendEquation,m.blendSrc,m.blendDst,m.blendSrcAlpha,m.blendDstAlpha],[THREE.CustomBlending,THREE.AddEquation,premultipliedAlpha?THREE.OneFactor:THREE.SrcAlphaFactor,THREE.OneFactor,THREE.ZeroFactor,THREE.OneFactor]);
  assert.equal(sparesTag(m),false,'once is enough');
 }
 // A flame that wants to glow blends by hand, and ordinary glass already weighs the tag down by its own cover.
 for(const m of [new THREE.MeshStandardMaterial(),new THREE.ShaderMaterial({transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor})]){const before=m.blending;assert.equal(sparesTag(m),false);assert.equal(m.blending,before);assert.equal(m.blendSrcAlpha,null);}
});
