/** Everything the right stick feels like, in one place to tune: rad/s, seconds, shares of full deflection. */
export const LOOK:{inner:number;outer:number;exponent:number;cross:number;yaw:number;pitch:number;edge:number;delay:number;rise:number;gain:number;attack:number;release:number}={inner:.10,outer:.96,exponent:1.8,cross:.15,yaw:2.7,pitch:1.8,edge:.92,delay:.10,rise:.30,gain:.7,attack:.030,release:.012};
const clamp01=(v:number)=>Math.max(0,Math.min(1,v));
const reach=(x:number,y:number)=>{const m=Math.hypot(x,y);return Number.isFinite(m)?clamp01((m-LOOK.inner)/(LOOK.outer-LOOK.inner))**LOOK.exponent:0;};
/** Raw calibrated axes in, curved deflection out. The curve runs along the radius, so a diagonal keeps its direction;
 * the cross-axis cut keeps the horizon level while the thumb sweeps sideways. The radius is restored after the cut:
 * a plain sweep must not come out faster than the same push along a diagonal. */
export function shapeStick(x:number,y:number):{x:number;y:number}{
 const r=reach(x,y);
 if(r===0)return {x:0,y:0};
 const cut=(v:number,other:number)=>Math.sign(v)*Math.max(0,Math.abs(v)-LOOK.cross*Math.abs(other)),cx=cut(x,y),cy=cut(y,x),k=r/Math.hypot(cx,cy);
 return {x:cx*k+0,y:cy*k+0};
}
/** Smooths the rate, never the angle: the first frame already turns, the last one stops dead, and nothing is owed afterwards. */
export class LookResponse{
 private yaw=0;private pitch=0;private edge=0;
 step(x:number,y:number,dt:number,o:{sensitivity:number;invertY:boolean}){
  const t=Number.isFinite(dt)?Math.max(0,Math.min(.15,dt)):0,s=shapeStick(x,y),r=reach(x,y),k=Number.isFinite(o.sensitivity)?o.sensitivity:1;
  this.edge=r>=LOOK.edge&&Math.abs(s.x)>=.8*r?this.edge+t:0;
  const boost=1+LOOK.gain*clamp01((this.edge-LOOK.delay)/LOOK.rise);
  const yaw=ease(this.yaw,-s.x*LOOK.yaw*boost*k,t),pitch=ease(this.pitch,-s.y*LOOK.pitch*k*(o.invertY?-1:1),t);
  this.yaw=yaw.rate;this.pitch=pitch.rate;
  return {yaw:yaw.angle+0,pitch:pitch.angle+0};
 }
 reset(){this.yaw=this.pitch=this.edge=0;}
}
/** Exact integral of an exponential approach, so 30 and 144 Hz turn by the same angle. */
function ease(rate:number,target:number,dt:number){
 if(target===0&&Math.abs(rate)<.02)return {rate:0,angle:0};
 const tau=Math.abs(target)>Math.abs(rate)?LOOK.attack:LOOK.release,rest=Math.exp(-dt/tau);
 return {rate:target+(rate-target)*rest,angle:target*dt+(rate-target)*tau*(1-rest)};
}
