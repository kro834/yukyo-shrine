import test from 'node:test';
import assert from 'node:assert/strict';
import {DIRECTOR,EncounterDirector,SWEEP_NEAR,SWEEP_PACE,TEMPO,directorMasks,type DirectorInput,type DirectorMask,type DirectorStop,type Order} from '../app/encounter-director.ts';
import {seededRandom} from '../app/seeded-random.ts';
type P={x:number;z:number};
const MODES=['normal','hard','nightmare'] as const,DT=.1;
/** An open field of stops: path length is the way along the grid. */
const field=(from:P)=>(p:P)=>Math.abs(p.x-from.x)+Math.abs(p.z-from.z);
const grid=(step=24,half=5):DirectorStop[]=>{const out:DirectorStop[]=[];for(let x=-half;x<=half;x++)for(let z=-half;z<=half;z++)out.push({id:`${x},${z}`,point:{x:x*step+5,z:z*step-3},floor:0,visits:0});return out;};
const mask=(id:number,x:number,z:number,more:Partial<DirectorMask>={}):DirectorMask=>({id,position:{x,z},floor:0,free:true,arrived:false,...more});
const input=(o:Partial<DirectorInput>={}):DirectorInput=>({dt:DT,player:{x:0,z:0},floor:0,chase:false,contact:false,held:false,masks:[],stops:grid(),field,lit:()=>0,...o});
/** Walks ordered masks the way the class does: hurried while far from the stop, by their own pace near it. */
function walk(masks:DirectorMask[],stops:readonly DirectorStop[],orders:Map<number,Order>,dt:number){
 for(const m of masks){
  const o=orders.get(m.id);if(!o?.stop){m.arrived=false;continue;}
  const to=stops.find(s=>s.id===o.stop)!.point,dx=to.x-m.position.x,dz=to.z-m.position.z,d=Math.hypot(dx,dz),go=Math.min(d,(d>SWEEP_NEAR?Math.max(3.5,o.pace):3.5)*dt);
  if(d<.5){m.arrived=true;continue;}m.arrived=false;m.position={x:m.position.x+dx/d*go,z:m.position.z+dz/d*go};
 }
}
const obey=(orders:Map<number,Order>,given:readonly Order[])=>{for(const o of given)if(o.stop===null)orders.delete(o.mask);else orders.set(o.mask,o);};

test('orders depend on where the visitor was twelve seconds ago, never on where they are now',()=>{
 for(let n=0;n<200;n++){
  const r=seededRandom(n*31+7),end=45+Math.floor(r()*70),stops=grid();
  const trail:P[]=[];let p={x:(r()-.5)*80,z:(r()-.5)*80},way=r()*7;for(let t=0;t<=end;t++){if(r()<.2)way=r()*7;p={x:p.x+Math.sin(way)*5,z:p.z+Math.cos(way)*5};trail.push(p);}
  const start=Array.from({length:6},(_,i)=>({id:i,x:(r()-.5)*260,z:(r()-.5)*260}));
  // The second visitor turns round twelve seconds before the end and runs somewhere else entirely.
  const other=trail.map((q,t)=>t>end-12?{x:q.x+(t-end+13)*(r()-.5)*70,z:q.z-(t-end+13)*40}:q);
  const play=(path:P[])=>{
   const d=new EncounterDirector(TEMPO.normal),masks=start.map(s=>mask(s.id,s.x,s.z)),orders=new Map<number,Order>(),log:string[]=[];
   for(let t=0;t<end;t++)for(let k=0;k<4;k++){const got=d.step(input({dt:.25,player:path[t],masks,stops}));if(got.length)log.push(t+':'+JSON.stringify(got));obey(orders,got);walk(masks,stops,orders,.25);}
   return log.join('\n');
  };
  assert.equal(play(trail),play(other),'trail '+n);
 }
});

test('orders name existing stops and free masks on the visitor\'s storey, and nothing is drawn',()=>{
 const drawn=Math.random;Math.random=()=>{throw new Error('drawn');};
 try{
  let sent=0,twice=0;
  for(let n=0;n<40;n++){
   const r=seededRandom(n+900),stops=[...grid(),{id:'above',point:{x:0,z:0},floor:4.8,visits:0}],masks=Array.from({length:8},(_,i)=>mask(i,(r()-.5)*300,(r()-.5)*300,{floor:i===7?4.8:0})),orders=new Map<number,Order>(),d=new EncounterDirector(TEMPO.nightmare);let p={x:0,z:0};
   for(let t=0;t<900;t++){
    p={x:p.x+(r()-.45)*2,z:p.z+(r()-.5)*2};for(const m of masks)if(r()<.004)m.free=!m.free;
    const given=d.step(input({player:p,masks,stops,contact:t%311>306,dt:.2})),live=new Set([...orders].filter(([,o])=>o.pace>0).map(([id])=>id));
    for(const o of given){
     const m=masks.find(m=>m.id===o.mask)!;assert.ok(m);if(o.stop===null){live.delete(o.mask);continue;}
     assert.ok(m.free,'an occupied mask was ordered');assert.equal(m.floor,0);assert.ok(stops.some(s=>s.id===o.stop&&s.floor===m.floor),o.stop);
     if(o.pace>0){sent++;if(!live.has(o.mask)){assert.ok(live.size<2);if(live.size)twice++;live.add(o.mask);}}
    }
    obey(orders,given);walk(masks,stops,orders,.2);
   }
  }
  assert.ok(sent>60&&twice>5,`${sent} orders, ${twice} second sweepers`);
 }finally{Math.random=drawn;}
});

test('the first mask arrives on the beat of the mode: 35, 28, 20 seconds',()=>{
 for(const mode of MODES)for(const away of [70,120]){
  const stops=grid(8,12),masks=[mask(3,0,-away)],orders=new Map<number,Order>(),d=new EncounterDirector(TEMPO[mode]);let at=Infinity;
  for(let t=0;t<90&&at===Infinity;t+=DT){obey(orders,d.step(input({masks,stops})));walk(masks,stops,orders,DT);if(Math.hypot(masks[0].position.x-12,masks[0].position.z-12)<=DIRECTOR.cross)at=t;}
  // Nobody can come before the walk itself is over: twelve seconds of trail, then the way.
  const soonest=DIRECTOR.late+(away+12-DIRECTOR.cross)/SWEEP_PACE,due=Math.max(TEMPO[mode].first,soonest);
  assert.ok(Math.abs(at-due)<=3,`${mode} from ${away} m: ${at.toFixed(1)} s instead of ${due.toFixed(1)}`);
  if(away===70)assert.ok(Math.abs(at-TEMPO[mode].first)<=3,mode+' '+at);
 }
});

test('a first night waits for its own first beat',()=>{
 const d=new EncounterDirector(TEMPO.normal,{firstBeat:70}),masks=[mask(1,0,-90)],stops=grid(8,12),orders=new Map<number,Order>();let at=Infinity;
 for(let t=0;t<120&&at===Infinity;t+=DT){obey(orders,d.step(input({masks,stops})));walk(masks,stops,orders,DT);if(Math.hypot(masks[0].position.x-12,masks[0].position.z-12)<=DIRECTOR.cross)at=t;}
 assert.ok(Math.abs(at-70)<=3,String(at));
});

test('relief lasts as long as the mode grants and lets one mask at most listen',()=>{
 for(const mode of MODES)for(const [kind,seconds] of [['glimpse',TEMPO[mode].glimpse],['escape',TEMPO[mode].escape],['capture',TEMPO[mode].capture]] as const){
  const d=new EncounterDirector(TEMPO[mode]);assert.equal(d.hearers,TEMPO[mode].hearers);
  if(kind==='capture')d.captured();
  else{for(let t=0;t<30;t++)d.step(input({contact:true,chase:kind==='escape'&&t<20}));assert.equal(d.state,'contact');assert.equal(d.hearers,TEMPO[mode].hearers);let quiet=0;while(d.state==='contact'){d.step(input());quiet+=DT;}assert.ok(Math.abs(quiet-2)<=DT+1e-6,'contact ends after two quiet seconds, not '+quiet);}
  assert.equal(d.state,'relief');assert.equal(d.hearers,1);
  assert.equal(d.restFor(),kind==='escape'?seconds:0,'the bell rests after an escape only; a capture has its own calm');assert.equal(d.restFor(),0,'told once');
  let relief=0;while(d.state==='relief'&&relief<200){d.step(input());relief+=DT;}
  assert.ok(Math.abs(relief-seconds)<=DT+1e-6,`${mode} ${kind}: ${relief}`);
 }
 const d=new EncounterDirector(TEMPO.normal);d.captured(15);let t=0;while(d.state==='relief'){d.step(input());t+=DT;}assert.ok(Math.abs(t-60)<=DT+1e-6,'a second capture in a row earns more');
});

test('the bell and rides pause the beats, a standing clock everything',()=>{
 const run=(held:(t:number)=>boolean)=>{const d=new EncounterDirector(TEMPO.normal),masks=[mask(1,0,-90)];for(let t=0;t<200;t+=DT)if(d.step(input({masks,held:held(t)})).length)return t;return Infinity;};
 const plain=run(()=>false);assert.ok(Math.abs(run(t=>t>=5&&t<25)-plain-20)<=DT+1e-6);assert.equal(run(()=>true),Infinity);
 const d=new EncounterDirector(TEMPO.normal),e=new EncounterDirector(TEMPO.normal),masks=[mask(1,0,-90)];
 for(let t=0;t<600;t++){for(const dt of [0,-1,NaN])assert.equal(d.step(input({dt,masks,player:{x:900,z:900}})).length,0);assert.deepEqual(d.step(input({masks})),e.step(input({masks})));}
});

test('a mask in clear line counts only after a second, one that notices at once',()=>{
 const d=new EncounterDirector(TEMPO.normal);for(let t=0;t<9;t++)d.step(input({sighted:true}));assert.equal(d.state,'quiet');d.step(input({sighted:true}));d.step(input({sighted:true}));assert.equal(d.state,'contact');
 const e=new EncounterDirector(TEMPO.normal);e.step(input({contact:true}));assert.equal(e.state,'contact');
});

test('after an encounter everybody near is sent well away, by their own pace',()=>{
 const d=new EncounterDirector(TEMPO.normal),stops=grid(),masks=[mask(0,20,20),mask(1,-30,10),mask(2,10,30,{free:false}),mask(3,200,0)];let given:readonly Order[]=[];
 for(let t=0;t<15;t+=DT)d.step(input({contact:true,chase:true,masks,stops}));for(let t=0;t<3&&!given.length;t+=DT)given=d.step(input({masks,stops}));
 assert.deepEqual(given.map(o=>o.mask),[0,1],'free masks within 60 m');assert.notEqual(given[0].stop,given[1].stop);
 for(const o of given){const s=stops.find(s=>s.id===o.stop)!,m=masks[o.mask];assert.equal(o.pace,0);assert.ok(Math.hypot(s.point.x-12,s.point.z-12)>72);assert.ok(Math.hypot(s.point.x-m.position.x,s.point.z-m.position.z)<140);}
 const blind=new EncounterDirector(TEMPO.normal);blind.step(input({contact:true,masks,stops}));for(let t=0;t<3;t+=DT)assert.equal(blind.step(input({masks,stops})).length,0,'without a trail old enough it knows no place to send them away from');
});

test('the crossing prefers light, a little',()=>{
 const stops:DirectorStop[]=[{id:'near',point:{x:12,z:12},floor:0,visits:0},{id:'dark',point:{x:12+36,z:12},floor:0,visits:0},{id:'lit',point:{x:12-38,z:12},floor:0,visits:0}];
 const crossing=(lamp:boolean)=>{const d=new EncounterDirector(TEMPO.nightmare),masks=[mask(1,12,-60)],orders=new Map<number,Order>();for(let t=0;t<120;t+=DT){const got=d.step(input({masks,stops,lit:p=>lamp&&p.x<0?.5:0}));for(const o of got)if(o.stop==='dark'||o.stop==='lit')return o.stop;obey(orders,got);walk(masks,stops,orders,DT);}return null;};
 assert.equal(crossing(false),'dark');assert.equal(crossing(true),'lit');
});

test('only an idle mask on its own storey is free',()=>{
 const base={id:1,position:{x:0,z:0},floor:0,homeFloor:0,investigate:null,brain:{mode:'patrol'}},out:DirectorMask[]=[];
 assert.ok(directorMasks([base],9,out)[0].free);const kept=out[0];
 for(const e of [{...base,dormant:true},{...base,brain:{mode:'chase'}},{...base,brain:{mode:'stunned'}},{...base,investigate:{x:0,z:0}},{...base,alert:.3},{...base,hunting:4},{...base,wakeTurn:.4},{...base,floor:2},{...base,manner:{phase:'giveup'}},{...base,id:9}])assert.equal(directorMasks([e],9,out)[0].free,false,JSON.stringify(e));
 assert.equal(out[0],kept,'records are reused');assert.equal(directorMasks([],9,out).length,0);
});
