import * as THREE from 'three';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBuildKit} from '../app/build-kit.ts';
import {movePlayer,RADIUS,SPRINT_SPEED,WALK_SPEED,type Obstacle} from '../app/movement.ts';
import {CROUCH_PACE,Posture,STAND_EYE} from '../app/posture.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {STAGE_ORDER,type StageId} from '../app/stage-profile.ts';
import {crawls,LOW_BEND,LOW_HOLD,LOW_MASK_PACE,LowPassage,lowAt,lowBend,maskPace} from '../app/structures/crouch.ts';
import {KINDS} from '../app/structures/index.ts';
import {createGroundRender} from '../app/ground-render.ts';
import {FLAT} from '../app/relief.ts';
import {columns,createStructureLift,paceAhead,planLift,shapeAt,slopePace,sounding,turned} from '../app/structures/lift.ts';
import {buildRoofscape,inSet,lookoutAt,lookoutEyes,lookoutSets,ROOF_LEVEL} from '../app/structures/look.ts';
import {box,closed,DIR,plan,stand,walked} from '../app/structures/plan.ts';
import {assemble,cellCode} from '../app/structures/shell.ts';
import taiko,{CREST} from '../app/structures/kinds/taiko.ts';
import yane from '../app/structures/kinds/yane.ts';
import type {Kind,LayoutView,Placed} from '../app/structures/types.ts';

const NAMES='鐘楼 栄螺堂 輪蔵 太鼓橋 舞台 大屋根 校倉 水車小屋 大座敷 入子の家 水昇り 無い塔 水底の家 空の客席 さかさの家 遠見の橋 遠い家 同じ小屋 投入堂 回転扉 火の見櫓 力試しの塔 道成寺'.split(' ');
const OWN=[taiko,yane];
const each=(kinds:readonly Kind[],visit:(k:Kind,n:number)=>void)=>kinds.forEach(k=>k.plans.forEach((_,n)=>visit(k,n)));
const lay=(k:Kind,n:number,turn=0,x=10,z=-20,stage:StageId='shrine')=>stand(k,k.plans[n],{stage,x,z,turn});

test('drawn floors join without a step, at every open edge and every mouth',()=>{
  each(KINDS,(k,n)=>{
    const p=k.plans[n],lift=planLift(p),shut=closed(p),w=columns(p),h=p.rows.length,at=(i:number,j:number,to:number,s:number,e:number)=>lift((i-(w-1)/2)*4+DIR[to][0]*(2-e)-DIR[to][1]*s,(j-(h-1)/2)*4+DIR[to][1]*(2-e)+DIR[to][0]*s);
    const where=`${k.id} ${n}`;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(walked(p.rows[j][i]))for(const to of [0,1] as const){
      const a=i+DIR[to][0],b=j+DIR[to][1];if(!walked(p.rows[b]?.[a])||shut.has(`${i},${j}|${a},${b}`))continue;
      for(let s=-1.55;s<=1.56;s+=.31){const one=at(i,j,to,s,1e-4)!,two=at(a,b,(to+2) as 2|3,-s,1e-4)!;assert.ok(Math.abs(one-two)<=.02,`${where}: ${one} against ${two} between ${i},${j} and ${a},${b}`);}
    }
    for(const [i,j,to] of p.mouths)for(let s=-1.55;s<=1.56;s+=.31)assert.ok(Math.abs(at(i,j,to,s,1e-4)!)<=.02,`${where}: mouth ${i},${j},${to}`);
  });
});

test('nowhere steeper than sixty per cent two metres from a hinge, nor under the feet of a body',()=>{
  each(KINDS,(k,n)=>{
    const p=k.plans[n],lift=planLift(p),w=columns(p),h=p.rows.length;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const s=shapeAt(p,i,j);if(!s||s.k==='flat')continue;const cx=(i-(w-1)/2)*4,cz=(j-(h-1)/2)*4;
      for(let u=-1.5;u<=1.5;u+=.5)for(let v=-1.5;v<=1.5;v+=.5){
        if(s.k==='winder'&&Math.hypot(u-2*(DIR[s.from][0]+DIR[s.to][0]),v-2*(DIR[s.from][1]+DIR[s.to][1]))<2)continue;
        const e=.05,y=(a:number,b:number)=>lift(cx+u+a,cz+v+b)!,slope=Math.hypot(y(e,0)-y(-e,0),y(0,e)-y(0,-e))/(2*e);
        assert.ok(slope<=.6,`${k.id} ${n}: ${slope.toFixed(2)} in ${i},${j}`);
      }
    }
  });
});

test('the lift is the plan in every turn and mirror image, and silent outside of it',()=>{
  for(let turn=0;turn<8;turn++)each(OWN,(k,n)=>{
    const p=lay(k,n,turn),lift=createStructureLift({placed:[p]}),local=planLift(p.plan),r=seededRandom(turn+1);
    for(let i=0;i<200;i++){
      const u=(r()-.5)*(columns(p.plan)*4+8),v=(r()-.5)*(p.plan.rows.length*4+8),at=p.point(u,v),want=local(u,v),got=lift(at.x,at.z);
      if(want===null)assert.equal(got,null);else assert.ok(Math.abs(got!-want)<1e-9,`${k.id} ${turn}`);
    }
    assert.equal(lift(p.centre.x+400,p.centre.z),null);assert.equal(lift(NaN,0),null);
  });
  assert.equal(createStructureLift({placed:[]})(0,0),null);
  const p=stand(yane,yane.plans[0],{stage:'shrine',x:0,z:0,turn:0,met:[{mouth:0,stub:2},{mouth:1,stub:0}]}),lift=createStructureLift({placed:[p]});
  for(const [x,z] of p.mouths[0].stub)assert.equal(lift(x*4,z*4),0,'stepping cells answer themselves');
  assert.deepEqual([0,1,2,3].map(d=>turned(d as 0,1)),[1,2,3,0]);assert.deepEqual([0,1,2,3].map(d=>turned(d as 0,4)),[2,1,0,3]);
});

test('uphill costs pace, downhill does not make anybody faster than the level',()=>{
  assert.equal(slopePace(0,1),1);assert.ok(slopePace(.5,1)<1&&slopePace(.5,1)>.6);assert.ok(slopePace(-.5,1)<=1);
  const lift=createStructureLift({placed:[lay(yane,0,0,0,0)]}),c=lay(yane,0,0,0,0).centre,x=c.x-8,z=c.z+4;
  assert.ok(paceAhead(lift,x,z,1,0)<1);assert.equal(paceAhead(lift,x,z,0,0),1);assert.equal(paceAhead(lift,x,z,9,0),paceAhead(lift,x,z,.1,0),'only the direction counts');assert.equal(paceAhead(lift,500,500,1,0),1);
});

test('at a sprint the eyes rise and sink by at most four metres a second, at 20 pictures as at 144, also at the edges of a stair',()=>{
  each(KINDS,(k,n)=>{
    const p=lay(k,n,0,0,0),lift=createStructureLift({placed:[p]}),walls=assemble([p],{stage:'shrine',seed:1}).boxes,r=seededRandom(n+3),floor=p.cells.filter(c=>c.floor);
    const free=(x:number,z:number)=>lift(x,z)!==null&&!walls.some(o=>x>o.minX-RADIUS&&x<o.maxX+RADIUS&&z>o.minZ-RADIUS&&z<o.maxZ+RADIUS);
    for(let i=0;i<4000;i++){
      const c=floor[Math.floor(r()*floor.length)],x=c.x*4+(r()-.5)*4,z=c.z*4+(r()-.5)*4,a=r()*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a),dt=[1/144,1/60,1/20][i%3],way=SPRINT_SPEED*paceAhead(lift,x,z,dx,dz)*dt;
      if(!free(x,z)||!free(x+dx*way,z+dz*way))continue;
      const speed=Math.abs(lift(x+dx*way,z+dz*way)!-lift(x,z)!)/dt;assert.ok(speed<=4.35,`${k.id} ${n}: ${speed.toFixed(2)} m/s at ${x.toFixed(2)},${z.toFixed(2)}, ${Math.round(1/dt)} a second`);
    }
  });
});

test('one picture lifts what stands on the bridge, and puts it back to the last bit',()=>{
  const p=lay(taiko,1),lift=createStructureLift({placed:[p]}),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(),beam=new THREE.SpotLight(),{x,z}=p.centre;
  const make=(name:string,o:THREE.Object3D,px:number,y:number,pz:number)=>{o.name=name;o.position.set(px,y,pz);scene.add(o);return o;};
  camera.position.set(x,1.68,z);scene.add(beam,beam.target);beam.position.set(x+.2,1.4,z);
  const mask=make('mask',new THREE.Group(),x,.1,z),set=make('set',new THREE.Group(),0,0,0),deck=make('deck',new THREE.Group(),x,4.8,z),lamp=make('lamp',new THREE.PointLight(),x,2,z),off=make('off',new THREE.Group(),x+99,1,z),before=scene.children.map(o=>o.position.y),view=createGroundRender(scene,camera,beam,{relief:FLAT,land:()=>0,ground:(x,z,floor=0)=>floor<4.4?lift(x,z)??0:0,raised:lift},new Set());
  for(let i=0;i<3;i++){
    view.raise(false);assert.ok(Math.abs(mask.position.y-1.5)<1e-9&&Math.abs(camera.position.y-3.08)<1e-9&&Math.abs(beam.position.y-2.8)<1e-9);assert.equal(mask.matrixWorld.elements[13],mask.position.y);
    for(const o of [set,deck,lamp,off])assert.equal(o.position.y,before[scene.children.indexOf(o)],o.name);
    view.lower();assert.deepEqual(scene.children.map(o=>o.position.y),before);assert.equal(camera.position.y,1.68);
  }
  // A lamp that hangs under a raised floor looks down at a bare point; lifted over the lamp it would turn the lamp round.
  const aim=make('aim',new THREE.Object3D(),x,.05,z);view.raise(false);assert.equal(aim.position.y,.05);view.lower();scene.remove(aim);
  camera.position.y=5.6;view.raise(false);assert.ok(Math.abs(camera.position.y-7)<1e-9,'thrown over the bridge he is still of the ground storey');view.lower();
  view.raise(true);assert.equal(camera.position.y,5.6,'on the deck above it he is not');view.lower();
});

// ---- low places
const HULL=plan({rows:['ooo','ooo','ooo'],mouths:[[1,0,3],[2,1,0],[1,2,1],[0,1,2]],need:2,zones:[{kind:'low',value:1.05,rects:[[-6,-6,6,6]]}],
  crawl:[box(0,-6,1.8,.36),box(6,0,.36,1.8),box(0,6,1.8,.36),box(-6,0,.36,1.8)]});
const hull=(turn=0)=>stand({id:'azekura',name:()=>'校倉',top:9.9},HULL,{stage:'shrine',x:-1,z:-1,turn});

test('a low floor bends the back, ignores a run and gives the old posture back half a metre outside',()=>{
  const posture=new Posture(),low=new LowPassage({placed:[hull()]},posture);
  assert.equal(low.step(9,0),false);assert.equal(low.step(5.9,0),true);assert.ok(posture.crouching);
  // As the caller does it: no sprint is asked for while he is held down.
  for(let i=0;i<20;i++){assert.equal(posture.resolve(low.forced?false:true,true),false);assert.ok(posture.crouching);}
  assert.equal(low.step(6+LOW_HOLD+RADIUS,0),false);assert.equal(posture.crouching,false,'he stood when he came');
  posture.toggle();low.step(5,0);low.step(8,0);assert.ok(posture.crouching,'who came crouching stays down');
  low.step(5,0);assert.equal(low.toggle(),true);assert.ok(posture.crouching);low.step(8,0);assert.equal(posture.crouching,false,'the key pressed inside counts outside');
  // Away from the lintels only the half metre itself holds him, and only if he was under the floor before.
  assert.equal(low.step(6.3,4),false);low.step(5.9,4);assert.equal(low.step(6.3,4),true,'held on the way out');assert.equal(low.step(6+LOW_HOLD+.01,4),false);
  low.step(0,0);posture.reset();low.reset();assert.equal(low.forced,false);assert.equal(posture.crouching,false);
});

test('under a low floor a held sprint is no faster than a crouched walk',()=>{
  const posture=new Posture(),low=new LowPassage({placed:[hull()]},posture),run={x:3,z:-Math.sqrt(SPRINT_SPEED**2-9)},stroll={x:1,z:0};
  assert.equal(low.keep(run),run,'in the open nothing is taken away');low.step(0,0);
  const v=low.keep(run);assert.ok(Math.abs(Math.hypot(v.x,v.z)-WALK_SPEED)<1e-9&&Math.abs(v.x/v.z-run.x/run.z)<1e-9);assert.equal(low.keep(stroll),stroll);
});

test('nobody straightens up inside the lintel and gets stuck there',()=>{
  for(let turn=0;turn<8;turn++){
    const p=hull(turn),gates=HULL.crawl!.map(p.box),posture=new Posture(),low=new LowPassage({placed:[p]},posture);let at={x:p.centre.x,z:p.centre.z};
    for(let i=0;i<900;i++){const was=at.x;at=movePlayer(at,1,0,0,false,.016*(posture.crouching?CROUCH_PACE:1),posture.crouching?[]:gates);low.step(at.x,at.z);if(posture.crouching||i<3)continue;if(at.x>p.centre.x+9)break;assert.ok(at.x>was+1e-4,`stuck at ${at.x-p.centre.x}`);}
    assert.ok(at.x>p.centre.x+9);
    // From outside, standing: the lintel stops him and leaves him upright.
    low.reset();posture.reset();for(let i=0;i<300;i++){at=movePlayer(at,-1,0,0,false,.016,low.forced?[]:gates);assert.equal(low.step(at.x,at.z),false);}
    assert.ok(at.x-p.centre.x>6.17+RADIUS-.02);
  }
});

test('masks bend before the lintel they walk at and not beside the hull',()=>{
  const p=hull(),bend=lowBend({placed:[p]}),clear=lowAt({placed:[p]}),east=Math.PI/2;
  assert.equal(clear(0,0),1.05);assert.equal(clear(6.5,0),0);
  assert.equal(bend(0,0,0),1);assert.equal(bend(6+LOW_BEND,0,-east),0);assert.equal(bend(20,0,east),0);
  assert.ok(crawls('mire')&&crawls('stalker'),'lowered they would vanish under the ground');for(const kind of ['normal','fox','warden','pilgrim','crusher'])assert.ok(!crawls(kind),kind);
  let last=0;for(let x=6+LOW_BEND;x>5.9;x-=.05){const b=bend(x,0,-east);assert.ok(b>=last-1e-9);last=b;}assert.equal(last,1);
  const pace=maskPace({placed:[p]},()=>null);assert.ok(Math.abs(pace({x:0,z:0},1,0,8)*8-LOW_MASK_PACE)<1e-9);assert.equal(pace({x:0,z:0},1,0,1.2),1);assert.equal(pace({x:9,z:0},1,0,8),1);
  assert.equal(bend(6.5,0,0),0,'along the wall');assert.equal(bend(6.4,0,-east),bend(6.4,0,east),'and rises as it bent');
});

// ---- the two kinds
test('both kinds are walked from mouth to mouth by a real body, in both directions',()=>{
  each(OWN,(k,n)=>{for(const turn of k.plans[n].turns){
    const p=lay(k,n,turn),s=assemble([p],{stage:'shrine',seed:1}),walls=s.boxes as Obstacle[];
    const floor=new Set(p.cells.filter(c=>c.floor).map(c=>c.x+','+c.z)),[a,b]=p.mouths,from=[a.cell,b.cell],route=new Map<string,string>(),queue=[from[0].join()];route.set(queue[0],'');
    for(const c of queue){const [x,z]=c.split(',').map(Number);for(const [dx,dz] of DIR){const t=(x+dx)+','+(z+dz);if(floor.has(t)&&!route.has(t)&&s.joined(x,z,x+dx,z+dz)){route.set(t,c);queue.push(t);}}}
    const way:string[]=[];for(let c=from[1].join();c;c=route.get(c)!)way.push(c);assert.equal(way.at(-1),from[0].join(),`${k.id} ${n} ${turn}`);
    for(const path of [way,[...way].reverse()]){
      let at={x:+path[0].split(',')[0]*4,z:+path[0].split(',')[1]*4};
      for(const c of path){const [x,z]=c.split(',').map(v=>+v*4);let i=0;for(;i<200&&Math.hypot(at.x-x,at.z-z)>.3;i++){const l=Math.hypot(x-at.x,z-at.z);at=movePlayer(at,(x-at.x)/l,(z-at.z)/l,0,false,.03,walls);}assert.ok(i<200,`${k.id} ${n} turn ${turn}: held at ${at.x},${at.z} before ${c}`);}
    }
  }});
});

const kitFor=(stage:StageId,mobile:boolean)=>createBuildKit({stage,seed:7,layout:{} as never,mobile,obstacles:[],site:{} as never});
void test('the enclosed roof takes its fill from the high windows without another fixture or a light past the eaves',()=>{
  for(const stage of ['orchestra','abyss','shrine','ultrareal'] as const)for(const mobile of [false,true]){
    const kit=kitFor(stage,mobile),p=lay(yane,0,mobile?5:0,10,-20,stage);
    for(const _ of yane.build(kit,p,{stage,fine:!mobile,random:seededRandom(5)}));
    const lamps=kit.lamps();
    assert.equal(lamps.length,3);
    const top=lamps.find(l=>l.position.y>7)!;
    assert.deepEqual([top.position.x,top.position.z,top.floor],[p.centre.x,p.centre.z,0]);
    if(stage==='orchestra'||stage==='abyss'){
      assert.equal(kit.pools.length,1);
      const fill=kit.pools[0];
      assert.deepEqual([fill.x,fill.y,fill.z,fill.floor],[top.position.x,top.position.y,top.position.z,0]);
      assert.ok(fill.radius<=6&&fill.radius>4&&fill.power>0&&fill.shape==='square');
    }else assert.equal(kit.pools.length,0);
    kit.dispose();
  }
});
type Count={total:number;crown:number;longest:number;slice:number;lamps:number;below:number};
function measure(k:Kind,p:Placed,stage:StageId,mobile:boolean,clearWater=false):Count{
  const kit=kitFor(stage,mobile);(kit as {clearWater?:boolean}).clearWater=clearWater;let lamps=0,slice=0,since=0;const fixture=kit.fixture;kit.fixture=(...a:Parameters<typeof fixture>)=>{lamps++;return fixture(...a);};
  const {box:solid,add}=kit;kit.box=(...a:Parameters<typeof solid>)=>{for(let f=a[7]??63;f;f&=f-1)since+=2;return solid(...a);};kit.add=(...a:Parameters<typeof add>)=>{since+=(a[0].index?.count??a[0].getAttribute('position').count)/3;return add(...a);};
  for(const _ of k.build(kit,p,{stage,fine:!mobile,random:seededRandom(5)})){slice=Math.max(slice,since);since=0;}slice=Math.max(slice,since);
  let total=0,crown=0,longest=0,below=0;
  for(const m of kit.batch.build()){
    const P=m.geometry.getAttribute('position'),I=m.geometry.index!;
    for(let i=0;i<I.count;i+=3){
      const v=[0,1,2].map(j=>I.getX(i+j)),y=v.map(q=>P.getY(q));total++;if(y[0]+y[1]+y[2]>13.5)crown++;if(Math.max(...y)<-2.5)below++;
      for(const q of v)assert.ok(Number.isFinite(P.getX(q)+P.getY(q)+P.getZ(q)));
      longest=Math.max(longest,Math.max(...v.map(q=>P.getX(q)))-Math.min(...v.map(q=>P.getX(q))),Math.max(...v.map(q=>P.getZ(q)))-Math.min(...v.map(q=>P.getZ(q))));
    }
  }
  return {total,crown,longest,slice,lamps,below};
}
test('triangles, pieces and lamps stay inside the figures in every house',()=>{
  for(const stage of STAGE_ORDER)for(const mobile of [false,true])each(OWN,(k,n)=>{
    const c=measure(k,lay(k,n,0,10,-20,stage),stage,mobile),where=`${k.id} ${n} ${stage} ${mobile?'phone':'high'}: ${c.total} triangles`;
    assert.ok(c.total>250&&c.total<=(mobile?k.tris.phone:k.tris.high),where);
    if(stage!=='mountain')assert.ok(c.crown<=k.tris.crown,`${where}, ${c.crown} above the roofs`);
    assert.ok(c.longest<=8,`${where}, a piece of ${c.longest} m`);assert.ok(c.slice<=1500,`${where}, ${c.slice} at one go`);
    assert.equal(c.lamps,k===taiko?2:3,where);
  });
});
test('the bridge of the concert hall shows white keys and black ones',()=>{
  for(const mobile of [false,true]){
    const kit=kitFor('orchestra',mobile),area:Record<string,number>={},{add}=kit;kit.add=(...a:Parameters<typeof add>)=>{const P=a[0].getAttribute('position'),n=(a[0].index?.count??P.count)/3;area[a[1]]=(area[a[1]]??0)+n;return add(...a);};
    for(const _ of taiko.build(kit,lay(taiko,0,0,10,-20,'orchestra'),{stage:'orchestra',fine:!mobile,random:seededRandom(5)}));
    // Paper wears the pattern of an old wallpaper, brown as the boards beside it: nobody saw a key.
    assert.ok(area.circusIvoryPaint>20&&area.black>10,JSON.stringify(area));assert.equal(area.paper,undefined);
  }
});
/** Highest upward face at a point, at most `reach` over `from`. */
function drawn(k:Kind,p:Placed,mobile:boolean,stage:StageId='shrine'){
  const kit=kitFor(stage,mobile);for(const _ of k.build(kit,p,{stage,fine:!mobile,random:seededRandom(5)}));
  const faces=kit.batch.build().flatMap(m=>{const P=m.geometry.getAttribute('position'),I=m.geometry.index!;return Array.from({length:I.count/3},(_,i)=>[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(P,I.getX(i*3+j))));}).filter(([a,b,c])=>(c.x-a.x)*(b.z-a.z)-(b.x-a.x)*(c.z-a.z)>1e-9);
  return (x:number,z:number,from:number,reach=.6)=>{let best=-Infinity;for(const [a,b,c] of faces){
    if(x<Math.min(a.x,b.x,c.x)||x>Math.max(a.x,b.x,c.x)||z<Math.min(a.z,b.z,c.z)||z>Math.max(a.z,b.z,c.z))continue;
    const D=(b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z),u=((x-a.x)*(c.z-a.z)-(c.x-a.x)*(z-a.z))/D,v=((b.x-a.x)*(z-a.z)-(x-a.x)*(b.z-a.z))/D,y=a.y+u*(b.y-a.y)+v*(c.y-a.y);if(u>-1e-6&&v>-1e-6&&u+v<1+1e-6&&y<from+reach)best=Math.max(best,y);}return best;};
}
test('feet neither hang nor sink: 3 cm on the bridge, half a tread on the stairs, at both qualities',()=>{
  for(const mobile of [false,true]){
    for(const stage of ['shrine','orchestra','ultrareal','parallel'] as const){
      const p=lay(taiko,1,0,0,0,stage),lift=planLift(p.plan),top=drawn(taiko,p,mobile,stage);let hung=0,n=0;
      for(let u=-7.93;u<7.95;u+=.061)for(const w of [-.8,.45]){const at=p.point(u,w),off=top(at.x,at.z,lift(u,w)!)-lift(u,w)!;n++;assert.ok(off<=.032,`${stage}: ${off} at ${u},${w}`);if(off<-.03)hung++;}
      assert.ok(hung<n*.08,`${stage}: only the joints lie deeper, not ${hung} of ${n}`);
    }
    const p=lay(yane,1,0,0,0),lift=planLift(p.plan),top=drawn(yane,p,mobile);
    for(const [i,j] of [[0,2],[1,2],[5,0],[6,0]])for(let a=-1.3;a<=1.31;a+=.13)for(const b of [-.9,0,.9]){const u=(i-3)*4+a,w=(j-1)*4+b,at=p.point(u,w),h=lift(u,w)!,off=top(at.x,at.z,h)-h;assert.ok(Math.abs(off)<=.135,`stair ${i},${j}: ${off} at ${u},${w}`);}
  }
});
test('the image in the moat is built only for clear water, and is cheap',()=>{
  const p=lay(taiko,1),dull=measure(taiko,p,'shrine',false),clear=measure(taiko,p,'shrine',false,true);
  assert.equal(dull.below,0);assert.ok(clear.below>0&&clear.total-dull.total<400,`${clear.total-dull.total}`);
  for(let turn=0;turn<2;turn++)assert.deepEqual(measure(taiko,lay(taiko,2,turn),'shrine',false),measure(taiko,lay(taiko,2,turn),'shrine',false),'same seed, same bridge');
});
test('marks are twelve by twelve and names are on the list',()=>{
  for(const k of OWN)for(const stage of STAGE_ORDER){const m=k.mark(stage);assert.equal(m.length,12);assert.ok(m.every(r=>/^[.#]{12}$/.test(r)),k.id);assert.ok(NAMES.includes(k.name(stage)));}
  assert.ok(taiko.plans.every(p=>planLift(p)(0,0)!<=CREST));assert.ok(planLift(yane.plans[0])(2,2.01)!<=5.1);
});
test('boards and tiles answer a walking foot, a crouched one not',()=>{
  const heard:string[]=[],p=lay(yane,0,0,0,0),rule=sounding(p,{cue:n=>heard.push(n)},'tile',1,[[3,5]]),go=(speed:number,v:number,floor=0)=>{heard.length=0;rule.reset!();for(let u=-5;u<5;u+=speed*.02)rule.step!(.02,p.point(u,v),floor);return heard.length;};
  // The hotel strolls at the pace at which others crouch: whoever knows the posture is asked, and then also in stopped time.
  let down=false;const told:string[]=[],known=sounding(p,{cue:n=>told.push(n),crouched:()=>down},'tile',1),stroll=(dt:number,speed=1.7)=>{told.length=0;known.reset!();for(let u=-5;u<5;u+=speed*.02)known.step!(dt,p.point(u,4),0);return told.length;};
  assert.ok(stroll(.02)>=8);assert.ok(stroll(0)>=8);down=true;assert.equal(stroll(.02),0);assert.equal(stroll(0,3.4),0);
  heard.length=0;rule.reset!();for(let u=-5;u<5;u+=.034)rule.step!(0,p.point(u,4),0);assert.equal(heard.length,0,'stopped time makes nobody louder');
  const walk=go(3.4,4);assert.ok(walk>=8&&walk<=10,String(walk));assert.equal(go(1.7,4),0);assert.ok(go(3.4,5)>=walk+1,'the loose tile');assert.equal(go(3.4,4,4.8),0,'on the storey above');assert.equal(rule.state(),0);
});

// ---- the far view
function village(stage:StageId='shrine'):{layout:LayoutView;placed:Placed;at:(x:number,z:number)=>string}{
  const placed=stand(yane,yane.plans[0],{stage,x:-3,z:-1,turn:0,met:[{mouth:0,stub:0},{mouth:1,stub:0}]}),taken=new Set(placed.cells.map(c=>c.x+','+c.z)),cells:any[]=[],courts:{x:number;z:number}[]=[],r=seededRandom(9),map=new Map<string,string>();
  for(let x=-30;x<=30;x++)for(let z=-30;z<=11;z++){
    const k=x+','+z;if(taken.has(k)){map.set(k,'house');continue;}
    const d=r();if(d<.34){courts.push({x,z});map.set(k,'court');}else if(d<.62){cells.push({x,z,h:d<.36?9:3.8,kind:'passage'});map.set(k,d<.36?'hall':'lane');}else if(d<.66){cells.push({x,z,h:4.5,kind:'yokocho'});map.set(k,'open');}else map.set(k,'solid');
  }
  return {placed,layout:{cells,courts,grid:new Map(cells.map(c=>[c.x+','+c.z,c]))},at:(x,z)=>map.get(x+','+z)??'solid'};
}
test('a lookout lists no cell that something hides, and misses few that show',()=>{
  const {layout,placed,at}=village(),plan=assemble([placed],{stage:'shrine',seed:1}),[set]=lookoutSets(plan,layout,4.6),eyes=lookoutEyes(placed);
  assert.equal(eyes.length,5);assert.ok(eyes.every(e=>e.y>=3.6+STAND_EYE-1e-6&&e.y<5.1+STAND_EYE));
  // An oracle of its own: walks the line in steps of 5 cm instead of from border to border.
  const top=(x:number,z:number)=>({court:0,open:0,house:0,hall:9,lane:4.6,solid:4.6} as Record<string,number>)[at(x,z)];
  const free=(e:{x:number;y:number;z:number},x:number,y:number,z:number)=>{const l=Math.hypot(x-e.x,z-e.z),n=Math.ceil(l/.05),i0=Math.round(e.x/4),j0=Math.round(e.z/4),i1=Math.round(x/4),j1=Math.round(z/4);
    for(let k=1;k<n;k++){const t=k/n,i=Math.round((e.x+(x-e.x)*t)/4),j=Math.round((e.z+(z-e.z)*t)/4);if(i===i0&&j===j0)continue;if(i===i1&&j===j1)return true;if(e.y+(y-e.y)*t<top(i,j)-.06)return false;}return true;};
  let listed=0,shown=0,missed=0;
  for(let x=-30;x<=30;x++)for(let z=-30;z<=11;z++){
    const kind=at(x,z);if(kind==='house'||kind==='solid')continue;const far=Math.hypot(x*4-placed.centre.x,z*4-placed.centre.z);if(far>89)continue;
    const heights=kind==='court'?[0]:[kind==='open'?4.15:kind==='hall'?9:4.6];let seen=false;
    for(const e of eyes)for(const y of heights)for(let a=-1.9;a<=1.91&&!seen;a+=.38)for(let b=-1.9;b<=1.91&&!seen;b+=.38)seen=free(e,x*4+a,y,z*4+b);
    if(inSet(set.cells,x,z)){listed++;assert.ok(seen,`${kind} ${x},${z} is hidden`);}else if(seen)missed++;if(seen)shown++;
  }
  assert.ok(listed>150,`${listed}`);assert.ok(missed<shown*.2,`${missed} of ${shown} missed`);
  const active=lookoutAt(plan,[set]),c=placed.centre;assert.equal(active(c.x+5,c.z),set);assert.equal(active(c.x-10,c.z+4),null);assert.equal(active(c.x,c.z),null);
  assert.deepEqual(lookoutSets({...plan,stage:'mountain'},layout,4.6),[]);assert.equal(cellCode(-64,-64),0);
});
test('the sea of roofs covers what has a ceiling, meets itself without gaps and stays apart from everything else',()=>{
  const {layout,placed}=village(),kit=kitFor('shrine',false);(kit as {layout?:unknown}).layout=layout;const before=kit.batch.placing;
  for(const _ of buildRoofscape(kit,layout))assert.equal(kit.batch.placing,before);assert.equal(kit.batch.placing,before);assert.equal(kit.ground,true);
  let n=0,top=0,up=0;const roofed=layout.cells.filter(c=>c.kind==='passage').length;
  const edges=new Map<string,{n:number;x:number;z:number}>(),same=(ax:number,az:number,bx:number,bz:number)=>{const a=layout.grid.get(ax+','+az),b=layout.grid.get(bx+','+bz);return a?.kind==='passage'&&b?.kind==='passage'&&a.h===b.h;};
  for(const m of kit.batch.build()){
    assert.ok(m.ranges.length);const P=m.geometry.getAttribute('position'),N=m.geometry.getAttribute('normal'),I=m.geometry.index!;n+=I.count/3;
    for(let i=0;i<I.count;i+=3){const q=[0,1,2].map(j=>I.getX(i+j)),spot=(v:number)=>[P.getX(v),P.getY(v),P.getZ(v)].map(c=>c.toFixed(3)).join();for(let j=0;j<3;j++){const a=q[j],b=q[(j+1)%3],k=[spot(a),spot(b)].sort().join('|'),e=edges.get(k);if(e)e.n++;else edges.set(k,{n:1,x:(P.getX(a)+P.getX(b))/2,z:(P.getZ(a)+P.getZ(b))/2});}}
    for(let i=0;i<P.count;i++){top=Math.max(top,P.getY(i));if(N.getY(i)>.5)up++;assert.ok(N.getY(i)>-.01);}
  }
  for(const e of edges.values())if(e.n===1){
    const x=Math.round(e.x/2),z=Math.round(e.z/2),i=Math.floor((e.x+2)/4+.01),j=Math.floor((e.z+2)/4+.01);
    if(Math.abs(e.x-x*2)<.01&&(x&1))assert.ok(!same(i-1,Math.round(e.z/4),i,Math.round(e.z/4)),`gap at ${e.x},${e.z}`);
    if(Math.abs(e.z-z*2)<.01&&(z&1))assert.ok(!same(Math.round(e.x/4),j-1,Math.round(e.x/4),j),`gap at ${e.x},${e.z}`);
  }
  assert.ok(kit.batch.regions.length>4&&kit.batch.regions.every(r=>r.level===ROOF_LEVEL));
  assert.ok(up>0&&n/roofed<=16,`${n/roofed} triangles a cell`);assert.ok(top<9+1.5);assert.ok(placed);
  const none=kitFor('mountain',false);for(const _ of buildRoofscape(none,layout));assert.equal(none.batch.build().length,0);
});
