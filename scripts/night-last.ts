/** What a visitor does once the last pursuer has risen: to the altar by lanterns and by the light over the gate, eight seconds in the
 * ring with the pursuer in view, and out through the gate. */
import type {Position} from '../app/movement.ts';
import {RITE_RADIUS} from '../app/shrine-goal.ts';
import {apart,toward,turn} from './night-feet.ts';
import {cellOf,middle} from './night-sheet.ts';
import type {Seen,Visitor} from './night-visitor.ts';
/** The mark on the map lies at the front edge of the altar, the ring is drawn round its middle. */
const MARKED=.85;
/** Metres within which a burning lantern counts for more than the light over the gate. */
const CLOSE=30;
export class Last{
 private readonly v:Visitor;private route:number[]=[];private think=0;private spot:Position|null=null;private spotFor=0;private wait=0;private pick=-1;private asked=0;
 /** The gate stands open: told by the end of the rite, and kept over a capture. */
 open=false;
 constructor(v:Visitor){this.v=v;}
 reset(){this.brave=null;this.past.clear();this.sense=1;this.sawAt=-9;this.route=[];this.think=this.spotFor=this.wait=0;this.spot=null;this.pick=-1;}
 act(dt:number){
  const {v}=this,{w}=v.world,rite=w.riteStatus(),mark=v.sheet.marks(0).find(m=>m.kind==='altar'),altar=mark&&{x:mark.x,z:mark.z+MARKED},it=v.pursuer(5);
  if(w.crouching)w.toggleCrouch();
  if(rite)this.open=false;else if(this.ringing)this.open=true;this.ringing=!!rite;
  if(it&&it.distance<v.traits.flash+4&&this.turnsOn(it)&&v.defend(dt,it))return;
  if(it&&it.distance<v.traits.stop)v.use('stop');
  if(altar&&rite&&apart(v.p,altar)<RITE_RADIUS-.6){v.mood='rite';this.circle(dt,altar,it??this.kneeling());return;}
  if(this.open){this.gate(dt,altar??null);return;}
  if(altar&&!rite&&apart(v.p,altar)<6){
   v.mood='offer';const front={x:altar.x,z:altar.z-1.45},f=w.focus();
   if(f?.kind==='altar'){if((this.asked-=dt)<=0){w.press();this.asked=.3;}v.feet.rest(dt,toward(v.p,altar));return;}
   if(apart(front,v.p)<.4)v.feet.rest(dt,toward(v.p,altar));else if(!v.feet.go([front],.25,true,dt))v.feet.rest(dt,toward(v.p,altar));return;
  }
  // In a nightmare the bearing of the gate shows in the dark only, and whoever does not know the way uses that.
  v.mood='way';if(!altar&&v.world.w.playMode==='nightmare')v.light=false;this.homeward(dt,altar?{x:altar.x,z:altar.z-1.9}:null,it);
 }
 /** Lanterns whose word he has followed. */private readonly past=new Set<string>();
 /** Whether he has the nerve to turn round, once for every attempt. */private brave:boolean|null=null;
 /** In sight, or close behind and the flash in hand. */
 private turnsOn(it:Seen){const {v}=this;this.brave??=v.random()<Math.max(.5,v.traits.tools);return it.at===v.t||this.brave&&v.t-it.at<2.5&&it.distance<v.traits.flash&&v.ready();}
 /** Whom a breath of the rite or the flash holds is still there: he walks round it, not into it. */
 private kneeling():Seen|null{const {v}=this;for(const s of v.seen.values())if(s.read==='stunned'&&v.t-s.at<6)return s;return null;}
 private ringing=false;private sense=1;private sawAt=-9;
 /** Round the altar, always toward the side where it is not, and never with the back to it. */
 private circle(dt:number,altar:Position,it:Seen|null){
  const {v}=this,p=v.p;
  if((this.spotFor-=dt)<=0||!this.spot){
   this.spotFor=.25;let best=-Infinity;const old=this.spot;this.spot=null;
   if(it&&it.distance<11)for(let a=0;a<16;a++)for(const r of [2.6,4.4,6.1]){
    const q={x:altar.x+Math.sin(a*Math.PI/8)*r,z:altar.z+Math.cos(a*Math.PI/8)*r};if(!v.eyes.free(q.x,q.z,.5)||!v.feet.open(p,q))continue;
    const mid={x:(p.x+q.x)/2,z:(p.z+q.z)/2},s=Math.min(apart(q,it),apart(mid,it)*1.7)-apart(p,q)*.12+(old&&apart(q,old)<.1?.6:0);if(s>best){best=s;this.spot=q;}
   }
  }
  // With nobody near he paces the ring rather than stand where he offered.
  if(!it||it.distance>=11){
   const at=Math.atan2(p.x-altar.x,p.z-altar.z);
   for(const way of [this.sense,-this.sense])for(const r of [4.2,2.9]){const q={x:altar.x+Math.sin(at+way*.8)*r,z:altar.z+Math.cos(at+way*.8)*r};if(this.eyesOn(q)){this.sense=way;v.feet.go([q],.4,false,dt,v.world.w.known().state==='chase'?v.overShoulder(dt,it):null);return;}}
  }
  if(!this.spot||apart(this.spot,p)<.3){v.feet.rest(dt,it?toward(p,it):v.world.camera.rotation.y+dt*2.6);return;}
  v.feet.go([this.spot],.25,!!it&&it.distance<8,dt,it&&(v.ready()||it.distance>6)?toward(p,it):null);
 }
 private eyesOn(q:Position){return this.v.eyes.free(q.x,q.z,.5)&&this.v.feet.open(this.v.p,q);}
 private gate(dt:number,altar:Position|null){
  const {v}=this,g=v.world.w.goalPosition,p=v.p,near=altar?apart(p,altar)<22:apart(p,g)<20;v.mood='gate';
  if(!near){this.homeward(dt,{x:g.x,z:g.z-2},v.pursuer(5));return;}
  const inside=Math.abs(p.x-g.x)<1.05&&p.z>g.z-1.6;if(!v.feet.go(inside?[{x:g.x,z:g.z+1.5}]:[{x:g.x,z:g.z-1.1}],.2,true,dt)){this.homeward(dt,{x:g.x,z:g.z-2},null);}
 }
 /** Where the lights say that the altar is, if he has not seen it. A lantern close by knows the way on foot, the light over the gate only the
  * straight line through all the walls. */
 private bearing():Position|null{
  const {v}=this,{torii}=v.world.w.marks();
  let best:Position|null=null,near=torii?CLOSE:60;
  for(const m of v.sheet.marks(0))if(m.kind==='lantern'&&m.lean!==null&&!this.past.has(m.kana)){
   const d=apart(m,v.p),a=m.lean*Math.PI/4,to={x:m.x+Math.sin(a)*28,z:m.z-Math.cos(a)*28};if(apart(v.p,to)<11)this.past.add(m.kana);else if(d<near){near=d;best=to;}
  }
  return best??(torii?v.along(torii.angle,torii.distance):null);
 }
 private homeward(dt:number,goal:Position|null,it:Seen|null){
  const {v}=this,{sheet,mine,feet}=v,floor=v.world.w.place().floor,here=cellOf(v.p);
  if(floor!==0){this.stairs(dt,floor);return;}
  // It comes into sight: the way he had in mind may lead into its arms.
  if(it&&it.at===v.t&&v.t-this.sawAt>1)this.think=0;if(it)this.sawAt=it.at;
  if((this.think-=dt)<=0||!this.route.length){
   this.think=it?1.2:2.5;const dear=it?(i:number)=>{const d=apart(middle(i),it);return d<16?(16-d)*6:0;}:()=>0;mine.run(sheet.ink(0),here,dear,sheet.shut);this.route=[];
   // The light over the gate says where the altar is before he has seen it: the gate itself hides it from whoever comes in behind.
   const to=goal??this.bearing(),cell=goal||v.world.w.marks().torii?cellOf(to!):-1;
   if(cell>=0&&cell!==here&&mine.reaches(cell))this.route=mine.way(cell);
   else{
    let best=-1,out=-1,least=Infinity;
    for(const o of sheet.openings(0)){if(!mine.reaches(o.from))continue;const s=mine.price[o.from]+(to?apart(middle(o.to),to)*1.6:0)+(o.door?26:0)+(o.to===this.pick?-14:0);if(s<least){least=s;best=o.from;out=o.to;}}
    if(best>=0){this.pick=out;this.route=[...mine.way(best),out];}else{sheet.forget();}
   }
  }
  // The last cell is one he does not know yet: from its threshold he sees nothing of what lies behind, so he goes right in.
  const {route}=this;while(route.length&&(route[0]===here&&route.length>1||apart(v.p,middle(route[0]))<1.4))route.shift();
  for(let k=Math.min(3,route.length-1);k>0;k--)if(route[k]===here){route.splice(0,k+1);break;}
  if(!route.length){feet.rest(dt,v.world.camera.rotation.y+dt*3);return;}
  const gaze=v.world.w.known().state==='chase'?v.overShoulder(dt,it):null;
  if(!feet.go(route.slice(0,4).map(middle),1,true,dt,gaze)||feet.stuck>1){
   const from=here,to=route[0];for(let d=0;d<4;d++)if(from+[-97,1,97,-1][d]===to)sheet.close(from,d,20);feet.dropped();route.length=0;
   feet.rest(dt,it?turn(toward(v.p,it)):null);
  }
 }
 private climbing:{x:number;z:number;from:number}|null=null;
 private stairs(dt:number,floor:number){
  const {v}=this,{sheet,mine,feet}=v;
  if(this.climbing&&this.climbing.from===floor){if(feet.go([this.climbing],.5,true,dt)&&feet.stuck<1.2)return;this.climbing=null;feet.dropped();}
  mine.run(sheet.ink(floor as 1|2),cellOf(v.p),()=>0,sheet.shut);let best:Position|null=null,least=Infinity;
  for(const m of sheet.marks(floor as 1|2))if(m.kind==='stairs'&&!m.up){const s=apart(v.p,m);if(s<least){least=s;best=m;}}
  if(!best){feet.rest(dt,v.world.camera.rotation.y+dt*3);return;}
  if(least<1.2){this.climbing={x:best.x,z:best.z-22,from:floor};return;}
  const way=mine.way(cellOf(best)).map(middle);if(!feet.go([...way.slice(0,3),best],.6,true,dt))feet.rest(dt);
 }
}
