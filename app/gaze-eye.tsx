import {memo,useRef} from 'react';
import {slot,type MotionFrame} from './hud-motion.ts';
import {hudBit} from './hud-rules.ts';
import {useHud,useMotion} from './use-hud.ts';
const STEPS=24;
/** How far the lids stand apart is how much of you has been noticed. The colour only repeats what the shape says. */
const lids=(el:HTMLElement)=>{
 const [up,low,iris]=['up','low','iris'].map(k=>slot(el.querySelector<HTMLElement>(`[data-lid=${k}]`)!,'transform')),show=slot(el,'opacity');let tone='';
 return(f:MotionFrame)=>{
  // One who only searches has lost you: half a lid, never the open eye.
  const open=Math.round(Math.max(f.notice,Math.min(.45,f.search*.45))*STEPS)/STEPS,next=open<.35?'faint':open<.75?'near':'seen';
  show(open>0?'1':'0');const lid=`scaleY(${(.1+.9*open).toFixed(3)})`;up(lid);low(lid);iris(`scale(${(.4+.6*open).toFixed(3)})`);
  if(next!==tone){tone=next;el.dataset.tone=next;}
 };
};
/** Not there in a chase: you know that you are seen. */
export const GazeEye=memo(function GazeEye(){return useHud(s=>(s.view&hudBit('eye'))!==0)?<Eye/>:null;});
function Eye(){
 const root=useRef<HTMLDivElement>(null),searching=useHud(s=>s.threat==='search');useMotion(root,lids);
 return <div className="eye" ref={root} data-search={searching||undefined}>
  <div className="eye-lids" aria-hidden="true">
   <svg data-lid="up" viewBox="-22 -9 44 9"><path d="M-21 0C-12 -10.6 10 -11.2 21 -1.6"/></svg><svg data-lid="low" viewBox="-22 0 44 9"><path d="M-17.4 .2C-8 8.8 9 8.6 17.8 .2"/></svg>
   <span className="eye-look"><i data-lid="iris"/></span>
  </div>
  {searching&&<small>捜している</small>}
 </div>;
}
