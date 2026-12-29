import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {blindSheet,gateLeaf,moonLeaf,platePane} from '../app/house/mover-leaves.ts';
import {createHouseMovers,gatePlates,knock,lifted,raiseGateFrames,slide,type LeafMoment} from '../app/house/movers.ts';
import {UNDER_DECK,underUpperDeck} from '../app/ground-clearance.ts';
import {BLIND,LEAF,MoverRuntime} from '../app/mover-motion.ts';
import type {StageId} from '../app/stage-profile.ts';
import type {WorldMaterials} from '../app/world-materials.ts';
import {STAGES,layoutOf,raised} from './house-bench.ts';
/** The moving leaves in a scene without a picture. */
function house(stage:StageId='shrine',seed=17,{mobile=false,frames=true}={}){
  const layout=layoutOf(stage,seed);if(frames)raised(stage,seed,raiseGateFrames,{mobile});
  const runtime=new MoverRuntime(layout.movers),scene=new THREE.Scene(),finished:THREE.Material[]=[],leaves=createHouseMovers(scene,{plan:layout.movers,runtime,stage,mats:{} as WorldMaterials,finish:m=>finished.push(m),mobile,ground:layout.ground});
  const at=(over:Partial<LeafMoment>={}):LeafMoment=>({eye:{x:0,y:1.68,z:-52},seconds:1,reach:500,sees:()=>true,still:false,...over}),mesh=(name:string)=>scene.getObjectByName(name) as THREE.InstancedMesh;
  return {layout,runtime,scene,finished,leaves,at,mesh};
}
/** Reach of a leaf across its mouth, from the two instances of a pair. */
function reachOf(mesh:THREE.InstancedMesh,pair:number,plane:{x:number;z:number;alongX:boolean}){
  const box=mesh.geometry.boundingBox??(mesh.geometry.computeBoundingBox(),mesh.geometry.boundingBox!),m=new THREE.Matrix4();
  return [0,1].map(s=>{mesh.getMatrixAt(pair*2+s,m);const b=box.clone().applyMatrix4(m);return plane.alongX?[b.min.x-plane.x,b.max.x-plane.x]:[b.min.z-plane.z,b.max.z-plane.z];}).sort((a,b)=>a[0]-b[0]);
}
const about=(a:number,b:number,by=.012)=>assert.ok(Math.abs(a-b)<=by,`${a} is not ${b}`);

test('leaves stay inside their budget, and a phone gets plainer ones',()=>{
  for(const make of [moonLeaf,gateLeaf,blindSheet]){const [fine,plain]=[false,true].map(m=>make(m).index!.count/3);assert.ok(fine<=260,`${make.name} ${fine}`);assert.ok(plain<=fine/2,`${make.name} ${plain}`);}
  assert.equal(platePane().index!.count,6);
});
test('every face of a leaf looks the way its normal says',()=>{
  for(const mobile of [false,true])for(const g of [moonLeaf(mobile),gateLeaf(mobile),platePane()]){
    const p=g.getAttribute('position'),n=g.getAttribute('normal'),i=g.index!,[a,b,c,m]=[0,1,2,3].map(()=>new THREE.Vector3());
    for(let k=0;k<i.count;k+=3){a.fromBufferAttribute(p,i.getX(k));b.fromBufferAttribute(p,i.getX(k+1));c.fromBufferAttribute(p,i.getX(k+2));m.fromBufferAttribute(n,i.getX(k));assert.ok(b.sub(a).cross(c.sub(a)).dot(m)>0,'face '+k/3);}
  }
});
for(const stage of STAGES)test(`${stage}: what stands still leaves the way free`,()=>{
  for(const [seed,mobile] of [[17,false],[2,true]] as const){
    const {kit,layout,pieces,lamps}=raised(stage,seed,raiseGateFrames,{mobile}),planes=[...layout.movers.moons,...layout.movers.gates,...layout.movers.blinds];
    assert.ok(pieces.length||!planes.length);
    for(const p of pieces){
      const long=Math.max(p.max[0]-p.min[0],p.max[2]-p.min[2]);assert.ok(long<=4.4,`${p.material} ${long}`);
      const x=(p.min[0]+p.max[0])/2,z=(p.min[2]+p.max[2])/2,m=planes.reduce((a,b)=>Math.hypot(b.x-x,b.z-z)<Math.hypot(a.x-x,a.z-z)?b:a);
      const [from,to]=m.alongX?[p.min[0]-m.x,p.max[0]-m.x]:[p.min[2]-m.z,p.max[2]-m.z],over=from<LEAF.half-.02&&to>-LEAF.half+.02,at=p.min[1]+p.lift-layout.ground(m.x,m.z,0);
      // On the ridge a sill leans with the path by a finger.
      if(over&&at>.03)assert.ok(at>=LEAF.height-.03*+(stage==='mountain')-1e-6,`${stage} ${seed} ${p.material} hangs at ${at}`);
    }
    assert.ok(lamps.length<=layout.movers.gates.length,`${lamps.length} lights`);
    for(const g of layout.movers.gates)for(const s of gatePlates(kit,g))assert.ok(s.y-s.scale*.17>=LEAF.height);
  }
});
test('on the mountain the boards beside a gate climb the slope with its posts',()=>{
  // Whatever goes past the finish of the kit stays at sea level there, and the pockets gape.
  const {layout,pieces}=raised('mountain',17,raiseGateFrames);
  for(const g of layout.movers.gates){
    const ground=layout.ground(g.x,g.z,0),boards=pieces.filter(p=>Math.hypot((p.min[0]+p.max[0])/2-g.x,(p.min[2]+p.max[2])/2-g.z)<3.4&&Math.min(p.max[0]-p.min[0],p.max[2]-p.min[2])<.002&&p.max[1]-p.min[1]>.5);
    assert.ok(boards.length>=4,`${boards.length}`);for(const b of boards)assert.ok(b.min[1]+b.lift-ground>-.35&&b.min[1]+b.lift-ground<3.6,`${b.min[1]} over ${ground}`);
  }
});
test('the same night raises the same joinery',()=>{const [a,b]=[0,1].map(()=>raised('outer',5,raiseGateFrames).pieces);assert.deepEqual(a,b);});
test('shut leaves meet in the middle, open ones leave the mouth',()=>{
  const {layout,runtime,leaves,at,mesh}=house();for(const m of runtime.moons)m.pair.set(0);leaves.update(at());
  const door=layout.movers.moons[3],[l,r]=reachOf(mesh('moon-doors'),3,door);about(l[0],-LEAF.half);about(l[1],0);about(r[0],0);about(r[1],LEAF.half);
  for(const m of runtime.moons)m.pair.set(1);leaves.update(at({seconds:9}));const [ol,or]=reachOf(mesh('moon-doors'),3,door);about(or[0],LEAF.travel);about(ol[1],-LEAF.travel);
  layout.movers.gates.forEach((g,i)=>{const [a,b]=reachOf(mesh('bell-gates'),i,g),c=g.colour==='white'?LEAF.travel:0;about(a[1],-c);about(b[0],c);});
});
test('the picture is never less open than what stops a body',()=>{for(let p=0;p<=1;p+=.05)for(const moon of [true,false])assert.ok(slide(p,moon)>=LEAF.travel*p-1e-9);assert.ok(knock(.05,.006)>0&&knock(.05,.006)<=.006);assert.equal(knock(1,.006),0);});
test('nothing is written while nothing moves',()=>{
  const {runtime,leaves,at,mesh}=house(),version=()=>['moon-doors','bell-gates','blinds','gate-plates'].map(n=>mesh(n).instanceMatrix.version);
  leaves.update(at());const first=version();for(let i=1;i<9;i++)leaves.update(at({seconds:1+i/60}));assert.deepEqual(version(),first);
  runtime.moons[0].pair.set(.4);leaves.update(at({seconds:1.2}));const then=version();assert.equal(then[0],first[0]+1);assert.deepEqual(then.slice(1),first.slice(1));
});
test('out of sight or out of reach nothing is drawn',()=>{
  const {leaves,at,mesh,layout}=house();leaves.update(at({sees:()=>false}));assert.ok(leaves.drawn.every(d=>!d.count)&&!mesh('moon-doors').visible);
  leaves.update(at({reach:10,seconds:2}));const near=layout.movers.moons.filter(m=>Math.hypot(m.x,m.z+52)<10).length;assert.equal(mesh('moon-doors').count,near*2);
});
test('shadows follow a leaf that moves, and only there',()=>{
  const {runtime,leaves,at}=house(),all=()=>true;leaves.update(at());assert.equal(leaves.moving(all),false);
  runtime.moons[0].pair.set(.5);assert.equal(leaves.moving(all),true);assert.equal(leaves.moving(()=>false),false);leaves.update(at({seconds:1.1}));assert.equal(leaves.moving(all),false);
});
test('gates that are called tremble before the bell, never beside the hunted and never against the wish for stillness',()=>{
  const {layout,runtime,leaves,at,mesh}=house(),i=layout.movers.gates.findIndex(g=>g.colour==='black'),g=layout.movers.gates[i];
  for(const q of runtime.gates)if(q.gate.colour==='white')q.pair.set(.95);
  const widest=(o:Partial<LeafMoment>)=>{let w=0;for(let k=0;k<120;k++){leaves.update(at({eye:{x:g.x,y:1.68,z:g.z},...o,seconds:20+k/60}));w=Math.max(w,reachOf(mesh('bell-gates'),i,g)[1][0]);}return w;};
  const free=widest({});assert.ok(free>.003&&free<=.0075,`${free}`);assert.ok(widest({still:true})<=.0011);assert.ok(widest({chased:true})<=.0011);
});
test('a blind gives way before a face, falls behind it and comes to rest',()=>{
  assert.equal(lifted(-LIFTS.far),0);assert.equal(lifted(-.35),1);assert.equal(lifted(.5),1);assert.equal(lifted(2.5),0);
  const {layout,leaves,at,mesh}=house(),b=layout.movers.blinds[0],pose=(along:number,seconds:number,over:Partial<LeafMoment>={})=>{leaves.update(at({eye:{x:b.x+(b.alongX?0:along),y:1.68,z:b.z+(b.alongX?along:0)},seconds,...over}));const a=mesh('blinds').geometry.getAttribute('aLeaf');return [a.getX(0),a.getY(0),a.getW(0)];};
  assert.deepEqual(pose(3,1),[0,0,0]);const before=pose(.6,1.1)[1];assert.ok(Math.abs(before)>.8);
  // Pushed ahead of whoever comes, and still on that side when he has passed below it.
  assert.equal(Math.sign(pose(-.6,1.2)[1]),Math.sign(before));pose(-2.6,1.6);const swing=[1,2,3,4,5].map(k=>pose(-2.7,1.6+k*.1)[2]);assert.ok(Math.max(...swing.map(Math.abs))>.02);
  assert.deepEqual(pose(-2.7,4),[0,0,0]);pose(-.6,4.2);assert.equal(leaves.moving(()=>true),true);pose(-.6,4.3);assert.equal(leaves.moving(()=>true),false);pose(-.6,5);pose(-2.6,5.2,{still:true});assert.equal(pose(-2.7,5.4,{still:true})[2],0);
});
const LIFTS={far:1.6} as const;
test('a lifted blind clears the head below it and a rolled one the whole way',()=>{
  // The same sums as the shader: length along the sheet, bent by the angle at the head.
  const whole=BLIND.maxY-BLIND.minY,turn=62*Math.PI/180;assert.ok(BLIND.maxY-whole*Math.cos(turn)>=2.05);
  const r=Math.sqrt(.00032+.0074);assert.ok(BLIND.maxY-(r*.9+r)>=LEAF.height,`${BLIND.maxY-r*1.9}`);
});
test('one mesh of each kind, finished once, gone without a trace',()=>{
  for(const stage of STAGES){
    const {scene,finished,leaves,at}=house(stage,2);leaves.update(at());assert.ok(scene.children.length<=4);assert.equal(finished.length,scene.children.length);assert.equal(new Set(finished).size,finished.length);
    for(const o of scene.children)assert.equal(o.userData.mountainLifted,true);
    let shown=0;leaves.rehearse(()=>{for(const o of scene.children)if(o.visible&&(o as THREE.InstancedMesh).count)shown++;});assert.equal(shown,scene.children.length);
    let freed=0;for(const o of scene.children){(o as THREE.Mesh).geometry.addEventListener('dispose',()=>freed++);((o as THREE.Mesh).material as THREE.Material).addEventListener('dispose',()=>freed++);}
    const parts=scene.children.length*2;leaves.dispose();assert.equal(freed,parts);assert.equal(scene.children.length,0);
  }
});
test('a rehearsal leaves the picture as it was',()=>{const {leaves,at,mesh}=house();leaves.update(at());const n=mesh('moon-doors').count,m=new THREE.Matrix4(),was=(mesh('moon-doors').getMatrixAt(0,m),m.toArray());leaves.rehearse(()=>{});leaves.update(at({seconds:1.1}));mesh('moon-doors').getMatrixAt(0,m);assert.deepEqual(m.toArray(),was);assert.equal(mesh('moon-doors').count,n);});
/** Bodies that run to and fro through every pair of leaves, three bells and the end, as the rules play them. */
function night(stage:StageId,seed:number,each:(h:ReturnType<typeof house>,time:number)=>void){
  const h=house(stage,seed),{runtime,leaves,at}=h,planes=[...h.layout.movers.moons,...h.layout.movers.gates],dt=1/20,tolls=[24,48,72];let draws=0;const draw=()=>((draws=(draws*16807+11)%2147483647)/2147483647);
  const bodies=Array.from({length:5},(_,i)=>({x:0,z:0,vx:0,vz:0,visitor:!i,left:0}));
  for(let time=0;time<112;time+=dt){
    for(const b of bodies){
      b.left-=dt;if(b.left<=0){const p=planes[Math.floor(draw()*planes.length)],u=draw()<.5?-3:3,t=draw()*1.6-.8,speed=(2+draw()*5)*-Math.sign(u);[b.x,b.z,b.vx,b.vz]=p.alongX?[p.x+t,p.z+u,0,speed]:[p.x+u,p.z+t,speed,0];b.left=7/Math.abs(speed)+draw();}
      const x=b.x+b.vx*dt,z=b.z+b.vz*dt;if(!runtime.walls.some(w=>x>w.minX-LEAF.radius&&x<w.maxX+LEAF.radius&&z>w.minZ-LEAF.radius&&z<w.maxZ+LEAF.radius)){b.x=x;b.z=z;}
    }
    const rung=tolls.filter(t=>t<=time).length;runtime.step(dt,dt,bodies,{live:time,firstNight:false,tolls:rung,phase:Math.min(2,rung) as 0|1|2,warning:tolls.some(t=>time<t&&time>t-12),origin:{x:0,z:0},chased:time%30<8,finale:time>=84});
    leaves.update(at({eye:{x:bodies[0].x,y:1.68,z:bodies[0].z},seconds:time}));each(h,time);
  }
  return h;
}
test('through a whole night every leaf is drawn where it stops a body',()=>{
  let off=0,moved=0;const was=new Map<string,number>();
  const h=night('shrine',17,({runtime,mesh},time)=>{
    [[runtime.moons.map(m=>({plane:m.door,p:m.pair.p})),'moon-doors'],[runtime.gates.map(g=>({plane:g.gate,p:g.pair.p})),'bell-gates']].forEach(([list,name],kind)=>(list as {plane:typeof runtime.moons[number]['door'];p:number}[]).forEach(({plane,p},i)=>{
      const [l,r]=reachOf(mesh(name as string),i,plane),box=LEAF.travel*p,k=name+' '+i;if(was.get(k)!==p)moved++;was.set(k,p);
      assert.ok(Math.abs(l[1]+r[0])<.003,`${k} is lopsided at ${time}`);
      // A gate stands in its box but for the trembling before the bell and the knock; a moon door is ahead of its box, never behind it.
      assert.ok(r[0]>=box-.0065,`${k} at ${time}: ${r[0]} behind ${box}`);assert.ok(r[0]<=(kind?box+.0085:slide(p,true)+.0085),`${k} at ${time}: ${r[0]} before ${box}`);off=Math.max(off,r[0]-box);
    }));
  });
  assert.ok(moved>2000,`${moved}`);assert.ok(off<=LEAF.travel/4+.01,`${off}`);assert.ok(h.runtime.ended&&h.runtime.gates.every(g=>g.pair.p===1)&&h.runtime.blinds.every(b=>b.roll===1));
});
test('a new run on a new clock hears nothing of the last one',()=>{
  const {runtime,leaves,at}=house(),b=runtime.blinds[0].blind,eye=(along:number)=>({x:b.x+(b.alongX?0:along),y:1.68,z:b.z+(b.alongX?along:0)}),all=()=>true;
  leaves.update(at({seconds:50,eye:eye(.5)}));for(const m of runtime.moons)m.pair.set(1);leaves.update(at({seconds:50.02,eye:eye(-2.6)}));assert.equal(leaves.moving(all),true);
  runtime.reset();leaves.update(at({seconds:0}));leaves.update(at({seconds:.02}));assert.equal(leaves.moving(all),false,'the shadows of every lamp would be drawn again and again');
  for(let s=49.9;s<52;s+=.05){leaves.update(at({seconds:s}));assert.equal(leaves.moving(all),false,`something stirs at ${s}`);}
});
test('while time stands still no shadow is drawn twice for a leaf that has just struck',()=>{
  const {runtime,leaves,at}=house(),all=()=>true;leaves.update(at());runtime.moons[0].pair.set(1);leaves.update(at({seconds:1.02}));leaves.update(at({seconds:1.05}));assert.equal(leaves.moving(all),true);
  leaves.update(at({seconds:1.05}));leaves.update(at({seconds:1.05}));assert.equal(leaves.moving(all),false);
});
test('a blind never jumps, wherever the eye goes, and one that was hardly touched hardly sways',()=>{
  const {layout,leaves,at,mesh}=house(),b=layout.movers.blinds[0],a=()=>mesh('blinds').geometry.getAttribute('aLeaf');let seconds=1;
  const pose=(along:number,beside:number)=>{leaves.update(at({eye:{x:b.x+(b.alongX?beside:along),y:1.68,z:b.z+(b.alongX?along:beside)},seconds:seconds+=1/60}));return [a().getY(0),a().getW(0)];};
  // Four metres a second past its edge, as at a crossing, and along the lane.
  for(const way of [(k:number)=>[.5,k],(k:number)=>[k,.3]] as const){let was=pose(way(3)[0],way(3)[1])[0];for(let k=3;k>-3;k-=4/60){const [along,beside]=way(k),now=pose(along,beside)[0];assert.ok(Math.abs(now-was)<.16,`${now-was} at ${along}, ${beside}`);was=now;}for(let k=0;k<120;k++)pose(5,0);}
  for(const k of [1.6,1.47,1.6])pose(k,0);let sway=0;for(let k=0;k<90;k++)sway=Math.max(sway,Math.abs(pose(1.6,0)[1]));assert.ok(sway<.01,`${sway}`);
});
test('below an upper storey no board reaches into its floor',()=>{
  for(const seed of [1,2]){const {pieces}=raised('orchestra',seed,raiseGateFrames),/** By their middle: the ends of the boards stick a finger into the joint of the walls. */mid=(p:typeof pieces[number],k:0|2)=>(p.min[k]+p.max[k])/2,under=pieces.filter(p=>underUpperDeck(mid(p,0)-.02,mid(p,0)+.02,mid(p,2)-.02,mid(p,2)+.02));assert.ok(under.length>20);
  for(const p of under)assert.ok(p.max[1]<=UNDER_DECK+1e-6,`${p.material} ${p.max[1]}`);}
});
test('leaves stand on the ground of their place, moons grow from south to north, and the plates show which colour is open',()=>{
  const {layout,runtime,leaves,at,mesh}=house('shrine',2),m=new THREE.Matrix4(),y=(name:string,slot:number)=>{mesh(name).getMatrixAt(slot,m);return m.elements[13];},leaf=(name:string)=>mesh(name).geometry.getAttribute('aLeaf');let high=0;
  leaves.update(at());
  layout.movers.moons.forEach((d,i)=>{about(y('moon-doors',i*2),layout.ground(d.x,d.z,0),1e-4);about(leaf('moon-doors').getX(i*2),d.index/11,1e-4);assert.equal(d.index,i);});
  layout.movers.gates.forEach((g,i)=>{const h=layout.ground(g.x,g.z,0);high=Math.max(high,Math.abs(h));about(y('bell-gates',i*2+1),h,1e-4);assert.equal(leaf('bell-gates').getX(i*2),g.colour==='black'?1:0);});
  layout.movers.blinds.forEach((b,i)=>about(y('blinds',i),layout.ground(b.x,b.z,0)+BLIND.maxY,1e-4));assert.ok(high>.4,'a world with terraces');
  const lit=()=>[leaf('gate-plates').getX(0),leaf('gate-plates').getY(0)];assert.deepEqual(lit(),[1,0]);
  runtime.open='black';for(let s=1;s<1.9;s+=.05)leaves.update(at({seconds:s}));assert.deepEqual(lit(),[0,1]);runtime.open='both';leaves.update(at({seconds:2,still:true}));assert.deepEqual(lit(),[1,1]);
});
