'use client';
import {useEffect,useReducer,useRef,useState} from 'react';
import {slot,type MotionBus,type MotionFrame} from './hud-motion.ts';
import {HALF,SPAN,sameMarks,type Ink,type MapMark,type MapSource} from './ink-map.ts';
import {CELL_PX,ICONS,allCells,bands,carriedView,inkTransform,northOf,paintCells,paintIcon,paintMarks,readSkin,wholeView,type MapIcon,type MapSay,type MapView} from './ink-raster.ts';
import {shown,type OpenGates} from './map-sketch.ts';
type Floor=0|1|2;
/** Signs that only the key has as icons: on the sheet they are drawn at once. */
type KeySign='opening'|'gate';
/** What the sheet explains, in the order of its use; only what is on it. */
export const MAP_KEY:readonly {id:string;icon:MapIcon|KeySign;word:string}[]=[{id:'opening',icon:'opening',word:'まだ見ぬ口'},{id:'altar',icon:'altar',word:'祭壇'},{id:'bead',icon:'blue',word:'勾玉'},{id:'bundle',icon:'bundle',word:'落とした勾玉'},{id:'clue',icon:'gold',word:'手記の一字'},{id:'toll',icon:'toll',word:'鐘の場所'},{id:'stairs',icon:'up',word:'階段'},{id:'station',icon:'station',word:'乗り場'},{id:'tool',icon:'tool',word:'道具'},{id:'mirror',icon:'mirror',word:'鏡'},{id:'note',icon:'note',word:'手記'},{id:'gate',icon:'gate',word:'戸の開閉'}];
export const mapKey=(marks:readonly MapMark[],ink:Ink)=>{const has=new Set<string>(marks.map(m=>m.kind));if(ink.frontier().length)has.add('opening');if(ink.glows.size)has.add('bead');if(ink.plan.sketch?.marks.some(m=>m.kind==='gate'&&shown(ink,m)))has.add('gate');return MAP_KEY.filter(k=>has.has(k.id));};
const FLOORS=['一層','二層','三層'] as const;
function Sign({icon}:{icon:MapIcon|KeySign}){
 // The open one and the shut one beside each other: the pair says which is which.
 if(icon==='gate')return <svg viewBox="0 0 50 24" aria-hidden="true" data-icon={icon}><circle cx="12" cy="12" r="5.4" data-fill=""/><circle cx="12" cy="12" r="9.6" strokeWidth="1.6"/><circle cx="38" cy="12" r="5.4" data-fill=""/><path strokeWidth="3.4" d="M27.6 12H48.4"/></svg>;
 if(icon==='opening')return <svg viewBox="0 0 24 24" aria-hidden="true" data-icon={icon}><path data-fill="" d="M12 3.6L20.4 12L12 20.4L3.6 12Z"/></svg>;
 const d:{T?:string;t?:string;f?:string}=ICONS[icon];return <svg viewBox="0 0 24 24" aria-hidden="true" data-icon={icon}>{d.T&&<path strokeWidth="2.2" d={d.T}/>}{d.t&&<path strokeWidth="1.6" d={d.t}/>}{d.f&&<path data-fill="" d={d.f}/>}</svg>;
}
const ratio=()=>Math.min(3,Math.max(1,window.devicePixelRatio||1));
/** A canvas whose picture is no longer shown keeps its memory until the browser feels like it; an empty one does not. */
const free=(c:HTMLCanvasElement)=>{c.width=c.height=0;};
const fresh=(c:HTMLCanvasElement,size:number)=>{c.width=c.height=size;return c.getContext('2d')!;};
/** The letters may arrive after the first picture, which is what asks for them; if they are there already, nothing has to be painted twice. */
const lettersLate=()=>document.fonts?.status==='loading'?document.fonts.ready:null;
/** Seconds the ink of the bell gates takes to come through the paper. */
const BLEED=.6;
const pinOf=(style:CSSStyleDeclaration)=>parseFloat(style.fontSize)*1.36;

function Carried({source,bus}:{source:()=>MapSource|null;bus:MotionBus}){
 const root=useRef<HTMLElement>(null),inkRef=useRef<HTMLCanvasElement>(null),marksRef=useRef<HTMLCanvasElement>(null),northRef=useRef<HTMLElement>(null),latest=useRef(source);
 useEffect(()=>{latest.current=source;});
 useEffect(()=>{
  const el=root.current!,inkCanvas=inkRef.current!,marksCanvas=marksRef.current!,move=slot(inkCanvas,'transform'),point=slot(northRef.current!,'transform'),show=slot(el,'opacity');
  const inkCtx=fresh(inkCanvas,SPAN*CELL_PX),marksCtx=marksCanvas.getContext('2d')!;
  let style=getComputedStyle(el),skin=readSkin(style),size=0,pin=0,scale=1,painted:Ink|null=null,marks:readonly MapMark[]=[],asked=-Infinity,revision=-1,last='',todo:number[][]=[],changed=-Infinity;
  // Written over in every frame: a walk may not leave a heap of small objects behind.
  let view:MapView|undefined;const say:Required<Pick<MapSay,'bled'>>&MapSay={open:undefined,was:undefined,bled:1,me:{x:0,y:0},north:{x:0,y:0}};
  const measure=()=>{style=getComputedStyle(el);skin=readSkin(style);size=el.clientWidth;pin=pinOf(style);scale=ratio();fresh(marksCanvas,Math.round(size*scale));last='';};
  const write=(f:MotionFrame)=>{
   const map=latest.current();show(map?.legible?'1':'0');if(!map?.legible||!size)return;
   const ink=map.inks[f.floor as Floor]??map.inks[0],now=performance.now();
   if(ink!==painted){ink.takeDirty();inkCtx.clearRect(0,0,inkCanvas.width,inkCanvas.height);todo=bands(ink,f.z/4);painted=ink;asked=-Infinity;last='';}
   else if(ink.revision!==revision)paintCells(inkCtx,ink,ink.takeDirty(),skin);
   const strip=todo.shift();if(strip)paintCells(inkCtx,ink,strip,skin);
   // Things on the way change seldom; the ink says at once when it does.
   if(ink.revision!==revision||now-asked>240){
    // Zooming or another screen changes the pixels, but not the size the observer watches.
    if(ratio()!==scale)measure();
    const next=map.marks(ink.plan.floor);if(ink.revision!==revision||!sameMarks(marks,next)){marks=next;last='';}asked=now;
   }
   revision=ink.revision;
   const open:OpenGates=map.open??'white';
   if(open!==say.open){say.was=say.open??open;say.open=open;changed=say.was===open?-Infinity:now;last='';}
   const bled=Math.min(1,(now-changed)/1000/BLEED);if(bled!==say.bled){say.bled=bled;last='';}
   view=carriedView(f,size,pin,view);const pose=inkTransform(view);move(pose);if(pose===last)return;last=pose;
   const n=northOf(view,pin*.95);point(`translate(${n.x.toFixed(1)}px,${n.y.toFixed(1)}px) translate(-50%,-50%)`);
   marksCtx.setTransform(scale,0,0,scale,0,0);marksCtx.clearRect(0,0,size,size);say.me!.x=view.cx;say.me!.y=view.cy;say.north!.x=n.x;say.north!.y=n.y;paintMarks(marksCtx,marks,ink,view,skin,say);paintIcon(marksCtx,'here',view.cx,view.cy,pin*1.1,skin.here,skin.ground);
  };
  measure();const watch=new ResizeObserver(()=>{measure();write(bus.frame);});watch.observe(el);const off=bus.on(write);
  let alive=true;void lettersLate()?.then(()=>{if(alive){last='';write(bus.frame);}});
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
   if(!alive)return;const style=getComputedStyle(el),skin=readSkin(style),pin=Math.min(pinOf(style),Math.max(14,size/20)),scale=ratio(),ink=map.inks[floor],view=wholeView(ink.plan.cell,size,pin),ctx=fresh(el,Math.round(size*scale)),store=document.createElement('canvas');
   paintCells(fresh(store,SPAN*CELL_PX),ink,allCells(),skin);
   ctx.setTransform(scale,0,0,scale,0,0);ctx.imageSmoothingQuality='high';const k=view.cell/CELL_PX,left=(c:number)=>size/2-(c+HALF+.5)*view.cell;ctx.drawImage(store,left(view.x),left(view.z),store.width*k,store.height*k);free(store);
   const p=map.player(),me=p.floor===floor?{x:view.cx+(p.x/4-view.x)*view.cell,y:view.cy+(p.z/4-view.z)*view.cell}:null;paintMarks(ctx,map.marks(floor),ink,view,skin,{open:map.open,me,still:true});
   if(me)paintIcon(ctx,'here',me.x,me.y,pin*1.1,skin.here,skin.ground,{turn:-p.yaw});
  };
  paint();void lettersLate()?.then(paint);return()=>{alive=false;free(el);};
 },[map,floor,size]);
 if(!map)return null;
 const known=([0,1,2] as const).filter(f=>f===map.player().floor||map.inks[f].level.some(Boolean)),key=mapKey(map.marks(floor),map.inks[floor]);
 return <section className="map map-whole" aria-label="絵図">
  <div ref={sheet} className="map-sheet"><canvas ref={canvas} className="map-marks" aria-hidden="true"/><b className="map-north" aria-hidden="true">北</b></div>
  <div className="map-side">
   <div className="map-top"><header className="map-head"><h3 className="map-place">{map.place}</h3>{map.inks[0].walkedRooms>0&&<p className="map-rooms"><b>{map.inks[0].walkedRooms}</b> / {map.rooms} 室</p>}</header>
   {known.length>1&&<fieldset className="map-floors" aria-label="階">{known.map(f=><button key={f} type="button" className="map-floor" aria-pressed={f===floor} onClick={()=>setFloor(f)}>{FLOORS[f]}</button>)}</fieldset>}</div>
   {key.length>0&&<ul className="map-key">{key.map(k=><li key={k.id} data-kind={k.id}><Sign icon={k.icon}/>{k.word}</li>)}</ul>}
  </div>
 </section>;
}
/** 絵図. `carried`: beside the game while it runs, fed by the bus, never in the way of a finger. `whole`: a leaf of the pause book, painted once. It is mounted only while it is open. */
export function MapSheet({source,view,bus}:{source:()=>MapSource|null;view:'carried'|'whole';bus:MotionBus}):React.ReactElement|null{return view==='carried'?<Carried source={source} bus={bus}/>:<Whole source={source}/>;}
