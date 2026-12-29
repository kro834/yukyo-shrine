import type {Preferences} from './preferences.ts';
import type {Session} from './screen-flow.ts';

/** Only the first night is pinned. A replay owns its seed and the next night still draws a fresh one. */
export function firstSeed(search:string,run:number){
 if(run!==0)return;
 const value=new URLSearchParams(search).get('seed');
 if(value!==null&&/^\d{1,10}$/.test(value)&&Number(value)<=0xffffffff)return Number(value);
}

const WINDOW=30_000;
const fps=(count:number,ms:number)=>ms>0?Math.round(10_000*count/ms)/10:null;
/** Intervals between consecutive pictures of live play, using the browser's clock before the simulation cap.
 * Break the chain across every interruption. Complete blocks let a long session be compared with its start. */
export class NightMeter{
 private last:number|null=null;
 private frames=0;private ms=0;private slow=0;private worst=0;
 private blockCount=0;private blockMs=0;
 private first:number|null=null;private latest:number|null=null;
 interrupt(){this.last=null;}
 picture(time:number){
  const previous=this.last;this.last=time;
  if(previous===null||time<=previous)return;
  const ms=time-previous;
  this.frames++;this.ms+=ms;if(ms>50)this.slow++;this.worst=Math.max(this.worst,ms);
  this.blockMs+=ms;this.blockCount++;
  if(this.blockMs<WINDOW)return;
  const rate=fps(this.blockCount,this.blockMs);
  if(this.first===null)this.first=rate;else this.latest=rate;
  this.blockCount=this.blockMs=0;
 }
 summary(){
  return {seconds:Math.round(this.ms/1000),fps:fps(this.frames,this.ms),slow:this.slow,worst:Math.round(this.worst),first:this.first,latest:this.latest};
 }
 /** Never write during play, nor read the world. The companion page only needs timings and the settings used. */
 save(phase:'pause'|'result'|'fault',session:Session,prefs:Preferences){
  const {stage,mode,seed}=session,{quality,brightness,textScale,masterVolume}=prefs;
  try{localStorage.setItem('yukyo-device-v1',JSON.stringify({time:Date.now(),stage,mode,seed,phase,quality,brightness,textScale,masterVolume,width:innerWidth,height:innerHeight,...this.summary()}));}
  catch{/* the game also runs when storage is refused */}
 }
}
