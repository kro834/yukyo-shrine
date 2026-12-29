import {useEffect,useRef,useState} from 'react';
import {PadCalibration,mappingKey,type Pad,type PadMapping} from './gamepad-input';
import type {MenuNav} from './menu-input';
export type Tuning={/** The pad in hand, as it was read in this frame. */pad:()=>Pad|null;keep:(pad:Pad,mapping:PadMapping)=>void};
const STEPS=['左スティックを右いっぱいに倒す','左スティックを下いっぱいに倒す','右スティックを右いっぱいに倒す','右スティックを下いっぱいに倒す','どれかのボタンを押す'] as const,LAST=STEPS.length-1;
/** For the rare pad whose axes no browser knows: its owner shows the four directions once, and they are kept for this pad. */
export function PadTuning({tuning,nav}:{tuning:Tuning;nav:MenuNav}){
 const [step,setStep]=useState(-1),[word,setWord]=useState(''),task=useRef<PadCalibration|null>(null),on=step>=0;
 useEffect(()=>{
  if(!on)return;
  const end=(say:string)=>{task.current=null;setStep(-1);setWord(say);};
  // The sticks shown here must not walk through the menu. A button before the last step means that it was enough.
  nav.capture?.(token=>{if(token==='Escape'||token.startsWith('Pad')&&task.current!.step<LAST)end('調整をやめた');});
  let frame=requestAnimationFrame(function look(){
   frame=requestAnimationFrame(look);const pad=tuning.pad(),now=task.current;if(!now)return;
   if(!pad||mappingKey(pad)!==now.padKey)return end('接続が変わったので、調整をやめた');
   const mapping=now.update(pad);if(mapping){tuning.keep(pad,mapping);end('スティックの向きを覚えた');}else setStep(now.step);
  });
  return()=>{nav.capture?.(null);cancelAnimationFrame(frame);};
 },[on,nav,tuning]);
 const begin=()=>{const pad=tuning.pad();if(!pad)return setWord('コントローラーのボタンを一度押してから選ぶ');task.current=new PadCalibration(mappingKey(pad),pad);setWord('');setStep(0);};
 return <section><h3>スティックの向き</h3>
  <p className="settings-word" role="status" data-strong={on||undefined}>{on?`${step+1} / ${STEPS.length}　${STEPS[step]}。一度ごとに手を離す。`:word||'動く向きがおかしいコントローラーだけ、ここで合わせる。'}</p>
  <div className="row row-acts"><button type="button" className="quiet" onClick={()=>{if(on){task.current=null;setStep(-1);setWord('調整をやめた');}else begin();}}>{on?'やめる':'スティックを合わせる'}</button></div>
 </section>;
}
