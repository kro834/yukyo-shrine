import * as THREE from 'three';
import {DIR,type At,type Dir} from '../corridor-plans.ts';
import {NY,PY} from '../static-batch.ts';
import {seededRandom} from '../seeded-random.ts';
import {boatCeiling} from './cells.ts';
import {edgeFrame} from './frame.ts';
import type {Kit} from '../build-kit.ts';

/** One picture for all writing of a world: thirteen boards beside one another in two rows, below them eight hanging scrolls. */
const SIZE=1024,COLUMNS=13,BOARD_W=SIZE/COLUMNS,BOARD_H=348,SCROLL_TOP=700,SCROLL_W=128,SCROLL_H=SIZE-SCROLL_TOP;
export const SCROLLS=8,BOARD={width:.36,height:1.6,depth:.05,top:2.85,u:1.72} as const;
/** An upright card with one part of the picture on it, its middle at the origin, to be looked at from +z. */
function card(x:number,y:number,w:number,h:number,width:number,height:number){
  const g=new THREE.PlaneGeometry(width,height),uv=g.getAttribute('uv'),edge=1;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(x+edge+uv.getX(i)*(w-edge*2))/SIZE,1-(y+edge+(1-uv.getY(i))*(h-edge*2))/SIZE);
  g.userData.surfaceUV='authored';return g;
}
/** The board with the name of a building, by its number. */
export const nameCard=(building:number,width:number,height:number)=>card(building%COLUMNS*BOARD_W,Math.floor(building/COLUMNS)*BOARD_H,BOARD_W,BOARD_H,width,height);
export const scrollCard=(pick:number,width:number,height:number)=>card(pick%SCROLLS*SCROLL_W,SCROLL_TOP,SCROLL_W,SCROLL_H,width,height);

export type Mouth={x:number;z:number;dir:Dir;/** The house that lies ahead for whoever walks onto the bridge, and the one behind him. */ahead:number;behind:number;gated:boolean};
/** Where a board hangs in the frame of its mouth, and whether anybody can walk round it. In the open the landing's corner is free, and
 * there nobody can brush past its edge; the rails and posts of a wall on that side would cover the last strokes, and before a gate the
 * gate's own boards carry it. In a file of gates the last post stands right before that place: there it hangs on the post. */
export function boardPlace({layout,mobile}:Pick<Kit,'layout'|'mobile'>,m:Mouth):{t:number;u:number;free:boolean}{
  const {grid,walls,joined}=layout,open=(d:number)=>{const x=m.x+DIR[d][0],z=m.z+DIR[d][1];return grid.has(x+','+z)&&(!joined||joined(m.x,m.z,x,z));},[dx,dz]=DIR[m.dir];
  // Sections sets the posts of a straight way closer together on phones.
  if(grid.get(m.x+','+m.z)!.section==='torii'){const across=m.dir<2?2:0,straight=open(m.dir^1)&&!open(across)&&!open(across+1);return {t:1.64,u:(mobile&&straight?1:4/3)-.17,free:false};}
  if(m.gated)return {t:1.55,u:1.875,free:false};
  const right=DIR.findIndex(([x,z])=>x===-dz&&z===dx);
  return {t:!open(right)||walls.some(w=>w.x===m.x*4-dz*2&&w.z===m.z*4+dx*2)?1.60:1.70,u:BOARD.u,free:true};
}
/** Both ends of every bridge, seen from the house that one leaves. */
export function bridgeMouths({plan,movers,structures,grid}:Kit['layout']){
  const out:Mouth[]=[],gates=new Set(movers.gates.map(g=>g.x+','+g.z));
  for(const b of plan.bridges)for(const [land,first,behind,ahead] of [[b.from,b.cells[0],b.a,b.b],[b.to,b.cells[b.cells.length-1],b.b,b.a]] as [At,At,number,number][]){
    const dir=DIR.findIndex(([dx,dz])=>dx===first[0]-land[0]&&dz===first[1]-land[1]);
    if(dir<0||structures.at(land[0],land[1])>=0||!grid.has(land[0]+','+land[1]))continue;
    out.push({x:land[0],z:land[1],dir:dir as Dir,ahead,behind,gated:gates.has((land[0]+first[0])*2+','+(land[1]+first[1])*2)});
  }
  return out;
}
/** 関: the board at the mouth of every bridge. From both sides it names the house that lies ahead. */
export function* raiseBoards(kit:Kit):Generator<void>{
  const lined=new Set(kit.layout.narrows.map(n=>n.x+','+n.z)),wood=kit.hotel?'hotelOak':kit.parallel?'steel':'wood';
  for(const m of bridgeMouths(kit.layout)){
    yield;const c=kit.layout.grid.get(m.x+','+m.z)!;if(lined.has(m.x*4+','+m.z*4))continue;
    kit.stand(m.x,m.z);const f=edgeFrame(kit,m.x,m.z,m.dir),{IN,OUT,LEFT,RIGHT}=f,{width,height,depth}=BOARD,{t,u,free}=boardPlace(kit,m);
    const top=Math.min(BOARD.top,c.h-(boatCeiling(kit,c)?.56:.40)),y=top-height/2;
    f.box(t,y,u,width,height,depth,wood,LEFT|RIGHT|PY|NY);
    f.put(nameCard(m.ahead,width,height).translate(t,y,-(u-depth/2)),'sign');
    // Beside a gate its back lies on the boards, or on a post; anywhere else it hangs free, on a post of its own in the corner.
    if(!free){if(!kit.mobile)f.box(t,top+.02,u-.012,width+.07,.035,depth+.05,wood,IN|LEFT|RIGHT|PY|NY);continue;}
    f.put(nameCard(m.behind,width,height).rotateY(Math.PI).translate(t,y,-(u+depth/2)),'sign');
    f.box(t+width/2+.04,(top+.08)/2,u,.08,top+.08,.08,wood,IN|OUT|LEFT|RIGHT);
    if(!kit.mobile)f.box(t+.01,top+.025,u,width+.12,.05,.15,wood,IN|OUT|LEFT|PY|NY);
  }
}

type Pen=CanvasRenderingContext2D;
/** The game's own Mincho; the systems' until it has arrived. */
const face=(px:number)=>`600 ${px}px "Yukyo Mincho","Yu Mincho","Hiragino Mincho ProN",serif`;
const INK='#150e0a',SEAL='#7e2218',/** Written on the scrolls. */WORDS=['無','還','帰'] as const,GATE='関';
/** A stroke of a dry brush: many hairs side by side, each of which runs out of ink at its own place. */
function brush(pen:Pen,random:()=>number,path:readonly (readonly [x:number,y:number])[],width:number,hairs=Math.max(5,Math.round(width*1.3))){
  for(let h=0;h<hairs;h++){
    const off=(h/(hairs-1)-.5)*width,end=path.length-Math.floor(random()**3*path.length*.6);pen.globalAlpha=.45+random()*.5;pen.lineWidth=width/hairs*(1.1+random());pen.beginPath();
    for(let i=0;i<Math.max(2,end);i++){const [x,y]=path[i],[ax,ay]=path[Math.max(0,i-1)],[bx,by]=path[Math.min(path.length-1,i+1)],l=Math.hypot(bx-ax,by-ay)||1,thin=Math.min(1,.55+i/3)*off;const px=x-(by-ay)/l*thin,py=y+(bx-ax)/l*thin;if(i)pen.lineTo(px,py);else pen.moveTo(px,py);}
    pen.stroke();
  }
  pen.globalAlpha=1;
}
/** Characters one below another, each a little out of line, as a hand sets them. */
function column(pen:Pen,random:()=>number,text:string,x:number,y:number,px:number,step:number){
  pen.font=face(px);for(const [i,k] of Array.from(text).entries()){pen.save();pen.translate(x+(random()-.5)*px*.05,y+(i+.5)*step);pen.rotate((random()-.5)*.05);
    // A long vowel stands upright in a column.
    if(k==='ー')pen.rotate(Math.PI/2);pen.fillText(k,0,px*.04);pen.restore();}
}
/** Drops of the ground colour on what was written: where the brush was dry and where the weather has been. */
function wear(pen:Pen,random:()=>number,x:number,y:number,w:number,h:number,n:number,color:string){pen.fillStyle=color;for(let i=0;i<n;i++){pen.globalAlpha=.2+random()*.5;pen.fillRect(x+random()*w,y+random()*h,.7+random()*1.3,2+random()*13);}pen.globalAlpha=1;}
/** `縁の下・一の渦` is written small above and large below: where, which, what. */
export function nameParts(name:string){const [,place='',which='',what]=/^(?:(.+?)・)?(?:([一二三四五六七八九]の))?(.+)$/.exec(name)??[,'','',name];return {place,which,what:what??name};}
function paintBoard(pen:Pen,random:()=>number,name:string,x:number,y:number){
  const w=BOARD_W,h=BOARD_H;pen.save();pen.beginPath();pen.rect(x,y,w,h);pen.clip();
  pen.fillStyle='#a58a60';pen.fillRect(x,y,w,h);
  // Grain, rain from above, hands at the edges.
  for(let i=0;i<26;i++){const gx=x+random()*w,bend=(random()-.5)*9;pen.globalAlpha=.10+random()*.22;pen.strokeStyle=random()<.6?'#5b4326':'#cbb288';pen.lineWidth=.6+random()*1.6;pen.beginPath();pen.moveTo(gx,y);pen.quadraticCurveTo(gx+bend,y+h/2,gx+(random()-.5)*4,y+h);pen.stroke();}
  pen.globalAlpha=1;for(const [x1,y1,x2,y2,a] of [[x,0,x+10,0,.55],[x+w,0,x+w-10,0,.55],[0,y,0,y+46,.5],[0,y+h,0,y+h-60,.62]] as const){const g=pen.createLinearGradient(x1,y1,x2,y2);g.addColorStop(0,`rgba(38,24,13,${a})`);g.addColorStop(1,'rgba(38,24,13,0)');pen.fillStyle=g;pen.fillRect(x,y,w,h);}
  const {place,which,what}=nameParts(name),middle=x+w/2;pen.fillStyle=INK;let at=y+16;
  if(place){column(pen,random,place,middle,at,25,25);at+=place.length*25+7;pen.fillStyle=SEAL;pen.fillRect(middle-13,at-4,26,2);pen.fillStyle=INK;at+=3;}
  if(which){column(pen,random,which,middle,at,35,33);at+=which.length*33+4;}
  const room=y+h-42-at,step=Math.min(78,room/what.length),px=Math.min(62,step*.98);column(pen,random,what,middle,at+(room-step*what.length)/2,px,step);
  wear(pen,random,x+5,y+12,w-10,h-54,46,'#a58a60');
  pen.fillStyle=SEAL;pen.globalAlpha=.86;pen.fillRect(middle-11,y+h-36,22,22);pen.globalAlpha=1;pen.fillStyle='#c9b48c';pen.font=face(17);pen.fillText(GATE,middle,y+h-24.5);
  for(const [nx,ny] of [[middle,y+7],[middle,y+h-7]]){pen.fillStyle='#1b1511';pen.beginPath();pen.arc(nx,ny,2.6,0,7);pen.fill();}
  pen.restore();
}
/** Silk, paper, and on it one of eight things that need no name. Drawn on a sheet of 96 by 324. */
function paintScroll(pen:Pen,random:()=>number,pick:number,x:number,y:number){
  pen.save();pen.beginPath();pen.rect(x,y,SCROLL_W,SCROLL_H);pen.clip();pen.translate(x,y);pen.scale(SCROLL_W/96,1);
  pen.fillStyle=['#2c3329','#3a2a24','#2b2f38'][pick%3];pen.fillRect(0,0,96,324);pen.fillStyle='#8b7547';for(const v of [52,272])pen.fillRect(0,v-3,96,3);
  pen.globalAlpha=.16;for(let i=0;i<60;i++)pen.fillRect(random()*96,random()*324,1.4,1.4);pen.globalAlpha=1;
  pen.fillStyle='#c6b691';pen.fillRect(10,56,76,212);for(let i=0;i<9;i++){pen.globalAlpha=.05+random()*.08;pen.fillStyle='#6b4f2a';pen.beginPath();pen.arc(10+random()*76,56+random()*212,8+random()*26,0,7);pen.fill();}pen.globalAlpha=1;
  pen.save();pen.beginPath();pen.rect(10,56,76,212);pen.clip();pen.strokeStyle=pen.fillStyle=INK;const arc=(cx:number,cy:number,r:number,from:number,to:number,n=26)=>Array.from({length:n},(_,i)=>{const a=from+(to-from)*i/(n-1);return [cx+Math.cos(a)*r,cy+Math.sin(a)*r] as const;});
  if(pick===0)brush(pen,random,arc(48,150,26,-2.2,3.6),9);
  else if(pick===1||pick===4||pick===6){column(pen,random,WORDS[(pick-1)>>1],48,112,66,72);wear(pen,random,16,110,64,80,34,'#c6b691');}
  else if(pick===2){
    // A bough without leaves, and where it was broken.
    brush(pen,random,[[8,232],[26,206],[38,176],[40,146],[54,118],[72,100]],8);brush(pen,random,[[38,178],[56,164],[78,160]],4);brush(pen,random,[[41,148],[28,126],[24,104],[30,84]],3.6);brush(pen,random,[[53,120],[50,98],[58,76]],2.6);
  }else if(pick===3){pen.globalAlpha=.30;pen.beginPath();pen.rect(10,56,76,120);pen.arc(56,112,17,0,7,true);pen.fill();pen.globalAlpha=1;for(let i=0;i<8;i++){const v=186+i*9,q=30-i*2.4;brush(pen,random,[[50-q,v],[48,v+1],[50+q*random(),v]],2.6);}}
  else if(pick===5){
    // The painted dead have no feet. This one has no face either.
    const g=pen.createLinearGradient(0,130,0,252);g.addColorStop(0,'rgba(52,44,38,.62)');g.addColorStop(1,'rgba(52,44,38,0)');pen.fillStyle=g;pen.beginPath();pen.moveTo(46,122);pen.quadraticCurveTo(24,136,26,176);pen.quadraticCurveTo(28,220,40,256);pen.lineTo(62,256);pen.quadraticCurveTo(68,204,67,170);pen.quadraticCurveTo(68,136,53,122);pen.fill();
    pen.strokeStyle=INK;for(let i=0;i<14;i++){const s=i%2?1:-1;brush(pen,random,[[49,98],[49+s*(8+random()*4),108],[49+s*(8+random()*5),134],[49+s*(7+random()*9),156+random()*26]],1.6,3);}
    pen.fillStyle='#cdbf9e';pen.beginPath();pen.ellipse(49,112,7,10.5,0,0,7);pen.fill();
  }else for(let i=0;i<34;i++){const v=66+random()*170,q=12+random()*70;brush(pen,random,[[q,v],[q-2.5,v+12+random()*22]],1.2,2);}
  pen.restore();pen.fillStyle=SEAL;pen.globalAlpha=.85;pen.fillRect(70,244,10,12);pen.restore();pen.globalAlpha=1;
}
/** Every character that this file writes, for the font. */
export const signText=(names:readonly string[])=>[...new Set([...names.join(''),...WORDS,GATE])].join('');
/** All the names of a world on one picture for the material `sign`. Null leaves the material as it is. */
export function signPicture(names:readonly string[]):THREE.Texture|null{
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=SIZE;const pen=canvas.getContext?.('2d');if(!pen?.fillText||!pen.createLinearGradient)return null;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;texture.name='signs';
  const draw=()=>{
    // The same stream at every drawing, or the boards would change under the visitor's eyes when the font arrives.
    const random=seededRandom(0x51de);pen.textAlign='center';pen.textBaseline='middle';pen.lineCap=pen.lineJoin='round';
    names.slice(0,COLUMNS*2).forEach((n,i)=>paintBoard(pen,random,n,i%COLUMNS*BOARD_W,Math.floor(i/COLUMNS)*BOARD_H));
    for(let i=0;i<SCROLLS;i++)paintScroll(pen,random,i,i*SCROLL_W,SCROLL_TOP);
    texture.needsUpdate=true;
  };
  const text=signText(names),fonts=document.fonts;let gone=false;texture.addEventListener('dispose',()=>{gone=true;});draw();
  if(fonts?.load&&!fonts.check(face(32),text))void fonts.load(face(32),text).then(faces=>{if(faces.length&&!gone)draw();},()=>{});
  return texture;
}
