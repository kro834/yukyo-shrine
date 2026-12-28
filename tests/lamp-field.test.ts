import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {LampField,fadeShare,noteRegion,storeyAt,type FieldLamp,type Region} from '../app/lamp-field.ts';
import {LAMP_NOTES,lampFieldFinish,lampFieldTextures,lampFieldUniforms,lampLevelGLSL} from '../app/lamp-field-finish.ts';
import {lampFinish,lampHaloFinish} from '../app/lamp-finish.ts';
import {wornFloor} from '../app/worn-floor.ts';
import {floorSheen,floorMirrorUniforms,mirrorWanted} from '../app/floor-mirror.ts';
import {Sightlines,type SightWall} from '../app/sightlines.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {createLampSight} from '../app/world-sight.ts';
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

test('a lamp behind a closed door gives nothing until it opens, and nothing again once it is shut',()=>{
 const {sight,doors}=corridor(8,[14]),field=new LampField(sight,[lamp(18)],doors),states=[{progress:0}];
 assert.equal(field.levelAt(10,0,0),0);assert.ok(field.levelAt(18,0,0)>1);
 states[0].progress=1;field.follow(states,{x:0,z:0},.016);const first=field.levelAt(10,0,0);assert.ok(first>0);settle(field,states);const open=field.levelAt(10,0,0);assert.ok(open>first*10);
 // A lamp that dies while the door stands open must not leave its light behind when the door shuts.
 field.setPower(0,2);settle(field,states);assert.ok(Math.abs(field.levelAt(10,0,0)/open-2/7)<.001);
 states[0].progress=0;settle(field,states);assert.ok(field.levelAt(10,0,0)<1e-6);
});

test('a lamp over the border of two cells lights both sides alike',()=>{
 const {sight}=corridor(8),field=new LampField(sight,[lamp(14)]);for(const d of [2.25,6.25,10.25])assert.ok(Math.abs(field.levelAt(14-d,.25,0)/field.levelAt(14+d,.25,0)-1)<.02);
});

test('every fade sends its own box, and one call works out one change at most',()=>{
 const {sight,doors}=corridor(64,[14,214]),lamps=[lamp(18),lamp(218),lamp(100)],field=new LampField(sight,lamps,doors),states=[{progress:1},{progress:1}],viewer={x:116,z:0};
 field.follow(states,viewer,0);assert.equal(doors.filter(d=>d.progress>0).length,1);field.follow(states,viewer,0);assert.equal(doors.filter(d=>d.progress>0).length,2);
 assert.equal(field.follow([{progress:1},{progress:1}],{x:60,z:0},.02),true);
 assert.equal(field.dirty.length,2);const [a,b]=[...field.dirty].sort((p,q)=>p.x1-q.x1);assert.ok(b.x1-a.x2>200,'doors 200 m apart are two uploads');for(const r of field.dirty)assert.ok(r.x2-r.x1<=8*8&&r.z2-r.z1<=8*3);
 field.dirty.length=0;settle(field,states,{x:60,z:0});assert.equal(field.dirty.length,1,'repeated boxes are one box, and the far door was finished at once');
 field.setPower(0,0);field.setPower(1,0);field.setPower(2,0);field.follow(states,viewer,0);assert.equal([0,1,2].filter(i=>field.powerOf(i)===0).length,0,'nothing fades while time stands still');
 field.follow(states,viewer,.6);field.follow(states,viewer,.6);field.follow(states,viewer,.6);assert.deepEqual([0,1,2].map(i=>field.powerOf(i)),[0,0,0]);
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
});

test('boards are worn along corridors, round bends and up to doors, not across rooms',()=>{
 const cells=[cell(0,0),cell(1,0),cell(2,0),cell(2,1)],walls:SightWall[]=[...[0,4,8].map(x=>({x,z:-2,alongX:true})),{x:0,z:2,alongX:true},{x:4,z:2,alongX:true},{x:10,z:0,alongX:false},{x:10,z:4,alongX:false},{x:6,z:4,alongX:false},{x:-2,z:0,alongX:false},{x:8,z:6,alongX:true}];
 for(let x=20;x<24;x++)for(let z=0;z<4;z++)cells.push(cell(x,z));
 const doors=[{spec:{x:8,z:6,alongX:true},progress:0}],field=new LampField(new Sightlines([{cells,walls:walls.slice(0,-1),doors,enclosed:false}]),[],doors),off=(x:number,z:number)=>field.notes[(Math.floor((z-field.minZ)*2)*field.width+Math.floor((x-field.minX)*2))*2]/255*2;
 assert.ok(off(4.1,.1)<.4);assert.ok(off(2.1,.1)<.4&&off(5.9,.1)<.4,'the line does not break between cells');assert.ok(off(4.1,1.6)>1.4);
 assert.ok(off(8.1,3)<.4&&off(8.1,5.8)<.4,'to the closed door');assert.ok(off(9.6,-.1)>1.4&&off(8.1,-1.6)>1.4,'the outside of the bend');
 for(const [x,z] of [[84,4],[86,8],[88.1,8.1]])assert.equal(off(x,z),2);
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
 const plain=new THREE.MeshStandardMaterial();lampFieldFinish(plain,u,true);const text=compile(plain).fragmentShader;assert.ok(!text.includes('lampNotes'),'other surfaces do not spend a sampler on it');assert.match(text,/lampVoltage\(streakLamp/);
 const halo=(w?:typeof u)=>{const m=new THREE.PointsMaterial();lampHaloFinish(m,w,w?3:null);const s={uniforms:{} as Record<string,THREE.IUniform>,vertexShader:THREE.ShaderLib.points.vertexShader,fragmentShader:THREE.ShaderLib.points.fragmentShader};m.onBeforeCompile(s as unknown as Parameters<typeof m.onBeforeCompile>[0],undefined as unknown as THREE.WebGLRenderer);return s;};
 assert.match(halo(u).vertexShader,/lampHaloBurn=lampNote\(/);assert.match(halo(u).fragmentShader,/lampHaloDistance\)\*lampHaloBurn;/);assert.equal(halo(u).uniforms.lampNotes,u.lampNotes);assert.ok(!halo().vertexShader.includes('lampNote'));
 assert.equal(wornFloor(plain,u),false);assert.ok(lampLevelGLSL(null).includes('return 0.0'));assert.ok(LAMP_NOTES.includes('#ifndef'));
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
