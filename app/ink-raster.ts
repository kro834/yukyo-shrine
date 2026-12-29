import {HALF,SPAN,STEPS,signposts,type Ink,type MapMark} from './ink-map.ts';
import {brushPath,nameColumns,paintGate,paintSigns,paintWater,shown,spread,type OpenGates,type SketchName} from './map-sketch.ts';
/** 紺紙金泥: draws the sheet of `ink-map.ts`. Two layers, because only one of them may turn: the ink is a picture that is moved and turned as a whole, names and marks stay upright. */
export const CELL_PX=12;
/** Every colour is one CSS value; `map.css` gives those that are tokens of the interface as --map-*. The red of the red districts and the white of one's own place exist nowhere else and stand only here. */
export type MapSkin={ground:string;gold:string;door:string;red:string;hatch:string;opening:string;mark:string;name:string;quiet:string;way:string;danger:string;here:string;blueBead:string;redBead:string;goldBead:string;/** Silver: water, trees and the names of the houses. */water:string;serif:string};
export const MAP_SKIN:Readonly<MapSkin>={ground:'#0a1120',gold:'#e0bc72',door:'#f0e6d0',red:'#cd5c4c',hatch:'#f0866c',opening:'#f6e3b0',mark:'#f0e6d0',name:'#f6e3b0',quiet:'#aeb7c2',way:'#f6e3b0',danger:'#c23a26',here:'#ffffff',blueBead:'#7fc0ee',redBead:'#ef8089',goldBead:'#efc86a',water:'#8fa9c9',serif:"'Yukyo Mincho',serif"};
const TOKENS=Object.entries({ground:'ground',gold:'gold',door:'door',red:'red',hatch:'hatch',opening:'opening',mark:'mark',name:'name',quiet:'quiet',way:'way',danger:'danger',here:'here',blueBead:'bead-blue',redBead:'bead-red',goldBead:'bead-gold',water:'water',serif:'serif'}) as [keyof MapSkin,string][];
/** Reads the skin a style sheet gives an element; what it leaves out keeps its default. */
export function readSkin(style:{getPropertyValue(name:string):string}):MapSkin{const skin={...MAP_SKIN};for(const [key,name] of TOKENS){const v=style.getPropertyValue('--map-'+name).trim();if(v)skin[key]=v;}return skin;}

/** Opacity of the washes and widths in cells. A walked room is the brightest thing on the sheet, what was only seen the faintest. */
const WASH={gold:{room:.34,walk:.19,thin:.075},red:{room:.46,walk:.30,thin:.13},hatch:{dark:.46,thin:.20}},LINE={dark:.2,thin:.13,thinAlpha:.62,door:.11,doorAlpha:.85,thinDoor:.5} as const;
const dice=(seed:number)=>{let s=seed>>>0;return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^s>>>15,s|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};};
const sheet=(n:number)=>{const c=document.createElement('canvas');c.width=c.height=n;return c;};
/** Gold ground in glue never dries evenly: it pools here and lets the paper through there. A seamless tile in one colour. */
function pooled(colour:string){
 const n=192,c=sheet(n),x=c.getContext('2d',{willReadFrequently:true})!;x.fillStyle=colour;x.fillRect(0,0,n,n);
 const im=x.getImageData(0,0,n,n),d=im.data,r=dice(4),noise=(g:number)=>{const grid=Float32Array.from({length:g*g},r);return (u:number,v:number)=>{const a=u*g,b=v*g,i=a|0,j=b|0,e=(t:number)=>t*t*(3-2*t),p=e(a-i),q=e(b-j),i1=(i+1)%g,j1=(j+1)%g;return (grid[j*g+i]*(1-p)+grid[j*g+i1]*p)*(1-q)+(grid[j1*g+i]*(1-p)+grid[j1*g+i1]*p)*q;};},pool=noise(5),grain=noise(64);
 for(let y=0,p=0;y<n;y++)for(let X=0;X<n;X++,p+=4){const a=pool(X/n,y/n),b=grain(X/n,y/n),v=.82+.3*a;d[p]=Math.min(255,d[p]*v);d[p+1]=Math.min(255,d[p+1]*v);d[p+2]=Math.min(255,d[p+2]*v);d[p+3]=255*Math.min(1,.62+.3*a+.26*b);}
 x.putImageData(im,0,0);return c;
}
function hatched(colour:string){const n=CELL_PX/2,c=sheet(n),x=c.getContext('2d')!;x.strokeStyle=colour;x.lineWidth=1.1;x.beginPath();for(const o of [-n,0,n]){x.moveTo(o-1,n+1);x.lineTo(o+n+1,-1);}x.stroke();return c;}
/** Tiles are small and outlive the canvas they were made for: the map opens many times a night. */
const tiles=new Map<string,HTMLCanvasElement>(),tile=(kind:'gold'|'hatch',colour:string)=>{const key=kind+colour;let c=tiles.get(key);if(!c)tiles.set(key,c=(kind==='gold'?pooled:hatched)(colour));return c;};
type Inks={gold:CanvasPattern;hatch:CanvasPattern};
const mixed=new WeakMap<CanvasRenderingContext2D,{key:string;inks:Inks}>();
/** The same ink for every stroke on one canvas, so that a repainted corner fits the rest without a seam. */
function inksOf(ctx:CanvasRenderingContext2D,skin:MapSkin):Inks{
 const key=skin.gold+skin.hatch,old=mixed.get(ctx);if(old?.key===key)return old.inks;
 const inks={gold:ctx.createPattern(tile('gold',skin.gold),'repeat')!,hatch:ctx.createPattern(tile('hatch',skin.hatch),'repeat')!};mixed.set(ctx,{key,inks});return inks;
}
/** Where a corner of the grid really lies: a hand drew these lines. Under half a pixel of twelve, the same every time. */
const shake=(x:number,z:number,axis:number)=>{let h=Math.imul(x*3+axis,0x9e3779b1)^Math.imul(z+7,0x85ebca77);h=Math.imul(h^h>>>15,0x2c1b3c6d);return (((h^h>>>13)>>>0)/4294967296-.5)*.9;};
const near=(i:number,seen:Uint8Array,list:number[])=>{const x=i%SPAN,z=i/SPAN|0;for(let a=Math.max(0,x-1);a<=Math.min(SPAN-1,x+1);a++)for(let b=Math.max(0,z-1);b<=Math.min(SPAN-1,z+1);b++){const j=b*SPAN+a;if(!seen[j]){seen[j]=1;list.push(j);}}};
/** Cells side by side go into the path as one rectangle: thousands of little ones cost more than what is painted in them. `list` runs row by row. */
const rects=(ctx:CanvasRenderingContext2D,list:readonly number[],is:(i:number)=>boolean)=>{let any=false;for(let n=0;n<list.length;){const i=list[n++];if(!is(i))continue;let k=1;while(list[n]===i+k&&list[n]%SPAN&&is(list[n])){k++;n++;}ctx.rect((i%SPAN)*CELL_PX,(i/SPAN|0)*CELL_PX,k*CELL_PX,CELL_PX);any=true;}return any;};
/** Paints the given cells anew, with a ring of neighbours because lines are shared. The result does not depend on the order in which cells were inked. Every cell: the whole sheet. */
export function paintCells(ctx:CanvasRenderingContext2D,ink:Ink,cells:Iterable<number>,skin:Readonly<MapSkin>=MAP_SKIN):void{
 const {level,plan:{cell,edge,room,sketch}}=ink,S=CELL_PX,mine=new Uint8Array(cell.length),area:number[]=[],fresh:number[]=[];
 for(const i of cells)if(i>=0&&i<cell.length){fresh.push(i);near(i,mine,area);}if(!area.length)return;
 // New ink also brings out what is seen from there: a court, a stretch of moat, the trees behind it.
 if(sketch&&fresh.length<cell.length)spread(sketch,fresh,i=>near(i,mine,area));area.sort((a,b)=>a-b);
 const around=mine.slice(),lines=[...area];for(const i of area)near(i,around,lines);
 const inks=inksOf(ctx,skin);
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.beginPath();rects(ctx,area,()=>true);ctx.clip();ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);paintWater(ctx,ink,area,skin,S,lines);
 const wash=(is:(i:number)=>boolean,style:string|CanvasPattern,alpha:number)=>{ctx.beginPath();if(!rects(ctx,area,i=>level[i]>0&&is(i)))return;ctx.globalAlpha=alpha;ctx.fillStyle=style;ctx.fill();};
 for(const red of [false,true]){
  const w=red?WASH.red:WASH.gold,style=red?skin.red:inks.gold,own=(i:number)=>(cell[i]===2)===red;
  wash(i=>own(i)&&level[i]===2&&room[i]>0,style,w.room);wash(i=>own(i)&&level[i]===2&&!room[i],style,w.walk);wash(i=>own(i)&&level[i]===1,style,w.thin);
 }
 wash(i=>cell[i]===2&&level[i]===2,inks.hatch,WASH.hatch.dark);wash(i=>cell[i]===2&&level[i]===1,inks.hatch,WASH.hatch.thin);
 // A line belongs to the better known of its two sides, so it is drawn once.
 const strokes=(bits:number,want:number,inset:number)=>{
  ctx.beginPath();
  for(const i of lines){
   if(level[i]!==want||!(edge[i]&bits))continue;const x=i%SPAN,z=i/SPAN|0;
   for(let d=0;d<4;d++){
    if(!(edge[i]&bits&(17<<d)))continue;const a=x+STEPS[d][0],b=z+STEPS[d][1],there=a<0||b<0||a>=SPAN||b>=SPAN?0:level[b*SPAN+a];if(there>want||there===want&&(d===0||d===3))continue;
    const x1=x+(d===1?1:0),z1=z+(d===2?1:0),x2=x1+(d%2?0:1),z2=z1+(d%2?1:0),ax=x1*S+shake(x1,z1,0),az=z1*S+shake(x1,z1,1),bx=x2*S+shake(x2,z2,0),bz=z2*S+shake(x2,z2,1);
    ctx.moveTo(ax+(bx-ax)*inset,az+(bz-az)*inset);ctx.lineTo(bx-(bx-ax)*inset,bz-(bz-az)*inset);
   }
  }
  ctx.stroke();
 };
 ctx.lineCap='butt';ctx.strokeStyle=skin.door;ctx.lineWidth=S*LINE.door;ctx.globalAlpha=LINE.thinDoor;strokes(240,1,.2);ctx.globalAlpha=LINE.doorAlpha;strokes(240,2,.2);
 ctx.lineCap='round';ctx.strokeStyle=inks.gold;ctx.globalAlpha=LINE.thinAlpha;ctx.lineWidth=S*LINE.thin;strokes(15,1,0);ctx.globalAlpha=1;ctx.lineWidth=S*LINE.dark;strokes(15,2,0);
 paintSigns(ctx,ink,i=>mine[i]>0,skin,S);ctx.restore();
}
/** Every cell of a storey, for a picture nobody waits for. */
export function*allCells():Iterable<number>{for(let i=0;i<SPAN*SPAN;i++)yield i;}
/** The same in strips, the one round row `z` first: opened in the middle of a flight, the sheet may not cost a frame. Only cells with ink, so the canvas has to be empty. */
export function bands(ink:Ink,z:number,rows=8):number[][]{
 const out=new Map<number,number[]>(),row=Math.max(-HALF,Math.min(HALF,Math.round(z)||0));ink.level.forEach((l,i)=>{if(!l)return;const k=Math.round(((i/SPAN|0)-HALF-row)/rows),b=out.get(k);if(b)b.push(i);else out.set(k,[i]);});
 return [...out].sort((a,b)=>Math.abs(a[0])-Math.abs(b[0])).map(b=>b[1]);
}

/** 明朝の図像 on a grid of 24. T: the brush upright, t: the brush across, f: filled. The outlines the rest of the interface uses. */
export const ICONS={
 altar:{T:'M7.2 8.6V21M16.8 8.6V21',t:'M4.6 11.8H19.4M12 7.6V11.8',f:'M2.2 3.4C7 5.2 17 5.2 21.8 3.4L20.9 6.3C16.6 7.4 7.4 7.4 3.1 6.3ZM19.4 11.8L18 10.2L17.4 11.8Z'},
 up:{T:'M4 20V16.4M9 16.4V12.4M14 12.4V8.4',t:'M4 16.4H9M9 12.4H14M14 8.4H20M4 20H20',f:'M18.2 1.8L21 5.6H15.4Z'},
 down:{T:'M4 8.4V4.8M9 12.4V8.4M14 16.4V12.4',t:'M4 8.4H9M9 12.4H14M14 16.4H20M4 20H20',f:'M18.2 12.8L15.4 9H21Z'},
 station:{T:'M5 8.4L7 16.4H17L19 8.4',t:'M3.4 8.4H20.6M2.6 21H21.4M7 12.2H17',f:'M8.6 20.2a1.9 1.9 0 1 0 0-3.8a1.9 1.9 0 0 0 0 3.8ZM15.4 20.2a1.9 1.9 0 1 0 0-3.8a1.9 1.9 0 0 0 0 3.8Z'},
 tool:{T:'M7 10.4C3.4 14.8 4.8 20.8 12 20.8C19.2 20.8 20.6 14.8 17 10.4',t:'M6.6 10.4H17.4M8.2 10.2L6.4 5C8.6 6.4 9.8 5 12 5C14.2 5 15.4 6.4 17.6 5L15.8 10.2',f:'M17 9.4C19.4 9.6 19.8 11.8 21.4 12.6L20.8 14C18.8 13.2 18.6 11.4 17 11.4Z'},
 mirror:{T:'M12 2.6C16.2 2.6 19 5.4 19 9.2C19 13 16.2 15.8 12 15.8C7.8 15.8 5 13 5 9.2C5 5.4 7.8 2.6 12 2.6Z',t:'M8.6 10.6C8.4 7.8 9.8 6 12.2 5.6',f:'M10.7 15.8H13.3L13 22H11Z'},
 note:{T:'M18.4 3.8V20.2',t:'M18.4 6H4.8V18H18.4M15 8.6V15.4M11.8 8.6V14.2M8.4 8.6V12.6',f:'M17 2.4H19.8V4.4H17ZM17 19.6H19.8V21.6H17Z'},
 bundle:{T:'M4.4 12.8C4 18.4 7.4 20.6 12 20.6C16.6 20.6 20 18.4 19.6 12.8',t:'M4.4 12.8C7.4 10.6 16.6 10.6 19.6 12.8M10.6 9.6C9.2 7 6.4 5.4 3.6 6M13.4 9.6C14.8 7 17.6 5.4 20.4 6',f:'M12 7.9C13.5 7.9 14.3 8.8 14.3 9.9C14.3 11 13.5 11.9 12 11.9C10.5 11.9 9.7 11 9.7 9.9C9.7 8.8 10.5 7.9 12 7.9Z'},
 toll:{T:'M7 18.6C6.4 11 7 6.4 12 5.2C17 6.4 17.6 11 17 18.6',t:'M5.4 18.6H18.6M7 14.8H17M7.4 9H16.6M12 5.2V2.4M10.4 2.4H13.6',f:'M12 13.2a1.3 1.3 0 1 0 0-2.6a1.3 1.3 0 0 0 0 2.6Z'},
 here:{f:'M12 2.2L18.6 21L12 16.4L5.4 21Z'},
 // Colour never stands alone: a round head, a squared one, a parent with its children.
 blue:{f:'M12 3.5C16.6 3.5 19.4 7.4 19.4 12C19.4 16.9 16.3 20.6 12.2 20.6C9.4 20.6 7.9 19.2 8.5 18.3C9.5 16.9 12.8 16.9 12.8 13.9C12.6 12.2 11.2 13.3 9.7 13.1C7.4 12.8 6 11 6.1 8.7C6.2 5.6 8.6 3.5 12 3.5Z'},
 red:{f:'M8.3 4H15.4C17.6 4.3 18.2 6.4 18.2 9.4V16.8C18 20.6 15.8 22.3 12.6 22.2C9.2 22.1 6.8 20.8 7 18.9C7.3 17.3 9 17.6 10.6 17.6C12.4 17.6 12.6 16.8 12.6 14.4V11.4C12.6 9.8 11.4 10.1 9.8 10.1C7.6 10 6.6 8.8 6.6 7.1C6.6 5.3 7 4.2 8.3 4Z'},
 gold:{f:'M11.4 2.8C15 2.6 17.6 4.6 18 7.6C20 7 21.2 9.4 19.3 10.7C21 11.2 21 14 19 14.4C19.6 16.4 18.4 17.6 17 17.4C16 19.6 14.2 20.9 11.9 20.8C9.2 20.8 7.8 19.6 8.3 18.4C9.2 16.9 12.5 16.6 12.5 13.4C12.4 10.6 10.8 11.4 9.3 11.2C7 10.8 5.6 9 5.7 6.9C5.8 4.3 8.2 2.9 11.4 2.8Z'},
} satisfies Record<string,{T?:string;t?:string;f?:string}>;
export type MapIcon=keyof typeof ICONS;
const cut=new Map<string,Path2D>(),path=(d:string)=>{let p=cut.get(d);if(!p)cut.set(d,p=new Path2D(d));return p;};
/** One icon upright around (x, y), `size` wide, with the ground's colour round it so that it reads on every wash. `hollow`: known of, but not seen. */
export function paintIcon(ctx:CanvasRenderingContext2D,name:MapIcon,x:number,y:number,size:number,colour:string,under:string|null,o:{turn?:number;hollow?:boolean}={}):void{
 const icon:{T?:string;t?:string;f?:string}=ICONS[name],k=size/24;ctx.save();ctx.translate(x,y);if(o.turn)ctx.rotate(o.turn);ctx.scale(k,k);ctx.translate(-12,-12);ctx.lineJoin='round';ctx.lineCap='butt';
 if(under){ctx.strokeStyle=under;for(const [d,w] of [[icon.T,2],[icon.t,1.6],[icon.f,0]] as const)if(d){ctx.lineWidth=w+4.4/k/Math.max(1,24/size)*.8;ctx.stroke(path(d));}}
 ctx.strokeStyle=ctx.fillStyle=colour;if(icon.T){ctx.lineWidth=2.2;ctx.stroke(path(icon.T));}if(icon.t){ctx.lineWidth=1.6;ctx.stroke(path(icon.t));}
 if(icon.f){if(o.hollow){if(under){ctx.fillStyle=under;ctx.fill(path(icon.f));}ctx.lineWidth=2;ctx.stroke(path(icon.f));}else ctx.fill(path(icon.f));}
 ctx.restore();
}

/** Which part of the sheet is looked at, and how large. x, z: the cell in the middle; cx, cy: where that middle lies on the canvas; turn: clockwise; cell: pixels per cell; pin: pixels of a mark. */
export type MapView={x:number;z:number;cx:number;cy:number;turn:number;cell:number;pin:number;width:number;height:number};
const PLAIN:MapView={x:0,z:0,cx:(HALF+.5)*CELL_PX,cy:(HALF+.5)*CELL_PX,turn:0,cell:CELL_PX,pin:20,width:SPAN*CELL_PX,height:SPAN*CELL_PX};
/** 37 cells across, and the visitor below the middle: what lies ahead is worth more than what was walked. */
export const CARRIED={cells:37,ahead:.6} as const;
/** The sheet that is carried: the way one looks is up. `yaw` is that of the camera, positive to the left. */
export function carriedView(f:{x:number;z:number;yaw:number},size:number,pin:number,/** Written over instead of a new one: this is asked for in every frame. */into:MapView={...PLAIN}):MapView{
 const step=Math.PI/720;into.x=Math.round(f.x*5)/20;into.z=Math.round(f.z*5)/20;into.cx=size/2;into.cy=size*CARRIED.ahead;into.turn=Math.round(f.yaw/step)*step;into.cell=size/CARRIED.cells;into.pin=pin;into.width=into.height=size;return into;
}
/** The sheet laid on the table: north up, the whole storey, no more margin than the letter of the north needs. */
export function wholeView(cells:Uint8Array,size:number,pin:number):MapView{
 let x1=HALF,x2=-HALF,z1=HALF,z2=-HALF;for(let i=0;i<cells.length;i++)if(cells[i]){const x=i%SPAN-HALF,z=(i/SPAN|0)-HALF;x1=Math.min(x1,x);x2=Math.max(x2,x);z1=Math.min(z1,z);z2=Math.max(z2,z);}
 if(x2<x1)x1=x2=z1=z2=0;const span=Math.max(x2-x1,z2-z1)+1,cell=(size-pin*2.6)/span;
 return {x:(x1+x2)/2,z:(z1+z2)/2,cx:size/2,cy:size/2,turn:0,cell,pin,width:size,height:size};
}
/** Where north leaves the square sheet: on its edge, seen from the visitor. In CSS pixels from the upper left corner. */
export function northOf(view:MapView,inset:number):{x:number;y:number}{
 const dx=Math.sin(view.turn),dy=-Math.cos(view.turn),to=(d:number,from:number,size:number)=>d>1e-6?(size-inset-from)/d:d<-1e-6?(inset-from)/d:Infinity,t=Math.min(to(dx,view.cx,view.width),to(dy,view.cy,view.height));
 return {x:view.cx+dx*t,y:view.cy+dy*t};
}
/** The CSS transform that lays the ink canvas under the marks of the same view. */
export const inkTransform=(v:MapView)=>{const k=v.cell/CELL_PX,at=(c:number)=>-(c+HALF+.5)*CELL_PX;return `translate(${v.cx.toFixed(2)}px,${v.cy.toFixed(2)}px) rotate(${v.turn.toFixed(4)}rad) scale(${k.toFixed(4)}) translate(${at(v.x).toFixed(2)}px,${at(v.z).toFixed(2)}px)`;};
/** What only the holder of the sheet knows. */
export type MapSay={/** Which bell gates stand open, how it was before the last bell, and how far the change has come through the paper, 0 to 1. */open?:OpenGates;was?:OpenGates;bled?:number;
 /** Where on the canvas the visitor's own mark lies; names keep clear of it. */me?:{x:number;y:number}|null;/** Where the letter of the north lies over the sheet. */north?:{x:number;y:number}|null;/** The sheet lies still: a name may take its second place. */still?:boolean};
const QUIET:MapSay={};
/** The list of openings is the same object until the ink changes; walking on known ground needs no new thought. */
const posts=new WeakMap<object,ReturnType<typeof signposts>>(),postsOf=(ink:Ink)=>{const list=ink.frontier();let p=posts.get(list);if(!p)posts.set(list,p=signposts(ink));return p;};

// While somebody walks the marks are laid out anew in every frame: these lists are filled again and never made again.
class Discs{
 x=new Float64Array(64);y=new Float64Array(64);r=new Float64Array(64);n=0;
 add(x:number,y:number,r:number){if(this.n===this.x.length){const more=(a:Float64Array)=>{const b=new Float64Array(a.length*2);b.set(a);return b;};this.x=more(this.x);this.y=more(this.y);this.r=more(this.r);}this.x[this.n]=x;this.y[this.n]=y;this.r[this.n++]=r;}
}
/** What is covered already; from where things step aside; where each mark, and after them each glow, came to lie; the openings. */
const taken=new Discs(),fixed=new Discs(),spots=new Discs(),holes=new Discs(),spot={x:0,y:0};
let view_=PLAIN,cos=1,sin=0;
const lay=(v:MapView)=>{view_=v;cos=Math.cos(v.turn);sin=Math.sin(v.turn);taken.n=fixed.n=spots.n=holes.n=0;};
/** From cells to the canvas, into `spot`. */
const at=(x:number,z:number)=>{const a=(x-view_.x)*view_.cell,b=(z-view_.z)*view_.cell;spot.x=view_.cx+a*cos-b*sin;spot.y=view_.cy+a*sin+b*cos;return spot;};
/** A sign keeps its place, but one's own arrow would lie on the name one is looking for: next to it the sign stands a little off, always on the side where the lantern is. */
const signAt=(m:{x:number;z:number},me:MapSay['me']):boolean=>{
 at(m.x/4,m.z/4);if(!me)return false;const far=view_.pin*1.3,dx=spot.x-me.x,dy=spot.y-me.y,d=Math.hypot(dx,dy);if(d>=far)return false;
 if(d<1){spot.x=me.x+(cos+sin)*far*.7072;spot.y=me.y+(sin-cos)*far*.7072;}else{spot.x=me.x+dx/d*far;spot.y=me.y+dy/d*far;}
 return true;
};
const inside=(margin:number)=>spot.x>-margin&&spot.y>-margin&&spot.x<view_.width+margin&&spot.y<view_.height+margin;
/** Away from one mark may be onto the next, so it looks again, three times at most. Every push turns with the sheet, otherwise a turn of the head would make things jump. */
function aside(/** Pixels by which it is wider than a thing. */own=0){
 for(let tries=0,moved=true;moved&&tries<3;tries++){moved=false;for(let i=0;i<fixed.n;i++){const a=fixed.x[i],b=fixed.y[i],far=fixed.r[i]+own,dx=spot.x-a,dy=spot.y-b,d=Math.hypot(dx,dy);if(d>=far-.01)continue;moved=true;if(d<1){spot.x=a+(cos+sin)*far*.7072;spot.y=b+(sin-cos)*far*.7072;}else{spot.x=a+dx/d*far;spot.y=b+dy/d*far;}}}
}
/** Free pixels round an upright box; negative where something lies on it, the more the deeper: an opening smaller than the box would otherwise pass for one that only touches it. */
function room(x:number,y:number,w:number,h:number,me:MapSay['me']){
 const {width,height,pin}=view_,gap=(a:number,b:number,r:number)=>{const u=Math.abs(a-x)-w,v=Math.abs(b-y)-h;return (u>0&&v>0?Math.hypot(u,v):Math.max(u,v))-r;};
 let free=Math.min(x-w,y-h,width-x-w,height-y-h)-pin*.55;for(let i=0;i<taken.n&&free>-9;i++)free=Math.min(free,gap(taken.x[i],taken.y[i],taken.r[i]));for(let i=0;i<holes.n&&free>-9;i++)free=Math.min(free,gap(holes.x[i],holes.y[i],holes.r[i]));return me?Math.min(free,gap(me.x,me.y,pin*.6)):free;
}
/** Words give way: they fade as something comes near, so that nothing flickers while the sheet turns. On a sheet that lies still half a word would only look like a mistake. */
const faint=(free:number,still?:boolean)=>still?+(free>=-1):Math.max(0,Math.min(1,(free+2)/5));
/** Words that stand keep others away, and as much as they can be read themselves: what gives way does so without a jump. */
const written=(x:number,y:number,w:number,h:number,alpha:number)=>{const r=Math.min(w,h),n=Math.max(1,Math.ceil(Math.max(w,h)/r)),px=w>h?w-r:0,py=h>w?h-r:0;for(let i=0;i<n;i++){const t=n>1?i/(n-1)*2-1:0;taken.add(x+px*t,y+py*t,r*alpha);}};
/** The stroke with which a lantern leans, as far as it reaches beyond its disc. `spot` is the lantern. */
const stroke=(m:Extract<MapMark,{kind:'lantern'}>,to:Discs,r:number)=>{if(m.count===null||m.lean===null)return;const a=m.lean*Math.PI/4+view_.turn,far=view_.pin*1.12;to.add(spot.x+Math.sin(a)*far,spot.y-Math.cos(a)*far,r);};
const beadOf=(skin:Readonly<MapSkin>,colour:'blue'|'red'|'gold')=>colour==='blue'?skin.blueBead:colour==='red'?skin.redBead:skin.goldBead;
const plateBox=(v:MapView)=>Math.max(v.cell*1.2,v.pin*1.3,20);
const gateSize=(v:MapView)=>Math.max(2.9,Math.min(v.pin*.24,v.cell*.6));

/** Openings, names and things, all upright and of the same size at any zoom. */
export function paintMarks(ctx:CanvasRenderingContext2D,marks:readonly MapMark[],ink:Ink,view:MapView=PLAIN,skin:Readonly<MapSkin>=MAP_SKIN,say:MapSay=QUIET):void{
 lay(view);const {pin}=view,whole=-pin*1.05,edge=-pin*.55,box=plateBox(view),stone=gateSize(view),sketch=ink.plan.sketch;
 ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
 for(const m of marks)if(m.kind==='toll'){
  const {x,y}=at(m.x/4,m.z/4),r=m.radius/4*view.cell;if(!inside(r))continue;
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.globalAlpha=.16;ctx.fillStyle=skin.danger;ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle=skin.danger;ctx.lineWidth=Math.max(1.5,pin*.1);ctx.setLineDash([pin*.42,pin*.22]);ctx.stroke();ctx.setLineDash([]);
 }else if(m.kind==='lantern'||m.kind==='clue'){
  // The place it leaves belongs to the arrow, not to the next thing that steps aside.
  if(signAt(m,say.me))fixed.add(say.me!.x,say.me!.y,pin*.8);fixed.add(spot.x,spot.y,pin*1.25);if(m.kind==='lantern')stroke(m,fixed,pin*.85);}
 if(say.north)taken.add(say.north.x,say.north.y,pin*.75);
 // The stones of the bell gates step aside for nothing: where they lie is what they say. So everything else does.
 if(sketch)for(const m of sketch.marks)if(m.kind==='gate'&&shown(ink,m)){at(m.x,m.z);if(inside(pin))fixed.add(spot.x,spot.y,stone*1.3+pin*.55);}
 // First everything finds its place, then it is drawn. Kana keep theirs and lie on top. A thing under one moves aside, an opening under either is left out; nothing is cut in half by the frame.
 // Plates are the largest marks: they go before the things, which then step aside from them too.
 for(const m of marks){
  spots.add(NaN,NaN,0);if(m.kind!=='plate')continue;at(m.x/4,m.z/4);if(!inside(whole))continue;
  aside(box*.6-pin*.5);spots.x[spots.n-1]=spot.x;spots.y[spots.n-1]=spot.y;fixed.add(spot.x,spot.y,box*.6+pin*.6);taken.add(spot.x,spot.y,box*.6);
 }
 for(let i=0;i<marks.length;i++){
  const m=marks[i];if(m.kind==='toll'||m.kind==='plate')continue;if(m.kind==='lantern'||m.kind==='clue')signAt(m,say.me);else at(m.x/4,m.z/4);if(!inside(whole))continue;
  if(m.kind==='lantern')taken.add(spot.x,spot.y,pin*.72);
  else if(m.kind==='clue'){if(!marks.some(l=>l.kind==='lantern'&&l.kana===m.kana))taken.add(spot.x,spot.y,pin*.72);}
  else{aside();fixed.add(spot.x,spot.y,pin*.7);taken.add(spot.x,spot.y,(m.kind==='altar'?1.15:m.kind==='bead'?.86:1)*pin*.5);}
  spots.x[i]=spot.x;spots.y[i]=spot.y;
 }
 for(const [k,colour] of ink.glows){
  const r=ink.plan.rooms[k];spots.add(NaN,NaN,0);at((r.x1+r.x2)/2,(r.z1+r.z2)/2);if(!inside(whole))continue;
  // The bead that shone through the paper has been seen itself since: one bead, one mark.
  if(marks.some(m=>m.kind==='bead'&&(m.colour??'blue')===colour&&m.x/4>=r.x1-.5&&m.x/4<=r.x2+.5&&m.z/4>=r.z1-.5&&m.z/4<=r.z2+.5))continue;
  aside();fixed.add(spot.x,spot.y,pin*.7);taken.add(spot.x,spot.y,pin*.4);spots.x[spots.n-1]=spot.x;spots.y[spots.n-1]=spot.y;
 }
 const gates=taken.n;if(sketch)for(const m of sketch.marks){if(m.kind!=='gate'||!shown(ink,m))continue;at(m.x,m.z);if(inside(edge))taken.add(spot.x,spot.y,stone*1.3);}
 // On a small sheet neighbouring openings run together: then one of them speaks for both.
 const r=Math.max(3.2,Math.min(pin*.26,view.cell*.44));
 next:for(const o of postsOf(ink)){
  const {x,y}=at(o.x,o.z);if(!inside(-pin*.55-r))continue;for(let i=0;i<taken.n;i++)if(Math.abs(taken.x[i]-x)<taken.r[i]+r&&Math.abs(taken.y[i]-y)<taken.r[i]+r)continue next;for(let i=0;i<holes.n;i++)if(Math.hypot(holes.x[i]-x,holes.y[i]-y)<r*2.1)continue next;
  holes.add(x,y,r);
 }
 // Words come last of all that looks for a place: a way that is open is worth more than a name. They keep clear of the flames of a lantern and of its stroke, too.
 for(const m of marks)if(m.kind==='lantern'&&m.count!==null){signAt(m,say.me);taken.add(spot.x,spot.y+pin*.82,pin*.3);stroke(m,taken,pin*.34);}
 marks.forEach((m,i)=>{if(m.kind==='plate'&&m.name&&!Number.isNaN(spots.x[i]))caption(ctx,spots.x[i],spots.y[i],m,box,skin,say);});
 if(sketch){
  for(const n of sketch.names)if(ink.level[n.by])house(ctx,n,skin,say);
  let k=gates;const bled=say.bled??1,now=say.open??'white',was=say.was??now;
  for(const m of sketch.marks){
   if(m.kind!=='gate'||!shown(ink,m))continue;at(m.x,m.z);if(!inside(edge))continue;const x=taken.x[k],y=taken.y[k++],black=m.n===1,colour=black?'black':'white',open=now==='both'||now===colour,before=was==='both'||was===colour,across=view.turn+(m.along?0:Math.PI/2);
   if(open!==before&&bled<1)paintGate(ctx,x,y,stone,black,before,across,1,skin);paintGate(ctx,x,y,stone,black,open,across,open===before?1:bled,skin);
  }
 }
 ctx.beginPath();for(let i=0;i<holes.n;i++){const x=holes.x[i],y=holes.y[i];ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath();}
 ctx.lineJoin='miter';ctx.strokeStyle=skin.ground;ctx.lineWidth=Math.max(1.5,r*.8);ctx.stroke();ctx.fillStyle=skin.opening;ctx.fill();
 marks.forEach((m,i)=>{
  const x=spots.x[i],y=spots.y[i];if(Number.isNaN(x)||m.kind==='lantern'||m.kind==='clue')return;
  if(m.kind==='plate'){plate(ctx,x,y,m,box,view.turn,skin);return;}
  const icon:MapIcon=m.kind==='stairs'?m.up?'up':'down':m.kind==='bead'?m.colour??'blue':m.kind as MapIcon,colour=m.kind==='bead'?beadOf(skin,m.colour??'blue'):m.kind==='altar'?skin.way:skin.mark;
  paintIcon(ctx,icon,x,y,m.kind==='altar'?pin*1.15:m.kind==='bead'?pin*.86:pin,colour,skin.ground);
 });
 let g=marks.length;for(const colour of ink.glows.values()){const x=spots.x[g],y=spots.y[g++];if(!Number.isNaN(x))paintIcon(ctx,colour,x,y,pin*.86,beadOf(skin,colour),skin.ground,{hollow:true});}
 marks.forEach((m,i)=>{
  const x=spots.x[i],y=spots.y[i];if(Number.isNaN(x))return;
  if(m.kind==='lantern')lantern(ctx,x,y,m,pin,view.turn,skin,beadOf(skin,m.colour));
  else if(m.kind==='clue'){if(!marks.some(l=>l.kind==='lantern'&&l.kana===m.kana))name(ctx,x,y,m.kana,pin,skin.quiet,skin);paintIcon(ctx,m.colour,x+pin*.62,y-pin*.52,pin*.62,beadOf(skin,m.colour),skin.ground,{hollow:true});}
 });
 ctx.restore();
}
const columns=new Map<string,ReturnType<typeof nameColumns>>(),columnsOf=(text:string)=>{let c=columns.get(text);if(!c)columns.set(text,c=nameColumns(text));return c;};
/** The name of a house, upright as on the boards of its bridges. */
function house(ctx:CanvasRenderingContext2D,n:SketchName,skin:Readonly<MapSkin>,say:MapSay){
 const {place,what}=columnsOf(n.text),{pin,cell}=view_,px=Math.max(11,Math.min(pin*.66,cell*1.9)),small=Math.max(9,px*.74),w=(px+(place?small:0))/2,h=Math.max(what.length*px,place.length*small)*.53;
 at(n.x,n.z);let {x,y}=spot,free=room(x,y,w,h,say.me);
 if(say.still)for(const [a,b] of n.also){if(free>1)break;at(a,b);const f=room(spot.x,spot.y,w,h,say.me);if(f>free){free=f;x=spot.x;y=spot.y;}}
 const alpha=faint(free,say.still);if(alpha<=.05)return;
 written(x,y,w,h,alpha);ctx.globalAlpha=alpha;ctx.lineJoin='round';ctx.strokeStyle=skin.ground;ctx.fillStyle=skin.water;
 const write=(text:string,x:number,top:number,px:number)=>{ctx.font=`600 ${px.toFixed(1)}px ${skin.serif}`;ctx.lineWidth=px*.34;for(const pass of [0,1])for(let i=0;i<text.length;i++){const y=top+(i+.5)*px*1.06;if(pass)ctx.fillText(text[i],x,y);else ctx.strokeText(text[i],x,y);}};
 write(what,x-(place?small/2:0),y-h,px);if(place)write(place,x+px/2,y-h,small);ctx.globalAlpha=1;
}
/** The name of a structure under its plate; as far as something lies there, above it, and on a sheet that lies still beside it. */
function caption(ctx:CanvasRenderingContext2D,x:number,y:number,m:Extract<MapMark,{kind:'plate'}>,box:number,skin:Readonly<MapSkin>,say:MapSay){
 const text=m.name!,px=Math.max(11,view_.pin*.56),w=text.length*px/2,h=px*.55,down=box*.5+px*.8,mark=taken.n;
 // Its own arrow is no place for its name.
 const a=arrowOf(m,view_.turn);if(a!==null){const side=m.rise?box*.36:0;for(const t of [.75,1])taken.add(x+side+Math.sin(a)*box*t,y-Math.cos(a)*box*t,box*.2);}
 // While the sheet turns a name may graze its neighbours, otherwise it would never stand still; on the table it has the whole choice.
 const slack=say.still?0:3,beside=box*.5+px*.45+w,low=faint(room(x,y+down,w,h,say.me)+slack,say.still),high=(1-low)*faint(room(x,y-down,w,h,say.me)+slack,say.still),side=!say.still||low||high?0:room(x+beside,y,w,h,say.me)>=-1?1:room(x-beside,y,w,h,say.me)>=-1?-1:0;taken.n=mark;
 ctx.font=`600 ${px.toFixed(1)}px ${skin.serif}`;ctx.lineJoin='round';ctx.strokeStyle=skin.ground;ctx.lineWidth=px*.34;ctx.fillStyle=skin.gold;
 const write=(a:number,b:number,alpha:number)=>{if(alpha<=.05)return;written(a,b,w,h,alpha);ctx.globalAlpha=alpha;ctx.strokeText(text,a,b);ctx.fillText(text,a,b);};write(x,y+down,low);write(x,y-down,high);if(side)write(x+beside*side,y,1);
 ctx.globalAlpha=1;
}
/** Where the arrow of a one-way structure points on the canvas, clockwise from up; null: it has none. */
const arrowOf=(m:Extract<MapMark,{kind:'plate'}>,turn:number)=>m.way!==undefined?m.way*Math.PI/4+turn:m.rise?m.rise>0?0:Math.PI:null;
function name(ctx:CanvasRenderingContext2D,x:number,y:number,kana:string,pin:number,colour:string,skin:Readonly<MapSkin>){
 ctx.font=`600 ${(pin*.92).toFixed(1)}px ${skin.serif}`;ctx.lineJoin='round';ctx.strokeStyle=skin.ground;ctx.lineWidth=pin*.3;ctx.strokeText(kana,x,y);ctx.fillStyle=colour;ctx.fillText(kana,x,y);
}
const brushed=new WeakMap<object,Path2D>(),brushOf=(mark:readonly string[])=>{let p=brushed.get(mark);if(!p)brushed.set(mark,p=new Path2D(brushPath(mark)));return p;};
/** A structure is a seal with its picture. Known of: the picture in line on dark paper. Stood on: the seal has been pressed, dark on gold. */
function plate(ctx:CanvasRenderingContext2D,x:number,y:number,m:Extract<MapMark,{kind:'plate'}>,box:number,turn:number,skin:Readonly<MapSkin>){
 const a=box/2,n=box*.13,line=Math.max(1,box*.05),seal=(a:number)=>{ctx.beginPath();for(const [i,[u,v]] of [[-1,-1],[1,-1],[1,1],[-1,1]].entries()){const p:[number,number]=[x+u*a,y+v*(a-n)],q:[number,number]=[x+u*(a-n),y+v*a],[f,t]=i%2?[q,p]:[p,q];if(i)ctx.lineTo(...f);else ctx.moveTo(...f);ctx.lineTo(...t);}ctx.closePath();};
 const points=arrowOf(m,turn);if(points!==null)arrow(ctx,m.rise?x+a*.72:x,y,points,box,skin);
 seal(a+line*1.2);ctx.fillStyle=skin.ground;ctx.fill();seal(a);ctx.fillStyle=m.used?skin.gold:skin.ground;ctx.fill();ctx.strokeStyle=skin.gold;ctx.lineWidth=line;ctx.stroke();
 ctx.fillStyle=m.used?skin.ground:skin.name;
 if(m.mark){const d=box*.8/12,p=brushOf(m.mark);ctx.save();ctx.translate(x-6*d,y-6*d);ctx.scale(d,d);if(m.used)ctx.fill(p);else{ctx.globalAlpha=.3;ctx.fill(p);ctx.globalAlpha=1;ctx.strokeStyle=skin.name;ctx.lineWidth=.75;ctx.stroke(p);}ctx.restore();}
 else{ctx.font=`600 ${(box*.68).toFixed(1)}px ${skin.serif}`;ctx.fillText(m.sign,x,y+box*.03);}
}
/** One way only: out of the seal, and nothing comes back. */
function arrow(ctx:CanvasRenderingContext2D,x:number,y:number,a:number,box:number,skin:Readonly<MapSkin>){
 const dx=Math.sin(a),dy=-Math.cos(a),r=box*.6,tip=box*1.14,w=box*.2,put=(along:number,side:number,first=false)=>{const u=x+dx*along-dy*side,v=y+dy*along+dx*side;if(first)ctx.moveTo(u,v);else ctx.lineTo(u,v);};
 ctx.beginPath();put(r*.7,-w*.32,true);put(tip-w*1.5,-w*.32);put(tip-w*1.7,-w*1.05);put(tip,0);put(tip-w*1.7,w*1.05);put(tip-w*1.5,w*.32);put(r*.7,w*.32);ctx.closePath();
 ctx.lineJoin='round';ctx.strokeStyle=skin.ground;ctx.lineWidth=box*.16;ctx.stroke();ctx.fillStyle=skin.name;ctx.fill();
}
/** A lit lantern is its name on a paper disc, its flames below it and one stroke toward the next place; a dark one is only a name. */
function lantern(ctx:CanvasRenderingContext2D,x:number,y:number,m:Extract<MapMark,{kind:'lantern'}>,pin:number,turn:number,skin:Readonly<MapSkin>,flame:string){
 if(m.count===null){name(ctx,x,y,m.kana,pin,skin.quiet,skin);return;}
 const r=pin*.66;
 if(m.lean!==null){
  const a=m.lean*Math.PI/4+turn,dx=Math.sin(a),dy=-Math.cos(a),tip=r+pin*.86,w=pin*.17;ctx.beginPath();ctx.moveTo(x+dx*r-dy*w,y+dy*r+dx*w);ctx.quadraticCurveTo(x+dx*(r+pin*.3)-dy*w*.8,y+dy*(r+pin*.3)+dx*w*.8,x+dx*tip,y+dy*tip);ctx.quadraticCurveTo(x+dx*(r+pin*.3)+dy*w*.8,y+dy*(r+pin*.3)-dx*w*.8,x+dx*r+dy*w,y+dy*r-dx*w);ctx.closePath();
  ctx.lineJoin='round';ctx.strokeStyle=skin.ground;ctx.lineWidth=pin*.16;ctx.stroke();ctx.fillStyle=skin.way;ctx.fill();
 }
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=skin.ground;ctx.fill();ctx.strokeStyle=skin.gold;ctx.lineWidth=Math.max(1,pin*.065);ctx.stroke();
 ctx.font=`600 ${(pin*.86).toFixed(1)}px ${skin.serif}`;ctx.fillStyle=skin.name;ctx.fillText(m.kana,x,y+pin*.03);
 const n=Math.min(6,m.count),step=pin*.36,q=pin*.145,b=y+r+q*.9;
 for(let i=0;i<n;i++){const a=x+(i-(n-1)/2)*step;ctx.beginPath();ctx.moveTo(a,b-q*1.7);ctx.quadraticCurveTo(a+q*1.5,b,a,b+q);ctx.quadraticCurveTo(a-q*1.5,b,a,b-q*1.7);ctx.closePath();ctx.strokeStyle=skin.ground;ctx.lineWidth=pin*.15;ctx.lineJoin='round';ctx.stroke();ctx.fillStyle=flame;ctx.fill();}
}
