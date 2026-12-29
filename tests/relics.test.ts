import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,statSync} from 'node:fs';
import * as THREE from 'three';
import {RELICS,offeredBead,type Detail,type RelicName} from '../app/relics/geometry.ts';
import {heldLight,relicFinish,relicShared,type RelicOwn,type RelicShared} from '../app/relics/finish.ts';
import {takeSlots} from '../app/relics/hand.ts';
import {HANG_HEIGHT,SCALE_CAP,TAKE,noteCover,noteRelic,relicDetail,relicScale,relicSwing,restingPose,showSpot,takeMode,takePose,type RelicKind,type TakePlan} from '../app/relics/motion.ts';
import {touchLayout} from '../app/touch-layout.ts';
import {RELIC_NAMES,createRelics,forgeRelics,relicNames,relicShape} from '../app/relics/relics.ts';
import {bellRadius,ringArm,ringRest} from '../app/relics/ring.ts';

const read=(file:string)=>readFileSync(new URL('../'+file,import.meta.url)),close=(a:number,b:number,e=1e-6,why='')=>assert.ok(Math.abs(a-b)<=e,`${why} ${a} is not ${b}`);
const KINDS:readonly RelicKind[]=['blue','red','gold','mirror','bell','ward','scroll'],DETAILS:readonly Detail[]=['near','mid','far'];
/** Triangles in the three details; only the beads have a middle one of their own. */
const TRIANGLES:Record<RelicName,readonly [number,number,number]>={blue:[4240,1128,576],red:[4472,1296,680],gold:[6600,1944,1040],mirror:[5400,1172,1172],bell:[5320,1216,1216],ward:[3144,464,464],scroll0:[5716,830,830],scroll1:[5716,830,830],scroll2:[5716,830,830],bundle:[4820,740,740]};

test('shapes: closed and turned outwards, exactly as many triangles as were agreed, and nothing undefined in them',()=>{
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),n=new THREE.Vector3(),corner=new THREE.Vector3();
 for(const name of RELIC_NAMES)DETAILS.forEach((detail,i)=>{
  const g=RELICS[name](detail).geometry(),p=g.getAttribute('position'),normal=g.getAttribute('normal'),index=g.index!;let volume=0,inward=0;
  for(let k=0;k<index.count;k+=3){
   a.fromBufferAttribute(p,index.getX(k));b.fromBufferAttribute(p,index.getX(k+1));c.fromBufferAttribute(p,index.getX(k+2));n.set(0,0,0);for(let j=0;j<3;j++)n.add(corner.fromBufferAttribute(normal,index.getX(k+j)));
   volume+=a.dot(new THREE.Vector3().crossVectors(b,c))/6;if(b.sub(a).cross(c.sub(a)).dot(n)<0)inward++;
  }
  const why=name+' '+detail,count=index.count/3;assert.equal(count,TRIANGLES[name][i],why);assert.ok(volume>0,why+' has its inside out');assert.ok(inward/count<.01,`${why}: ${inward} triangles look inwards`);
  assert.ok(count<=(detail==='near'?7600:detail==='far'?1700:2000),why);
  for(const at of Object.values(g.attributes))assert.ok((at.array as Float32Array).every(Number.isFinite),why);
 });
});
test('shapes: bare, tied and hanging are one set of vertices, cut off earlier or later',()=>{
 for(const name of ['blue','gold','mirror','bell','scroll1'] as const){
  const {ties}=relicShape(name,'near');assert.equal(ties.none.getAttribute('position'),ties.line.getAttribute('position'),name);assert.equal(ties.loop.index,ties.line.index);
  assert.ok(ties.none.drawRange.count<ties.loop.drawRange.count&&ties.loop.drawRange.count<ties.line.index!.count,name);
  const top=(g:THREE.BufferGeometry)=>g.boundingBox?.max.y??(g.computeBoundingBox(),g.boundingBox!.max.y);assert.ok(top(ties.none)<top(ties.loop)&&top(ties.loop)<top(ties.line),name);
 }
 assert.equal(relicShape('mirror','mid'),relicShape('mirror','far'),'only beads have a middle shape');
});
test('shapes: the whole store stays under 3.1 MB, and no step of making it holds more than one net',()=>{
 let steps=0;for(const _ of forgeRelics(RELIC_NAMES,DETAILS))steps++;assert.ok(steps===0||steps>100,'cut into '+steps+' steps');
 const arrays=new Set<ArrayBufferLike>();for(const name of RELIC_NAMES)for(const d of DETAILS)for(const g of Object.values(relicShape(name,d).ties)){for(const at of Object.values(g.attributes))arrays.add(at.array.buffer);arrays.add(g.index!.array.buffer);}
 const bytes=[...arrays].reduce((s,b)=>s+b.byteLength,0);assert.ok(bytes<=3.1e6,bytes+' bytes');
});
test('offered beads: one metre tall, centred, and cheap enough for nine of them',()=>{
 let all=0;for(const [color,triangles,count] of [['blue',968,6],['red',1152,2],['gold',1728,1]] as const){
  const {geometry}=offeredBead(color,'mid');geometry.computeBoundingBox();const box=geometry.boundingBox!,middle=box.getCenter(new THREE.Vector3());
  close(box.max.y-box.min.y,1,1e-6,color);for(const v of middle.toArray())close(v,0,1e-6,color);assert.equal(geometry.index!.count/3,triangles);all+=triangles*count;
 }
 assert.equal(all,9840);
});

test('size: grows with the distance and still always looks smaller farther away',()=>{
 for(const kind of KINDS){
  assert.equal(relicScale(kind,1),1.15);assert.equal(relicScale(kind,30),SCALE_CAP[kind]);
  for(let d=1.25;d<=30;d+=.25)assert.ok(relicScale(kind,d)/d<relicScale(kind,d-.25)/(d-.25),`${kind} at ${d} m`);
 }
});
test('size: at its largest a thing hangs under every lintel and above the knee',()=>{
 for(const name of RELIC_NAMES){
  if(name==='bundle')continue;const kind=name.startsWith('scroll')?'scroll':name as RelicKind,{ties,knot,line}=relicShape(name,'near');ties.none.computeBoundingBox();
  assert.ok(HANG_HEIGHT+knot*SCALE_CAP[kind]+line<=2.10,name);assert.ok(HANG_HEIGHT+ties.none.boundingBox!.min.y*SCALE_CAP[kind]>=.30,name);
 }
});
test('swing: turns its broad side to the visitor, calms down when he is near, and stands still with the clock',()=>{
 const amplitude=(kind:RelicKind,distance:number,reduced=false)=>{let yaw=0,sway=0;for(let i=0;i<=1800;i++){const s=relicSwing(kind,i/30,.37,distance,.8,2,reduced);yaw=Math.max(yaw,Math.abs(s.yaw-(kind==='bell'?2:.8)));sway=Math.max(sway,Math.abs(s.sway));}return {yaw,sway};};
 for(const kind of KINDS){
  const far=amplitude(kind,4),near=amplitude(kind,1);if(kind!=='bell')assert.ok(far.yaw<=.62,kind+' '+far.yaw);assert.ok(far.sway<=.036);
  close(near.yaw/far.yaw,.25,.02,kind);close(amplitude(kind,4,true).yaw/far.yaw,.5,.02,kind);
 }
 assert.deepEqual(relicSwing('blue',3,.1,4,0,0),relicSwing('blue',3,.1,4,0,0));
});
test('detail: does not flicker at the border; a phone never loads the finest shapes',()=>{
 assert.equal(relicDetail('blue',9,false,0),2);assert.equal(relicDetail('blue',5,false,2),0);for(const now of [0,2] as const)assert.equal(relicDetail('blue',7,false,now),now);
 for(const kind of KINDS)for(let d=.5;d<20;d+=.5)for(const now of [0,1,2] as const)assert.notEqual(relicDetail(kind,d,true,now),0);
 assert.equal(relicDetail('blue',3,true,2),1);assert.equal(relicDetail('bell',3,true,2),2);
});

type Spot=readonly [x:number,y:number,height:number];
/** Where the row, the bag and the note stand on a desk, on a tall and on a flat phone. */
const SCREENS:readonly {w:number;h:number;row:readonly Spot[];bag:Spot;note:Spot}[]=[{w:1280,h:720,row:[[41,44,34],[171,44,34],[269,44,34]],bag:[1175,645,41],note:[1210,200,41]},{w:390,h:844,row:[[35,132,28],[197,132,28],[227,132,28]],bag:[318,590,48],note:[332,185,40]},{w:844,h:390,row:[[70,33,28],[232,33,28],[262,33,28]],bag:[690,150,48],note:[69,84,40]}];
test('the take: ends in the very slot of the interface and never covers the middle of the picture',()=>{
 const pose=restingPose();
 for(const {w,h,row,bag,note} of SCREENS){
  const fov=70,H=Math.tan(fov*Math.PI/360);
  for(const [relic,[x,y,height]] of [['first',row[0]],['middle',row[1]],['last',row[2]],['bag',bag],['note',note],['sleeve',[.8*w,1.12*h,.09*h]]] as const)for(const mode of ['calm','short'] as const){
   const slot={x,y,height},plan:TakePlan={mode,from:[0,-.6,-1.3],size0:.2,slot:[slot.x,slot.y],icon:slot.height,room:1.2,w,h,fov},at=()=>({x:(pose.x/(-pose.z*H*w/h)+1)/2*w,y:(1-pose.y/(-pose.z*H))/2*h,half:pose.size/(-pose.z*2*H)*h/2});
   for(let i=0;i<=TAKE[mode].away*100;i++){
    assert.equal(takePose(i/100,plan,pose),pose,'the same object');const {x,y,half}=at(),wide=Math.max(0,Math.min(x+half*.8,.58*w)-Math.max(x-half*.8,.42*w)),high=Math.max(0,Math.min(y+half,.58*h)-Math.max(y-half,.40*h));
    // Until it is off its cord it covers what it covered before.
    if(i/100>TAKE[mode].drawn)assert.ok(wide*high<=.10*.16*w*.18*h,`${relic} ${mode} covers the middle at ${i/100} s on ${w}×${h}`);
   }
   takePose(TAKE[mode].away,plan,pose);const end=at();assert.ok(pose.done);close(end.x,slot.x,.5,relic);close(end.y,slot.y,.5,relic);close(end.half*2,slot.height,.5,relic);
  }
 }
 assert.equal(takeMode({sprinting:false,seen:false,chased:false,finale:false,queued:0}),'calm');assert.equal(takeMode({sprinting:false,seen:true,chased:false,finale:false,queued:0}),'short');
 close(heldLight(42),.06);assert.equal(heldLight(0),heldLight(16),'without a torch nothing is divided by zero');
});
test('the show spot: on touch a found thing is looked at clear of the round keys, whatever their size and whichever hand holds them',()=>{
 const none={top:0,right:0,bottom:0,left:0};
 for(const [w,h] of [[390,844],[320,568],[360,640],[430,932],[844,390],[568,320],[932,430],[820,1180]])for(const mirror of [false,true])for(const scale of [.8,1,1.3]){
  const {slots}=touchLayout(w,h,none,{mirror,scale}),round=(['stop','burst','kit','use'] as const).map(id=>slots[id]),keys={left:Math.min(...round.map(k=>k.x-k.r)),top:Math.min(...round.map(k=>k.y-k.r))},s=showSpot(w,h,keys),half=s.size*.6,why=`${w}×${h} ${mirror} ${scale}`;
  for(const k of round)assert.ok(Math.hypot(Math.max(0,Math.abs(k.x-s.x)-half),Math.max(0,Math.abs(k.y-s.y)-half))>=k.r,why);
  assert.ok(s.x+half<=w&&s.x-half>=0&&s.y-half>=.2*h,why);
 }
});
test('slots: read from the page as it stands; what has no picture there is not given one',()=>{
 const box=(left:number,top:number,width:number,height=width)=>({getBoundingClientRect:()=>({left,top,width,height}),matches:(q:string)=>q==='button'&&width===50}),asked:string[]=[];
 const page=(rows:Record<string,object|null>)=>takeSlots({querySelector:(q:string)=>{asked.push(q);return Object.entries(rows).find(([k])=>q.includes(k))?.[1]??null;}} as unknown as ParentNode);
 const slots=page({'data-c=blue':{children:[box(28,27,26,34),box(54,27,26,34)]},'data-slot=item':box(1155,625,40),'data-slot=mirror':box(600,300,50),print:box(0,0,0)});
 assert.deepEqual(slots('blue',0),{x:41,y:44,height:34});assert.deepEqual(slots('blue',9),{x:67,y:44,height:34},'a full row never points past its last place');
 assert.deepEqual(slots('bell',0),{x:1175,y:645,height:40});assert.deepEqual(slots('ward',3),slots('bell',0));assert.deepEqual(slots('mirror',0),{x:625,y:325,height:43},'smaller than the key that carries it');
 assert.equal(slots('red',0),null,'no such row yet');assert.equal(slots('scroll1',0),null,'a card that is not laid out');
 // Dock and ring can both be on the page: which one is meant is asked of the hand that plays.
 for(const q of asked.filter(q=>q.includes('data-slot')))assert.match(q,/^\.stage:not\(\[data-device=touch\]\) \.dock .*,\.stage\[data-device=touch\] \.ring /);
 assert.equal(page({}).keys!(),null,'no keys on a desk');assert.deepEqual(page({'data-slot=stop':box(170,548,52),'data-slot=burst':box(174,610,68),'data-slot=use':box(0,0,0)}).keys!(),{left:170,top:548});
});
test('ring: closes in the step in which the ward is armed; the sound of a bell runs out fast and comes to rest',()=>{
 assert.equal(ringArm(.6),0);close(ringArm(.3),.5);assert.equal(ringArm(0),1);assert.equal(ringRest(1.2),1);assert.equal(ringRest(NaN),0);assert.equal(bellRadius(0),0);close(bellRadius(.9),2.6);assert.ok(bellRadius(.45)>1.3);
});
test('scrolls: the cover tells whose hand wrote it',()=>{
 assert.equal(noteCover('ひより'),1);assert.equal(noteCover('調査員・三浦'),2);assert.equal(noteCover('宮司'),0);assert.equal(noteRelic('there-is-no-such-note'),'scroll0');
 assert.deepEqual(relicNames([],[],[],[]),['blue','red','gold','bell','ward','bundle']);
});

test('materials: one program for the desktop and one for phones, and nothing in them passes for a lamp',()=>{
 const keys=new Set<string>();
 for(const phone of [false,true]){
  const relics=createRelics({stage:'shrine',phone,lit(){},offline:true});
  for(const m of [relics.material(),relics.material({burn:.4}),relics.material({held:.06}),relics.material({call:1}),relics.offered('gold').material,relics.loose('blue').material as THREE.MeshStandardMaterial]){
   const key=m.customProgramCacheKey();assert.match(key,/relic-v1/);keys.add(key);assert.equal(m.userData.surface.lampGain,0);
  }
  assert.equal(relics.offered('blue').material,relics.offered('blue').material);relics.dispose();
 }
 assert.equal(keys.size,2,[...keys].join('\n'));
});
test('the finish: every piece finds its place in the shader, both stages agree on what passes between them, and the torch is told how strong it is',()=>{
 for(const phone of [false,true]){
  const {vertexShader,fragmentShader}=THREE.ShaderLib.standard,shader={vertexShader,fragmentShader,uniforms:{} as Record<string,THREE.IUniform>},m=new THREE.MeshStandardMaterial(),own:RelicOwn={relicBurn:{value:0},relicCall:{value:0},relicHeld:{value:1},relicRest:{value:new THREE.Vector4(0,0,0,1)}};
  relicFinish(m,{...relicShared(),...own},phone);m.onBeforeCompile(shader as never,null as never);
  for(const part of ['int kind=int(','float roughnessFactor=clamp(rough','float metalnessFactor=metal','float bore=0.0','float shut=','float beam=','vec3 wn=inverse'])assert.equal(shader.fragmentShader.split(part).length,2,part);
  const passed=(s:string)=>[...s.matchAll(/((?:centroid )?varying) (\w+) (v(?:Tone|Trait|Aux|Rest|Far|Paint|Turn));/g)].map(a=>a.slice(1).join(' ')).sort();
  assert.deepEqual(passed(shader.vertexShader),passed(shader.fragmentShader));assert.equal(passed(shader.vertexShader).length,7);
  // Beside a triangle thinner than a pixel these two would run on below zero, and the cords would have black notches.
  for(const name of ['vTone','vTrait'])assert.ok(shader.fragmentShader.includes('centroid varying vec4 '+name+';'));
  for(const name of shader.fragmentShader.matchAll(/uniform \w+ (relic\w+);/g))assert.ok(shader.uniforms[name[1]],name[1]);
 }
 const relics=createRelics({stage:'shrine',phone:false,lit(){},offline:true}),camera=new THREE.PerspectiveCamera(),shared:RelicShared=relics.shared;
 relics.step(1,{camera,sees:()=>true,eyes:1,torch:240,lessMotion:false,height:720});assert.equal(shared.relicTorch.value,240);relics.dispose();
});
test('pictures: small enough, and baked from the sources that are here',()=>{
 for(const [file,most] of [['relics/atlas-1024.webp',95000],['relics/atlas-512.webp',36000],['ui/relics.webp',42000]] as const)assert.ok(statSync(new URL('../public/'+file,import.meta.url)).size<=most,file);
 const {sources,sha256}=JSON.parse(read('public/relics/relics.hash.json').toString()) as {sources:string[];sha256:string},hash=createHash('sha256');
 for(const f of sources)hash.update(read(f));assert.equal(hash.digest('hex'),sha256,'run node scripts/bake-relics.mjs');assert.ok(sources.includes('app/relics/finish.ts')&&sources.includes('app/relics/geometry.ts')&&sources.includes('scripts/relic-paint.ts'));
});
