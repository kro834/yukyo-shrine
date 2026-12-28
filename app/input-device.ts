/** Which hands are playing. One place decides it, everything else reads it: glyphs, overlay, haptics, options.
 * It never decides whether an input counts; a press from the "wrong" device always acts and merely moves the signs. */
export type Device='touch'|'kbm'|'pad';
export type DeviceSignal={kind:'pad';edge:boolean;stick:number}|{kind:'mouse-move';travel:number}|{kind:'mouse-button'}|{kind:'key'}|{kind:'touch'}|{kind:'pad-lost'};
/** Seconds and CSS pixels. `awake` lies above the drift of a worn stick and below the push that takes the device. */
export const DEVICE={stick:.35,polls:2,awake:.25,travel:24,window:.3,idle:1.5,rest:.5,mapperTravel:40,mapperWindow:.5,echo:.7} as const;
export function firstDevice(coarse:boolean,fine:boolean):Device{return coarse&&!fine?'touch':'kbm';}
/** Travel inside a sliding window. Mice report up to a thousand times a second, so old samples leave in bulk. */
class Travel{
 private at:number[]=[];private by:number[]=[];private from=0;private sum=0;private readonly span:number;
 constructor(span:number){this.span=span;}
 add(travel:number,now:number){
  this.at.push(now);this.by.push(travel);this.sum+=travel;
  while(this.from<this.at.length&&now-this.at[this.from]>this.span)this.sum-=this.by[this.from++];
  if(this.from>256){this.at.splice(0,this.from);this.by.splice(0,this.from);this.from=0;}
  return this.sum;
 }
 clear(){this.at.length=this.by.length=this.from=this.sum=0;}
}
export class DeviceTracker{
 private device:Device;private beforePad:Device;private mapper=false;
 private changedAt=-Infinity;private padAt=-Infinity;private touchAt=-Infinity;private polls=0;private pushed=false;
 private readonly travel=new Travel(DEVICE.window);private readonly carried=new Travel(DEVICE.mapperWindow);
 constructor(first:Device){this.device=first;this.beforePad=first==='pad'?'kbm':first;}
 get current():Device{return this.device;}
 /** True once the pointer was seen moving together with a stick: some other program turns the stick into a mouse. */
 get mapperSeen(){return this.mapper;}
 signal(s:DeviceSignal,now:number):boolean{
  if(!Number.isFinite(now))return false;
  if(s.kind==='touch'){this.touchAt=now;return this.become('touch',now,true);}
  if(s.kind==='pad-lost'){this.padAt=-Infinity;this.polls=0;this.pushed=false;return this.device==='pad'&&this.become(this.beforePad,now,true);}
  if(s.kind==='key')return this.become('kbm',now);
  if(s.kind==='pad'){
   const stick=Number.isFinite(s.stick)?Math.abs(s.stick):0;
   this.pushed=stick>DEVICE.stick;this.polls=this.pushed?this.polls+1:0;
   if(s.edge||stick>DEVICE.awake)this.padAt=now;
   return (s.edge||this.polls>=DEVICE.polls)&&this.become('pad',now);
  }
  const travel=s.kind==='mouse-move'&&Number.isFinite(s.travel)?Math.abs(s.travel):0;
  if(this.pushed&&travel>0&&this.carried.add(travel,now)>=DEVICE.mapperTravel)this.mapper=true;
  // Browsers replay a tap as a mouse move and click; that echo is still the finger.
  if(now-this.touchAt<DEVICE.echo)return false;
  const idle=now-this.padAt>=DEVICE.idle;
  if(s.kind==='mouse-button')return (idle||!this.mapper)&&this.become('kbm',now);
  if(!idle){this.travel.clear();return false;}
  if(this.device==='kbm')return false;
  return this.travel.add(travel,now)>=DEVICE.travel&&this.become('kbm',now);
 }
 /** `at once` for a finger and for a pad that is gone; two half-used devices may not flicker the signs. */
 private become(next:Device,now:number,atOnce=false){
  if(next===this.device||!atOnce&&now-this.changedAt<DEVICE.rest)return false;
  if(next!=='pad')this.beforePad=next;
  this.device=next;this.changedAt=now;this.travel.clear();return true;
 }
}
