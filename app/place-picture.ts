import {F,MOTIF,type Motif} from './place-motifs.ts';
import {dice,tile} from './place-papers.ts';
import type {StageId} from './stage-profile.ts';
export {brushName,layPapers,seal} from './place-papers.ts';
/** The nine painted places, in the manner of a sutra's frontispiece: gold line and ground mineral on indigo paper.
 * First a pure list of shapes, then a painter that lays them down one frame after the other, from the far landmark towards the reader. */
export type Shape={points:readonly number[];fill:string;alpha:number;
 /** 0 paper, glow and landmark; 1-18 one frame each. */step:number;
 /** A second outline cut out of the first. */hole?:readonly number[];
 /** Width of a line of gold ink instead of a filled body. */line?:number;closed?:boolean;
 /** Radius of a soft light round the only point. */glow?:number;
 /** x0, y0, x1, y1, colour and alpha at the far end of a gradient. */fade?:readonly [number,number,number,number,string,number];
 /** Sprinkled gold instead of the colour. */dust?:boolean};
export const STEPS=18,PLACE_SEED=0x9a7e;
type C=CanvasRenderingContext2D;export type P=readonly [number,number];
const rgb=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)) as [number,number,number],hex=(p:readonly number[])=>'#'+p.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
/** Opaque mixture of two colours: pigments lie on the indigo, they never shine through each other. More than all of it is a brighter pigment. */
const mixInk=(a:string,b:string,t:number)=>{const p=rgb(a),q=rgb(b);return hex(p.map((v,i)=>v+(q[i]-v)*t));};
const BASE='#0C1424';
/** Drawing tools of one step: unit space of the frame at depth t, y down, floor at +.42. */
export class Draw{
 t=0;s=1;x=0;y=0;rot=0;step=0;readonly unit:number;readonly out:Shape[]=[];
 readonly w:number;readonly h:number;/** Height by which the landmark is measured: where the frames shrink on a narrow page, it shrinks with them. */readonly depth:number;/** How far things leave to the side: on a high page less than it is high. */readonly reach:number;readonly m:Motif;readonly r:()=>number;readonly vx:number;readonly vy:number;private readonly near:number;
 constructor(w:number,h:number,m:Motif,vx:number,vy:number,near:number,r:()=>number){this.w=w;this.h=h;this.m=m;this.vx=vx;this.vy=vy;this.near=near;this.r=r;this.unit=h/720;this.depth=h*Math.min(1,near/.74);this.reach=Math.min(h,w*1.35);}
 at(t:number){const b=(1-t)**2,m=this.m;this.t=t;this.s=this.near*this.h*.030*Math.pow(1/.030,Math.pow(Math.max(0,t),.94));this.x=this.vx*this.w+(m.bend*b+(m.s??0)*Math.sin((1-t)*3.6)*(1-t))*this.reach;this.y=this.vy*this.h+m.drop*b*this.depth;return this;}
 p(a:number,b:number):P{const s=this.s,c=Math.cos(this.rot),q=Math.sin(this.rot);return [this.x+(a*c-b*q)*s,this.y+(a*q+b*c)*s];}
 private flat(pts:readonly P[]){return pts.flatMap(q=>[...this.p(q[0],q[1])]);}
 dim(pig:string,a:number){return mixInk(BASE,pig,a);}
 /** Pigment sinks into the indigo toward the reader, so the nearest frame is a dark silhouette. */
 tone(pig:string,a=1){const near=Math.max(0,(this.t-.70)/.30),far=.45+.55*this.t;return mixInk(BASE,pig,a*far*(1-.72*near));}
 /** Thicker at the head of a body, thinned with ink towards its foot. */
 fill(pts:readonly P[],pig:string,a=1,hole?:readonly P[]){
  const points=this.flat(pts);let top=Infinity,foot=-Infinity;for(let i=1;i<points.length;i+=2){top=Math.min(top,points[i]);foot=Math.max(foot,points[i]);}
  const tall=foot-top>54*this.unit;this.out.push({points,fill:this.tone(pig,tall?a*1.10:a),alpha:1,step:this.step,...tall?{fade:[0,top,0,foot,this.tone(pig,a*.66),1] as const}:{},...hole?{hole:this.flat(hole)}:{}});}
 line(pts:readonly P[],w=1,o=1,closed=false){this.out.push({points:this.flat(pts),fill:'',alpha:o*(1-Math.max(0,(this.t-.84)/.16)*.35),line:Math.max(.6,(w*2.1*Math.pow(this.t,1.3)+.45)*this.unit),step:this.step,...closed?{closed}:{}});}
 body(pts:readonly P[],pig:string,a=1,w=1,hole?:readonly P[]){this.fill(pts,pig,a,hole);this.line(pts,w,1,true);if(hole)this.line(hole,w,1,true);}
 light(a:number,b:number,q:number,hue:string,o:number){this.glow(...this.p(a,b),q*this.s,hue,o);}
 disc(a:number,b:number,q:number,hue:string,flat=1){const n=q*this.s<4?8:28;this.raw(Array.from({length:n},(_,i)=>{const u=i/n*6.2832;return this.p(a+Math.cos(u)*q,b+Math.sin(u)*q*flat);}),hue);}
 /** From here on pixels of the picture, and colours that no depth mutes. */
 raw(pts:readonly P[],fill:string,alpha=1,fade?:Shape['fade']){this.out.push({points:pts.flatMap(q=>[q[0],q[1]]),fill,alpha,step:this.step,...fade?{fade}:{}});}
 ink(pts:readonly P[],w:number,alpha:number){this.out.push({points:pts.flatMap(q=>[q[0],q[1]]),fill:'',alpha,line:Math.max(.5,w*this.unit),step:this.step});}
 glow(x:number,y:number,r:number,hue:string,o:number){this.out.push({points:[x,y],fill:hue,alpha:o,glow:r,step:this.step});}
 /** The moon and the clouds that pass it. */
 moon(x:number,y:number,r:number){this.glow(x,y,r*5,'#C4CED8',.26);const ring=(a:number,b:number,q:number,c:string)=>this.raw(Array.from({length:30},(_,i)=>[a+Math.cos(i*.2094)*q,b+Math.sin(i*.2094)*q] as P),c);ring(x,y,r,'#D3D6CF');for(let i=0;i<7;i++){const a=this.r()*6.283,q=r*(.15+this.r()*.62);ring(x+Math.cos(a)*q,y+Math.sin(a)*q,r*(.07+this.r()*.15),'#C0C5C4');}for(const [a,b,l] of [[-.5,.30,1.5],[.55,.52,1.2]] as const)this.raw([[x+r*(a-l),y+r*b],[x+r*a,y+r*(b-.09)],[x+r*(a+l),y+r*(b+.03)],[x+r*a,y+r*(b+.11)]],'#18243C',.85);}
 /** Canvas in stripes that come together at one point. */
 rays(x:number,y:number,pig:string){for(let i=0;i<26;i++){const a=-Math.PI*1.04+i/26*Math.PI*1.08,b=a+Math.PI/52,R=Math.max(this.w,this.h)*1.5;this.raw([[x,y],[x+Math.cos(a)*R,y+Math.sin(a)*R],[x+Math.cos(b)*R,y+Math.sin(b)*R]],this.dim(pig,.16+.24*Math.sin(Math.max(0,-a))));}}
 /** One line of gold that runs the whole way at the same place of every frame. */
 along(n:number,u:number,v:number,w:number,alpha:number){this.ink(Array.from({length:n+1},(_,i)=>this.at(i/n).p(u,v)),w,alpha);}
 /** A rail with a body, from one frame to another. */
 beam(from:number,to:number,u:number,v:number,thick:number,pig:string){const a:P[]=[],b:P[]=[];for(let i=0;i<=16;i++){this.at((from+(to-from)*i/16)/(STEPS-1));a.push(this.p(u,v));b.push(this.p(u,v+thick));}const [x0,y0]=a[0],[x1,y1]=a[16];this.at(to/(STEPS-1));this.out.push({points:[...a,...b.reverse()].flatMap(q=>[...q]),fill:this.tone(pig,1.15),alpha:1,step:this.step,fade:[x0,y0,x1,y1,this.dim(pig,.34),1]});this.ink(a,1.5,.9);this.ink(b,.8,.55);}
 /** すやり霞: a bank of haze, its ends rounded row by row, sprinkled with gold. It parts near from far, as in every painted scroll. */
 haze(x:number,y:number,l:number,k:number){const W=this.w,q=k*Math.min(this.depth,this.w*.95),Y=y*this.h,r=q/2,rows=[[.10,.74],[-.04,1],[.20,.84]] as const,out:P[]=[],end=(a:number,i:number,side:number)=>{for(let n=0;n<=8;n++){const t=Math.PI*n/8;out.push([(x+l*a)*W-side*r+side*Math.sin(t)*r,Y+(i+.5)*q-side*Math.cos(t)*r]);}};
  rows.forEach(([,b],i)=>end(b,i,1));for(let i=2;i>=0;i--)end(rows[i][0],i,-1);
  this.raw(out,'#2A3A5C',.55,[0,Y,0,Y+3*q,'#141F38',.95]);const points=out.flatMap(p=>[...p]);this.out.push({points,fill:'#E0BC72',alpha:.9,step:this.step,dust:true},{points,fill:'',alpha:.5,line:.8*this.unit,closed:true,step:this.step});}
}
/** The one who was here before: hair down to the waist, sleeves that hang, the hem lost in the floor, a little off the middle. */
function figure(d:Draw){
 const H=.50,x=-.09,b=(u:number,v:number)=>d.p(x+u*H,F-v*H),edge:readonly (readonly [number,number])[]=[[-.085,-.02],[-.070,.20],[-.078,.36],[-.128,.34],[-.122,.46],[-.104,.62],[-.090,.735],[-.056,.775],[-.052,.86],[-.044,.93],[-.018,.975],[.016,.970],[.040,.925],[.044,.85],[.040,.775],[.074,.730],[.092,.62],[.108,.47],[.118,.345],[.070,.36],[.066,.20],[.094,-.02]];
 // Rounded through the middles of the edges: no corner on something that ought to be alive.
 const out:P[]=[];edge.forEach((q,i)=>{const n=edge[i+1];if(!n)return;for(const t of [.25,.75])out.push(b(q[0]+(n[0]-q[0])*t,q[1]+(n[1]-q[1])*t));});
 d.raw(out,'#04070D');d.ink([b(.044,.86),b(.041,.785),b(.072,.728),b(.090,.62),b(.105,.47)],.7,.42);
}
export type PlaceView={near:number;vx:number;vy:number;seed:number;w:number;h:number;/** Somebody stands on the way. */figure?:boolean;/** The night is over: a pale morning behind the landmark. */dawn?:boolean};
export function placeShapes(stage:StageId,o:PlaceView):readonly Shape[]{
 const m=MOTIF[stage],d=new Draw(o.w,o.h,m,o.vx,o.vy,o.near,dice(o.seed)),floor=(t:number)=>{d.at(t);return [d.p(-m.floor,F),d.p(m.floor,F)] as const;};
 const gold=(a:P,b:P,w:number,alpha:number)=>{d.out.push({points:[...a,...b],fill:'',alpha,line:w*d.unit,step:d.step});},mid=(a:P,b:P,t:number):P=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 d.at((m.from-1)/(STEPS-1));const s=d.s;d.s=o.h;
 if(o.dawn){d.light(0,-.05,1.1,'#8E9CC4',.42);d.light(0,.02,.55,'#E8B08A',.40);}
 d.light(0,-.02,.62,m.glow,.26);d.s=s;
 if(m.water){const y=o.vy*o.h;d.raw([[0,y],[o.w,y],[o.w,o.h],[0,o.h]],'#1B2A48',1,[0,y,0,y+.42*o.h,m.water,1]);}
 m.far(d);d.rot=0;for(const q of m.mist)d.haze(...q);
 for(let n=m.from;n<STEPS;n++){
  // One continuous floor: the strip between the last frame and this one, then the frame that stands on it.
  d.step=n+1;const t1=n/(STEPS-1),[a,b]=floor((n-1)/(STEPS-1)),[e,g]=floor(t1);d.out.push({points:[...a,...b,...g,...e],fill:d.tone(m.ground,1.35),alpha:1,step:d.step});const stair=n<=(m.stairs??0);
  if(stair){const c0=mid(a,e,.42),c1=mid(b,g,.42);d.raw([c0,c1,g,e],mixInk(BASE,'#05070C',.62));gold(c0,c1,.5+t1,.85-.4*t1);}
  gold(e,g,.5+.6*t1,(stair?.35:.55)-.3*t1);gold(a,e,.5+.6*t1,.8-.3*t1);gold(b,g,.5+.6*t1,.8-.3*t1);
  d.at(t1);m.frame(d,n);if(o.figure&&n===11){d.at(t1);d.rot=0;figure(d);}
  if(n===STEPS-1)m.near?.(d);
 }
 return d.out;
}
type Ink=string|CanvasPattern;type Inks={paper:Ink;gold:Ink;dust:Ink;pigment:Ink|null};
/** Without a document (tests, a worker) the flat colours stand in for the tiles. */
const inks=(x:C):Inks=>{if(typeof document==='undefined')return {paper:BASE,gold:'#E0BC72',dust:'#E0BC72',pigment:null};const of=(k:Parameters<typeof tile>[0],flat:string)=>x.createPattern(tile(k),'repeat')??flat;return {paper:of('konshi',BASE),gold:of('gold','#E0BC72'),dust:of('dust','#E0BC72'),pigment:of('pigment','#0000')};};
const trace=(x:C,p:readonly number[],close:boolean)=>{for(let i=0;i<p.length;i+=2)if(i)x.lineTo(p[i],p[i+1]);else x.moveTo(p[i],p[i+1]);if(close)x.closePath();};
const tint=(hue:string,o:number)=>{const [u,v,z]=rgb(hue);return `rgba(${u},${v},${z},${o})`;};
function lay(x:C,s:Shape,ink:Inks,w:number,h:number){
 if(s.glow){const [X,Y]=s.points,R=s.glow,g=x.createRadialGradient(X,Y,0,X,Y,R);g.addColorStop(0,tint(s.fill,s.alpha));g.addColorStop(.35,tint(s.fill,s.alpha*.28));g.addColorStop(1,tint(s.fill,0));const l=Math.max(0,X-R),t=Math.max(0,Y-R);x.fillStyle=g;x.fillRect(l,t,Math.min(w,X+R)-l,Math.min(h,Y+R)-t);return;}
 x.beginPath();trace(x,s.points,!s.line||!!s.closed);
 if(s.line){x.strokeStyle=ink.gold;x.globalAlpha=s.alpha;x.lineWidth=s.line;x.lineJoin='round';x.stroke();x.globalAlpha=1;return;}
 if(s.hole)trace(x,s.hole,true);
 x.globalAlpha=s.fade?1:s.alpha;
 if(s.fade){const [a,b,c,d,hue,o]=s.fade,g=x.createLinearGradient(a,b,c,d);g.addColorStop(0,tint(s.fill,s.alpha));g.addColorStop(1,tint(hue,o));x.fillStyle=g;}else x.fillStyle=s.dust?ink.dust:s.fill;
 x.fill('evenodd');x.globalAlpha=1;
}
/** Lays one step after the other; answers the last step laid. A step costs 1-3 ms at 1280 x 720, so the veil may paint while the world is built. */
export function placePainter(x:C,stage:StageId,o:PlaceView):(upTo:number)=>number{
 const shapes=placeShapes(stage,o),ink=inks(x);let at=-1,i=0;
 return upTo=>{while(at<Math.min(STEPS,upTo)){at++;if(at===0){x.fillStyle=ink.paper;x.fillRect(0,0,o.w,o.h);}while(i<shapes.length&&shapes[i].step===at)lay(x,shapes[i++],ink,o.w,o.h);
  // One ground for the whole sheet, so that all pigments wear alike; a single rectangle, not one more fill for every body.
  if(at===STEPS&&ink.pigment){x.fillStyle=ink.pigment;x.fillRect(0,0,o.w,o.h);}}return at;};
}
export function paintPlace(ctx:C,stage:StageId,o:PlaceView):void{placePainter(ctx,stage,o)(STEPS);}
