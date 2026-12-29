import * as THREE from 'three';
import {atOnce} from './build-progress.ts';
import {chamferedBox} from './chamfered-box.ts';
import {composeFinish} from './material-finish.ts';
import {KANA} from './districts.ts';
import {FLAME,lanternLight,type CrossingLanterns,type Family,type Site} from './crossing-lanterns.ts';

/** What a surface is made of; the fragment shader gives each its own grain, relief and gloss. */
const WOOD=0,STONE=1,IRON=2,PAPER=3,SLIP=4;
const FLAMES=6,SPACING=.2,TILT=35*Math.PI/180,FAMILIES:readonly Family[]=['wood','stone','iron','paper'];
type Point=readonly [number,number,number];

/** Collects one lantern. `spill` is how much of the lantern's own light a part catches: the light field knows the lantern
 * only as a point above its roof, so the frame around the glowing paper has to be told. */
function builder(){
 const position:number[]=[],normal:number[]=[],uv:number[]=[],color:number[]=[],make:number[]=[],c=new THREE.Color();
 const a=new THREE.Vector3(),b=new THREE.Vector3(),n=new THREE.Vector3();
 const vertex=(p:Point,m:THREE.Vector3,u:number,v:number,kind:number,spill:number,sway:number)=>{position.push(...p);normal.push(m.x,m.y,m.z);uv.push(u,v);color.push(c.r,c.g,c.b);make.push(kind,spill,sway);};
 /** Grain runs along the longer side of a part. */
 const grain=(p:Point,m:THREE.Vector3,along:0|1|2):[number,number]=>{const face=Math.abs(m.y)>.7?1:Math.abs(m.x)>Math.abs(m.z)?0:2,v=face===along?(along+1)%3:along,u=3-face-v;return [p[u],p[v]];};
 const quad=(points:readonly [Point,Point,Point,Point],kind:number,tint:string,o:{spill?:number;along?:0|1|2;sway?:readonly number[];face?:boolean}={})=>{
  c.set(tint);a.fromArray(points[1]).sub(b.fromArray(points[0]));b.fromArray(points[3]).sub(n.fromArray(points[0]));n.crossVectors(a,b).normalize();const m=n.clone();
  for(const i of [0,1,2,0,2,3]){const [u,v]=o.face?[[0,0],[1,0],[1,1],[0,1]][i]:grain(points[i],m,o.along??1);vertex(points[i],m,u,v,kind,o.spill??0,o.sway?.[i]??0);}
 };
 const solid=(g:THREE.BufferGeometry,kind:number,tint:string,spill=0,along:0|1|2=1)=>{
  c.set(tint);const p=g.getAttribute('position'),q=g.getAttribute('normal'),index=g.index;
  for(let i=0;i<(index?.count??p.count);i+=3){
   const t=[0,1,2].map(k=>index?index.getX(i+k):i+k),at=t.map(k=>[p.getX(k),p.getY(k),p.getZ(k)] as Point);
   if(a.fromArray(at[1]).sub(b.fromArray(at[0])).cross(n.fromArray(at[2]).sub(b)).lengthSq()<1e-14)continue;
   t.forEach((k,j)=>{const m=n.set(q.getX(k),q.getY(k),q.getZ(k)),[u,v]=grain(at[j],m,along);vertex(at[j],m,u,v,kind,spill,0);});
  }
  g.dispose();
 };
 return {quad,solid,
  /** A bevelled block, for parts whose edges catch the light. */
  block:(y:number,w:number,h:number,kind:number,tint:string,spill=0,bevel=.012)=>solid(chamferedBox(w,h,w,bevel).translate(0,y+h/2,0),kind,tint,spill,0),
  box:(x:number,y:number,z:number,w:number,h:number,d:number,kind:number,tint:string,spill=0)=>solid(new THREE.BoxGeometry(w,h,d).translate(x,y,z),kind,tint,spill,w>h&&w>=d?0:d>h?2:1),
  finish(){
   const g=new THREE.BufferGeometry(),set=(name:string,data:number[],size:number)=>g.setAttribute(name,new THREE.Float32BufferAttribute(data,size));
   set('position',position,3);set('normal',normal,3);set('uv',uv,2);set('color',color,3);set('make',make,3);g.computeBoundingSphere();return g;
  }};
}
type Builder=ReturnType<typeof builder>;
/** The same part on all four sides: `x` runs to the right, `z` is the distance from the middle, seen from outside. */
const SIDES:readonly ((x:number,y:number,z:number)=>Point)[]=[(x,y,z)=>[x,y,z],(x,y,z)=>[z,y,-x],(x,y,z)=>[-x,y,-z],(x,y,z)=>[-z,y,x]];
/** Four uprights between two square frames. */
function posts(b:Builder,y0:number,r0:number,y1:number,r1:number,w:number,kind:number,tint:string,spill:number){
 const h=w/2;for(const sx of [-1,1])for(const sz of [-1,1])for(const [ax,az,bx,bz] of [[-h,h,h,h],[h,h,h,-h],[h,-h,-h,-h],[-h,-h,-h,h]])
  b.quad([[sx*r0+ax,y0,sz*r0+az],[sx*r0+bx,y0,sz*r0+bz],[sx*r1+bx,y1,sz*r1+bz],[sx*r1+ax,y1,sz*r1+az]],kind,tint,{spill});
}
/** A slim bar in front of the paper: its back is never seen. */
function bar(b:Builder,side:typeof SIDES[number],x0:number,y0:number,x1:number,y1:number,z:number,w:number,kind:number,tint:string){
 const level=Math.abs(x1-x0)>Math.abs(y1-y0),l=Math.hypot(x1-x0,y1-y0),ox=-(y1-y0)/l*w/2,oy=(x1-x0)/l*w/2,out=z+w*.8,along=level?0:1;
 const p=(x:number,y:number,d:number)=>side(x,y,d);
 b.quad([p(x0-ox,y0-oy,out),p(x1-ox,y1-oy,out),p(x1+ox,y1+oy,out),p(x0+ox,y0+oy,out)],kind,tint,{along,spill:.06});
 b.quad([p(x0+ox,y0+oy,out),p(x1+ox,y1+oy,out),p(x1+ox,y1+oy,z),p(x0+ox,y0+oy,z)],kind,tint,{along,spill:.5});
 b.quad([p(x0-ox,y0-oy,z),p(x1-ox,y1-oy,z),p(x1-ox,y1-oy,out),p(x0-ox,y0-oy,out)],kind,tint,{along,spill:.5});
}
/** A small hipped roof whose corners sweep up. */
function roof(b:Builder,y:number,half:number,rise:number,neck:number,sweep:number,thick:number,kind:number,tint:string,under:number){
 const COLUMNS=4,ROWS=3,at=(i:number,j:number):[number,number,number]=>{const u=i/COLUMNS*2-1,v=j/ROWS,r=half+(neck-half)*v;return [u*r,y+thick+rise*(.55*v+.45*v*v)+sweep*Math.abs(u)**3*(1-v)**2,r];};
 for(const side of SIDES)for(let i=0;i<COLUMNS;i++){
  const drop=(k:number):Point=>{const p=at(k,0);return side(p[0],p[1]-thick,p[2]);};
  for(let j=0;j<ROWS;j++)b.quad([side(...at(i,j)),side(...at(i+1,j)),side(...at(i+1,j+1)),side(...at(i,j+1))],kind,tint,{spill:.05+.06*j});
  b.quad([drop(i),drop(i+1),side(...at(i+1,0)),side(...at(i,0))],kind,tint,{along:0,spill:.03});
  const inner=(k:number):Point=>side((k/COLUMNS*2-1)*under,y,under);b.quad([inner(i),inner(i+1),drop(i+1),drop(i)],kind,tint,{along:0,spill:.55});
 }
}
/** A turned jewel or vent on the ridge. */
const turned=(b:Builder,profile:readonly (readonly [number,number])[],segments:number,kind:number,tint:string,spill=.2)=>b.solid(new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),segments),kind,tint,spill);
/** The glowing walls, one letter on each. */
const shade=(b:Builder,y0:number,y1:number,r0:number,r1:number,tint:string)=>{for(const side of SIDES)b.quad([side(-r0,y0,r0),side(r0,y0,r0),side(r1,y1,r1),side(-r1,y1,r1)],PAPER,tint,{face:true});};
/** Folded paper slips under the corners of the eaves. They hang while the lantern is dark and stream the way it points. */
function slips(b:Builder,r:number,y:number){
 const w=.036,h=.056;
 for(const sx of [-1,1])for(const sz of [-1,1])for(let k=0;k<4;k++){
  // Each fold is a leaning parallelogram: the cut runs down on one side, the next hangs from its low corner.
  const s=k%2?-1:1,out=.004*k,p=(u:number,d:number):Point=>[sx*(r+out)+sz*.7071*u*s,y-d,sz*(r+out)-sx*.7071*u*s];
  const top=h*k,face=[p(-w*.35,top+h),p(w*.75,top+h*1.45),p(w*.75,top+h*.45),p(-w*.35,top)] as const,sway=[top+h,top+h*1.45,top+h*.45,top+.001];
  b.quad(face,SLIP,'#cfc7b2',{sway,spill:.3});b.quad([face[1],face[0],face[3],face[2]],SLIP,'#cfc7b2',{sway:[sway[1],sway[0],sway[3],sway[2]],spill:.3});
 }
}
/** The four builds share a silhouette, 1.25 m tall on a .44 m foot, so that a crossing is known from afar in any district. */
export function lanternGeometry(family:Family){
 const b=builder();
 if(family==='wood'){
  const wood='#4a3222',lacquer='#241812',r=.138;
  b.block(0,.44,.065,WOOD,lacquer);b.box(0,.085,0,.35,.04,.35,WOOD,wood);
  for(const side of SIDES)b.quad([side(-.13,.105,.128),side(.13,.105,.128),side(.13,.40,.128),side(-.13,.40,.128)],WOOD,wood);
  posts(b,.105,.15,1.02,r,.034,WOOD,lacquer,.05);b.box(0,.418,0,.335,.036,.335,WOOD,lacquer,.12);b.box(0,1.006,0,.325,.03,.325,WOOD,lacquer,.12);
  shade(b,.436,.991,.132,.126,'#c9bb9b');
  for(const side of SIDES){for(const y of [.545,.885])bar(b,side,-.124,y,.124,y,.129,.011,WOOD,wood);bar(b,side,0,.436,0,.545,.13,.009,WOOD,wood);bar(b,side,0,.885,0,.991,.127,.009,WOOD,wood);}
  roof(b,1.03,.22,.12,.03,.035,.016,WOOD,lacquer,.14);turned(b,[[0,1.25],[.012,1.232],[.032,1.21],[.036,1.19],[.022,1.17],[.03,1.155]],7,WOOD,wood);slips(b,.197,1.035);
 }else if(family==='stone'){
  const stone='#77766c',dark='#5f6058';
  b.block(0,.44,.095,STONE,dark,0,.02);b.block(.095,.33,.05,STONE,stone,0,.018);
  b.solid(new THREE.CylinderGeometry(.092,.118,.25,8).translate(0,.27,0),STONE,stone);b.block(.395,.38,.065,STONE,stone,.08,.022);
  posts(b,.46,.142,.95,.136,.052,STONE,stone,.06);b.box(0,.475,0,.31,.03,.31,STONE,stone,.2);b.box(0,.935,0,.31,.034,.31,STONE,stone,.2);
  shade(b,.49,.918,.137,.132,'#c4bda6');for(const side of SIDES)bar(b,side,-.115,.828,.115,.828,.135,.016,STONE,dark);
  roof(b,.952,.22,.15,.045,.022,.05,STONE,stone,.15);turned(b,[[0,1.25],[.02,1.236],[.045,1.205],[.046,1.18],[.028,1.158],[.045,1.145]],8,STONE,dark);slips(b,.196,.955);
 }else if(family==='iron'){
  const iron='#3b3a39',rust='#5a3a28';
  b.block(0,.42,.026,IRON,iron,0,.008);posts(b,.026,.168,.41,.142,.026,IRON,iron,0);
  for(const side of SIDES){bar(b,side,-.16,.05,.145,.39,.155,.013,IRON,rust);bar(b,side,.16,.05,-.145,.39,.150,.013,IRON,rust);}
  b.block(.405,.35,.038,IRON,iron,.1,.008);posts(b,.44,.146,.985,.146,.022,IRON,iron,.06);b.box(0,.975,0,.32,.022,.32,IRON,iron,.15);
  shade(b,.443,.966,.139,.139,'#bfb59c');for(const side of SIDES)for(const y of [.51,.90])bar(b,side,-.137,y,.137,y,.14,.009,IRON,iron);
  roof(b,.992,.22,.11,.05,0,.012,IRON,rust,.15);b.solid(new THREE.CylinderGeometry(.045,.045,.06,8,1,true).translate(0,1.13,0),IRON,iron,.35);
  b.solid(new THREE.ConeGeometry(.075,.045,8).translate(0,1.18,0),IRON,rust,.3);b.solid(new THREE.TorusGeometry(.024,.005,4,8).translate(0,1.222,0),IRON,iron,.2);slips(b,.198,.992);
 }else{
  const lacquer='#5e1712',frame='#2a1a13';
  b.block(0,.44,.05,WOOD,frame);b.block(.05,.38,.095,WOOD,lacquer,.04);posts(b,.145,.164,1.07,.164,.022,WOOD,frame,.05);
  b.box(0,.155,0,.35,.022,.35,WOOD,frame,.15);b.box(0,1.07,0,.35,.024,.35,WOOD,lacquer,.15);shade(b,.166,1.058,.157,.157,'#d0c2a0');
  for(const side of SIDES)for(const y of [.32,.475,.83,.945])bar(b,side,-.153,y,.153,y,.158,.008,WOOD,frame);
  roof(b,1.082,.22,.085,.04,.012,.014,WOOD,lacquer,.16);turned(b,[[0,1.25],[.02,1.24],[.034,1.218],[.02,1.196],[.03,1.18]],7,WOOD,frame);slips(b,.196,1.082);
 }
 return b.finish();
}

/** Tileable grain, one material per channel: wood fibre, stone, rust, washi. A picture instead of noise in the shader,
 * because only a picture can be filtered at a distance. */
const GRAIN=256;let grains:Uint8Array<ArrayBuffer>|undefined;
/** Works out wood, stone, rust and paper of the lanterns, a few rows at a time: the same bytes in every world, so once for a page. */
export function* raiseGrain():Generator<void,Uint8Array<ArrayBuffer>>{
 if(grains)return grains;const size=GRAIN,data=new Uint8Array(size*size*4);
 const hash=(x:number,y:number,s:number)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s,2246822519);h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296;};
 const noise=(u:number,v:number,fx:number,fy:number,s:number)=>{const x=u*fx,y=v*fy,i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,p=a*a*(3-2*a),q=b*b*(3-2*b),i1=(i+1)%fx,j1=(j+1)%fy;return (hash(i,j,s)*(1-p)+hash(i1,j,s)*p)*(1-q)+(hash(i,j1,s)*(1-p)+hash(i1,j1,s)*p)*q;};
 for(let y=0;y<size;y++){if(y%32===31)yield;for(let x=0;x<size;x++){
  const u=x/size,v=y/size,o=(y*size+x)*4,bend=(noise(u,v,3,3,1)-.5)*.05,w=((u+bend)%1+1)%1;
  const wood=.45*noise(w,v,26,2,2)+.33*noise(w,v,90,3,3)+.22*noise(w,v,128,9,4);
  const stone=.40*noise(u,v,7,7,5)+.30*noise(u,v,31,31,6)+.30*noise(u,v,128,128,7);
  const rust=.55*noise(u,v,5,5,8)+.28*noise(u,v,17,17,9)+.17*noise(u,v,64,64,10);
  // Long fibres lie in every direction in hand-made paper.
  const fibre=Math.max(noise(w,v,110,6,11),noise(u,((v+bend)%1+1)%1,6,110,12)),washi=.5*noise(u,v,8,8,13)+.5*Math.max(0,fibre-.45)/.55;
  data[o]=wood*255;data[o+1]=stone*255;data[o+2]=rust*255;data[o+3]=washi*255;
 }}
 return grains=data;
}
function grainPicture(){
 const t=new THREE.DataTexture(atOnce(raiseGrain()),GRAIN,GRAIN,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;
}
const CELL=160,COLUMNS=5;
/** The district's letter in ink, 25 in one picture. Drawn again once the game's own typeface has arrived. */
function letters(){
 const width=CELL*COLUMNS,data=new Uint8Array(width*width),t=new THREE.DataTexture(data,width,width,THREE.RedFormat);let gone=false;
 t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.unpackAlignment=1;
 const FONT=`600 ${Math.round(CELL*.8)}px "Yukyo Mincho","Yu Mincho","Hiragino Mincho ProN",serif`;
 const draw=()=>{
  const canvas=typeof document==='undefined'?null:document.createElement('canvas');if(canvas){canvas.width=canvas.height=width;}
  const ctx=canvas?.getContext('2d',{willReadFrequently:true});if(!ctx?.fillText||!ctx.getImageData)return;
  ctx.fillStyle='#000';ctx.fillRect(0,0,width,width);ctx.fillStyle='#fff';ctx.font=FONT;ctx.textAlign='center';ctx.textBaseline='middle';
  Array.from(KANA).forEach((k,i)=>ctx.fillText(k,(i%COLUMNS+.5)*CELL,(Math.floor(i/COLUMNS)+.53)*CELL));
  const source=ctx.getImageData(0,0,width,width).data;for(let i=0;i<data.length;i++)data[i]=source[i*4];t.needsUpdate=true;canvas!.width=canvas!.height=0;
 };
 draw();t.needsUpdate=true;
 if(typeof document!=='undefined'&&document.fonts?.load)void document.fonts.load(FONT,KANA).then(faces=>{if(faces.length&&!gone)draw();},()=>{});
 return {texture:t,dispose(){gone=true;t.dispose();}};
}
type Clock={value:number};
/** One material for all four builds; `make` tells wood from stone, and each instance brings its light, letter and lean. */
function bodyMaterial(grain:THREE.Texture,ink:THREE.Texture,time:Clock){
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0});material.name='crossing-lantern';
 composeFinish(material,'crossing-lantern-v1',shader=>{
  Object.assign(shader.uniforms,{lanternGrain:{value:grain},lanternInk:{value:ink},lanternTime:time});
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
attribute vec3 make;attribute vec4 lanternGlow;attribute vec4 lanternSign;uniform float lanternTime;
varying vec3 vMake;varying vec4 vGlow;varying vec4 vSign;varying vec3 vPlace;`)
   .replace('#include <uv_vertex>','#include <uv_vertex>\nvMake=make;vGlow=lanternGlow;vSign=vec4(uv,lanternSign.xy);vPlace=position;')
   .replace('#include <begin_vertex>',`#include <begin_vertex>
if(make.z>0.0){
 // Slips on the far side would blow into the shade; the body holds them back.
 float pull=length(lanternSign.zw);vec2 way=pull>.001?lanternSign.zw/pull:vec2(0.0),corner=sign(position.xz)*.7071;
 float wave=sin(lanternTime*2.3+position.x*9.0+position.z*13.0-make.z*14.0)*(.05+.16*pull),angle=pull*1.7*mix(.3,1.0,smoothstep(-.6,.3,dot(way,corner)))+wave*pull;
 transformed.xz+=way*make.z*sin(angle)+corner*wave*make.z;transformed.y+=make.z*(1.0-cos(angle));
}`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D lanternGrain;uniform sampler2D lanternInk;varying vec3 vMake;varying vec4 vGlow;varying vec4 vSign;varying vec3 vPlace;
float lanternHeight,lanternRough,lanternLight;vec3 lanternEmit;`)
   .replace('#include <color_fragment>',`#include <color_fragment>
{
 vec2 at=vSign.xy;float foot=1.0-smoothstep(0.0,.34,vPlace.y);lanternEmit=vGlow.rgb*vMake.y*diffuseColor.rgb*1.6;
 if(vMake.x<.5){ // wood: oiled dark, worn pale along the fibre
  float g=texture2D(lanternGrain,at*vec2(2.1,1.3)).r,f=texture2D(lanternGrain,at*vec2(7.3,2.2)+.37).r;
  diffuseColor.rgb*=.45+1.15*smoothstep(.25,.75,g)*(.7+.6*f);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.052,.047,.040)*(.6+.8*f),foot*.6);lanternRough=.80-.26*g;lanternHeight=(g*.6+f*.4)*.0016;
 }else if(vMake.x<1.5){ // stone: speckle, dark hollows, moss where water stands
  float g=texture2D(lanternGrain,at*1.7).g,f=texture2D(lanternGrain,at*6.1+.21).g,m=smoothstep(.50,.72,texture2D(lanternGrain,vPlace.xz*1.3+vPlace.y*.7).g+foot*.22+max(0.0,vNormal.y)*.04);
  diffuseColor.rgb*=(.52+.86*g)*(.72+.56*f);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.070,.088,.040)*(.6+.9*f),m*.75);lanternRough=.93;lanternHeight=(g*.55+f*.45)*.0042;
 }else if(vMake.x<2.5){ // iron: black scale broken by rust
  float g=texture2D(lanternGrain,at*1.9+.13).b,f=texture2D(lanternGrain,at*7.7).g,r=smoothstep(.42,.66,g+foot*.18+(f-.5)*.3);
  diffuseColor.rgb=mix(diffuseColor.rgb*(.7+.5*f),vec3(.19,.075,.028)*(.45+f),r*.85);lanternRough=mix(.46,.95,r);lanternHeight=(f*.6+r*.4)*.0014;
 }else{
  // washi: fibres and clouds, soot at the top, damp at the foot, the letter in ink
  float paper=step(vMake.x,3.5);vec2 grainAt=mix(at*3.4,vec2(at.x*1.1,at.y*2.0)+vSign.zw*3.0,paper);vec4 g=texture2D(lanternGrain,grainAt);float cloud=texture2D(lanternGrain,grainAt*.31+.4).g;
  float edge=min(min(at.x,1.0-at.x)*1.2,min(at.y,1.0-at.y)*2.0),stain=paper*(1.0-smoothstep(.0,.16,edge+(cloud-.5)*.12));
  diffuseColor.rgb*=(.70+.36*g.a+.16*cloud)*mix(1.0,.55,stain);lanternRough=.94;lanternHeight=g.a*.0009;
  float ink=0.0;
  if(paper>.5){
   vec2 cell=vec2((at.x-.5)*.98+.5,(at.y-.5)*vGlow.a*.98+.5);vec2 px=vSign.zw+clamp(vec2(cell.x,1.0-cell.y),.01,.99)*.2;
   ink=texture2D(lanternInk,px).r*step(0.0,cell.y)*step(cell.y,1.0)*step(0.0,cell.x)*step(cell.x,1.0);
   ink=smoothstep(.30,.62,ink+(g.a-.45)*.34*step(.02,ink))*(1.0-.05*cloud);
   // The fire sits low behind the sheet: a hot heart, dim corners, thicker fibres darker.
   float heart=exp(-dot(vec2((at.x-.5)*1.5,(at.y-.40)*1.35),vec2((at.x-.5)*1.5,(at.y-.40)*1.35))*2.2);
   float through=(.05+.42*heart)*(1.16-.42*g.a-.22*cloud)*smoothstep(-.02,.10,edge)*(1.0-.55*stain);
   vec3 hue=max(vec3(0.0),mix(vec3(dot(vGlow.rgb,vec3(.33))),vGlow.rgb,2.1));lanternEmit=mix(hue,vGlow.rgb*1.1,.6*heart*heart)*through*(1.0-.97*ink);
   // Without a fire behind it the sheet is old and dull: in the beam of a torch a dead lantern must not look like a burning one.
   diffuseColor.rgb*=mix(.42,1.0,smoothstep(0.0,.2,max(vGlow.r,max(vGlow.g,vGlow.b))));
  }else lanternEmit=vGlow.rgb*vMake.y*diffuseColor.rgb;
  diffuseColor.rgb*=1.0-.97*ink;
 }
}`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=lanternRough;')
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float d=dot(dx,r1);
 if(abs(d)>1e-12)normal=normalize(abs(d)*normal-sign(d)*(dFdx(lanternHeight)*r1+dFdy(lanternHeight)*r2));}`)
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=lanternEmit;')
   ;
 });
 return material;
}
/** Flames and the light they throw on the floor, both drawn by one shader: a sheet without height lies on the ground. */
function flameMaterial(time:Clock){
 return new THREE.ShaderMaterial({
  name:'crossing-flames',uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),flameTime:time},transparent:true,depthWrite:false,fog:true,
  // Light added to a wall that the lantern itself makes bright would vanish: a flame also covers what is behind it.
  blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,side:THREE.DoubleSide,
  vertexShader:`attribute vec3 flameAt;attribute vec4 flameShape;attribute vec4 flameLean;attribute vec4 flameColour;attribute vec2 flameRow;
varying vec2 vAt;varying vec4 vColour;varying vec4 vLife;varying float vAspect;
#include <fog_pars_vertex>
void main(){
 vec3 at=flameAt,eye=cameraPosition-flameAt;float seed=flameShape.z,far=length(eye);vec2 way=flameLean.xy;
 vColour=flameColour;vLife=vec4(seed,flameShape.w,far,0.0);vec3 world;
 if(flameShape.x>0.0){
  // Too small to count from the far end of an avenue, flames grow a little with the distance.
  float grow=mix(1.0,1.6,smoothstep(9.0,42.0,far)),h=flameShape.x*grow;vec3 right=normalize(vec3(eye.z,0.0,-eye.x)+vec3(1e-5,0.0,0.0));
  // A long row moves out into the crossing as far as it would otherwise stand in the walls of its corner.
  at.xz+=sign(flameRow)*max(0.0,abs(flameRow.x)*grow-.10);
  at+=right*(flameShape.y*grow);at.y+=flameLean.z;
  float lean=min(length(way),1.2);vec3 axis=normalize(vec3(way.x,0.0,way.y)*sin(lean)/max(lean,1e-4)+vec3(0.0,cos(lean),0.0));
  vec3 side=cross(axis,cameraPosition-at);side/=max(length(side),1e-4);if(dot(side,right)<0.0)side=-side;
  float w=.115+.42*h;vAt=vec2(position.x*2.0,position.y*1.9-.40);vAspect=dot(vec3(way.x,0.0,way.y),side);
  world=at+side*(position.x*2.0*w)+axis*(vAt.y*h);
 }else{
  vec3 along=vec3(way.x,flameLean.w,way.y),across=vec3(-way.y,0.0,way.x);vAt=vec2(position.x*2.0,position.y);vAspect=0.0;vLife.w=1.0;
  world=at+along*(position.y*2.55-.35)+across*(position.x*.92);
 }
 vec4 mvPosition=viewMatrix*vec4(world,1.0);gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`,
  fragmentShader:`uniform float flameTime;varying vec2 vAt;varying vec4 vColour;varying vec4 vLife;varying float vAspect;
#include <fog_pars_fragment>
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0)),f.x),f.y);}
void main(){
 float seed=vLife.x,power=vLife.y,cover=0.0;vec3 c;
 if(vLife.w<.5){
  float y=vAt.y,up=clamp(y,0.0,1.0),lick=noise(vec2(seed*17.0+vAt.x*1.3,up*2.1-flameTime*2.4+seed*9.0))-.5,fine=noise(vec2(seed*31.0+vAt.x*5.0,up*6.0-flameTime*5.0))-.5;
  // A drop on a wick: full below, drawn out into a tongue that never stands still.
  float x=vAt.x-vAspect*.30*up*up+(lick*.42+fine*.10)*up*up,w=.40*sqrt(min(1.0,up*4.2))*pow(1.0-up,1.15)*(1.0+.30*lick+.18*fine)+.004;
  float d=abs(x)/w,rim=(1.0-smoothstep(.72,1.12,d))*smoothstep(-.005,.03,y)*(1.0-smoothstep(.93,1.0,y)),body=(1.0-smoothstep(.05,.92,d))*rim;
  float heart=(1.0-smoothstep(.0,.62,d))*smoothstep(.06,.20,y)*(1.0-smoothstep(.22,.66,y)),root=smoothstep(.17,.02,y);
  vec2 g=vec2(vAt.x*.92,(y-.32)*.86);float halo=exp(-dot(g,g)*8.0)*(1.0-smoothstep(.72,1.0,abs(vAt.x)))*smoothstep(-.40,-.12,y)*(1.0-smoothstep(1.18,1.5,y));
  // Deep colour at the rim, the pure tint inside, nearly white only at the heart; the root above the wick is dark.
  vec3 deep=vColour.rgb*vColour.rgb;c=(deep*.85*rim+mix(vColour.rgb,deep,.45)*1.05*body)*(1.0-.75*root)+vColour.rgb*halo*.11+mix(vColour.rgb,vec3(1.0),.80)*heart*vColour.a;cover=min(1.0,rim*(1.0-.6*root)+halo*.55);
 }else{
  float s=vAt.y*2.55-.35,flow=noise(vec2(vAt.x*3.2+seed*7.0,s*1.6-flameTime*1.15)),near=smoothstep(-.35,.02,s);
  float w=mix(.66,.16,smoothstep(-.1,2.1,s))+.10*(flow-.5),edge=exp(-pow(abs(vAt.x)/w,2.0)*2.6)*(1.0-smoothstep(.72,1.0,abs(vAt.x)));
  c=vColour.rgb*(.5*exp(-max(s,0.0)/.8)*near*edge*(.62+.76*flow)*(1.0-smoothstep(1.75,2.2,s)));
 }
 #ifdef USE_FOG
  power*=exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
 #endif
 c*=power*1.25;cover*=power;if(max(cover,max(c.r,max(c.g,c.b)))<.0015)discard;
 gl_FragColor=vec4(c,min(cover,1.0));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`});
}
const DARKNESS:readonly [number,number,number]=[0,0,0];
const ease=(from:number,to:number,step:number)=>from<to?Math.min(to,from+step):Math.max(to,from-step);
/** Draws all lanterns: one instanced body per build and one draw for every flame. Only what `sees` admits is submitted.
 * `lift` is the height of relief above the flat floor the game thinks in. */
export function createCrossingLanterns(scene:THREE.Scene,sites:readonly Site[],o:{finish:(m:THREE.MeshStandardMaterial)=>void;lift?:(x:number,z:number)=>number}){
 const time:Clock={value:0},grain=grainPicture(),ink=letters(),material=bodyMaterial(grain,ink.texture,time);o.finish(material);
 const height=sites.map(s=>o.lift?.(s.corner.x,s.corner.z)??0),colours=new Map(Object.entries(FLAME).map(([k,hex])=>[k,new THREE.Color(hex)])),pale=colours.get('none')!;
 const own=(m:THREE.Object3D)=>{m.frustumCulled=false;m.matrixAutoUpdate=false;
  // Heights are already in place: the terrace pass must not lift them again.
  m.userData.mountainLifted=m.userData.mountainTerrain=true;scene.add(m);};
 const dynamic=(count:number,size:number)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(count*size),size);a.setUsage(THREE.DynamicDrawUsage);return a;};
 const bodies=FAMILIES.map(family=>({family,members:sites.map((s,n)=>({s,n})).filter(m=>m.s.family===family)})).filter(f=>f.members.length).map(({family,members})=>{
  const geometry=lanternGeometry(family),count=members.length,glow=dynamic(count,4),sign=dynamic(count,4);geometry.setAttribute('lanternGlow',glow);geometry.setAttribute('lanternSign',sign);
  const mesh=new THREE.InstancedMesh(geometry,material,count);mesh.name='crossing-lantern-'+family;mesh.castShadow=mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);own(mesh);
  return {mesh,members,glow,sign,/** Height of a shade over its width, so that letters keep their shape. */aspect:{wood:2.1,stone:1.56,iron:1.88,paper:2.84}[family]};
 });
 const most=sites.length*(FLAMES+2),plane=new THREE.PlaneGeometry(1,1).translate(0,.5,0),flames=new THREE.InstancedBufferGeometry();
 flames.index=plane.index;flames.setAttribute('position',plane.getAttribute('position'));
 const at=dynamic(most,3),shape=dynamic(most,4),lean=dynamic(most,4),colour=dynamic(most,4),rows=dynamic(most,2);flames.setAttribute('flameAt',at);flames.setAttribute('flameShape',shape);flames.setAttribute('flameLean',lean);flames.setAttribute('flameColour',colour);flames.setAttribute('flameRow',rows);
 const fire=flameMaterial(time);const mesh=new THREE.Mesh(flames,fire);mesh.name='crossing-flames';mesh.renderOrder=3;own(mesh);
 // Everything that is seen moves toward what the rules say; nothing here decides anything.
 const life=sites.map(()=>({power:0,since:0,burst:0,flames:new Float32Array(FLAMES+1),x:0,z:0,size:.16,/** What it last burned with: a flame dies in its own colour. */tone:DARKNESS,bright:0}));let last=NaN,frames=0;
 const matrix=new THREE.Matrix4(),first=sites[0];
 return {
  /** `seconds` is the clock of the world: while time stands still, so do the flames. */
  update(l:CrossingLanterns,seconds:number,sees:(x:number,z:number,floor:number)=>boolean){
   const dt=Number.isFinite(last)?Math.max(0,Math.min(.1,seconds-last)):0,/** Without a flame lit in this run there is nothing to fade from: a new run must not begin with the last one dying down. */opening=!Number.isFinite(last)||!l.lit;last=seconds;time.value=seconds%4096;frames++;let n=0;
   const put=(x:number,y:number,z:number,h:number,offset:number,seed:number,power:number,lx:number,lz:number,bob:number,rise:number,c:THREE.Color,core:number,rx=0,rz=0)=>{at.setXYZ(n,x,y,z);shape.setXYZW(n,h,offset,seed,power);lean.setXYZW(n,lx,lz,bob,rise);colour.setXYZW(n,c.r,c.g,c.b,core);rows.setXY(n,rx,rz);n++;};
   for(let i=0;i<sites.length;i++){
    const v=life[i],state=l.states[i],r=l.readings[i],home=state==='homeward',on=home||state==='lit',instant=opening?9:0;
    v.power=ease(v.power,on?1:0,dt*(on?2.4:1.3)+instant);v.since=on?v.since+dt+instant:0;v.burst=ease(v.burst,state==='lighting'?1:0,dt*5);
    // One flame after the other, in step with the bells.
    for(let k=0;k<FLAMES;k++)v.flames[k]=ease(v.flames[k],on&&!home&&r&&k<r.count&&v.since>=.12+k*.35?1:0,dt*(on?3.2:1.6)+instant);
    const single=on&&(home||!!r&&r.count===0);v.flames[FLAMES]=ease(v.flames[FLAMES],single&&v.since>=.12?1:0,dt*(on?3.2:1.6)+instant);if(single)v.size=ease(v.size,home?.5:r!.upstairs?.62:.16,dt*1.2+instant);
    const pull=on&&r&&r.lean!==null?TILT:0,a=(r?.lean??0)*Math.PI/4,turn=opening?1:1-Math.exp(-dt*3.2);v.x+=(Math.sin(a)*pull-v.x)*turn;v.z+=(-Math.cos(a)*pull-v.z)*turn;
    const s=sites[i];if(!sees(s.corner.x,s.corner.z,0))continue;const {x,z}=s.corner,y=height[i]+1.29,tint=home?pale:colours.get(s.district.colour)!,quiver=1+.05*Math.sin(seconds*5.1+i*2.3)+.03*Math.sin(seconds*11.7+i);
    let row=0;for(let k=0;k<FLAMES;k++)row+=v.flames[k];const wide=Math.max(0,row-1)/2*SPACING,rx=Math.sign(s.position.x-x)*wide,rz=Math.sign(s.position.z-z)*wide;
    for(let k=0;k<FLAMES;k++)if(v.flames[k]>0)put(x,y,z,.34*(.35+.65*v.flames[k]),(k-(row-1)/2)*SPACING,i*.37+k*.61,v.flames[k]*quiver,v.x,v.z,.02*Math.sin(seconds*1.3+k*2.1+i)+.03*(k%2),0,tint,s.district.colour==='gold'?.8:1.2,rx,rz);
    if(v.flames[FLAMES]>0)put(x,y,z,v.size*(.35+.65*v.flames[FLAMES]),0,i*.37,v.flames[FLAMES]*quiver*(v.size<.3?.8:1),v.x,v.z,0,0,pale,1);
    if(v.burst>0)put(x,y,z,.10+.16*l.progress,0,i*.53,v.burst*.75,0,0,0,0,pale,.8);
    // The tongue of light lies in the middle of the crossing, where no wall cuts it off and everyone passes.
    const reach=Math.hypot(v.x,v.z)/TILT;if(reach>.05&&v.power>0){
     const p=s.position,dx=v.x/(reach*TILT),dz=v.z/(reach*TILT),ground=o.lift?.(p.x,p.z)??0;
     put(p.x,ground+.014,p.z,0,0,i*.37,v.power*Math.min(1,reach)*quiver,dx,dz,0,o.lift?(o.lift(p.x+dx*2.2,p.z+dz*2.2)-ground)/2.2:0,home||!r?.count?pale:tint,0);
    }
   }
   // One dark flame in the first frames lets the warm-up build the shader and fill the buffers.
   if(!n&&first&&frames<9)put(first.corner.x,0,first.corner.z,.1,0,0,0,0,0,0,0,pale,0);
   flames.instanceCount=n;mesh.visible=n>0;if(n)for(const b of [at,shape,lean,colour,rows]){b.clearUpdateRanges();b.addUpdateRange(0,n*b.itemSize);b.needsUpdate=true;}
   for(const b of bodies){
    let k=0;for(const {s,n:i} of b.members){
     if(frames>=9&&!sees(s.corner.x,s.corner.z,0))continue;const v=life[i],now=lanternLight(l.states[i],l.readings[i]);if(now.power){v.tone=now.color;v.bright=now.power>6?1:.55;}
     const glow=v.power*v.bright*(1+.05*Math.sin(seconds*5.1+i*2.3)),c=v.tone,letter=s.district.index;
     matrix.makeTranslation(s.corner.x,height[i],s.corner.z);b.mesh.setMatrixAt(k,matrix);b.glow.setXYZW(k,c[0]*glow,c[1]*glow,c[2]*glow,b.aspect);b.sign.setXYZW(k,letter%COLUMNS/COLUMNS,Math.floor(letter/COLUMNS)/COLUMNS,v.x,v.z);k++;
    }
    b.mesh.count=k;b.mesh.visible=k>0;if(k){b.mesh.instanceMatrix.needsUpdate=b.glow.needsUpdate=b.sign.needsUpdate=true;}
   }
  },
  dispose(){for(const b of bodies){b.mesh.removeFromParent();b.mesh.geometry.dispose();b.mesh.dispose();}mesh.removeFromParent();plane.dispose();flames.dispose();fire.dispose();material.dispose();grain.dispose();ink.dispose();},
 };
}
