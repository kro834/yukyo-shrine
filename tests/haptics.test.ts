import test from 'node:test';import assert from 'node:assert/strict';
import {DUTY,HapticPlayer,hapticFor,type Pattern} from '../app/haptics.ts';
import type {WorldCue} from '../app/world-cues.ts';
type Call={t:number;ms:number;strong:number;weak:number}|{t:number;times:number[]};
const player=(device:'pad'|'touch'|'kbm')=>{const calls:Call[]=[],clock={t:0,stops:0};const h=new HapticPlayer({rumble:(ms,strong,weak)=>{calls.push({t:clock.t,ms,strong,weak});},vibrate:times=>{calls.push({t:clock.t,times});},stop:()=>{clock.stops++;}});h.device=device;
 return {h,calls,clock,run(to:number,each?:(t:number)=>void){for(;clock.t<to-1e-9;clock.t+=1/60){each?.(clock.t);h.step(clock.t);}}};};
const on=(c:Call)=>'ms' in c?c.ms:c.times.reduce((s,v,i)=>i%2?s:s+v,0);
const CUES:readonly WorldCue[]=[{kind:'step',surface:'wood',pace:'run'},{kind:'pickup',color:'blue'},{kind:'pickup',color:'red'},{kind:'pickup',color:'gold'},{kind:'mirror-pickup'},{kind:'note',id:'a'},{kind:'door',open:true},{kind:'door',open:true,force:'shoulder'},{kind:'door',open:false,force:'slam'},{kind:'offer',unlocked:false},{kind:'offer',unlocked:true},{kind:'mechanism'},{kind:'burst',hits:0},{kind:'time-stop'},{kind:'time-resume'},{kind:'mirror'},{kind:'chase'},{kind:'escape'},{kind:'finale',foe:'hatred'},{kind:'caught'},{kind:'clear'},{kind:'bell',beat:'warning',count:0},{kind:'bell',beat:'toll',count:3},{kind:'bell',beat:'end',count:0},{kind:'purify'},{kind:'notice'},{kind:'item',action:'ring',distance:5},{kind:'item',action:'burn',distance:5},{kind:'item',action:'pickup'},{kind:'recover',count:1,blue:1,red:0,gold:0},{kind:'rite',beat:'start'},{kind:'rite',beat:'tick'},{kind:'rite',beat:'complete'},{kind:'lantern',act:'lit',colour:'blue',count:2,lean:null,kana:'わ',upstairs:false,spent:false},{kind:'homeward',count:3},{kind:'breath',count:1,knelt:false},{kind:'pact',act:'bound'},{kind:'lamp',act:'gutter'},{kind:'gold-touch'}];
const of=(kind:string,more:object={})=>hapticFor({...CUES.find(c=>c.kind===kind)!,...more} as WorldCue);
test('every pattern is finite, within strength, and short',()=>{
 for(const c of CUES){const p=hapticFor(c);if(!p)continue;assert.ok(p.pulses.length);for(const q of p.pulses){assert.ok(q.at>=0&&q.ms>0&&q.at+q.ms<=5100);assert.ok(q.strong>=0&&q.strong<=1&&q.weak>=0&&q.weak<=1&&q.strong+q.weak>0);}assert.ok(!p.vibrate||p.vibrate.length%2===1);}
});
test('the hand never knows more than the eye: no pulse for notice, step, purify, lamp, far bells and wards, and none that tells a hit from a miss',()=>{
 for(const k of ['notice','step','purify','lamp','gold-touch','homeward'])assert.equal(of(k),null,k);
 for(const action of ['ring','burn','throw','place'])assert.equal(of('item',{action}),null);
 assert.deepEqual(of('burst',{hits:0}),of('burst',{hits:3}));assert.deepEqual(of('item',{action:'pickup'}),of('note'));
});
test('ranks: the graver replaces, the lighter is dropped, equals follow each other',()=>{
 const {h,calls,clock}=player('pad');h.play(of('burst'),0);clock.t=.05;h.play(of('door'),.05);assert.equal(calls.length,1);h.play(of('caught'),.06);assert.equal(calls.length,2);h.play(of('chase'),.1);assert.equal(calls.length,2);
 const q=player('pad');q.h.play(of('chase'),0);q.clock.t=.13;q.h.play(of('door'),.13);assert.equal(q.calls.length,1,'not into the breath between two beats');q.run(.4);assert.equal(q.calls.length,2);q.h.play(of('door'),.5);assert.equal(q.calls.length,3);
});
test('three strokes 2.2 s apart, with room for a door between them; stop silences the rest',()=>{
 for(const d of ['pad','touch'] as const){const {h,calls,clock,run}=player(d);h.play(of('bell',{beat:'toll',count:3}),0);let door=false;run(5,t=>{if(t>1&&!door){door=true;h.play(of('door'),t);}});assert.equal(calls.length,4);[0,1,2.2,4.4].forEach((t,i)=>assert.ok(Math.abs(calls[i].t-t)<.02,d+i));
  h.play(of('bell',{beat:'toll',count:3}),clock.t);h.stop();assert.equal(clock.stops,1);run(clock.t+5);assert.equal(calls.length,5);}
});
test('a pad rumbles, an Android phone vibrates with the written times, a mouse does nothing, and 0 % is silence',()=>{
 const pad=player('pad');pad.h.play(of('chase'),0);pad.run(.3);assert.deepEqual(pad.calls.map(c=>'ms' in c&&c.ms),[110,110]);assert.ok('strong' in pad.calls[0]&&Math.abs(pad.calls[0].strong-.85*.7)<1e-9);pad.h.touch('press',9);assert.equal(pad.calls.length,2);
 const phone=player('touch');phone.h.play(of('chase'),0);assert.deepEqual(phone.calls,[{t:0,times:[45,60,80]}]);phone.h.touch('deny',3);assert.deepEqual(phone.calls[1],{t:0,times:[12,50,12]});phone.h.play(of('time-resume'),6);assert.equal(phone.calls.length,2);
 const mouse=player('kbm');mouse.h.play(of('caught'),0);mouse.h.beat(1,140,0);mouse.h.touch('press',0);assert.equal(mouse.calls.length,0);
 for(const d of ['pad','touch'] as const){const off=player(d);off.h.strength=0;off.h.play(of('caught'),0);off.h.beat(1,140,0);off.h.touch('run',0);assert.equal(off.calls.length,0);}
});
test('a new device ends what the old one was doing',()=>{const {h,calls,clock,run}=player('pad');h.play(of('chase'),0);h.device='touch';assert.equal(clock.stops,1);run(1);assert.equal(calls.length,1);});
test('the heart beats only while it is asked to, at its own tempo, and leaves room for the rest of a chase',()=>{
 for(const d of ['pad','touch'] as const){const {h,calls,run}=player(d);run(4,t=>h.beat(1,120,t));assert.ok(calls.length>=(d==='pad'?14:7)&&calls.length<=16,d+calls.length);const n=calls.length;run(8);assert.ok(calls.length<=n+1);}
 const {h,calls,run}=player('pad');run(3,t=>h.beat(1,150,t));h.play(of('burst'),3);assert.ok(calls.some(c=>'ms' in c&&c.ms===180),'a flash lands in full');
});
test('never on for more than 40 % of any two seconds, whatever happens at once (being caught excepted)',()=>{
 let seed=7;const rnd=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296,patterns=CUES.map(hapticFor).filter((p):p is Pattern=>!!p&&p.rank<4);
 for(const d of ['pad','touch'] as const){const {h,calls,run}=player(d);h.strength=1;run(60,t=>{h.beat(1,150,t);if(rnd()<.15)h.play(patterns[Math.floor(rnd()*patterns.length)],t);if(rnd()<.05)h.touch('press',t);});
  for(const c of calls){const from=c.t+on(c)/1000-DUTY.window;let sum=0;for(const q of calls)if(q.t<=c.t&&q.t+on(q)/1000>from)sum+=Math.min(on(q),(q.t+on(q)/1000-from)*1000);assert.ok(sum<=DUTY.window*DUTY.limit*1000+1,d+' '+c.t+': '+sum);}
  assert.ok(calls.length>60);}
});
test('broken numbers reach no motor',()=>{const {h,calls}=player('pad');h.play(of('burst'),NaN);h.beat(NaN,120,0);h.beat(1,NaN,0);assert.equal(calls.length,0);assert.ok(of('bell',{beat:'toll',count:NaN}));});
test('the table of the hand, word for word: rank, pulses, phone',()=>{
 const rows:readonly [WorldCue,number,number[][],number[]?][]=[
  [{kind:'door',open:true},1,[[0,90,0,.22]],[18]],[{kind:'door',open:true,force:'shoulder'},3,[[0,130,.75,.45],[150,60,.25,.2]],[45]],[{kind:'door',open:false,force:'slam'},3,[[0,110,.55,.25]],[35]],
  [CUES.find(c=>c.kind==='lantern')!,1,[[0,120,.1,.4]],[20]],[{kind:'pickup',color:'blue'},2,[[0,60,0,.35]],[18,60,30]],[{kind:'pickup',color:'red'},2,[[0,60,.15,.4],[150,60,.15,.4]],[18,60,30]],
  [{kind:'note',id:'a'},1,[[0,45,0,.25]],[20]],[{kind:'offer',unlocked:false},2,[[0,160,.3,.5]],[30,70,60]],[{kind:'offer',unlocked:true},2,[[0,160,.3,.5],[240,260,.7,.5]],[30,70,60]],
  [{kind:'burst',hits:2},3,[[0,180,.8,.9]],[26]],[{kind:'time-stop'},3,[[0,320,.6,.1]],[26]],[{kind:'time-resume'},1,[[0,120,.3,.3]]],[{kind:'chase'},3,[[0,110,.85,.35],[200,110,.85,.35]],[45,60,80]],[{kind:'escape'},1,[[0,240,0,.2]]],
  [{kind:'caught'},4,[[0,700,1,.8]],[160,70,320]],[{kind:'bell',beat:'warning',count:0},2,[[0,400,.3,.05]],[40,180,40]],[{kind:'bell',beat:'toll',count:1},2,[[0,600,.7,.1]],[90]],[{kind:'breath',count:1,knelt:false},3,[[0,300,.5,.3]],[60]],[{kind:'rite',beat:'complete'},3,[[0,500,.6,.6]]]];
 for(const [cue,rank,pulses,vibrate] of rows){const p=hapticFor(cue)!;assert.equal(p.rank,rank,cue.kind);assert.deepEqual(p.pulses.map(q=>[q.at,q.ms,q.strong,q.weak]),pulses,cue.kind);assert.deepEqual(p.vibrate,vibrate,cue.kind);}
 const gold=of('pickup',{color:'gold'})!;assert.deepEqual([gold.rank,gold.pulses.map(q=>[q.at,q.ms])],[2,[[0,60],[100,60],[200,140]]]);assert.equal(of('clear')!.rank,4);assert.deepEqual([DUTY.window,DUTY.limit],[2,.4]);
});
