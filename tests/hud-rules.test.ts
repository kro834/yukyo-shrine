import test from 'node:test';
import assert from 'node:assert/strict';
import {Ages,hudBit,hudView,sealUsed,stripHeld,stripX,type HudInput,type HudPart} from '../app/hud-rules.ts';
import {createMotionBus,BLOT,BLOTS} from '../app/hud-motion.ts';
import {fillMotion,sampleHud,type HudWorld} from '../app/hud-sample.ts';
import {createStore,INITIAL_HUD} from '../app/hud-store.ts';
import {DEFAULTS} from '../app/preferences.ts';

const ALL:HudPart[]=['strip','beads','beadsDim','goal','place','eye','dock','dockDim','stamina','incense','stairs','station'];
const parts=(v:number)=>ALL.filter(p=>v&hudBit(p)),view=(i:HudInput)=>parts(hudView(i));
const calm=(p:Partial<HudInput>={}):HudInput=>({full:false,device:'kbm',mode:'normal',threat:'none',finale:false,rite:false,unlocked:false,mapOpen:false,altar:60,ages:{goal:99,beads:99,place:99,incense:99,dock:99},night:'calm',warningIn:100,stamina:1,notice:0,...p});
test('in calm three things stand on the screen, two under a thumb',()=>{
 assert.deepEqual(view(calm()),['strip','beadsDim','dockDim']);assert.deepEqual(view(calm({device:'pad'})),['strip','beadsDim','dockDim']);assert.deepEqual(view(calm({device:'touch'})),['strip','beadsDim']);
 assert.equal(new Set(ALL.map(hudBit)).size,ALL.length);for(const p of ALL)assert.equal(Math.log2(hudBit(p))%1,0);
});
test('news wakes a part and time puts it back',()=>{
 const ages=calm().ages,has=(p:Partial<HudInput>,part:HudPart)=>view(calm(p)).includes(part);
 for(const [key,part,seconds] of [['goal','goal',6],['beads','beads',10],['place','place',4],['incense','incense',4],['dock','dock',4]] as const){assert.ok(has({ages:{...ages,[key]:seconds-.1}},part),part);assert.ok(!has({ages:{...ages,[key]:seconds}},part),part+' leaves');}
 assert.ok(has({altar:16},'beads'));assert.ok(has({mapOpen:true},'beads'));assert.ok(!has({mapOpen:true},'beadsDim'),'bright or dim, never both');
 assert.ok(has({warningIn:45},'incense'));assert.ok(has({night:'hunt'},'incense')&&has({night:'hunt'},'dock'));assert.ok(!has({night:'warning',finale:true},'incense'),'no bell rings once the last one is awake');
 assert.ok(has({stamina:.97},'stamina'));assert.ok(has({notice:.02},'eye'));assert.ok(has({threat:'search'},'eye'));assert.ok(!has({notice:.01},'eye'));
 assert.ok(has({stairs:12},'stairs')&&!has({stairs:13},'stairs')&&has({station:24},'station')&&!has({station:25},'station'));
});
test('a chase clears the screen of everything that is not needed to survive it',()=>{
 const chased=calm({threat:'chase',notice:1,ages:{goal:0,beads:99,place:0,incense:99,dock:99}});
 assert.deepEqual(view(chased),['strip','dock']);
 assert.ok(view({...chased,rite:true}).includes('goal'),'the seconds of the rite are the way to survive');assert.ok(view({...chased,unlocked:true}).includes('goal'));
});
test('the gallery shows the way and the place; "full" shows what there is, but no eye that sees nothing',()=>{
 assert.deepEqual(view(calm({mode:'gallery',ages:{goal:0,beads:0,place:0,incense:0,dock:0},stamina:.5,stairs:5,station:5})),['strip','place','stairs','station']);
 assert.deepEqual(view(calm({full:true})),['strip','beads','goal','place','dock','stamina','incense']);
 assert.deepEqual(view(calm({full:true,device:'touch',threat:'chase'})),['strip','beads','goal','place','stamina','incense']);
});
test('a bearing stands where it is, and waits at the nearer end beyond a quarter turn',()=>{
 const deg=Math.PI/180;
 assert.deepEqual(stripX(0,360),{x:180,edge:0});assert.deepEqual(stripX(90*deg,360),{x:360,edge:0});assert.deepEqual(stripX(-90*deg,360),{x:0,edge:0});
 assert.deepEqual(stripX(170*deg,360),{x:360,edge:1});assert.deepEqual(stripX(-170*deg,360),{x:0,edge:-1});assert.deepEqual(stripX(190*deg,360),{x:0,edge:-1});
 let last=-1;for(let a=-90;a<=90;a++){const {x}=stripX(a*deg,360);assert.ok(x>last);last=x;}
});
test('a mark straight behind stays at its end instead of leaping from one to the other',()=>{
 const deg=Math.PI/180,run=(angles:number[],start:-1|0|1=0)=>{let edge=start,leaps=0;for(const a of angles){const at=stripHeld(a*deg,100,edge);assert.equal(at.x,at.edge>0?100:at.edge<0?0:at.x);if(edge&&at.edge===-edge)leaps++;edge=at.edge;}return {edge,leaps};};
 assert.deepEqual(run(Array.from({length:60},(_,i)=>i%2?179:-179),1),{edge:1,leaps:0});assert.deepEqual(run(Array.from({length:60},(_,i)=>i%2?183:177),-1),{edge:-1,leaps:0});
 assert.deepEqual(run([100,150,179,-179,-171,-169]),{edge:-1,leaps:1},'one who really turns past it sees it change sides');assert.deepEqual(run([-95,-80]),{edge:0,leaps:0});assert.deepEqual(stripHeld(-3,100,0),stripX(-3,100));
});
test('a seal is learned by using it, not by losing what it held',()=>{
 const bell=(count:number)=>({name:'bell',busy:false,count}),burst=(busy:boolean)=>({name:'burst',busy,count:null});
 assert.ok(sealUsed(bell(2),bell(1),false));assert.ok(!sealUsed(bell(2),bell(0),true),'a capture takes the things');assert.ok(!sealUsed(bell(1),bell(2),false));assert.ok(!sealUsed(bell(2),{...bell(1),name:'ward'},false),'the other thing is shown now');
 assert.ok(sealUsed(burst(false),burst(true),false));assert.ok(!sealUsed(burst(true),burst(true),false));assert.ok(!sealUsed(burst(true),burst(false),false));
});
test('ages count from the last change; quiet beginnings and unknown keys are infinitely old',()=>{
 const a=new Ages();assert.equal(a.age('x'),Infinity);a.touch('x',1);a.touch('q',1,true);assert.equal(a.age('x'),0);assert.equal(a.age('q'),Infinity);
 a.step(2);a.touch('x',1);a.touch('q',2);assert.equal(a.age('x'),2);assert.equal(a.age('q'),0);
 a.step(NaN);a.step(-5);assert.equal(a.age('x'),2);a.touch('x',2);assert.equal(a.age('x'),0);
});

type Values={[K in keyof HudWorld]:HudWorld[K] extends()=>infer R?R:HudWorld[K]};
/** A visitor who stands in the shrine and wants nothing. */
const world=(p:Partial<Values>={}):HudWorld=>{
 const v:Values={playMode:'normal',stage:'shrine',finale:null,completed:false,crouching:false,running:false,lit:true,held:false,
  collection:{blue:1,red:0,gold:0,blueOffered:2,redOffered:0,unlocked:false,areaName:'黒檀の迷宮 · 12 · 最危険',area:'blue',dropped:0},place:{kana:'わ',colour:'blue',floor:0},objective:{step:'collect',title:'勾玉を探せ',detail:'次は北東の辻'},
  focus:null,known:{state:'none',remembered:0,distance:null},noticeLevel:0,nightStatus:{phase:0,state:'calm',left:0,warningIn:69},
  abilities:{burst:{left:0,total:14,struck:false},stop:{active:0,left:0,total:30},mirror:{count:0,active:0},bell:1,ward:2},staminaStatus:{enabled:true,value:1,exhausted:false},
  marks:{torii:{angle:.5,distance:63},bundle:null,stairs:null,station:null,toll:null,reading:null},riteStatus:null,pactStatus:[],enemyDirections:[],...p};
 return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,['playMode','stage','finale','completed','crouching','running','lit','held'].includes(k)?x:()=>structuredClone(x)])) as unknown as HudWorld;
};
const sample=(w:HudWorld,ages=new Ages(),device:'kbm'|'touch'='kbm')=>sampleHud(w,{device,ages,mapOpen:false,prefs:DEFAULTS});
test('ten seconds of standing still are ten seconds without a render',()=>{
 const store=createStore({...INITIAL_HUD}),ages=new Ages(),w=world();let told=0;
 for(let i=0;i<120;i++){store.set(sample(w,ages));ages.step(.1);}
 store.subscribe(()=>told++);for(let i=0;i<100;i++){store.set(sample(w,ages));ages.step(.1);}
 assert.equal(told,0);assert.deepEqual(parts(store.get().view),['strip','beadsDim','dockDim']);
 assert.equal(store.get().place.area,'黒檀の迷宮');assert.equal(store.get().marks.torii,65);
});
test('in a nightmare the way home shows only without the light',()=>{
 const f=createMotionBus().frame,at={yaw:0,x:0,z:0};
 for(const [mode,lit,shown] of [['nightmare',true,false],['nightmare',false,true],['normal',true,true]] as const){
  const w=world({playMode:mode,lit});assert.equal(sample(w).marks!.torii!==null,shown);fillMotion(f,w,at);assert.equal(Number.isNaN(f.torii),!shown);
 }
});
test('a threat has one name, and the third seal is what its key would do now',()=>{
 const chase={state:'chase',remembered:1,distance:9} as const,threat=(p:Partial<Values>)=>sample(world(p)).threat;
 assert.equal(threat({known:chase}),'chase');assert.equal(threat({known:chase,held:true}),'chase','one stunned pursuer does not excuse the other');
 assert.equal(threat({known:chase,abilities:{...world().abilities(),stop:{active:4,left:24,total:30}}}),'held');assert.equal(threat({held:true}),'held');
 assert.equal(threat({known:{state:'search',remembered:.4,distance:null}}),'search');assert.equal(threat({noticeLevel:.02}),'gaze');assert.equal(threat({noticeLevel:.01}),'none');assert.equal(threat({playMode:'gallery',known:chase}),'none');
 const item=(p:Partial<Values>)=>sample(world(p)).seals!.item;
 assert.deepEqual([item({}).kind,item({}).count],['bell',1]);assert.deepEqual([item({known:chase}).kind,item({known:chase}).count],['ward',2]);assert.equal(item({finale:'wrath'}).kind,'ward');
});
test('seals speak in whole seconds, a given one stays struck, and gold is counted once it opened the gate',()=>{
 const s=sample(world({abilities:{burst:{left:9.2,total:14,struck:false},stop:{active:3.1,left:23.1,total:30},mirror:{count:1,active:11.5},bell:0,ward:0}})).seals!;
 assert.deepEqual([s.burst.ready,s.burst.busy],[false,10]);assert.deepEqual([s.stop.ready,s.stop.active],[false,4]);assert.deepEqual([s.mirror.ready,s.mirror.active,s.mirror.count],[false,12,1]);assert.equal(s.item.ready,false);
 const struck=sample(world({abilities:{...world().abilities(),burst:{left:0,total:14,struck:true}}})).seals!.burst;assert.deepEqual([struck.ready,struck.struck,struck.busy],[false,true,0]);
 const c={...world().collection(),unlocked:true};assert.equal(sample(world({collection:c})).beads!.gold.offered,1);assert.equal(sample(world({collection:{...c,blueOffered:6}})).beads!.gold.offered,0);
});
test('the frame carries levels between 0 and 1, and masks only while the mirror shows them',()=>{
 const f=createMotionBus().frame,at={yaw:1,x:2,z:3},foes=Array.from({length:40},(_,id)=>({id,angle:.1,distance:15,stunned:false,level:'above' as const,chasing:false,dormant:id===1}));
 fillMotion(f,world({enemyDirections:foes}),at);assert.equal(f.blotCount,0);assert.deepEqual([f.yaw,f.x,f.z],[1,2,3]);
 const seen:HudWorld['abilities']=()=>({burst:{left:7,total:14,struck:false},stop:{active:5,left:25,total:30},mirror:{count:0,active:6},bell:0,ward:0});
 fillMotion(f,world({enemyDirections:foes,abilities:seen(),nightStatus:{phase:1,state:'warning',left:6,warningIn:0},known:{state:'search',remembered:0,distance:20}}),at);
 assert.equal(f.blotCount,BLOTS);assert.deepEqual([...f.blots.slice(0,BLOT)].map(v=>+v.toFixed(3)),[.1,.75,1,1]);assert.equal(f.blots[BLOT+3],0,'a sleeping one is drawn asleep');
 assert.deepEqual([f.burst,f.stop,f.stopLeft,f.mirrorLeft,f.incense,f.search],[.5,0,.5,.5,.5,1]);
 fillMotion(f,world({nightStatus:{phase:2,state:'calm',left:0,warningIn:Infinity}}),at);assert.equal(f.incense,1);
 fillMotion(f,world({abilities:{...seen(),burst:{left:7,total:14,struck:true}}}),at);assert.equal(f.burst,0,'what was given away does not come back');
});
test('a name does not turn into the next one while it is read',()=>{
 const at=(kana:string,areaName:string)=>world({place:{kana,colour:'blue',floor:0},collection:{...world().collection(),areaName}}),ages=new Ages(),named=(kana:string,area:string,full=false)=>{const s=sampleHud(at(kana,area),{device:'kbm',ages,mapOpen:false,prefs:full?{...DEFAULTS,hud:'full'}:DEFAULTS});ages.step(.5);return [s.place!.kana,s.place!.area,parts(s.view!).includes('place')];};
 assert.deepEqual(named('わ','蔵の間'),['わ','蔵の間',true]);for(let i=0;i<7;i++)assert.deepEqual(named('る','橋の間'),['わ','蔵の間',true]);
 assert.equal(named('る','橋の間')[2],false);for(let i=0;i<7;i++)named('る','橋の間');assert.deepEqual(named('る','橋の間'),['る','橋の間',true],'it has its turn once the gap is over');
 assert.deepEqual(named('わ','蔵の間',true),['わ','蔵の間',true],'what always stands there is always true');
});
test('a level that leaves for the bars is always between nothing and all',()=>{
 for(const v of [NaN,-Infinity,-1,2,Infinity]){
  const w=world({known:{state:'search',remembered:v,distance:null},noticeLevel:v,staminaStatus:{enabled:true,value:v,exhausted:false}}),{frame}=createMotionBus();fillMotion(frame,w,{yaw:0,x:0,z:0});
  for(const k of ['notice','search','stamina'] as const)assert.equal(frame[k],v>1?1:0,k+' '+v);
 }
});
test('a border crossed twice within seconds names one place',()=>{
 const ages=new Ages(),shown=(kana:string)=>{const v=parts(sample(world({place:{kana,colour:'blue',floor:0}}),ages).view!).includes('place');ages.step(.5);return v;};
 assert.ok(shown('わ'));for(let i=0;i<10;i++)shown('わ');assert.ok(!shown('る'),'too soon for a second name');for(let i=0;i<5;i++)shown('る');assert.ok(shown('る'));
});
