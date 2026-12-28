import * as THREE from 'three';
import {GOAL,GOAL_WALLS,type ShrineGoal} from './shrine-goal.ts';
import {BEAD_REQUIREMENTS} from './goal-rules.ts';
import {RING,breathOf,candlesLit} from './altar-ring.ts';
import {chamferedBox} from './chamfered-box.ts';
import {composeFinish} from './material-finish.ts';
import {seededRandom} from './seeded-random.ts';
import type {Position} from './movement.ts';

export type AltarState={blue:number;red:number;gold:number;incense:number;rite:number|null;riteSeconds:number;inRing:boolean;unlocked:boolean;progress:number};
export type BeadColor='blue'|'red'|'gold';
/** `height`: the room's clear height, so that the gate fits under low ceilings. `ground`: terrain height where the land is
 * not flat. `bead`: the real beads, one metre tall and upright; plain ones are used without it. */
export type GoalOptions={spots:readonly Position[];look:{lamp:string;accent:string};lessMotion:()=>boolean;finish:(m:THREE.MeshStandardMaterial)=>void;height?:number;ground?:(x:number,z:number)=>number;bead?:(color:BeadColor)=>{geometry:THREE.BufferGeometry;material:THREE.Material}};
export type GoalMeshes={update(state?:AltarState,seconds?:number):void;offer(color:BeadColor,index:number,from:THREE.Vector3,seconds:number):void;readonly seat:(color:BeadColor,index:number)=>THREE.Vector3;/** Out of sight everything is skipped at once. */show(visible:boolean):void;dispose():void};
/** The lamp over the altar, for the baked light: where it burns and what the offerings make of it, in candela. A lamp that
 * casts shadows must start at `below`, under the lantern's floor, or the lantern would put the whole altar in the dark. */
export const altarLamp=(goal:ShrineGoal)=>({x:goal.altar.x,y:2.5,z:goal.altar.z-.12,below:2.33});
export const altarPower=(s:{blue:number;red:number;gold:number})=>2.2+4.8*Math.min(1,Math.max(s.blue/BEAD_REQUIREMENTS.blue,s.red/BEAD_REQUIREMENTS.red,s.gold/BEAD_REQUIREMENTS.gold));
export const FLIGHT_SECONDS=.7,FLIGHT_ARC=.35,SEATS=BEAD_REQUIREMENTS.blue+BEAD_REQUIREMENTS.red+BEAD_REQUIREMENTS.gold;
const COLORS:readonly BeadColor[]=['blue','red','gold'],FIRST={blue:0,red:BEAD_REQUIREMENTS.blue,gold:BEAD_REQUIREMENTS.blue+BEAD_REQUIREMENTS.red},SIZE={blue:.135,red:.15,gold:.19};

/* Everything carved is one surface with one shader: what a piece is made of travels in its vertices, so altar and gate are
 * two draws instead of forty and the graphics card learns a single program. */
const LACQUER=0,WOOD=1,METAL=2,CLOTH=3,ROPE=4,WAX=5,LEAF=6,PAPER=7,PLAIN=8,INK=9,STICK=10,DAWN=11;
/** Slots of the glow table: 1–9 candles of the altar, 10–18 the ring, then single things. */
const SHADE=19,SEAL=20,BEYOND=21,INCENSE=22,SLOTS=23;
type Paint={color:THREE.ColorRepresentation;kind:number;rough:number;metal?:number;glow?:number};
const paint=(color:THREE.ColorRepresentation,kind:number,rough:number,metal=0,glow=0):Paint=>({color,kind,rough,metal,glow});
const tint=(p:Paint,k:number):Paint=>({...p,color:new THREE.Color(p.color).multiplyScalar(k)});

/** One bevelled box serves all: a corner lies at half the size, or a bevel short of it. */
const BOX=chamferedBox(2,2,2,.5);
function bevelled(w:number,h:number,d:number,r:number){
 const g=BOX.clone(),p=g.getAttribute('position').array,half=[w/2,h/2,d/2];
 for(let i=0;i<p.length;i++){const v=p[i];p[i]=Math.sign(v)*(half[i%3]-(Math.abs(v)<.9?r:0));}
 return g;
}
const LANES={position:3,normal:3,uv:2,color:3,aGoal:4} as const;
/** Collects shapes into one geometry. A shape without its own UVs gets metres, with v along its grain. */
class Forge{
 private room=4096;private size=0;private readonly index:number[]=[];private lanes=Object.fromEntries(Object.entries(LANES).map(([k,n])=>[k,new Float32Array(this.room*n)])) as Record<keyof typeof LANES,Float32Array<ArrayBuffer>>;
 private readonly random=seededRandom(0x60a1);private readonly v=new THREE.Vector3();private readonly shade=new THREE.Color();private readonly turned=new THREE.Matrix3();
 put(g:THREE.BufferGeometry,p:Paint,m?:THREE.Matrix4){
  const a=g.getAttribute('position').array,n=g.getAttribute('normal').array,t=g.userData.uv===true?g.getAttribute('uv').array:null,count=a.length/3,start=this.size,{v,shade}=this;
  if(start+count>this.room){while(start+count>this.room)this.room*=2;for(const k of Object.keys(LANES) as (keyof typeof LANES)[]){const more=new Float32Array(this.room*LANES[k]);more.set(this.lanes[k]);this.lanes[k]=more;}}
  const {position,normal,uv,color,aGoal}=this.lanes,shift=this.random()*7,tone=p.kind===WOOD?.86+.28*this.random():1,turn=m?this.turned.getNormalMatrix(m):null;let long=0;
  if(!t){const span=[0,1,2].map(q=>{let low=Infinity,high=-Infinity;for(let i=q;i<a.length;i+=3){if(a[i]<low)low=a[i];if(a[i]>high)high=a[i];}return high-low;});long=span.indexOf(Math.max(...span));}
  shade.set(p.color).multiplyScalar(tone);
  for(let i=0;i<count;i++){
   const k=i*3,o=(start+i)*3,u=(start+i)*2,q=(start+i)*4;
   if(t){uv[u]=t[i*2];uv[u+1]=t[i*2+1];}else{const x=Math.abs(n[k]),y=Math.abs(n[k+1]),z=Math.abs(n[k+2]),face=x>=y&&x>=z?0:y>=z?1:2,along=face===long?(long+1)%3:long;uv[u]=a[k+3-face-along]+shift;uv[u+1]=a[k+along]+shift*1.7;}
   v.set(a[k],a[k+1],a[k+2]);if(m)v.applyMatrix4(m);position[o]=v.x;position[o+1]=v.y;position[o+2]=v.z;
   v.set(n[k],n[k+1],n[k+2]);if(turn)v.applyMatrix3(turn).normalize();normal[o]=v.x;normal[o+1]=v.y;normal[o+2]=v.z;
   color[o]=shade.r;color[o+1]=shade.g;color[o+2]=shade.b;aGoal[q]=p.rough;aGoal[q+1]=p.metal??0;aGoal[q+2]=p.kind;aGoal[q+3]=p.glow??0;
  }
  this.size+=count;if(g.index){const from=g.index.array;for(let i=0;i<from.length;i++)this.index.push(start+from[i]);}else for(let i=0;i<count;i++)this.index.push(start+i);
  return this;
 }
 /** Centre, size, material; every arris is broken by hand, except where nobody could see it. */
 box(x:number,y:number,z:number,w:number,h:number,d:number,p:Paint,bevel=Math.min(.007,Math.min(w,h,d)*.22),turn?:THREE.Euler){const m=new THREE.Matrix4();if(turn)m.makeRotationFromEuler(turn);return this.put(Math.min(w,h,d)<.0075||bevel<=.001?new THREE.BoxGeometry(w,h,d):bevelled(w,h,d,bevel),p,m.setPosition(x,y,z));}
 build(){
  const g=new THREE.BufferGeometry();for(const k of Object.keys(LANES) as (keyof typeof LANES)[])g.setAttribute(k,new THREE.BufferAttribute(this.lanes[k].slice(0,this.size*LANES[k]),LANES[k]));
  g.setIndex(this.index);g.computeBoundingSphere();return g;
 }
}
const at=(x:number,y:number,z:number,scale=1)=>new THREE.Matrix4().makeScale(scale,scale,scale).setPosition(x,y,z);
const own=(g:THREE.BufferGeometry)=>{g.userData.uv=true;return g;};
const lathe=(points:readonly (readonly [number,number])[],segments=20)=>new THREE.LatheGeometry(points.map(([r,y])=>new THREE.Vector2(r,y)),segments);
/** A moulding carried around a rectangle with mitred corners, closed on top. `profile`: how far out, how high. */
function moulding(halfW:number,halfD:number,profile:readonly (readonly [number,number])[]){
 const p:number[]=[],uv:number[]=[],index:number[]=[],corner=(k:number,s:number)=>{const [o,y]=profile[k],sx=[-1,1,1,-1][s%4],sz=[1,1,-1,-1][s%4];return [sx*(halfW+o),y,sz*(halfD+o)];};
 const quad=(q:number[][])=>{const b=p.length/3,along=Math.hypot(q[1][0]-q[0][0],q[1][2]-q[0][2]),up=Math.hypot(q[3][0]-q[0][0],q[3][1]-q[0][1],q[3][2]-q[0][2]);for(const v of q)p.push(...v);uv.push(q[0][1],0,q[0][1],along,q[0][1]+up,along,q[0][1]+up,0);index.push(b,b+1,b+2,b,b+2,b+3);};
 for(let k=0;k<profile.length-1;k++)for(let s=0;s<4;s++)quad([corner(k,s),corner(k,s+1),corner(k+1,s+1),corner(k+1,s)]);
 const top=profile.length-1;quad([0,1,2,3].map(s=>corner(top,s)));
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();return own(g);
}
const extrude=(shape:THREE.Shape,depth:number,bevel=.004,curveSegments=6)=>new THREE.ExtrudeGeometry(shape,{depth:depth-bevel*2,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,steps:1,curveSegments}).translate(0,0,bevel-depth/2);
const polygon=(points:readonly (readonly [number,number])[])=>{const s=new THREE.Shape();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s;};
/** A cusped opening (格狭間), centred, for the panels between the feet of a dais. */
function cusp<T extends THREE.Path>(s:T,w:number,h:number):T{
 const a=w/2,b=h/2;s.moveTo(-a*.82,-b);s.lineTo(a*.82,-b);s.bezierCurveTo(a*.80,-b*.55,a*1.02,-b*.30,a*.98,b*.12);s.bezierCurveTo(a*.94,b*.52,a*.70,b*.50,a*.62,b*.40);s.bezierCurveTo(a*.56,b*.86,a*.22,b*.72,0,b);s.bezierCurveTo(-a*.22,b*.72,-a*.56,b*.86,-a*.62,b*.40);s.bezierCurveTo(-a*.70,b*.50,-a*.94,b*.52,-a*.98,b*.12);s.bezierCurveTo(-a*1.02,-b*.30,-a*.80,-b*.55,-a*.82,-b);return s;
}
function cuspedFrame(w:number,h:number,depth:number,front=true){const s=polygon([[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]);s.holes.push(cusp(new THREE.Path(),w-.035,h-.04));return extrude(s,depth,front?.005:0,front?4:3);}
/** Three strands laid into a rope along a curve; `radius` may swell toward the middle. */
function rope(curve:THREE.Curve<THREE.Vector3>,radius:(t:number)=>number,turns:number,segments:number,closed=false,sides=12){
 const frames=curve.computeFrenetFrames(segments,closed),length=curve.getLength(),p:number[]=[],uv:number[]=[],index:number[]=[],c=new THREE.Vector3(),q=new THREE.Vector3();
 for(let i=0;i<=segments;i++){const t=i/segments;curve.getPointAt(closed&&i===segments?0:t,c);const n=frames.normals[closed&&i===segments?0:i],b=frames.binormals[closed&&i===segments?0:i],r=radius(t);
  for(let j=0;j<=sides;j++){const a=j/sides*Math.PI*2,s=r*(.70+.30*Math.abs(Math.cos(1.5*(a-t*turns*Math.PI*2))));q.copy(c).addScaledVector(n,Math.cos(a)*s).addScaledVector(b,Math.sin(a)*s);p.push(q.x,q.y,q.z);uv.push(j/sides-t*turns,t*length);if(i<segments&&j<sides){const k=i*(sides+1)+j;index.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1);}}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();return own(g);
}
const sag=(x:number,y:number,z:number,drop:number)=>new THREE.QuadraticBezierCurve3(new THREE.Vector3(-x,y,z),new THREE.Vector3(0,y-drop*2,z),new THREE.Vector3(x,y,z));
/** A folded paper streamer (紙垂), hung by its upper edge: four leaves, each turned against the last. */
function streamer(w:number,h:number){
 const p:number[]=[],uv:number[]=[],index:number[]=[];
 for(let k=0;k<4;k++){const y=-k*h*.23,x=k%2?w*.30:-w*.06,z=k%2?.012:0,b=p.length/3;for(const side of [1,-1]){for(const [a,c,f] of [[-.5,0,0],[.5,.10,.014],[.5,-.90,.020],[-.5,-1,-.006]] as const){p.push(x+a*w,y+c*h*.31,z+f+side*.0006);uv.push(a*w+k,y+c*h);}}index.push(b,b+3,b+2,b,b+2,b+1,b+4,b+5,b+6,b+4,b+6,b+7);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);const flat=g.toNonIndexed();flat.computeVertexNormals();g.dispose();return own(flat);
}
/** Cloth laid over an edge: flat on top, then falling in folds that deepen toward the hem. */
function drape(w:number,top:number,edge:number,drop:number,back:number){
 const cols=46,rows=7,p:number[]=[],uv:number[]=[],index:number[]=[];
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const u=i/cols*2-1,s=j/rows,fall=Math.max(0,(s-.3)/.7),wave=Math.sin(u*17)*.55+Math.sin(u*29+1.3)*.30+Math.sin(u*7+.4)*.35;
  p.push(u*w/2*(1+.012*fall*wave),s<.3?top+.002+.0015*wave*s:top+.002-drop*fall**1.15*(1+.05*Math.cos(u*17)*fall),s<.3?back+(edge-back)*s/.3:edge+.006+.004*Math.sqrt(fall)+.016*fall*wave*(.4+.6*fall));uv.push(u*w/2,s<.3?-1:fall);
  if(i<cols&&j<rows){const k=j*(cols+1)+i;index.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();return own(g);
}
/** A comma-shaped bead, one unit tall, thick at the head and drawn out into a tail. */
function plainBead(){
 const rings=22,sides=12,p:number[]=[],index:number[]=[],centre=(t:number)=>{const a=2.0-3.5*t;return [Math.cos(a)*.30*(1+.12*t),Math.sin(a)*.32+.02];},radius=(t:number)=>t<.16?.235*Math.sqrt(Math.max(0,1-((.16-t)/.16)**2)):t>.93?.075*Math.sqrt(Math.max(0,1-((t-.93)/.07)**2)):.235+(.075-.235)*((t-.16)/.77)**1.1;
 for(let i=0;i<=rings;i++){const t=(1-Math.cos(i/rings*Math.PI))/2,[x,y]=centre(t),[x1,y1]=centre(Math.min(1,t+.01)),[x0,y0]=centre(Math.max(0,t-.01)),l=Math.hypot(x1-x0,y1-y0),nx=-(y1-y0)/l,ny=(x1-x0)/l,r=radius(t);
  for(let j=0;j<=sides;j++){const a=j/sides*Math.PI*2;p.push(x+nx*Math.cos(a)*r,y+ny*Math.cos(a)*r,Math.sin(a)*r*.92);if(i<rings&&j<sides){const k=i*(sides+1)+j;index.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1);}}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(index);g.computeVertexNormals();g.computeBoundingBox();const size=g.boundingBox!.getSize(new THREE.Vector3());g.center();g.scale(1/size.y,1/size.y,1/size.y);return g;
}

/** What a place paints its shrine with: its one remembered colour, as deep as old lacquer. */
function palette(accent:string){
 const red=new THREE.Color(accent);red.multiplyScalar(Math.min(.17/Math.max(red.r,red.g,red.b,.001),.058/Math.max(.001,.2126*red.r+.7152*red.g+.0722*red.b)));const hem=new THREE.Color(accent).multiplyScalar(.8);
 return {black:paint('#17100e',LACQUER,.30),red:paint(red,LACQUER,.36),wood:paint('#4a3524',WOOD,.72),pale:paint('#8d714e',WOOD,.78),brass:paint('#94713a',METAL,.40,.92),dark:paint('#4b3c26',METAL,.52,.85),mirror:paint('#c2ab7e',METAL,.20,1),
  cloth:paint('#c9c1ae',CLOTH,.95),hem:paint(hem,CLOTH,.95),paper:paint('#d6cfbd',CLOTH,.92),straw:paint('#a78c58',ROPE,.95),wax:paint('#d9c8a2',WAX,.55),leaf:paint('#a9803a',LEAF,.42,.85),green:paint('#24361d',PLAIN,.60),ash:paint('#8f887d',PLAIN,1),china:paint('#c8c9c2',PLAIN,.22),stone:paint('#5f5c55',PLAIN,.92),ink:paint('#5e120c',INK,.8,0,SEAL),stick:paint('#4a3018',STICK,.95,0,INCENSE),shade:paint('#b7a482',PAPER,.95,0,SHADE),beyond:paint('#7d7b72',DAWN,.95,0,BEYOND)};
}
type Palette=ReturnType<typeof palette>;
/** A candle on its iron stand; the wax widens toward the flame as pressed candles do. Returns the height of the wick. */
function candle(f:Forge,c:Palette,x:number,y:number,z:number,tall:number,slot:number,stand=.05,scale=1){
 const r=.0125*scale;f.put(lathe([[0,0],[.030*scale,0],[.031*scale,.004],[.010*scale,.010],[.005*scale,stand*.5],[.006*scale,stand-.012],[.027*scale,stand-.003],[.027*scale,stand],[0,stand+.001]],10),c.dark,at(x,y,z));
 const wax=lathe([[r*.82,0],[r*.80,.25*tall],[r*.92,.7*tall],[r*1.18,.96*tall],[r*1.10,tall],[0,tall-.004*scale]],10);
 f.put(own(wax),{...c.wax,glow:slot},at(x,y+stand,z));f.put(new THREE.CylinderGeometry(.0012*scale,.0016*scale,.010*scale,5),paint('#14100c',PLAIN,1),at(x,y+stand+tall+.002*scale,z));return y+stand+tall+.006*scale;
}
/** Heights and depths of the altar, front toward +z. */
const HOOP={y:1.47,z:-.235,r:.37},MIRROR={y:1.47,z:-.285,r:.215};
const WICKS:readonly (readonly [number,number,number,number])[]=[...[-.45,-.315,-.18,.18,.315,.45].map(x=>[x,.5,.285,.105] as const),[-.25,.8,.045,.13],[.25,.8,.045,.13],[0,1.06,-.165,.10]];
/** Where the beads hang, in the altar's own frame. */
function seatAt(color:BeadColor,index:number):[number,number,number]{
 if(color==='gold')return [0,MIRROR.y,HOOP.z+.075];
 const a=(color==='red'?(index?-24:204):166-index*30.4)*Math.PI/180;return [Math.cos(a)*HOOP.r,HOOP.y+Math.sin(a)*HOOP.r-.055,HOOP.z+.048];
}
function forgeAltar(c:Palette,ceiling:number,wicks:THREE.Vector3[]){
 const f=new Forge(),z2=-.11,z3=-.235;
 // Dais: three lacquered steps on a low plinth, each with its moulded lip and a thread of brass.
 f.put(moulding(.595,.40,[[.055,0],[.055,.045],[.042,.055],[.042,.070],[.020,.090],[0,.100],[0,.125]]),c.black);
 const step=(w:number,d:number,z:number,y0:number,y1:number,panels:number,sides:number)=>{
  const h=y1-y0-.095,y=y0+h/2;f.put(moulding(w-.022,d-.022,[[0,y0-.01],[0,y1-.08]]),tint(c.leaf,.62),at(0,0,z));
  f.put(moulding(w,d,[[0,y1-.095],[.012,y1-.085],[.012,y1-.073],[.030,y1-.052],[.036,y1-.040],[.036,y1-.006],[.030,y1]]),c.black,at(0,0,z));f.put(moulding(w+.0145,d+.0145,[[0,y1-.083],[0,y1-.076]]),c.brass,at(0,0,z));
  for(const sx of [-1,1])for(const sz of [-1,1])f.box(sx*(w-.022),y,z+sz*(d-.022),.044,h,.044,c.red);
  const across=(w*2-.044*panels-.044)/panels,deep=(d*2-.044*sides-.044)/sides;
  const front=cuspedFrame(across,h,.026),rear=cuspedFrame(across,h,.026,false),flank=cuspedFrame(deep,h,.026,false),gilt=extrude(cusp(new THREE.Shape(),across-.075,h-.085),.004,0,3);
  for(const sz of [1,-1])for(let i=0;i<panels;i++){const x=(i-(panels-1)/2)*(across+.044);f.put(sz>0?front:rear,c.red,at(x,y,z+sz*(d-.018)));if(i)f.box(x-(across+.044)/2,y,z+sz*(d-.022),.044,h,.044,c.red);if(sz>0)f.put(gilt,c.leaf,at(x,y-.004,z+d-.030));}
  for(const sx of [-1,1])for(let i=0;i<sides;i++)f.put(flank,c.red,new THREE.Matrix4().makeRotationY(Math.PI/2).setPosition(sx*(w-.018),y,z+(i-(sides-1)/2)*(deep+.044)));
 };
 step(.56,.37,0,.125,.5,3,2);step(.485,.25,z2,.5,.8,3,1);step(.42,.125,z3,.8,1.06,3,1);
 // White cloth over the lowest step with a dyed hem.
 f.put(drape(1.10,.5,.407,.165,.15),c.cloth);{const hem=drape(1.104,.4995,.409,.167,.15),v=hem.getAttribute('uv'),k=hem.index!,keep:number[]=[];for(let i=0;i<k.count;i+=3)if(Math.min(v.getY(k.getX(i)),v.getY(k.getX(i+1)),v.getY(k.getX(i+2)))>.84)keep.push(k.getX(i),k.getX(i+1),k.getX(i+2));hem.setIndex(keep);f.put(hem,c.hem);}
 // Screen behind the mirror: worn gold leaf in a lacquered frame, planked on the back.
 f.box(0,1.49,-.345,.86,.80,.014,c.leaf,.002);for(let i=0;i<5;i++)f.box((i-2)*.172,1.49,-.358,.168,.80,.012,c.wood);for(const y of [1.25,1.73])f.box(0,y,-.370,.88,.045,.018,c.wood);
 for(const s of [-1,1]){f.box(s*.445,1.49,-.345,.036,.86,.036,c.red);f.put(lathe([[0,0],[.020,.004],[.024,.014],[.012,.026],[.015,.038],[0,.054]],10),c.brass,at(s*.445,1.92,-.345));}f.box(0,1.905,-.345,.93,.036,.040,c.red);f.box(0,1.078,-.345,.93,.036,.036,c.red);
 // Bronze mirror on its cloud stand.
 {const disc=lathe([[MIRROR.r,-.010],[MIRROR.r+.012,-.006],[MIRROR.r+.012,.008],[MIRROR.r-.002,.012],[MIRROR.r-.008,.008],[MIRROR.r*.66,.0125],[MIRROR.r*.33,.0155],[0,.0165]],44);f.put(disc,c.mirror,new THREE.Matrix4().makeRotationX(Math.PI/2).setPosition(0,MIRROR.y,MIRROR.z));
  f.put(new THREE.TorusGeometry(MIRROR.r+.006,.009,6,44),c.brass,at(0,MIRROR.y,MIRROR.z+.004));f.put(new THREE.CircleGeometry(MIRROR.r+.01,40).rotateY(Math.PI),c.dark,at(0,MIRROR.y,MIRROR.z-.011));
  const cloud=new THREE.Shape();cloud.moveTo(-.17,0);cloud.lineTo(.17,0);cloud.bezierCurveTo(.21,.035,.17,.085,.125,.070);cloud.bezierCurveTo(.150,.120,.120,.165,.075,.140);cloud.bezierCurveTo(.060,.185,.118,.215,.150,.262);cloud.bezierCurveTo(.055,.185,-.055,.185,-.150,.262);cloud.bezierCurveTo(-.118,.215,-.060,.185,-.075,.140);cloud.bezierCurveTo(-.120,.165,-.150,.120,-.125,.070);cloud.bezierCurveTo(-.17,.085,-.21,.035,-.17,0);
  f.put(extrude(cloud,.046,.006,7),c.black,at(0,1.06,MIRROR.z+.022));f.box(0,1.070,MIRROR.z+.022,.40,.022,.085,c.black);}
 // A hoop of straw around the mirror; the beads hang from it like fruit.
 const ring=new THREE.CatmullRomCurve3(Array.from({length:16},(_,i)=>new THREE.Vector3(Math.cos(i/8*Math.PI)*HOOP.r,HOOP.y+Math.sin(i/8*Math.PI)*HOOP.r,HOOP.z)),true);f.put(rope(ring,()=>.0185,26,96,true,9),c.straw);
 for(const color of COLORS)for(let i=0;i<BEAD_REQUIREMENTS[color];i++){const [x,y,z]=seatAt(color,i),top=y+SIZE[color]*.40,from=color==='gold'?HOOP.y+HOOP.r-.01:y+.055;
  f.put(new THREE.CylinderGeometry(.0022,.0022,Math.max(.01,from-top),5),c.hem,at(x,(from+top)/2,z-(color==='gold'?0:.016)));f.put(new THREE.TorusGeometry(.0085,.0022,6,14,Math.PI*1.5).rotateZ(-Math.PI*.75),c.brass,at(x,top-.006,z));
  if(color!=='gold'){const a=Math.atan2(y+.055-HOOP.y,x);f.put(new THREE.TorusGeometry(.0215,.0045,6,12).rotateY(Math.PI/2).rotateZ(a+Math.PI/2),c.hem,at(x,y+.055,HOOP.z));}}
 // Two posts carry a curved beam, a tie and the sacred rope.
 for(const s of [-1,1]){f.put(lathe([[.052,0],[.054,.020],[.044,.032],[.040,.075],[.034,.085],[.033,1.60],[.030,1.66]],16),c.red,at(s*.575,.5,-.02));f.put(lathe([[.044,.028],[.0435,.078],[.037,.088]],16),c.brass,at(s*.575,.5,-.02));f.put(lathe([[.036,0],[.0375,.006],[.0375,.034],[.036,.040]],16),c.brass,at(s*.575,1.985,-.02));f.box(s*.47,HOOP.y,HOOP.z+.105,.012,.012,.23,c.dark,.003,new THREE.Euler(0,s*.85,0));}
 {const beam=(half:number,low:number,high:number,rise:number)=>{const s=new THREE.Shape(),n=14;for(let i=0;i<=n;i++){const u=i/n*2-1,y=low+rise*Math.abs(u)**3;if(i)s.lineTo(u*half,y);else s.moveTo(u*half,y);}for(let i=n;i>=0;i--){const u=i/n*2-1;s.lineTo(u*(half+.015),high+rise*1.15*Math.abs(u)**3);}s.closePath();return s;};
  f.put(extrude(beam(.655,2.125,2.165,.045),.085,.004),c.red,at(0,0,-.02));f.put(extrude(beam(.690,2.167,2.192,.050),.125,.004),c.black,at(0,0,-.02));f.box(0,2.045,-.02,1.27,.040,.036,c.red);f.box(0,2.088,-.02,.075,.055,.030,c.black);for(const s of [-1,1])f.box(s*.637,2.045,-.02,.012,.046,.042,c.brass,.002);}
 f.put(rope(sag(.555,2.005,.022,.030),t=>.014+.022*Math.sin(Math.PI*t)**.8,13,60,false,9),c.straw);for(const x of [-.46,-.285,.285,.46])f.put(streamer(.062,.185),c.paper,at(x,1.985,.040));
 // Offerings: evergreen in white jars, the bowl of ash and its stick.
 const random=seededRandom(0x5a4a);
 for(const s of [-1,1]){const x=s*.405,z=.035;f.put(lathe([[0,0],[.026,0],[.028,.006],[.040,.040],[.043,.075],[.030,.115],[.019,.130],[.025,.148],[.021,.148],[.015,.130]],18),c.china,at(x,.8,z));
  for(let i=0;i<34;i++){const t=(i+.5)/34,a=i*2.4,r=.012+.060*Math.sin(Math.PI*Math.min(1,t*1.15)),size=.045+.022*random(),leaf=new THREE.BufferGeometry(),lift=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-.9+.9*t+.5*(random()-.5),0,.5*(random()-.5),'YXZ')).premultiply(new THREE.Matrix4().makeRotationY(a));
   leaf.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-size*.27,size*.42,.005,0,size*.5,-.004,size*.27,size*.42,.005,0,size,-.010],3));leaf.setIndex([0,2,1,0,3,2,1,2,4,2,3,4,0,1,2,0,2,3,1,4,2,2,4,3]);const flat=leaf.toNonIndexed();flat.computeVertexNormals();leaf.dispose();
   f.put(flat,tint(c.green,.7+.7*random()),lift.setPosition(x+Math.sin(a)*r,.8+.150+t*.205,z+Math.cos(a)*r));}
  f.put(new THREE.CylinderGeometry(.003,.004,.25,5),c.wood,at(x,1.03,z));}
 {const y=.504;f.put(lathe([[0,.018],[.040,.018],[.062,.030],[.074,.055],[.070,.080],[.063,.090],[.069,.100],[.066,.104],[.058,.098],[.055,.084]],24),c.dark,at(0,y,.285));f.put(lathe([[.057,.086],[.030,.091],[0,.094]].reverse() as [number,number][],20),c.ash,at(0,y,.285));for(let i=0;i<3;i++)f.put(new THREE.SphereGeometry(.013,8,6).scale(1,1.5,1),c.dark,at(Math.sin(i*2.094)*.045,y+.012,.285+Math.cos(i*2.094)*.045));
  f.put(new THREE.CylinderGeometry(.0024,.0024,STICK_LONG,6),c.stick,at(0,STICK_FOOT+STICK_LONG/2,.285));}
 WICKS.forEach(([x,y,z,tall],i)=>wicks.push(new THREE.Vector3(x,candle(f,c,x,y+.002,z,tall,i+1),z)));
 forgeLamp(f,c,ceiling);return f.build();
}
const STICK_FOOT=.594,STICK_LONG=.17;
/** Six-sided hanging lantern of dark bronze: paper behind a lattice, a roof with lifted corners. */
function forgeLamp(f:Forge,c:Palette,ceiling:number){
 const x=0,z=.12,y=2.36,hex=(p:readonly (readonly [number,number])[])=>{const g=lathe(p,6).toNonIndexed();g.computeVertexNormals();return g;};
 f.put(hex([[0,0],[.05,0],[.105,.020],[.125,.024],[.125,.040],[.100,.046]]),c.dark,at(x,y,z));f.put(own(hex([[.098,0],[.098,1]]).scale(1,.200,1)),c.shade,at(x,y+.046,z));
 for(let i=0;i<6;i++){const a=i*Math.PI/3;f.box(x+Math.sin(a)*.106,y+.145,z+Math.cos(a)*.106,.012,.205,.012,c.dark,.002,new THREE.Euler(0,a,0));for(const k of [-1,0,1])f.box(x+Math.sin(a+Math.PI/6)*.089+Math.cos(a+Math.PI/6)*k*.028,y+.145,z+Math.cos(a+Math.PI/6)*.089-Math.sin(a+Math.PI/6)*k*.028,.004,.195,.004,c.dark,.001,new THREE.Euler(0,a+Math.PI/6,0));f.put(new THREE.TorusGeometry(.022,.006,6,10,Math.PI*1.2).rotateZ(-.4).rotateY(a-Math.PI/2),c.dark,at(x+Math.sin(a)*.178,y+.262,z+Math.cos(a)*.178));}
 f.put(hex([[.108,.240],[.185,.244],[.186,.252],[.130,.276],[.075,.315],[.040,.345],[.028,.350]]),c.dark,at(x,y,z));f.put(lathe([[.026,.345],[.034,.352],[.022,.362],[.028,.378],[.016,.394],[.004,.410]],12),c.brass,at(x,y,z));
 for(let h=y+.415,i=0;h<ceiling;h+=.034,i++)f.put(new THREE.TorusGeometry(.0125,.0034,4,7).scale(.7,1.6,1).rotateY(i%2*Math.PI/2),c.dark,at(x,h,z));
}

/** Everything of the gate that stands still, front toward +z. `a`: half the opening, `b`: half the whole, `top`: clear height. */
const LINTEL=2.48;
function forgeGate(c:Palette,a:number,b:number,top:number,back:number){
 const f=new Forge(),petal=extrude(cusp(new THREE.Shape(),.066,.09),.006,.002,3),shide=streamer(.095,.30),wing=[a+.30,b-.20] as const,mid=(wing[0]+wing[1])/2,wide=wing[1]-wing[0],deck=Math.min(top,3.5);
 for(const s of [-1,1]){
  // Round pillar on a stone, shod and collared in brass.
  const x=s*(a+.165);f.put(lathe([[.17,0],[.172,.03],[.158,.055],[.150,.06]],20),c.stone,at(x,0,.03));f.put(lathe([[.138,.05],[.140,.9],[.136,LINTEL+.30]],24),c.red,at(x,0,.03));
  f.put(lathe([[.143,.06],[.146,.30],[.150,.31],[.150,.335],[.143,.345]],24),c.brass,at(x,0,.03));for(let i=0;i<12;i++){const t=i*Math.PI/6;f.put(petal,c.brass,new THREE.Matrix4().makeRotationY(t).multiply(at(0,.385,.1435)).premultiply(at(x,0,.03)));}
  f.put(lathe([[.140,LINTEL-.16],[.146,LINTEL-.15],[.146,LINTEL-.06],[.140,LINTEL-.05]],24),c.brass,at(x,0,.03));f.box(s*(b-.10),(LINTEL+.02)/2,0,.20,LINTEL+.02,.20,c.black);
  // Wing: boards below, a lattice of set-on-edge bars above.
  for(const [y,h,d] of [[.07,.14,.13],[.98,.11,.11],[LINTEL-.09,.10,.11]] as const)f.box(s*mid,y,0,wide+.06,h,d,c.black);
  const n=Math.max(3,Math.round(wide/.165));for(let i=0;i<n;i++)f.box(s*(wing[0]+(i+.5)*wide/n),.53,-.012,wide/n-.004,.82,.028,c.wood,.004);f.box(s*mid,1.69,-.038,wide,1.34,.014,tint(c.wood,.55),.002);
  const bars=Math.max(5,Math.round(wide/.095));for(let i=0;i<bars;i++)f.box(s*(wing[0]+(i+.5)*wide/bars),1.69,.004,.032,1.34,.032,c.red,.003,new THREE.Euler(0,Math.PI/4,0));f.box(s*mid,1.69,.012,wide,.045,.036,c.black);
  for(const y of [.98,LINTEL-.09])for(const x of [wing[0]+.05,wing[1]-.05])f.put(stud(.024),c.brass,at(s*x,y,.055));
  // Chamber: boards between posts, seen from the room behind the gate as well.
  const deep=back-.25;for(let i=0;i<=3;i++)f.box(s*(b-.075),(LINTEL+.02)/2,-.25-i*deep/3+(i===3?.06:0),.15,LINTEL+.02,.12,c.black);for(let i=0;i<12;i++)f.box(s*(b-.085),1.24,-.25-(i+.5)*deep/12,.045,2.44,deep/12-.004,c.wood,0);for(const y of [.12,1.25,2.40])f.box(s*(b-.055),y,-.25-deep/2,.045,.12,deep,c.black,0);
  // Carved nose of the beam and its end cap.
  const nose=new THREE.Shape();nose.moveTo(0,0);nose.lineTo(.13,0);nose.bezierCurveTo(.24,.01,.27,.10,.20,.13);nose.bezierCurveTo(.15,.15,.13,.10,.165,.085);nose.bezierCurveTo(.12,.07,.09,.13,.13,.18);nose.bezierCurveTo(.17,.23,.25,.20,.27,.26);nose.lineTo(0,.26);nose.closePath();
  f.put(extrude(nose,.14,.008,8),c.black,s>0?at(b+.01,LINTEL+.02,0):new THREE.Matrix4().makeRotationY(Math.PI).setPosition(-b-.01,LINTEL+.02,0));
  f.put(flower(.085),c.brass,at(x,LINTEL+.165,.150));
 }
 f.box(0,LINTEL+.155,0,b*2+.04,.27,.28,c.black,.014);f.box(0,LINTEL+.035,.143,b*2-.1,.018,.012,c.brass,.003);f.box(0,.02,-.02,a*2+.05,.04,.30,c.stone,.010);
 for(let i=0,n=Math.round(b*2/.20);i<n;i++)f.box(-b+(i+.5)*b*2/n,1.24,-back+.075,b*2/n-.004,2.44,.045,c.wood,0);for(const y of [.12,1.25,2.40])f.box(0,y,-back+.045,b*2,.12,.05,c.black,0);
 f.box(0,LINTEL+.06,-back/2-.10,b*2+.10,.05,back+.05,c.wood);
 // Inside, behind the leaves: a paper wall with morning in it.
 {const w=a*2+.5,y0=.10,h=2.26,z=-back+.115;f.put(own(new THREE.PlaneGeometry(w,h)),c.beyond,at(0,y0+h/2,z));for(let i=0;i<=8;i++)f.box(-w/2+i*w/8,y0+h/2,z+.02,i%8?.018:.05,h,.03,c.black,.002);for(let i=0;i<=6;i++)f.box(0,y0+i*h/6,z+.02,w,i%6?.018:.06,.028,c.black,.002);for(const s of [-1,1])f.box(s*(w/2+(b-.11-w/2)/2),1.24,z+.01,b-.11-w/2,2.44,.03,c.wood);}
 // What stands on the lintel depends on the room: struts, a second beam and a boarded eave where there is air.
 if(deck>=LINTEL+.78){
  const y=LINTEL+.29,rise=deck-.30-y,s=new THREE.Shape();s.moveTo(-.44,0);s.bezierCurveTo(-.36,.02,-.30,rise*.38,-.20,rise*.60);s.bezierCurveTo(-.14,rise*.78,-.12,rise,-.10,rise);s.lineTo(.10,rise);s.bezierCurveTo(.12,rise,.14,rise*.78,.20,rise*.60);s.bezierCurveTo(.30,rise*.38,.36,.02,.44,0);s.lineTo(.26,0);s.bezierCurveTo(.20,rise*.10,.14,rise*.42,0,rise*.46);s.bezierCurveTo(-.14,rise*.42,-.20,rise*.10,-.26,0);s.closePath();
  f.put(extrude(s,.10,.008,8),c.red,at(0,y,.02));f.put(flower(.055),c.brass,at(0,y+rise*.70,.072));
  for(const x of [-b+.18,-a-.165,a+.165,b-.18]){f.put(moulding(.075,.075,[[0,0],[.045,.075],[.045,Math.max(.09,rise)]]),c.black,at(x,y,.02));}
  f.box(0,deck-.225,.02,b*2+.30,.15,.16,c.red,.010);
  const slope=Math.atan2(.17,.62),n=Math.round(b*2/.215);for(let i=0;i<=n;i++){f.box(-b+i*b*2/n,deck-.150,.30,.050,.060,.62,c.wood,.004,new THREE.Euler(slope,0,0));f.box(-b+i*b*2/n,deck-.238,.602,.052,.062,.006,c.brass,.001,new THREE.Euler(slope,0,0));}
  f.box(0,deck-.095,.29,b*2+.36,.030,.70,tint(c.wood,.7),.004,new THREE.Euler(slope,0,0));f.box(0,deck-.186,.640,b*2+.38,.055,.045,c.black);
 }else f.put(moulding(b+.02,.16,[[0,0],[.03,.03],[.03,.06],[.07,Math.min(.12,Math.max(.07,deck-LINTEL-.36))]]),c.red,at(0,LINTEL+.29,0));
 // The great rope and its streamers.
 f.put(rope(sag(a+.20,LINTEL-.02,.178,.105),t=>.020+.044*Math.sin(Math.PI*t)**.9,17,96,false,9),c.straw);
 for(const [x,y] of [[-.72,.095],[-.24,.150],[.24,.150],[.72,.095]] as const){f.put(shide,c.paper,at(x*a/1.26,LINTEL-.04-y,.184));}
 for(const s of [-1,1])f.put(tassel(),c.straw,at(s*.50*a/1.26,LINTEL-.16,.180));
 return f.build();
}
/** Straw ends hanging out of the rope, bound at the neck. */
function tassel(){const g=lathe([[0,0],[.016,-.004],[.022,-.030],[.013,-.050],[.020,-.075],[.034,-.200],[.036,-.235],[0,-.225]].reverse() as [number,number][],14);const p=g.getAttribute('position');for(let i=0;i<p.count;i++){const y=p.getY(i),r=1+.10*Math.sin(Math.atan2(p.getZ(i),p.getX(i))*7)*(y<-.06?1:0);p.setX(i,p.getX(i)*r);p.setZ(i,p.getZ(i)*r);}g.computeVertexNormals();return g;}
const stud=(r:number)=>lathe([[r*1.25,0],[r*1.2,r*.22],[r*.84,r*.62],[0,r]],8).rotateX(Math.PI/2);
/** Six-petalled cover over a nail (六葉). */
function flower(r:number){const s=new THREE.Shape();for(let i=0;i<=24;i++){const a=i/24*Math.PI*2,q=r*(.84+.16*Math.abs(Math.cos(a*3))**.6);if(i)s.lineTo(Math.cos(a)*q,Math.sin(a)*q);else s.moveTo(q,0);}s.closePath();const g=extrude(s,.010,.003,1),boss=stud(r*.42).translate(0,0,.004),out=new THREE.BufferGeometry(),flat=[g,boss.toNonIndexed()];for(const name of ['position','normal'])out.setAttribute(name,new THREE.Float32BufferAttribute(flat.flatMap(q=>Array.from(q.getAttribute(name).array)),3));out.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(out.getAttribute('position').count*2),2));g.dispose();boss.dispose();return out;}
/** One door leaf, centred on its own axis. The paper seal lies across the joint: its character comes apart in the very
 * two halves it is written with, 圭 and 寸, when the leaves do. */
function forgeLeaf(c:Palette,wide:number,side:number){
 const f=new Forge(),h=2.40,y=.045+h/2,z=-.17,inner=-side*(wide/2),nail=stud(.017),cover=flower(.050);
 for(const s of [-1,1])f.box(s*(wide/2-.055),y,z,.11,h,.075,c.black);for(const q of [.105,.86,1.60,2.385])f.box(0,q,z,wide-.2,.12,.070,c.black);
 const n=Math.max(3,Math.round((wide-.22)/.17));for(let i=0;i<n;i++)f.box((i+.5-n/2)*(wide-.22)/n,y,z-.006,(wide-.22)/n-.003,h-.1,.036,c.red,.005);
 for(const q of [.48,1.23,1.99]){f.put(extrude(cusp(new THREE.Shape(),(wide-.22)*.62,q===1.23?.44:.42),.010,.003,6),c.black,at(0,q,z+.018));f.put(extrude(cusp(new THREE.Shape(),(wide-.22)*.56,q===1.23?.39:.37),.010,.003,6),tint(c.red,1.15),at(0,q,z+.024));f.put(cover,c.brass,at(0,q-.01,z+.032));}
 // Strap fittings with split tails and rows of domed nails.
 const tail=wide*.30,w=.074,strap=extrude(polygon([[0,-w/2],[tail*.72,-w/2],[tail*.80,-w*.72],[tail,-w*.20],[tail*.86,0],[tail,w*.20],[tail*.80,w*.72],[tail*.72,w/2],[0,w/2]]),.007,.002,1);
 for(const q of [.105,.86,1.60,2.385]){
  for(const s of [-1,1])f.put(strap,c.brass,s<0?at(-wide/2+.004,q,z+.0405):new THREE.Matrix4().makeRotationZ(Math.PI).setPosition(wide/2-.004,q,z+.0405));
  for(let i=0;i<5;i++){const x=(i-2)*(wide-.12)/4;if(q!==1.60||Math.abs(x-inner)>.2)f.put(nail,c.brass,at(x,q,z+.042));}}
 {const x=inner+side*.085;f.put(flower(.052),c.brass,at(x,1.10,z+.042));f.put(new THREE.TorusGeometry(.046,.0065,8,24).rotateX(.16),c.brass,at(x,1.055,z+.062));}
 {const w=.165,half=.31,cy=1.42,zs=z+.052,x=(v:number)=>inner+side*v,quad=(pts:number[][],p:Paint,lift:number)=>f.put(new THREE.ShapeGeometry(polygon(pts as unknown as [number,number][])),p,at(0,0,zs+lift));
  f.box(x(w/2-.001),cy,zs-.003,w,half*2,.004,c.paper,.0005);const line=(x0:number,y0:number,x1:number,y1:number,t0:number,t1:number)=>{const l=Math.hypot(x1-x0,y1-y0),nx=-(y1-y0)/l,ny=(x1-x0)/l;quad([[x0+nx*t0,cy+y0+ny*t0],[x0-nx*t0,cy+y0-ny*t0],[x1-nx*t1,cy+y1-ny*t1],[x1+nx*t1,cy+y1+ny*t1]].map(([u,v])=>[inner+u,v]),c.ink,.0005);};
  for(const q of [-.285,-.268,.268,.285])line(side*.004,q,side*(w-.008),q,.0022,.0022);
  if(side<0){line(-.140,.150,-.026,.156,.0085,.0070);line(-.154,.088,-.012,.095,.0080,.0065);line(-.084,.208,-.083,.090,.0085,.0070);line(-.136,.004,-.028,.010,.0085,.0070);line(-.158,-.082,-.008,-.072,.0095,.0080);line(-.083,.052,-.082,-.078,.0080,.0070);}
  else{line(.012,.100,.154,.108,.0085,.0070);line(.108,.205,.110,-.150,.0100,.0085);line(.110,-.148,.070,-.112,.0085,.0020);line(.040,.032,.066,-.020,.0040,.0100);}}
 return f.build();
}
function forgeRing(c:Palette,spots:readonly Position[],altar:Position,lift:readonly number[],wicks:THREE.Vector3[]){const f=new Forge();spots.forEach((p,i)=>{const x=p.x-altar.x,z=p.z-altar.z;f.put(lathe([[0,.002],[.085,.002],[.100,.016],[.094,.020],[.078,.010],[0,.010]],20),c.china,at(x,lift[i],z));wicks.push(new THREE.Vector3(x,candle(f,c,x,lift[i]+.010,z,.21,10+i,.075,1.9),z));});return f.build();}

const NOISE=`float goalHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float goalNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(goalHash(i),goalHash(i+vec2(1.0,0.0)),f.x),mix(goalHash(i+vec2(0.0,1.0)),goalHash(i+vec2(1.0)),f.x),f.y);}
`;
/** Lights that reach nothing but altar and gate: two rows of candles, the three above them, the morning behind the leaves.
 * As lights of the scene they would cost every pixel of the house. */
const NEAR=4;
type SurfaceUniforms={goalGlow:{value:Float32Array};goalNear:{value:THREE.Vector4[]};goalFire:{value:THREE.Color}};
function surfaceFinish(material:THREE.MeshStandardMaterial,uniforms:SurfaceUniforms){
 composeFinish(material,'goal-surface-v1',shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=`attribute vec4 aGoal;\nuniform float goalGlow[${SLOTS}];\nvarying vec3 vGoal;\nvarying float vGlow;\nvarying vec2 vGrain;\n`+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vGoal=aGoal.xyz;vGlow=goalGlow[int(aGoal.w+.5)];vGrain=uv;
   if(abs(aGoal.z-${STICK}.0)<.5)transformed.y=${STICK_FOOT}+(transformed.y-${STICK_FOOT})*max(vGlow,.02);`);
  shader.fragmentShader=`uniform vec4 goalNear[${NEAR}];\nuniform vec3 goalFire;\nvarying vec3 vGoal;\nvarying float vGlow;\nvarying vec2 vGrain;\n`+NOISE+shader.fragmentShader
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   roughnessFactor=vGoal.x;metalnessFactor=vGoal.y;vec3 goalShine=vec3(0.0);
   {float kind=vGoal.z,relief=0.0;vec2 g=vGrain;vec2 pixel=fwidth(g);float near=1.0-smoothstep(.0012,.006,max(pixel.x,pixel.y)),broad=goalNoise(g*vec2(6.0,3.1)),fine=mix(.5,goalNoise(g*vec2(61.0,37.0)),near);
    float up=dot(normal,viewMatrix[1].xyz);
    if(kind<.5){ // lacquer: rubbed through where hands and cloths have passed, and dulled by dust
     float worn=smoothstep(.60,.80,broad*.62+fine*.38),age=goalNoise(g*vec2(1.9,.8)+11.0);diffuseColor.rgb=mix(diffuseColor.rgb*(.52+.40*broad+.42*age),mix(vec3(.030,.014,.010),vec3(.10,.050,.026),step(diffuseColor.r,.03)),worn*.62);
     roughnessFactor+=.10*fine+.22*worn;float dust=smoothstep(.75,.98,up)*(.25+.55*broad);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.100,.082),dust*.42);roughnessFactor=mix(roughnessFactor,.92,dust*.6);
    }else if(kind<1.5){ // timber
     float bend=goalNoise(vec2(g.x*3.0,g.y*1.1))*.055,ring=goalNoise(vec2((g.x+bend)*42.0,g.y*1.6)),pore=mix(.5,goalNoise(vec2((g.x+bend)*260.0,g.y*9.0)),near);
     diffuseColor.rgb*=.58+.62*ring+.30*(pore-.5);roughnessFactor+=.12*(pore-.5);relief=(ring*.6+pore*.4)*.0006;
    }else if(kind<2.5){ // brass that nobody polishes any more
     float age=smoothstep(.34,.76,broad*.55+fine*.45);if(vGoal.x>.25){diffuseColor.rgb=mix(diffuseColor.rgb*1.12,vec3(.060,.052,.034),age*.72);roughnessFactor+=.30*age;metalnessFactor*=1.0-.45*age;}else{ // the mirror holds a dim room: lamplit floor below, dark beams above, and breath on the bronze
      vec3 back=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);float floorLight=smoothstep(.10,-.55,back.y)*exp(-2.2*abs(back.x)),wall=smoothstep(.75,.0,abs(back.y+.02));goalShine=goalFire*diffuseColor.rgb*(.012+.055*wall+.16*floorLight)*(.72+.5*broad);
      diffuseColor.rgb*=.86+.20*broad;roughnessFactor+=.12*smoothstep(.45,.8,broad*.6+fine*.4);}
    }else if(kind<3.5){ // cloth and paper
     float weave=sin(g.x*2600.0)*sin(g.y*2600.0)*near;diffuseColor.rgb*=.80+.26*broad+.05*weave;
    }else if(kind<4.5){ // straw: fibres follow the twist
     float fibre=goalNoise(vec2(g.x*46.0,g.y*9.0)),groove=abs(cos(1.5*g.x*6.2831853));diffuseColor.rgb*=(.55+.75*fibre)*mix(.30,1.0,smoothstep(.02,.45,groove));relief=fibre*.0011;
    }else if(kind<5.5){ // wax lets its own flame through
     float high=clamp(g.y,0.0,1.0);goalShine=goalFire*vec3(1.0,.62,.30)*vGlow*(.03+1.15*high*high*high);diffuseColor.rgb*=.9+.14*broad;
    }else if(kind<6.5){ // leaf gold, laid square by square and coming away
     vec2 square=floor(g/.108),in1=abs(fract(g/.108)-.5);float tone=goalHash(square+7.0),bare=smoothstep(.56,.70,broad*.58+fine*.42+.10*smoothstep(.44,.5,max(in1.x,in1.y)));
     diffuseColor.rgb*=.55+.55*tone;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.028,.014,.010),bare);metalnessFactor*=1.0-bare;roughnessFactor=mix(roughnessFactor+.18*fine,.5,bare);
    }else if(kind<7.5){ // paper with light behind it
     float cloud=goalNoise(g*vec2(5.0,3.0)+3.0),fibre=mix(.5,goalNoise(g*vec2(90.0,22.0)),near),middle=exp(-pow((g.y-.42)/.34,2.0));goalShine=goalFire*vGlow*mix(vec3(1.0,.66,.34),vec3(1.0,.90,.74),middle)*(.45+.55*middle)*(.72+.34*cloud+.16*fibre);
    }else if(kind<8.5){diffuseColor.rgb*=.78+.40*broad+.16*(fine-.5);
    }else if(kind<9.5){goalShine=vec3(1.0,.16,.05)*vGlow*(.7+.6*broad);
    }else if(kind>10.5){ // the morning on the far side: paper, a low bright band, blue above
     float cloud=goalNoise(g*vec2(1.7,1.1)+5.0),fibre=mix(.5,goalNoise(g*vec2(90.0,22.0)),near),low=exp(-pow((g.y-.12)/.42,2.0));goalShine=vGlow*mix(vec3(.17,.25,.40),vec3(1.0,.80,.56),low)*(.35+.85*low)*(.74+.34*cloud+.14*fibre);
    }else diffuseColor.rgb*=.8;
    if(relief>0.0){vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float det=dot(dx,r1);if(abs(det)>1e-12)normal=normalize(abs(det)*normal-sign(det)*(dFdx(relief)*r1+dFdy(relief)*r2)*near);}
    roughnessFactor=clamp(roughnessFactor,.12,1.0);
   }`)
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n   totalEmissiveRadiance+=goalShine;')
   .replace('#include <lights_fragment_end>',`{IncidentLight near;near.visible=true;vec3 here=cameraPosition+(vec4(geometryPosition,0.0)*viewMatrix).xyz;
    for(int i=0;i<${NEAR};i++){vec3 to=goalNear[i].xyz-here;float square=dot(to,to);near.direction=normalize((viewMatrix*vec4(to,0.0)).xyz);near.color=goalFire*(goalNear[i].w/(square+.022));
     RE_Direct(near,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}}
   #include <lights_fragment_end>`);
 });
}
/** Flames, the ember, smoke: upright cards that turn to the eye, one draw for all of them. */
const FLAME=0,EMBER=1,SMOKE=2;
const FLAME_VERT=`attribute vec4 place;attribute vec4 fire;uniform float clock,still;varying vec2 at;varying vec4 lit;
 #include <fog_pars_vertex>
 void main(){
  at=vec2(position.x*2.0,position.y);lit=fire;float tall=place.w*(fire.z<.5?mix(.35,1.0,min(fire.x,1.2)):1.0),wide=fire.z>1.5?tall*.30:tall*1.15;
  vec3 root=(modelMatrix*vec4(place.xyz,1.0)).xyz,side=normalize(cross(vec3(0.0,1.0,0.0),cameraPosition-root));
  vec4 mvPosition=viewMatrix*vec4(root+side*position.x*wide+vec3(0.0,(position.y-(fire.z>1.5?0.0:.22))*tall*1.35,0.0),1.0);
  gl_Position=fire.x>.004?projectionMatrix*mvPosition:vec4(2.0,2.0,2.0,1.0);
  #include <fog_vertex>
 }`;
const FLAME_FRAG=`varying vec2 at;varying vec4 lit;uniform float clock,still;uniform vec3 fireColor;
 #include <fog_pars_fragment>
 ${NOISE}
 void main(){
  float power=lit.x,seed=lit.y,t=clock*(1.0-still);vec3 light=vec3(0.0);float a=0.0;
  if(lit.z<.5){
   float y=(at.y-.165)/.62,sway=(goalNoise(vec2(seed,t*2.3)-vec2(0.0,max(y,0.0)*1.4))-.5)*(.16+.55*lit.w)*max(y,0.0),x=(at.x+sway)*1.30;
   // A drop: round at the wick, drawn out to a thread.
   float half1=.215*sqrt(max(y,0.0))*pow(max(1.0-y,0.0),.72)*2.05,body=y>0.0&&y<1.0?smoothstep(1.0,.52,abs(x)/(half1+.004)):0.0;
   vec3 hue=mix(vec3(1.0,.40,.10),vec3(1.0,.80,.46),smoothstep(.0,.42,y));hue=mix(vec3(.16,.26,.75)*.55,hue,smoothstep(-.02,.20,y));float dark=1.0-.45*exp(-pow(x/.10,2.0)-pow((y-.16)/.13,2.0));
   float r=length(vec2(at.x,(at.y-.40)*1.15)),halo=pow(max(1.0-r,0.0),3.0);
   light=hue*body*dark*3.1+fireColor*halo*.20;a=clamp(body+halo*.10,0.0,1.0)*min(power*1.3,1.0);light*=min(power,1.6);
  }else if(lit.z<1.5){float r=length(vec2(at.x,(at.y-.22)*1.6));a=smoothstep(.30,.10,r);light=vec3(1.0,.24,.05)*(a*2.4+.25*pow(max(1.0-r,0.0),4.0))*power;
  }else{
   float y=at.y,rise=smoothstep(.04,.5,y),bend=(goalNoise(vec2(seed,y*3.2-t*.45))-.5)*1.5*rise+(goalNoise(vec2(seed+9.0,y*8.0-t*.9))-.5)*.5*rise,x=at.x+bend,w=.045+.26*y*y;
   a=exp(-x*x/(w*w))*smoothstep(0.0,.03,y)*pow(1.0-y,1.6)*smoothstep(1.0,.7,abs(at.x))*(.045/(w+.02))*power*.040;light=vec3(.62,.66,.74)*a;a*=.0;
  }
  #ifdef USE_FOG
   light*=exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);a*=exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
  #endif
  if(light.r+light.b<.0004)discard;
  gl_FragColor=vec4(light,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;
/** Candlelight on the floor, by the light a flame at that height really sheds there. */
const POOL_VERT=`attribute vec4 place;attribute vec3 fire;varying vec2 at;varying vec4 lit;
 #include <fog_pars_vertex>
 void main(){at=position.xz*place.w;lit=vec4(fire,place.w);vec4 mvPosition=modelViewMatrix*vec4(place.xyz+vec3(position.x,0.0,position.z)*place.w,1.0);gl_Position=fire.x>.002?projectionMatrix*mvPosition:vec4(2.0,2.0,2.0,1.0);
  #include <fog_vertex>
 }`;
const POOL_FRAG=`varying vec2 at;varying vec4 lit;uniform vec3 fireColor;uniform vec2 slit;
 #include <fog_pars_fragment>
 ${NOISE}
 void main(){
  float r2=dot(at,at),h=lit.y,window=max(1.0-r2/(lit.w*lit.w),0.0),grain=.78+.44*goalNoise(at*vec2(9.0,31.0)+lit.w);
  vec3 light=fireColor*vec3(.105,.066,.038)*(lit.x*h/pow(r2+h*h+.01,1.5)*window*window*grain);
  // The foot of a candle stands in its own shade; what comes through the gate is cut by the leaves.
  if(lit.z<.2)light*=smoothstep(.055,.16,sqrt(r2));else if(lit.z>.8){float away=max(-at.y,0.0),wide=max(away/slit.y,1.0)*slit.x,edge=.03+.24*max(away-slit.y,0.0);light=vec3(.064,.045,.030)*lit.x*(.62+.76*goalNoise(at*vec2(27.0,1.3)))*step(.001,away)/(1.0+away*away*.10)*window*(1.0-smoothstep(wide-edge,wide+edge,abs(at.x)));}
  #ifdef USE_FOG
   light*=exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
  #endif
  gl_FragColor=vec4(light,0.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;

const ADD={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,fog:true} as const;
const ease=(from:number,to:number,dt:number,tau:number)=>to+(from-to)*Math.exp(-dt/tau);
const ALTAR_CANDLES=WICKS.length,SMOKE_SECONDS=1.8,PALE_GATE=.85;
/** Altar, gate and the ring of nine. Nothing here is a light of the scene: the lamp overhead belongs to the baked field
 * (`altarLamp`, `altarPower`), candles light their few square metres inside the surface's own shader. */
export function createGoalMeshes(scene:THREE.Scene,goal:ShrineGoal,options?:GoalOptions):GoalMeshes{
 const o:GoalOptions=options??{spots:[],look:{lamp:'#FFB066',accent:'#B3331F'},lessMotion:()=>false,finish:()=>{}},scale=goal.horizontalScale,half=GOAL_WALLS[1].minX*scale,outer=GOAL_WALLS[3].maxX*scale,back=GOAL_WALLS[4].maxZ-GOAL.z;
 const height=o.height??3.6,base=o.ground?.(goal.altar.x,goal.altar.z)??0,colors=palette(o.look.accent),fire=new THREE.Color(o.look.lamp).lerp(new THREE.Color('#ffc58a'),.5);
 const glow={value:new Float32Array(SLOTS)},near={value:Array.from({length:NEAR},()=>new THREE.Vector4(0,-99,0,0))},surface=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:0});surface.name='goal';surfaceFinish(surface,{goalGlow:glow,goalNear:near,goalFire:{value:fire}});o.finish(surface);
 const root=(name:string,x:number,z:number,turned=true)=>{const g=new THREE.Group();g.name=name;g.position.set(x,0,z);if(turned)g.rotation.y=Math.PI;scene.add(g);return g;};
 const solid=(parent:THREE.Object3D,geometry:THREE.BufferGeometry,name:string,shadow=true)=>{const m=new THREE.Mesh(geometry,surface);m.name=name;m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m;};
 const altarRoot=root('goal-altar',goal.altar.x,goal.altar.z),gateRoot=root('goal-gate',GOAL.x+goal.offset.x,GOAL.z+goal.offset.z),ringRoot=root('goal-ring',goal.altar.x,goal.altar.z,false),roots=[altarRoot,gateRoot,ringRoot],wicks:THREE.Vector3[]=[],ringWicks:THREE.Vector3[]=[];
 solid(altarRoot,forgeAltar(colors,height,wicks),'altar');solid(gateRoot,forgeGate(colors,half,outer,height,back),'gate');
 const leaves=[-1,1].map(side=>{const m=solid(gateRoot,forgeLeaf(colors,half*.995,side),'gate-leaf');m.position.x=side*half/2;return m;});
 const spots=o.spots.slice(0,RING.count),lifts=spots.map(p=>(o.ground?.(p.x,p.z)??0)-base);if(spots.length)solid(ringRoot,forgeRing(colors,spots,goal.altar,lifts,ringWicks),'ring',false);
 // Beads: one instanced mesh per colour; `seat` is where another hand may hang better ones.
 const shape=o.bead?null:plainBead(),plain:THREE.MeshStandardMaterial[]=[],beadLook={blue:['#2f74ad','#3a86bd',.42],red:['#a92a35','#c9303d',.46],gold:['#e0b254','#d99a2c',.50]} as const;
 const beads=COLORS.map(color=>{let look=o.bead?.(color);if(!look){const [c,e,k]=beadLook[color],m=new THREE.MeshStandardMaterial({color:c,emissive:e,emissiveIntensity:k,roughness:.18,metalness:color==='gold'?.8:.05});m.name='offering-'+color;o.finish(m);plain.push(m);look={geometry:shape!,material:m};}
  const m=new THREE.InstancedMesh(look.geometry,look.material,BEAD_REQUIREMENTS[color]);m.name='offered-'+color;m.count=0;m.visible=false;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);ringRoot.add(m);return m;});
 const seats=COLORS.flatMap(color=>Array.from({length:BEAD_REQUIREMENTS[color]},(_,i)=>{const [x,y,z]=seatAt(color,i);return new THREE.Vector3(-x,y,-z);})),from=seats.map(()=>new THREE.Vector3()),began=new Float64Array(SEATS).fill(-Infinity),shown=new Uint8Array(SEATS);
 // Flames.
 const count=ALTAR_CANDLES+spots.length*2+2,place=new Float32Array(count*4),burn=new Float32Array(count*4),set=(i:number,x:number,y:number,z:number,size:number,kind:number)=>{place.set([x,y,z,size],i*4);burn[i*4+1]=i*7.31;burn[i*4+2]=kind;};
 const RING_AT=ALTAR_CANDLES,SMOKE_AT=RING_AT+spots.length,EMBER_AT=count-2,WISP_AT=count-1;
 wicks.forEach((w,i)=>set(i,-w.x,w.y,-w.z,.075,FLAME));ringWicks.forEach((w,i)=>{set(RING_AT+i,w.x,w.y,w.z,.115,FLAME);set(SMOKE_AT+i,w.x,w.y,w.z,.75,SMOKE);});set(EMBER_AT,0,0,-.285,.016,EMBER);set(WISP_AT,0,0,-.285,.62,SMOKE);
 const card=(points:number[],index:number[])=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setIndex(index);return g;};
 const flameUniforms={...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),clock:{value:0},still:{value:0},fireColor:{value:fire}},flameGeometry=card([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],[0,1,2,0,2,3]),burning=new THREE.InstancedBufferAttribute(burn,4).setUsage(THREE.DynamicDrawUsage),placed=new THREE.InstancedBufferAttribute(place,4).setUsage(THREE.DynamicDrawUsage);
 flameGeometry.setAttribute('place',placed);flameGeometry.setAttribute('fire',burning);flameGeometry.instanceCount=count;flameGeometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.8,0),RING.far+1);
 const flameMaterial=new THREE.ShaderMaterial({...ADD,side:THREE.DoubleSide,uniforms:flameUniforms,vertexShader:FLAME_VERT,fragmentShader:FLAME_FRAG});flameMaterial.name='goal-flames';const flames=new THREE.Mesh(flameGeometry,flameMaterial);flames.name='goal-flames';flames.renderOrder=4;ringRoot.add(flames);
 // Their light on the floor, the altar's own and what falls through the gate.
 const poolCount=spots.length+2,pool=new Float32Array(poolCount*4),shed=new Float32Array(poolCount*3),ALTAR_POOL=spots.length,GATE_POOL=spots.length+1;spots.forEach((p,i)=>{pool.set([ringWicks[i].x,lifts[i]+.036,ringWicks[i].z,2.4],i*4);shed[i*3+1]=ringWicks[i].y-lifts[i]+.06;});
 pool.set([0,.036,-.62,2.2],ALTAR_POOL*4);shed[ALTAR_POOL*3+1]=.75;shed[ALTAR_POOL*3+2]=.5;const beyondZ=gateRoot.position.z+back-.4-goal.altar.z;pool.set([gateRoot.position.x-goal.altar.x,.037,beyondZ,8],GATE_POOL*4);shed[GATE_POOL*3+1]=1.35;shed[GATE_POOL*3+2]=1;
 const slit=new THREE.Vector2(0,back-.4),poolGeometry=card([-1,0,-1,-1,0,1,1,0,1,1,0,-1],[0,1,2,0,2,3]),shedding=new THREE.InstancedBufferAttribute(shed,3).setUsage(THREE.DynamicDrawUsage);poolGeometry.setAttribute('place',new THREE.InstancedBufferAttribute(pool,4));poolGeometry.setAttribute('fire',shedding);poolGeometry.instanceCount=poolCount;poolGeometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(),14);
 const poolMaterial=new THREE.ShaderMaterial({...ADD,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),fireColor:{value:fire},slit:{value:slit}},vertexShader:POOL_VERT,fragmentShader:POOL_FRAG});poolMaterial.name='goal-pools';const pools=new THREE.Mesh(poolGeometry,poolMaterial);pools.name='goal-pools';pools.renderOrder=2;ringRoot.add(pools);
 // The edge nobody may cross while the rite runs. Walls cut it by themselves.
 const saltGeometry=new THREE.RingGeometry(RING.radius-.03,RING.radius+.03,180,1).rotateX(-Math.PI/2);if(o.ground){const p=saltGeometry.getAttribute('position');for(let i=0;i<p.count;i++)p.setY(i,o.ground(p.getX(i)+goal.altar.x,p.getZ(i)+goal.altar.z)-base);}
 const saltMaterial=new THREE.MeshStandardMaterial({color:'#D8D4CA',roughness:1,transparent:true,opacity:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,emissive:'#D8D4CA',emissiveIntensity:.07});saltMaterial.name='salt-line';
 composeFinish(saltMaterial,'salt-line-v1',shader=>{shader.vertexShader='varying vec2 vSalt;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSalt=position.xz;');
  shader.fragmentShader='varying vec2 vSalt;\n'+NOISE+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   {float off=abs(length(vSalt)-${RING.radius.toFixed(1)})/.03,grain=goalNoise(vSalt*140.0)*.6+goalNoise(vSalt*37.0)*.4;diffuseColor.a*=smoothstep(1.0,.35,off+.55*(grain-.5))*(.55+.75*grain);}`);});
 o.finish(saltMaterial);const salt=new THREE.Mesh(saltGeometry,saltMaterial);salt.name='salt-line';salt.position.y=.034;salt.visible=false;salt.receiveShadow=true;salt.renderOrder=1;ringRoot.add(salt);

 const own:AltarState={blue:0,red:0,gold:0,incense:.5,rite:null,riteSeconds:0,inRing:true,unlocked:false,progress:0},matrix=new THREE.Matrix4(),turn=new THREE.Quaternion(),spin=new THREE.Euler(),spot=new THREE.Vector3(),size=new THREE.Vector3();
 const ring=new Float32Array(RING.count);let clock=NaN,left=-1,kindled=-Infinity,breath=0,flare=-Infinity,saltShare=0,seal=0;
 const fromGoal=()=>{own.blue=goal.blueOffered;own.red=goal.redOffered;own.gold=goal.goldOffered;own.unlocked=goal.unlocked;own.riteSeconds=goal.riteSeconds;own.rite=goal.riteActive?goal.rite:null;own.progress=goal.progress;return own;};
 const flicker=(i:number,t:number,still:boolean)=>still?1:1+.07*Math.sin(t*9.1+i*2.3)+.05*Math.sin(t*14.7+i*5.1)+.04*Math.sin(t*3.3+i);
 /** Hangs the offered beads, some of them still on their way from the hand. `shown` marks those that have arrived. */
 const hang=(color:number,offered:number,t:number)=>{
  const mesh=beads[color],first=FIRST[COLORS[color]],n=Math.min(mesh.instanceMatrix.count,Math.max(0,offered));let moved=mesh.count!==n;
  for(let i=0;i<n;i++){const k=first+i,age=(t-began[k])/FLIGHT_SECONDS;if(shown[k]&&!moved)continue;
   const arrived=!(age<1)||age<-9,s=arrived?1:Math.max(0,age),go=s*s*(3-2*s),unit=SIZE[COLORS[color]]*(arrived?1:age<0?0:1+(1-go)*.9);
   if(arrived)spot.copy(seats[k]);else{spot.lerpVectors(from[k],seats[k],go);spot.y+=FLIGHT_ARC*Math.sin(Math.PI*s);}
   spin.set(0,Math.PI+(arrived?0:(1-go)*5),0);matrix.compose(spot,turn.setFromEuler(spin),size.setScalar(unit));mesh.setMatrixAt(i,matrix);shown[k]=arrived?1:0;moved=true;}
  for(let i=n;i<mesh.instanceMatrix.count;i++){shown[first+i]=0;began[first+i]=-Infinity;}
  if(moved)mesh.instanceMatrix.needsUpdate=true;mesh.count=n;mesh.visible=n>0;
 };
 const seat=(color:BeadColor,index:number)=>{const k=FIRST[color]+Math.max(0,Math.min(BEAD_REQUIREMENTS[color]-1,index|0));return seats[k].clone().add(ringRoot.position);};
 return {
  seat,
  offer(color,index,start,seconds){if(!(index>=0&&index<BEAD_REQUIREMENTS[color]))return;const k=FIRST[color]+index;from[k].copy(start).sub(ringRoot.position);began[k]=seconds;shown[k]=0;beads[COLORS.indexOf(color)].count=Math.min(beads[COLORS.indexOf(color)].count,index);},
  show(visible){for(const r of roots)r.visible=visible;},
  update(state=fromGoal(),seconds){
   const t=Number.isFinite(seconds)?seconds!:(Number.isFinite(clock)?clock:0)+1/60,dt=Number.isFinite(clock)?Math.max(0,Math.min(.1,t-clock)):0,still=o.lessMotion(),snap=!Number.isFinite(clock);clock=t;
   hang(0,state.blue,t);hang(1,state.red,t);hang(2,state.gold,t);
   const open=Math.max(0,Math.min(1,state.progress));leaves[0].position.x=-(half/2+open*1.78*scale);leaves[1].position.x=-leaves[0].position.x;
   // Altar candles take light when their bead arrives.
   let west=0,east=0,high=0;
   for(let i=0;i<ALTAR_CANDLES;i++){const want=shown[i],p=burn[i*4]=snap?want:ease(burn[i*4],want,dt,want?.16:.10),f=p*flicker(i,t,still);burn[i*4+3]=still?0:.12;glow.value[i+1]=f*.85;if(i<3)west+=f;else if(i<6)east+=f;else high+=f;}
   near.value[0].set(goal.altar.x+.31,base+.70,goal.altar.z-.30,west*NEAR_CANDLE);near.value[1].set(goal.altar.x-.31,base+.70,goal.altar.z-.30,east*NEAR_CANDLE);near.value[2].set(goal.altar.x,base+1.12,goal.altar.z-.06,high*NEAR_CANDLE);
   shed[ALTAR_POOL*3]=(west+east+high)*.16;
   // The ring of nine: all at once, then one after the other, never back.
   const need=Math.max(0,state.riteSeconds||0),lit=candlesLit(state.unlocked,state.rite,need),running=state.unlocked&&state.rite!==null&&need>0&&state.rite<need;
   if(!state.unlocked){left=-1;breath=0;}else if(left<0){left=lit;kindled=snap?-Infinity:t;}else left=Math.min(left,lit);
   if(running&&breathOf(state.rite!,need)>breath){breath=breathOf(state.rite!,need);flare=t;}
   const low=running&&!state.inRing,flash=still?0:.9*Math.exp(-(t-flare)/.35);
   for(let i=0;i<spots.length;i++){
    const alive=i>=RING.count-left,burns=alive&&t-kindled>=i*.07,smoke=(SMOKE_AT+i)*4,k=(RING_AT+i)*4,before=ring[i];let want=burns?low?.35:1:0;if(low&&burns&&!still)want*=1+.5*Math.sin(t*11+i*1.9)*Math.sin(t*5.3+i);
    const p=ring[i]=snap?want:ease(before,want,dt,want>before?.14:alive?.12:.07);burn[smoke]=!alive&&before>.3?1:Math.max(0,burn[smoke]-dt/SMOKE_SECONDS);
    const f=p*flicker(i+20,t,still)*(burns&&i>=breath*3&&i<breath*3+3?1+flash:1);burn[k]=p<.004?0:f;burn[k+3]=still?0:low?1:.22;glow.value[ALTAR_CANDLES+1+i]=f*.9;shed[i*3]=f;
   }
   const incense=Math.max(0,Math.min(1,Number.isFinite(state.incense)?state.incense:0)),tip=STICK_FOOT+STICK_LONG*Math.max(.02,incense);glow.value[INCENSE]=incense;place[EMBER_AT*4+1]=tip;place[WISP_AT*4+1]=tip+.004;burn[EMBER_AT*4]=incense>.005?still?1:.82+.18*Math.sin(t*1.7):0;burn[WISP_AT*4]=incense>.005?.35+.30*Math.min(3,west+east+high):0;
   glow.value[SHADE]=(.45+.75*Math.min(1,Math.max(state.blue/BEAD_REQUIREMENTS.blue,state.red/BEAD_REQUIREMENTS.red,state.gold)))*(still?1:1+.03*Math.sin(t*1.3));
   // The seal heats up as the breaths are held and is spent once the leaves part.
   seal=ease(seal,open>0?0:running?.12+.9*state.rite!/need:state.unlocked?.12:0,dt,.25);glow.value[SEAL]=seal;glow.value[BEYOND]=PALE_GATE*open;slit.x=half*open;shed[GATE_POOL*3]=open;near.value[3].set(gateRoot.position.x,base+1.5,gateRoot.position.z+back-.75,open*1.6);
   saltShare=snap?+running:ease(saltShare,+running,dt,running?.25:.5);salt.visible=saltShare>.01;saltMaterial.opacity=.55*saltShare;
   flameUniforms.clock.value=t%997;flameUniforms.still.value=still?1:0;burning.needsUpdate=placed.needsUpdate=shedding.needsUpdate=true;
  },
  dispose(){for(const r of roots)r.removeFromParent();for(const r of roots)r.traverse(x=>{if(x instanceof THREE.InstancedMesh)x.dispose();else if(x instanceof THREE.Mesh)x.geometry.dispose();});shape?.dispose();for(const m of [surface,flameMaterial,poolMaterial,saltMaterial,...plain])m.dispose();},
 };
}
/** Light one candle gives the pieces around it. */
const NEAR_CANDLE=.10;
