import {memo,useEffect,useRef} from 'react';
import {OCTANTS} from './districts.ts';
import {Icon,type InkName} from './glyph.tsx';
import {BLOT,BLOTS,slot,stepAngle,stepLevel,wrapAngle,type MotionFrame} from './hud-motion.ts';
import {hudBit,stripHeld} from './hud-rules.ts';
import {useHud,useMotion} from './use-hud.ts';
/** The band shows a turn and a half with north in its middle, so that 90° to either side of any heading are always on it. */
const NAMES=Array.from({length:13},(_,i)=>({octant:(i+2)%8,x:i/12*100,cardinal:i%2===0})),BAND=Math.PI*3;
/** Percent of the element's own width: one writer serves every layout, and a turned phone needs no measuring. */
const across=(x:number)=>`translate3d(${x.toFixed(2)}%,0,0)`;
type MarkKey='torii'|'bundle'|'stairs'|'station'|'toll';
/** Later ones lie on top and stand where they belong: where the bell will ring matters more than where the gate is.
 * `room`: what a sign takes of the band, in percent, on the narrowest strip; `named`: it carries a name or a distance that may step back. */
const MARKS:readonly {key:MarkKey;icon:InkName;room:number;named?:true}[]=[{key:'station',icon:'cart',room:11,named:true},{key:'stairs',icon:'stairUp',room:11},{key:'bundle',icon:'bundle',room:17},{key:'torii',icon:'torii',room:11,named:true},{key:'toll',icon:'toll',room:10}];
/** Waiting at an end a sign has its arrow beside it. Letters are 12 px on a band of 196 until the band has been measured. */
const ARROW=4,EM=6.2;
/** Width of a name in letters. */
const letters=(word:string)=>{let n=.2;for(const c of word)n+=c<='9'?.6:c==='m'?.9:1;return n;};
/** All marks in one hand, the important ones first. What lies behind waits at the end of the band, one after the other; of two signs on one spot
 * only the first is drawn. Names come last, when every sign has its place: one that would run into any other sign, or off the band, steps back. */
const places=(root:HTMLElement)=>{
 const marks=MARKS.map(m=>{const el=root.querySelector<HTMLElement>(`[data-mark=${m.key}]`)!;return {...m,el,move:slot(el,'transform'),show:slot(el,'opacity'),edge:0 as -1|0|1,near:'',x:NaN,from:0,to:0,on:false};});
 return(f:MotionFrame)=>{
  let left=0,right=0;
  for(let i=marks.length-1;i>=0;i--){
   const m=marks[i],angle=f[m.key];m.on=false;if(Number.isNaN(angle)){m.show('0');continue;}
   // Too far to be named: it is fading, and holds no place against the others.
   const off=m.el.dataset.off!==undefined,at=stripHeld(stepAngle(angle),100,m.edge),room=at.edge?m.room+ARROW:m.room,x=at.edge<0?left:at.edge>0?100-right:at.x;
   if(!off){if(at.edge<0)left+=room;else if(at.edge>0)right+=room;}
   m.from=at.edge<0?x:at.edge>0?x-room:x-room/2;m.to=m.from+room;m.on=!off;
   for(let k=i+1;k<marks.length;k++){const o=marks[k];if(o.on&&Math.abs(m.from+m.to-o.from-o.to)/2<(o.to-o.from)/2+m.room*.35)m.on=false;}
   m.show(m.on||off?'1':'0');if(x!==m.x){m.x=x;m.move(across(x));}
   if(at.edge!==m.edge){m.edge=at.edge;m.el.dataset.edge=String(m.edge);}
  }
  for(let i=marks.length-1;i>=0;i--){
   const m=marks[i];if(!m.named||!m.on)continue;
   const wide=Number(m.el.dataset.wide)*(Number(root.dataset.em)||EM),from=m.edge<0?m.from:m.from-(m.edge?wide:wide/2),to=m.edge>0?m.to:m.to+(m.edge?wide:wide/2);
   let near=from<-12||to>112?'word':'';for(let k=0;k<marks.length;k++){const o=marks[k];if(k!==i&&o.on&&from<o.to&&to>o.from)near='word';}
   if(!near){m.from=from;m.to=to;}
   if(near!==m.near){m.near=near;m.el.dataset.near=near;}
  }
 };
};
/** The cart says it already. */
const BERTH=/乗り場$/;
/** Two marks are named only while they are near; the others whenever the world hands them out. A mark for nothing draws nothing. */
function Mark({mark:{key,icon}}:{mark:(typeof MARKS)[number]}){
 const there=useHud(s=>key==='toll'?s.marks.toll:key==='bundle'?s.marks.bundle>0:s.marks[key]!==null),shown=useHud(s=>key==='stairs'||key==='station'?(s.view&hudBit(key))!==0:true),down=useHud(s=>key==='stairs'&&s.marks.stairs==='down');
 const word=useHud(s=>key==='torii'?s.marks.torii===null?'':s.marks.torii+'m':key==='bundle'?String(s.marks.bundle||''):key==='station'?s.marks.station?.replace(BERTH,'')??'':'');
 return <span className="strip-mark" data-mark={key} data-wide={word?letters(word).toFixed(1):0} data-off={!shown||undefined}>{there&&<span><Icon name={down?'stairDown':icon} thin/>{word&&<b>{word}</b>}</span>}</span>;
}
/** 影 through the glass: only while the mirror shows them, and only here. */
const drift=(el:HTMLElement)=>{
 const blots=[...el.children].map(c=>({el:c as HTMLElement,move:slot(c as HTMLElement,'transform'),show:slot(c as HTMLElement,'opacity'),level:'',edge:0 as -1|0|1}));
 return(f:MotionFrame)=>blots.forEach((b,i)=>{
  if(i>=f.blotCount){b.show('0');return;}
  const o=i*BLOT,at=stripHeld(stepAngle(f.blots[o]),100,b.edge),near=stepLevel(f.blots[o+1]),level=f.blots[o+2]+(f.blots[o+3]?'':'z');
  b.edge=at.edge;b.move(`${across(at.x)} scale(${(.45+.55*near).toFixed(2)})`);b.show(at.edge?'.35':(.55+.45*near).toFixed(2));
  if(level!==b.level){b.level=level;b.el.dataset.level=String(f.blots[o+2]);b.el.toggleAttribute('data-asleep',!f.blots[o+3]);}
 });
};
export const MirrorBlots=memo(function MirrorBlots(){return useHud(s=>s.seals.mirror.active>0)?<Blots/>:null;});
function Blots(){
 const box=useRef<HTMLDivElement>(null);useMotion(box,drift);
 return <div className="strip-blots" ref={box}>{Array.from({length:BLOTS},(_,i)=><i key={i}/>)}</div>;
}
const slide=(el:HTMLElement)=>{const put=slot(el,'transform');return(f:MotionFrame)=>put(across(-50-stepAngle(wrapAngle(-f.yaw))/BAND*100));};
const burn=(el:HTMLElement)=>{const put=slot(el,'transform');return(f:MotionFrame)=>put(`scaleX(${stepLevel(f.incense).toFixed(3)})`);};
const ride=(el:HTMLElement)=>{const put=slot(el,'transform');return(f:MotionFrame)=>put(across(stepLevel(f.incense)*100-100));};
/** 方位の帯. A picture for the eye alone: the same facts stand as words in the book. */
export const BearingStrip=memo(function BearingStrip(){
 const root=useRef<HTMLDivElement>(null),band=useRef<HTMLDivElement>(null),stick=useRef<HTMLElement>(null),ember=useRef<HTMLElement>(null);
 const incense=useHud(s=>s.view&hudBit('incense')?s.night.state:undefined),reading=useHud(s=>s.marks.reading);
 useMotion(root,places);useMotion(band,slide);useMotion(stick,burn);useMotion(ember,ride);
 // How much of the band one letter takes; the size of the glass and of the letters are both in it. Measured with the glass, never in play.
 useEffect(()=>{
  const el=root.current!,watch=new ResizeObserver(()=>{const at=el.querySelector('.strip-mark'),px=at?parseFloat(getComputedStyle(at).fontSize):0;if(px&&el.clientWidth)el.dataset.em=(px/el.clientWidth*100).toFixed(2);});
  watch.observe(el);return()=>watch.disconnect();
 },[]);
 // A lantern leans to one of the eight directions, so its flame stands beside that name; the band may show the name twice.
 // Only once nothing is left here: a flame that points away contradicts the lantern that has just said 'behind these doors'.
 const leans=(octant:number)=>reading&&!reading.count&&reading.lean===octant?reading.colour:undefined;
 return <div className="strip" ref={root} data-incense={incense} aria-hidden="true">
  <div className="strip-window"><div className="strip-band" ref={band}>
   <svg>{NAMES.map(n=><text key={n.x} x={n.x+'%'} y="100%" dy="-.3em" data-cardinal={n.cardinal||undefined} data-c={leans(n.octant)}>{OCTANTS[n.octant]}</text>)}</svg>
   {NAMES.map(n=>leans(n.octant)&&<span key={n.x} className="strip-lean" data-c={leans(n.octant)} data-cardinal={n.cardinal||undefined} style={{left:n.x+'%'}}><Icon name="flame" thin/></span>)}
  </div></div>
  <i className="strip-now"/><i className="strip-rule"/><i className="strip-incense" ref={stick}/><i className="strip-ember" ref={ember}/>
  <MirrorBlots/>{MARKS.map(m=><Mark key={m.key} mark={m}/>)}
 </div>;
});
