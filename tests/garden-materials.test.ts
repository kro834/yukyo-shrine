import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {GARDEN_UV,SWAY,createGardenMaterials,finishGardenMaterials,leafCard,type GardenMaterials} from '../app/garden-materials.ts';
import {lampFieldFinish,lampFieldUniforms} from '../app/lamp-field-finish.ts';
import {LEAF_CUT,LEAF_QUARTERS,leafPicture,type LeafKind} from '../app/leaf-picture.ts';

type Program={uniforms:Record<string,{value:unknown}>;vertexShader:string;fragmentShader:string};
const KINDS=Object.keys(LEAF_QUARTERS) as LeafKind[];
/** What the driver would be given for a material, three's own chunks not yet unfolded. */
const program=(material:THREE.Material):Program=>{const s={uniforms:{},defines:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};material.onBeforeCompile(s as never,{} as never);return s;};
const dressed=(clock={value:0},plain=false)=>{const mats=createGardenMaterials();finishGardenMaterials(mats,clock,{plain});return mats;};
const count=(text:string,part:string)=>text.split(part).length-1;

test('the garden materials need no document, and the ground knows its scale',()=>{
  assert.equal(typeof (globalThis as {document?:unknown}).document,'undefined');
  const mats=dressed();assert.deepEqual(Object.keys(mats),['moss','gravel','pond','foliage','sign']);
  for(const key of Object.keys(GARDEN_UV))assert.ok(key in mats,key);
  // Whatever the static field may draw as one mesh writes depth and mixes with nothing.
  for(const [name,m] of Object.entries(mats))assert.ok(!m.transparent&&m.depthWrite,name);
  assert.equal(mats.foliage.alphaTest,LEAF_CUT);assert.equal(mats.foliage.side,THREE.DoubleSide);
  assert.equal(mats.pond.color.getHexString(),'05080c');assert.ok(mats.pond.roughness<=.15);
});
test('moss and gravel share a program, phones get their own water, two worlds build nothing twice',()=>{
  const key=(m:THREE.Material)=>m.customProgramCacheKey(),a=dressed(),b=dressed(),phone=dressed({value:0},true);
  assert.equal(key(a.moss),key(a.gravel));assert.notEqual(key(a.pond),key(phone.pond));assert.equal(key(a.moss),key(phone.moss));
  for(const name of Object.keys(a) as (keyof GardenMaterials)[])assert.equal(key(a[name]),key(b[name]),name);
  assert.equal(program(a.moss).fragmentShader,program(a.gravel).fragmentShader);
  assert.notEqual(program(a.moss).uniforms.gardenSoil.value,program(a.gravel).uniforms.gardenSoil.value);
  assert.ok(program(phone.pond).fragmentShader.includes('#define POND_PLAIN')&&!program(a.pond).fragmentShader.includes('#define POND_PLAIN'));
});
test('every finish finds its places in the shader of three, with and without the lamp map behind it',()=>{
  const lamps=lampFieldUniforms();
  for(const lit of [false,true])for(const plain of [false,true]){
    const mats=dressed({value:0},plain);if(lit)for(const m of Object.values(mats))lampFieldFinish(m,lamps);
    const pond=program(mats.pond).fragmentShader,soil=program(mats.gravel).fragmentShader,leaves=program(mats.foliage);
    assert.equal(count(pond,'vec3 pondMirror(float open)'),1);assert.equal(count(pond,'outgoingLight=totalDiffuse+pondMirror'),1);
    assert.equal(count(soil,'uniform float gardenSoil;'),1);assert.equal(count(leaves.vertexShader,'uniform float gardenTime;'),1);
    // What asks the lamp map stands behind the lines that declare it.
    if(lit)for(const text of [pond,soil]){const map=text.indexOf('float lampGround(');assert.ok(map>=0&&map<text.indexOf('uniform sampler2D gardenNoise'));}
  }
});
test('time comes from one clock: water and bamboo hold the very object they were given',()=>{
  const clock={value:7},mats=dressed(clock);
  for(const m of [mats.pond,mats.foliage])assert.equal(program(m).uniforms.gardenTime,clock);
  for(const m of [mats.moss,mats.gravel])assert.ok(!('gardenTime' in program(m).uniforms));
});
test('only the bamboo sways, never further than it may, and not at all at its foot',()=>{
  const {vertexShader}=program(dressed().foliage),line=vertexShader.match(/transformed\.xz\+=.*;\}/)?.[0]??'';
  const parts=[...line.matchAll(/\)\*(\.\d+)/g)].map(m=>+m[1]);assert.equal(parts.length,2,line);
  // Both axes at their greatest at once.
  assert.ok(Math.hypot(1,1)*(parts[0]+parts[1])<=SWAY,String(parts));
  const sway=vertexShader.match(/leafSway=(.*);/)![1];assert.equal(sway,'step(.5,uv.x)*step(uv.y,.5)*uv.y*2.0');
  const weight=(u:number,v:number)=>(u>=.5?1:0)*(v<=.5?1:0)*v*2;
  for(const kind of KINDS){const uv=leafCard(kind,1,1).getAttribute('uv'),all=Array.from({length:uv.count},(_,i)=>weight(uv.getX(i),uv.getY(i)));
    if(kind==='bamboo'){assert.ok(Math.max(...all)>.95&&Math.max(...all)<=1);assert.ok(Math.min(...all)<.02);}else assert.equal(Math.max(...all),0,kind);}
});
test('a card of leaves stands on its lower edge and keeps to its own quarter of the picture',()=>{
  for(const kind of KINDS){
    const g=leafCard(kind,2.4,1.6),uv=g.getAttribute('uv'),[u,v]=LEAF_QUARTERS[kind];g.computeBoundingBox();const {min,max}=g.boundingBox!;
    assert.deepEqual([min.x,min.y,max.x,max.y].map(n=>+n.toFixed(5)+0),[-1.2,0,1.2,1.6]);assert.equal(g.userData.surfaceUV,'authored');
    for(let i=0;i<uv.count;i++)assert.ok(uv.getX(i)>u&&uv.getX(i)<u+.5&&uv.getY(i)>v&&uv.getY(i)<v+.5,kind);
  }
});
test('crowns keep their density in the distance, and the picture is the same every time',async()=>{
  const levels=leafPicture();assert.ok(levels[0].width<=512);assert.equal(levels.at(-1)!.width,1);
  /** Share of a quarter that passes the alpha test. */
  const covered=(level:typeof levels[number],kind:LeafKind)=>{const {data,width}=level,h=width/2,[u,v]=LEAF_QUARTERS[kind];let n=0;for(let y=0;y<h;y++)for(let x=0;x<h;x++)if(data[((v*width+y)*width+u*width+x)*4+3]>=LEAF_CUT*255)n++;return n/(h*h);};
  for(const kind of KINDS){const full=covered(levels[0],kind);assert.ok(full>.2&&full<.5,kind+' '+full);for(const level of levels.filter(l=>l.width>=32))assert.ok(Math.abs(covered(level,kind)-full)<.03,`${kind} at ${level.width}: ${covered(level,kind)} instead of ${full}`);}
  // Painted once for all worlds; and a second run of the game, which knows nothing of the first, paints the very same leaves.
  assert.equal(leafPicture(),levels);const anew='../app/leaf-picture.ts?anew',other=(await import(anew) as {leafPicture:typeof leafPicture}).leafPicture();
  assert.notEqual(other,levels);other.forEach((l,i)=>assert.ok(Buffer.compare(l.data,levels[i].data)===0,'level '+i));
});
test('the noise of the water goes when the world goes',()=>{
  const mats=dressed(),noise=program(mats.pond).uniforms.gardenNoise.value as THREE.Texture;let gone=0;noise.addEventListener('dispose',()=>gone++);
  assert.equal(program(mats.moss).uniforms.gardenNoise.value,noise);mats.pond.dispose();assert.equal(gone,1);
});
