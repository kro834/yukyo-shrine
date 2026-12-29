import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoundscape,LANTERN_BELL,WARNING_HUSH,WARNING_RING,type SoundFrame} from '../app/soundscape.ts';
import type {WorldCue} from '../app/world-cues.ts';
type Mark={type:'set'|'ramp'|'target'|'cancel';value:number;time:number};
const NOW=10;
/** Refuses what a real AudioParam refuses or would turn into a click. */
class Param{
 marks:Mark[]=[];private held=0;owner:string;
 constructor(owner:string){this.owner=owner;}
 get value(){return this.held;}set value(v:number){assert.ok(Number.isFinite(v),this.owner+' value '+v);this.held=v;}
 private mark(type:Mark['type'],value:number,time:number){
  assert.ok(Number.isFinite(value)&&Number.isFinite(time)&&time>=NOW,`${this.owner} ${type} ${value} at ${time}`);const last=this.marks.at(-1);assert.ok(!last||time>=last.time,this.owner+' runs backwards');this.marks.push({type,value,time});return this;
 }
 setValueAtTime(v:number,t:number){return this.mark('set',v,t);}
 exponentialRampToValueAtTime(v:number,t:number){assert.ok(v>0&&this.marks.length>0&&this.marks.at(-1)!.value>0,this.owner+' ramps from or to nothing');return this.mark('ramp',v,t);}
 setTargetAtTime(v:number,t:number,k:number){assert.ok(k>0);return this.mark('target',v,t);}
 cancelScheduledValues(t:number){this.marks=this.marks.filter(m=>m.time<t);return this;}
}
class Node{
 kind:string;gain=new Param('gain');frequency=new Param('frequency');detune=new Param('detune');Q=new Param('Q');pan=new Param('pan');threshold=new Param('threshold');ratio=new Param('ratio');knee=new Param('knee');attack=new Param('attack');release=new Param('release');playbackRate=new Param('playbackRate');type='';buffer:unknown=null;loop=false;onended:(()=>void)|null=null;from=NaN;to=NaN;out:unknown[]=[];
 constructor(kind:string){this.kind=kind;}
 connect(n:unknown){this.out.push(n);return n;}disconnect(){}
 start(t=NOW,offset=0){assert.ok(Number.isFinite(t)&&t>=NOW&&offset>=0,'start '+t);this.from=t;}
 stop(t=NOW){assert.ok(Number.isFinite(t)&&t>this.from,'stop '+t);this.to=t;}
}
const quiet={addEventListener(){},removeEventListener(){}} as unknown as Document;
const live=(random=()=>.5)=>{
 const nodes:Node[]=[],make=(kind:string)=>()=>{const n=new Node(kind);nodes.push(n);return n;},context={state:'running',currentTime:NOW,sampleRate:48000,destination:new Node('out'),resume:async()=>{},close:async()=>{},
  createGain:make('gain'),createOscillator:make('osc'),createBiquadFilter:make('filter'),createBufferSource:make('noise'),createStereoPanner:make('panner'),createConvolver:make('convolver'),createDynamicsCompressor:make('compressor'),createBuffer:(_c:number,length:number)=>({getChannelData:()=>new Float32Array(length)})};
 const sound=createSoundscape({context:()=>context as unknown as AudioContext,events:quiet,random});sound.unlock();
 return {context,nodes,sound,hear:(c:WorldCue)=>{const from=nodes.length;sound.cue(c);return nodes.slice(from);}};
};
const lantern=(over:Partial<Extract<WorldCue,{kind:'lantern'}>>={}):WorldCue=>({kind:'lantern',act:'lit',colour:'blue',count:3,lean:7,kana:'わ',upstairs:false,spent:false,...over});
/** Keyed by kind, so that a new kind of cue cannot be forgotten here: the compiler asks for it. */
const EVERY:{[K in WorldCue['kind']]:Extract<WorldCue,{kind:K}>[]}={
 step:(['wood','stone','grass','carpet','water'] as const).flatMap(surface=>(['run','walk','crouch'] as const).map(pace=>({kind:'step' as const,surface,pace}))),
 pickup:[{kind:'pickup',color:'blue'},{kind:'pickup',color:'red'},{kind:'pickup',color:'gold'}],'mirror-pickup':[{kind:'mirror-pickup'}],note:[{kind:'note',id:'a'},{kind:'note',id:'a',clue:'ら'}],
 door:[{kind:'door',open:true},{kind:'door',open:false},{kind:'door',open:true,force:'slide'},{kind:'door',open:true,force:'shoulder'},{kind:'door',open:false,force:'slam'}],
 offer:[{kind:'offer',unlocked:false},{kind:'offer',unlocked:true},{kind:'offer',unlocked:true,rite:true},{kind:'offer',unlocked:true,surplus:true}],mechanism:[{kind:'mechanism'},...(['leaf','gate','blind','swap'] as const).flatMap(what=>[0,9,60,NaN].map(distance=>({kind:'mechanism' as const,house:{what,distance,angle:distance>9?NaN:-2}})))],burst:[{kind:'burst',hits:0},{kind:'burst',hits:2}],
 'time-stop':[{kind:'time-stop'}],'time-resume':[{kind:'time-resume'}],mirror:[{kind:'mirror'}],chase:[{kind:'chase'}],escape:[{kind:'escape'}],finale:[{kind:'finale',foe:'hatred'},{kind:'finale',foe:'wrath'}],caught:[{kind:'caught'}],clear:[{kind:'clear'}],
 bell:[{kind:'bell',beat:'warning',count:1},{kind:'bell',beat:'toll',count:3},{kind:'bell',beat:'end',count:0,survived:true},{kind:'bell',beat:'lull',count:0}],purify:[{kind:'purify'}],notice:[{kind:'notice'}],
 item:[{kind:'item',action:'throw'},{kind:'item',action:'ring',distance:NaN,angle:NaN},{kind:'item',action:'ring',distance:9,angle:2},{kind:'item',action:'pickup'},{kind:'item',action:'place'},{kind:'item',action:'burn',distance:4,angle:-1}],
 recover:[{kind:'recover',count:2,blue:1,red:1,gold:0}],rite:[{kind:'rite',beat:'start'},{kind:'rite',beat:'tick'},{kind:'rite',beat:'complete'}],
 lantern:[0,1,4,99,NaN,-2].flatMap(count=>[lantern({count}),lantern({count,act:'again',angle:1.2}),lantern({count,angle:NaN,lean:null,spent:true})]) as Extract<WorldCue,{kind:'lantern'}>[],
 homeward:[1,5,25,NaN,0].map(count=>({kind:'homeward' as const,count})),breath:[{kind:'breath',count:1,knelt:false},{kind:'breath',count:2,knelt:true}],
 pact:[{kind:'pact',act:'possible'},{kind:'pact',act:'ask'},{kind:'pact',act:'bound',id:'bolt'},{kind:'pact',act:'declined'},{kind:'pact',act:'spent',id:'doll'}],lamp:[{kind:'lamp',act:'gutter'}],'gold-touch':[{kind:'gold-touch'}],
 structure:(['drum-turn','drum-pawl','rope','log','leap','splash','tile','hollow','creak','cord','hoist-up','hoist-crash','kon'] as const).flatMap(name=>[0,9,60,NaN].map(distance=>({kind:'structure' as const,name,distance,angle:distance>9?NaN:-2}))),say:[{kind:'say',line:'…'}],
};
const NEW=['lantern','homeward','breath','pact','lamp','gold-touch'] as const;
const tones=(ns:Node[])=>ns.filter(n=>n.kind==='osc').map(n=>({f:n.frequency.marks[0].value,to:n.frequency.marks[1]?.value,t:n.from-NOW-.01,length:n.to-n.from-.05}));
const hisses=(ns:Node[])=>ns.filter(n=>n.kind==='noise').map(n=>{const f=n.out[0] as Node;return {f:f.frequency.marks[0].value,to:f.frequency.marks[1]?.value,type:f.type,t:n.from-NOW-.01,length:n.to-n.from-.05};});
const strikes=(ns:Node[])=>{const all=tones(ns);return all.filter(a=>all.some(b=>Math.abs(b.f-a.f*2.76)<1e-6&&b.t===a.t));};
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≈ '+b);
test('every cue is synthesised without a click, a backward clock or a number that is none',()=>{
 for(const random of [()=>0,()=>.5,()=>.999999]){
  const {hear}=live(random);
  for(const cues of Object.values(EVERY))for(const cue of cues as WorldCue[]){
   const heard=hear(cue),name=JSON.stringify(cue);
   for(const n of heard)if(n.kind==='osc'||n.kind==='noise')assert.ok(n.to>n.from,name+' never ends');
   for(const n of heard)if(n.kind==='gain'&&n.gain.marks.length){assert.deepEqual([n.gain.marks[0].type,n.gain.marks[0].value],['set',.0001],name+' starts from silence');assert.ok(n.gain.marks.slice(1).every(m=>m.type==='ramp'),name+' steps');assert.equal(n.gain.marks.at(-1)!.value,.0001,name+' ends in silence');}
   for(const n of heard)if(n.kind==='gain'&&!n.gain.marks.length)assert.ok(n.gain.value>=0&&n.gain.value<=1,name);
  }
 }
});
test('each new cue has a voice of its own, and none is loud, shrill or held like an alarm',()=>{
 const {hear}=live(),seen=new Map<string,string>();
 for(const cue of NEW.flatMap(k=>EVERY[k] as WorldCue[])){
  const heard=hear(cue),name=JSON.stringify(cue);if(!heard.length){assert.ok('count' in cue&&!(cue.count>0),name+' is silent');continue;}
  assert.ok(heard[0].gain.value<=.4,name+' is loud');for(const o of tones(heard))assert.ok(o.length<=5,name+' is held');
  assert.ok(heard.every(n=>n.kind!=='osc'||n.type==='sine'||n.type==='triangle'),name+' buzzes');
  if(cue.kind==='lantern'||cue.kind==='homeward')continue;
  const voice=JSON.stringify([tones(heard),hisses(heard)]);assert.ok(!seen.has(voice),name+' sounds like '+seen.get(voice));seen.set(voice,name);
 }
});
test('a lantern hisses, then counts its flames in small bells that lean the way the flames do',()=>{
 const {hear}=live();
 for(const count of [0,1,2,4]){const l=hear(lantern({count})),b=strikes(l);assert.equal(hisses(l).length,1);assert.equal(b.length,count);assert.ok(b.every(s=>s.f===1568));for(let i=1;i<count;i++)close(b[i].t-b[i-1].t,.35);}
 assert.equal(strikes(hear(lantern({count:99}))).length,LANTERN_BELL.most);
 const pan=(angle?:number)=>hear(lantern({angle})).find(n=>n.kind==='panner')?.pan.value;assert.ok(pan(Math.PI/2)!>.5);assert.ok(pan(-.6)!<-.3);assert.equal(pan(),undefined);assert.equal(pan(NaN),undefined);
 const bells=hear(lantern()).filter(n=>n.kind==='gain'&&!n.gain.marks.length&&n.gain.value===.1);assert.equal(bells.length,1,'gain .10');
});
test('while a warning rings the lantern bells wait, and the place itself falls silent until the toll',()=>{
 const {context,nodes,sound,hear}=live(),frame=():SoundFrame=>({mood:'play',pressure:0,chase:false,frozen:false,exhausted:false,area:'hall',elevation:0});
 sound.frame(frame());hear({kind:'bell',beat:'warning',count:1});const wait=strikes(hear(lantern()));close(wait[0].t,WARNING_RING);assert.equal(hisses(hear(lantern()))[0].t<.001,true,'the fire itself does not wait');
 assert.ok(Math.min(...strikes(hear({kind:'homeward',count:2})).map(b=>b.t))>=WARNING_RING-1e-6);
 const before=nodes.length;for(let t=0;t<WARNING_HUSH-.1;t+=.1){context.currentTime=NOW+t;sound.frame(frame());}assert.equal(nodes.length,before,'no chime, no drip, no creak');
 for(let t=WARNING_HUSH;t<WARNING_HUSH+20;t+=.1){context.currentTime=NOW+t;sound.frame(frame());}assert.ok(nodes.length>before,'and it comes back');
 context.currentTime=NOW+60;close(strikes(hear(lantern()))[0].t,60.45);
});
test('doors: a shoulder breaks through and rattles, a slam lands after its rush, a sliding hand is unchanged',()=>{
 const {hear}=live(),door=(open:boolean,force?:'slide'|'shoulder'|'slam')=>hear({kind:'door',open,force}),shape=(ns:Node[])=>[tones(ns),hisses(ns)];
 for(const open of [true,false])assert.deepEqual(shape(door(open,'slide')),shape(door(open)));
 const s=door(true,'shoulder');/* wood first, where a small loudspeaker still speaks; then the body behind it */assert.deepEqual(tones(s).map(o=>[o.f,o.to]),[[330,210],[140,55]]);close(tones(s)[1].length,.16);const [,body,...rattle]=hisses(s);assert.deepEqual([body.f,body.to],[2400,500]);close(body.length,.1);assert.deepEqual(rattle.map(r=>Math.round(r.t*100)/100),[.06,.13,.21]);
 const c=door(false,'slam');assert.deepEqual(tones(c).map(o=>[o.f,o.to]),[[290,190],[95,50]]);for(const o of tones(c))close(o.t,.15);close(hisses(c)[1].length,.12);
});
test('breaths climb on the altar bell; a pact is a brush stroke and one wooden knock',()=>{
 const {hear}=live(),breath=(count:1|2)=>strikes(hear({kind:'breath',count,knelt:false})).map(b=>b.f);assert.deepEqual([breath(1),breath(2)],[[98],[110]]);
 assert.deepEqual(hear({kind:'breath',count:1,knelt:true}).length,hear({kind:'breath',count:1,knelt:false}).length,'the ear is not told where the pursuer is');
 const bound=hear({kind:'pact',act:'bound',id:'net'}),[stroke]=hisses(bound);assert.deepEqual([stroke.type,stroke.f,stroke.to],['bandpass',3200,1800]);close(stroke.length,.2);assert.equal(new Set(tones(bound).map(o=>o.t)).size,1,'one knock');assert.ok(tones(bound)[0].t>=stroke.length);
 assert.equal(hear({kind:'lamp',act:'gutter'})[0].gain.value,.05);
 // Of the new voices only the altar's bell may ring where the shrine's bells do.
 for(const kind of ['lantern','homeward','pact','lamp','gold-touch'] as const)for(const cue of EVERY[kind] as WorldCue[])assert.ok(tones(hear(cue)).every(o=>o.f>110),kind);
});
test('new cues wait for a gesture and end with the sound',()=>{
 const {nodes,sound,hear}=live();sound.dispose();const n=nodes.length;for(const kind of NEW)for(const cue of EVERY[kind] as WorldCue[])hear(cue);assert.equal(nodes.length,n);
 const silent=createSoundscape({context:()=>null,events:quiet});silent.unlock();for(const kind of NEW)for(const cue of EVERY[kind] as WorldCue[])silent.cue(cue);assert.equal(silent.active,false);
});
