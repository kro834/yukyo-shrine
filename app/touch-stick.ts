/** A floating stick: stand, walk and run come from how far the thumb is from where it landed. Points and seconds. */
export const STICK={start:9,stop:6,full:40,knob:48,runOn:76,runOff:58,runHold:.09,crouchHold:.25,cone:60,leash:100,floor:.4,regrip:.25,latch:.8} as const;
/** From rest to the rim within this window is a yank (about 430 pt/s and faster); anything slower is a step back. */
export const YANK={inside:24,reach:76,window:.12,cone:38,after:.25,still:.3,event:1/60} as const;
/** 240 Hz for the whole window. */
const DEG=180/Math.PI,TRAIL=32;
export class FloatingStick{
 id:number|null=null;x=0;z=0;run=false;mode:'ring'|'button'='ring';
 /** Button mode: 走る is on. It outlives a short lift or stop, never a rest, and it may be pressed just before the thumb sets off. */
 latch=false;
 /** Where the ring stands and where the thumb is; kept after the lift until the ring goes home. */
 ox=0;oy=0;fx=0;fy=0;
 private moving=false;private runFor=0;private turn:-1|0|1=0;private released=-Infinity;private keepX=0;private keepZ=0;private ranAt=-Infinity;private idle=NaN;
 // The last instants of the thumb, for the yank: a fixed ring buffer, because a 240 Hz panel sends four events a frame.
 private tx=new Float64Array(TRAIL);private ty=new Float64Array(TRAIL);private tt=new Float64Array(TRAIL);private n=0;
 down(id:number,x:number,y:number,t:number){
  if(this.id!==null)return false;
  this.id=id;this.n=0;this.runFor=0;
  if(this.run&&t-this.released<=STICK.regrip){const d=STICK.runOn*1.1;this.ox=x-this.keepX*d;this.oy=y-this.keepZ*d;this.moving=true;}
  else{this.ox=x;this.oy=y;this.run=this.moving=false;}
  this.move(id,x,y,t);return true;
 }
 move(id:number,x:number,y:number,t:number){
  if(id!==this.id)return;
  this.fx=x;this.fy=y;this.note(x,y,t);if(this.run)this.ranAt=t;
  const dx=x-this.ox,dy=y-this.oy,d=Math.hypot(dx,dy);
  // Braking hard out of a run passes the same way; whoever runs has 背後 under the other thumb.
  // Judged before the leash pulls the ring along, or the fastest pulls would seem to have begun outside.
  const back=t-this.ranAt>YANK.after&&d>=YANK.reach&&this.yanked(x,y,t);
  if(d>STICK.leash){const k=1-STICK.leash/d;this.ox+=dx*k;this.oy+=dy*k;}
  this.solve();
  if(back){
   this.turn=x>=this.ox?-1:1;
   // Planted anew behind the thumb: it now reads "forward", so holding it runs away and letting go only looks back.
   this.ox=x;this.oy=y+STICK.runOn*1.15;this.moving=true;this.runFor=0;this.n=0;this.note(x,y,t);this.solve();
  }
 }
 up(id:number,t:number){
  if(id!==this.id)return;
  this.id=null;this.released=t;const l=Math.hypot(this.x,this.z)||1;this.keepX=this.x/l;this.keepZ=this.z/l;
  if(!this.run){this.x=this.z=0;this.moving=false;}
  if(this.latch)this.idle=t;
 }
 /** Once per frame. `crouching` asks for longer, so a stealthy thumb that overshoots does not stand up and sprint. */
 step(t:number,dt:number,crouching=false){
  if(!this.latch||this.id!==null&&this.moving)this.idle=NaN;else if(!(t>=this.idle))this.idle=t;else if(t-this.idle>STICK.latch)this.latch=false;
  if(this.id===null){
   if(this.run&&!(t-this.released<=STICK.regrip)){this.run=this.moving=false;this.x=this.z=0;}
   return;
  }
  if(this.mode==='button'){this.run=this.latch&&this.moving;return;}
  const dx=this.fx-this.ox,dy=this.fy-this.oy,d=Math.hypot(dx,dy);
  if(this.run){if(d<STICK.runOff)this.run=false;return;}
  this.runFor=d>=STICK.runOn&&Math.abs(Math.atan2(dx,-dy))*DEG<=STICK.cone?this.runFor+(dt>0?dt:0):0;
  if(this.runFor>=(crouching?STICK.crouchHold:STICK.runHold)-1e-9){this.run=true;this.runFor=0;}
 }
 /** The yaw sign of a yank, once: -1 turns right, 1 turns left. */
 takeYank(){const v=this.turn;this.turn=0;return v;}
 /** Exhaustion, a menu or the system: whatever the thumb was doing is over, also for a thumb still on the glass. */
 clear(){this.id=null;this.x=this.z=0;this.turn=0;this.run=this.moving=this.latch=false;this.runFor=0;this.n=0;this.released=this.ranAt=-Infinity;this.idle=NaN;}
 private note(x:number,y:number,t:number){
  if(this.n===TRAIL){this.tx.copyWithin(0,1);this.ty.copyWithin(0,1);this.tt.copyWithin(0,1);this.n--;}
  this.tx[this.n]=x;this.ty[this.n]=y;this.tt[this.n++]=t;
 }
 private yanked(x:number,y:number,t:number){
  if(Math.atan2(Math.abs(x-this.ox),y-this.oy)*DEG>YANK.cone)return false;
  for(let i=this.n-2;i>=0;i--){
   const next=this.tt[i+1];if(t-next>YANK.window+1e-9)return false;
   if(Math.hypot(this.tx[i]-this.ox,this.ty[i]-this.oy)>YANK.inside)continue;
   // A thumb that rests sends nothing: after a long silence it left one event before the first that found it outside.
   return t-(next-this.tt[i]>YANK.still?next-YANK.event:this.tt[i])<=YANK.window+1e-9;
  }
  return false;
 }
 private solve(){
  const dx=this.fx-this.ox,dy=this.fy-this.oy,d=Math.hypot(dx,dy);
  this.moving=this.moving?d>STICK.stop:d>=STICK.start;
  if(!this.moving){this.x=this.z=0;return;}
  const k=Math.min(1,STICK.floor+(1-STICK.floor)*Math.max(0,d-STICK.start)/(STICK.full-STICK.start));
  this.x=dx/d*k;this.z=dy/d*k;
 }
}
