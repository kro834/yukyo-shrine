import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {THROW,ThrownBells,WARD,Wards,throwArc,type ItemPickup} from '../app/item-bag.ts';
import {createItemMeshes} from '../app/item-mesh.ts';
import {createMagatamaMeshes} from '../app/magatama-mesh.ts';
import type {Bead} from '../app/magatama.ts';
import {createMirrorMeshes} from '../app/mirror-mesh.ts';
import {createNoteMeshes} from '../app/note-mesh.ts';
import {LORE} from '../app/lore.ts';
import {createHand,takeSlots} from '../app/relics/hand.ts';
import {TAKE} from '../app/relics/motion.ts';
import {createRelics,relicShape,type RelicEye} from '../app/relics/relics.ts';

const close=(a:number,b:number,e=1e-9,why='')=>assert.ok(Math.abs(a-b)<=e,`${why} ${a} is not ${b}`);
const bead=(id:string,color:Bead['color'],x:number,z=0):Bead=>({id,color,position:{x,z},floor:0,collected:false,offered:false,home:{x,z,floor:0}});
/** A visitor at the origin who sees everything, unless told otherwise. */
const night=(phone=false)=>{
 const scene=new THREE.Scene(),relics=createRelics({stage:'shrine',phone,lit(){},offline:true}),camera=new THREE.PerspectiveCamera(70,16/9,.08,180);camera.position.set(0,1.68,0);camera.updateMatrixWorld();
 const eye:RelicEye={camera,sees:()=>true,eyes:1,torch:0,lessMotion:false,height:720};let clock=0;
 return {scene,relics,camera,eye,named:(name:string)=>scene.children.filter(o=>o.name===name) as THREE.Mesh[],step:(dt=.05)=>relics.step(clock+=dt,eye),get clock(){return clock;}};
};
const shapeOf=(m:THREE.Mesh)=>(['near','mid','far'] as const).find(d=>(['blue','red','gold'] as const).some(n=>Object.values(relicShape(n,d).ties).includes(m.geometry)));

test('one hanging thing is one mesh of the scene, without shadows, gone when it is taken or out of sight',()=>{
 const {scene,relics,eye,named,step}=night(),beads=[bead('a','blue',2),bead('b','red',3),bead('c','gold',4)],at=(x:number)=>({position:{x,z:0},floor:0,collected:false}),notes=LORE.shrine.notes.slice(0,2).map((n,i)=>({id:n.id,...at(5+i)}));
 const mirror={id:'m',...at(-3)},pickups:ItemPickup[]=[{id:'i',kind:'bell',...at(-4)},{id:'j',kind:'ward',...at(-5)}];
 const parts=[createMagatamaMeshes(scene,beads,relics),createNoteMeshes(scene,notes,relics),createMirrorMeshes(scene,[mirror],relics),createItemMeshes(scene,pickups,relics)];
 step();const all=[...beads.map(b=>'magatama-'+b.id),'note-pickup','mirror-pickup','item-pickup'].flatMap(named);assert.equal(all.length,8);
 for(const m of all){assert.ok(m.visible,m.name);assert.equal(m.children.length,0);assert.ok(!m.castShadow&&!m.receiveShadow);assert.ok(m.position.y>.9&&m.position.y<1.1);}
 assert.equal(new Set(all.map(m=>m.material)).size,1,'they share one material');scene.traverse(o=>assert.ok(!(o instanceof THREE.Light)&&!(o instanceof THREE.Sprite)));
 beads[0].collected=true;step();assert.ok(!named('magatama-a')[0].visible);eye.sees=x=>x<0;step();assert.deepEqual(all.filter(m=>m.visible).map(m=>m.name).sort(),['item-pickup','item-pickup','mirror-pickup']);
 for(const p of parts)p.dispose();relics.dispose();assert.equal(scene.children.length,0);
});
test('detail follows the distance and holds on at the border; a phone takes the middle shape',()=>{
 const {scene,relics,step,named}=night(),b=bead('a','blue',9);createMagatamaMeshes(scene,[b],relics);const m=named('magatama-a')[0];
 const at=(x:number)=>{b.position.x=x;step();return shapeOf(m);};assert.equal(at(9),'far');assert.equal(at(7),'far');assert.equal(at(5),'near');assert.equal(at(7),'near');assert.equal(at(9),'far');
 const small=night(true),c=bead('a','blue',3);createMagatamaMeshes(small.scene,[c],small.relics);small.step();assert.equal(shapeOf(small.named('magatama-a')[0]),'mid');
});
test('whoever comes round a corner sees the broad side at once; after that it turns slowly',()=>{
 const {scene,relics,camera,step,named}=night(),b=bead('a','blue',3,0);createMagatamaMeshes(scene,[b],relics);step();const m=named('magatama-a')[0],toward=()=>Math.atan2(camera.position.x-3,camera.position.z);
 assert.ok(Math.abs(m.rotation.y-toward())<.62);camera.position.set(3,1.68,3);step(.05);assert.ok(Math.abs(m.rotation.y-toward())>.8,'it does not snap round');for(let i=0;i<200;i++)step(.05);assert.ok(Math.abs(m.rotation.y-toward())<.62);
});
test('a capture leaves one cloth; the beads lie on it and it goes with the last of them',()=>{
 const {scene,relics,step,named}=night(),beads=[bead('a','blue',4.35),bead('b','red',3.8,.3),bead('c','gold',3.8,-.3),bead('d','blue',-9)],visuals=createMagatamaMeshes(scene,beads,relics),cloth=named('item-bundle')[0];
 const show=()=>{step();visuals.update();};show();assert.ok(!cloth.visible);for(const b of beads.slice(0,3))b.dropped=true;show();assert.ok(cloth.visible);const place=cloth.position.clone();
 for(const id of ['a','b','c']){const m=named('magatama-'+id)[0];assert.ok(Math.hypot(m.position.x-place.x,m.position.z-place.z)<=.2+1e-9);assert.ok(m.position.y>.03&&m.position.y<.07);assert.equal(m.scale.x,1);}
 assert.ok(named('magatama-d')[0].position.y>.9,'the others go on hanging');
 beads[0].collected=true;beads[0].dropped=false;show();assert.deepEqual(cloth.position.toArray(),place.toArray(),'it stays where it was laid');
 for(const b of beads){b.collected=true;b.dropped=false;}show();assert.ok(!cloth.visible);
 // The next capture, somewhere else.
 Object.assign(beads[1],{collected:false,dropped:true,position:{x:-6,z:2}});show();assert.ok(cloth.visible);close(cloth.position.x,-6);
});

const thrown=(terrain?:(z:number)=>number)=>{const bells=new ThrownBells();bells.throw(throwArc({x:0,y:1.6,z:0},0,0,[],p=>terrain?.(p.z)??0),0);return bells;};
test('a thrown bell leaves the hand, lies on the floor, sends out one ring when it is heard, and shrinks away',()=>{
 const n=night(),bells=thrown(),wards=new Wards(),meshes=createItemMeshes(n.scene,[],n.relics);let clock=0;const show=()=>{n.step();meshes.update(clock+=.05,bells,wards);};
 show();const bell=n.named('item-bell')[0],ring=n.named('bell-ring')[0];assert.ok(bell.visible&&!ring.visible);assert.ok(bell.position.x>.1&&bell.position.y<1.6,'from the lower right, not out of the eye');
 for(let i=0;i<60;i++)bells.step(.05,.05,()=>{});assert.ok(bells.items[0].landed);show();close(bell.position.y,.055);
 bells.items[0].heard=true;bells.items[0].rest=.3;show();assert.ok(ring.visible);assert.ok((ring.material as THREE.ShaderMaterial).uniforms.radius.value>1);bells.items[0].rest=1;show();assert.ok(!ring.visible);
 bells.items[0].rest=THROW.restSeconds-.75;show();close(bell.scale.x,.5);bells.items[0].rest=THROW.restSeconds;show();assert.equal(bell.scale.x,0);bells.items.length=0;show();assert.ok(!bell.visible);
 meshes.dispose();assert.equal(n.scene.children.length,0);
});
test('on a terraced stage a bell keeps its world height and the circle of a ward lies on the slope',()=>{
 const terrain=(z:number)=>Math.max(0,-z)*.5,n=night(),bells=thrown(terrain),wards=new Wards(),meshes=createItemMeshes(n.scene,[],n.relics,(_x,z)=>terrain(z)),landing=throwArc({x:0,y:1.6,z:0},0,0,[],p=>terrain(p.z)).points.at(-1)!;
 for(let i=0;i<100;i++)bells.step(.05,.05,()=>{});wards.place({x:0,z:-4},0,false);n.step();meshes.update(0,bells,wards);
 const bell=n.named('item-bell')[0];close(bell.position.y+terrain(bell.position.z),landing.y+.055,1e-6);
 for(const name of ['ward-ring','item-ward']){const m=n.named(name).find(o=>o.visible)!,up=(name==='ward-ring'?new THREE.Vector3(0,1,0):new THREE.Vector3(0,0,1)).applyQuaternion(m.quaternion);close(up.z,Math.sin(Math.atan(.5)),1e-6,name);close(up.x,0,1e-6,name);}
});
test('a ward: its circle closes in the step in which it is armed, it burns once it has done its work, and four fit',()=>{
 const n=night(),bells=new ThrownBells(),wards=new Wards(),meshes=createItemMeshes(n.scene,[],n.relics);let clock=1;const show=(dt=.05)=>{n.step(dt);meshes.update(clock+=dt,bells,wards);},ink=(m:THREE.Mesh)=>(m.material as THREE.ShaderMaterial).uniforms;
 wards.place({x:1,z:2},0,false);show();const sheet=n.named('item-ward').find(m=>m.visible)!,ring=n.named('ward-ring').find(m=>m.visible)!;assert.equal(ink(ring).arm.value,0);assert.equal(ink(ring).rest.value,0);
 while(!wards.placed[0].armed){show();assert.ok(ink(ring).arm.value<1);wards.step(.05,0,[],()=>{});}show();assert.equal(ink(ring).arm.value,1);for(let i=0;i<30;i++)show();assert.equal(ink(ring).rest.value,1);
 close(ink(ring).radius.value,WARD.radius);wards.placed=[];show();const burn=()=>((sheet.material as THREE.Material).userData.own as {relicBurn:{value:number}}).relicBurn.value;assert.ok(sheet.visible);show(.5);assert.ok(burn()>.3&&burn()<1&&ink(ring).burn.value===burn());show(1.5);assert.ok(!sheet.visible&&!ring.visible);
 wards.max=4;for(let i=0;i<4;i++)assert.equal(wards.place({x:i*3,z:0},0,false),'placed');show();assert.equal(n.named('item-ward').filter(m=>m.visible).length,4);assert.equal(n.named('ward-ring').length,4);
 // A new night turns the clock back: its floors are bare, and nothing burns there.
 for(const w of wards.placed)w.arming=0;show();wards.placed=[];clock=0;show();assert.equal(n.named('item-ward').filter(m=>m.visible).length,0);
});

test('the hand: what is taken flies to its slot, a second one waits, and nothing is left over',()=>{
 const {scene,relics,camera,eye}=night(),beads=[bead('a','blue',.2,-1.2),bead('b','red',-.3,-1.2),bead('c','blue',30)];createMagatamaMeshes(scene,beads,relics);const hand=createHand(scene,relics),mesh=hand.root.children[0] as THREE.Mesh;
 let t=0;const view={camera,w:1280,h:720,slots:takeSlots({touch:false,safe:{top:0,right:0,bottom:0,left:0}}),danger:false,lessMotion:false,torch:42},show=(dt=.02)=>{t+=dt;relics.step(t,eye);hand.update(t,view);};
 show();assert.ok(!hand.root.visible);beads[0].collected=true;show();assert.ok(hand.root.visible);assert.equal(hand.root.parent,scene);
 const from=mesh.getWorldPosition(new THREE.Vector3());assert.ok(from.distanceTo(new THREE.Vector3(.2,.95,-1.2))<.15,'it leaves from where it hung');
 beads[1].collected=true;show();for(let i=0;i<Math.ceil(TAKE.calm.away/.02);i++)show();assert.ok(hand.root.visible,'the second one follows');for(let i=0;i<Math.ceil(TAKE.short.away/.02);i++)show();assert.ok(!hand.root.visible);
 beads[2].collected=true;show();assert.ok(!hand.root.visible,'what goes far away was not taken by hand');
 // Less motion, or an interface without places: it fades where it hung.
 beads[0].collected=false;show();view.lessMotion=true;beads[0].collected=true;show();show(.08);assert.ok(hand.root.visible&&(mesh.material as THREE.Material).opacity<.6);show(.1);assert.ok(!hand.root.visible);hand.dispose();
});

test('no light, no sprite, no glow on top, and nothing is made anew in a frame',()=>{
 const files=['geometry','finish','motion','ring','relics','hand'].map(f=>`relics/${f}.ts`).concat('magatama-mesh.ts','item-mesh.ts','mirror-mesh.ts','note-mesh.ts');
 for(const f of files){
  const text=readFileSync(new URL('../app/'+f,import.meta.url),'utf8');for(const no of [/new THREE\.\w*Light\(/,/Sprite/,/AdditiveBlending/,/castShadow=true/,/InstancedMesh\(/])assert.doesNotMatch(text,no,f);
  for(const head of text.matchAll(/^ +(?:update|step)\([^\n]*\{$|^export function takePose\([^\n]*\{$/gm)){
   const from=head.index,indent=/^ */.exec(head[0])![0],end=text.indexOf('\n'+indent+'}',from);assert.ok(end>from,f);assert.doesNotMatch(text.slice(from,end),/new THREE\.|\.clone\(\)|\.map\(|\[\.\.\./,f+' '+head[0].trim().slice(0,30));
  }
 }
});
