/** Seconds and radians. `limit` is how far the eyes may wander off straight back while the legs run on. */
export const TURN={swing:.22,back:.20,tap:.28,rate:.3,limit:Math.PI/3} as const;
/** Two directions instead of one: `heading` is where the legs go, `view` where the eyes look. Apart only while this is active.
 * Tap: the view swings round and the heading follows it. Hold: a look over the shoulder that costs no speed. */
export class TurnBack{
 private phase:'idle'|'swing'|'back'='idle';private holding=false;private commit=false;
 private clock=0;private pressed=0;private from=0;private to=0;private delta=0;private offset=0;private levelFrom=0;private level=0;
 get active(){return this.phase!=='idle';}
 /** `rate`: present yaw rate in rad/s, left positive. `strafe`: sideways move input, right positive. */
 press(_heading:number,rate:number,strafe:number){
  if(this.holding)return;
  this.start(Math.abs(rate)>TURN.rate?Math.sign(rate):strafe>0?-1:1,true);
 }
 /** Slower hands pass a longer limit (.28 × the text scale). */
 release(tapLimit:number=TURN.tap){
  if(!this.holding)return;
  this.holding=false;
  if(this.pressed<=tapLimit+1e-9)this.commit=true;else this.begin('back',0);
 }
 /** The same half turn without a button to hold; 1 turns left. */
 yank(sign:-1|1){if(!this.holding)this.start(sign,false);}
 reset(){this.phase='idle';this.holding=this.commit=false;this.delta=this.offset=this.level=this.clock=this.pressed=0;}
 /** Once per frame with this frame's yaw input. When `committed`, set the heading, turn the body's velocity by the difference and drop the pitch to 0. */
 step(dt:number,heading:number,look:number,instant:boolean):{view:number;heading:number;level:number;committed:boolean}{
  const t=Number.isFinite(dt)?Math.max(0,dt):0,turn=Number.isFinite(look)?look:0;
  if(this.phase!=='swing')heading+=turn;
  if(this.phase==='idle')return {view:heading,heading,level:0,committed:false};
  // Input during the swing is not lost: it is already the glance.
  if(this.phase==='swing')this.offset=Math.max(-TURN.limit,Math.min(TURN.limit,this.offset+turn));
  this.clock+=t;if(this.holding)this.pressed+=t;
  const u=instant?1:Math.min(1,(this.clock+1e-9)/(this.phase==='swing'?TURN.swing:TURN.back)),s=u*u*(3-2*u);
  this.delta=u>=1?this.to:this.from+(this.to-this.from)*s;this.level=this.levelFrom+((this.phase==='swing'?1:0)-this.levelFrom)*s;
  const view=heading+this.delta+this.offset;
  if(u<1||this.phase==='swing'&&!this.commit)return {view,heading,level:this.level,committed:false};
  const committed=this.phase==='swing';this.reset();
  return {view,heading:committed?view:heading,level:committed?1:0,committed};
 }
 private start(sign:number,holding:boolean){
  // A second tap before the first has landed takes it back; one during the return goes the way the view already leans.
  const undo=this.phase==='swing'&&this.commit,side=this.phase==='back'&&Math.abs(this.delta)>.01?Math.sign(this.delta):sign<0?-1:1;
  this.begin('swing',undo?0:side*Math.PI);this.holding=holding;this.commit=!holding;this.pressed=0;
 }
 private begin(phase:'swing'|'back',to:number){this.from=this.delta+=this.offset;this.offset=0;this.to=to;this.levelFrom=this.level;this.clock=0;this.phase=phase;}
}
