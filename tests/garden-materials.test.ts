import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {GARDEN_UV,SWAY,createGardenMaterials,finishGardenMaterials,leafCard,type GardenMaterials} from '../app/garden-materials.ts';
import {lampFieldFinish,lampFieldUniforms} from '../app/lamp-field-finish.ts';
import {FIRST_SKY,OpenSky} from '../app/open-sky.ts';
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
    assert.equal(count(pond,'vec3 pondMirror()'),1);assert.equal(count(pond,'outgoingLight=totalDiffuse+pondMirror'),1);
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
  for(const kind of KINDS){const full=covered(levels[0],kind);assert.ok(full>.2&&full<.5,kind+' '+full);for(const level of levels.filter(l=>l.width>=32))assert.ok(Math.abs(covered(level,kind)-full)<.008,`${kind} at ${level.width}: ${covered(level,kind)} instead of ${full}`);}
  // Painted once for all worlds; and a second run of the game, which knows nothing of the first, paints the very same leaves.
  assert.equal(leafPicture(),levels);const anew='../app/leaf-picture.ts?anew',other=(await import(anew) as {leafPicture:typeof leafPicture}).leafPicture();
  assert.notEqual(other,levels);other.forEach((l,i)=>assert.ok(Buffer.compare(l.data,levels[i].data)===0,'level '+i));
});
test('the noise of the water goes when the world goes',()=>{
  const mats=dressed(),noise=program(mats.pond).uniforms.gardenNoise.value as THREE.Texture;let gone=0;noise.addEventListener('dispose',()=>gone++);
  assert.equal(program(mats.moss).uniforms.gardenNoise.value,noise);mats.pond.dispose();assert.equal(gone,1);
});
test('a lamp that hangs lower than the water has no image in it, and no pixel divides nothing by nothing',()=>{
  // Water on an upper terrace has lamps below it within sight: a shrine has some two hundred such pairs.
  const text=program(dressed().pond).fragmentShader,glint=text.slice(text.indexOf('float pondGlint('),text.indexOf('return shape*bounce'));
  const guard=glint.match(/if\(to\.y<([\d.]+)\)return 0\.0;/);assert.ok(guard,'no guard');assert.ok(+guard[1]>0&&+guard[1]<=.1);
  // eye.y and to.y both above nothing: the half vector can no longer vanish.
  assert.ok(guard.index!<glint.indexOf('normalize(eye+to/d)'));assert.match(text,/eye\.y=max\(eye\.y,\.0\d+\)/);
});
test('when the voltage of the hotel sags, the lamps in the water sag with those on the walls',()=>{
  const lamps=lampFieldUniforms(),pond=(sag:boolean,plain=false)=>{const m=dressed({value:0},plain).pond;lampFieldFinish(m,lamps,{sag});return program(m).fragmentShader;};
  for(const plain of [false,true]){
    const text=pond(true,plain),at=text.indexOf('#define POND_BURNS(at) lampVoltage(at)');assert.ok(at>0);assert.ok(text.indexOf('float lampVoltage(vec3 at)')<at);
    // Once for the smears of the map, once for the images of the nearest lamps.
    assert.equal(count(text.slice(at+40),'POND_BURNS('),2);
  }
  assert.ok(!pond(false).includes('lampVoltage'));
});
test('no edge of a cell is drawn on the water: what the map says of the ground below it decides nothing',()=>{
  // Under a deck and beside it, in the moon and in the shadow of a roof, neighbouring cells hold different values.
  const lamps=lampFieldUniforms();for(const plain of [false,true]){
    const m=dressed({value:0},plain).pond;lampFieldFinish(m,lamps,{lift:3});const text=program(m).fragmentShader,from=text.indexOf('uniform sampler2D gardenNoise'),pars=text.slice(from,text.indexOf('void main()',from));
    assert.ok(pars.includes('vec3 pondMirror(){'));assert.doesNotMatch(pars+text.match(/outgoingLight=totalDiffuse[^;]*;/)![0],/\blamp(Open|Air|Moon|Hue|Earth|Low)\b/);
  }
});
test('the clouds in the water are those overhead',()=>{
  const sky=new OpenSky({noise:new THREE.Texture(),stage:'shrine'}),text=program(dressed().pond).fragmentShader,drift=text.match(/mod\(gardenTime\+([\d.]+),([\d.]+)\)\*(vec2\([^)]*\))/);assert.ok(drift);
  assert.equal(+drift[1],FIRST_SKY);sky.update(FIRST_SKY+30000,new THREE.Color(),{newmoon:false,visible:true});assert.equal(sky.mesh.material.uniforms.clock.value,(30000+FIRST_SKY)%+drift[2]);
  assert.ok(sky.mesh.material.fragmentShader.includes('uv*.055+clock*'+drift[3]));sky.dispose();
});
test('the pictures reach the graphics card as they were made',()=>{
  const mats=dressed(),leaves=mats.foliage.map as THREE.DataTexture,levels=leafPicture();
  // The card must not average for itself, or the crowns thin out after all; and the chain is complete, or it stays black.
  assert.equal(leaves.generateMipmaps,false);assert.equal(leaves.mipmaps?.length,levels.length);assert.equal(levels.length,Math.log2(levels[0].width)+1);levels.forEach((l,i)=>assert.equal(l.width,levels[0].width>>i));
  assert.equal(leaves.colorSpace,THREE.SRGBColorSpace);assert.equal(leaves.minFilter,THREE.LinearMipmapLinearFilter);
  const noise=program(mats.gravel).uniforms.gardenNoise.value as THREE.DataTexture;assert.equal(noise.wrapS,THREE.RepeatWrapping);assert.equal(noise.wrapT,THREE.RepeatWrapping);assert.equal(noise.generateMipmaps,true);assert.ok(noise.image.width<=512);
  // Where nothing grows the leaf colour goes on: black there would be a dark rim round every leaf.
  for(const {data,width} of levels.slice(0,5)){let bare=0;for(let n=0;n<width*width;n++)if(!data[n*4+3]){bare++;assert.ok(data[n*4]+data[n*4+1]+data[n*4+2]>40,width+' px, texel '+n);}assert.ok(bare>0||width<=32);}
});
test('a wall in the beam of the flashlight stands in the water in front of it',()=>{
  const lamps=lampFieldUniforms(),m=dressed().pond;lampFieldFinish(m,lamps);const {fragmentShader:text,uniforms}=program(m);
  assert.match(text,/if\(torchSpotColor\.g>0\.0\)\{vec3 to=torchSpot\.xyz-at;lamps\+=torchSpotColor\*pondGlint\(to,/);assert.equal(uniforms.torchSpot,lamps.torchSpot);
  // Without the lamp map there is no flashlight to ask for, and nothing may be named that nobody has declared.
  const bare=program(dressed().pond).fragmentShader,from=bare.lastIndexOf('#ifdef LAMP_STREAK_KEEP',bare.indexOf('torchSpotColor'));assert.ok(from>0);assert.equal(count(bare.slice(from+5,bare.indexOf('torchSpotColor')),'#if')-count(bare.slice(from+5,bare.indexOf('torchSpotColor')),'#endif'),0);
});
test('mirrored sky and mirrored houses do not part the water into pale and dark floes, and unlit water is no hole',()=>{
  const text=program(dressed().pond).fragmentShader,house=text.match(/house=dusk\*\(POND_NIGHT\?([\d.]+):/),night=text.match(/night=dusk\*\(([\d.]+)-([\d.]+)\*sqrt\(ray\.y\)\)/),steep=text.match(/facing=1\.0-clamp\(dot\(eye,up\),0\.0,1\.0\),bounce=([\d.]+)\+/);assert.ok(house&&night&&steep);
  // Between a glance along the water and one straight down the sky is at most two thirds brighter than a wall.
  for(const y of [.02,.1,.3,.7]){const share=(+night[1]-+night[2]*Math.sqrt(y))/+house[1];assert.ok(share<1.67&&share>.8,y+': '+share);}
  assert.ok(+steep[1]*+house[1]>=.1);
  // How far one ripple of the steepest kind throws the spot that is asked for sky, forty metres off: no farther than a cell.
  const calm=text.match(/calm=mix\(vec3\(-eye\.x,eye\.y,-eye\.z\),ray,([\d.]+)\)/);assert.ok(calm);const y=.11,at=(slope:number)=>4.4/(y+2*slope*+calm[1]);assert.ok(Math.abs(at(-.02)-at(.02))<=8);
  assert.match(text,/ridge=at\.xz\+calm\.xz\*across/);
});
