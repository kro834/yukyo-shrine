import * as THREE from 'three';
import {COVER,DEPTH,FINISH,GROW,SHRINK,SMOOTH,airShader} from './frame-shaders.ts';
import type {LampFieldUniforms} from './lamp-field-finish.ts';
import type {GraphicsQuality} from './preferences.ts';
import {stageLook,type StageLook} from './stage-look.ts';
import type {MoodOutput} from './screen-mood.ts';
import {sparesTag} from './surface-tag.ts';

/** How much more light a tagged lamp sends into the wide halos than its surface holds: a lamp's glare is far stronger
 * than the paint that stands for it, which must stay readable up close. */
const LAMP_LIFT=12;

/** What each quality pays for. One scene pass serves them all; everything after it reads that pass's depth. */
export type FramePlan={samples:number;slices:number;steps:number;march:number;halo:number;/** Whether the flashlight shows in the air. */cone:boolean;soften:boolean};
export function framePlan(quality:GraphicsQuality,mobile:boolean,pixels:number):FramePlan{
 if(quality==='low')return {samples:0,slices:0,steps:0,march:0,halo:3,cone:false,soften:true};
 if(quality==='medium')return {samples:mobile?0:2,slices:1,steps:mobile?2:3,march:mobile?4:6,halo:mobile?3:4,cone:false,soften:mobile};
 const ultra=quality==='ultra';
 return {samples:mobile?0:ultra||pixels<=2400000?4:2,slices:ultra?3:2,steps:ultra?4:3,march:ultra?12:9,halo:5,cone:true,soften:mobile};
}
/** Nothing in particular is felt. */
export const CALM:MoodOutput={exposure:1,wb:[1,1,1],sat:1,vignette:0,edge:[0,0,0,0],ripple:0,menu:0,frozen:false};
const triangle=()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));return g;};
const target=(type:THREE.TextureDataType,format:THREE.PixelFormat,filter:THREE.MagnificationTextureFilter,depthBuffer=false)=>new THREE.WebGLRenderTarget(1,1,{type,format,minFilter:filter,magFilter:filter,depthBuffer,stencilBuffer:false,generateMipmaps:false});
export type FrameView={seconds?:number;/** An earlier pass of this frame has already refreshed the shadow maps. */shadowsReady?:boolean;mood?:MoodOutput;/** Draws what only the mirror shows into the bound target. */echo?:()=>void};

/** Draws the scene once in high range, then derives contact shading, lamp-lit air and lens glow from it, and develops
 * the picture in a single full-resolution pass. */
export class FramePipeline{
 readonly main=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType),generateMipmaps:false});
 /** Everything that depends on the place. */readonly look:StageLook=stageLook('shrine');
 /** Film grain is a matter of taste. */film=true;
 /** Parts that a report about load leaves out. */readonly skip={air:false,glow:false};
 /** The flashlight, so that its beam shows in the air. */torch?:THREE.SpotLight;
 private readonly depthTexture=this.main.depthTexture;private readonly way=new THREE.Vector3();private readonly used=new Map<THREE.WebGLRenderTarget,[number,number]>();
 private readonly near=target(THREE.HalfFloatType,THREE.RedFormat,THREE.NearestFilter);
 private readonly air=target(THREE.HalfFloatType,THREE.RGBAFormat,THREE.LinearFilter);private readonly swap=target(THREE.HalfFloatType,THREE.RGBAFormat,THREE.LinearFilter);
 private readonly echo=target(THREE.UnsignedByteType,THREE.RGBAFormat,THREE.LinearFilter,true);
 private readonly down:THREE.WebGLRenderTarget[]=[];private readonly up:THREE.WebGLRenderTarget[]=[];
 private readonly quad=new THREE.Mesh(triangle());private readonly view=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
 private readonly materials:THREE.RawShaderMaterial[]=[];
 private readonly depth:THREE.RawShaderMaterial;private readonly airy:THREE.RawShaderMaterial;private readonly smooth:THREE.RawShaderMaterial;private readonly shrink:THREE.RawShaderMaterial;private readonly grow:THREE.RawShaderMaterial;private readonly finish:THREE.RawShaderMaterial;
 private plan:FramePlan={samples:0,slices:0,steps:0,march:0,halo:0,cone:false,soften:false};private quality:GraphicsQuality='medium';private scale=1;private tier=0;private airCleared=false;
 private readonly size=new THREE.Vector2();private readonly clearColor=new THREE.Color();
 private renderer:THREE.WebGLRenderer;private scene:THREE.Scene;private camera:THREE.PerspectiveCamera;private mobile:boolean;
 constructor(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.PerspectiveCamera,lamps:LampFieldUniforms,mobile=false,lift:number|null=null){
  this.renderer=renderer;this.scene=scene;this.camera=camera;this.mobile=mobile;this.quad.frustumCulled=false;
  const lens={value:new THREE.Vector4()},device={value:this.depthTexture},near={value:this.near.texture},v2=()=>({value:new THREE.Vector2()}),v3=(x=0,y=x,z=x)=>({value:new THREE.Vector3(x,y,z)}),v4=()=>({value:new THREE.Vector4()}),i2=()=>({value:new THREE.Vector2(1,1)}),f=(value=0)=>({value});
  const make=(fragmentShader:string,uniforms:Record<string,THREE.IUniform>,defines:Record<string,number>={})=>{const m=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:COVER,fragmentShader,uniforms:{lens,...uniforms},defines,depthTest:false,depthWrite:false});this.materials.push(m);return m;};
  this.depth=make(DEPTH,{device,span:i2()});
  this.airy=make(airShader(lift),{device,near,span:i2(),nearPane:v4(),size:v2(),cameraWorld:{value:new THREE.Matrix4()},eye:v3(),lampField:lamps.lampField,lampTint:lamps.lampTint,lampGrid:lamps.lampGrid,lampMix:lamps.lampMix,lampTone:lamps.lampTone,torchFrom:v4(),torchWay:{value:new THREE.Vector4(0,0,-1,1)},haze:v2(),contact:v4()},{SLICES:0,STEPS:1,MARCH:0});
  this.smooth=make(SMOOTH,{source:{value:null},near,span:i2(),way:v2()});
  this.shrink=make(SHRINK,{source:{value:null},texel:v2(),pane:v4(),calm:f(),lift:f()});
  this.grow=make(GROW,{source:{value:null},base:{value:null},texel:v2(),pane:v4(),basePane:v4(),spread:f(.6)});
  this.finish=make(FINISH,{picture:{value:this.main.texture},air:{value:this.air.texture},near,device,halo:{value:null},echo:{value:this.echo.texture},span:i2(),nearSpan:i2(),picturePane:v4(),haloPane:v4(),echoPane:v4(),bloom:f(),time:f(),grain:f(),exposure:f(1),saturation:f(1),menu:f(),ripple:f(),aspect:f(1),sharpen:f(),balance:v3(1),shadowTint:v3(),highTint:v3(),tone:v4(),edge:v4(),outline:v2()},{AIR_ON:0,HALO_ON:0,SOFTEN:0});
  // A frame may be asked for before the quality is known.
  this.fit();
 }
 configure(quality:GraphicsQuality){this.quality=quality;this.spare();this.resize();}
 /** Glows and halos of the scene must not pass for lamps. Figures and signs may join after the first configure, so the
  * warm-up looks once more; it changes no shader. */
 private spare(){this.scene.traverse(o=>{const m=(o as THREE.Mesh).material;if(Array.isArray(m))m.forEach(sparesTag);else if(m)sparesTag(m);});}
 /** Follows the frame rate: `scale` shrinks the drawn picture, never the page nor a texture; from `tier` 2 the air
  * goes, from 3 the glow. */
 adapt(scale:number,tier:number){this.scale=Math.min(1,Math.max(.1,scale));this.tier=tier;this.fit();}
 resize(){
  const {x:w,y:h}=this.renderer.getDrawingBufferSize(this.size),plan=this.plan=framePlan(this.quality,this.mobile,w*h),samples=Math.min(plan.samples,this.renderer.capabilities.maxSamples??0),airy=plan.slices>0||plan.march>0;
  // Only the air reads depth; without it the depth buffer never has to leave the graphics card's tiles.
  const depthTexture=airy?this.depthTexture:null,part=(t:THREE.WebGLRenderTarget,by:number)=>t.setSize(Math.max(1,Math.ceil(w/by)),Math.max(1,Math.ceil(h/by)));
  if(this.main.samples!==samples||this.main.depthTexture!==depthTexture){this.main.dispose();this.main.samples=samples;this.main.depthTexture=depthTexture;}
  part(this.main,1);part(this.echo,2);for(const t of [this.near,this.air,this.swap])if(airy)part(t,2);else t.setSize(1,1);
  while(this.down.length>plan.halo){for(const t of [this.down.pop()!,this.up.pop()!]){t.dispose();this.used.delete(t);}}
  while(this.down.length<plan.halo){this.down.push(target(THREE.HalfFloatType,THREE.RGBAFormat,THREE.LinearFilter));this.up.push(target(THREE.HalfFloatType,THREE.RGBAFormat,THREE.LinearFilter));}
  for(const chain of [this.down,this.up])chain.forEach((t,i)=>part(t,2**(i+1)));
  const define=(m:THREE.RawShaderMaterial,values:Record<string,number>)=>{for(const k in values)if(m.defines![k]!==values[k]){m.defines![k]=values[k];m.needsUpdate=true;}};
  define(this.airy,{SLICES:plan.slices,STEPS:Math.max(1,plan.steps),MARCH:plan.march});define(this.finish,{AIR_ON:airy?1:0,HALO_ON:plan.halo?1:0,SOFTEN:plan.soften?1:0});
  this.fit();
 }
 /** Decides which part of every target is drawn into. */
 private fit(){
  const w=Math.max(1,Math.round(this.main.width*this.scale)),h=Math.max(1,Math.round(this.main.height*this.scale));this.airCleared=false;
  const part=(t:THREE.WebGLRenderTarget,by:number)=>{const a=Math.min(t.width,Math.max(1,Math.ceil(w/by))),b=Math.min(t.height,Math.max(1,Math.ceil(h/by)));t.viewport.set(0,0,a,b);this.used.set(t,[a,b]);};
  part(this.main,1);for(const t of [this.near,this.air,this.swap,this.echo])part(t,2);for(const chain of [this.down,this.up])chain.forEach((t,i)=>part(t,2**(i+1)));
  const span=(m:THREE.RawShaderMaterial,name:string,t:THREE.WebGLRenderTarget)=>(m.uniforms[name].value as THREE.Vector2).set(...this.used.get(t)!);
  for(const m of [this.depth,this.airy,this.finish])span(m,'span',this.main);span(this.smooth,'span',this.air);span(this.finish,'nearSpan',this.near);span(this.airy,'size',this.air);
  this.pane(this.airy,'nearPane',this.near);this.pane(this.finish,'picturePane',this.main);this.pane(this.finish,'echoPane',this.echo);
 }
 private pane(m:THREE.RawShaderMaterial,name:string,t:THREE.WebGLRenderTarget){const [w,h]=this.used.get(t)!;(m.uniforms[name].value as THREE.Vector4).set(w/t.width,h/t.height,(w-.5)/t.width,(h-.5)/t.height);}
 private draw(material:THREE.RawShaderMaterial,to:THREE.WebGLRenderTarget|null){this.quad.material=material;this.renderer.setRenderTarget(to);this.renderer.render(this.quad,this.view);}
 private clear(to:THREE.WebGLRenderTarget,alpha:number){const r=this.renderer,a=r.getClearAlpha();r.getClearColor(this.clearColor);r.setRenderTarget(to);r.setClearColor(0,alpha);try{r.clear();}finally{r.setClearColor(this.clearColor,a);}}
 /** One picture. A scene that cannot be drawn, whatever the reason, leaves the renderer as it was: somebody else may use it next. */
 render(view:FrameView={}){
  const {renderer}=this,autoClear=renderer.autoClear,shadows=renderer.shadowMap.autoUpdate,calls=renderer.info.autoReset;
  try{this.develop(view);}finally{renderer.setRenderTarget(null);renderer.autoClear=autoClear;renderer.shadowMap.autoUpdate=shadows;renderer.info.autoReset=calls;}
 }
 private develop({seconds=0,shadowsReady=false,mood=CALM,echo}:FrameView){
  const {renderer,camera,plan,look}=this,shadows=renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate=shadows&&!shadowsReady;renderer.autoClear=true;renderer.setRenderTarget(this.main);renderer.render(this.scene,camera);renderer.info.autoReset=false;
  if(echo){this.clear(this.echo,0);echo();}
  renderer.shadowMap.autoUpdate=false;renderer.autoClear=false;
  const half=Math.tan(camera.fov*Math.PI/360)/camera.zoom;(this.depth.uniforms.lens.value as THREE.Vector4).set(half*camera.aspect,half,camera.near,camera.far);
  if(plan.slices||plan.march){
   if(this.tier>=2||this.skip.air){if(!this.airCleared){this.clear(this.air,1);this.airCleared=true;}}
   else{
    this.airCleared=false;const u=this.airy.uniforms;(u.cameraWorld.value as THREE.Matrix4).copy(camera.matrixWorld);(u.eye.value as THREE.Vector3).setFromMatrixPosition(camera.matrixWorld);
    (u.haze.value as THREE.Vector2).set(look.haze,look.extinction);(u.contact.value as THREE.Vector4).set(look.contact,30,0,0);
    const torch=plan.cone?this.torch:undefined;(u.torchFrom.value as THREE.Vector4).w=0;if(torch){const from=torch.position;(u.torchFrom.value as THREE.Vector4).set(from.x,from.y,from.z,torch.intensity*look.beam);this.way.copy(torch.target.position).sub(from).normalize();(u.torchWay.value as THREE.Vector4).set(this.way.x,this.way.y,this.way.z,Math.cos(torch.angle));}
    this.draw(this.depth,this.near);this.draw(this.airy,this.air);
    for(const [from,to,x,y] of [[this.air,this.swap,1,0],[this.swap,this.air,0,1]] as const){this.smooth.uniforms.source.value=from.texture;(this.smooth.uniforms.way.value as THREE.Vector2).set(x,y);this.draw(this.smooth,to);}
   }
  }
  const glow=plan.halo>0&&!this.skip.glow&&(this.tier<3||mood.menu>.01);
  if(glow){
   let from=this.main;this.down.forEach((t,i)=>{const u=this.shrink.uniforms;u.source.value=from.texture;(u.texel.value as THREE.Vector2).set(1/from.width,1/from.height);this.pane(this.shrink,'pane',from);u.calm.value=i?0:1;u.lift.value=i===1?LAMP_LIFT*(1-.9*mood.menu):0;this.draw(this.shrink,t);from=t;});
   for(let i=this.down.length-2;i>=0;i--){const u=this.grow.uniforms;u.source.value=from.texture;u.base.value=this.down[i].texture;(u.texel.value as THREE.Vector2).set(1/from.width,1/from.height);this.pane(this.grow,'pane',from);this.pane(this.grow,'basePane',this.down[i]);this.draw(this.grow,this.up[i]);from=this.up[i];}
   this.finish.uniforms.halo.value=from.texture;this.pane(this.finish,'haloPane',from);
  }
  const u=this.finish.uniforms,set=(name:string,x:number,y:number,z:number,w?:number)=>{const v=u[name].value;if(w===undefined)(v as THREE.Vector3).set(x,y,z);else(v as THREE.Vector4).set(x,y,z,w);};
  u.bloom.value=glow?look.bloom:0;if(!mood.frozen)u.time.value=seconds%64;u.grain.value=this.film?look.grain:0;u.exposure.value=renderer.toneMappingExposure*look.exposure*mood.exposure;u.saturation.value=mood.sat;u.menu.value=mood.menu;u.ripple.value=mood.ripple;u.aspect.value=camera.aspect;u.sharpen.value=this.scale<1?.5:.15;
  set('balance',...mood.wb);set('shadowTint',...look.shadow);set('highTint',...look.high);set('tone',look.contrast,look.satLo,look.satHi,look.vignette+mood.vignette);set('edge',...mood.edge);
  (u.outline.value as THREE.Vector2).set(echo?1:0,1/this.used.get(this.echo)![1]);
  this.draw(this.finish,null);
 }
 /** Builds the pipeline's own shaders. */
 warm(){this.spare();for(const m of this.materials){this.quad.material=m;this.renderer.compile(this.quad,this.view);}}
 dispose(){for(const t of [this.main,this.near,this.air,this.swap,this.echo,...this.down,...this.up])t.dispose();this.depthTexture?.dispose();for(const m of this.materials)m.dispose();this.quad.geometry.dispose();}
}
