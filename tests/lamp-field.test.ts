import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {LampField,fadeShare,noteRegion,storeyAt,type FieldLamp,type Region} from '../app/lamp-field.ts';
import {LAMP_NOTES,lampFieldFinish,lampFieldTextures,lampFieldUniforms,lampLevelGLSL} from '../app/lamp-field-finish.ts';
import {lampFinish,lampHaloFinish} from '../app/lamp-finish.ts';
import {wornFloor} from '../app/worn-floor.ts';
import {floorSheen,floorMirrorUniforms,mirrorWanted} from '../app/floor-mirror.ts';
import {LampStreaks} from '../app/lamp-streaks.ts';
import {FixtureLighting} from '../app/fixture-lighting.ts';
import {FixtureShadow,handover} from '../app/fixture-shadow.ts';
import {PassSlot,type SlotUser} from '../app/pass-slot.ts';
import {Sightlines,type SightWall} from '../app/sightlines.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {createLampSight} from '../app/world-sight.ts';
import {STAIRS} from '../app/annex.ts';
import {mountainHeight} from '../app/mountain-terrain.ts';

const cell=(x:number,z:number)=>({x,z}),amber=[1,.53,.23] as const;
/** A corridor along x, one cell wide, with doors standing across it. */
function corridor(length:number,doorsAt:number[]=[]){
 const cells=Array.from({length},(_,x)=>cell(x,0)),walls:SightWall[]=cells.flatMap(c=>[-2,2].map(z=>({x:c.x*4,z,alongX:true})));
 walls.push({x:-2,z:0,alongX:false},{x:length*4-2,z:0,alongX:false});
 const doors=doorsAt.map(x=>({spec:{x,z:0,alongX:false},progress:0}));return {sight:new Sightlines([{cells,walls,doors,enclosed:false}]),doors};
}
const lamp=(x:number,z=0,power=7,y=2.7,floor=0):FieldLamp=>({x,y,z,floor,color:amber,power});
const settle=(field:LampField,states:{progress:number}[]=[],viewer={x:0,z:0})=>{for(let i=0;i<200;i++)field.follow(states,viewer,.02);};
const halfAt=(f:LampField,p:number)=>THREE.DataUtils.fromHalfFloat(f.light[p]);
const halfSteps=(a:Uint16Array,b:Uint16Array)=>{let worst=0;for(let i=0;i<a.length;i++)worst=Math.max(worst,Math.abs(a[i]-b[i]));return worst;};

test('a lamp put out and lit again leaves the baked map as it was',()=>{
 const layout=createSectorLayout(17,'shrine'),doors=layout.doors.map(spec=>({spec,progress:0})),lamps=layout.cells.filter(c=>c.kind==='passage'&&(c.x+c.z)%3===0&&Math.hypot(c.x,c.z)<14).map(c=>lamp(c.x*4+.3,c.z*4-.2));
 const field=new LampField(createLampSight('shrine',layout,doors),lamps,doors,8,.25),light=field.light.slice(),tint=field.tint.slice(),notes=field.notes.slice(),states=doors.map(()=>({progress:0}));
 assert.ok(lamps.length>20);
 for(const i of [3,9,14]){
  const before=field.levelAt(lamps[i].x,lamps[i].z,0);field.setPower(i,0);settle(field,states,lamps[i]);
  assert.equal(field.powerOf(i),0);assert.ok(field.levelAt(lamps[i].x,lamps[i].z,0)<before*.2);assert.ok(halfSteps(field.light,light)>1);assert.notDeepEqual(field.notes,notes,'its paper is dark');
  field.setPower(i,7);settle(field,states,lamps[i]);assert.equal(field.powerOf(i),7);assert.ok(Math.abs(field.levelAt(lamps[i].x,lamps[i].z,0)-before)<1e-4);
 }
 assert.ok(halfSteps(field.light,light)<=1);let hue=0;for(let i=0;i<tint.length;i++)hue=Math.max(hue,Math.abs(tint[i]-field.tint[i]));assert.ok(hue<=1);assert.deepEqual(field.notes,notes);
});

test('the walls and vaults of a high room run on through the border of two storeys without an edge in the light',()=>{
 // What the shader makes of a texel at a height above the ground, on a wall that looks at the lamp's side and on a ceiling.
 const read=(f:LampField,layer:number,q:number,y:number)=>{
  const p=(layer*f.width*f.height+q)*4,s=halfAt(f,p+3);if(!s)return [0,0,0];const x=halfAt(f,p)/s,z=halfAt(f,p+1)/s,h=halfAt(f,p+2)/s-(y-layer*4.8),d2=x*x+h*h+z*z,all=s/(d2+.24**2);return [all*Math.abs(x)/Math.sqrt(d2),all*Math.abs(z)/Math.sqrt(d2),all*Math.abs(h)/Math.sqrt(d2)];
 };
 for(const [stage,seed] of [['shrine',7],['outer',17]] as const){
  const layout=createSectorLayout(seed,stage),doors=layout.doors.map(spec=>({spec,progress:0})),sight=createLampSight(stage,layout,doors);
  const lamps=layout.cells.filter(c=>(c.x+c.z)%3===0).map(c=>lamp(c.x*4+.3,c.z*4-.2,6+(c.x&3))),field=new LampField(sight,lamps,doors,4,.25,undefined,layout.relief.flat?undefined:layout.ground);
  let high=0,seen=0,worst=0;const area=sight.columns*sight.rows;
  for(let c=0;c<area;c++){
   if(!sight.hangs(area+c))continue;high++;const ci=c%sight.columns,cj=(c-ci)/sight.columns;
   for(let j=0;j<4;j++)for(let i=0;i<4;i++){
    const q=(cj*4+j)*field.width+ci*4+i,low=read(field,0,q,4.62),up=read(field,1,q,4.62),most=Math.max(...low);if(most<.02)continue;seen++;
    for(let k=0;k<3;k++)worst=Math.max(worst,Math.abs(low[k]-up[k])/most);
   }
  }
  assert.ok(high>40&&seen>600,`${stage}: ${high} cells, ${seen} texels`);assert.ok(worst<.02,`${stage}: ${(worst*100).toFixed(1)} % brighter on one side of the border`);
 }
 // Beside a stair one walks on the upper storey: there the lamps of the deck are exact for whoever stands on it.
 const layout=createSectorLayout(7,'shrine'),sight=createLampSight('shrine',layout,[]),area=sight.columns*sight.rows,at=(x:number,z:number)=>area+(z-sight.minZ)*sight.columns+x-sight.minX;
 for(const s of STAIRS)assert.equal(sight.hangs(at(Math.round((s.minX+s.maxX)/8),Math.round((s.minZ+s.maxZ)/8))),false);
});

test('a lamp behind a closed door gives nothing until it opens, and nothing again once it is shut',()=>{
 const {sight,doors}=corridor(8,[14]),field=new LampField(sight,[lamp(18)],doors),states=[{progress:0}];
 assert.equal(field.levelAt(10,0,0),0);assert.ok(field.levelAt(18,0,0)>1);
 states[0].progress=1;field.follow(states,{x:0,z:0},.016);const first=field.levelAt(10,0,0);assert.ok(first>0);settle(field,states);const open=field.levelAt(10,0,0);assert.ok(open>first*10);
 // A lamp that dies while the door stands open must not leave its light behind when the door shuts.
 field.setPower(0,2);settle(field,states);assert.ok(Math.abs(field.levelAt(10,0,0)/open-2/7)<.001);
 states[0].progress=0;settle(field,states);assert.ok(field.levelAt(10,0,0)<1e-6);
});

test('a lamp asked again in the middle of a fade goes on from where it stands',()=>{
 const viewer={x:8,z:0},build=()=>new LampField(corridor(8).sight,[lamp(8),lamp(12)]),run=(f:LampField,seconds:number,each=()=>{})=>{for(let t=0;t<seconds;t+=1/60){f.follow([],viewer,1/60);each();}};
 for(const seconds of [0,.55]){
  const f=build(),full=f.levelAt(8,0,0),light=f.light.slice();f.setPower(0,0,1.6);run(f,.2);const low=f.powerOf(0);assert.ok(low>1&&low<7);
  f.setPower(0,7,seconds);let last=low;run(f,2,()=>{const p=f.powerOf(0);assert.ok(p>=last-1e-6&&p<=7+1e-6,`${last} -> ${p}`);last=p;assert.ok(f.levelAt(8,0,0)<=full*1.001);});
  assert.equal(last,7);assert.ok(halfSteps(f.light,light)<=1);
 }
 const f=build(),alone=new LampField(corridor(8).sight,[lamp(8,0,0),lamp(12)]).levelAt(10,0,0);f.setPower(0,0,0);run(f,.1);f.setPower(0,7,2);run(f,.3);f.setPower(0,0,0);
 run(f,1,()=>assert.ok(f.levelAt(10,0,0)>=alone-1e-4,'a lamp put out takes nothing from its neighbour'));
 // The door closes between the two wishes.
 const {sight,doors}=corridor(8,[14]),d=new LampField(sight,[lamp(18)],doors),states=[{progress:1}];settle(d,states);d.setPower(0,0,1.6);d.follow(states,viewer,.3);states[0].progress=0;d.follow(states,viewer,.05);d.setPower(0,7,.2);settle(d,states);
 assert.ok(d.levelAt(10,0,0)<1e-5);assert.ok(d.levelAt(18,0,0)>1);
});

test('colours are copied, and nonsense changes nothing',()=>{
 const {sight}=corridor(8),f=new LampField(sight,[lamp(8),lamp(12)]),light=f.light.slice(),hue:[number,number,number]=[.2,.5,1];
 const level=f.levelAt(8,0,0);f.setPower(0,5,0,hue);settle(f);hue.fill(9);f.setPower(0,7,0,[...amber]);settle(f);assert.ok(halfSteps(f.light,light)<=1);assert.ok(Math.abs(f.levelAt(8,0,0)-level)<1e-4);
 f.setPower(0,NaN);f.setPower(9,3);f.setPower(0,3,1,[NaN,1,1]);assert.equal(f.follow([],{x:0,z:0},.02),false);f.setPower(0,3,Infinity);settle(f);assert.equal(f.powerOf(0),3);assert.equal(f.follow([],{x:0,z:0},.02),false);
});

test('paper follows its own lamp: a dead neighbour does not darken it, and a new night starts as the first',()=>{
 const paper=(f:LampField,x:number)=>f.notes[(Math.floor(-f.minZ*2)*f.width+Math.floor((x-f.minX)*2))*2+1];
 const twins=new LampField(corridor(8).sight,[lamp(8),{...lamp(8),y:3.1},lamp(9.5)]);twins.setPower(1,0,0);settle(twins);assert.equal(paper(twins,8),255,'two lanterns in one spot');
 twins.setPower(0,0,0);settle(twins);assert.equal(paper(twins,8),0);assert.equal(paper(twins,9.6),255,'the lantern a step further');
 assert.equal(paper(new LampField(corridor(8).sight,[lamp(8),lamp(8,0,0)]),8),255,'one that never burned');
 const altar=new LampField(corridor(8).sight,[lamp(8,0,2.2)]),first=paper(altar,8);altar.setPower(0,7,0);settle(altar);altar.setPower(0,2.2,0);settle(altar);assert.equal(paper(altar,8),first);
});

test('a lamp over the border of two cells lights both sides alike',()=>{
 const {sight}=corridor(8),field=new LampField(sight,[lamp(14)]);for(const d of [2.25,6.25,10.25])assert.ok(Math.abs(field.levelAt(14-d,.25,0)/field.levelAt(14+d,.25,0)-1)<.02);
});

test('every fade sends its own box, one call works out one change at most, and what is far away waits its turn',()=>{
 const {sight,doors}=corridor(64,[14,214]),lamps=[lamp(18),lamp(218),lamp(100)],field=new LampField(sight,lamps,doors),states=[{progress:1},{progress:1}],viewer={x:116,z:0};
 const open=()=>doors.filter(d=>d.progress>0).length;
 field.follow(states,viewer,0);assert.equal(open(),1);for(let i=0;i<3;i++){field.follow(states,viewer,0);assert.equal(open(),1,'a hundred metres away');}field.follow(states,viewer,0);assert.equal(open(),2);
 assert.equal(field.follow([{progress:1},{progress:1}],{x:60,z:0},.02),true);
 assert.equal(field.dirty.length,2);const [a,b]=[...field.dirty].sort((p,q)=>p.x1-q.x1);assert.ok(b.x1-a.x2>200,'doors 200 m apart are two uploads');for(const r of field.dirty)assert.ok(r.x2-r.x1<=8*8&&r.z2-r.z1<=8*3);
 field.dirty.length=0;settle(field,states,{x:60,z:0});assert.equal(field.dirty.length,1,'repeated boxes are one box, and the far door was finished at once');
 field.setPower(0,0);field.setPower(1,0);field.setPower(2,0);field.follow(states,viewer,0);assert.equal([0,1,2].filter(i=>field.powerOf(i)===0).length,0,'nothing fades while time stands still');
 for(let i=0;i<9;i++)field.follow(states,viewer,.6);assert.deepEqual([0,1,2].map(i=>field.powerOf(i)),[0,0,0]);
 assert.equal(field.follow(states,viewer,.02),false,'a settled field costs nothing');
});

test('uploads are joined only where that sends no more',()=>{
 const list:Region[]=[],box=(x1:number,x2:number,layer=0)=>({layer,x1,x2,z1:0,z2:8});
 noteRegion(list,box(0,16));noteRegion(list,box(8,24));assert.deepEqual(list,[box(0,24)]);noteRegion(list,box(100,116));noteRegion(list,box(8,24,1));assert.equal(list.length,3);
 noteRegion(list,{layer:0,x1:20,x2:24,z1:0,z2:80});assert.equal(list.length,4,'a cross is two boxes');noteRegion(list,box(0,24));assert.equal(list.length,4);
});

test('a dying flame catches itself before it goes out; other changes are even',()=>{
 for(const t of [.1,.5,.9])assert.equal(fadeShare(t,.55,true),t);
 const path=Array.from({length:101},(_,i)=>fadeShare(i/100,1.6,true));assert.equal(path[0],0);assert.equal(path[100],1);assert.ok(path.every(v=>v>=0&&v<=1));let falls=0;for(let i=1;i<path.length;i++)if(path[i]<path[i-1]-1e-9&&!(path[i-2]<path[i-3]-1e-9))falls++;assert.ok(falls>=2);
 assert.equal(fadeShare(NaN,1.6,true),0);
});

test('on a mountain side the storey is counted from the ground below, not from the datum',()=>{
 const layout=createSectorLayout(17,'mountain'),sight=createLampSight('mountain',layout,[]),lift=(_x:number,z:number)=>mountainHeight(z),lamps=layout.cells.filter(c=>(c.x+c.z)%6===0).map(c=>lamp(c.x*4+1.55,c.z*4+1.55,6,1.25));
 const field=new LampField(sight,lamps,[],4,0,undefined,lift),plane=field.width*field.height*4;assert.equal(field.liftLayer,3);assert.equal(field.light.length,plane*4);assert.equal(field.tint.length,plane*3);
 let high=0;const read=(p:number)=>THREE.DataUtils.fromHalfFloat(field.light[p]);
 for(const c of layout.cells){
  const at=(Math.floor((c.z*4-field.minZ))*field.width+Math.floor((c.x*4-field.minX)))*4,h=read(plane*3+at),y=mountainHeight(c.z*4)+.36;assert.ok(Math.abs(h-mountainHeight(c.z*4))<.3);
  assert.equal(storeyAt(y-h),0);if(storeyAt(y)>0)high++;
  // The map's lamp heights are measured from the texel's own ground.
  const s=read(at+3);if(s>1){const local=read(at+2)/s;assert.ok(local>-6&&local<9);}
 }
 assert.ok(high>1000,'without the lift most of the mountain would read an upper storey');
 const flat=layout.cells.find(c=>c.z===40)!,l=lamps.reduce((a,b)=>Math.hypot(a.x-flat.x*4,a.z-flat.z*4)<Math.hypot(b.x-flat.x*4,b.z-flat.z*4)?a:b);assert.ok(field.levelAt(l.x,l.z,0)>1);
 assert.equal(new LampField(sight,[]).liftLayer,null);
 // On an even slope a lamp hangs as much higher over a place as that place lies below its feet.
 const slope=(x:number)=>x*.1,hill=new LampField(corridor(8).sight,[lamp(16)],[],8,0,undefined,slope);
 for(const x of [8.25,12.25,20.25]){const p=(Math.floor((.25-hill.minZ)*2)*hill.width+Math.floor((x-hill.minX)*2))*4;assert.ok(Math.abs(halfAt(hill,p+2)/halfAt(hill,p+3)-(2.7+slope(16)-slope(x)))<.02,`${x}`);}
});

test('boards are worn along corridors, round bends and up to doors, not across rooms',()=>{
 const cells=[cell(0,0),cell(1,0),cell(2,0),cell(2,1)],walls:SightWall[]=[...[0,4,8].map(x=>({x,z:-2,alongX:true})),{x:0,z:2,alongX:true},{x:4,z:2,alongX:true},{x:10,z:0,alongX:false},{x:10,z:4,alongX:false},{x:6,z:4,alongX:false},{x:-2,z:0,alongX:false},{x:8,z:6,alongX:true}];
 for(let x=20;x<24;x++)for(let z=0;z<4;z++)cells.push(cell(x,z));
 const doors=[{spec:{x:8,z:6,alongX:true},progress:0}],field=new LampField(new Sightlines([{cells,walls:walls.slice(0,-1),doors,enclosed:false}]),[],doors),off=(x:number,z:number)=>field.notes[(Math.floor((z-field.minZ)*2)*field.width+Math.floor((x-field.minX)*2))*2]/255*2;
 assert.ok(off(4.1,.1)<.4);assert.ok(off(2.1,.1)<.4&&off(5.9,.1)<.4,'the line does not break between cells');assert.ok(off(4.1,1.6)>1.4);
 assert.ok(off(8.1,3)<.4&&off(8.1,5.8)<.4,'to the closed door');assert.ok(off(9.6,-.1)>1.4&&off(8.1,-1.6)>1.4,'the outside of the bend');
 for(const [x,z] of [[84,4],[86,8],[88.1,8.1]])assert.equal(off(x,z),2);
 // What feet have worn does not hang on how the doors stand in the moment of the building.
 // Two doors side by side join two corridors: open, the four cells look like a corner of a hall.
 const pair=[cell(0,0),cell(1,0),cell(0,1),cell(1,1)],rim=[...[0,4].flatMap(x=>[-2,6].map(z=>({x,z,alongX:true}))),...[0,4].flatMap(z=>[-2,6].map(x=>({x,z,alongX:false})))],build=(progress:number)=>{const leaf=[0,4].map(z=>({spec:{x:2,z,alongX:false},progress}));return new LampField(new Sightlines([{cells:pair,walls:rim,doors:leaf,enclosed:false}]),[],leaf).notes;},shut=build(0);
 assert.ok(shut.some((v,i)=>i%2===0&&v<80));assert.deepEqual(build(1),shut);
});

test('the anchors in the renderer\'s shader text are all there, once, and finishes may come in any order',()=>{
 const physical=THREE.ShaderLib.physical.fragmentShader,count=(s:string,part:string)=>s.split(part).length-1;
 for(const part of ['common','clipping_planes_pars_fragment','lights_physical_pars_fragment','lights_fragment_begin','lights_physical_fragment','clearcoat_normal_fragment_begin','opaque_fragment','emissivemap_fragment'])assert.equal(count(physical,`#include <${part}>`),1,part);
 const begin=THREE.ShaderChunk.lights_fragment_begin;assert.equal(count(begin,'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );'),3);
 for(const part of ['IncidentLight directLight;','getDirectionalLightInfo( directionalLight, directLight );','vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );'])assert.equal(count(begin,part),1,part);
 assert.equal(count(THREE.ShaderChunk.lights_physical_pars_fragment,'texture2D( dfgLUT'),4);
 const u=lampFieldUniforms(),mirror=floorMirrorUniforms(),compile=(m:THREE.MeshStandardMaterial)=>{const shader={uniforms:{} as Record<string,THREE.IUniform>,vertexShader:THREE.ShaderLib.physical.vertexShader,fragmentShader:physical};m.onBeforeCompile(shader as unknown as Parameters<typeof m.onBeforeCompile>[0],undefined as unknown as THREE.WebGLRenderer);return shader;};
 const finishes:((m:THREE.MeshStandardMaterial)=>unknown)[]=[m=>lampFieldFinish(m,u,{lift:3}),m=>floorSheen(m,mirror,true),m=>wornFloor(m,u)];
 for(const order of [[0,1,2],[2,1,0],[1,0,2]]){
  const m=new THREE.MeshStandardMaterial();m.name='planks';for(const i of order)finishes[i](m);const s=compile(m),text=s.fragmentShader,head=text.slice(0,text.indexOf('void main() {'));
  assert.equal(count(text,'uniform sampler2DArray lampNotes;'),1);assert.ok(text.indexOf('float lampLevel(')<text.indexOf('vec2 lampNote('));assert.equal(count(head,'float lampLevel('),1);assert.ok(count(text,'LAMP_STREAK_KEEP')>=3);assert.equal(count(text,'texture2D( dfgLUT'),0);assert.equal(count(text,'textureLod( dfgLUT'),4);
  assert.ok(text.indexOf('lampNote(wornAt)')<text.indexOf('#include <lights_physical_fragment>'));assert.equal(s.uniforms.lampNotes,u.lampNotes);
  assert.match(text,/textureLod\(lampField,vec3\(\(p\.xz-lampGrid\.xy\)\*lampGrid\.zw,3\.0\),0\.0\)/);
 }
 const shade=new THREE.MeshStandardMaterial();lampFinish(shade,'paper');lampFieldFinish(shade,u);assert.match(compile(shade).fragmentShader,/#define LAMP_SHADE \(lampNote/);
 const plain=new THREE.MeshStandardMaterial();lampFieldFinish(plain,u,{sag:true});const text=compile(plain).fragmentShader;assert.ok(!text.includes('lampNotes'),'other surfaces do not spend a sampler on it');assert.match(text,/lampVoltage\(streakLamp/);assert.ok(text.includes('smoothstep(9.0,49.0,r2)*streakLamp[i].w'),'the map alone draws what is near');
 const halo=(w?:typeof u)=>{const m=new THREE.PointsMaterial();lampHaloFinish(m,w,w?3:null);const s={uniforms:{} as Record<string,THREE.IUniform>,vertexShader:THREE.ShaderLib.points.vertexShader,fragmentShader:THREE.ShaderLib.points.fragmentShader};m.onBeforeCompile(s as unknown as Parameters<typeof m.onBeforeCompile>[0],undefined as unknown as THREE.WebGLRenderer);return s;};
 assert.match(halo(u).vertexShader,/lampHaloBurn=lampNote\(/);assert.match(halo(u).fragmentShader,/lampHaloDistance\)\*lampHaloBurn;/);assert.equal(halo(u).uniforms.lampNotes,u.lampNotes);assert.ok(!halo().vertexShader.includes('lampNote'));
 assert.equal(wornFloor(plain,u),false);assert.ok(lampLevelGLSL(null).includes('return 0.0'));assert.match(lampLevelGLSL(3),/float lampLevel\(vec3 p\)\{return lampStorey\(p\.y-lampGround\(p\)\);\}/);assert.ok(LAMP_NOTES.includes('#ifndef'));
});

test('the card receives each changed box once from the array it came from',()=>{
 const {sight,doors}=corridor(8,[14]),field=new LampField(sight,[lamp(18)],doors),u=lampFieldUniforms(),textures=lampFieldTextures(u,field,2.6),sent:{box:THREE.Box3;layer:number;same:boolean}[]=[];
 assert.equal(u.lampMix.value.x,2.6);assert.equal(u.lampNotes.value.format,THREE.RGFormat);
 const renderer={copyTextureToTexture(from:THREE.DataTexture,to:THREE.DataArrayTexture,box:THREE.Box3,at:THREE.Vector3){sent.push({box:box.clone(),layer:at.z,same:from.image.data===to.image.data});}} as unknown as THREE.WebGLRenderer;
 field.setPower(0,3);field.follow([{progress:0}],{x:0,z:0},.1);textures.update(renderer);assert.equal(sent.length,3);assert.ok(sent.every(s=>s.same&&s.layer===0));textures.update(renderer);assert.equal(sent.length,3);textures.dispose();
});

test('a second look at the scene is spent on standing water only, and never on a slope',()=>{
 const near=(kind:string,distance:number)=>[{kind:'hall',distance:1},{kind,distance}];
 assert.equal(mirrorWanted('high','shrine',near('yokocho',9)),true);assert.equal(mirrorWanted('high','shrine',near('yokocho',13)),false);assert.equal(mirrorWanted('high','shrine',near('bath',2)),false);
 assert.equal(mirrorWanted('high','ultrareal',near('field',2)),false);assert.equal(mirrorWanted('high','circus',near('yokocho',2)),false);assert.equal(mirrorWanted('high','orchestra',near('hall',2)),true);
 assert.equal(mirrorWanted('ultra','ultrareal',[]),true);assert.equal(mirrorWanted('ultra','mountain',near('field',2)),false);for(const q of ['low','medium'] as const)assert.equal(mirrorWanted(q,'shrine',near('yokocho',1)),false);
});

test('the real light gives what the map leaves to it, at every moment of the change and of a lamp that sinks',()=>{
 const at=(id:number,x:number,power:number)=>({id,position:{x,y:2.7,z:0},floor:0,color:'#ffffff',shadowPosition:{x,y:2.4,z:0},power}),slot=(f:ReturnType<typeof at>)=>({current:f,target:f,gain:1}),viewer=new THREE.Vector3(0,1.68,2);
 const shadow=new FixtureShadow(new THREE.Scene()),lampPower=5.46,mapGain=2.6*.86;shadow.configure('high',false);shadow.gain=handover(mapGain,lampPower);shadow.tone.set(1,.9,.8);
 for(const [power,level] of [[7,1],[7,.4],[3.5,1],[7,0]]){for(let i=0;i<12;i++){shadow.update([slot(at(power*10,1,power))],viewer,.05,i*50,false,()=>level);assert.ok(Math.abs(shadow.light.intensity-shadow.share*mapGain*lampPower*power/7*level)<1e-9);}}
 assert.ok(Math.abs(shadow.light.color.g-.9)<1e-6);
 for(const nonsense of [NaN,Infinity,-1]){shadow.update([slot(at(70,1,7))],viewer,.05,900,false,()=>nonsense);assert.equal(shadow.light.intensity,0);}
 // Walking from one lamp to the next, with the slots fading at their own pace.
 const lights=new FixtureLighting(),pair=[at(1,1,7),at(2,9,7)];let owners=0,last=-1;for(let i=0;i<120;i++){
  viewer.x=i*.1;if(i%13===0)lights.select(viewer,0,pair,[],1);lights.step(1/60);shadow.update(lights.slots,viewer,1/60,i*1000/60,false);
  assert.ok(Math.abs(shadow.light.intensity-shadow.share*mapGain*lampPower)<1e-9,`frame ${i}`);const id=shadow.owned?.id??last;if(id!==last){owners++;last=id;}
 }
 assert.ok(owners>=2);
});

test('a lamp without a shadow of its own stays with the map until a pass is free, and nobody waits for long',()=>{
 const f={id:1,position:{x:1,y:2.7,z:0},floor:0,color:'#ffffff',shadowPosition:{x:1,y:2.4,z:0}},slots=[{current:f,target:f,gain:1}],viewer=new THREE.Vector3(0,1.68,2),shadow=new FixtureShadow(new THREE.Scene()),pass=new PassSlot();shadow.configure('high',false);
 let drawn=false,mirrors=0,lamps=0;for(let i=0;i<120;i++){
  shadow.update(slots,viewer,1/60,i*1000/60,true);const want=shadow.want,first=i===0,winner=pass.next(i,[...(want?[want]:[]),'mirror'] as SlotUser[]);if(winner!==want)shadow.defer();
  if(shadow.light.shadow.needsUpdate){drawn=true;lamps++;assert.ok(first||winner!=='mirror','one extra pass a frame');}if(winner==='mirror')mirrors++;
  if(shadow.light.intensity>0)assert.ok(drawn&&shadow.share>0);
 }
 assert.ok(shadow.share>.7);assert.ok(lamps>20&&mirrors>40,`${lamps} ${mirrors}`);
 // Turned down by a colleague pass from the start: dark and with the map.
 const late=new FixtureShadow(new THREE.Scene());late.configure('high',false);late.update([],viewer,.016,0,false);for(let i=1;i<9;i++){late.update(slots,viewer,.016,i*16,false);if(late.want){assert.equal(late.want,'lamp-new');late.defer();assert.equal(late.light.intensity,0);assert.equal(late.share,0);assert.equal(late.light.shadow.needsUpdate,false);}}
});

test('map, real light and streak agree on the colour and strength of a dull lamp',()=>{
 const hex='#c09b81',c=new THREE.Color(hex),dull:FieldLamp={...lamp(8),color:[c.r,c.g,c.b]},pale=.25,f=new LampField(corridor(8).sight,[dull],[],8,pale),p=(Math.floor(-f.minZ*2)*f.width+Math.floor((8-f.minX)*2))*4,map=[0,1,2].map(k=>(f.tint[p+k]/255)**2);
 const shadow=new FixtureShadow(new THREE.Scene());shadow.configure('high',false);shadow.pale=pale;const one={id:1,position:{x:8,y:2.7,z:0},floor:0,color:hex,shadowPosition:{x:8,y:2.4,z:0}};for(let i=0;i<9;i++)shadow.update([{current:one,target:one,gain:1}],new THREE.Vector3(8,1.68,2),.05,i*50,false);
 shadow.light.color.toArray().forEach((v,k)=>assert.ok(Math.abs(v-map[k])<.01,`light ${v} ${map[k]}`));
 const u=lampFieldUniforms(),s=new LampStreaks(u,{pale});s.select({x:0,y:1.68,z:0},0,[dull],()=>true,()=>true);for(let i=0;i<9;i++)s.step(.05);u.streakColor.value[0].toArray().forEach((v,k)=>assert.ok(Math.abs(v/7-map[k])<.01,`streak ${v/7} ${map[k]}`));
});

test('a door changes exactly what a new map with that door open would show',()=>{
 const layout=createSectorLayout(17,'shrine'),lamps=layout.walked.filter(c=>c.section!=='room'&&(c.x*3+c.z*5)%7===0&&Math.hypot(c.x,c.z)<22).map(c=>lamp(c.x*4+.3,c.z*4-.2)),make=(open:ReadonlySet<number>)=>{const doors=layout.doors.map((spec,i)=>({spec,progress:open.has(i)?1:0}));return new LampField(createLampSight('shrine',layout,doors),lamps,doors,4);};
 const near=layout.doors.map((d,i)=>({i,d})).filter(({d})=>Math.hypot(d.x,d.z)<80).slice(0,12).map(o=>o.i),field=make(new Set()),states=layout.doors.map(()=>({progress:0}));assert.ok(near.length>6);
 for(const i of near)states[i].progress=1;settle(field,states);const fresh=make(new Set(near)),shut=make(new Set());let worst=0,moved=0;
 for(let p=0;p<fresh.light.length;p+=4){const a=halfAt(field,p+3),b=halfAt(fresh,p+3);worst=Math.max(worst,Math.abs(a-b)/(b+.05));if(Math.abs(b-halfAt(shut,p+3))>.05)moved++;}
 assert.ok(worst<.02,`${worst}`);assert.ok(moved>200,`${moved} texels`);
 for(const i of near)states[i].progress=0;settle(field,states);let left=0;for(let p=0;p<fresh.light.length;p+=4)left=Math.max(left,Math.abs(halfAt(field,p+3)-halfAt(shut,p+3))/(halfAt(shut,p+3)+.05));assert.ok(left<.02,`${left}`);
});
