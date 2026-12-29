import {memo,useEffect,useRef,useState,type CSSProperties} from 'react';
import {brushName,layPapers,placePainter,placeShapes,PLACE_SEED,seal,STEPS,type PlaceView} from './place-picture';
import {STAGE_ORDER,type StageId} from './stage-profile';
import type {Rank} from './records';
import {lanternsLit,RANK} from './seals';
/** T: the vertical of a brush, 2 wide. t: the horizontal, 1 wide. f: scales, dots and flames. 24-unit grid, drawn for this game. */
type Ink={T?:string;t?:string;f?:string};
const INK={
 torii:{T:'M7.2 8.6V21M16.8 8.6V21',t:'M4.6 11.8H19.4M12 7.6V11.8',f:'M2.2 3.4C7 5.2 17 5.2 21.8 3.4L20.9 6.3C16.6 7.4 7.4 7.4 3.1 6.3ZM19.4 11.8L18 10.2L17.4 11.8Z'},
 map:{T:'M3.6 5V19.6M20.4 4.4V19',t:'M3.6 5L9.2 3.4L14.8 5L20.4 4.4M3.6 19.6L9.2 18L14.8 19.6L20.4 19M9.2 3.4V18M14.8 5V19.6',f:'M12 9.4L14 12L12 14.6L10 12Z'},
 scroll:{T:'M18.4 3.8V20.2',t:'M18.4 6H4.8V18H18.4M15 8.6V15.4M11.8 8.6V14.2M8.4 8.6V12.6',f:'M17 2.4H19.8V4.4H17ZM17 19.6H19.8V21.6H17Z'},
 tune:{t:'M3 7H21M3 12.4H21M3 17.8H21',f:'M8 3.8L10.4 8.6H5.6ZM15.8 9.2L18.2 14H13.4ZM10.6 14.6L13 19.4H8.2Z'},
 lantern:{T:'M7.2 7.4C5 10.4 5 14.6 7.2 17.6M16.8 7.4C19 10.4 19 14.6 16.8 17.6',t:'M7.2 7.4H16.8M7.2 17.6H16.8M6 10.8H18M6 14.2H18M12 5.4V2.4M12 19.6V22',f:'M8.6 5.4H15.4V7.4H8.6ZM8.6 17.6H15.4V19.6H8.6Z'},
 door:{T:'M4 3.4V20.6M12 3.4V20.6M20 3.4V20.6',t:'M3 3.4H21M3 20.6H21',f:'M9.2 13.4a1.4 1.4 0 1 0 0-2.8a1.4 1.4 0 0 0 0 2.8ZM14.8 13.4a1.4 1.4 0 1 0 0-2.8a1.4 1.4 0 0 0 0 2.8Z'},
 offer:{T:'M5 14.6V20.6M19 14.6V20.6',t:'M3 14.6H21M5 17.6H19M9.6 14.6L10.4 11.8H13.6L14.4 14.6',f:'M12 10.4C9.6 8.6 10.2 5.6 12.4 2.6C12.6 5 14.8 6.2 14.2 8.6C13.9 9.7 13 10.3 12 10.4Z'},
 back:{T:'M9.4 5.4L4 10.8L9.4 16.2',t:'M4 10.8H15C21.4 10.8 21.4 19.4 15 19.4H11'},
 next:{T:'M14.6 5.6L21 12L14.6 18.4',t:'M3 12H21'},
 close:{T:'M5.6 5.6L18.4 18.4',t:'M18.4 5.6L5.6 18.4'},
 again:{T:'M19.6 9.4C17.6 4.6 11 2.8 6.8 6.6C2.4 10.6 4 18 9.8 19.8C14.2 21.2 18.6 18.8 19.8 14.8',f:'M21.4 4.8L20.6 11L15.6 7.8Z'},
 leave:{T:'M5 3.4V20.6M13.6 3.4V20.6',t:'M4 3.4H14.6M4 20.6H14.6M13.6 12H20',f:'M22 12L18.4 9.4V14.6Z'},
 phones:{T:'M4.6 13C4.2 6.8 8 4 12 4C16 4 19.8 6.8 19.4 13',f:'M3.2 13H7.4V20H5.2C3.8 20 3.2 19 3.2 17.8ZM20.8 13H16.6V20H18.8C20.2 20 20.8 19 20.8 17.8Z'},
 here:{f:'M12 2.2L18.6 21L12 16.4L5.4 21Z'},
 done:{T:'M4.4 12.6L9.8 18.4L20 5.4'},
 pad:{T:'M6.4 7.4C3.8 7.4 2.6 16.8 4.4 18.4C6 19.8 7.6 15.6 9 15.2H15C16.4 15.6 18 19.8 19.6 18.4C21.4 16.8 20.2 7.4 17.6 7.4',t:'M6.4 7.4H17.6M7.8 9.4V13M6 11.2H9.6',f:'M16.4 10.2a.9.9 0 1 0 0-1.8a.9.9 0 0 0 0 1.8ZM16.4 13.9a.9.9 0 1 0 0-1.8a.9.9 0 0 0 0 1.8Z'},
 keys:{T:'M3 6.4V17.6M21 6.4V17.6',t:'M3 6.4H21M3 17.6H21M7.6 14.8H16.4',f:'M6 9H8V11H6ZM11 9H13V11H11ZM16 9H18V11H16Z'},
 touch:{T:'M9.4 14.6V5.6C9.4 3.4 12.6 3.4 12.6 5.6V11.4',t:'M12.6 11.4L18 12.6C20 13.2 19.6 15 18.8 18.2L18 21.4H10.6L6 15.6C5 14 7 12.8 8.2 14L9.4 15.2M5.6 8.4C4.8 3.6 8 1.6 11 1.6C14 1.6 17.2 3.6 16.4 8.4'},
 toll:{T:'M7 18.6C6.4 11 7 6.4 12 5.2C17 6.4 17.6 11 17 18.6',t:'M5.4 18.6H18.6M7 14.8H17M7.4 9H16.6M12 5.2V2.4M10.4 2.4H13.6',f:'M12 13.2a1.3 1.3 0 1 0 0-2.6a1.3 1.3 0 0 0 0 2.6Z'},
 crossing:{T:'M7.6 8.2V17.8M16.4 8.2V17.8',t:'M7.6 8.2H16.4M7.6 17.8H16.4M9.2 17.8L7.4 21.6M14.8 17.8L16.6 21.6',f:'M12 2.4L19.2 6.8H4.8ZM12.2 9.8C14.4 12 14 15.8 12 15.8C9.9 15.8 9.7 13.4 11 12.2C11.8 11.5 12.3 10.8 12.2 9.8Z'},
 flame:{f:'M12.6 2.2C18.6 8.4 18.2 21.4 11.8 21.4C5.6 21.4 5 14 8.8 10.4C11.2 8.1 12.8 5.8 12.6 2.2ZM12.2 12.6C10.4 14.4 9.8 18.8 12 18.8C14.2 18.8 14 15 12.2 12.6Z'},
 torch:{T:'M10.8 7.4V16.6',t:'M3.2 9.6H10.8M3.2 14.4H10.8M3.2 9.6V14.4M10.8 7.4H13.6V16.6H10.8M16.6 8.2L20.6 6.2M17 12H21.4M16.6 15.8L20.6 17.8',f:'M6 11H8.2V13H6Z'},
 steps:{f:'M7.6 21.4C6 21.4 5.5 19.9 5.5 18.2C5.5 16.7 4.6 15.4 4.6 13.2C4.6 10.8 5.8 9.3 7.6 9.3C9.4 9.3 10.4 10.9 10.4 13.2C10.4 15.2 9.7 16.4 9.7 18C9.7 20 9.2 21.4 7.6 21.4ZM16.4 14.7C14.8 14.7 14.3 13.3 14.3 11.3C14.3 9.7 13.6 8.5 13.6 6.5C13.6 4.2 14.6 2.6 16.4 2.6C18.2 2.6 19.4 4.1 19.4 6.5C19.4 8.7 18.5 10 18.5 11.5C18.5 13.2 18 14.7 16.4 14.7Z'},
 ring:{T:'M5.4 12.6V9.2M12 10.6V6.8M18.6 12.6V9.2',t:'M12 10.4C17.2 10.4 21.2 12.8 21.2 15.6C21.2 18.4 17.2 20.8 12 20.8C6.8 20.8 2.8 18.4 2.8 15.6C2.8 12.8 6.8 10.4 12 10.4Z',f:'M5.6 4.2C7 5.8 6.6 8 5.4 8C4.1 8 3.9 6.6 4.7 5.8C5.2 5.3 5.6 4.9 5.6 4.2ZM12.2 1.6C13.7 3.3 13.3 5.6 12 5.6C10.6 5.6 10.4 4.1 11.2 3.3C11.8 2.7 12.2 2.3 12.2 1.6ZM18.8 4.2C20.2 5.8 19.8 8 18.6 8C17.3 8 17.1 6.6 17.9 5.8C18.4 5.3 18.8 4.9 18.8 4.2Z'},
 incense:{T:'M12 8V19',t:'M12 6.6C9.4 5 14.6 3.4 12 1.4M5.4 19H18.6L17 22H7Z',f:'M12 6.6a1.1 1.1 0 1 0 0 2.2a1.1 1.1 0 0 0 0-2.2Z'},
 mask:{T:'M6 4.6C5 9 5.4 16.4 12 21C18.6 16.4 19 9 18 4.6',t:'M6 4.6C9.6 3.2 14.4 3.2 18 4.6M12 10.4V14.4M9.8 17H14.2',f:'M7.6 9C8.6 8.2 10 8.3 10.8 9.4C9.7 10.1 8.5 10 7.6 9ZM16.4 9C15.4 8.2 14 8.3 13.2 9.4C14.3 10.1 15.5 10 16.4 9Z'}
} as const satisfies Record<string,Ink>;
/** What the system asks for, where nobody hands over the answer of the settings. */
export const calm=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion:reduce)').matches;
export type SignName=keyof typeof INK;
export const Sign=memo(({name,className=''}:{name:SignName;className?:string})=>{const i:Ink=INK[name];return <svg className={'sign '+className} viewBox="0 0 24 24" aria-hidden="true">{i.t&&<path d={i.t} strokeWidth={1.3}/>}{i.T&&<path d={i.T} strokeWidth={2.1}/>}{i.f&&<path d={i.f} data-fill=""/>}</svg>;});
Sign.displayName='Sign';
/** A canvas that is painted at the size its style gives it, and again only when that size or its subject changes. */
function Painted({className,ratio,paint,id,style}:{className:string;/** Height over width. */ratio:number;paint:(w:number,h:number)=>HTMLCanvasElement;id:string;style?:CSSProperties}){
 const ref=useRef<HTMLCanvasElement>(null),brush=useRef(paint);useEffect(()=>{brush.current=paint;});
 useEffect(()=>{
  const el=ref.current;if(!el)return;let last=0,gone=false;
  const draw=()=>{const w=Math.round(el.clientWidth*Math.min(devicePixelRatio,2));if(gone||!w||w===last)return;last=w;const c=brush.current(w,Math.round(w*ratio));el.width=c.width;el.height=c.height;el.getContext('2d')?.drawImage(c,0,0);};
  // Seals are written with the title face; before it has arrived they would keep a stranger's hand for good.
  const face=document.fonts?.load("600 32px 'Yukyo Mincho'",'幽境').catch(()=>undefined);void Promise.resolve(face).then(draw);
  const o=new ResizeObserver(()=>{if(last)draw();});o.observe(el);return()=>{gone=true;o.disconnect();el.width=el.height=0;};
 },[id,ratio]);
 return <canvas ref={ref} className={className} style={{aspectRatio:`1/${ratio}`,...style}} aria-hidden="true"/>;
}
/** 印: `solid` leaves the characters white in red ground, otherwise red lines on the paper. */
export const Print=memo(({text,solid,round,className='',style}:{text:string;solid?:boolean;round?:boolean;className?:string;style?:CSSProperties})=><Painted className={'print '+className} style={style} ratio={1} id={text+(solid?1:0)+(round?1:0)} paint={w=>seal(text,w,{solid,round,seed:text.charCodeAt(0)})}/>);
Print.displayName='Print';
/** One small picture per frame: nine at once would hold up the hand that is already on the first. */
const waiting=new Set<()=>void>();let turn=0;
const inTurn=()=>{const [job]=waiting;if(job){waiting.delete(job);job();}turn=waiting.size?requestAnimationFrame(inTurn):0;};
const SMALL={slip:{vx:.5,vy:.46,near:.80},leaf:{vx:.5,vy:.54,near:1.2}} as const;
/** A place as small as a stamp, by the same brush. A slip carries letters above it, so its sky runs out into the paper. */
export const Miniature=memo(({stage,kind}:{stage:StageId;kind:keyof typeof SMALL})=>{
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const el=ref.current;if(!el)return;
  const draw=()=>{
   const k=Math.min(devicePixelRatio,2),w=Math.round(el.clientWidth*k),h=Math.round(el.clientHeight*k),x=el.getContext('2d');if(!w||!h||!x||(el.width===w&&el.height===h))return;el.width=w;el.height=h;
   placePainter(x,stage,{...SMALL[kind],w,h,seed:PLACE_SEED})(STEPS);
   if(kind==='slip'){const g=x.createLinearGradient(0,0,0,h*.5);g.addColorStop(0,'#000');g.addColorStop(1,'#0000');x.globalCompositeOperation='destination-out';x.fillStyle=g;x.fillRect(0,0,w,h*.5);x.globalCompositeOperation='source-over';}
   el.dataset.done='';
  };
  const o=new ResizeObserver(()=>{waiting.add(draw);turn||=requestAnimationFrame(inTurn);});o.observe(el);
  return()=>{o.disconnect();waiting.delete(draw);el.width=el.height=0;};
 },[stage,kind]);
 return <canvas ref={ref} className="mini" data-kind={kind} aria-hidden="true"/>;
});
Miniature.displayName='Miniature';
/** The seal of a rank; a place that was only walked through has none and gets 済. */
export const RankSeal=({rank,className}:{rank:Rank|null;className?:string})=>{const r=rank?RANK[rank]:{sign:'済'} as (typeof RANK)[Rank];return <Print key={r.sign} text={r.sign} solid={r.solid} round={r.round} className={className}/>;};
/** The name of the game in gold, written with nine and fourteen strokes. */
export const BrushName=memo(()=><Painted className="brush-name" ratio={2.058} id="name" paint={w=>brushName(w/1.04)}/>);
BrushName.displayName='BrushName';
/** Nine lanterns: one per cleared place on the title, one per ninth of the real progress on the veil. */
export const Lanterns=({lit,label}:{lit:readonly boolean[];label:string})=><span className="lanterns" role="img" aria-label={label}>{lit.map((on,i)=><svg key={i} viewBox="0 0 20 30" data-lit={on||undefined} aria-hidden="true"><path d="M10 0V4M6.6 4H13.4M6.6 24H13.4M10 24V29"/><path data-body="" d="M6.6 4.6C1.6 8.4 1.6 19.6 6.6 23.4H13.4C18.4 19.6 18.4 8.4 13.4 4.6Z"/><path d="M3.6 10H16.4M2.9 14H17.1M3.6 18H16.4"/></svg>)}</span>;
type Mode='title'|'select'|'veil'|'result';
/** Where the way ends, per shape of the screen: beside the words, never under them. The veil keeps the view of the title, so the picture of the cover is the one that is painted while the night is built. */
function viewOf(mode:Mode,w:number,h:number):Pick<PlaceView,'vx'|'vy'|'near'>{
 const shape=w<h?2:h<480?1:0;
 if(mode==='select')return ([{vx:.235,vy:.50,near:1.16},{vx:.21,vy:.44,near:1.05},{vx:.5,vy:.175,near:.40}] as const)[shape];
 if(mode==='veil'&&shape)return ([{vx:.32,vy:.41,near:1.0},{vx:.46,vy:.54,near:.50}] as const)[shape-1];
 if(mode==='result')return ([{vx:.70,vy:.56,near:1.4},{vx:.66,vy:.56,near:1.4},{vx:.5,vy:.58,near:.80}] as const)[shape];
 return ([{vx:.36,vy:.52,near:1.24},{vx:.35,vy:.54,near:1.24},{vx:.47,vy:.425,near:.74}] as const)[shape];
}
/** Long side of the painting. More would only cost: the lines are thicker than a pixel at this size. */
const LONG=1600;
const LAMP='#F0B45A';
/** The painted picture of a place. Costs nothing once it stands: no loop runs, the lamps breathe as compositor layers. */
export function PlaceBackdrop({stage,mode,lanterns,cleared,still}:{stage:StageId;mode:Mode;lanterns?:number;cleared?:ReadonlySet<StageId>;still:boolean}){
 const ref=useRef<HTMLCanvasElement>(null),want=useRef(STEPS),share=mode==='veil'?Math.round(Math.max(0,Math.min(9,lanterns??0))/9*STEPS):STEPS;
 const [lamps,setLamps]=useState<readonly {x:number;y:number;r:number}[]>([]),burning=lanternsLit((lanterns??0)/9);
 // A picture is 7 MB, and phones give a canvas back late: the night needs that room.
 useEffect(()=>{const el=ref.current;return()=>{if(el)el.width=el.height=0;};},[]);
 useEffect(()=>{layPapers();},[]);useEffect(()=>{want.current=share;},[share]);
 useEffect(()=>{
  const el=ref.current,x=el?.getContext('2d');if(!el||!x)return;let frame=0,timer=0,aside:HTMLCanvasElement|null=null;
  const put=()=>{cancelAnimationFrame(frame);if(aside)aside.width=aside.height=0;aside=null;};
  const start=()=>{
   put();
   const k=Math.min(devicePixelRatio,2,LONG/Math.max(1,el.clientWidth,el.clientHeight)),w=Math.round(el.clientWidth*k),h=Math.round(el.clientHeight*k);if(!w||!h)return;
   const fresh=el.width!==w||el.height!==h||mode==='veil',view:PlaceView={...viewOf(mode,el.clientWidth,el.clientHeight),w,h,seed:PLACE_SEED,figure:mode==='title'||mode==='veil',dawn:mode==='result'};
   if(fresh){el.width=w;el.height=h;}
   setLamps(mode==='title'?placeShapes(stage,view).filter(s=>s.glow&&s.fill===LAMP&&s.glow>h*.05).slice(-3).map(s=>({x:s.points[0]/w*100,y:s.points[1]/h*100,r:s.glow!/h*100})):[]);
   if(mode==='veil'){
    // One frame of the way per picture, never faster than the work that is really done.
    const paint=placePainter(x,stage,view);let at=paint(0);
    const run=()=>{if(at<want.current)at=paint(still?want.current:at+1);if(at<STEPS)frame=requestAnimationFrame(run);};run();return;
   }
   // Painted aside a few steps per frame, then laid over the old one: walking over nine tiles never stalls the hand.
   const sheet=aside=document.createElement('canvas');sheet.width=w;sheet.height=h;const paint=placePainter(sheet.getContext('2d')!,stage,view);let at=-1,k2=0;
   const run=()=>{
    if(fresh||still){paint(STEPS);x.drawImage(sheet,0,0);put();return;}
    if(at<STEPS)at=paint(at+3);
    else{k2++;x.globalAlpha=Math.min(1,k2/8);x.drawImage(sheet,0,0);x.globalAlpha=1;if(k2>=8){put();return;}}
    frame=requestAnimationFrame(run);
   };
   if(fresh)run();else frame=requestAnimationFrame(run);
  };
  start();
  let w0=el.clientWidth,h0=el.clientHeight;
  const o=new ResizeObserver(()=>{if(el.clientWidth===w0&&el.clientHeight===h0)return;w0=el.clientWidth;h0=el.clientHeight;clearTimeout(timer);timer=window.setTimeout(start,60);});o.observe(el);
  return()=>{put();clearTimeout(timer);o.disconnect();};
 },[stage,mode,still]);
 return <div className="backdrop" data-mode={mode} data-still={still||undefined} aria-hidden={cleared||lanterns!==undefined?undefined:true}>
  <div className="backdrop-drift"><canvas ref={ref} aria-hidden="true"/>{lamps.map((l,i)=><i key={i} className="backdrop-lamp" style={{left:l.x+'%',top:l.y+'%','--r':l.r+'cqh','--i':i} as CSSProperties}/>)}</div>
  {cleared&&<Lanterns lit={STAGE_ORDER.map(s=>cleared.has(s))} label={'踏破した場所 '+cleared.size+' / 9'}/>}
  {mode==='veil'&&<Lanterns lit={STAGE_ORDER.map((_,i)=>i<burning)} label={'灯り '+burning+' / 9'}/>}
 </div>;
}
