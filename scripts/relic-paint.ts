import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {relicMaterial,relicPixel,relicShared} from '../app/relics/finish.ts';
import {RELICS,blueBead,redBead,type RelicName} from '../app/relics/geometry.ts';
import {PICTURE,SHOW_POSE,type RelicKind} from '../app/relics/motion.ts';
/** Runs in the browser of bake-relics.mjs and never reaches a visitor's page: paints the sheet that all relics share and takes
 * their portraits for the interface with the very shapes and shader of the game. */

/** One 1024² sheet for every painted or cast surface. Colour cells are sRGB colour, relief cells are grey height. */
type C=CanvasRenderingContext2D;
export function dice(seed:number){let s=seed>>>0;return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^s>>>15,s|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
/** A brush is 26 bristles that run dry one after another. points are [x,y,width]. */
export function brush(c:C,pts:readonly (readonly [number,number,number])[],ink:string,rnd:()=>number,dry=.35){
 const n=26,steps=[] as [number,number,number,number,number][];
 for(let i=0;i<pts.length-1;i++){const p0=pts[Math.max(0,i-1)],a=pts[i],b=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)],m=Math.max(3,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3));for(let k=0;k<m;k++){const t=k/m,f=(j:0|1|2)=>.5*(2*a[j]+(b[j]-p0[j])*t+(2*p0[j]-5*a[j]+4*b[j]-p3[j])*t*t+(3*a[j]-p0[j]-3*b[j]+p3[j])*t*t*t);steps.push([f(0),f(1),Math.max(.4,f(2)),0,0]);}}
 for(let i=0;i<steps.length;i++){const a=steps[Math.max(0,i-1)],b=steps[Math.min(steps.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;steps[i][3]=-(b[1]-a[1])/l;steps[i][4]=(b[0]-a[0])/l;}
 c.strokeStyle=ink;c.lineCap='round';
 for(let k=0;k<n;k++){const o=(k/(n-1)-.5)*2,runs=1-dry*rnd()*(.4+Math.abs(o)),gap=rnd()*40,j=(rnd()-.5)*.09;let open=false;c.globalAlpha=.80+.2*rnd();
  for(let i=1;i<steps.length;i++){const f=i/steps.length,a=steps[i-1],b=steps[i],skip=f>runs&&Math.sin(i*.55+gap)+Math.sin(i*.21+gap*3)>-.2;if(skip){open=false;continue;}c.lineWidth=Math.max(.7,b[2]*2/n*1.9);c.beginPath();c.moveTo(a[0]+a[3]*(o+j)*a[2],a[1]+a[4]*(o+j)*a[2]);c.lineTo(b[0]+b[3]*(o+j)*b[2],b[1]+b[4]*(o+j)*b[2]);c.stroke();open=true;}void open;}
 c.globalAlpha=1;
}
export function washi(c:C,x:number,y:number,w:number,h:number,tone:string,rnd:()=>number,age=1){
 c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.fillStyle=tone;c.fillRect(x,y,w,h);
 for(let i=0;i<w*h/900;i++){const a=x+rnd()*w,b=y+rnd()*h,l=14+rnd()*46,t=rnd()*6.28,q=t+(rnd()-.5)*1.6;c.strokeStyle=rnd()<.6?`rgba(255,250,234,${.05+.16*rnd()})`:`rgba(96,70,38,${.04+.12*rnd()})`;c.lineWidth=.5+rnd()*.9;c.beginPath();c.moveTo(a,b);c.quadraticCurveTo(a+Math.cos(t)*l*.5,b+Math.sin(t)*l*.5,a+Math.cos(t)*l*.5+Math.cos(q)*l*.5,b+Math.sin(t)*l*.5+Math.sin(q)*l*.5);c.stroke();}
 // Slow uneven tone: long soft strokes along the drying board, never a round stain.
 for(let i=0;i<7*age;i++){const b=y+rnd()*h,t=h*(.05+.12*rnd()),g=c.createLinearGradient(0,b-t,0,b+t),k=.03+.045*rnd(),ink=rnd()<.5?'122,92,48':'255,248,226';g.addColorStop(0,`rgba(${ink},0)`);g.addColorStop(.5,`rgba(${ink},${k})`);g.addColorStop(1,`rgba(${ink},0)`);c.save();c.translate(x+w/2,b);c.rotate((rnd()-.5)*.25);c.translate(-x-w/2,-b);c.fillStyle=g;c.fillRect(x-w,b-t,w*3,t*2);c.restore();}
 for(const [gx,gy,gw,gh] of [[0,0,w,0],[0,h,w,0],[0,0,0,h],[w,0,0,h]] as const)for(let i=0;i<4;i++){c.strokeStyle=`rgba(96,70,38,${.028*age})`;c.lineWidth=3+i*7;c.beginPath();c.moveTo(x+gx,y+gy);c.lineTo(x+gx+gw,y+gy+gh);c.stroke();}
 c.restore();
}
/** Carved seal: vermilion field, characters left as paper, chipped edge, uneven pressure. */
export function seal(c:C,x:number,y:number,s:number,text:readonly string[],font:string,rnd:()=>number){
 const l=document.createElement('canvas');l.width=l.height=s;const q=l.getContext('2d')!;q.fillStyle='#ab2318';q.beginPath();q.roundRect(1,1,s-2,s-2,s*.07);q.fill();q.globalCompositeOperation='destination-out';q.strokeStyle='#000';q.lineWidth=s*.028;q.strokeRect(s*.075,s*.075,s*.85,s*.85);q.font=`600 ${s*.40}px ${font}`;q.textAlign='center';q.textBaseline='middle';
 text.forEach((t,i)=>q.fillText(t,s*(i<2?.705:.295),s*(i%2?.715:.305)));for(let i=0;i<s*2.6;i++){q.globalAlpha=.25+rnd()*.7;q.beginPath();q.arc(rnd()*s,rnd()*s,rnd()*rnd()*s*.022+.3,0,7);q.fill();}for(let i=0;i<14;i++){const e=rnd()*4|0,p=rnd()*s;q.globalAlpha=1;q.beginPath();q.arc(e<2?p:e===2?0:s,e<2?(e?0:s):p,rnd()*s*.045,0,7);q.fill();}
 c.save();c.translate(x+s/2,y+s/2);c.rotate(-.035);c.globalAlpha=.93;c.drawImage(l,-s/2,-s/2);c.restore();
}
const INK='#17110d';
/** 封 drawn stroke by stroke in a 200-unit box. */
const FU:readonly (readonly [number,number,number])[][]=[
 [[22,38,5],[50,34,7],[98,28,4.5]],[[60,8,6],[61,40,7],[60,72,5]],[[14,76,7],[56,71,6],[106,62,8]],
 [[24,118,5],[56,113,7],[100,106,4.5]],[[61,88,6],[61,130,7.5],[59,168,6]],[[8,178,8],[50,170,6],[110,150,3]],
 [[112,72,6],[150,64,8],[196,54,5]],[[164,10,6],[167,70,9],[165,150,9],[160,186,7],[136,172,1.5]],[[124,104,3],[136,118,9],[142,130,6]]];
export function paintRelics(c:C,serif:string){
 const rnd=dice(7741);c.fillStyle='#fff';c.fillRect(0,0,1024,1024);
 // -- ward front 256×800
 washi(c,0,0,256,800,'#efe4c8',rnd);c.save();
 const at=(s:readonly (readonly [number,number,number])[],x:number,y:number,k:number)=>s.map(([a,b,w])=>[x+a*k,y+b*k,w*k] as const);
 c.fillStyle='#a3261a';c.font=`600 34px ${serif}`;c.textAlign='center';c.textBaseline='middle';c.fillText('奉',128,112);
 // 奉, one opening stroke that falls and turns once, 封, one short closing stroke. Nothing else: the paper is the charm.
 brush(c,[[128,146,3],[126,176,8],[92,204,6.5],[84,222,8],[128,232,9],[172,226,7.5],[168,206,5],[128,214,6],[127,258,8.5]],INK,rnd,.22);
 for(const s of FU)brush(c,at(s,26,268,1.03),INK,rnd,.36);
 brush(c,[[128,476,6],[130,512,9.5],[126,566,9],[121,602,6],[117,626,2]],INK,rnd,.55);
 c.font=`600 21px ${serif}`;c.fillStyle='rgba(23,17,13,.88)';'幽境祭殿'.split('').forEach((t,i)=>c.fillText(t,38,644+i*25));
 seal(c,86,676,84,['幽','境','之','印'],serif,rnd);c.restore();
 for(const y of [272,536]){const g=c.createLinearGradient(0,y-9,0,y+9);g.addColorStop(0,'rgba(80,52,24,0)');g.addColorStop(.48,'rgba(80,52,24,.26)');g.addColorStop(.52,'rgba(255,248,226,.30)');g.addColorStop(1,'rgba(255,248,226,0)');c.fillStyle=g;c.fillRect(0,y-9,256,18);}
 // -- ward back 128×400: bleed-through of the ink
 washi(c,256,0,128,400,'#e2d6b8',rnd);c.save();c.globalAlpha=.13;c.translate(384,0);c.scale(-.5,.5);c.drawImage(c.canvas,0,0,256,800,0,0,256,800);c.restore();
 // -- bell band 512×128 height: lotus petals over a key fret (white = cut away)
 c.fillStyle='#000';c.fillRect(0,832,512,128);
 for(let p=0;p<8;p++){const x=p*64+32;for(let i=0;i<4;i++){c.strokeStyle=`rgba(255,255,255,${[.35,.6,.85,1][i]})`;c.lineWidth=[7,5,3,1.6][i];c.beginPath();c.moveTo(x-28,930);c.bezierCurveTo(x-32,884,x-12,868,x,842);c.bezierCurveTo(x+12,868,x+32,884,x+28,930);c.stroke();c.beginPath();c.moveTo(x-15,930);c.bezierCurveTo(x-17,900,x-6,890,x,872);c.bezierCurveTo(x+6,890,x+17,900,x+15,930);c.stroke();}}
 c.strokeStyle='#fff';c.lineWidth=3;for(const y of [936,957]){c.beginPath();c.moveTo(0,y);c.lineTo(512,y);c.stroke();}for(let x=0;x<512;x+=16){c.strokeRect(x+3,941,9,11);}
 // -- mirror back 512×512 height at (512,0): moon, pine, waves, cast inscription
 c.save();c.beginPath();c.rect(512,0,512,512);c.clip();c.fillStyle='#3a3a3a';c.fillRect(512,0,512,512);c.translate(768,256);
 const raise=(path:()=>void,w:number,top=255)=>{for(let i=0;i<5;i++){const v=Math.round(58+(top-58)*(i+1)/5);c.strokeStyle=`rgb(${v},${v},${v})`;c.lineWidth=w*(1-i*.19);c.beginPath();path();c.stroke();}};c.lineCap=c.lineJoin='round';
 for(let i=0;i<6;i++){const v=70+i*14;c.fillStyle=`rgb(${v},${v},${v})`;c.beginPath();c.arc(70,-82,86-i*2.4,0,7);c.fill();}c.fillStyle='#3a3a3a';c.beginPath();c.arc(44,-96,74,0,7);c.fill();
 for(let row=0;row<6;row++)for(let i=-6;i<=6;i++){const x=i*62+(row%2)*31,y=104+row*28;for(const q of [29,20,11])raise(()=>c.arc(x,y+16,q,Math.PI,Math.PI*2),5.5,205);}
 raise(()=>{c.moveTo(-226,60);c.bezierCurveTo(-170,30,-150,-10,-96,-18);c.bezierCurveTo(-54,-24,-30,-50,18,-44);},17);raise(()=>{c.moveTo(-150,2);c.bezierCurveTo(-150,-50,-120,-74,-84,-96);},12);raise(()=>{c.moveTo(-96,-18);c.bezierCurveTo(-60,6,-30,10,4,4);},9);
 for(const [x,y,s] of [[-84,-104,1],[-126,-66,.85],[-40,-58,.95],[22,-50,1.1],[8,6,.9],[-176,18,.9],[-56,-128,.7]] as const)for(let i=-7;i<=7;i++){const a=-Math.PI/2+i*.2;raise(()=>{c.moveTo(x,y+10*s);c.lineTo(x+Math.cos(a)*40*s,y+10*s+Math.sin(a)*34*s);},4.4,235);}
 c.font=`600 46px ${serif}`;c.textAlign='center';c.textBaseline='middle';for(const [w,v] of [[9,110],[5,170],[2,235]] as const){c.strokeStyle=`rgb(${v},${v},${v})`;c.lineWidth=w;'幽境'.split('').forEach((t,i)=>c.strokeText(t,-176,-150+i*50));}c.fillStyle='#f6f6f6';'幽境'.split('').forEach((t,i)=>c.fillText(t,-176,-150+i*50));
 raise(()=>c.arc(0,0,243,0,7),10,225);c.restore();
 // -- three covers 256×256: brocade for the priest, printed paper for the child, oiled wrapper for the surveyor
 const cover=(x:number,y:number,ground:string,fig:(q:C)=>void,weave:number)=>{c.save();c.beginPath();c.rect(x,y,256,256);c.clip();c.fillStyle=ground;c.fillRect(x,y,256,256);c.translate(x,y);fig(c);for(let i=0;i<256;i+=2){c.fillStyle=`rgba(0,0,0,${weave})`;c.fillRect(0,i,256,1);c.fillStyle=`rgba(255,240,210,${weave*.35})`;c.fillRect(i,0,1,256);}for(let i=0;i<900;i++){c.fillStyle=rnd()<.7?`rgba(12,8,6,${rnd()*.28})`:`rgba(214,190,140,${rnd()*.16})`;c.fillRect(rnd()*256,rnd()*256,1+rnd()*4,1+rnd()*1.5);}for(let i=0;i<8;i++){const a=rnd()*256,b=rnd()*256,g=c.createRadialGradient(a,b,0,a,b,30+rnd()*40);g.addColorStop(0,'rgba(20,14,10,.34)');g.addColorStop(1,'rgba(20,14,10,0)');c.fillStyle=g;c.fillRect(0,0,256,256);}c.restore();};
 cover(512,512,'#1d2f2e',q=>{q.lineWidth=2.4;for(let j=-1;j<5;j++)for(let i=-1;i<5;i++){const a=i*64+(j%2)*32,b=j*64;q.strokeStyle='#a9823f';q.beginPath();q.moveTo(a+32,b);q.bezierCurveTo(a+66,b+18,a+66,b+46,a+32,b+64);q.bezierCurveTo(a-2,b+46,a-2,b+18,a+32,b);q.stroke();q.fillStyle='#b48c46';for(let k=0;k<8;k++){const t=k*.785;q.beginPath();q.ellipse(a+32+Math.cos(t)*9,b+32+Math.sin(t)*9,6.5,3.2,t,0,7);q.fill();}q.fillStyle='#7c2419';q.beginPath();q.arc(a+32,b+32,4,0,7);q.fill();}},.20);
 cover(768,512,'#8e3a2c',q=>{for(let i=0;i<26;i++){const a=(i*83)%256,b=(i*47+((i*i)%5)*21)%256,s=9+(i%3)*5;q.fillStyle=['#e0cfae','#d9a441','#cbb9c6','#33506b'][i%4];for(let k=0;k<5;k++){const t=k*1.2566+i;q.beginPath();q.arc(a+Math.cos(t)*s*.62,b+Math.sin(t)*s*.62,s*.46,0,7);q.fill();}q.fillStyle='#6b1f16';q.beginPath();q.arc(a,b,s*.2,0,7);q.fill();}},.06);
 cover(512,768,'#6f5836',q=>{q.strokeStyle='rgba(38,26,14,.5)';q.lineWidth=1.4;for(let i=0;i<9;i++){q.beginPath();q.moveTo(rnd()*256,0);for(let k=1;k<6;k++)q.lineTo(rnd()*60+i*24,k*52);q.stroke();}q.strokeStyle='rgba(120,30,22,.75)';q.lineWidth=3;q.strokeRect(40,60,120,54);q.fillStyle='rgba(120,30,22,.75)';q.font='600 30px '+serif;q.fillText('調査',68,98);},.10);
 // -- title slips 60×248
 ['宮司覚書','ひより日記','民俗調査'].forEach((t,i)=>{const x=768+i*72;washi(c,x,768,64,256,'#f0e7cf',rnd,.6);c.strokeStyle='rgba(40,26,16,.7)';c.lineWidth=1.5;c.strokeRect(x+5,773,54,246);c.fillStyle=INK;c.font=`600 ${i===1?36:42}px ${serif}`;c.textAlign='center';c.textBaseline='middle';t.split('').forEach((q,k,a)=>c.fillText(q,x+32,768+128+(k-(a.length-1)/2)*(i===1?43:52)));});
 c.fillStyle='#fff';c.fillRect(1000,1000,24,24);c.fillRect(1000,0,24,24);
}

// ---- Portraits ----------------------------------------------------------------------------------------------------------
type Portrait={relic:RelicName;pose:RelicKind;burn?:number};
/** Cells from left to right, row by row, as glyph.tsx names them. */
const PORTRAITS:readonly Portrait[]=[
 {relic:'blue',pose:'blue'},{relic:'red',pose:'red'},{relic:'gold',pose:'gold'},{relic:'mirror',pose:'mirror'},
 {relic:'bell',pose:'bell'},{relic:'ward',pose:'ward'},{relic:'scroll0',pose:'scroll'},{relic:'scroll1',pose:'scroll'},
 {relic:'scroll2',pose:'scroll'},{relic:'ward',pose:'ward',burn:.40},
];
const CELL=192,HEAP_FRAME=[.94,-.02] as const,HEAP_POSE=[.80,.35,0] as const;
/** The wrapper with what lay in it, heaped, never in a ring: a ring of beads makes a face. */
const HEAP=[['blue',-.10,.02,.3],['red',.085,.075,.9],['blue',.045,-.095,-.5]] as const,HEAPED=.27;
const canvasOf=(w:number,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const brushOf=(c:HTMLCanvasElement)=>{const x=c.getContext('2d')!;x.imageSmoothingQuality='high';return x;};
/** A subset font falls back in silence, and then the machine decides how the charm is written. */
function checkGlyphs(family:string){
 const draw=(font:string,text:string)=>{const x=brushOf(canvasOf(64));x.font=`600 48px ${font}`;x.textBaseline='top';x.fillText(text,4,4);return x.getImageData(0,0,64,64).data.join();};
 const missing=[...new Set('奉幽境祭殿之印宮司覚書ひより日記民俗調査')].filter(t=>draw(family,t)===draw('serif',t));if(missing.length)throw new Error('The font lacks '+missing.join(''));
}
const light=(color:string,power:number,...at:[number,number,number])=>{const l=new THREE.DirectionalLight(color,power);l.position.set(...at);return l;};
/** Just under 1: the lamps of a portrait shine as they are, without the shade a torch gets close by. */
const STUDIO=.999;
export async function bakeRelics(font:string){
 document.fonts.add(await new FontFace('Relic Serif',`url(${font})`,{weight:'200 900'}).load());checkGlyphs("'Relic Serif'");
 const sheet=canvasOf(1024),half=canvasOf(512);paintRelics(sheet.getContext('2d')!,"'Relic Serif'");brushOf(half).drawImage(sheet,0,0,512,512);
 // The portraits are taken from the sheet as it is delivered, with the marks its compression leaves.
 const large=sheet.toDataURL('image/webp',.8),image=new Image();image.src=large;await image.decode();
 const paint=new THREE.Texture(image);paint.colorSpace=THREE.SRGBColorSpace;paint.anisotropy=4;paint.needsUpdate=true;
 const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:true});renderer.setSize(CELL*2,CELL*2);renderer.setClearColor(0,0);renderer.toneMapping=THREE.AgXToneMapping;renderer.toneMappingExposure=1.1;
 const shared=relicShared();shared.relicPaint.value=paint;shared.relicPixel.value=relicPixel(24,CELL*2);shared.relicTime.value=.45;shared.relicGain.value.x=.85;
 const environment=new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.04).texture,pictures=canvasOf(CELL*4,CELL*3),page=brushOf(pictures);
 const take=(cell:number,thing:THREE.Object3D,height:number,middle:number)=>{
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-height/2,height/2,height/2+middle,middle-height/2,.1,10);camera.position.z=3;scene.environment=environment;scene.environmentIntensity=.065;
  scene.add(new THREE.HemisphereLight('#b9c4d0','#4a3420',.8),light('#ffd8a8',2.6,-1,1.6,1.6),light('#9fc4e8',1.1,1.6,.3,-1),thing);
  renderer.render(scene,camera);page.drawImage(renderer.domElement,cell%4*CELL,Math.floor(cell/4)*CELL,CELL,CELL);
 };
 PORTRAITS.forEach(({relic,pose,burn},cell)=>{
  const thing=new THREE.Mesh(RELICS[relic]('near',pose==='scroll'?'none':'loop').geometry(),relicMaterial(shared,{burn,held:STUDIO}));
  thing.rotation.set(...SHOW_POSE[pose],'YXZ');take(cell,thing,...PICTURE[pose]);
 });
 const heap=new THREE.Group(),plain=relicMaterial(shared,{held:STUDIO}),cloth=RELICS.bundle('near').geometry();
 // Only the cloth, both faces of it: without its torn cord and the tall line.
 cloth.setDrawRange(0,26*26*6*2);heap.add(new THREE.Mesh(cloth,plain));
 HEAP.forEach(([color,x,z,turn],i)=>{const m=new THREE.Mesh((color==='blue'?blueBead:redBead)('near','none',HEAPED).geometry(),plain);m.position.set(x,.055+.02*i,z);m.rotation.set(-Math.PI/2+.14,.06,turn,'YXZ');heap.add(m);});
 heap.rotation.set(...HEAP_POSE);take(PORTRAITS.length,heap,...HEAP_FRAME);
 return {'relics/atlas-1024.webp':large,'relics/atlas-512.webp':half.toDataURL('image/webp',.8),'ui/relics.webp':pictures.toDataURL('image/webp',.82)};
}
