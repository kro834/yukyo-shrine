import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {FLOOR_SHEEN,FloorMirror,floorMirrorUniforms,floorSheen} from '../app/floor-mirror.ts';
import {seededRandom} from '../app/seeded-random.ts';

type Seen={target:THREE.WebGLRenderTarget|null;scene:THREE.Object3D;camera:THREE.Camera;cleared:boolean};
/** A renderer that refreshes the camera as three does and otherwise only remembers what it was asked to draw. */
function recorder(draw:()=>void=()=>{}){
 const drawn:Seen[]=[];let target:THREE.WebGLRenderTarget|null=null;
 const renderer={autoClear:false,getDrawingBufferSize:(v:THREE.Vector2)=>v.set(1600,900),getRenderTarget:()=>target,setRenderTarget(t:THREE.WebGLRenderTarget|null){target=t;},render(scene:THREE.Object3D,camera:THREE.Camera){if(!camera.parent&&camera.matrixWorldAutoUpdate)camera.updateMatrixWorld();drawn.push({target,scene,camera,cleared:renderer.autoClear});draw();}};
 return {drawn,renderer:renderer as unknown as THREE.WebGLRenderer};
}
const random=seededRandom(11),/** The storeys on level ground, and where the ground rises or falls below them. */LEVELS=[0,4.8,9.6,-3.2,1.37,11.05];
/** A visitor somewhere on a storey, looking anywhere that still shows some floor. As in the game, the camera has only just been
 * put there: nobody has worked out its matrices yet when the reflection is drawn. */
const visitor=(level:number)=>{const c=new THREE.PerspectiveCamera(55+random()*40,.5+random()*2,.08,180);c.rotation.order='YXZ';c.rotation.set(.5-random()*1.9,random()*7,0);c.position.set(random()*200-100,level+.7+random()*1.2,random()*200-100);return c;};
const clip=(p:THREE.Vector3,c:THREE.Camera)=>new THREE.Vector4(p.x,p.y,p.z,1).applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix);
const inPicture=(v:THREE.Vector4)=>v.w>.08&&Math.abs(v.x)<v.w&&Math.abs(v.y)<v.w;
/** The shader of the installed three with this material's changes in it. */
const compiled=(material:THREE.Material)=>{const shader={uniforms:{} as Record<string,unknown>,vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};material.onBeforeCompile(shader as Parameters<typeof material.onBeforeCompile>[0],{} as THREE.WebGLRenderer);return shader;};

// The shader text itself, worked out on the processor: three's own parser reads it, `names` holds its variables.
type Value=number|number[]|object;type Work=(...a:Value[])=>Value;type Names=Record<string,Value>;
type Code={type:string;name:string;property:string;value:Code;left:Code;right:Code;expression:Code;object:Code;elements:Code[];cond:Code;body:Code[];params:Code[];next:Code|null}&Record<`is${string}`,boolean>;
const {default:Parser}=await import('three/addons/transpiler/GLSLDecoder.js' as string),parse=(text:string)=>(new Parser().parse('void main(){'+text.replace(/#if[^]*?#endif/g,'').replace(/^\s*#.*$/gm,'').replace(/^\s*\{/,'if(true){')+'}') as Code).body[0].body;
const limit=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v)),each=(f:(...v:number[])=>number):Work=>(...a)=>{const n=Math.max(...a.map(v=>Array.isArray(v)?v.length:0)),at=(i:number)=>f(...a.map(v=>Array.isArray(v)?v[i]:v as number));return n?Array.from({length:n},(_,i)=>at(i)):at(0);};
const joined:Work=(...a)=>a.flat(),GLSL:Record<string,Work>={'+':each((a,b)=>a+b),'-':each((a,b)=>a-b),'/':each((a,b)=>a/b),'>':each((a,b)=>+(a>b)),vec2:joined,vec3:joined,vec4:joined,
 '*':(a,b)=>a instanceof THREE.Matrix4?new THREE.Vector4().fromArray(b as number[]).applyMatrix4(a).toArray():b instanceof THREE.Matrix4?GLSL['*'](b.clone().transpose(),a):each((p,q)=>p*q)(a,b),
 abs:each(Math.abs),pow:each(Math.pow),clamp:each(limit),mix:each((a,b,t)=>a+(b-a)*t),smoothstep:each((a,b,v)=>{const t=limit((v-a)/(b-a));return t*t*(3-2*t);}),dot:(a,b)=>(a as number[]).reduce((sum,v,i)=>sum+v*(b as number[])[i],0),normalize:a=>GLSL['/'](a,Math.hypot(...a as number[]))};
function run(body:Code[],names:Names){
 const pick=(v:Value,key:string):Value=>{const [first,...more]=key.split('').map(c=>(v as number[])['xyzwrgba'.indexOf(c)%4]);return more.length?[first,...more]:first;};
 const value=(n:Code):Value=>{
  if(n.isNumber)return Number(n.value);if(n.isUnary&&n.type==='-')return GLSL['*'](value(n.expression),-1);if(n.isAccessor){const [name,key]=n.property.split('.');return key?pick(names[name],key):names[name];}
  if(n.isOperator&&n.type==='.')return pick(value(n.left),n.right.property);if(n.isAccessorElements)return pick(value(n.object),n.elements[0].value.property);
  const work=n.isFunctionCall?names[n.name] as Work|undefined??GLSL[n.name]:n.isOperator?GLSL[n.type]:undefined;
  assert.ok(work,'this test cannot work out '+(n.name??n.type));return work(...(n.isFunctionCall?n.params:[n.left,n.right]).map(value));
 };
 for(const n of body){
  if(n.isVariableDeclaration)for(let d:Code|null=n;d;d=d.next)names[d.name]=value(d.value);else if(n.isConditional){if(value(n.cond))run(n.body,names);}
  else if(!n.isComment){assert.match(n.type,/^[-+*]?=$/);names[n.left.property]=n.type==='='?value(n.right):GLSL[n.type[0]](value(n.left),value(n.right));}
 }
}

test('a floor shows every thing exactly where a true mirror would, and nothing that lies below it',()=>{
 const uniforms=floorMirrorUniforms(),mirror=new FloorMirror(uniforms),{renderer}=recorder(),scene=new THREE.Scene();mirror.resize(renderer,.5);let checked=0;
 for(let n=0;n<900;n++){
  const level=LEVELS[n%6],viewer=visitor(level),eye=viewer.position;mirror.render(renderer,scene,viewer,level,1,[]);viewer.updateMatrixWorld();
  for(let k=0;k<40;k++){
   // A spot of the floor in view, and something its reflected line of sight meets on the way up.
   const angle=random()*7,far=.2+60*random()**2,floor=new THREE.Vector3(eye.x+far*Math.cos(angle),level,eye.z+far*Math.sin(angle));if(!inPicture(clip(floor,viewer)))continue;
   const up=floor.clone().sub(eye);up.y*=-1;const reach=Math.min(2,170/up.length()-1)*random(),thing=floor.clone().addScaledVector(up,reach);if(thing.y<level+.03)continue;
   const at=new THREE.Vector4(floor.x,level,floor.z,1).applyMatrix4(uniforms.floorMatrix.value),image=clip(thing,mirror.camera);checked++;
   assert.ok(Math.hypot(at.x/at.w-(image.x/image.w+1)/2,at.y/at.w-(image.y/image.w+1)/2)<1e-6,'picture and floor agree');assert.ok(inPicture(image));
   assert.ok(image.z>-image.w&&image.z<image.w,`kept ${thing.y-level} m above the floor, ${up.length()*(1+reach)} m away`);
   const buried=clip(floor.clone().addScaledVector(up,-.002-.9*random()),mirror.camera);assert.ok(buried.z<-buried.w,'the ground under the floor is cut away');
  }
 }
 assert.ok(checked>5000,String(checked));mirror.dispose();
});

test('the shader finds in the picture what stands mirrored at each spot of the floor, as strong as it is told, and leaves walls, tables and other storeys alone',()=>{
 const uniforms=floorMirrorUniforms(),mirror=new FloorMirror(uniforms),{renderer}=recorder(),scene=new THREE.Scene(),up=new THREE.Vector3(0,1,0),tile=new THREE.MeshStandardMaterial({name:'tile'});mirror.resize(renderer,.5);floorSheen(tile,uniforms,true);
 const source=compiled(tile).fragmentShader,part=(start:string,end:string)=>parse(source.slice(source.indexOf(start)+start.length,source.indexOf(end))),before=part('#include <clearcoat_normal_fragment_begin>','#include <clearcoat_normal_fragment_maps>'),after=part('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;','#include <opaque_fragment>');
 /** What the shader adds to a surface under a picture that is white all over, and where it looks. */
 const look=(viewer:THREE.Camera,spot:THREE.Vector3,normal:THREE.Vector3)=>{
  const view=viewer.matrixWorldInverse,face=normal.clone().transformDirection(view).toArray(),reads:number[][]=[],{floorMirror,floorMatrix,floorPlane}=uniforms;
  const names:Names={true:1,cameraPosition:viewer.position.toArray(),viewMatrix:view,vViewPosition:spot.clone().applyMatrix4(view).negate().toArray(),normal:face,nonPerturbedNormal:face,roughnessFactor:1,outgoingLight:[0,0,0],floorMirror:floorMirror.value,floorMatrix:floorMatrix.value,floorPlane:floorPlane.value.toArray(),textureLod:((map,at)=>{assert.equal(map,floorMirror.value);reads.push(at as number[]);return [1,1,1];}) as Work};
  run(before,names);run(after,names);reads.sort((a,b)=>a[1]-b[1]);return {light:(names.outgoingLight as number[])[0],at:reads[1]};
 };
 let checked=0;
 for(let n=0;n<900;n++){
  const level=LEVELS[n%6],viewer=visitor(level),eye=viewer.position,strength=.2+.8*random(),angle=random()*7,far=.2+60*random()**2,floor=new THREE.Vector3(eye.x+far*Math.cos(angle),level,eye.z+far*Math.sin(angle));
  mirror.render(renderer,scene,viewer,level,strength,[]);viewer.updateMatrixWorld();if(!inPicture(clip(floor,viewer)))continue;checked++;
  // Anything on the line of sight after it has bounced off the floor must appear at this very spot.
  const thing=floor.clone().sub(eye).multiply(new THREE.Vector3(1,-1,1)).multiplyScalar(random()).add(floor),image=clip(thing,mirror.camera),{light,at}=look(viewer,floor,up);
  assert.ok(light>0);assert.ok(Math.hypot(at[0]-(image.x/image.w+1)/2,at[1]-(image.y/image.w+1)/2)<1e-6,`${at} for ${floor.toArray()}`);assert.ok(look(viewer,floor.clone().lerp(eye,-1).setY(level),up).light>light,'the flatter the glance, the more a floor reflects');
  for(const [spot,normal] of [[floor,new THREE.Vector3(Math.cos(angle),0,Math.sin(angle))],[floor,new THREE.Vector3(0,-1,0)],[floor.clone().setY(level+.25+random()),up],[floor.clone().setY(level+4.8),up],[floor.clone().setY(level-4.8),up]])assert.equal(look(viewer,spot,normal).light,0,spot.y-level+' m above the floor, facing '+normal.toArray());
  uniforms.floorPlane.value.y=strength/2;assert.ok(Math.abs(look(viewer,floor,up).light-light/2)<1e-9);mirror.off();assert.equal(look(viewer,floor,up).light,0);
 }
 assert.ok(checked>120,String(checked));tile.dispose();mirror.dispose();
});

test('solid things are not turned inside out in the reflection',()=>{
 const mirror=new FloorMirror(floorMirrorUniforms()),{renderer}=recorder(),scene=new THREE.Scene(),box=new THREE.BoxGeometry(1,2,.6).toNonIndexed(),p=box.getAttribute('position'),n=box.getAttribute('normal');let front=0,back=0;
 for(let k=0;k<200;k++){
  const level=LEVELS[k%6],viewer=visitor(level),place=viewer.position.clone().add(new THREE.Vector3(0,0,-4).applyAxisAngle(new THREE.Vector3(0,1,0),viewer.rotation.y)).setY(level+1.3);mirror.render(renderer,scene,viewer,level,1,[]);const {camera}=mirror,from=new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);assert.ok(from.y<level);
  for(let i=0;i<p.count;i+=3){
   const corners=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(p,i+j).add(place)),[a,b,c]=corners.map(v=>clip(v,camera));if(Math.min(a.w,b.w,c.w)<.1)continue;
   const outward=new THREE.Vector3().fromBufferAttribute(n,i).dot(from.clone().sub(corners[0])),wound=(b.x/b.w-a.x/a.w)*(c.y/c.w-a.y/a.w)-(b.y/b.w-a.y/a.w)*(c.x/c.w-a.x/a.w);if(Math.abs(outward)<1e-3)continue;
   assert.equal(wound>0,outward>0);if(outward>0)front++;else back++;
  }
 }
 assert.ok(front>400&&back>400);box.dispose();mirror.dispose();
});

test('while the reflection is drawn no floor reads it and water is out of sight; afterwards everything is as before',()=>{
 const uniforms=floorMirrorUniforms(),blank=uniforms.floorMirror.value,mirror=new FloorMirror(uniforms),scene=new THREE.Scene(),viewer=visitor(4.8),water=new THREE.Object3D(),hiddenAlready=new THREE.Object3D(),bench=new THREE.Object3D();hiddenAlready.visible=false;viewer.layers.enable(3);
 let fails=false;const during:unknown[][]=[],{drawn,renderer}=recorder(()=>{during.push([uniforms.floorMirror.value,uniforms.floorPlane.value.y,water.visible,hiddenAlready.visible,bench.visible]);if(fails)throw new Error('context lost');});mirror.resize(renderer,.25);
 const calm=()=>{assert.equal(water.visible,true);assert.equal(hiddenAlready.visible,false);assert.equal(renderer.autoClear,false);assert.equal(renderer.getRenderTarget(),null);};
 for(let i=0;i<2;i++){mirror.render(renderer,scene,viewer,4.8,.7,[water,hiddenAlready]);calm();}
 for(const d of during)assert.deepEqual(d,[blank,0,false,false,true]);
 const [{target,camera,cleared}]=drawn;assert.equal(drawn.length,2);assert.ok(target);assert.equal(cleared,true);assert.deepEqual([target.width,target.height],[400,225]);
 assert.ok(target.texture.generateMipmaps&&target.texture.minFilter===THREE.LinearMipmapLinearFilter,'rough floors read blurred copies of the picture');assert.equal(camera.layers.mask,viewer.layers.mask);
 assert.equal(uniforms.floorMirror.value,target.texture);assert.deepEqual(uniforms.floorPlane.value.toArray(),[4.8,.7,225]);
 mirror.resize(renderer,.5);mirror.render(renderer,scene,viewer,4.8,.7,[]);assert.deepEqual([drawn[2].target!.width,drawn[2].target!.height,uniforms.floorPlane.value.z],[800,450,450]);
 fails=true;assert.throws(()=>mirror.render(renderer,scene,viewer,4.8,.7,[water,hiddenAlready]),/context lost/);calm();assert.equal(uniforms.floorPlane.value.y,0,'a half-drawn picture is never shown');
});

test('switched off, no floor shows a stale reflection, and its picture is freed with the world',()=>{
 const uniforms=floorMirrorUniforms(),blank=uniforms.floorMirror.value,mirror=new FloorMirror(uniforms),{drawn,renderer}=recorder();mirror.off();assert.equal(uniforms.floorPlane.value.y,0);
 mirror.render(renderer,new THREE.Scene(),visitor(0),0,1,[]);const shown=uniforms.floorMirror.value;assert.notEqual(shown,blank);assert.equal(uniforms.floorPlane.value.y,1);
 mirror.off();assert.equal(uniforms.floorMirror.value,blank);assert.equal(uniforms.floorPlane.value.y,0);
 const freed:unknown[]=[];drawn[0].target!.addEventListener('dispose',()=>freed.push(drawn[0].target));blank.addEventListener('dispose',()=>freed.push(blank));mirror.dispose();assert.deepEqual(freed,[drawn[0].target,blank]);
});

test('every kind of floor takes its sheen once, and only the reflecting version looks at the picture',()=>{
 const uniforms=floorMirrorUniforms(),used=(source:string)=>new Set(source.match(/\bfloor(?:Mirror|Matrix|Plane)\b/g)),main=(source:string)=>source.slice(source.indexOf('void main()'));
 for(const reflecting of [true,false])for(const name of [...Object.keys(FLOOR_SHEEN),'plaster','washi']){
  const material=new THREE.MeshStandardMaterial({name}),plain=material.customProgramCacheKey(),floor=name in FLOOR_SHEEN;assert.equal(floorSheen(material,uniforms,reflecting),floor);assert.equal(floorSheen(material,uniforms,reflecting),false);assert.equal(material.customProgramCacheKey()!==plain,floor);
  const shader=compiled(material),body=main(shader.fragmentShader),chunks=(source:string)=>source.match(/#include <\w+>/g);assert.deepEqual(chunks(shader.fragmentShader),chunks(THREE.ShaderLib.standard.fragmentShader),'every part of the shader of three is still there, in order');/* Standing water also asks how strong the mirror is just now: without one it shows the haze. */assert.deepEqual([...used(body)].sort(),floor&&reflecting?['floorMatrix','floorMirror','floorPlane']:floor&&FLOOR_SHEEN[name].puddles>0?['floorPlane']:[],name);assert.equal(body.split('float floorUp=').length,floor?2:1);assert.equal(body.includes('floorPatch('),floor&&FLOOR_SHEEN[name].puddles>0);
  if(floor)for(const key of ['floorMirror','floorMatrix','floorPlane'] as const){assert.equal(shader.uniforms[key],uniforms[key]);assert.equal(shader.fragmentShader.match(new RegExp(`uniform \\w+ ${key};`,'g'))?.length,1);}
  else assert.equal(shader.fragmentShader,THREE.ShaderLib.standard.fragmentShader);
  if(floor)assert.ok(body.indexOf('float floorUp=')<body.indexOf('#include <lights_physical_fragment>'),'wet before it is lit');
  if(floor&&reflecting)assert.ok(body.indexOf('outgoingLight+=image')>body.indexOf('vec3 outgoingLight =')&&body.indexOf('outgoingLight+=image')<body.indexOf('#include <opaque_fragment>'),'added to the finished light, before fog and tone');
  material.dispose();
 }
});
