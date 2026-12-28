import {memo,useRef} from 'react';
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
/** Later ones lie on top: where the bell will ring matters more than where the gate is. */
const MARKS:readonly {key:MarkKey;icon:InkName}[]=[{key:'station',icon:'cart'},{key:'stairs',icon:'stairUp'},{key:'bundle',icon:'bundle'},{key:'torii',icon:'torii'},{key:'toll',icon:'toll'}];
const place=(key:MarkKey)=>(el:HTMLElement)=>{
 const move=slot(el,'transform'),show=slot(el,'opacity');let edge:-1|0|1=0;
 return(f:MotionFrame)=>{
  const angle=f[key];if(Number.isNaN(angle)){show('0');return;}
  const at=stripHeld(stepAngle(angle),100,edge);show('1');move(across(at.x));
  if(at.edge!==edge){edge=at.edge;el.dataset.edge=String(edge);}
 };
};
const BIND=Object.fromEntries(MARKS.map(m=>[m.key,place(m.key)])) as Record<MarkKey,ReturnType<typeof place>>;
/** Two marks are named only while they are near; the others whenever the world hands them out. */
function Mark({mark:{key,icon}}:{mark:(typeof MARKS)[number]}){
 const ref=useRef<HTMLSpanElement>(null),shown=useHud(s=>key==='stairs'||key==='station'?(s.view&hudBit(key))!==0:true),down=useHud(s=>key==='stairs'&&s.marks.stairs==='down');
 const word=useHud(s=>key==='torii'?s.marks.torii===null?'':s.marks.torii+'m':key==='bundle'?String(s.marks.bundle||''):key==='station'?s.marks.station??'':'');
 useMotion(ref,BIND[key]);
 return <span ref={ref} className="strip-mark" data-mark={key} data-off={!shown||undefined}><span><Icon name={down?'stairDown':icon} thin/>{word&&<b>{word}</b>}</span></span>;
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
 return <div className="strip-blots" ref={box}>{Array.from({length:BLOTS},(_,i)=><span key={i}><i/></span>)}</div>;
}
const slide=(el:HTMLElement)=>{const put=slot(el,'transform');return(f:MotionFrame)=>put(across(-50-stepAngle(wrapAngle(-f.yaw))/BAND*100));};
const burn=(el:HTMLElement)=>{const put=slot(el,'transform');return(f:MotionFrame)=>put(`scaleX(${stepLevel(f.incense).toFixed(3)})`);};
const ride=(el:HTMLElement)=>{const put=slot(el,'transform');return(f:MotionFrame)=>put(across(stepLevel(f.incense)*100-100));};
/** 方位の帯. A picture for the eye alone: the same facts stand as words in the book. */
export const BearingStrip=memo(function BearingStrip(){
 const band=useRef<HTMLDivElement>(null),stick=useRef<HTMLElement>(null),ember=useRef<HTMLElement>(null);
 const incense=useHud(s=>s.view&hudBit('incense')?s.night.state:undefined),reading=useHud(s=>s.marks.reading);
 useMotion(band,slide);useMotion(stick,burn);useMotion(ember,ride);
 // A lantern leans to one of the eight directions, so its flame stands beside that name; the band may show the name twice.
 const leans=(octant:number)=>reading?.lean===octant?reading.colour:undefined;
 return <div className="strip" data-incense={incense} aria-hidden="true">
  <div className="strip-window"><div className="strip-band" ref={band}>
   <svg>{NAMES.map(n=><text key={n.x} x={n.x+'%'} y="100%" dy="-.3em" data-cardinal={n.cardinal||undefined} data-c={leans(n.octant)}>{OCTANTS[n.octant]}</text>)}</svg>
   {NAMES.map(n=>leans(n.octant)&&<span key={n.x} className="strip-lean" data-c={leans(n.octant)} data-cardinal={n.cardinal||undefined} style={{left:n.x+'%'}}><Icon name="flame" thin/></span>)}
  </div></div>
  <i className="strip-now"/><i className="strip-rule"/><i className="strip-incense" ref={stick}/><i className="strip-ember" ref={ember}/>
  <MirrorBlots/>{MARKS.map(m=><Mark key={m.key} mark={m}/>)}
 </div>;
});
