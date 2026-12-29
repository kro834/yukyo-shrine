import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWorld} from '../app/shrine-world.ts';

/** A WebGL 2 context that draws nothing and tells when it is given back. */
function silentContext(){
 const names:string[]=[],code=(name:string)=>names.indexOf(name)+1||names.push(name),limits:Record<string,unknown>={VERSION:'WebGL 2.0',SHADING_LANGUAGE_VERSION:'WebGL GLSL ES 3.00',MAX_SAMPLES:4,SCISSOR_BOX:[0,0,1,1],VIEWPORT:[0,0,1,1]},used={calls:0,givenBack:0};
 const answers:Record<string,(first:never,second:never)=>unknown>={getParameter:(p:number)=>limits[names[p-1]]??4096,getExtension:(name:string)=>name==='EXT_color_buffer_float'?{}:name==='WEBGL_lose_context'?{loseContext(){used.givenBack++;}}:null,getSupportedExtensions:()=>[],getContextAttributes:()=>({}),getShaderPrecisionFormat:()=>({precision:23}),
  getProgramParameter:(_:object,p:number)=>names[p-1].startsWith('ACTIVE')?0:true,getShaderParameter:()=>true,getProgramInfoLog:()=>'',getShaderInfoLog:()=>'',checkFramebufferStatus:()=>code('FRAMEBUFFER_COMPLETE'),getUniformLocation:()=>null,getAttribLocation:()=>-1};
 return {used,gl:new Proxy({},{get:(_,name:string)=>/^[A-Z][A-Z\d_]*$/.test(name)?code(name):(a:never,b:never)=>{used.calls++;return name in answers?answers[name](a,b):name.startsWith('create')?{}:undefined;}})};
}
const paper=new Proxy({},{get:(_,name:string)=>name.endsWith('Gradient')?()=>({addColorStop(){}}):name.endsWith('ImageData')?()=>({data:new Uint8ClampedArray(4)}):()=>{}});
const canvas=(gl:object|null=null)=>({width:300,height:150,style:{},addEventListener(){},removeEventListener(){},getContext:(kind:string)=>kind==='2d'?paper:kind==='webgl2'?gl:null}) as unknown as HTMLCanvasElement;
Object.assign(globalThis,{innerWidth:1280,innerHeight:720,devicePixelRatio:1,document:{addEventListener(){},removeEventListener(){},createElement:()=>canvas(),createElementNS:()=>({addEventListener(){},removeEventListener(){}})}});
const still=async(used:{calls:number})=>{const {calls}=used;await new Promise(r=>setTimeout(r,20));assert.equal(used.calls,calls,'nothing goes on afterwards');};

test('a visitor who leaves while his world is being built gets nothing, and the canvas its context back, once',async()=>{
 const {used,gl}=silentContext();let asked=0;assert.equal(await buildWorld(canvas(gl),{seed:18,stage:'parallel',slice:0,cancelled:()=>++asked>=3}),null);
 assert.equal(asked,3);assert.equal(used.givenBack,1);await still(used);
});

test('a build that breaks off gives its context back wherever it breaks, and says why',async()=>{
 const veil=silentContext();await assert.rejects(buildWorld(canvas(veil.gl),{seed:18,stage:'parallel',slice:0,report:()=>{throw new Error('no veil');}}),/no veil/);assert.equal(veil.used.givenBack,1);await still(veil.used);
 const plan=silentContext();await assert.rejects(buildWorld(canvas(plan.gl),{seed:18,stage:'parallel',slice:0,cancelled:()=>{throw new Error('no answer');}}),/no answer/);assert.equal(plan.used.givenBack,1);
 // The renderer exists, and the empty scene around it fails.
 const stage=silentContext(),ratio=Object.getOwnPropertyDescriptor(globalThis,'devicePixelRatio')!;Object.defineProperty(globalThis,'devicePixelRatio',{configurable:true,get(){throw new Error('no page');}});
 try{await assert.rejects(buildWorld(canvas(stage.gl),{seed:18,stage:'parallel'}),/no page/);}finally{Object.defineProperty(globalThis,'devicePixelRatio',ratio);}
 assert.equal(stage.used.givenBack,1);
});

test('even a bar that breaks at its very last stroke leaves no world behind',async()=>{
 const {used,gl}=silentContext();await assert.rejects(buildWorld(canvas(gl),{seed:18,stage:'parallel',slice:1e9,report:share=>{if(share===1)throw new Error('no veil');}}),/no veil/);
 assert.equal(used.givenBack,1);await still(used);
});
