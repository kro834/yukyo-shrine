'use client';
import {useEffect,useReducer,useRef,useState} from 'react';
import {slot,type MotionBus,type MotionFrame} from './hud-motion.ts';
import {HALF,SPAN,type Ink,type MapMark,type MapSource} from './ink-map.ts';
import {CELL_PX,ICONS,allCells,inkTransform,paintCells,paintIcon,paintMarks,readSkin,type MapIcon,type MapView} from './ink-raster.ts';
type Floor=0|1|2;
/** 37 cells across, and the visitor below the middle: what lies ahead is worth more than what was walked. */
export const CARRIED={cells:37,ahead:.6} as const;
/** The sheet that is carried: the way one looks is up. `yaw` is that of the camera, positive to the left. */
export function carriedView(f:{x:number;z:number;yaw:number},size:number,pin:number):MapView{
 const fine=(v:number)=>Math.round(v*5)/20,step=Math.PI/720;
 return {x:fine(f.x),z:fine(f.z),cx:size/2,cy:size*CARRIED.ahead,turn:Math.round(f.yaw/step)*step,cell:size/CARRIED.cells,pin,width:size,height:size};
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
/** What the sheet explains, in the order of its use; only what is on it. */
export const MAP_KEY:readonly {id:string;icon:MapIcon|'opening';word:string}[]=[{id:'opening',icon:'opening',word:'まだ見ぬ口'},{id:'altar',icon:'altar',word:'祭壇'},{id:'bead',icon:'blue',word:'勾玉'},{id:'bundle',icon:'bundle',word:'落とした勾玉'},{id:'clue',icon:'gold',word:'手記の一字'},{id:'toll',icon:'toll',word:'鐘の場所'},{id:'stairs',icon:'up',word:'階段'},{id:'station',icon:'station',word:'乗り場'},{id:'tool',icon:'tool',word:'道具'},{id:'mirror',icon:'mirror',word:'鏡'},{id:'note',icon:'note',word:'手記'}];
export const mapKey=(marks:readonly MapMark[],ink:Ink)=>{const has=new Set<string>(marks.map(m=>m.kind));if(ink.frontier().length)has.add('opening');if(ink.glows.size)has.add('bead');return MAP_KEY.filter(k=>has.has(k.id));};
const FLOORS=['一階','二階','三階'] as const;
function Sign({icon}:{icon:MapIcon|'opening'}){
 if(icon==='opening')return <svg viewBox="0 0 24 24" aria-hidden="true" data-icon={icon}><path data-fill="" d="M12 3.6L20.4 12L12 20.4L3.6 12Z"/></svg>;
 const d:{T?:string;t?:string;f?:string}=ICONS[icon];return <svg viewBox="0 0 24 24" aria-hidden="true" data-icon={icon}>{d.T&&<path strokeWidth="2.2" d={d.T}/>}{d.t&&<path strokeWidth="1.6" d={d.t}/>}{d.f&&<path data-fill="" d={d.f}/>}</svg>;
}
const ratio=()=>Math.min(3,Math.max(1,window.devicePixelRatio||1));
/** A canvas whose picture is no longer shown keeps its memory until the browser feels like it; an empty one does not. */
const free=(c:HTMLCanvasElement)=>{c.width=c.height=0;};
const fresh=(c:HTMLCanvasElement,size:number)=>{c.width=c.height=size;return c.getContext('2d')!;};
const pinOf=(style:CSSStyleDeclaration)=>parseFloat(style.fontSize)*1.36;

function Carried({source,bus}:{source:()=>MapSource|null;bus:MotionBus}){
 const root=useRef<HTMLElement>(null),inkRef=useRef<HTMLCanvasElement>(null),marksRef=useRef<HTMLCanvasElement>(null),northRef=useRef<HTMLElement>(null),latest=useRef(source);
 useEffect(()=>{latest.current=source;});
 useEffect(()=>{
  const el=root.current!,inkCanvas=inkRef.current!,marksCanvas=marksRef.current!,move=slot(inkCanvas,'transform'),point=slot(northRef.current!,'transform'),show=slot(el,'opacity');
  const inkCtx=fresh(inkCanvas,SPAN*CELL_PX),marksCtx=marksCanvas.getContext('2d')!;
  let style=getComputedStyle(el),skin=readSkin(style),size=0,pin=0,scale=1,painted:Ink|null=null,marks:readonly MapMark[]=[],asked=-Infinity,revision=-1,last='';
  const measure=()=>{style=getComputedStyle(el);skin=readSkin(style);size=el.clientWidth;pin=pinOf(style);scale=ratio();fresh(marksCanvas,Math.round(size*scale));last='';};
  const write=(f:MotionFrame)=>{
   const map=latest.current();show(map?.legible?'1':'0');if(!map?.legible||!size)return;
   const ink=map.inks[f.floor as Floor]??map.inks[0],now=performance.now();
   if(ink!==painted){ink.takeDirty();paintCells(inkCtx,ink,allCells(),skin);painted=ink;asked=-Infinity;}
   else if(ink.revision!==revision)paintCells(inkCtx,ink,ink.takeDirty(),skin);
   // Things on the way change seldom; the ink says at once when it does.
   if(ink.revision!==revision||now-asked>240){marks=map.marks(ink.plan.floor);asked=now;last='';}
   revision=ink.revision;
   const view=carriedView(f,size,pin),pose=inkTransform(view);move(pose);if(pose===last)return;last=pose;
   const n=northOf(view,pin*.95);point(`translate(${n.x.toFixed(1)}px,${n.y.toFixed(1)}px) translate(-50%,-50%)`);
   marksCtx.setTransform(scale,0,0,scale,0,0);marksCtx.clearRect(0,0,size,size);paintMarks(marksCtx,marks,ink,view,skin);paintIcon(marksCtx,'here',view.cx,view.cy,pin*1.1,skin.here,skin.ground);
  };
  measure();const watch=new ResizeObserver(()=>{measure();write(bus.frame);});watch.observe(el);const off=bus.on(write);
  // The letters may arrive after the sheet was opened.
  let alive=true;void document.fonts?.ready.then(()=>{if(alive){last='';write(bus.frame);}});
  return()=>{alive=false;off();watch.disconnect();free(inkCanvas);free(marksCanvas);};
 },[bus]);
 return <aside ref={root} className="map map-carried" aria-hidden="true"><div className="map-sheet"><canvas ref={inkRef} className="map-ink"/><canvas ref={marksRef} className="map-marks"/></div><b ref={northRef} className="map-north">北</b></aside>;
}

function Whole({source}:{source:()=>MapSource|null}){
 const [map]=useState(source),[floor,setFloor]=useState<Floor>(()=>map?.player().floor??0),[size,resize]=useReducer((_:number,n:number)=>n,0),sheet=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{const el=sheet.current;if(!el)return;const watch=new ResizeObserver(()=>resize(el.clientWidth));watch.observe(el);return()=>watch.disconnect();},[]);
 useEffect(()=>{
  const el=canvas.current;if(!map||!el||!size)return;let alive=true;
  const paint=()=>{
   if(!alive)return;const style=getComputedStyle(el),skin=readSkin(style),pin=pinOf(style),scale=ratio(),ink=map.inks[floor],view=wholeView(ink.plan.cell,size,pin),ctx=fresh(el,Math.round(size*scale)),store=document.createElement('canvas');
   paintCells(fresh(store,SPAN*CELL_PX),ink,allCells(),skin);
   ctx.setTransform(scale,0,0,scale,0,0);ctx.imageSmoothingQuality='high';const k=view.cell/CELL_PX,left=(c:number)=>size/2-(c+HALF+.5)*view.cell;ctx.drawImage(store,left(view.x),left(view.z),store.width*k,store.height*k);free(store);
   paintMarks(ctx,map.marks(floor),ink,view,skin);const me=map.player();
   if(me.floor===floor)paintIcon(ctx,'here',view.cx+(me.x/4-view.x)*view.cell,view.cy+(me.z/4-view.z)*view.cell,pin*1.1,skin.here,skin.ground,{turn:-me.yaw});
  };
  paint();void document.fonts?.ready.then(paint);return()=>{alive=false;free(el);};
 },[map,floor,size]);
 if(!map)return null;
 const known=([0,1,2] as const).filter(f=>f===map.player().floor||map.inks[f].level.some(Boolean)),key=mapKey(map.marks(floor),map.inks[floor]);
 return <section className="map map-whole" aria-label="絵図">
  <div ref={sheet} className="map-sheet"><canvas ref={canvas} className="map-marks" aria-hidden="true"/><b className="map-north" aria-hidden="true">北</b></div>
  <div className="map-side">
   <header className="map-head"><h3 className="map-place">{map.place}</h3><p className="map-rooms"><b>{map.inks[0].walkedRooms}</b> / {map.rooms} 室</p></header>
   {known.length>1&&<div className="map-floors" role="group" aria-label="階">{known.map(f=><button key={f} type="button" className="map-floor" aria-pressed={f===floor} onClick={()=>setFloor(f)}>{FLOORS[f]}</button>)}</div>}
   {key.length>0&&<ul className="map-key">{key.map(k=><li key={k.id} data-kind={k.id}><Sign icon={k.icon}/>{k.word}</li>)}</ul>}
  </div>
 </section>;
}
/** 絵図. `carried`: beside the game while it runs, fed by the bus, never in the way of a finger. `whole`: a leaf of the pause book, painted once. It is mounted only while it is open. */
export function MapSheet({source,view,bus}:{source:()=>MapSource|null;view:'carried'|'whole';bus:MotionBus}):React.ReactElement|null{return view==='carried'?<Carried source={source} bus={bus}/>:<Whole source={source}/>;}
