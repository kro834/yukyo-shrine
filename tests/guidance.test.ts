import test from 'node:test';
import assert from 'node:assert/strict';
import {Guidance,HINT_TEXTS,firstGuidance,handParts,isFirstNight,sanitizeGuidance,type GuidanceStore,type HintId,type Signals} from '../app/guidance.ts';
import {BANNED} from '../app/kokoroe.ts';

const USED={lantern:0,map:0,light:0,burst:0,stop:0,item:0,ward:0,offer:0,door:0};
/** Somebody who has walked, looked and run already, on a quiet stretch. */
const quiet=(p:Partial<Signals>={}):Signals=>({walked:50,ran:9,turned:9,moving:true,torch:true,eyes:0,threat:'none',notice:0,pressure:0,finale:null,rite:false,burst:true,stop:true,bells:0,wards:0,door:false,altar:200,held:{blue:0,red:0,gold:0},offered:0,bell:'calm',bellDistance:null,lantern:false,lanternRead:false,blueDoor:false,inked:0,noticeCue:false,topRank:-1,used:USED,...p});
const fresh=(p:Partial<GuidanceStore>={},o={gallery:false,on:true})=>new Guidance({...sanitizeGuidance(null),...p},o);
const run=(g:Guidance,s:Signals|((t:number)=>Signals),seconds:number)=>{const said:string[]=[];let last:ReturnType<Guidance['step']>=null;for(let i=0;i<Math.round(seconds*10);i++){last=g.step(.1,typeof s==='function'?s(i/10):s);const text=last?last.parts.map(p=>'text' in p?p.text:'['+p.glyph+']').join(' '):'';if(text&&said.at(-1)!==text)said.push(text);}return {said,last};};

test('the three ways to move are taught only to those who do not find them',()=>{
 const g=fresh();assert.equal(run(g,quiet({walked:0,ran:0,turned:0}),1).last,null);assert.deepEqual(run(g,quiet({walked:0,ran:0,turned:0}),30).said,['[move] 歩く'],'it stays until it is done');
 const done=run(g,quiet({walked:3,ran:0,turned:2}),.2).last;assert.equal(done?.done,true);run(g,quiet({walked:3,ran:0,turned:2}),3);assert.deepEqual([...g.store.learned].sort(),['look','move']);
 const old=fresh();run(old,quiet(),1);assert.deepEqual(old.store.learned.sort(),['look','move','run'],'learned without a word');assert.deepEqual(old.store.shown,{});
});
test('one hint per moment, with the pause between them; the same one not again within a minute',()=>{
 const g=fresh(),s=quiet({lantern:true,inked:50});
 const a=run(g,s,8);assert.deepEqual(a.said,['[use] 火を移せ。炎の数だけ勾玉がある']);assert.equal(a.last,null,'three seconds of silence');
 assert.deepEqual(run(g,s,3).said,['[map] 絵図。歩いた道は墨になる']);assert.deepEqual(run(g,s,50).said.length,1);
 assert.deepEqual(run(g,s,60).said,['[use] 火を移せ。炎の数だけ勾玉がある','[map] 絵図。歩いた道は墨になる']);assert.deepEqual(run(g,s,200).said,[],'twice is enough');assert.equal(g.store.shown.lantern,2);
});
test('a chase silences everything else and names the best way out there is',()=>{
 const g=fresh(),s=(p:Partial<Signals>)=>quiet({threat:'chase',lantern:true,torch:true,notice:1,...p});
 run(g,quiet({lantern:true}),2);assert.equal(g.step(.1,s({}))?.id,'chase');
 const texts=(g:Guidance,p:Partial<Signals>,t=2)=>run(g,s(p),t).said[0];
 assert.equal(texts(fresh(),{pressure:.8}),'振り向いて [burst] 閃光を浴びせろ');assert.equal(texts(fresh(),{pressure:.8,burst:false,door:true}),'襖を抜けて [use] 閉めろ');
 assert.equal(texts(fresh(),{burst:false,wards:1}),'[item] 御札を足元に置け');assert.equal(texts(fresh(),{burst:false,stop:false}),'[sprint] 角を曲がれ');
 const late=fresh();late.step(.1,quiet());assert.deepEqual(run(late,t=>s({burst:false,wards:0,pressure:.2,ran:9,stop:t>=3}),40).said,['[sprint] 角を曲がれ','[timeStop] 時を止めて離れろ']);
});
test('the flash is never offered before it could hit',()=>{
 for(let pressure=0;pressure<=1;pressure+=.04){const said=run(fresh(),quiet({threat:'chase',pressure}),3).said.join();assert.equal(said.includes('[burst]'),pressure>=.72,String(pressure));}
});
test('each way out is taught until it was used once',()=>{
 const g=fresh(),s=quiet({threat:'chase',pressure:.9});run(g,s,2);const obeyed=g.step(.1,{...s,used:{...USED,burst:1}});assert.equal(obeyed?.done,true);assert.deepEqual(g.store.tried,['burst']);
 run(g,quiet({used:{...USED,burst:1}}),30);assert.deepEqual(run(g,{...s,used:{...USED,burst:1}},2).said,['[sprint] 角を曲がれ']);assert.ok(!g.store.learned.includes('chase'));
});
test('the last ones are introduced once each, after the line that announced them',()=>{
 const g=fresh(),s=quiet({threat:'chase',finale:'hatred',topRank:3});assert.notEqual(run(g,s,1).last?.id,'last');
 const h=fresh();run(h,quiet({finale:'hatred',topRank:3}),2);assert.deepEqual(run(h,quiet({finale:'hatred'}),5).said,['憎悪は、闇でも追ってくる']);assert.deepEqual(run(h,quiet({finale:'hatred',rite:true}),5).said,['輪の中では、影が遅くなる']);assert.deepEqual(run(h,quiet({finale:'hatred',rite:true}),40).said,[]);
 assert.deepEqual(run(h,quiet({finale:'wrath'}),5).said,['憤怒は突進の後、足が止まる']);
});
test('the bell counts the metres down in steps and says when it is enough',()=>{
 const g=fresh(),said=run(g,t=>quiet({bell:'warning',bellDistance:3+t*3}),12).said;
 assert.equal(said[0],'鐘の余韻。離れろ あと22m');assert.equal(said.at(-1),'ここなら凌げる');assert.ok(said.length<=13&&said.slice(0,-1).every(x=>/あと\d*[02468]m$/.test(x)));assert.ok(g.store.learned.includes('bell'));
 assert.deepEqual(run(fresh(),quiet({bell:'warning',bellDistance:null}),12).said,['鐘の余韻。離れろ']);
 const t=fresh();assert.equal(t.teaches('bell'),true);t.store.learned.push('bell');assert.equal(t.teaches('bell'),false);
});
test('hiding is learned from standing still in the dark while something looked, not from reading rooms',()=>{
 const g=fresh();run(g,quiet({torch:false,moving:false}),10);assert.ok(!g.store.learned.includes('hide'));
 assert.deepEqual(run(g,quiet({notice:.3}),2).said,['[light] 消して、止まれ']);run(g,quiet({torch:false,moving:false,notice:.1}),2);assert.ok(g.store.learned.includes('hide'));
 assert.deepEqual(run(fresh(),quiet({noticeCue:true,torch:false}),1).said,['止まれ'],'the key would light it again');
 const eyes=fresh();run(eyes,quiet({torch:false,eyes:.95,blueDoor:true}),2);assert.ok(eyes.store.learned.includes('dark')===false,'only what was asked for counts there');
 assert.deepEqual(run(eyes,quiet({lanternRead:true,blueDoor:true}),5).said,['[light] 灯りを消せ。勾玉は襖に滲む']);run(eyes,quiet({lanternRead:true,torch:false,eyes:.95,blueDoor:true}),2);assert.ok(eyes.store.learned.includes('dark'));
});
test('a rule at the top of the screen is not talked over, and another hand on the line stops hints but not learning',()=>{
 const g=fresh();assert.deepEqual(run(g,quiet({lantern:true,topRank:2}),20).said,[]);assert.deepEqual(run(g,quiet({lantern:true,topRank:1}),4).said.length,1);
 const b=fresh();for(let i=0;i<50;i++)assert.equal(b.step(.1,quiet({lantern:true,used:{...USED,map:1}}),true),null);assert.ok(b.store.learned.includes('map'));
 const off=fresh({},{gallery:false,on:false});assert.deepEqual(run(off,quiet({lantern:true,held:{blue:1,red:0,gold:0}}),20).said,[]);assert.deepEqual(off.store.lived.sort(),['bead','steps']);
});
test('the gallery teaches walking and the map, and counts neither nights nor lessons',()=>{
 const g=fresh({},{gallery:true,on:true});assert.deepEqual(run(g,quiet({lantern:true,inked:60,held:{blue:1,red:0,gold:0}}),40).said,['[map] 絵図。歩いた道は墨になる']);assert.equal(g.store.nights,0);assert.deepEqual(g.store.lived,[]);
});
test('no hint stands without its moment (300 random runs)',()=>{
 let a=3;const random=()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;},one=<T,>(l:readonly T[])=>l[Math.floor(random()*l.length)];
 const tier3=new Set<HintId>(['chase','last']);let chased=0;
 for(let r=0;r<300;r++){const g=fresh();let s=quiet(),before:string|null=null;for(let i=0;i<600;i++){
  if(random()<.03)s=quiet({threat:one(['none','gaze','search','chase','held'] as const),finale:random()<.1?'wrath':null,rite:random()<.1,bell:one(['calm','warning','hunt'] as const),bellDistance:random()*40,lantern:random()<.5,inked:50,bells:1,wards:1,door:random()<.5,pressure:random(),notice:random(),topRank:Math.floor(random()*5)-1});
  const h=g.step(.1,s);if(!h){before=null;continue;}
  if(s.threat==='chase'||s.finale){assert.ok(tier3.has(h.id),h.id);chased++;}else assert.ok(!tier3.has(h.id),h.id+' outside of danger');
  const text=JSON.stringify(h.parts);if(text!==before&&text.includes('"burst"'))assert.ok(s.pressure>=.72);before=text;
 }}
 assert.ok(chased>1000);
});
test('taught again in the middle of a night: nothing done before counts, and the option may change behind a pause',()=>{
 const used={...USED,map:2,lantern:3},g=fresh({learned:['map'],shown:{lantern:2}}),s=quiet({lantern:true,inked:60,used});run(g,s,5);assert.ok(g.store.learned.includes('lantern'));g.save();
 g.relearn();assert.equal(g.dirty,true);assert.deepEqual([g.store.learned,g.store.shown,g.store.tried],[[],{},[]]);
 assert.deepEqual(run(g,s,13).said.slice(0,2),['[use] 火を移せ。炎の数だけ勾玉がある','[map] 絵図。歩いた道は墨になる']);assert.ok(!g.store.learned.includes('map'));
 run(g,{...s,used:{...used,map:3}},1);assert.ok(g.store.learned.includes('map'),'and what is done from now on does');
 let on=false;const o=new Guidance(sanitizeGuidance(null),{gallery:false,on:()=>on});assert.equal(run(o,quiet({lantern:true}),5).last,null);assert.equal(o.teaches('bell'),false);on=true;assert.equal(run(o,quiet({lantern:true}),4).last?.id,'lantern');
});
test('the gate that the light hides is spoken of three times, ever',()=>{
 const g=fresh();assert.deepEqual([g.dark(),g.dark()],[true,true]);const later=new Guidance(sanitizeGuidance(JSON.parse(g.save())),{gallery:false,on:true});assert.deepEqual([later.dark(),later.dark()],[true,false]);
 assert.equal(fresh({},{gallery:false,on:false}).dark(),false);assert.equal(fresh({},{gallery:true,on:true}).dark(),false);
});
test('what is stored is only what is known, and it survives a round trip',()=>{
 const s=sanitizeGuidance({learned:['move','fly','move',7],shown:{map:2,fly:9,lantern:-3,offer:NaN,hide:1e9},lived:['bead','x'],causes:{light:2,cold:1},nights:'3',tried:['burst','wrath','x'],extra:1});
 assert.deepEqual(s,{v:1,learned:['move'],shown:{map:2,hide:999},lived:['bead'],causes:{light:2},nights:0,tried:['burst','wrath']});
 for(const raw of [null,undefined,4,'x',[],{learned:'move',shown:[1],lived:{},causes:null,tried:3},JSON.parse('{"__proto__":{"a":1},"shown":{"constructor":3}}')])assert.deepEqual(sanitizeGuidance(raw),sanitizeGuidance(null));
 const g=fresh();run(g,quiet({held:{blue:1,red:0,gold:0}}),61);assert.equal(g.dirty,true);const back=sanitizeGuidance(JSON.parse(g.save()));assert.equal(g.dirty,false);assert.deepEqual(back,g.store);assert.equal(back.nights,1);
 const again=Guidance.forget(back);assert.deepEqual([again.learned,again.shown,again.tried],[[],{},[]]);assert.deepEqual(again.lived,back.lived);
});
test('a first night, an old hand, and the first two times of each mistake',()=>{
 const s=sanitizeGuidance(null);assert.equal(isFirstNight(s,false,'normal'),true);assert.equal(isFirstNight({...s,nights:1},false,'hard'),true);assert.equal(isFirstNight({...s,nights:2},false,'normal'),false);assert.equal(isFirstNight(s,true,'normal'),false);assert.equal(isFirstNight(s,false,'gallery'),false);
 assert.deepEqual(firstGuidance(null,true).learned.sort(),['bell','chase','hide','last','look','move','run','tool']);assert.deepEqual(firstGuidance(null,false).learned,[]);assert.deepEqual(firstGuidance({v:1},true).learned,[]);
 const g=fresh();assert.deepEqual([g.captured('light'),g.captured('light'),g.captured('light'),g.captured('bell')],[true,true,false,true]);assert.equal(g.store.causes.light,3);
});
test('hints are short, name buttons by what they do, and use the words of the house',()=>{
 assert.equal(HINT_TEXTS.length,21);
 for(const text of HINT_TEXTS){const words=handParts(text).map(p=>'text' in p?p.text:'').join('');assert.ok([...words].length<=20,words);assert.doesNotMatch(words,BANNED);}
 assert.deepEqual(handParts('振り向いて [burst] 閃光を浴びせろ'),[{text:'振り向いて'},{glyph:'burst'},{text:'閃光を浴びせろ'}]);assert.deepEqual(handParts('[move] 歩く'),[{glyph:'move'},{text:'歩く'}]);
});
test('who already stands clear of the bell can still read that he is safe',()=>{
 const g=fresh(),far=quiet({bell:'warning',bellDistance:30});const two=run(g,far,2);assert.deepEqual(two.said,['ここなら凌げる']);assert.equal(two.last?.done,false);assert.equal(run(g,far,1).last?.done,true);
});
