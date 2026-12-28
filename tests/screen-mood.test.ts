import test from 'node:test';
import assert from 'node:assert/strict';
import {ChaseSteps,ScreenMood,beatPulse,type MoodInput} from '../app/screen-mood.ts';

const calm:MoodInput={state:'none',gaze:0,distance:null,timeStop:0,gallery:false,lessMotion:false,softFlash:false,eyes:0,menu:false,beatAge:null};
const settle=(o:Partial<MoodInput>,mood=new ScreenMood(),n=80)=>{let v=mood.step(.05,{...calm,...o});for(let i=1;i<n;i++)v=mood.step(.05,{...calm,...o});return v;};

test('the gallery stays neutral whatever is hostile',()=>{
 for(const o of [{state:'chase',distance:2,beatAge:0},{gaze:1},{state:'search'},{state:'held'},{state:'stunned'},{timeStop:5}] as Partial<MoodInput>[]){
  const v=settle({...o,gallery:true});
  assert.deepEqual([v.exposure,...v.wb,v.sat,v.edge[3],v.menu],[1,1,1,1,1,0,0]);assert.ok(Math.abs(v.vignette)<1e-9&&v.frozen===false&&v.ripple===0,JSON.stringify(o));
 }
});
test('the edge grows in steps with the pursuer and does not flicker on a border',()=>{
 const steps=new ChaseSteps();assert.deepEqual([null,40,15,9,5].map(d=>steps.strength(d)),[.18,.10,.18,.27,.36]);
 assert.equal(steps.strength(6.9),.36,'a metre of slack');assert.equal(steps.strength(7.1),.27);
 for(const border of [16,10,6]){const s=new ChaseSteps(),seen=new Set<number>();for(let i=0;i<200;i++){const v=s.strength(border+.5*Math.sin(i*1.7));if(i>3)seen.add(v);}assert.equal(seen.size,1,'around '+border);}
 assert.equal(steps.strength(NaN),.18);
 const far=settle({state:'chase',distance:30,beatAge:0}),near=settle({state:'chase',distance:3,beatAge:0});assert.ok(near.edge[3]>far.edge[3]*3&&near.edge[3]<=.36);
 assert.ok(near.edge[0]<.6,'the chase has its own colour');assert.ok(settle({state:'chase',distance:3,gaze:1}).edge[0]<.6,'and wins over a stare');
});
test('a stare shows only once somebody has made the visitor out',()=>{
 assert.ok(settle({gaze:.34}).edge[3]<1e-6);assert.ok(settle({gaze:.6}).edge[3]>.1);
});
test('one swell per heartbeat, and none for sensitive eyes',()=>{
 let peaks=0;for(let i=2;i<=100;i++){const v=(k:number)=>beatPulse((k*.01)%.5);if(v(i-1)>v(i-2)&&v(i-1)>v(i))peaks++;}
 assert.equal(peaks,1,'half a second a beat: the second starts inside this second');
 assert.equal(beatPulse(null),0);assert.equal(beatPulse(-1),0);assert.equal(beatPulse(0),1);assert.ok(beatPulse(.21)<beatPulse(.19));
 const at=(o:Partial<MoodInput>,age:number)=>settle({state:'chase',distance:3,beatAge:age,...o}).edge[3];
 assert.ok(at({},0)>at({},.9)*1.4);for(const o of [{lessMotion:true},{softFlash:true}])assert.equal(at(o,0),at(o,.9));
});
test('the burst never blinds: at most half as bright again, gone in a quarter of a second, nothing when softened',()=>{
 for(const hit of [true,false]){const m=new ScreenMood();m.flash(hit);let top=0;for(let i=0;i<15;i++)top=Math.max(top,m.step(1/60,calm).exposure);assert.ok(top>1.15&&top<=1.5,String(top));assert.ok(m.step(1/60,calm).exposure<1.01);}
 for(const o of [{softFlash:true},{lessMotion:true}]){const m=new ScreenMood();m.flash(true);for(let i=0;i<5;i++)assert.equal(m.step(1/60,{...calm,...o}).exposure,1);}
});
test('dark adaptation comes from the eyes and stays when the torch is no question',()=>{
 assert.ok(Math.abs(settle({eyes:1}).exposure-1.22)<1e-6);assert.equal(settle({eyes:0}).exposure,1);assert.ok(Math.abs(settle({eyes:9}).exposure-1.22)<1e-6);
});
test('stopped time drains the colour, sends one ring and freezes the film',()=>{
 const m=new ScreenMood(),first=m.step(1/60,{...calm,timeStop:5});assert.ok(first.frozen&&first.ripple>0);
 const later=settle({timeStop:5},m);assert.equal(later.ripple,0);assert.ok(Math.abs(later.sat-.28)<1e-6&&later.wb[2]>later.wb[0]);
 assert.ok(settle({timeStop:1.5},m).sat>later.sat+.1,'colour breathes back');assert.equal(settle({timeStop:1.5,softFlash:true}).sat,settle({timeStop:5,softFlash:true}).sat);
 const soft=new ScreenMood();assert.equal(soft.step(1/60,{...calm,timeStop:5,lessMotion:true}).ripple,0);
});
test('the terms the world used before still work, and nonsense does no harm',()=>{
 const m=new ScreenMood();for(let i=0;i<80;i++)m.step(.05,{state:'quiet',gaze:0,timeStop:0,gallery:false,reducedMotion:false,torch:false,menu:true,beatAge:null});
 const v=m.step(.05,{state:'quiet',gaze:0,timeStop:0,gallery:false,reducedMotion:false,torch:false,menu:true,beatAge:null});assert.ok(Math.abs(v.exposure-1.22)<1e-6&&v.menu>.99);
 const bad=new ScreenMood().step(NaN,{...calm,gaze:NaN,eyes:NaN,state:'chase',distance:-3,beatAge:NaN});assert.ok([bad.exposure,bad.sat,bad.vignette,...bad.wb,...bad.edge].every(Number.isFinite));
});
