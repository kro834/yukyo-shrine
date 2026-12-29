import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Sculpt,handOver} from '../app/figures/sculpt.ts';
import {Rig} from '../app/figures/rig.ts';
import {Stride} from '../app/figures/stride.ts';
import {skirt} from '../app/figures/cloth.ts';
import {bipedBones,bipedLimbs} from '../app/figures/biped.ts';
import {face,mound} from '../app/figures/relief.ts';
import {hand} from '../app/figures/hand.ts';
import {Bend,outline} from '../app/figures/bend.ts';
import type {Frame} from '../app/figures/figure.ts';

const CLOTH={color:'#443c34',rough:.9,weave:1};
const STATURE={hips:.98,spine:1.13,chest:1.36,neck:1.58,head:1.70,shoulder:[.185,1.53,0],elbow:[.215,1.20,0],wrist:[.225,.90,.04],stance:.095} as const;
/** Share of triangles whose winding agrees with their vertex normals, and whose normals point away from `inside`. */
function facing(g:THREE.BufferGeometry,inside:(p:THREE.Vector3)=>THREE.Vector3){
 const p=g.getAttribute('position'),n=g.getAttribute('normal'),i=g.index!.array,a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),m=new THREE.Vector3();let wound=0,out=0,all=0;
 for(let t=0;t<i.length;t+=3){a.fromBufferAttribute(p,i[t]);b.fromBufferAttribute(p,i[t+1]);c.fromBufferAttribute(p,i[t+2]);m.set(0,0,0);for(let k=0;k<3;k++)m.add(new THREE.Vector3().fromBufferAttribute(n,i[t+k]));const mid=a.clone().add(b).add(c).divideScalar(3),wind=b.sub(a).cross(c.sub(a));if(wind.length()<1e-12)continue;all++;if(wind.dot(m)>0)wound++;if(m.dot(mid.sub(inside(mid)))>0)out++;}
 return {wound:wound/all,out:out/all};
}
void test('every kind of surface faces outwards, so shadows, back faces and lights agree',()=>{
 const axis=(p:THREE.Vector3)=>new THREE.Vector3(0,p.y,0),centre=()=>new THREE.Vector3();
 const cases:[string,(s:Sculpt)=>void,(p:THREE.Vector3)=>THREE.Vector3][]=[
  ['rising loft',s=>s.loft([{at:[0,0,0],rx:.2},{at:[0,1,0],rx:.1}],{level:true,stuff:CLOTH,bind:'b'}),axis],
  ['falling loft',s=>s.loft([{at:[0,1,0],rx:.1},{at:[0,0,0],rx:.2}],{level:true,stuff:CLOTH,bind:'b'}),axis],
  ['limb',s=>s.limb([[0,1,0],[0,.5,0],[0,0,0]],[.05,.04,.03],{stuff:CLOTH,bind:'b'}),axis],
  ['strand',s=>s.strand([[0,1,0],[0,.5,0],[0,0,0]],.02,.01,{stuff:CLOTH,bind:'b'}),axis],
  ['rope',s=>s.rope([[0,1,0],[0,.5,0],[0,0,0]],.03,{stuff:CLOTH,bind:'b'}),axis],
  ['ball',s=>s.ball([0,0,0],[.2,.3,.1],{stuff:CLOTH,bind:'b'}),centre],
  ['slab',s=>s.slab([0,0,0],[.2,.3,.1],{stuff:CLOTH,bind:'b',turn:[.3,.2,.1]}),centre],
 ];
 for(const [name,build,inside] of cases){const s=new Sculpt();s.bone('b',null,[0,0,0]);build(s);const f=facing(s.geometry(),inside);assert.ok(f.wound>.97,name+' winding '+f.wound);assert.ok(f.out>.95,name+' normals '+f.out);}
 const s=new Sculpt();s.bone('b',null,[0,0,0]);face(s,{at:[0,1,0],width:.08,height:.11,relief:(x,y)=>.02*mound(x,y,0,0,.02,.04),stuff:CLOTH,bind:'b'});
 const g=s.geometry(),n=g.getAttribute('normal');let front=0;for(let i=0;i<n.count;i++)if(n.getZ(i)>0)front++;assert.ok(front/n.count>.85,'a face looks towards +z');assert.ok(facing(g,()=>new THREE.Vector3(0,1,-.2)).wound>.97);
});
void test('skin weights always add up exactly and name existing bones',()=>{
 const s=new Sculpt();bipedBones(s,STATURE);const robe=skirt({top:.97,knee:.5,hem:.04,knees:[.2,.17],hems:[.27,.22]});robe.bones(s);
 s.loft([{at:[0,.04,0],rx:.27,rz:.22},{at:[0,1,0],rx:.17,rz:.13}],{level:true,stuff:CLOTH,bind:robe.bind});s.limb([[.2,1.5,0],[.21,1.2,0],[.22,.9,0]],[.05,.04,.03],{stuff:CLOTH,bind:handOver(['armL','foreL'],[1.2],.04)});hand(s,{parent:'handL',at:[.225,.9,.04],side:1,stuff:CLOTH});
 const g=s.geometry(),w=g.getAttribute('skinWeight') as THREE.BufferAttribute,k=g.getAttribute('skinIndex');
 for(let i=0;i<w.count;i++){const raw=w.array as Uint8Array;assert.equal(raw[i*4]+raw[i*4+1]+raw[i*4+2]+raw[i*4+3],255);for(let c=0;c<4;c++)assert.ok(k.getComponent(i,c)<s.names.length);}
 assert.throws(()=>s.ball([0,0,0],[1,1,1],{stuff:CLOTH,bind:'nobody'}),/No bone nobody/);
});
void test('baked occlusion darkens the inside of a hood and leaves a bare shoulder bright',()=>{
 const s=new Sculpt();s.bone('b',null,[0,0,0]);s.loft([{at:[0,0,0],rx:.2},{at:[0,1.2,0],rx:.2}],{around:30,steps:40,level:true,stuff:CLOTH,bind:'b'});const outer=s.vertices;s.loft([{at:[0,.1,0],rx:.12},{at:[0,1.1,0],rx:.12}],{around:30,steps:40,level:true,stuff:CLOTH,bind:'b'});
 const tone=s.geometry().getAttribute('tone').array as Uint8Array,mean=(a:number,b:number)=>{let t=0;for(let i=a;i<b;i++)t+=tone[i*4+3];return t/(b-a);};
 assert.ok(mean(0,outer)>200,'open side '+mean(0,outer));assert.ok(mean(outer,tone.length/4)<110,'hidden side '+mean(outer,tone.length/4));
});
const skeleton=()=>{const s=new Sculpt();bipedBones(s,STATURE);const robe=skirt({top:.97,knee:.5,hem:.04,knees:[.2,.17],hems:[.27,.22]});robe.bones(s);const r=new Rig(s);bipedLimbs(r);robe.springs(r);return r;};
void test('a leg reaches its footfall, bends its knee forwards and never stretches',()=>{
 const r=skeleton(),target=new THREE.Vector3(),pole=new THREE.Vector3(0,0,1),out=new THREE.Vector3(),knee=new THREE.Vector3();
 for(const [y,z] of [[.09,0],[.2,.35],[.1,-.3],[.45,.3]]){r.rest();r.bone('hips').position.y=.92;r.solve();target.set(.095,y,z);r.reach('legL',target,pole);assert.ok(r.at('footL',out).distanceTo(target)<1e-4,'foot at '+y+','+z);r.at('shinL',knee);const hip=r.at('thighL',new THREE.Vector3());assert.ok(Math.abs(hip.distanceTo(knee)-r.joint('thighL').distanceTo(r.joint('shinL')))<1e-5);const mid=hip.clone().lerp(target,hip.distanceTo(knee)/(hip.distanceTo(knee)+knee.distanceTo(target)));assert.ok(knee.z>=mid.z-1e-4,'knee forward');}
 // A target out of reach straightens the leg instead of tearing it off.
 r.rest();r.solve();r.reach('legL',target.set(.095,-3,0),pole);assert.ok(r.at('footL',out).y>-.05);
});
void test('hanging cloth comes to rest where it was modelled, survives hitches and drapes over a raised knee',()=>{
 const r=skeleton(),here=new THREE.Vector3(3,0,-5),tip=(name:string,at:readonly [number,number,number])=>r.at(name,new THREE.Vector3(),at);
 r.rest();r.solve();for(let i=0;i<90;i++)r.settle(here,.7,1/60);
 assert.ok(tip('hem0b',[0,.04,.22]).distanceTo(new THREE.Vector3(0,.04,.22))<.06,'front hem rests '+tip('hem0b',[0,.04,.22]).toArray());
 for(const dt of [1/240,1/30,.08,.4]){for(let i=0;i<40;i++){here.x+=3*Math.min(dt,.1);r.settle(here,.7+.4*Math.sin(i),dt);for(const b of r.bones)for(const v of [b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w])assert.ok(Number.isFinite(v));}}
 r.still();r.rest();r.bone('hips').position.y=.9;r.solve();r.reach('legL',new THREE.Vector3(.095,.34,.42),new THREE.Vector3(0,0,1));for(let i=0;i<30;i++)r.settle(here,.7,1/60);
 const line=[tip('hem0',[0,.97,.146]),tip('hem0b',[0,.5,.17]),tip('hem0b',[0,.04,.22])],front=(y:number)=>{for(let i=0;i<2;i++){const a=line[i],b=line[i+1];if(y<=a.y&&y>=b.y)return a.z+(b.z-a.z)*(a.y-y)/(a.y-b.y);}return Infinity;};
 const hip=r.at('thighL',new THREE.Vector3()),knee=r.at('shinL',new THREE.Vector3()),foot=r.at('footL',new THREE.Vector3());assert.ok(knee.z>.3,'the knee is up');
 for(const p of [hip.clone().lerp(knee,.6),knee,knee.clone().lerp(foot,.5),foot])assert.ok(front(p.y)>p.z+.02,'cloth '+front(p.y)+' hangs in front of the leg at '+p.y.toFixed(2)+', '+p.z.toFixed(2));
 assert.ok(line[2].y<line[1].y&&line[1].y<line[0].y,'and still falls downwards');
 // A paused clock holds everything still.
 const held=r.bones.map(x=>x.quaternion.toArray().join());r.settle(here,.7,0);r.settle(here,.7,0);r.bones.forEach((x,i)=>x.quaternion.toArray().forEach((v,k)=>assert.ok(Math.abs(v-Number(held[i].split(',')[k]))<1e-6)));
});
void test('a planted foot does not slide, at any pace and while turning',()=>{
 for(const [speed,turn] of [[1.2,0],[3.4,.6],[8,0],[16,0]]){
  const s=new Stride([{x:-.1,z:0,phase:0},{x:.1,z:0,phase:.5}]),e={position:{x:0,z:0},facing:0,floor:0,brain:{mode:'patrol'}};let worst=0,steps=0;const old=[{x:0,z:0,load:0},{x:0,z:0,load:0}];
  for(let i=1;i<=300;i++){e.facing+=turn/60;e.position.x+=Math.sin(e.facing)*speed/60;e.position.z+=Math.cos(e.facing)*speed/60;s.sample(e,i*1000/60);const c=Math.cos(e.facing),n=Math.sin(e.facing);
   s.feet.forEach((f,k)=>{const x=e.position.x+f.x*c+f.z*n,z=e.position.z-f.x*n+f.z*c,o=old[k];if(i>20&&f.load&&o.load)worst=Math.max(worst,Math.hypot(x-o.x,z-o.z));if(f.load&&!o.load)steps++;old[k]={x,z,load:f.load};if(i>20)assert.ok(Math.hypot(f.x,f.z)<1.1,'foot stays under the body at '+speed);});}
  assert.ok(worst<1e-6,'slid '+worst+' at '+speed);assert.ok(steps>=8,'takes steps at '+speed+': '+steps);
 }
 // Breaking into a run from a stand must not leave both legs hopping in time.
 for(const speed of [2.5,5,7,11,16]){
  const s=new Stride([{x:-.1,z:0,phase:0},{x:.1,z:0,phase:.5}]),e={position:{x:0,z:0},facing:0,floor:0,brain:{mode:'chase'}};let together=0,all=0;for(let i=0;i<20;i++)s.sample(e,i*1000/60);
  for(let i=20;i<260;i++){e.position.z+=speed/60;s.sample(e,i*1000/60);if(i>80){all++;if(Math.abs(s.feet[0].z-s.feet[1].z)<.12)together++;}}
  assert.ok(together/all<.45,'legs alternate at '+speed+': '+together/all);
 }
 const s=new Stride([{x:-.1,z:0,phase:0},{x:.1,z:0,phase:.5}]),e={position:{x:0,z:0},facing:0,floor:0,brain:{mode:'patrol'}};s.sample(e,0);e.position.z=.05;s.sample(e,16);const before=JSON.stringify(s.feet);s.sample(e,16);assert.equal(JSON.stringify(s.feet),before,'a repeated clock value is a pause');
});
void test('whoever halts has both feet down within a quarter of a second, whatever the step was',()=>{
 for(const speed of [1,3,8.5])for(let phase=0;phase<24;phase++){
  const s=new Stride([{x:-.1,z:0,phase:0},{x:.1,z:0,phase:.5}]),e={position:{x:0,z:0},facing:0,floor:0,brain:{mode:'patrol'}};let i=0,rest=0;const old=[{x:0,z:0,y:0,pitch:0},{x:0,z:0,y:0,pitch:0}],keep=()=>s.feet.forEach((f,k)=>{old[k]={x:f.x,y:f.y,z:f.z,pitch:f.pitch};});
  for(;i<60+phase;i++){e.position.z+=speed/60;s.sample(e,i*1000/60);}keep();
  for(let k=1;k<=60;k++,i++){s.sample(e,i*1000/60);s.feet.forEach((f,n)=>{const o=old[n],way=Math.hypot(f.x-o.x,f.y-o.y,f.z-o.z);if(way>4e-4)rest=k/60;assert.ok(way<.30,`a foot jumps ${way} at ${speed}`);assert.ok(Math.abs(f.pitch-o.pitch)<.42);});keep();}
  assert.ok(rest<=.25,`rest after ${rest} s at ${speed} m/s, phase ${phase}`);assert.ok(s.feet.every((f,n)=>Math.hypot(f.x-s.homes[n].x,f.z)<=.046&&f.load===1),'both feet are home');
 }
});
void test('feet that were drawn in unseen start again from under the body',()=>{
 const s=new Stride([{x:-.1,z:0,phase:0},{x:.1,z:0,phase:.5}]),e={position:{x:0,z:0},facing:0,floor:0,brain:{mode:'chase'}};for(let i=0;i<50;i++){e.position.z+=8/60;s.sample(e,i*1000/60);}
 s.gather();assert.deepEqual(s.feet.map(f=>[f.x,f.y,f.z,f.load,f.pitch]),[[-.1,0,0,1,0],[.1,0,0,1,0]]);
});
void test('the hem of a being that stops to listen comes to rest sooner, and hangs where it would have hung',()=>{
 const rest=(haste:number)=>{const r=skeleton(),here=new THREE.Vector3(),low=new THREE.Vector3(),was=new THREE.Vector3();r.rest();r.solve();for(let i=0;i<90;i++){here.z+=3/60;r.settle(here,0,1/60);}r.haste=haste;let last=0;for(let i=1;i<=240;i++){r.settle(here,0,1/60);r.at('hem0b',low,[0,.04,.22]);if(low.distanceTo(was)>4e-4)last=i/60;was.copy(low);}return {last,low};};
 const slow=rest(1),quick=rest(3);assert.ok(quick.last<slow.last*.6,quick.last+' s against '+slow.last);assert.ok(quick.low.distanceTo(slow.low)<.01);
});
void test('a chain too long for its place lies down on the floor, outwards',()=>{
 const r=skeleton(),here=new THREE.Vector3(),low=new THREE.Vector3();for(let i=0;i<120;i++){r.rest();r.bone('hips').position.y=.62;r.solve();r.settle(here,0,1/60);}
 r.at('hem0b',low,[0,.04,.22]);assert.ok(low.y>-.03,'under the floor '+low.y);assert.ok(low.z>.2,'it lies in front '+low.z);
});
void test('a bent back passes under a metre and a hand, keeps its feet and gives back what it took',()=>{
 const s=new Sculpt();bipedBones(s,STATURE);s.bone('hat',null,[0,1.8,0]);s.ball([0,1.72,0],[.11,.11,.11],{stuff:CLOTH,bind:'head'});s.ball([0,1.95,0],[.15,.15,.15],{stuff:CLOTH,bind:'hat'});s.loft([{at:[0,.9,0],rx:.16},{at:[0,1.55,0],rx:.18}],{level:true,stuff:CLOTH,bind:handOver(['hips','spine','chest'],[1.1,1.3],.05)});for(const [k,x] of [['L',.095],['R',-.095]] as const)s.limb([[x,.95,0],[x,.5,.02],[x,.09,0]],[.06,.05,.04],{stuff:CLOTH,bind:handOver(['foot'+k,'shin'+k,'thigh'+k],[.12,.5],.03)});
 const g=s.geometry(),r=new Rig(s);bipedLimbs(r);const bend=new Bend(r,outline(s,g)),stride=new Stride([{x:-.095,z:0,phase:0},{x:.095,z:0,phase:.5}]),f={rig:r,stride} as unknown as Frame,at=new THREE.Vector3(),skin=g.getAttribute('position'),bones=g.getAttribute('skinIndex'),share=g.getAttribute('skinWeight').array,highest=()=>{let y=0;for(let i=0;i<skin.count;i++)if(share[i*4]>250)y=Math.max(y,at.fromBufferAttribute(skin,i).sub(s.joints[bones.getX(i)]).applyMatrix4(r.frames[bones.getX(i)]).y);return y;},pose=(k:number)=>{r.rest();r.solve();const before=r.at('footL',new THREE.Vector3()),bent=bend.apply(f,k,1);r.solve();return {bent,moved:before.distanceTo(r.at('footL',at)),top:highest(),head:r.at('head',new THREE.Vector3())};};
 const up=pose(0);assert.ok(!up.bent);const low=pose(1);assert.ok(low.top<1.05,'still '+low.top);assert.ok(low.moved<.002,'a foot moved '+low.moved);assert.ok(low.head.z>.25,'the head goes forward');
 let last=up.head;for(let i=1;i<=50;i++){const now=pose(i/50).head;assert.ok(now.distanceTo(last)<.09,'no leap at '+i/50);last=now;}
});
void test('a body that crawls sways, it does not tremble: the bend follows a breath without steps, in the back and in the hands on the floor',()=>{
 const s=new Sculpt(.5);bipedBones(s,STATURE);s.ball([0,1.20,0],[.17,.30,.11],{stuff:CLOTH,bind:'chest'});s.ball([0,1.76,.02],[.10,.13,.11],{stuff:CLOTH,bind:'head'});for(const side of [1,-1]){const k=side>0?'L':'R';s.ball([side*.225,1.05,.02],[.04,.17,.04],{stuff:CLOTH,bind:'fore'+k});s.ball([side*.225,.82,.04],[.04,.09,.03],{stuff:CLOTH,bind:'hand'+k});s.ball([side*.095,.25,0],[.05,.25,.05],{stuff:CLOTH,bind:'shin'+k});}
 const g=s.geometry(),r=new Rig(s);bipedLimbs(r);const bend=new Bend(r,outline(s,g)),stride=new Stride([{x:-.095,z:0,phase:0},{x:.095,z:0,phase:.5}]),f={rig:r,stride} as unknown as Frame,names=['chest','head','handL','handR'],way=names.map(()=>[] as THREE.Vector3[]);
 for(let i=0;i<120;i++){r.rest();r.bone('spine').rotation.x=.10+.06*Math.sin(i/40);r.bone('armL').rotation.x=.12*Math.sin(i/30);r.bone('hips').position.y-=.01*Math.sin(i/25);r.solve();bend.apply(f,1,1);r.solve();names.forEach((n,k)=>way[k].push(r.at(n,new THREE.Vector3(),[0,s.joints[s.names.indexOf(n)].y-.25,0])));}
 way.forEach((w,k)=>{let most=0;for(let i=2;i<w.length;i++)most=Math.max(most,w[i].clone().add(w[i-2]).addScaledVector(w[i-1],-2).length());assert.ok(most<4e-4,names[k]+' trembles by '+(most*1000).toFixed(2)+' mm');});
});
