/** Lets through `rate` frames a second of a loop that runs at the display's own pace. Menus and the result behind them
 * need twelve, a hidden page none. */
export class FramePacer{
 private next=-Infinity;private rate=0;
 /** `time` in milliseconds, as requestAnimationFrame hands it out. */
 due(time:number,rate:number):boolean{
  if(!(rate>0))return false;
  if(rate===Infinity){this.rate=rate;this.next=-Infinity;return true;}
  const gap=1000/rate;
  // A new rate starts at once; so does a clock that jumped, back or far ahead.
  if(rate!==this.rate||!(time>=this.next-gap-1&&time<=this.next+gap)){this.rate=rate;this.next=time+gap;return true;}
  // Half a millisecond of grace: display clocks jitter, and a frame missed by a hair would wait for the next refresh.
  if(time<this.next-.5)return false;
  this.next+=gap;return true;
 }
}
