import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {composeFinish} from '../app/material-finish.ts';
import {EDGE_WEAR,edgeFinish} from '../app/edge-finish.ts';
import {StaticBatch} from '../app/static-batch.ts';

type Hook=THREE.MeshStandardMaterial['onBeforeCompile'];
const renderer={} as THREE.WebGLRenderer;
/** What three.js hands to the compiler for this material. */
const compile=(material:THREE.MeshStandardMaterial)=>{const {vertexShader,fragmentShader}=THREE.ShaderLib.standard,shader={uniforms:{},vertexShader,fragmentShader} as Parameters<Hook>[0];material.onBeforeCompile(shader,renderer);return shader;};
const text=(material:THREE.MeshStandardMaterial)=>{const {vertexShader,fragmentShader}=compile(material);return vertexShader+fragmentShader;};
const mark=(name:string):Hook=>shader=>{shader.fragmentShader+=`\n// ${name}.`;};
const times=(material:THREE.MeshStandardMaterial,name:string)=>text(material).split(`// ${name}.`).length-1;
/** A material that already owns a hook with its own key, as the aged and woven surfaces do. */
const based=(name?:string)=>{const m=new THREE.MeshStandardMaterial();if(name){m.onBeforeCompile=mark(name);m.customProgramCacheKey=()=>name;}return m;};

void test('a finish reaches the shader once, however often it is asked for, and asking again changes nothing',()=>{
 const m=based('aged'),before=m.version;
 assert.equal(composeFinish(m,'lamps',mark('lamps')),true);assert.ok(m.version>before,'a new finish rebuilds the shader');
 assert.equal(composeFinish(m,'edges',mark('edges')),true);
 const {version}=m,key=m.customProgramCacheKey(),shader=text(m);
 for(const id of ['lamps','edges','lamps'])assert.equal(composeFinish(m,id,mark(id)),false);
 assert.equal(text(m),shader);assert.equal(m.version,version);assert.equal(m.customProgramCacheKey(),key);
 for(const name of ['aged','lamps','edges'])assert.equal(times(m,name),1,name);
});

void test('a material whose own hook is restored gets every finish back, once, under the key it had before',()=>{
 // The hook that is restored may itself carry a finish already: that one is kept and only the later ones come back.
 for(const name of ['aged',undefined])for(const early of [[],['wet']]){
  const m=based(name);for(const id of early)composeFinish(m,id,mark(id));const own=Object.fromEntries(['onBeforeCompile','customProgramCacheKey'].map(slot=>[slot,Reflect.get(m,slot) as unknown])),finish=()=>['lamps','edges'].map(id=>composeFinish(m,id,mark(id)));
  finish();const shader=text(m),key=m.customProgramCacheKey();
  for(let i=0;i<3;i++){
   Object.assign(m,own);assert.deepEqual(finish(),[true,true]);assert.deepEqual(finish(),[false,false]);
   assert.equal(text(m),shader);assert.equal(m.customProgramCacheKey(),key,'three.js finds the program it has already built');
  }
  assert.equal(times(m,'wet'),early.length);
  // A plainer hook, as low quality uses it, takes the same finishes and is a shader of its own.
  m.onBeforeCompile=()=>{};m.customProgramCacheKey=()=>'plain';finish();
  assert.equal(times(m,'aged'),0);assert.equal(times(m,'lamps'),1);assert.equal(times(m,'edges'),1);assert.notEqual(m.customProgramCacheKey(),key);
 }
});

void test('materials share a program exactly when their shaders are the same',()=>{
 const make=(base:string|undefined,ids:string[])=>{const m=based(base);for(const id of ids)assert.ok(composeFinish(m,id,mark(id)),'a finish on one material never keeps it from the next');return {name:`${base} + ${ids.join()}`,key:m.customProgramCacheKey(),shader:text(m)};};
 const all=[undefined,'aged','woven'].flatMap(base=>[[],['lamps'],['edges'],['wet'],['lamps','edges'],['edges','lamps'],['lamps','wet','edges']].flatMap(ids=>[make(base,ids),make(base,ids)]));
 for(const a of all)for(const b of all)assert.equal(a.key===b.key,a.shader===b.shader,`${a.name} against ${b.name}`);
});

void test('every hook still sees its own material and the renderer',()=>{
 const m=new THREE.MeshStandardMaterial(),seen:unknown[][]=[],note=(name:string):Hook=>function(this:unknown,_shader,r){seen.push([name,this===m,r===renderer]);};
 m.onBeforeCompile=note('own');composeFinish(m,'first',note('first'));composeFinish(m,'second',note('second'));compile(m);
 assert.deepEqual(seen,[['own',true,true],['first',true,true],['second',true,true]]);
});

void test('worn edges and board joints find their places in the shader of the installed three.js',()=>{
 const whole=(source:string):string=>source.replace(/^[ \t]*#include +<([\w./]+)>/gm,(_,name:string)=>whole(THREE.ShaderChunk[name as keyof typeof THREE.ShaderChunk]));
 /** The statements appear in this order: names exist before they are read, and wear is applied before light falls. */
 const inOrder=(source:string,parts:string[],label:string)=>{let at=-1;for(const part of parts){const next=source.indexOf(part,at+1);assert.ok(next>=0,`${label}: ${part} is missing or comes too early`);at=next;}};
 const open=(source:string,[a,b]:string)=>source.split(a).length-source.split(b).length,batch=new StaticBatch();batch.box('m',0,0,0,1,1,1,null);const {attributes}=batch.build()[0].geometry;
 for(const name of [...Object.keys(EDGE_WEAR),'tile']){
  const m=new THREE.MeshStandardMaterial({name});edgeFinish(m);const once=compile(m);edgeFinish(m);const shader=compile(m);assert.equal(shader.fragmentShader,once.fragmentShader);assert.equal(shader.vertexShader,once.vertexShader);
  const vertex=whole(shader.vertexShader),fragment=whole(shader.fragmentShader);
  for(const [,size,attribute] of vertex.matchAll(/^attribute vec(\d) (\w+);/gm))assert.equal(attributes[attribute]?.itemSize,Number(size),attribute+' is written by the batch');
  // A name, type or `flat` that differs between the two stages is a program that does not link.
  for(const line of shader.fragmentShader.match(/^(flat )?varying .*$/gm)!)assert.ok(shader.vertexShader.split('\n').includes(line),name+': the vertex shader lacks '+line);
  inOrder(vertex,['attribute vec4 aEdge;','attribute vec4 aBox;','void main()','vec3 transformed','vEdge=aEdge;','vBox=floor(aBox.xyz*255.0+.5);','vBoxWorld=transformed;'],name);
  inOrder(fragment,['varying vec4 vEdge;','varying vec3 vBox;','varying vec3 vBoxWorld;','float boxNoise(','void main()','vec4 diffuseColor','diffuseColor *= sampledDiffuseColor','float boxRough=','if(vBox.x>.5)','diffuseColor.rgb*=','float roughnessFactor','roughnessFactor+boxRough','vec3 normal =','boxBend.x!=0.0','geometryNormal = normal'],name);
  for(const pair of ['()','{}'])for(const stage of ['vertexShader','fragmentShader'] as const)assert.equal(open(shader[stage],pair),open(THREE.ShaderLib.standard[stage],pair),`${name} ${stage}: every ${pair} is closed`);
 }
});

void test('materials worn alike share a program and no two kinds of wear are ever mixed up',()=>{
 const shaders=new Map<string,string>();
 for(const name of [...Object.keys(EDGE_WEAR),'tile','pavement',...Object.keys(EDGE_WEAR)]){
  const m=new THREE.MeshStandardMaterial({name});edgeFinish(m);const key=m.customProgramCacheKey(),shader=text(m);
  assert.equal(shaders.get(key)??shader,shader,name+' would be drawn with the wear of another material');shaders.set(key,shader);
 }
 assert.equal(shaders.size,Object.keys(EDGE_WEAR).length+1,'one program per kind of wear and one for all others');
});

type Value=number|number[];
/** GLSL works on every part of a vector by itself, and a float beside a vector stands for all its parts. */
const each=(f:(...v:number[])=>number)=>(...v:Value[]):Value=>{
 const [size,...others]=v.flatMap(x=>Array.isArray(x)?[x.length]:[]);assert.ok(others.every(n=>n===size),'GLSL: vectors of different lengths');
 return size?Array.from({length:size},(_,k)=>f(...v.map(x=>Array.isArray(x)?x[k]:x))):f(...v as number[]);
};
const vector=(size:number)=>(...v:Value[])=>{const parts=v.flat();return parts.length===1?Array.from({length:size},()=>parts[0]):parts;};
const clamp=(v:number,low:number,high:number)=>Math.min(Math.max(v,low),high),smoothstep=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const BUILT_IN={abs:each(Math.abs),sign:each(Math.sign),floor:each(Math.floor),min:each(Math.min),max:each(Math.max),clamp:each(clamp),smoothstep:each(smoothstep),mix:each((a,b,t)=>a+(b-a)*t),vec2:vector(2),vec3:vector(3),normalize:(v:number[])=>new THREE.Vector3(...v).normalize().toArray()};
/** Operators with their rank: the higher binds first. */
const OPERATORS=new Map(([['||',1,(a,b)=>a||b],['&&',2,(a,b)=>a&&b],['==',3,(a,b)=>+(a===b)],['!=',3,(a,b)=>+(a!==b)],['<',4,(a,b)=>+(a<b)],['>',4,(a,b)=>+(a>b)],['+',5,(a,b)=>a+b],['-',5,(a,b)=>a-b],['*',6,(a,b)=>a*b],['/',6,(a,b)=>a/b]] as [string,number,(a:number,b:number)=>number][]).map(([sign,rank,f])=>[sign,{rank,apply:each(f)}]));
/** Runs GLSL statements for one pixel. It knows what worn edges are made of, floats, vectors, operators and branches, and as in GLSL a float is never written as a whole number. */
function run(source:string,given:Record<string,unknown>){
 const tokens=source.replace(/\/\/.*/g,'').match(/(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?|\w+|[-+*/=!]=|&&|\|\||\S/g)!,names:Record<string,unknown>={...BUILT_IN,...given};let i=0;
 const fail=(why:string):never=>assert.fail(`GLSL: ${why} in "${tokens.slice(Math.max(0,i-8),i+3).join(' ')}"`),take=(want?:string)=>{const t=tokens[i++];if(!t||want&&t!==want)fail((want??'more')+' expected');return t;};
 const slots=(swizzle:string)=>swizzle.split('').map(c=>'xyzwrgba'.indexOf(c)%4),pick=(v:number[],swizzle:string)=>swizzle.length>1?slots(swizzle).map(k=>v[k]):v[slots(swizzle)[0]];
 const operand=():Value=>{
  const t=take();let v:unknown;
  if(t==='-')return each(a=>-a)(operand());
  if(t==='('){v=value();take(')');}
  else if(/[\d.]/.test(t[0]))v=/[.e]/.test(t)?Number(t):fail(`whole number ${t} for a float`);
  else{
   v=names[t]??fail('unknown name '+t);
   if(tokens[i]==='('){i++;const input=[value()];while(tokens[i]===','){i++;input.push(value());}take(')');v=(v as (...v:Value[])=>Value)(...input);}
  }
  while(tokens[i]==='.'||tokens[i]==='[')if(take()==='.')v=pick(v as number[],take());else{v=(v as unknown[])[Number(take())];take(']');}
  return v as Value;
 };
 const value=(rank=0):Value=>{
  let v=operand();for(let next;(next=OPERATORS.get(tokens[i]))&&next.rank>=rank;){i++;v=next.apply(v,value(next.rank+1));}
  if(rank||tokens[i]!=='?')return v;
  i++;const yes=value();take(':');const no=value();return v?yes:no;
 };
 const statement=(live:boolean)=>{
  if(tokens[i]==='{'){i++;while(tokens[i]!=='}')statement(live);i++;return;}
  if(tokens[i]==='if'){i++;take('(');const yes=!!value();take(')');statement(live&&yes);if(tokens[i]==='else'){i++;statement(live&&!yes);}return;}
  const type=/^float$|^vec(\d)$/.exec(tokens[i]);if(type)i++;
  do{
   const name=take(),swizzle=tokens[i]==='.'&&i++?take():'',sign=take()[0],right=value(),old=names[name] as Value,set=sign==='='?right:OPERATORS.get(sign)!.apply(swizzle?pick(old as number[],swizzle):old,right);
   if(type&&[set].flat().length!==Number(type[1]??1))fail(`${name} is no ${type[0]}`);
   if(type||live)names[name]=swizzle?(old as number[]).map((v,k)=>{const at=slots(swizzle).indexOf(k);return at<0?v:[set].flat()[at];}):set;
  }while(tokens[i]===','&&i++);
  take(';');
 };
 while(i<tokens.length)statement(true);
 return names as Record<string,number[]>;
}
/** One pixel, `size` metres across, at (u, v) of a rectangle that the batch wrote: where it is, which way its face looks, and what the edge finish makes of its colour, roughness and light where the wood is as `scuffed` as told. */
function pixel(name:string,g:THREE.BufferGeometry,first:number,u:number,v:number,size=.0004,scuffed=1){
 const m=new THREE.MeshStandardMaterial({name});edgeFinish(m);const {vertexShader,fragmentShader}=compile(m),added=(source:string,step:string)=>source.split(`#include <${step}>`)[1].split('#include')[0];
 const read=(attribute:string,i:number)=>{const a=g.getAttribute(attribute);return Array.from({length:a.itemSize},(_,c)=>a.getComponent(i,c));},face=read('normal',first).slice(0,3),view=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.5,-.8,.3));
 const corners=[0,1,2,3].map(k=>run(added(vertexShader,'begin_vertex'),{aEdge:read('aEdge',first+k),aBox:read('aBox',first+k),transformed:read('position',first+k)})),share=[(1-u)*(1-v),u*(1-v),(1-u)*v,u*v];
 const between=(varying:string)=>corners[0][varying].map((_,c)=>corners.reduce((sum,corner,k)=>sum+corner[varying][c]*share[k],0)),at=between('vBoxWorld');
 const {diffuseColor,roughnessFactor,normal}=run(['color_fragment','roughnessmap_fragment','normal_fragment_maps'].map(step=>added(fragmentShader,step)).join('\n'),{
  vEdge:between('vEdge'),vBox:corners[0].vBox,vBoxWorld:at,viewMatrix:[0,4,8].map(c=>view.elements.slice(c,c+4)),boxNoise:()=>scuffed,fwidth:()=>[size,size],
  diffuseColor:[.5,.5,.5,1],roughnessFactor:.5,normal:new THREE.Vector3(...face).transformDirection(view).toArray()});
 return {at,face,look:[...diffuseColor,Number(roughnessFactor)],facing:new THREE.Vector3(...normal).transformDirection(view.clone().invert()).toArray()};
}
const alike=(got:number[],want:number[],label:string,within=1e-6)=>assert.ok(got.every((v,k)=>Math.abs(v-want[k])<=within),`${label}: ${got.join()} instead of ${want.join()}`);

void test('an exposed edge wears in the way of its material and turns the light outward, but only close to the edge and seen from close by',()=>{
 const middle=[1,2,3],batch=new StaticBatch();batch.box('m',1,2,3,.5,.4,.3,null);const g=batch.build()[0].geometry;
 for(const [i,name] of [...Object.keys(EDGE_WEAR),'tile'].entries()){
  const first=i%6*4,label=`${name} on face ${i%6}`,plain=pixel(name,g,first,.5,.5),wear=EDGE_WEAR[name];alike(plain.facing,plain.face,label+' is flat in the middle');
  for(const u of [.002,.998])for(const v of [.002,.998]){
   const edge=pixel(name,g,first,u,v),far=pixel(name,g,first,u,v,.1);
   edge.facing.forEach((light,k)=>assert.ok(edge.face[k]?light*edge.face[k]>.4:light*Math.sign(edge.at[k]-middle[k])>.3,`${label}: light at ${edge.at.join()} leans to ${edge.facing.join()}`));
   if(wear)alike(edge.look,[...wear.tone.map((tone,c)=>plain.look[c]*(1+(tone-1)*wear.amount)),1,plain.look[4]+wear.rough*wear.amount],label+' has its own wear',.01);
   alike(pixel(name,g,first,u,v,.0004,0).look,plain.look,label+' wears in patches');alike(far.look,plain.look,label+' does not glitter from afar');alike(far.facing,far.face,label+' is flat from afar');
  }
  for(const u of [.1,.9])for(const v of [.1,.9]){const inside=pixel(name,g,first,u,v);alike(inside.facing,inside.face,label+' is flat three centimetres from the edge');}
 }
});

void test('boards meet in a dark line that is missing where a cell border cuts them, and curved pieces keep their look',()=>{
 // The first half of a 2 m board: a joint at 0 m, a mere cut at 1 m.
 const floor=new StaticBatch(),curved=new StaticBatch();floor.board('m',1,1,0,[0,0],[.25,1],[0,0,.25,2],()=>[0,0]);curved.geometry('m',new THREE.SphereGeometry(1,8,6));
 const g=floor.build()[0].geometry,spot=(x:number,z:number,size?:number)=>pixel('planks',g,0,x/.25,z,size),plain=spot(.125,.5);
 for(const [x,z] of [[.125,.0004],[.0004,.5],[.2496,.5]]){
  const joint=spot(x,z);assert.ok(joint.look[0]<plain.look[0]*.3&&joint.look[4]>plain.look[4]+.2,`a joint at ${x}, ${z}: ${joint.look.join()}`);alike(joint.facing,joint.face,'a joint has no rounded edge');
  assert.ok(spot(x,z,.1).look[0]>plain.look[0]*.9,'it fades from afar');
 }
 for(const z of [.02,.98,.9996])alike(spot(.125,z).look,plain.look,`no line ${z} m along the board`);
 const round=pixel('planks',curved.build()[0].geometry,0,0,0);alike([...round.look,...round.facing],[.5,.5,.5,1,.5,...round.face],'a sphere has no edges',.005);
});

void test('two materials whose hooks differ stay two programs when both get the same finish, even without keys of their own',()=>{
 const [red,blue]=['red','blue'].map(name=>{const m=new THREE.MeshStandardMaterial();if(name==='red')m.onBeforeCompile=s=>{s.fragmentShader+='// red.';};else m.onBeforeCompile=s=>{s.fragmentShader+='// blue.';};composeFinish(m,'lamps',()=>{});return m;});
 assert.notEqual(red.customProgramCacheKey(),blue.customProgramCacheKey());
});

void test('a hook wrapped by hand hides the finishes below it, and still none is written into the shader twice',()=>{
 const m=based('aged');composeFinish(m,'lamps',mark('lamps'));composeFinish(m,'edges',mark('edges'));const own=m.onBeforeCompile;
 m.onBeforeCompile=(shader,r)=>{own.call(m,shader,r);shader.fragmentShader+='\n// by hand.';};
 for(const id of ['lamps','edges','wet'])composeFinish(m,id,mark(id));for(const name of ['aged','lamps','edges','by hand','wet'])assert.equal(times(m,name),1,name);
 assert.equal(text(m),text(m),'and a shader that is built again is the same');
});
