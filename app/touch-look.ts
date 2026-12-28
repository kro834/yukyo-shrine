/** Slow swipes aim, fast swipes turn. Works in points: viewDelta('touch',x,y,0,prefs) owns radians, sensitivity and inversion.
 * The speed is low-passed, so one late event cannot spike the gain. */
export const LOOK={boost:1.6,from:220,to:1400,pitch:.78,settle:.6,tau:.04,smooth:.012,rest:.02} as const;
const ease=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
export class SwipeLook{
 private speed=0;private last=0;private x=0;private y=0;private out={x:0,y:0};
 begin(t:number){this.speed=0;this.last=t;}
 move(dx:number,dy:number,t:number){
  if(!Number.isFinite(dx+dy+t))return;
  const dt=Math.min(.05,Math.max(.004,t-this.last)),v=Math.hypot(dx,dy)/dt;this.last=t;this.speed+=(v-this.speed)*(1-Math.exp(-dt/LOOK.tau));
  const fast=ease(LOOK.from,LOOK.to,this.speed),side=Math.abs(dx)/(Math.abs(dx)+Math.abs(dy)||1);
  // Whipping round must not throw the eyes at the ceiling.
  this.x+=dx*(1+LOOK.boost*fast);this.y+=dy*LOOK.pitch*(1-LOOK.settle*ease(.5,.9,side)*fast);
 }
 /** Once per frame; the returned object is reused. What is held back arrives on the next frames, so nothing is lost. */
 take(dt:number){
  const k=dt>0?1-Math.exp(-dt/LOOK.smooth):0,near=k>0&&Math.abs(this.x)+Math.abs(this.y)<LOOK.rest,x=near?this.x:this.x*k,y=near?this.y:this.y*k;
  this.x-=x;this.y-=y;this.out.x=x;this.out.y=y;return this.out;
 }
 clear(){this.speed=this.x=this.y=0;}
}
