import test from 'node:test';
import assert from 'node:assert/strict';
import {createBuildKit} from '../app/build-kit.ts';
import {movePlayer,RADIUS,type Obstacle,type Position} from '../app/movement.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {segmentHits} from '../app/spatial.ts';
import {STAGE_ORDER,type StageId} from '../app/stage-profile.ts';
import butai,{courtPlan} from '../app/structures/kinds/butai.ts';
import hoist,{DECK_SIDE} from '../app/structures/kinds/hoist.ts';
import {planLift} from '../app/structures/lift.ts';
import {DIR,stand} from '../app/structures/plan.ts';
import {Carry,Drop,fallHeight,HESITATE,HOIST,Hoist,hoistRise,STAGGER_PACE} from '../app/structures/ride.ts';
import {BOUND_LINE,StructureRuntime} from '../app/structures/runtime.ts';
import {assemble} from '../app/structures/shell.ts';
import type {Kind,Placed,Plan,RuleContext} from '../app/structures/types.ts';

const PLANS:readonly Plan[]=[...butai.plans,courtPlan];
const lay=(k:Kind,plan:Plan,turn=0,stage:StageId='shrine')=>stand(k,plan,{stage,x:10,z:-20,turn});
const everywhere=(visit:(p:Placed,walls:Obstacle[],name:string)=>void)=>PLANS.forEach((plan,n)=>{for(const turn of plan.turns){const p=lay(butai,plan,turn);visit(p,assemble([p],{stage:'shrine',seed:1}).boxes as Obstacle[],`plan ${n} turn ${turn}`);}});
type Heard={at:Position;radius:number;limit:number;cause:string};
function context(o:{masksNear?:()=>number;phase?:0|1|2}={}){
  const heard:Heard[]=[],said:string[]=[],cues:string[]=[],phase={now:o.phase??0};
  const ctx:RuleContext={random:()=>.5,hear:(at,h)=>{heard.push({at:{...at},...h});},strike:()=>false,rest(){},power(){},cue:name=>{cues.push(name);},say:line=>{said.push(line);},masksNear:o.masksNear??(()=>0),phase:()=>phase.now as 0|1|2};
  return {ctx,heard,said,cues,phase};
}
const hits=(walls:Obstacle[],p:Position,r=RADIUS)=>walls.some(o=>p.x>o.minX-r&&p.x<o.maxX+r&&p.z>o.minZ-r&&p.z<o.maxZ+r);
const step=(p:Position,wish:Position,dt:number,walls:Obstacle[],pace=1)=>movePlayer(p,wish.x*pace,wish.z*pace,0,false,dt,walls);
/** World direction out of the gap. */
const outward=(p:Placed)=>{const [x,z,d]=p.plan.drop!.edge,a=p.point(x,z),b=p.point(x+DIR[d][0],z+DIR[d][1]);return {x:b.x-a.x,z:b.z-a.z};};
const before=(p:Placed,back:number,aside=0)=>{const [x,z,d]=p.plan.drop!.edge;return p.point(x-DIR[d][0]*back+aside,z-DIR[d][1]*back);};

test('the landing and every place round it are free, in every plan and every turn',()=>{
  everywhere((p,walls,name)=>{
    const drop=new Drop(p,context().ctx),spots=drop.spots([]);assert.equal(spots.length,5);
    for(const s of spots){assert.ok(!hits(walls,s),`${name}: ${s.x},${s.z}`);const at=p.local(s.x,s.z);assert.equal(p.cells.some(c=>Math.round(s.x/4)===c.x&&Math.round(s.z/4)===c.z&&p.plan.rows[c.j][c.i]==='v'),true,`${name} ${at.x}`);}
    // Every mask walks on the middles of cells: none may be blocked, and from the stage no way leads down but the leap.
    for(const c of p.cells)if(c.floor)assert.ok(!hits(walls,{x:c.x*4,z:c.z*4}),`${name}: node ${c.i},${c.j}`);
    const [x,z]=p.plan.drop!.to,to=p.point(x,z),from=before(p,.6);assert.ok(segmentHits(walls,from.x,from.z,to.x,to.z),`${name}: the gap must be a rail for whoever walks`);
  });
});

test('a real body walks up from the foot, leans out, lands, wades and leaves by the other mouth',()=>{
  everywhere((p,walls,name)=>{
    const said=context(),run=new StructureRuntime(assemble([p],{stage:'shrine',seed:1}),said.ctx,[butai]),lift=planLift(p.plan),shift=(p.plan.rows[0].length-3)as number,cols=p.plan.rows[0].length;
    const mid=(i:number,j:number)=>p.point((i-(cols-1)/2)*4,(j-1.5)*4),k=shift/2,foot=mid(2+k,3);let at=foot,rode=0,lost=0,top=0;
    for(const goal of [mid(2+k,2),mid(2+k,1),mid(1+k,1),mid(k,1)]){let n=0;for(;Math.hypot(goal.x-at.x,goal.z-at.z)>.25;n++){assert.ok(n<400,`${name}: held at ${JSON.stringify(p.local(at.x,at.z))}`);const l=Math.hypot(goal.x-at.x,goal.z-at.z);at=step(at,{x:(goal.x-at.x)/l,z:(goal.z-at.z)/l},.03,walls);assert.equal(run.step(.03,at,0,{x:0,z:0}),null);}}
    const wish=outward(p);let last=3.9;
    for(let n=0;n<200&&!lost;n++){
      const ride=run.step(1/60,at,0,wish);
      if(ride){rode+=1/60;at={x:ride.x,z:ride.z};assert.ok(Math.abs(ride.y-last)<.17,`${name}: jumped ${ride.y-last}`);last=ride.y;top=Math.max(top,ride.y);if(ride.done)lost=1;}else at=step(at,wish,1/60,walls);
    }
    const low=lift(...p.plan.drop!.to)!;
    assert.ok(lost&&Math.abs(rode-.95)<.05,`${name}: ${rode}`);assert.ok(Math.abs(last-low)<1e-6);assert.ok(top<4.3);
    assert.deepEqual(said.heard.map(h=>[h.radius,h.limit,h.cause]),[[60,2,'leap']]);assert.deepEqual(said.cues,['leap','splash']);
    assert.equal(run.pace(at),.45,'water to the knee');assert.equal(run.riding,false);
    const [i,j,d]=p.plan.mouths[1],end=p.point((i-(cols-1)/2)*4+DIR[d][0]*1.9,(j-1.5)*4+DIR[d][1]*1.9);
    for(let n=0;n<200;n++){run.step(.03,at,0,{x:0,z:0});const l=Math.hypot(end.x-at.x,end.z-at.z);if(l<.1)break;at=step(at,{x:(end.x-at.x)/l,z:(end.z-at.z)/l},.03,walls,run.pace(at));}
    assert.ok(Math.hypot(end.x-at.x,end.z-at.z)<.12,`${name}: cannot leave the water`);
  });
});

test('nobody falls who does not mean it',()=>{
  for(const turn of butai.plans[0].turns){
    const p=lay(butai,butai.plans[0],turn),out=outward(p),along={x:-out.z,z:out.x},drop=new Drop(p,context().ctx),near=before(p,.61);
    const lean=(wish:Position,seconds:number,at=near)=>{drop.reset();for(let t=0;t<seconds;t+=1/60)if(drop.step(1/60,at,0,wish))return true;return false;};
    assert.equal(lean({x:0,z:0},9),false,'standing');assert.equal(lean(along,9),false,'along the rail');assert.equal(lean({x:-out.x,z:-out.z},9),false,'away');
    assert.equal(lean({x:out.x*.5+along.x*.85,z:out.z*.5+along.z*.85},9),false,'past it');
    assert.equal(lean(out,.22),false,'a touch');assert.equal(lean(out,.4),true,'a decision');assert.equal(lean(out,9,before(p,.61,1.3)),false,'the rail beside it holds');
    assert.equal(lean(out,9,before(p,1.4)),false,'a pace away');
    // Two touches are not one push.
    drop.reset();for(let n=0;n<20;n++){assert.equal(drop.step(.1,near,0,out),null);assert.equal(drop.step(.1,near,0,out),null);assert.equal(drop.step(.02,near,0,{x:0,z:0}),null);}
    drop.reset();assert.equal(drop.prompt(near,0),'飛び降りる');assert.equal(drop.prompt(near,4.8),'','not from the deck above');assert.equal(drop.prompt(before(p,-1),0),'','not from below');
    assert.ok(drop.use(near,0)&&drop.riding&&drop.prompt(near,0)==='');
  }
});

test('the fall is one curve at any picture rate, and nothing tilts or shakes for whoever asked for less motion',()=>{
  const p=lay(butai,butai.plans[0]),low=planLift(p.plan)(-4,-6)!;
  assert.equal(fallHeight(3.9,low,0,.95),3.9);assert.ok(Math.abs(fallHeight(3.9,low,.95,.95)-low)<1e-9);
  for(const calm of [false,true])for(const dt of [1/144,1/60,1/30,.05]){
    const drop=new Drop(p,context().ctx,()=>calm);drop.use(before(p,.7),0);let t=0,high=3.9,dip=0;
    for(;;){const r=drop.step(dt,{x:0,z:0},0,{x:0,z:0})!;t+=dt;assert.ok(r.y>=low-1e-9&&r.y<=(calm?3.9:4.1));high=Math.max(high,r.y);if(r.done)break;assert.ok(Math.abs(r.y-fallHeight(3.9,low,t,.95,calm?0:1))<1e-9);}
    assert.ok(t<.95+dt+1e-9);assert.equal(high>3.9,!calm);
    let slow=0;for(let s=0;s<1;s+=dt){drop.step(dt,{x:0,z:0},0,{x:0,z:0});if(drop.pace===STAGGER_PACE)slow+=dt;dip=Math.max(dip,drop.dip);assert.ok(drop.dip>=0&&drop.dip<.25);}
    assert.ok(Math.abs(slow-.5)<=.06,`${slow}`);assert.equal(dip>.1,!calm);
  }
});

type Mask={id:number;x:number;z:number;floor:number;chasing:boolean;fly:null|{from:Position;to:Position;wait:number;seconds:number;clock:number}};
/** The part of the masks the gameplay gives: a flight of its own clock, and a run at the visitor on the ground. */
function chaseDown(p:Placed,dt:number,start:number,flee:(t:number)=>Position,random=()=>.5){
  const drop=new Drop(p,context().ctx),carry=new Carry(drop),walls=assemble([p],{stage:'shrine',seed:1}).boxes as Obstacle[],m:Mask={id:4,...before(p,start,(random()-.5)*1.2),floor:0,chasing:true,fly:null};
  const send=(id:number,to:Position,wait:number,seconds:number)=>{if(id!==m.id)return false;if(m.fly){m.fly.to={...to};m.fly.wait=m.fly.clock+wait;}else m.fly={from:{x:m.x,z:m.z},to:{...to},wait,seconds,clock:0};return true;};
  let at=before(p,.65),y=3.9,landed=Infinity,closest=Infinity,jumped=false,down=Infinity;drop.use(at,0);
  for(let t=0;t<6;t+=dt){
    const ride=drop.step(dt,at,0,{x:0,z:0});if(ride){at={x:ride.x,z:ride.z};if(ride.done)landed=t;}else at=step(at,flee(t-landed),dt,walls,.45*drop.pace);
    if(carry.step(dt,[m],at,send)>=0)jumped=true;
    if(m.fly){const f=m.fly;f.clock+=dt;const s=Math.max(0,Math.min(1,(f.clock-f.wait)/f.seconds));if(f.clock>f.wait){m.x=f.from.x+(f.to.x-f.from.x)*s;m.z=f.from.z+(f.to.z-f.from.z)*s;y=fallHeight(3.9,-.25,f.clock-f.wait,f.seconds);}if(s>=1){m.fly=null;down=t;}}
    else if(down<t){const l=Math.hypot(at.x-m.x,at.z-m.z)||1;const n=step(m,{x:(at.x-m.x)/l,z:(at.z-m.z)/l},dt,walls,.45*8.1/3.4);m.x=n.x;m.z=n.z;}
    if(t>=landed&&t<landed+1)closest=Math.min(closest,Math.hypot(at.x-m.x,y+.25,at.z-m.z));
  }
  return {jumped,closest,after:down-landed};
}
test('the mask on the heels comes after you, never within reach during the first second',()=>{
  const random=seededRandom(0x51ed);
  for(const turn of butai.plans[0].turns){const p=lay(butai,butai.plans[0],turn);
    for(const dt of [1/144,1/60,.05])for(const start of [.7,1.6,2.9])for(let n=0;n<4;n++){
      const a=random()*2*Math.PI,pace=n?1:0,r=chaseDown(p,dt,start,()=>({x:Math.cos(a)*pace,z:Math.sin(a)*pace}),random);
      assert.ok(r.jumped,`turn ${turn}, ${start} m`);assert.ok(r.closest>=.8,`turn ${turn} dt ${dt} from ${start} m: ${r.closest.toFixed(2)} m`);
      assert.ok(r.after>1&&r.after<1.35,`lands ${r.after.toFixed(2)} s later`);
    }}
});
test('only the nearest chasing mask before the gap jumps, and only in the first seconds',()=>{
  const p=lay(butai,butai.plans[0],5),make=(list:Omit<Mask,'fly'>[],late=0)=>{
    const drop=new Drop(p,context().ctx),carry=new Carry(drop),sent:number[]=[],at=before(p,.65);drop.use(at,0);
    for(let t=0;t<7;t+=.05){drop.step(.05,at,0,{x:0,z:0});carry.step(.05,t<late?[]:list,p.point(-4,-6),(id,_,wait)=>{if(wait)sent.push(id);return true;});}
    return sent;
  };
  const m=(id:number,back:number,o={},side=0)=>({id,...before(p,back,side),floor:0,chasing:true,...o});
  assert.deepEqual(make([m(1,2.5),m(2,1),m(3,1.8)]),[2]);assert.deepEqual(make([m(1,3.4)]),[]);assert.deepEqual(make([m(1,1,{chasing:false})]),[]);
  assert.deepEqual(make([m(1,1,{floor:4.8})]),[]);assert.deepEqual(make([m(1,-2)]),[],'the one in the water');assert.deepEqual(make([m(1,1)],3.5),[1]);assert.deepEqual(make([m(1,1)],4.2),[]);
  // Whoever stands exactly where it would land moves its landing, not the visitor.
  const drop=new Drop(p,context().ctx),carry=new Carry(drop),goals:Position[]=[],visitor=p.point(-4,-6);drop.use(before(p,.65),0);
  for(let t=0;t<3;t+=.05){drop.step(.05,visitor,0,{x:0,z:0});carry.step(.05,[m(1,1)],visitor,(_,to)=>{goals.push({...to});return true;});}
  assert.equal(goals.length,2);for(const g of goals)assert.ok(Math.hypot(g.x-visitor.x,g.z-visitor.z)>=1.6);assert.ok(HESITATE>1);
});
test('in the first minutes of a first night the stage refuses, afterwards a leap can be repeated',()=>{
  const p=lay(butai,butai.plans[1],2),c=context(),run=new StructureRuntime(assemble([p],{stage:'shrine',seed:1}),c.ctx,[butai]),at=before(p,.65);run.bind(3);
  assert.equal(run.prompt(at,0),'飛び降りる');run.interact(at,0);assert.equal(run.riding,false);assert.deepEqual(c.said,[BOUND_LINE]);
  for(let t=0;t<2.8;t+=.05)assert.equal(run.step(.05,at,0,outward(p)),null);for(let t=0;t<.3;t+=.05)run.step(.05,at,0,{x:0,z:0});
  for(let n=0;n<2;n++){assert.ok(run.interact(at,0));let left=40;while(!run.step(.05,at,0)?.done)assert.ok(left-->0);assert.equal(run.riding,false);}
  run.interact(at,0);run.release();assert.equal(run.riding,false);assert.equal(run.step(.05,at,0),null);
});

// ---- the hoist
const DECK=HOIST.rise;
function lifted(turn=0,o:Parameters<typeof context>[0]={}){const p=lay(hoist,hoist.plans[0],turn),c=context(o),h=new Hoist(p,DECK_SIDE,c.ctx);return {p,h,...c};}
const until=(h:Hoist,at:Position,floor:number,dt=1/60)=>{let t=0,last=null;for(;t<20;){const r=h.step(dt,at,floor);t+=dt;if(r){at={x:r.x,z:r.z};floor=r.floor;last={...r};if(r.done)break;}else if(h.phase==='low'||h.phase==='high')break;}return {t,at,floor,last};};
test('a storey in two and a half seconds, on to the deck, heard on both storeys; back down without a sound',()=>{
  for(const turn of hoist.plans[0].turns)for(const dt of [1/144,1/60,.05]){
    const {p,h,heard,cues,said}=lifted(turn),centre=p.point(0,0);
    assert.equal(h.prompt(centre,0),'歯止めを外す');assert.ok(h.use(centre,0));assert.ok(h.riding);
    const up=until(h,centre,0,dt);assert.ok(Math.abs(up.t-3.6)<=dt+1e-6,`${up.t}`);assert.equal(up.floor,DECK);assert.equal(up.last!.y,DECK);
    const local=p.local(up.at.x,up.at.z);assert.ok(Math.abs(local.x)<1e-6&&local.z>2+RADIUS&&local.z<3.6,'inside the rail of the deck');
    assert.deepEqual(heard.map(x=>[x.radius,x.limit,x.cause]),[[45,1,'hoist']]);assert.deepEqual(cues,['hoist-up','hoist-crash']);
    assert.equal(h.prompt(up.at,DECK),'歯止めを外す');assert.equal(h.prompt(centre,0),'水昇りを呼ぶ');
    h.use(up.at,DECK);const down=until(h,up.at,DECK,dt);assert.ok(Math.abs(down.t-HOIST.board-HOIST.sink)<=dt+1e-6);assert.equal(down.floor,0);assert.equal(heard.length,1);assert.equal(cues.length,2);
    assert.equal(h.use(down.at,0),true);assert.equal(h.riding,false);assert.deepEqual(said,['水が、まだ満ちない']);
  }
  let last=0;for(let t=0;t<=2.5;t+=.01){const y=hoistRise(t);assert.ok(y>=last-1e-9&&y-last<.05);last=y;}assert.ok(Math.abs(hoistRise(2.5)-DECK)<1e-9);assert.equal(hoistRise(0),0);
});
test('the barrel fills in 40, 60 and 90 seconds and says so once',()=>{
  for(const phase of [0,1,2] as const){const {p,h,cues}=lifted(0,{phase}),c=p.point(0,0);h.use(c,0);let r=until(h,c,0);h.use(r.at,DECK);r=until(h,r.at,DECK);
    let t=0;while(h.water<1){h.step(.05,p.point(0,9),0);t+=.05;}assert.ok(Math.abs(t-HOIST.fill[phase])<.2,`${t}`);assert.equal(cues.filter(x=>x==='kon').length,1);assert.ok(h.use(c,0)&&h.riding);}
});
test('whoever is eleven metres behind is too late, whoever is nearer still has you',()=>{
  // The gameplay lets a mask catch within .8 m and .6 m of height, at 8.1 m a second.
  const caught=(behind:number)=>{const {p,h}=lifted(),c=p.point(0,0);let at=c,floor=0;h.use(c,0);for(let t=1/60;t<4;t+=1/60){const r=h.step(1/60,at,floor);if(r){at={x:r.x,z:r.z};floor=r.floor;}if(behind-8.1*t<.8&&floor<.6)return t;}return 0;};
  assert.equal(caught(11.2),0);assert.ok(caught(9)>1&&caught(9)<1.3);assert.ok(caught(5)>0);
});
test('there is never a second rider, and an empty plate waits above a head',()=>{
  let below=0;const {p,h}=lifted(0,{masksNear:()=>below}),c=p.point(0,0);h.use(c,0);
  assert.equal(h.prompt(c,0),'');assert.equal(h.use(c,0),false);assert.equal(h.use(p.point(0,2.8),DECK),false);
  const up=until(h,c,0);below=1;assert.ok(h.use(c,0));assert.equal(h.riding,false,'calling is not riding');
  for(let t=0;t<9;t+=1/60){assert.equal(h.step(1/60,p.point(0,5),0),null);assert.ok(h.plate>=HOIST.halt-.05);}
  assert.equal(h.use(up.at,DECK),false,'gone from the deck');below=0;h.step(1/60,c,0);for(let t=0;t<2;t+=1/60)h.step(1/60,c,0);assert.ok(h.plate>=HOIST.halt-.05,'the visitor has a head as well');
  for(let t=0;t<4;t+=1/60)h.step(1/60,p.point(0,5),0);assert.equal(h.phase,'low');assert.equal(h.plate,0);
  h.reset();assert.deepEqual([h.water,h.plate,h.phase,h.riding],[1,0,'low',false]);
});
test('its mouth is walked, its plate and rope and barrel hang together',()=>{
  for(const turn of hoist.plans[0].turns){
    const p=lay(hoist,hoist.plans[0],turn),walls=assemble([p],{stage:'shrine',seed:1}).boxes as Obstacle[];let at=p.point(.5,3);const goal=p.point(0,0);
    for(let n=0;n<200&&Math.hypot(goal.x-at.x,goal.z-at.z)>.1;n++){const l=Math.hypot(goal.x-at.x,goal.z-at.z);at=step(at,{x:(goal.x-at.x)/l,z:(goal.z-at.z)/l},.03,walls);}
    assert.ok(Math.hypot(goal.x-at.x,goal.z-at.z)<.12,`turn ${turn}`);
  }
  const p=lay(hoist,hoist.plans[0]),rule=hoist.rule!(p,context().ctx),pose=(group:string)=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;rule.pose!(group,m);return m;};let c=p.point(0,0),floor=0;rule.use!(c,floor);
  const groups=new Set(hoist.movers!(p,{stage:'shrine',fine:true,random:()=>0}).map(m=>m.group));assert.deepEqual([...groups],['plate','rope','barrel','line','float']);
  const rope=pose('rope')[5]+pose('line')[5];
  for(let t=0;t<3.7;t+=.05){const r=rule.step!(.05,c,floor);if(r){c={x:r.x,z:r.z};floor=r.floor;}
    const barrel=pose('barrel')[13],line=pose('line'),plate=pose('plate')[13];assert.ok(barrel-.46>=0&&line[13]-line[5]/2-(barrel+.46)<1e-3,'tied');assert.ok(Math.abs(plate+.02-(floor))<1e-6||t>2.8);assert.ok(Math.abs(pose('rope')[5]+line[5]-rope)<.3,'one rope');}
});

// ---- what they weigh
function measure(k:Kind,p:Placed,stage:StageId,mobile:boolean){
  const kit=createBuildKit({stage,seed:7,layout:{} as never,mobile,obstacles:[],site:{} as never});let lamps=0,slice=0,since=0;const {fixture,box,add}=kit;
  kit.fixture=(...a:Parameters<typeof fixture>)=>{lamps++;return fixture(...a);};kit.box=(...a:Parameters<typeof box>)=>{for(let f=a[7]??63;f;f&=f-1)since+=2;return box(...a);};kit.add=(...a:Parameters<typeof add>)=>{since+=(a[0].index?.count??a[0].getAttribute('position').count)/3;return add(...a);};
  for(const _ of k.build(kit,p,{stage,fine:!mobile,random:seededRandom(5)})){slice=Math.max(slice,since);since=0;}slice=Math.max(slice,since);assert.equal(kit.ground,true);
  let total=0,crown=0,longest=0,top=0;const base=stage==='mountain'?18:0;
  for(const m of kit.batch.build()){const P=m.geometry.getAttribute('position'),I=m.geometry.index!;
    for(let i=0;i<I.count;i+=3){const v=[0,1,2].map(j=>I.getX(i+j)),y=v.map(q=>P.getY(q));total++;if(y[0]+y[1]+y[2]>13.5+3*base)crown++;for(const q of v)assert.ok(Number.isFinite(P.getX(q)+P.getY(q)+P.getZ(q)));top=Math.max(top,...y);
      for(const axis of [0,2]){const c=v.map(q=>P.getComponent(q,axis));longest=Math.max(longest,Math.max(...c)-Math.min(...c));}}}
  return {total,crown,longest,slice,lamps,top:top-base};
}
test('triangles, pieces, slices and lamps stay inside the figures in every house',()=>{
  const rows:string[]=[];
  for(const stage of STAGE_ORDER)for(const mobile of [false,true])for(const [k,plan] of [...butai.plans.map(p=>[butai,p] as const),[butai,courtPlan] as const,...hoist.plans.map(p=>[hoist,p] as const)]){
    if(k===hoist&&stage==='mountain')continue;const court=plan===courtPlan;if(court&&stage!=='mountain')continue;
    // Ground z of the mountain is level round the first court: a plan at z −56…24 stands on one terrace of 12 m; others are measured there too.
    const p=stand(k,plan,{stage,x:0,z:stage==='mountain'?0:-20,turn:0}),c=measure(k,p,stage,mobile),most=court?{high:5000,phone:2400,crown:1600}:k.tris,where=`${k.id} ${plan.rows.length>1?plan.mouths[0][2]+'/'+plan.mouths[1][2]:''} ${stage} ${mobile?'phone':'high'}: ${c.total}`;
    rows.push(where);assert.ok(c.total>250&&c.total<=(mobile?most.phone:most.high),where);
    if(stage!=='mountain'){assert.ok(c.crown<=most.crown,`${where}, ${c.crown} above 4.5`);assert.ok(c.top<=(k===hoist?9.05:10.85),`${where}, top ${c.top}`);}
    assert.ok(c.longest<=8,`${where}, a piece of ${c.longest} m`);assert.ok(c.slice<=1500,`${where}, ${c.slice} at one go`);assert.equal(c.lamps,k===hoist?1:3,where);
  }
  const p=lay(hoist,hoist.plans[0]),parts=hoist.movers!(p,{stage:'shrine',fine:true,random:()=>0});assert.ok(parts.filter(m=>m.part==='lathe').length<=1&&parts.length<=10);
});
test('same seed, same stage; marks are twelve by twelve; names and lines are on the list',()=>{
  const NAMES=['舞台','投入堂','水昇り'],p=lay(butai,butai.plans[2],3);assert.deepEqual(measure(butai,p,'outer',false),measure(butai,p,'outer',false));
  for(const k of [butai,hoist])for(const stage of STAGE_ORDER){const m=k.mark(stage);assert.equal(m.length,12);assert.ok(m.every(r=>/^[.#]{12}$/.test(r)),k.id);assert.ok(NAMES.includes(k.name(stage)));}
  assert.equal(butai.name('mountain'),'投入堂');assert.equal(butai.max,2);assert.equal(hoist.max,1);assert.equal(butai.underDeck,false);assert.equal(hoist.underDeck,true);
});
