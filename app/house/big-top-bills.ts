import * as THREE from 'three';
import {seededRandom} from '../seeded-random.ts';

/** One picture for everything painted in the big top: the arch over the northern way, the boards over the others, four bill
 * posters and the marks in chalk. What is not painted is cut out, so an arch or a torn poster needs no more than a card. */
const SIZE=1024;
type Box=readonly [x:number,y:number,w:number,h:number];
const ARCH:Box=[0,0,1024,352],SIGNS:Box=[0,352,512,96],POSTERS:Box=[0,544,256,416],CHALK:Box=[0,960,256,64];
/** What lies behind the four ways out, as the stations of the small railway are named: north, south, west, east. */
export const WAYS=['北幕','南口','裏舞台','見世物小屋'] as const;
const BILLS=['綱渡り','猛獣','道化','本日休演'] as const;
/** Every character of this file, for the font. */
export const billText=()=>[...new Set(['大天幕',...WAYS,...BILLS].join(''))].join('');
/** An upright card with its middle at the origin, to be looked at from +z. */
function card([x,y,w,h]:Box,width:number,height:number){
  const g=new THREE.PlaneGeometry(width,height),uv=g.getAttribute('uv'),edge=1.5;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(x+edge+uv.getX(i)*(w-edge*2))/SIZE,1-(y+edge+(1-uv.getY(i))*(h-edge*2))/SIZE);
  g.userData.surfaceUV='authored';return g;
}
export const archCard=(width:number,height:number)=>card(ARCH,width,height);
export const wayCard=(way:number,width:number,height:number)=>card([SIGNS[0]+way%2*SIGNS[2],SIGNS[1]+(way>>1)*SIGNS[3],SIGNS[2],SIGNS[3]],width,height);
export const posterCard=(pick:number,width:number,height:number)=>card([pick%4*POSTERS[2],POSTERS[1],POSTERS[2],POSTERS[3]],width,height);
export const chalkCard=(pick:number,width:number,height:number)=>card([pick%4*CHALK[2],CHALK[1],CHALK[2],CHALK[3]],width,height);

type Pen=CanvasRenderingContext2D;
const face=(px:number)=>`600 ${px}px "Yukyo Mincho","Yu Mincho","Hiragino Mincho ProN",serif`;
const RED='#7a2a26',DEEP='#43181b',IVORY='#d3c19a',GOLD='#a8823f',INK='#1d1412';
/** Rubbed and weathered: flakes of the ground and long scratches, only where something is painted. */
function wear(pen:Pen,random:()=>number,[x,y,w,h]:Box,n:number,stains=9){
  pen.save();pen.globalCompositeOperation='source-atop';
  for(let i=0;i<n;i++){pen.globalAlpha=.08+random()*.28;pen.fillStyle=random()<.6?'#2a1c17':'#c8b48a';const long=random()<.3;pen.fillRect(x+random()*w,y+random()*h,long?1:1+random()*4,long?6+random()*34:1+random()*4);}
  for(let i=0;i<stains;i++){const cx=x+random()*w,cy=y+random()*h,r=20+random()*70,g=pen.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,'rgba(24,14,12,.42)');g.addColorStop(1,'rgba(24,14,12,0)');pen.globalAlpha=1;pen.fillStyle=g;pen.fillRect(Math.max(x,cx-r),Math.max(y,cy-r),Math.min(w,r*2),Math.min(h,r*2));}
  pen.restore();
}
function star(pen:Pen,x:number,y:number,r:number,points=5){pen.beginPath();for(let i=0;i<points*2;i++){const a=i*Math.PI/points-Math.PI/2,q=i%2?r*.42:r;pen.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q);}pen.closePath();pen.fill();}
/** A white face with closed eyes. Nothing in it says whether it sleeps. */
function mask(pen:Pen,x:number,y:number,r:number){
  pen.fillStyle='#d8ccb2';pen.beginPath();pen.ellipse(x,y,r*.78,r,0,0,7);pen.fill();
  pen.strokeStyle=INK;pen.lineWidth=r*.055;for(const s of [-1,1]){pen.beginPath();pen.arc(x+s*r*.34,y-r*.20,r*.19,.25,Math.PI-.25);pen.stroke();pen.beginPath();pen.moveTo(x+s*r*.34,y+r*.05);pen.lineTo(x+s*r*.34,y+r*.34);pen.stroke();pen.fillStyle='#8c3a33';pen.beginPath();pen.arc(x+s*r*.45,y+r*.24,r*.12,0,7);pen.fill();}
  pen.fillStyle='#8a2723';pen.beginPath();pen.ellipse(x,y+r*.60,r*.20,r*.08,0,0,7);pen.fill();pen.beginPath();pen.arc(x,y+r*.16,r*.10,0,7);pen.fill();
}
function paintArch(pen:Pen,random:()=>number){
  const [,,w,h]=ARCH,edge=(d:number)=>{pen.beginPath();pen.moveTo(d,h-d);pen.lineTo(d,150);pen.quadraticCurveTo(26+d,118+d,96,122+d);pen.quadraticCurveTo(190,60+d,300,66+d);pen.quadraticCurveTo(420,8+d,512,4+d);
    pen.quadraticCurveTo(604,8+d,724,66+d);pen.quadraticCurveTo(834,60+d,928,122+d);pen.quadraticCurveTo(w-26-d,118+d,w-d,150);pen.lineTo(w-d,h-d);pen.lineTo(812+d,h-d);pen.bezierCurveTo(800+d,264-d,224-d,264-d,212-d,h-d);pen.closePath();};
  edge(2);pen.fillStyle=GOLD;pen.fill();edge(15);pen.fillStyle=DEEP;pen.fill();
  pen.save();edge(21);pen.clip();
  for(let i=0;i<40;i++){const a=Math.PI+i/40*Math.PI,b=a+Math.PI/80;pen.fillStyle=i%2?RED:'#8d3a30';pen.beginPath();pen.moveTo(512,h);pen.lineTo(512+Math.cos(a)*900,h+Math.sin(a)*900);pen.lineTo(512+Math.cos(b+Math.PI/80)*900,h+Math.sin(b+Math.PI/80)*900);pen.fill();}
  pen.restore();
  pen.textAlign='center';pen.textBaseline='middle';pen.font=face(148);
  for(const [i,k] of Array.from('大天幕').entries()){const x=512+(i-1)*166,y=166-(i===1?14:0);pen.lineWidth=16;pen.strokeStyle=INK;pen.strokeText(k,x,y);pen.fillStyle=IVORY;pen.fillText(k,x,y);}
  mask(pen,152,232,72);mask(pen,872,232,72);pen.fillStyle=GOLD;for(const x of [262,762])star(pen,x,112,23);star(pen,512,44,19);
  for(const x of [42,58,966,982])for(let y=190;y<330;y+=46)star(pen,x+(x<512?6:-6),y,x===42||x===982?7:4);
  wear(pen,random,ARCH,900);
}
function paintWay(pen:Pen,random:()=>number,text:string,box:Box){
  const [x,y,w,h]=box;pen.fillStyle=GOLD;pen.fillRect(x+3,y+3,w-6,h-6);pen.fillStyle=IVORY;pen.fillRect(x+9,y+9,w-18,h-18);pen.strokeStyle=RED;pen.lineWidth=4;pen.strokeRect(x+18,y+18,w-36,h-36);
  pen.fillStyle=RED;for(const s of [x+44,x+w-44])star(pen,s,y+h/2,15);
  const letters=Array.from(text),step=Math.min(104,(w-150)/letters.length);pen.font=face(66);pen.textAlign='center';pen.textBaseline='middle';pen.fillStyle=INK;for(const [i,k] of letters.entries())pen.fillText(k,x+w/2+(i-(letters.length-1)/2)*step,y+h/2+3);
  wear(pen,random,box,170,2);
}
/** Paper that somebody has begun to tear off. */
function sheet(pen:Pen,random:()=>number,[x,y,w,h]:Box,colour:string){
  pen.beginPath();pen.moveTo(x+6,y+6);for(let i=1;i<=12;i++)pen.lineTo(x+6+(w-12)*i/12,y+5+random()*4);for(let i=1;i<=14;i++)pen.lineTo(x+w-6-random()*4,y+6+(h-12)*i/14);
  const torn=.25+random()*.4;for(let i=1;i<=16;i++){const t=i/16;pen.lineTo(x+w-6-(w-12)*t,y+h-7-(t>torn?0:46*(1-t/torn))-random()*8);}pen.closePath();pen.fillStyle=colour;pen.fill();
}
function paintPoster(pen:Pen,random:()=>number,pick:number,box:Box){
  const [x,y,w,h]=box,mx=x+w/2;sheet(pen,random,box,pick===3?'#b9a983':'#b8a077');pen.save();pen.globalCompositeOperation='source-atop';
  const write=(text:string,px:number,cx:number,top:number,colour:string)=>{pen.font=face(px);pen.textAlign='center';pen.textBaseline='middle';pen.fillStyle=colour;for(const [i,k] of Array.from(text).entries())pen.fillText(k,cx,top+(i+.5)*px*1.06);};
  if(pick<3){pen.strokeStyle=RED;pen.lineWidth=7;pen.strokeRect(x+16,y+16,w-32,h-32);}
  if(pick===0){
    pen.fillStyle='#a23b2c';pen.beginPath();pen.arc(mx-18,y+150,84,0,7);pen.fill();pen.strokeStyle=INK;pen.lineWidth=3;pen.beginPath();pen.moveTo(x+18,y+262);pen.quadraticCurveTo(mx,y+288,x+w-18,y+250);pen.stroke();
    // Nobody is on the rope, the parasol walks alone.
    pen.fillStyle=INK;pen.beginPath();pen.arc(mx-18,y+178,46,Math.PI,0);pen.closePath();pen.fill();pen.lineWidth=4;pen.beginPath();pen.moveTo(mx-18,y+176);pen.lineTo(mx-14,y+272);pen.stroke();write(BILLS[0],58,x+w-52,y+34,INK);write('大天幕',24,x+40,y+300,RED);
  }else if(pick===1){
    pen.fillStyle='#c07a2f';pen.fillRect(x+30,y+34,w-60,220);pen.fillStyle=INK;for(let i=0;i<9;i++){const v=y+44+i*24;for(const s of [-1,1]){pen.beginPath();pen.moveTo(mx+s*98,v);pen.quadraticCurveTo(mx+s*50,v+16,mx+s*(18+random()*22),v+6);pen.quadraticCurveTo(mx+s*56,v+26,mx+s*98,v+14);pen.fill();}}
    for(const s of [-1,1]){pen.fillStyle='#e6d68c';pen.beginPath();pen.ellipse(mx+s*42,y+128,20,12,s*.25,0,7);pen.fill();pen.fillStyle=INK;pen.beginPath();pen.ellipse(mx+s*42,y+128,4,11,0,0,7);pen.fill();}
    for(let i=0;i<7;i++)pen.fillRect(x+34+i*31,y+30,6,228);write(BILLS[1],72,mx,y+262-8,RED);
  }else if(pick===2){
    pen.fillStyle=RED;for(let i=0;i<14;i++){const a=i/14*Math.PI*2;pen.beginPath();pen.arc(mx+Math.cos(a)*62,y+220+Math.sin(a)*22,20,0,7);pen.fill();}mask(pen,mx,y+142,84);pen.fillStyle=INK;pen.beginPath();pen.moveTo(mx-34,y+66);pen.lineTo(mx,y+20);pen.lineTo(mx+34,y+66);pen.fill();write(BILLS[2],70,mx,y+254,INK);
  }else{pen.fillStyle=INK;write(BILLS[3],84,mx,y+22,INK);pen.fillStyle='rgba(140,36,30,.8)';pen.fillRect(x+w-70,y+h-104,36,36);}
  pen.restore();wear(pen,random,box,230);
  // Folded once across and once along, as posters come.
  pen.save();pen.globalCompositeOperation='source-atop';pen.globalAlpha=.3;pen.fillStyle='#4a3722';pen.fillRect(x,y+h/2,w,2);pen.fillRect(mx,y,2,h);pen.restore();
}
/** Counting by fives, as stage hands do. One of them has gone on counting. */
function paintChalk(pen:Pen,random:()=>number,pick:number,[x,y,w,h]:Box){
  pen.strokeStyle='#c9c4b6';pen.lineCap='round';pen.lineWidth=5;const groups=[2,4,1,4][pick],line=(a:number,b:number,c:number,d:number)=>{pen.beginPath();pen.moveTo(a,b);pen.lineTo((a+c)/2+random()*3,(b+d)/2);pen.lineTo(c,d);pen.stroke();};
  for(let g=0;g<groups;g++){const gx=x+14+g*60;for(let i=0;i<4;i++)line(gx+i*11,y+10+random()*5,gx+i*11+random()*4-2,y+h-12+random()*5);if(g<groups-1||pick===3)line(gx-6,y+h-20,gx+42,y+16);}
}
/** Null where there is no canvas. */
export function billPicture():THREE.Texture|null{
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=SIZE;const pen=canvas.getContext?.('2d');if(!pen?.fillText||!pen.createLinearGradient||!pen.clearRect||!pen.createRadialGradient)return null;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;texture.name='big-top-bills';
  const draw=()=>{
    // The same stream at every drawing, or the pictures would change under the visitor's eyes when the font arrives.
    const random=seededRandom(0x0b111);pen.clearRect(0,0,SIZE,SIZE);pen.lineJoin='round';paintArch(pen,random);
    WAYS.forEach((t,i)=>paintWay(pen,random,t,[SIGNS[0]+i%2*SIGNS[2],SIGNS[1]+(i>>1)*SIGNS[3],SIGNS[2],SIGNS[3]]));
    for(let i=0;i<4;i++){paintPoster(pen,random,i,[i*POSTERS[2],POSTERS[1],POSTERS[2],POSTERS[3]]);paintChalk(pen,random,i,[i*CHALK[2],CHALK[1],CHALK[2],CHALK[3]]);}
    texture.needsUpdate=true;
  };
  const text=billText(),fonts=document.fonts;let gone=false;texture.addEventListener('dispose',()=>{gone=true;});draw();
  if(fonts?.load&&!fonts.check(face(32),text))void fonts.load(face(32),text).then(faces=>{if(faces.length&&!gone)draw();},()=>{});
  return texture;
}
