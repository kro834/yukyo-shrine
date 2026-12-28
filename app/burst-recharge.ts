export const BURST_RECHARGE=14;
export class BurstRecharge {
 remaining=0;
 /** The wait the last flash started with, so that a ring can show its share. */
 total=BURST_RECHARGE;
 /** `seconds`: what this flash costs; a pact makes it dearer. */
 use(seconds=BURST_RECHARGE){if(this.remaining>0)return false;this.remaining=this.total=Number.isFinite(seconds)&&seconds>0?seconds:BURST_RECHARGE;return true;}
 step(dt:number){this.remaining=Math.max(0,this.remaining-(Math.max(0,dt)||0));if(this.remaining<1e-6)this.remaining=0;}
}
