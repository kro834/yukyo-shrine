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

test('orders depend on where the visitor was twelve seconds ago, four if nobody has been met for long, never on where they are now',()=>{
 for(let n=0;n<200;n++){
  const r=seededRandom(n*31+7),end=45+Math.floor(r()*70),stops=grid();
  const trail:P[]=[];let p={x:(r()-.5)*80,z:(r()-.5)*80},way=r()*7;for(let t=0;t<=end;t++){if(r()<.2)way=r()*7;p={x:p.x+Math.sin(way)*5,z:p.z+Math.cos(way)*5};trail.push(p);}
  const start=Array.from({length:6},(_,i)=>({id:i,x:(r()-.5)*260,z:(r()-.5)*260}));
  // The second visitor turns round at the last moment that the director can know of and runs somewhere else entirely.
  const lag=end<=Math.min(TEMPO.normal.first,TEMPO.normal.quiet)+DIRECTOR.grace?DIRECTOR.late:DIRECTOR.fresh;
  const other=trail.map((q,t)=>t>end-lag?{x:q.x+(t-end+lag+1)*(r()-.5)*70,z:q.z-(t-end+lag+1)*40}:q);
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

test('the first mask arrives on the beat of the mode: 35 seconds, and 28 where it is harder',()=>{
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

test('relief lasts as long as the mode grants, and in it no more masks listen than the mode allows',()=>{
 for(const mode of MODES)for(const [kind,seconds] of [['glimpse',TEMPO[mode].glimpse],['escape',TEMPO[mode].escape],['capture',TEMPO[mode].capture]] as const){
  const d=new EncounterDirector(TEMPO[mode]);assert.equal(d.hearers,TEMPO[mode].resting,'dusk');for(let t=0;t<TEMPO[mode].first;t+=DT)d.step(input());assert.equal(d.hearers,TEMPO[mode].hearers);
  if(kind==='capture')d.captured();
  else{for(let t=0;t<30;t++)d.step(input({contact:true,chase:kind==='escape'&&t<20}));assert.equal(d.state,'contact');assert.equal(d.hearers,TEMPO[mode][kind==='escape'?'hunting':'hearers']);let quiet=0;while(d.state==='contact'){d.step(input());quiet+=DT;}assert.ok(Math.abs(quiet-2)<=DT+1e-6,'contact ends after two quiet seconds, not '+quiet);}
  assert.equal(d.state,'relief');assert.equal(d.hearers,TEMPO[mode].resting);assert.ok(TEMPO[mode].resting<TEMPO[mode].hearers);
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

test('an encounter ends two seconds after the last look, however long the look was',()=>{
 for(const seen of [1.2,8,40]){const d=new EncounterDirector(TEMPO.normal);for(let t=0;t<seen;t+=DT)d.step(input({sighted:true,chase:t<seen/2}));let t=0;while(d.state==='contact'&&t<100){d.step(input());t+=DT;}assert.ok(Math.abs(t-2)<=DT+1e-6,`${seen} s in sight, over after ${t}`);}
});

test('a glimpse does not cut short the calm a capture or an escape has earned',()=>{
 for(const mode of MODES){
  const d=new EncounterDirector(TEMPO[mode]);d.captured();let t=0;for(;t<3;t+=DT)d.step(input());d.step(input({contact:true}));t+=DT;assert.equal(`${d.state}`,'contact');
  while(d.state!=='quiet'&&t<200){d.step(input());t+=DT;}assert.ok(Math.abs(t-TEMPO[mode].capture)<=2*DT+1e-6,mode+' '+t);
  // One that comes near the end still earns its own.
  const e=new EncounterDirector(TEMPO[mode]);e.captured();for(t=0;t<TEMPO[mode].capture-1;t+=DT)e.step(input());e.step(input({contact:true}));while(e.state==='contact')e.step(input());for(t=0;e.state==='relief'&&t<200;t+=DT)e.step(input());assert.ok(Math.abs(t-TEMPO[mode].glimpse)<=DT+1e-6,mode+' '+t);
 }
});

test('the second mask keeps its distance to the first, even if the first came late',()=>{
 for(const [free,firstBeat] of [[0,0],[60,0],[0,70]]){
  const d=new EncounterDirector(TEMPO.normal,{firstBeat}),masks=[mask(1,-110,12,{free:false}),mask(2,130,12,{free:false})],stops=grid(),orders=new Map<number,Order>(),left:number[]=[];let there=Infinity;
  for(let t=0;t<160&&left.length<2;t+=DT){if(t>=free)for(const m of masks)m.free=true;const got=d.step(input({masks,stops}));for(const o of got)if(o.stop&&!orders.has(o.mask))left.push(t);obey(orders,got);walk(masks,stops,orders,DT);if(there===Infinity&&Math.hypot(masks[0].position.x-12,masks[0].position.z-12)<=DIRECTOR.cross)there=t;}
  assert.equal(left.length,2);assert.ok(Math.abs(left[1]-there-TEMPO.normal.second)<=3,`free from ${free}, first beat ${firstBeat}: ${left}, there at ${there}`);
 }
});

test('a step of any length is over at once',()=>{const d=new EncounterDirector(TEMPO.normal),from=process.cpuUsage().user;d.step(input({dt:5e8}));assert.ok(process.cpuUsage(undefined).user-from<2e6);});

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

/** Stands still for `seconds` and lists what is ordered, by the second. */
const watch=(d:EncounterDirector,o:Partial<DirectorInput>,seconds:number)=>{const log:(Order&{at:number})[]=[];for(let t=0;t<seconds;t+=DT)for(const g of d.step(input(o)))log.push({...g,at:t});return log;};
const stop=(id:string,x:number,z:number,visits=0):DirectorStop=>({id,point:{x,z},floor:0,visits});

test('only a mask far enough away and near enough to walk is sent, and the reach grows by two metres a second',()=>{
 const stops=[stop('here',12,12)];
 assert.equal(watch(new EncounterDirector(TEMPO.normal),{stops,masks:[mask(1,12,12+TEMPO.normal.near-1)]},120).length,0,'too close');
 assert.ok(watch(new EncounterDirector(TEMPO.normal),{stops,masks:[mask(1,12,12+TEMPO.normal.near+1)]},120).length>0);
 const far=(reach?:number)=>watch(new EncounterDirector(TEMPO.normal,reach?{reach}:{}),{stops,masks:[mask(1,12+(reach??TEMPO.normal.far)+40,12)]},120)[0].at;
 for(const reach of [undefined,54])assert.ok(Math.abs(far(reach)-(TEMPO.normal.first+20))<=1.5,String(far(reach)));
 assert.equal(watch(new EncounterDirector(TEMPO.normal,{pace:1.45}),{stops,masks:[mask(1,12,90)]},60)[0].pace,1.45,'the hotel walks');
});

test('after the first encounter the shorter quiet of the mode counts',()=>{
 for(const mode of MODES){const d=new EncounterDirector(TEMPO[mode]),masks=[mask(1,12,12+60)],o={masks,stops:[stop('here',12,12)]};watch(d,o,14);d.step(input({...o,contact:true}));while(d.state!=='quiet')d.step(input(o));const at=watch(d,o,60)[0].at;assert.ok(Math.abs(at+4/SWEEP_PACE-TEMPO[mode].quiet)<=1.2,mode+' '+at);}
});

test('it crosses ahead of the old way, not where the visitor has been, and two never share a stop',()=>{
 // East along one corridor to 204,12. The masks reach that place when it is old news, and then go on from there.
 const lane=(stops:DirectorStop[],...at:P[])=>{const d=new EncounterDirector(TEMPO.nightmare),masks=at.map((p,k)=>mask(k+1,300,p.z)),log:Order[]=[];
  for(let t=0;t<75;t+=DT){if(t>33)at.forEach((p,k)=>{masks[k].position=p;masks[k].arrived=t>40&&!log.some(o=>o.mask===k+1);});for(const g of d.step(input({player:{x:Math.min(204,12+t*8),z:12},masks,stops})))if(t>40&&g.stop!=='here')log.push(g);}return log;};
 const here=stop('here',204,12),fore=stop('fore',240,12);
 assert.equal(lane([here,stop('aft',168,40),fore],{x:204,z:60})[0].stop,'fore');
 assert.equal(lane([here,stop('been',168,12)],{x:204,z:60}).filter(o=>o.stop).length,0);
 const two=lane([here,fore,stop('side',204,-24)],{x:204,z:60},{x:204,z:-36});assert.deepEqual(two.slice(0,2).map(o=>o.mask),[1,2]);assert.deepEqual(two.slice(0,2).map(o=>o.stop).sort(),['fore','side']);
});

test('an order dies of age, of a change of storey, and with the encounter it led to',()=>{
 const stops=[stop('here',12,12)],masks=[mask(1,150,12)],o={masks,stops};
 const d=new EncounterDirector(TEMPO.normal),log=watch(d,o,200),sent=log.find(g=>g.stop)!,dropped=log.find(g=>g.stop===null)!;assert.ok(Math.abs(dropped.at-sent.at-DIRECTOR.life)<=.3,String(dropped.at-sent.at));
 const up=new EncounterDirector(TEMPO.normal);watch(up,o,22);const after=watch(up,{...o,floor:4.8},16).filter(g=>g.stop===null);assert.equal(after.length,1);assert.ok(Math.abs(after[0].at-DIRECTOR.late)<=1.1,'it learns of the storey as late as of the place');
 const met=new EncounterDirector(TEMPO.normal);watch(met,o,40);met.step(input({...o,contact:true}));const end=watch(met,o,TEMPO.normal.glimpse);assert.deepEqual(end.map(g=>g.stop),[null],'released once, and not again in the calm');
});

test('a capture and a restart forget the way so far',()=>{
 for(const act of [(d:EncounterDirector)=>d.captured(),(d:EncounterDirector)=>d.reset()]){
  const d=new EncounterDirector(TEMPO.normal),masks=[mask(1,20,20)],stops=grid();watch(d,{masks,stops},20);act(d);d.step(input({contact:true,masks,stops}));
  assert.equal(watch(d,{masks,stops},5).length,0,'no place to send anybody away from');
 }
 const used=new EncounterDirector(TEMPO.hard),fresh=new EncounterDirector(TEMPO.hard),masks=[mask(1,12,110),mask(2,-90,12)];watch(used,{masks,contact:true},7);watch(used,{masks},130);used.reset();assert.deepEqual(watch(used,{masks},90),watch(fresh,{masks},90));
});

test('it asks for the way to every new goal',()=>{
 const d=new EncounterDirector(TEMPO.normal),stops=grid(),asked:string[]=[],ask=(from:P,floor:number)=>{asked.push(from.x+','+from.z);return field(from);};
 for(let t=0;t<90;t+=DT)d.step(input({player:{x:t<45?0:100,z:0},stops,field:ask}));assert.equal(new Set(asked).size,2);assert.equal(asked.length,2,'and once only for each');
});

test('whoever is sent away gets the stop least visited, within a walk of its own',()=>{
 const o=(stops:DirectorStop[])=>{const d=new EncounterDirector(TEMPO.normal),masks=[mask(0,20,20)];watch(d,{masks,stops},14);d.step(input({contact:true,masks,stops}));return watch(d,{masks,stops},3).map(g=>g.stop);};
 assert.deepEqual(o([stop('near',90,12,2),stop('seldom',112,12)]),['seldom']);assert.deepEqual(o([stop('near',90,12,2),stop('too far',170,12)]),['near']);assert.deepEqual(o([stop('too close',70,12)]),[]);
});

test('in a calm whoever comes near on its round is sent away as well, everybody once',()=>{
 const d=new EncounterDirector(TEMPO.normal),stops=grid(),far=mask(1,300,0),masks=[far];for(let t=0;t<15;t+=DT)d.step(input({contact:true,chase:true,masks,stops}));while(d.state==='contact')assert.equal(d.step(input({masks,stops})).length,0);
 far.position={x:40,z:20};const log=watch(d,{masks,stops},TEMPO.normal.escape-DT);assert.equal(log.length,1);assert.equal(log[0].mask,1);assert.ok(log[0].at<=DIRECTOR.watch+1);
 far.arrived=true;for(;d.state==='relief';)d.step(input({masks,stops}));assert.equal(d.state,'quiet');
});
test('the calm that was earned holds while somebody is in sight: a flight does not fetch the next one',()=>{
 const d=new EncounterDirector(TEMPO.normal);d.step(input({contact:true,chase:true}));assert.equal(d.hearers,TEMPO.normal.hunting);while(d.state==='contact')d.step(input());
 d.step(input({contact:true}));assert.equal(d.state,'contact');assert.equal(d.hearers,TEMPO.normal.resting);for(let t=0;t<TEMPO.normal.escape;t+=DT)d.step(input({contact:true}));assert.equal(d.hearers,TEMPO.normal.hearers);
});
test('somebody else comes: a mask that has just had enough is sent only if the others are much farther away',()=>{
 const stops=[stop('here',12,12)],who=(far:number)=>watch(new EncounterDirector(TEMPO.normal),{stops,masks:[mask(1,12,72,{weary:true}),mask(2,12,12+far)]},60).find(o=>o.stop)?.mask;
 assert.equal(who(60+DIRECTOR.stale-5),2);assert.equal(who(60+DIRECTOR.stale+5),1);
 const e={id:1,position:{x:0,z:0},floor:0,homeFloor:0,investigate:null,brain:{mode:'patrol'},manner:{phase:'none',spentAt:50}};assert.equal(directorMasks([e],9,[],40)[0].weary,true);assert.equal(directorMasks([e],9,[],60)[0].weary,false);
});
