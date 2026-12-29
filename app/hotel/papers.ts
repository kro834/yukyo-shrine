import * as THREE from 'three';
import {seededRandom} from '../seeded-random.ts';

/** What the printer and the weaver delivered to the hotel, drawn once when the house is raised: the damask of the walls and
 * the runner of the corridors in black and white, because every wing dyes them in its own colour, and one sheet with
 * everything that is printed: pictures, numbers, plates, a newspaper. */
type Pen=CanvasRenderingContext2D;
/** A piece of the sheet, in pixels from its upper left corner. */
export type Print=readonly [x:number,y:number,w:number,h:number];
export const SHEET=512;
export const PICTURES:readonly Print[]=[[0,0,180,120],[180,0,180,120],[360,0,152,120],[0,120,120,170],[120,120,120,170],[240,120,120,170]];
export const NEWSPAPER:Print=[360,120,112,150];
/** Sixteen rooms: 301 to 316. */
export const numberOf=(n:number):Print=>[(n&7)*64,290+(n>>3&1)*32,64,32];
export const TAG:Print=[472,120,40,96];
export const CLOCK:Print=[0,354,96,96];
export const SPINES:Print=[96,354,256,64];
export const LABELS:Print=[96,418,256,32];
export const PLATES={linen:[352,354,160,32],kitchen:[352,386,160,32],staff:[352,418,160,32],bath:[0,450,160,32],archive:[160,450,160,32],dining:[320,450,160,32]} as const satisfies Record<string,Print>;
/** Every character on the sheet. */
export const printText='起こさないでください天気予報幽境ホテル新聞明日雨リネン室厨房関係者以外立入禁止浴場保管庫食堂0123456789';
const face=(px:number)=>`600 ${px}px "Yukyo Mincho","Yu Mincho","Hiragino Mincho ProN",serif`;

function canvas(w:number,h:number):Pen|null{
  if(typeof document==='undefined')return null;
  const c=document.createElement('canvas');c.width=w;c.height=h;const pen=c.getContext?.('2d');return pen?.createLinearGradient&&pen.ellipse?pen:null;
}
/** One leaf of the damask, from its foot at 0,0 upwards. */
function leaf(p:Pen,x:number,y:number,angle:number,l:number,w:number){
  p.save();p.translate(x,y);p.rotate(angle);p.beginPath();p.moveTo(0,0);p.bezierCurveTo(w,-l*.25,w*.8,-l*.7,0,-l);p.bezierCurveTo(-w*.8,-l*.7,-w,-l*.25,0,0);p.fill();p.restore();
}
function medallion(p:Pen,x:number,y:number,s:number){
  for(const a of [0,.62,-.62,1.25,-1.25])leaf(p,x,y+18*s,a,(a?46:60)*s*(1-Math.abs(a)*.16),13*s);
  for(const a of [Math.PI,2.45,-2.45])leaf(p,x,y+16*s,a,(a===Math.PI?34:28)*s,9*s);
  p.beginPath();p.arc(x,y+17*s,6*s,0,7);p.fill();
}
/** A repeat of .60 m: medallions set like bricks between two ribbons that swell and narrow. */
function paintDamask(p:Pen){
  p.fillStyle='#b9b9b9';p.fillRect(0,0,256,256);
  p.fillStyle='rgba(255,255,255,.42)';p.strokeStyle='rgba(255,255,255,.34)';
  for(const [x,y] of [[64,64],[192,192]])for(const ox of [-256,0,256])for(const oy of [-256,0,256])medallion(p,x+ox,y+oy,1);
  p.lineWidth=5;for(const o of [0,128,256])for(const s of [-1,1]){p.beginPath();for(let y=-8;y<=264;y+=8){const x=o+s*(26+20*Math.cos((y/256+(o===128?.5:0))*Math.PI*2));y<0?p.moveTo(x,y):p.lineTo(x,y);}p.stroke();}
  // Silk thread: a wall of flat colour would be paint.
  p.fillStyle='rgba(0,0,0,.05)';for(let x=0;x<256;x+=2)p.fillRect(x,0,1,256);
}
/** 1.9 m across from the lower to the upper edge, .95 m along: two borders, and between them stars in a net. */
function paintRunner(p:Pen){
  p.fillStyle='#8c8c8c';p.fillRect(0,0,256,512);
  const band=(y:number,h:number,c:string)=>{p.fillStyle=c;p.fillRect(0,y,256,h);p.fillRect(0,512-y-h,256,h);};
  band(0,14,'#4a4a4a');band(14,5,'#e4e4e4');band(19,38,'#5e5e5e');band(57,5,'#e4e4e4');band(62,8,'#4a4a4a');
  p.fillStyle='#c9c9c9';for(let x=0;x<256;x+=32)for(const y of [38,474]){p.save();p.translate(x+16,y);p.rotate(Math.PI/4);p.fillRect(-8,-8,16,16);p.fillStyle='#5e5e5e';p.fillRect(-3.5,-3.5,7,7);p.restore();p.fillStyle='#c9c9c9';}
  p.save();p.beginPath();p.rect(0,72,256,368);p.clip();p.strokeStyle='rgba(225,225,225,.42)';p.lineWidth=3;
  for(let k=-3;k<8;k++)for(const s of [-1,1]){p.beginPath();p.moveTo(s>0?0:256,64+k*92-32);p.lineTo(s>0?256:0,64+k*92+92*2.78-32);p.stroke();}
  for(let r=0;r<5;r++)for(let c=-1;c<3;c++){
    const x=c*128+(r&1?64:0)+32,y=72+r*92;p.save();p.translate(x,y);p.fillStyle='rgba(235,235,235,.62)';for(let i=0;i<8;i++)leaf(p,0,0,i*Math.PI/4,i&1?17:27,6);p.fillStyle='#565656';p.beginPath();p.arc(0,0,5,0,7);p.fill();p.restore();
  }
  p.restore();p.fillStyle='rgba(0,0,0,.09)';for(let y=0;y<512;y+=3)p.fillRect(0,y,256,1);
}
function framed(p:Pen,[x,y,w,h]:Print,paper:string,draw:(w:number,h:number)=>void){
  p.save();p.beginPath();p.rect(x,y,w,h);p.clip();p.translate(x,y);p.fillStyle=paper;p.fillRect(0,0,w,h);draw(w,h);p.restore();
}
const sky=(p:Pen,w:number,h:number,a:string,b:string)=>{const g=p.createLinearGradient(0,0,0,h);g.addColorStop(0,a);g.addColorStop(1,b);p.fillStyle=g;p.fillRect(0,0,w,h);};
const ridge=(p:Pen,random:()=>number,w:number,h:number,y:number,rough:number,c:string)=>{p.fillStyle=c;p.beginPath();p.moveTo(0,h);let v=y;for(let x=0;x<=w;x+=6){v+=(random()-.5)*rough+(y-v)*.08;p.lineTo(x,v);}p.lineTo(w,h);p.fill();};
/** Six views as they hang in every house of this price: browned, dim, and at a second look all without anybody. */
function paintPictures(p:Pen,random:()=>number){
  framed(p,PICTURES[0],'#2b2a24',(w,h)=>{// The lake at the hour when the boats are in.
    sky(p,w,h,'#4b4a3f','#8d8263');ridge(p,random,w,h,h*.46,9,'#4c4a3c');ridge(p,random,w,h,h*.56,5,'#33342b');p.fillStyle='#6f6a53';p.fillRect(0,h*.64,w,h*.36);
    p.fillStyle='rgba(30,30,24,.5)';for(let i=0;i<26;i++)p.fillRect(random()*w,h*(.66+random()*.33),12+random()*40,1.4);p.fillStyle='#211f19';p.fillRect(w*.62,h*.72,34,4);p.fillRect(w*.72,h*.5,1.6,h*.23);
  });
  framed(p,PICTURES[1],'#2a2722',(w,h)=>{// The hotel itself in its first winter; every window is dark but one.
    sky(p,w,h,'#3d3f40','#6d6a5e');ridge(p,random,w,h,h*.5,7,'#35362f');p.fillStyle='#8b8574';p.fillRect(w*.2,h*.34,w*.6,h*.46);p.fillStyle='#46423a';p.beginPath();p.moveTo(w*.16,h*.34);p.lineTo(w*.26,h*.18);p.lineTo(w*.74,h*.18);p.lineTo(w*.84,h*.34);p.fill();
    for(let i=0;i<8;i++)for(let j=0;j<3;j++){p.fillStyle=i===5&&j===1?'#d9b878':'#2a2925';p.fillRect(w*(.235+i*.071),h*(.4+j*.13),6,9);}p.fillStyle='#a8a391';p.fillRect(0,h*.8,w,h*.2);
  });
  framed(p,PICTURES[2],'#3a342a',(w,h)=>{// Fruit nobody ate.
    sky(p,w,h,'#28231d','#3f352a');p.fillStyle='#6a5842';p.fillRect(0,h*.7,w,h*.3);for(const [x,y,r,c] of [[.36,.62,17,'#7a4a2c'],[.52,.64,15,'#8a7038'],[.62,.58,18,'#6d3a2a'],[.47,.5,13,'#5f6a3a']] as const){const g=p.createRadialGradient(w*x-5,h*y-6,2,w*x,h*y,r);g.addColorStop(0,'#c0a070');g.addColorStop(.35,c);g.addColorStop(1,'#1d1812');p.fillStyle=g;p.beginPath();p.arc(w*x,h*y,r,0,7);p.fill();}
  });
  const flower=(q:Print,c:string,n:number)=>framed(p,q,'#b5a988',(w,h)=>{// A page out of a herbarium.
    p.strokeStyle='#4c5236';p.lineWidth=2;p.beginPath();p.moveTo(w*.5,h*.92);p.quadraticCurveTo(w*.42,h*.6,w*.52,h*.26);p.stroke();p.fillStyle='#5a6040';for(let i=0;i<7;i++)leaf(p,w*(.47+.01*i),h*(.82-i*.07),(i&1?1:-1)*(1.1-i*.05),34-i*2,7);
    p.fillStyle=c;for(let i=0;i<n;i++)leaf(p,w*.52,h*.25,i*Math.PI*2/n,24,6);p.fillStyle='#5b4a2a';p.beginPath();p.arc(w*.52,h*.25,5,0,7);p.fill();p.fillStyle='#6b6048';for(let i=0;i<3;i++)p.fillRect(w*.3,h*(.95+i*.013)-3,w*.4-i*8,1);
  });
  flower(PICTURES[3],'#7a3b30',9);flower(PICTURES[4],'#6a6a80',6);
  framed(p,PICTURES[5],'#20242a',(w,h)=>{// Moon over cedars.
    sky(p,w,h,'#1f262c','#4e544c');p.fillStyle='#cfc8a6';p.beginPath();p.arc(w*.6,h*.27,15,0,7);p.fill();for(let i=0;i<9;i++){const x=w*(i+.3+random()*.5)/9,t=h*(.42+random()*.2);p.fillStyle=i&1?'#1a201c':'#252c26';p.beginPath();p.moveTo(x,t);p.lineTo(x+13,h);p.lineTo(x-13,h);p.fill();}
  });
  // Old varnish: brown over everything, darker towards the frame.
  for(const [x,y,w,h] of PICTURES){const g=p.createRadialGradient(x+w/2,y+h/2,h*.2,x+w/2,y+h/2,w*.7);g.addColorStop(0,'rgba(60,42,18,.12)');g.addColorStop(1,'rgba(18,11,4,.62)');p.fillStyle=g;p.fillRect(x,y,w,h);}
}
function paintSheet(p:Pen){
  const random=seededRandom(0x71c3a);p.fillStyle='#8a8272';p.fillRect(0,0,SHEET,SHEET);paintPictures(p,random);p.textAlign='center';p.textBaseline='middle';
  framed(p,NEWSPAPER,'#bdb7a4',(w,h)=>{p.fillStyle='#26231d';p.font=face(17);p.fillText('幽境新聞',w/2,14);p.fillRect(6,25,w-12,1.5);p.font=face(11);p.fillText('明日の天気 雨',w/2,36);p.fillStyle='#5d594e';p.fillRect(8,46,44,34);p.fillStyle='rgba(38,35,29,.7)';for(let c=0;c<4;c++)for(let i=0;i<24;i++)if(!(c<2&&i<9))p.fillRect(8+c*25,47+i*4.1,20-(i%7===6?8:0),1.5);});
  for(let n=0;n<16;n++)framed(p,numberOf(n),'#7c6b48',(w,h)=>{p.strokeStyle='#3a2f1c';p.lineWidth=2;p.strokeRect(3,3,w-6,h-6);p.fillStyle='#1c150c';p.font=face(23);p.fillText(String(301+n),w/2,h/2+1);});
  framed(p,TAG,'#6d2620',(w,h)=>{p.fillStyle='#1d0e0b';p.beginPath();p.arc(w/2,14,8,0,7);p.fill();p.fillStyle='#d8c9a6';p.font=face(10);for(const [i,k] of Array.from('起こさないで').entries())p.fillText(k,w*.66,32+i*10.5);for(const [i,k] of Array.from('ください').entries())p.fillText(k,w*.3,43+i*10.5);});
  framed(p,CLOCK,'#1a1511',(w)=>{const m=w/2;p.fillStyle='#cdc3a6';p.beginPath();p.arc(m,m,43,0,7);p.fill();p.strokeStyle=p.fillStyle='#221b12';p.lineWidth=2;p.beginPath();p.arc(m,m,40,0,7);p.stroke();
    for(let i=0;i<12;i++){p.save();p.translate(m,m);p.rotate(i*Math.PI/6);p.fillRect(-1.2,-38,2.4,i%3?6:11);p.restore();}p.lineCap='round';for(const [a,l,b] of [[2.27*Math.PI/6*1,20,4],[23*Math.PI/30,32,2.4]]){p.lineWidth=b;p.beginPath();p.moveTo(m,m);p.lineTo(m+Math.sin(a)*l,m-Math.cos(a)*l);p.stroke();}});
  // Backs of ledgers, and the necks of bottles that lie in their racks.
  framed(p,SPINES,'#14100c',(w,h)=>{let x=1;while(x<w-6){const b=7+random()*9,t=random()*7,c=['#4a2a20','#3a3a2a','#2a3338','#5b4a30','#46302a'][Math.floor(random()*5)];p.fillStyle=c;p.fillRect(x,t,b-1,h-t);p.fillStyle='rgba(255,240,200,.10)';p.fillRect(x+1,t,1.5,h-t);p.fillStyle='#a08b5a';p.fillRect(x+1,t+9,b-3,1.4);p.fillRect(x+1,h-10,b-3,1.4);if(b>10){p.fillStyle='#b8ab88';p.fillRect(x+2,t+15,b-5,14);}x+=b;}});
  framed(p,LABELS,'#0d0b09',(w,h)=>{for(let i=0;i<16;i++){const x=8+i*16;p.fillStyle=['#2f3a2a','#1d2420','#3a2a20'][i%3];p.beginPath();p.arc(x,h/2,7,0,7);p.fill();p.fillStyle=['#6e2622','#8a7a48','#2a2a30'][Math.floor(random()*3)];p.beginPath();p.arc(x,h/2,3.8,0,7);p.fill();}});
  for(const [q,text] of [[PLATES.linen,'リネン室'],[PLATES.kitchen,'厨房'],[PLATES.staff,'関係者以外立入禁止'],[PLATES.bath,'浴場'],[PLATES.archive,'保管庫'],[PLATES.dining,'食堂']] as const)framed(p,q,'#23211c',(w,h)=>{p.strokeStyle='#8f7f58';p.lineWidth=1.5;p.strokeRect(3,3,w-6,h-6);p.fillStyle='#c6b68c';p.font=face(text.length>6?15:19);p.fillText(text,w/2,h/2+1);});
}
function picture(name:string,w:number,h:number,paint:(p:Pen)=>void,letters=false):THREE.Texture|null{
  const pen=canvas(w,h);if(!pen)return null;const t=new THREE.CanvasTexture(pen.canvas);t.name=name;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;paint(pen);
  if(!letters){t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
  const fonts=document.fonts;let gone=false;t.addEventListener('dispose',()=>{gone=true;});
  // The same stream at every drawing, or the pictures would change on the walls when the font arrives.
  if(fonts?.load&&!fonts.check(face(20),printText))void fonts.load(face(20),printText).then(f=>{if(f.length&&!gone){paint(pen);t.needsUpdate=true;}},()=>{});
  return t;
}
/** Hangs the three pictures on their materials. Without a document the plain colours stay. */
export function dressHotel(mats:Record<'hotelPaper'|'hotelRug'|'hotelPrint',THREE.MeshStandardMaterial>){
  for(const [key,name,w,h,paint,letters] of [['hotelPaper','hotel-damask',256,256,paintDamask,false],['hotelRug','hotel-runner',256,512,paintRunner,false],['hotelPrint','hotel-sheet',SHEET,SHEET,paintSheet,true]] as const){
    if(mats[key].map)continue;const map=picture(name,w,h,paint,letters);if(map){mats[key].map=map;mats[key].needsUpdate=true;}
  }
}
