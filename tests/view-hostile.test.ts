import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createWorld} from '../app/shrine-world.ts';
import {DEFAULTS} from '../app/preferences.ts';
import {ScreenMood,type MoodInput} from '../app/screen-mood.ts';
import {ShrineGoal} from '../app/shrine-goal.ts';

const paper={getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),fillRect(){}})};
const page=()=>Object.assign(globalThis,{innerWidth:1280,innerHeight:720,devicePixelRatio:1,document:{addEventListener(){},removeEventListener(){},createElement:()=>paper,createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(_v:string){}})}});
const card=()=>({setPixelRatio(){},setSize(){},clearDepth(){},render(){},shadowMap:{},capabilities:{getMaxAnisotropy:()=>1},dispose(){}}) as unknown as THREE.WebGLRenderer;

/** Every number that a frame of the night carries over into the next one. */
const carried=(w:ReturnType<typeof createWorld>)=>{
 const out:Record<string,number>={},fog=w.scene.fog as THREE.FogExp2,note=(name:string,v:readonly number[])=>v.forEach((n,i)=>out[name+i]=n);
 note('fog',[fog.density,...fog.color.toArray()]);note('camera',w.camera.projectionMatrix.toArray());
 for(const [name,u] of Object.entries(w.lampField)){const v=(u as {value:unknown}).value;if(typeof v==='number')note(name,[v]);else if(v&&typeof (v as THREE.Vector4).toArray==='function')note(name,(v as THREE.Vector4).toArray());}
 w.scene.traverse(o=>{if(o instanceof THREE.Light)note(o.type+o.id,[o.intensity,...o.color.toArray(),...o.position.toArray()]);});return out;
};
test('no time, no heart and no window can spoil the picture for the rest of the night',t=>{
 let felt:MoodInput|undefined;const step=ScreenMood.prototype.step;t.mock.method(ScreenMood.prototype,'step',function(this:ScreenMood,dt:number,i:MoodInput){felt=i;return step.call(this,dt,i);});
 page();const w=createWorld(paper as unknown as HTMLCanvasElement,card(),17,'shrine');
 try{
  w.configure({...DEFAULTS,quality:'high'});w.setMode('normal');let time=1000;
  const frames=(n:number)=>{for(let i=0;i<n;i++){w.step(1/60);w.render(time+=1000/60,{sway:.01,stride:i*.02,beatAge:.1});}},whole=(what:string)=>{for(const [name,v] of Object.entries(carried(w)))assert.ok(Number.isFinite(v),what+': '+name+' is '+v);};
  frames(30);whole('at first');
  for(const bad of [NaN,Infinity,-Infinity,undefined as unknown as number,time,0,-5,1e12]){w.render(bad);w.render(bad);frames(2);whole('after '+bad);}
  Object.assign(globalThis,{innerWidth:0,innerHeight:0});w.resize();w.render(time+=16);Object.assign(globalThis,{innerWidth:1280,innerHeight:720});w.resize();frames(2);whole('after a window without any size');
  // The lamps are chosen anew however far the clock has been set back.
  const here=w.layout.cells.filter(c=>c.kind==='hall'),far=here.reduce((a,b)=>Math.hypot(a.x,a.z)>Math.hypot(b.x,b.z)?a:b),lamp=()=>w.lampField.lampOwner.value.toArray().join();
  w.camera.position.set(far.x*4,1.68,far.z*4);frames(90);const there=lamp();w.camera.position.set(0,1.68,0);frames(90);assert.notEqual(lamp(),there,'the real light follows the visitor');
  // Nobody hunts behind the result, and time that was stopped runs there again.
  assert.equal(w.stopTime(),true);frames(2);assert.ok(felt!.timeStop>0);
  t.mock.method(ShrineGoal.prototype,'update',function(this:ShrineGoal){this.completed=true;});
  frames(3);assert.equal(w.completed,true);assert.equal(felt!.timeStop,0);assert.equal(felt!.state,'none');
 }finally{w.dispose();}
});
