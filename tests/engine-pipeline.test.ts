import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CALM,framePlan,type FrameView} from '../app/frame-pipeline.ts';
import {airShader,DEPTH,FINISH,GROW,SHRINK,SMOOTH} from '../app/frame-shaders.ts';
import {createEffects,highRange,renderEnemyEcho} from '../app/shrine-effects.ts';
import {lampFieldUniforms} from '../app/lamp-field-finish.ts';
import {gradeColor} from '../app/stage-grade.ts';
import {stageLook,type Rgb} from '../app/stage-look.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';
import type {GraphicsQuality} from '../app/preferences.ts';

const QUALITIES:GraphicsQuality[]=['low','medium','high','ultra'],DEVICES=[false,true].flatMap(mobile=>QUALITIES.map(quality=>({quality,mobile,name:`${quality} on a ${mobile?'phone':'computer'}`})));
const AIR=airShader(null),PASS=new Map([[DEPTH,'depth'],[AIR,'air'],[SMOOTH,'smooth'],[SHRINK,'shrink'],[GROW,'grow'],[FINISH,'finish']]);
type Target=THREE.WebGLRenderTarget|null;
type Draw={pass:string;to:Target;/** Of what is drawn; a texture may be larger. */width:number;height:number;autoClear:boolean;shadows:boolean;autoReset:boolean;layers:number;background:unknown;given:Record<string,unknown>;material?:THREE.RawShaderMaterial};
type View=Omit<FrameView,'echo'>&{reveal?:boolean};

/** The next pass writes over the numbers of the last one, so every note keeps its own copy. */
const copy=(v:unknown)=>v instanceof THREE.Vector2||v instanceof THREE.Vector3||v instanceof THREE.Vector4||v instanceof THREE.Matrix4?v.clone():v;

/** The effects on a renderer that only writes down what it is asked to draw, and in which state. */
function stand(quality:GraphicsQuality,{mobile=false,width=1920,height=1080,maxSamples=4}={}){
 const draws:Draw[]=[],scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(70,16/9,.08,180),paper=new THREE.Color('#123456');let target:Target=null,alpha=.5;
 const note=(pass:string,given:Record<string,unknown>={},material?:THREE.RawShaderMaterial)=>{draws.push({pass,to:target,width:target?.viewport.z??width,height:target?.viewport.w??height,autoClear:renderer.autoClear,shadows:!pass.startsWith('clear')&&renderer.shadowMap.autoUpdate,autoReset:renderer.info.autoReset,layers:camera.layers.mask,background:scene.background,given,material});};
 const renderer={autoClear:true,shadowMap:{autoUpdate:true},info:{autoReset:true},capabilities:{maxSamples},toneMappingExposure:1,
  getDrawingBufferSize:(v:THREE.Vector2)=>v.set(width,height),setRenderTarget(t:Target){target=t;},getClearAlpha:()=>alpha,getClearColor:(c:THREE.Color)=>c.copy(paper),setClearColor(c:THREE.ColorRepresentation,a:number){paper.set(c);alpha=a;},
  clear(){note('clear',{color:paper.getHex(),alpha});},clearDepth(){note('clearDepth');},
  render(o:THREE.Object3D){if(o===scene)return note('scene');const m=(o as THREE.Mesh).material as THREE.RawShaderMaterial;note(PASS.get(m.fragmentShader)??'an unknown pass',Object.fromEntries(Object.entries(m.uniforms).map(([k,u])=>[k,copy(u.value)])),m);}};
 const effects=createEffects(renderer as unknown as THREE.WebGLRenderer,scene,camera,lampFieldUniforms(),mobile);effects.configure(quality);
 const frame=({reveal=false,...view}:View={})=>{draws.length=0;effects.render(reveal,view);return [...draws];};
 return {renderer,scene,camera,effects,draws,pipeline:effects.pipeline,frame,resizeTo(w:number,h:number){width=w;height=h;effects.resize();},state:()=>({target,autoClear:renderer.autoClear,shadows:renderer.shadowMap.autoUpdate,autoReset:renderer.info.autoReset,paper:paper.getHex(),alpha,layers:camera.layers.mask,background:scene.background})};
}
const count=(draws:Draw[])=>{const n:Record<string,number>={};for(const d of draws)n[d.pass]=(n[d.pass]??0)+1;return n;},fullScreen=(draws:Draw[])=>draws.filter(d=>d.material).length;

test('every quality draws the scene once and then only the passes it pays for, the last one onto the page',()=>{
 const air={depth:1,air:1,smooth:2},price:Record<GraphicsQuality,Record<string,number>>={low:{shrink:3,grow:2},medium:{...air,shrink:4,grow:3},high:{...air,shrink:5,grow:4},ultra:{...air,shrink:5,grow:4}};
 for(const {quality,mobile,name} of DEVICES){
  const s=stand(quality,{mobile}),draws=s.frame(),expected={scene:1,...price[quality],...(mobile&&quality==='medium'?{shrink:3,grow:2}:{}),finish:1};
  assert.deepEqual(count(draws),expected,name);assert.equal(fullScreen(draws),mobile&&quality==='medium'?10:{low:6,medium:12,high:14,ultra:14}[quality],name);
  assert.equal(draws[0].pass,'scene');assert.equal(draws[0].to,s.pipeline.main);assert.deepEqual(draws.filter(d=>!d.to),[draws.at(-1)],'nothing but the finished picture reaches the page');assert.equal(draws.at(-1)!.pass,'finish');
  const plan=framePlan(quality,mobile,1920*1080),half=plan.slices||plan.march?3:0;assert.equal(new Set(draws.map(d=>d.to).filter(Boolean)).size,1+half+plan.halo*2-1,'targets of '+name);assert.deepEqual(count(s.frame()),expected,'the second frame costs what the first did');
  const loops=(pass:string)=>draws.find(d=>d.pass===pass)?.material!.defines;assert.deepEqual(loops('air'),half?{SLICES:plan.slices,STEPS:plan.steps,MARCH:plan.march}:undefined,'loops of '+name);
  assert.deepEqual(loops('finish'),{AIR_ON:half?1:0,HALO_ON:1,SOFTEN:plan.samples?0:1},'edges are smoothed in the last pass where nothing else does it, and only there: '+name);
  for(const d of draws)if(d.to)assert.equal(d.to.texture.type,THREE.HalfFloatType,`${d.pass} would cut off everything brighter than white`);
 }
});

test('a slower machine never gets more samples: the size of the page decides, not what the governor leaves of it',()=>{
 for(const [width,height] of [[1920,1080],[2560,1440],[3840,2160]])for(const {quality,mobile,name} of DEVICES){
  const s=stand(quality,{mobile,width,height}),{samples}=s.pipeline.main;let given=0;s.pipeline.main.addEventListener('dispose',()=>given++);
  for(const scale of [.95,.84,.7,.6,1]){s.pipeline.adapt(scale,0);s.frame();assert.equal(s.pipeline.main.samples,samples,`${name} at ${scale}`);}assert.equal(given,0,'nor is a buffer of the whole page built anew in the middle of a slow scene');
 }
});

test('a scene, a pass or the mirror that throws leaves everything as it was, and the next picture is whole',()=>{
 for(const quality of ['low','high'] as const)for(const on of [false,true]){
  const s=stand(quality),backdrop=s.scene.background=new THREE.Color('#102030');s.camera.layers.enable(3);Object.assign(s.renderer,{autoClear:on,shadowMap:{autoUpdate:on},info:{autoReset:on}});
  const before=s.state(),whole=s.frame({reveal:true}),{render,clear}=s.renderer;
  for(let at=0;at<whole.length;at++){
   let n=0;const trip=(work:()=>void)=>{if(n++===at)throw new Error('lost');work();};s.renderer.render=o=>trip(()=>render(o));s.renderer.clear=()=>trip(()=>clear());
   try{s.frame({reveal:true});assert.ok(n<=at);}catch(e){assert.equal((e as Error).message,'lost');}
   assert.deepEqual(s.state(),before,`${quality}, thrown at step ${at}`);assert.equal(s.scene.background,backdrop);
  }
  Object.assign(s.renderer,{render,clear});assert.deepEqual(count(s.frame({reveal:true})),count(whole));
 }
});

test('no picture asks for more samples than its quality, its size and the graphics card allow, and phones ask for none',()=>{
 for(const [width,height] of [[1280,720],[1920,1080],[2560,1440],[3840,2160]])for(const {quality,mobile,name} of DEVICES)for(const maxSamples of [0,2,4,8]){
  const {main}=stand(quality,{mobile,width,height,maxSamples}).pipeline,most=mobile?0:{low:0,medium:2,high:width*height>2400000?2:4,ultra:4}[quality];
  assert.equal(main.samples,Math.min(most,maxSamples),`${name}, ${width} pixels wide, at most ${maxSamples}`);assert.equal(main.samples,Math.min(framePlan(quality,mobile,width*height).samples,maxSamples));
 }
 for(const mobile of [false,true]){const s=stand('low',{mobile});assert.equal(s.pipeline.main.depthTexture,null,'without air the depth buffer need not leave the card');s.effects.configure('high');assert.ok(s.pipeline.main.depthTexture);s.effects.configure('low');assert.equal(s.pipeline.main.depthTexture,null);}
});

test('a machine that cannot keep up first gives up the air and then the glow, and gets both back',()=>{
 for(const {quality,mobile,name} of DEVICES){
  const s=stand(quality,{mobile}),whole=fullScreen(s.frame()),air=count(s.frame()).air?4:0,cost=(tier:number,view:View={})=>{s.pipeline.adapt(.7,tier);s.frame(view);return fullScreen(s.frame(view));};
  assert.equal(cost(1),whole,name);assert.equal(cost(2),whole-air,name);assert.equal(cost(3),1,name);assert.equal(s.frame()[1].given.bloom,0,'no old glow may hang in the picture');assert.equal(cost(3,{mood:{...CALM,menu:1}}),whole-air,'an open menu still blurs the picture behind it');assert.equal(cost(0),whole,name);
  if(air){s.pipeline.adapt(.7,2);const last=s.frame(),empty=last.find(d=>d.pass==='clear');assert.deepEqual(empty?.given,{color:0,alpha:1},'no old air may hang in the picture');assert.equal(empty?.to?.texture,last.at(-1)!.given.air);assert.equal(s.frame().some(d=>d.pass==='clear'),false,'one clearing is enough');s.resizeTo(1000,500);assert.ok(s.frame().some(d=>d.pass==='clear'));}
 }
});

test('a quality chosen on a machine out of breath is built whole: glow and air come back as if it had never been',()=>{
 const s=stand('high'),halo=()=>s.frame().at(-1)!.material!.defines!.HALO_ON;s.pipeline.adapt(.7,3);s.effects.configure('ultra');s.pipeline.adapt(1,0);
 assert.equal(halo(),1);assert.ok(count(s.frame()).grow>0);
 const fresh=stand('ultra').frame(),air=(draws:Draw[])=>draws.find(d=>d.pass==='air')!.material!.defines;assert.deepEqual(air(s.frame()),air(fresh));
});

test('the shadow maps are refreshed once per frame, and not at all when the floor mirror has just done it',()=>{
 for(const {quality,mobile,name} of DEVICES)for(const reveal of [false,true])for(const tier of [0,3]){
  const s=stand(quality,{mobile});s.pipeline.adapt(1,tier);
  assert.deepEqual(s.frame({reveal}).filter(d=>d.shadows).map(d=>d.pass),['scene'],name);assert.equal(s.frame({reveal,shadowsReady:true}).some(d=>d.shadows),false,name);
  s.renderer.shadowMap.autoUpdate=false;assert.equal(s.frame({reveal}).some(d=>d.shadows),false,'shadows that are switched off stay off');
 }
});

test('a frame leaves the renderer, the scene and the camera as it found them',()=>{
 for(const quality of QUALITIES)for(const tier of [0,2,3])for(const reveal of [false,true])for(const on of [false,true]){
  const s=stand(quality),backdrop=s.scene.background=new THREE.Color('#102030');s.camera.layers.enable(3);s.pipeline.adapt(.84,tier);Object.assign(s.renderer,{autoClear:on,shadowMap:{autoUpdate:!on},info:{autoReset:on}});
  const before=s.state(),draws=s.frame({reveal,shadowsReady:on,seconds:3});assert.deepEqual(s.state(),before,`${quality}, tier ${tier}`);assert.equal(s.scene.background,backdrop);assert.ok(draws[0].autoClear,'the scene starts from an empty picture');
  assert.deepEqual(draws.map(d=>d.autoReset),draws.map((_,i)=>on&&!i),'the counters start again with the scene and then add up all the passes');
 }
});

test('the hand mirror draws its figures only when it is held up, over an empty sheet of their own, and leaves the scene pass alone',()=>{
 for(const {quality,mobile,name} of DEVICES)for(const tier of [0,2,3]){
  const s=stand(quality,{mobile}),backdrop=s.scene.background=new THREE.Color('#102030');s.pipeline.adapt(1,tier);s.frame();
  const plain=s.frame(),held=s.frame({reveal:true}),echo=held.filter(d=>d.pass==='scene')[1],sheet=held.filter(d=>d.to===echo?.to);
  assert.equal(count(plain).scene,1,name);assert.equal(count(held).scene,2,name);assert.deepEqual(held[0],plain[0],'the scene pass must not notice the mirror');assert.equal(held[0].background,backdrop);
  assert.deepEqual([echo.layers,echo.background,echo.autoClear],[2,null,false],'only what the mirror shows');assert.deepEqual(sheet.map(d=>d.pass),['clear','clearDepth','scene']);assert.equal(sheet[0].given.alpha,0);assert.notEqual(echo.to,s.pipeline.main);
  assert.deepEqual(held.filter(d=>d.material).map(d=>[d.pass,d.to]),plain.filter(d=>d.material).map(d=>[d.pass,d.to]),'nothing else changes');
  const outline=(d:Draw)=>(d.given.outline as THREE.Vector2).x;s.frame({reveal:true});assert.equal(outline(s.frame({reveal:true}).at(-1)!),1);assert.equal(held.at(-1)!.given.echo,echo.to!.texture);assert.equal(outline(s.frame().at(-1)!),0,'no outline stays behind when the mirror is lowered');
 }
});

test('no pass reads the picture it is drawing or one that this frame has not drawn, and each is given every value its shader asks for',()=>{
 const kinds:Record<string,(v:unknown)=>boolean>={float:v=>Number.isFinite(v),vec2:v=>v instanceof THREE.Vector2,ivec2:v=>v instanceof THREE.Vector2,vec3:v=>v instanceof THREE.Vector3,vec4:v=>v instanceof THREE.Vector4,mat4:v=>v instanceof THREE.Matrix4,sampler2D:v=>v instanceof THREE.Texture,sampler2DArray:v=>v instanceof THREE.DataArrayTexture};
 for(const {quality,mobile,name} of DEVICES)for(const tier of [0,2]){
  const s=stand(quality,{mobile});s.pipeline.torch=new THREE.SpotLight();s.pipeline.adapt(.84,tier);const draws=s.frame({reveal:true}),targets=new Set(draws.map(d=>d.to).filter(t=>t!==null)),owner=(t:unknown)=>[...targets].find(o=>o.texture===t||o.depthTexture===t),drawn=new Set<Target>();
  for(const d of draws){
   if(d.material){
    const asked=[...d.material.fragmentShader.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/uniform (\w+) ([\w,]+);/g)].flatMap(([,type,names])=>names.split(',').map(n=>[type,n]));assert.ok(asked.length>1);
    const unused=[...(d.material.defines?.AIR_ON===0?['air','near','device']:[]),...(tier===2?['near']:[])];
    for(const [type,n] of asked){
     assert.ok(kinds[type]?.(d.given[n]),`${d.pass} asks for ${type} ${n} on ${name}`);if(type!=='sampler2D'||unused.includes(n))continue;
     const source=owner(d.given[n]);assert.ok(source&&drawn.has(source),`${d.pass} reads ${n} before it is drawn on ${name}`);assert.notEqual(source,d.to,`${d.pass} reads its own target through ${n}`);
    }
   }
   drawn.add(d.to);
  }
 }
});

test('a smaller scale shrinks every drawn picture but never the page, and the window can change size at any time',()=>{
 for(const {quality,mobile,name} of DEVICES){
  const s=stand(quality,{mobile}),held={reveal:true},full=s.frame(held),main=()=>[s.pipeline.main.viewport.z,s.pipeline.main.viewport.w];assert.deepEqual(main(),[1920,1080]);
  s.pipeline.adapt(.7,0);const small=s.frame(held);assert.deepEqual(main(),[1344,756]);assert.equal(small.at(-1)!.to,null);assert.equal(small.at(-1)!.width,1920);assert.ok((small.at(-1)!.given.sharpen as number)>(full.at(-1)!.given.sharpen as number),'an enlarged picture needs more crispness');small.slice(0,-1).forEach((d,i)=>assert.ok(d.width<=Math.ceil(full[i].width*.7)+1,`${d.pass} of ${name}`));
  s.resizeTo(1000,500);assert.deepEqual(main(),[700,350]);s.pipeline.adapt(1,0);assert.deepEqual(main(),[1000,500]);s.resizeTo(1,1);assert.deepEqual(count(s.frame(held)),count(full),'even a window of one pixel');for(const d of s.frame(held))assert.ok(!d.to||d.width===1&&d.height===1&&d.to.width===1&&d.to.height===1,d.pass+' keeps the size of an earlier window');
 }
});

test('brightness, place and mood reach the picture, stopped time holds the film grain still, and the grain can be switched off',()=>{
 const s=stand('high'),last=(view:View={})=>s.frame(view).at(-1)!.given,exposure=()=>last().exposure as number,plain=exposure();
 assert.ok(plain>0);s.renderer.toneMappingExposure=2;assert.ok(Math.abs(exposure()-2*plain)<1e-9);s.renderer.toneMappingExposure=1;
 assert.ok(Math.abs((last({mood:{...CALM,exposure:3}}).exposure as number)-3*plain)<1e-9);s.pipeline.look.exposure*=2;assert.ok(Math.abs(exposure()-2*plain)<1e-9);
 const felt=last({mood:{...CALM,sat:.4,edge:[.5,.1,.1,.7],ripple:.3,menu:.6}});assert.deepEqual([felt.saturation,(felt.edge as THREE.Vector4).toArray(),felt.ripple,felt.menu],[.4,[.5,.1,.1,.7],.3,.6]);
 assert.equal(last({seconds:5}).time,5);assert.equal(last({seconds:6,mood:{...CALM,frozen:true}}).time,5);assert.equal(last({seconds:7}).time,7);assert.ok((last({seconds:1e6}).time as number)<=64,'large times would coarsen the grain');
 assert.ok((last().grain as number)>0);s.pipeline.film=false;assert.equal(last().grain,0);
 Object.assign(s.pipeline.look,{haze:.002,extinction:.05,contact:.6});const air=s.frame().find(d=>d.pass==='air')!.given;assert.deepEqual([(air.haze as THREE.Vector2).toArray(),(air.contact as THREE.Vector4).x],[[.002,.05],.6]);
 const torch=s.pipeline.torch=new THREE.SpotLight('white',90),beam=()=>(s.frame().find(d=>d.pass==='air')!.given.torchFrom as THREE.Vector4).w;assert.ok(beam()>0);torch.intensity=0;assert.equal(beam(),0,'no beam in the air while the flashlight is off');
});

/** A device whose card cannot draw in high range gets the scene straight on the page, and the mirror's figures over it. */
test('the hand mirror also leaves no trace where it draws straight over the scene, and either kind of high range will do for the effects',()=>{
 for(const on of [false,true]){
  const s=stand('high'),backdrop=s.scene.background=new THREE.Color('#102030');s.camera.layers.enable(3);s.renderer.autoClear=s.renderer.shadowMap.autoUpdate=on;const before=s.state();s.draws.length=0;
  renderEnemyEcho(s.renderer as unknown as THREE.WebGLRenderer,s.scene,s.camera);assert.deepEqual(s.state(),before);assert.equal(s.scene.background,backdrop);
  assert.deepEqual(s.draws.map(d=>[d.pass,d.to]),[['clearDepth',null],['scene',null]]);const {layers,background,autoClear,shadows}=s.draws[1];assert.deepEqual([layers,background,autoClear,shadows],[2,null,false,false]);
 }
 const draws=(...can:string[])=>!!highRange({extensions:{has:(name:string)=>can.includes(name)}} as unknown as THREE.WebGLRenderer);
 assert.ok(draws('EXT_color_buffer_float'));assert.ok(draws('EXT_color_buffer_half_float'));assert.equal(draws('OES_texture_float_linear'),false);assert.equal(!!highRange({} as THREE.WebGLRenderer),false);
});

test('every pass knows the true size of the pictures it works with, in windows of any shape',()=>{
 for(const {quality,mobile,name} of DEVICES)for(const [width,height] of [[1920,1080],[1367,767],[391,845]])for(const scale of [1,.84]){
  const s=stand(quality,{mobile,width,height});s.camera.aspect=width/height;s.pipeline.adapt(scale,0);const draws=s.frame({reveal:true}),{main}=s.pipeline,sizeOf=(t:unknown)=>{const {to}=draws.find(d=>d.to?.texture===t)!;return new THREE.Vector2(to!.width,to!.height);},of=(pass:string)=>draws.filter(d=>d.pass===pass);
  for(const d of [...of('shrink'),...of('grow')])assert.ok((d.given.texel as THREE.Vector2).multiply(sizeOf(d.given.source)).distanceTo(new THREE.Vector2(1,1))<1e-9,`${d.pass} measures its source wrongly on ${name}`);
  for(const d of of('air'))assert.deepEqual((d.given.size as THREE.Vector2).toArray(),[d.width,d.height]);
  for(const d of [...of('air'),...of('shrink')]){const from=draws.find(o=>o.to?.texture===(d.pass==='air'?main.texture:d.given.source))!;assert.ok(d.width*2>=from.width&&d.height*2>=from.height,`${d.pass} leaves out the edge of the picture`);}
  assert.deepEqual(of('shrink').map(d=>!!d.given.calm),of('shrink').map(d=>d.given.source===main.texture),'single hot pixels exist only in the picture of the scene');
  assert.deepEqual(of('smooth').map(d=>(d.given.way as THREE.Vector2).toArray()).sort(),of('air').length?[[0,1],[1,0]]:[],'smoothed once along each side');
  const {given}=draws.at(-1)!,{width:w,height:h}=draws.find(d=>d.to?.texture===given.echo)!,{y}=given.outline as THREE.Vector2;assert.ok(Math.abs(y*h-1)<1e-9&&Math.abs(y/(given.aspect as number)*w-1)<.01,'an outline is as wide as it is high');
 }
});

type Value=number|number[];
/** Works out a shader's own formulas without a graphics card: functions that only declare, calculate and return. */
function formulas(source:string,given:Record<string,Value>){
 const each=(f:(...x:number[])=>number)=>(...v:Value[]):Value=>{const wide=v.find(x=>Array.isArray(x)) as number[]|undefined;return wide?wide.map((_,i)=>f(...v.map(x=>Array.isArray(x)?x[i]:x))):f(...v as number[]);};
 const vector=(n:number)=>(...v:Value[]):Value=>{const all=v.flat();return all.length>1?all:Array(n).fill(all[0]);},ramp=(t:number)=>t*t*(3-2*t);
 const known:Record<string,(...v:Value[])=>Value>={vec2:vector(2),vec3:vector(3),vec4:vector(4),mat3:vector(9),min:each(Math.min),max:each(Math.max),pow:each(Math.pow),log2:each(Math.log2),clamp:each(THREE.MathUtils.clamp),mix:each((a,b,t)=>a+(b-a)*t),
  step:each((edge,x)=>x<edge?0:1),smoothstep:each((a,b,x)=>ramp(THREE.MathUtils.clamp((x-a)/(b-a),0,1))),dot:(a,b)=>(a as number[]).reduce((n,x,i)=>n+x*(b as number[])[i],0)};
 const times=(a:Value,b:Value)=>Array.isArray(a)&&Array.isArray(b)&&a.length===9?b.map((_,r)=>b.reduce((n,x,c)=>n+a[c*3+r]*x,0)):each((x,y)=>x*y)(a,b);
 const run=(text:string,seen:Record<string,Value>):Value=>{
  const words=text.match(/(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?|\w+|\S/g)!;let i=0;
  const list=()=>{const v:Value[]=[];i++;while(words[i]!==')'){v.push(sum());if(words[i]===',')i++;}i++;return v;};
  const atom=():Value=>{
   const word=words[i];let v:Value|undefined;if(word==='(')v=list()[0];else{i++;v=word==='-'?each(x=>-x)(atom()):/^[\d.]/.test(word)?parseFloat(word):words[i]==='('?call(word,...list()):seen[word];}
   if(v===undefined)assert.fail(`this test cannot work out "${words.slice(Math.max(0,i-6),i+6).join(' ')}"`);
   while(words[i]==='.'){const parts=[...words[i+1]].map(c=>(v as number[])['xyzwrgba'.indexOf(c)%4]);v=parts.length>1?parts:parts[0];i+=2;}return v;
  };
  const product=()=>{let v=atom();while('*/'.includes(words[i]))v=(words[i++]==='*'?times:each((a,b)=>a/b))(v,atom());return v;},sum=()=>{let v=product();while('+-'.includes(words[i]))v=each(words[i++]==='+'?(a,b)=>a+b:(a,b)=>a-b)(v,product());return v;};
  for(;;){
   if(words[i]==='return'){i++;return sum();}while(/^(const|float|vec\d|mat3)$/.test(words[i]))i++;
   do{const name=words[i++];assert.equal(words[i++],'=',`this test cannot work out what happens to ${name}`);seen[name]=sum();}while(words[i]===','&&++i);if(++i>=words.length)return 0;
  }
 };
 const call=(name:string,...args:Value[]):Value=>{
  if(name in known)return known[name](...args);const [,names,body]=source.match(new RegExp(`^\\w+ ${name}\\(([^)]*)\\)\\{([^{}]*)\\}`,'m'))??assert.fail('the shader has no plain function '+name);
  return run(body,{...given,...Object.fromEntries(names.split(',').map((n,k)=>[n.split(' ').at(-1)!,args[k]]))});
 };
 source=source.replace(/\/\/.*|\/\*[\s\S]*?\*\//g,'');given={...given};const constants=source.match(/^const [^;]+;/m);if(constants)run(constants[0],given);return call;
}

test('the air hangs where the camera sees it, and the beam in it starts and points where the flashlight does',()=>{
 for(const quality of ['medium','high','ultra'] as const)for(const zoom of [1,1.4]){
  const s=stand(quality),{camera}=s,torch=s.pipeline.torch=new THREE.SpotLight('white',90,30,.6);camera.updateMatrixWorld();s.frame();
  camera.position.set(12,1.7,-30);camera.rotation.set(-.2,2.1,0,'YXZ');camera.zoom=zoom;camera.aspect=1.5;camera.updateProjectionMatrix();camera.updateMatrixWorld();torch.position.set(12.2,1.5,-30.1);torch.target.position.set(4,1,-25);
  const given=s.frame().find(d=>d.pass==='air')!.given,shader=formulas(AIR,{lens:(given.lens as THREE.Vector4).toArray()}),turn=new THREE.Matrix3().setFromMatrix4(given.cameraWorld as THREE.Matrix4);
  for(const [x,y,z] of [[0,0,-2],[.6,.3,-1],[3,-1,-9],[-9,4,-40]]){
   const point=camera.localToWorld(new THREE.Vector3(x,y,z)),drawn=point.clone().project(camera).multiplyScalar(.5).addScalar(.5),metres=shader('metres',drawn.z) as number;assert.ok(Math.abs(metres+z)<1e-6*z*z,`${-z} m away becomes ${metres} m`);
   const found=new THREE.Vector3(...shader('place',[drawn.x,drawn.y],metres) as Rgb).applyMatrix3(turn).add(given.eye as THREE.Vector3);assert.ok(found.distanceTo(point)<1e-5*z*z,`the air at ${point.toArray()} is drawn at ${found.toArray()}`);
  }
  const from=given.torchFrom as THREE.Vector4,way=given.torchWay as THREE.Vector4;if(!framePlan(quality,false,1).cone){assert.equal(from.w,0,'no beam in the air of '+quality);continue;}
  assert.deepEqual([from.x,from.y,from.z],torch.position.toArray());
  assert.ok(new THREE.Vector3(way.x,way.y,way.z).distanceTo(torch.target.position.clone().sub(torch.position).normalize())<1e-9,'the beam points where the flashlight does');assert.ok(Math.abs(Math.acos(way.w)-torch.angle)<1e-9,'and is as wide');
 }
});

test('the picture is developed by the very formula with which the grades are measured, in every stage and every mood',()=>{
 const s=stand('high'),setting=1.012,felt={...CALM,exposure:1.3,wb:[.8,.97,1.13] as Rgb,vignette:.2};s.renderer.toneMappingExposure=setting;
 const colours:Rgb[]=[[0,0,0],[.002,.001,.0005],[.01,.02,.04],[.06,.04,.02],[.18,.18,.18],[.5,.3,.1],[.05,.2,.6],[1,0,0],[0,0,1],[3,1.5,.6],[30,20,10]];
 for(const id of Object.keys(STAGES) as StageId[])for(const mood of [CALM,felt]){
  const grade=Object.assign(s.pipeline.look,stageLook(id)),{given}=s.frame({mood}).at(-1)!,numbers=Object.fromEntries(Object.entries(given).filter(([,v])=>typeof v==='number'||v instanceof THREE.Vector3||v instanceof THREE.Vector4).map(([k,v])=>[k,typeof v==='number'?v:(v as THREE.Vector3).toArray()]));
  const shader=formulas(FINISH,numbers),balance=numbers.balance as number[];assert.ok(Math.abs((given.tone as THREE.Vector4).w-grade.vignette-mood.vignette)<1e-9,'the corners of '+id);
  for(const c of colours){
   const shown=new THREE.Color(...shader('develop',c.map((v,i)=>v*balance[i]*(numbers.exposure as number))) as Rgb).convertLinearToSRGB().toArray().map(v=>v*255),measured=gradeColor(c.map((v,i)=>v*mood.wb[i]*mood.exposure) as Rgb,setting,grade);
   assert.ok(shown.every((v,i)=>Math.abs(v-measured[i])<.05),`${c.join('/')} in ${id} is shown as ${shown.map(v=>v.toFixed(1)).join('/')} and measured as ${measured.map(v=>v.toFixed(1)).join('/')}`);
  }
 }
});

/** A WebGL 2 context that draws nothing but writes down every call. */
function silentContext(){
 const names:string[]=[],calls:string[]=[],code=(name:string)=>names.indexOf(name)+1||names.push(name),limits:Record<string,unknown>={VERSION:'WebGL 2.0',SHADING_LANGUAGE_VERSION:'WebGL GLSL ES 3.00',MAX_SAMPLES:4,SCISSOR_BOX:[0,0,1,1],VIEWPORT:[0,0,1,1]};
 const answers:Record<string,(first:never,second:never)=>unknown>={getParameter:(p:number)=>limits[names[p-1]]??4096,getExtension:(name:string)=>name==='EXT_color_buffer_float'?{}:null,getSupportedExtensions:()=>[],getContextAttributes:()=>({}),getShaderPrecisionFormat:()=>({precision:23}),
  getProgramParameter:(_:object,p:number)=>names[p-1].startsWith('ACTIVE')?0:true,getShaderParameter:()=>true,getProgramInfoLog:()=>'',getShaderInfoLog:()=>'',checkFramebufferStatus:()=>code('FRAMEBUFFER_COMPLETE'),getUniformLocation:()=>null,getAttribLocation:()=>-1};
 const gl=new Proxy({},{get:(_,name:string)=>/^[A-Z][A-Z\d_]*$/.test(name)?code(name):(a:never,b:never)=>{calls.push(name);return name in answers?answers[name](a,b):name.startsWith('create')?{}:undefined;}});
 return {calls,canvas:{style:{},addEventListener(){},removeEventListener(){},getContext:(kind:string)=>kind==='webgl2'?gl:null} as unknown as HTMLCanvasElement};
}

test('after the warm-up no shader is built during play, and a frame draws the shadows once and the unseen figure only in the mirror',()=>{
 for(const mobile of [false,true]){
  const {calls,canvas}=silentContext(),renderer=new THREE.WebGLRenderer({canvas,antialias:false}),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(70,16/9,.08,180),effects=createEffects(renderer,scene,camera,lampFieldUniforms(),mobile);
  renderer.setSize(1280,720,false);renderer.shadowMap.enabled=true;camera.position.z=6;
  const box=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial()),unseen=new THREE.Mesh(box.geometry,new THREE.MeshBasicMaterial()),torch=new THREE.SpotLight('white',50,30);box.castShadow=box.receiveShadow=torch.castShadow=true;torch.position.set(2,3,6);unseen.layers.set(1);scene.add(box,unseen,torch,torch.target);effects.pipeline.torch=torch;
  const during=(work:()=>void,name:RegExp)=>{const from=calls.length;work();return calls.slice(from).filter(c=>name.test(c)).length;};
  effects.configure('medium');effects.render();effects.configure('ultra');assert.ok(during(()=>effects.render(),/^linkProgram$/)>0,'the loops of a new quality must reach the shader even if nobody warms it up');
  for(const quality of ['low','ultra','medium','high','low'] as const){
   box.visible=unseen.visible=false;effects.configure(quality);effects.pipeline.warm();assert.ok(calls.includes('linkProgram'));
   assert.equal(during(()=>effects.render(true),/^linkProgram$/),0,quality+': the warm-up must build every pass');box.visible=unseen.visible=true;effects.render(true);
   const passes={low:6,medium:mobile?10:12,high:14,ultra:14}[quality],air=quality==='low'?0:4;
   assert.equal(during(()=>{for(const tier of [0,1,2,3])for(const scale of [1,.84,.7])for(const reveal of [false,true])for(const mood of [CALM,{...CALM,menu:1,frozen:true,ripple:.5,edge:[1,0,0,1] as [number,number,number,number]}]){effects.pipeline.adapt(scale,tier);effects.render(reveal,{seconds:tier,mood,shadowsReady:reveal});}},/^linkProgram$/),0,`${quality}: a shader built during play stops the game`);
   effects.pipeline.adapt(1,0);const drawn=(reveal:boolean,shadowsReady=false)=>during(()=>effects.render(reveal,{shadowsReady}),/^draw(Arrays|Elements)$/);
   assert.equal(drawn(false),2+passes,quality+': the box, its shadow and the full-screen passes');assert.equal(drawn(true),3+passes,'the figure appears only in the mirror');assert.equal(drawn(true,true),2+passes);effects.pipeline.adapt(1,2);effects.render();assert.equal(drawn(false),2+passes-air);
  }
  effects.dispose();
 }
});
