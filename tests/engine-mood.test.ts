import test from 'node:test';
import assert from 'node:assert/strict';
import {ScreenMood,beatPulse,type MoodInput,type MoodOutput} from '../app/screen-mood.ts';
import {CALM} from '../app/frame-pipeline.ts';

const QUIET:MoodInput={state:'none',gaze:0,distance:null,timeStop:0,gallery:false,lessMotion:false,softFlash:false,eyes:0,menu:false,beatAge:null};
const STATES:MoodInput['state'][]=['none','gaze','search','chase','held','stunned'];
/** Both ways of asking for a quieter picture, and neither. */
const EASE:Partial<MoodInput>[]=[{},{lessMotion:true},{softFlash:true}];
type Moment=Partial<MoodInput>|((t:number)=>Partial<MoodInput>);
/** Every frame's mood over some seconds; the heart beats twice a second unless told otherwise. */
function play(mood:ScreenMood,seconds:number,moment:Moment,fps=60){
 return Array.from({length:Math.round(seconds*fps)},(_,i)=>{const t=(i+1)/fps;return mood.step(1/fps,{...QUIET,beatAge:t%.5,...(typeof moment==='function'?moment(t):moment)});});
}
/** Largest difference to a picture in which nothing in particular is felt. An edge without strength has no colour. */
const unrest=(m:MoodOutput)=>Math.max(Math.abs(m.exposure-CALM.exposure),...m.wb.map((v,i)=>Math.abs(v-CALM.wb[i])),Math.abs(m.sat-CALM.sat),Math.abs(m.vignette),m.edge[3],m.ripple,m.frozen?1:0);
const INVISIBLE=1/255,red=(m:MoodOutput)=>m.edge[0]>3*m.edge[1]&&m.edge[0]>3*m.edge[2],gold=(m:MoodOutput)=>m.edge[0]>m.edge[1]&&m.edge[1]>1.5*m.edge[2];

test('the gallery shows every figure in an untouched picture, whatever it is doing',()=>{
 for(const state of STATES)for(const ease of EASE)for(const m of play(new ScreenMood(),3,{state,gaze:1,distance:2,timeStop:4,gallery:true,...ease}))assert.ok(unrest(m)===0&&m.menu===0,state);
 const mood=new ScreenMood();play(mood,2,{state:'chase',gaze:1,timeStop:4});assert.ok(play(mood,3,{state:'chase',gaze:1,timeStop:4,gallery:true}).slice(-1).every(m=>unrest(m)<INVISIBLE));
});

test('a chase reddens the edge with every heartbeat and leaves no trace three seconds after it',()=>{
 for(const ease of EASE)for(const [distance,most] of [[30,.10],[12,.18],[8,.27],[3,.36],[null,.18]] as const){
  const mood=new ScreenMood(),chase=play(mood,6,{state:'chase',distance,...ease}),late=chase.slice(60);
  assert.ok(chase.every(red),'red from its first frame');assert.ok(late.every(m=>m.edge[3]>=most*.5&&m.edge[3]<=most&&m.vignette>=.6*most-1e-3));
  const swing=Math.max(...late.map(m=>m.edge[3]))-Math.min(...late.map(m=>m.edge[3]));if(ease.lessMotion||ease.softFlash)assert.ok(swing<INVISIBLE,'without motion the edge must not beat');else assert.ok(swing>.4*most,'the edge must answer the heart');
  const after=play(mood,3,ease);after.reduce((a,b)=>{assert.ok(b.vignette<=a.vignette);return b;});assert.ok(unrest(after.at(-1)!)<INVISIBLE);
 }
});

test('every feeling shows within a third of a second and is gone three seconds after its cause',()=>{
 const feelings:[string,Partial<MoodInput>,(m:MoodOutput)=>number][]=[['a chase',{state:'chase',beatAge:0},m=>m.edge[3]],['a gaze',{state:'gaze',gaze:.8},m=>m.edge[3]],['a stunned enemy',{state:'stunned'},m=>m.exposure-1],['a held one',{state:'held'},m=>m.exposure-1],['the relief after it',{state:'stunned'},m=>-m.vignette],['stopped time',{timeStop:9},m=>1-m.sat],['an open menu',{menu:true},m=>m.menu]];
 for(const [name,cause,strength] of feelings)for(const ease of EASE){
  const mood=new ScreenMood(),shown=play(mood,3,{...cause,...ease}).map(strength),full=shown.at(-1)!;assert.ok(full>.03,name+' must show');assert.ok(shown[19]>full*.8,`${name} shows only ${(shown[19]/full*100).toFixed(0)} % of itself after a third of a second`);
  const left=play(mood,3,ease).at(-1)!;assert.ok(unrest(left)<INVISIBLE&&left.menu<INVISIBLE,name+' leaves a trace');
 }
});

test('no picture gives away an enemy that has noticed less than the old veil showed, nor one that watches during a chase',()=>{
 for(const state of STATES)for(const gaze of [.01,.2,.34,.3499])assert.deepEqual(play(new ScreenMood(),2,{state,gaze}),play(new ScreenMood(),2,{state}),`${state}, noticed ${gaze}`);
 const strength=(gaze:number)=>{const shown=play(new ScreenMood(),2,{state:'gaze',gaze});assert.ok(shown.every(gold));shown.reduce((a,b)=>{assert.ok(b.edge[3]>=a.edge[3]);return b;});return shown.at(-1)!.edge[3];};
 for(const gaze of [.35,.5,.75,1]){assert.ok(strength(gaze)>.08&&strength(gaze)<=gaze/2,`the edge may be at most half as strong as the attention, not ${strength(gaze)} for ${gaze}`);assert.ok(strength(gaze)>strength(gaze-.1)||gaze-.1<.35);}
 assert.deepEqual(play(new ScreenMood(),3,{state:'chase',gaze:1}),play(new ScreenMood(),3,{state:'chase'}));
});

test('for sensitive eyes nothing beats, blinks or ripples',()=>{
 for(const ease of EASE.slice(1)){
  const stop=play(new ScreenMood(),6,t=>({timeStop:Math.max(0,4-t),...ease})),still=stop.slice(60,235).map(m=>m.sat);
  assert.ok(stop.every(m=>m.ripple===0));assert.ok(Math.max(...still)-Math.min(...still)<1e-6,'the last seconds of stopped time must not blink');
 }
});

test('stopped time drains the colour and holds the picture still, warns before it runs on, and gives everything back',()=>{
 const mood=new ScreenMood(),frames=play(mood,8,t=>({timeStop:Math.max(0,5-t)})),running=frames.findIndex(m=>!m.frozen);
 assert.ok(Math.abs(running/60-5)<.05);assert.ok(frames.slice(running).every(m=>!m.frozen));
 const steady=frames.slice(60,170),last=frames.slice(180,running).map(m=>m.sat);assert.ok(steady.every(m=>m.sat<.35&&m.wb[2]>m.wb[0]*1.2),'colourless and cold');
 assert.ok(Math.max(...last)>Math.max(...steady.map(m=>m.sat))+.1,'colour must return for a moment before time runs on');assert.ok(unrest(frames.at(-1)!)<INVISIBLE);
 const wave=frames.map(m=>m.ripple),end=wave.findIndex(r=>r===0);assert.ok(wave[0]>0&&end/60>.5&&end/60<1.1,'one ring runs across the picture');wave.slice(0,end).reduce((a,b)=>{assert.ok(b>a);return b;});assert.ok(wave.slice(end).every(r=>r===0));
});

test('the picture follows the eyes as they open, a little, and closes again as soon as the flashlight is on',()=>{
 const mood=new ScreenMood();play(mood,1,{});const dark=play(mood,10,t=>({eyes:Math.min(1,t/6)})).map(m=>m.exposure),light=play(mood,1,{}).map(m=>m.exposure);
 dark.reduce((a,b)=>{assert.ok(b>=a);return b;});assert.ok(dark[30]<1.08,'half a second is not enough to see in the dark');assert.ok(dark.at(-1)!>1.15&&dark.at(-1)!<1.3);assert.ok(light.at(-1)!<1.005);
});

test('a mood looks the same at every frame rate, and no hitch pushes it beyond its limits',()=>{
 const scene=(t:number):Partial<MoodInput>=>t<1?{state:'gaze',gaze:.8}:t<2?{state:'chase',distance:4}:t<3?{timeStop:3-t+2}:t<4?{state:'stunned',eyes:1}:{menu:true};
 const at=(fps:number)=>{const mood=new ScreenMood();return play(mood,5,t=>scene(t-1e-6),fps).filter((_,i)=>(i+1)%(fps/2)===0).map(m=>[m.exposure,...m.wb,m.sat,m.vignette,...m.edge,m.menu]);};
 const slow=at(20);for(const fps of [60,240])at(fps).forEach((frame,i)=>frame.forEach((v,k)=>assert.ok(Math.abs(v-slow[i][k])<1e-6,`${fps} frames a second, second ${(i+1)/2}, value ${k}: ${v} instead of ${slow[i][k]}`)));
 const mood=new ScreenMood();let seed=3;const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(let i=0;i<20000;i++){
  const m=mood.step([0,1/240,1/60,.05,.15,5][Math.floor(random()*6)],{state:STATES[Math.floor(random()*6)],gaze:random(),distance:random()<.3?null:random()*30,timeStop:random()<.5?0:random()*5,gallery:random()<.1,lessMotion:random()<.5,softFlash:random()<.5,eyes:random(),menu:random()<.5,beatAge:random()<.3?null:random()*2});
  for(const [v,low,high] of [[m.exposure,.9,1.3],[m.sat,.2,1],[m.vignette,-.081,.221],[m.edge[3],0,1],[m.ripple,0,1],[m.menu,0,1],[Math.min(...m.wb),.75,1.2],[Math.max(...m.wb),.95,1.2]])assert.ok(v>=low&&v<=high,`${v} is outside ${low}..${high}`);
 }
});

/** What the edge adds to the picture, colour by colour. */
const paint=(m:MoodOutput)=>[0,1,2].map(i=>m.edge[i]*m.edge[3]);
test('the edge turns from one feeling into the other: its colour never jumps between two frames',()=>{
 for(const [from,to] of [[{state:'chase',distance:3},{state:'gaze',gaze:.8}],[{state:'gaze',gaze:1},{state:'chase',distance:3}],[{state:'chase',distance:3},{}],[{state:'chase',distance:3,gaze:1},{gaze:1,menu:true}]] as [Partial<MoodInput>,Partial<MoodInput>][]){
  const mood=new ScreenMood(),still={beatAge:null};let last=play(mood,3,{...from,...still}).at(-1)!;
  for(const m of play(mood,3,{...to,...still})){for(const i of [0,1,2]){assert.ok(Math.abs(paint(m)[i]-paint(last)[i])<.03);if(Math.max(m.edge[3],last.edge[3])>.004)assert.ok(Math.abs(m.edge[i]-last.edge[i])<.08,'a leap of colour: '+last.edge+' to '+m.edge);}last=m;}
 }
});

test('behind the menu and on the last page nobody stares, hunts or holds time still, and closing the book plays nothing twice',()=>{
 for(const felt of [{state:'gaze',gaze:1},{state:'none',gaze:1},{state:'chase',distance:2},{state:'stunned'},{timeStop:5}] as Partial<MoodInput>[]){
  const mood=new ScreenMood();play(mood,3,felt);const page=play(mood,3,{...felt,menu:true}).at(-1)!;
  assert.ok(unrest({...page,frozen:false})<INVISIBLE,JSON.stringify(felt));assert.equal(page.frozen,(felt.timeStop??0)>0,'the film itself still stands');
  assert.ok(play(mood,2,felt).every(m=>m.ripple===0),'the ring ran when time stopped, not when the book was shut');
 }
});
