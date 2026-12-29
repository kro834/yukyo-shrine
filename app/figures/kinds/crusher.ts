import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import {plantFeet} from '../biped.ts';
import {gait} from '../gait.ts';
import type {Rig} from '../rig.ts';
import type {Footfall} from '../stride.ts';
import {mix,noise,smooth} from '../sculpt.ts';
import {house,remnant} from './_crusher-storeys.ts';
import {dark,legs,sleepingJoint} from './_crusher-tenant.ts';

/** 圧壊: six storeys of a house on the shins of the man who lived there. While it knows nothing every storey points
 * somewhere else. Then it squares up, the gaps between them shut one after another, and the last one means now. */
const FLOOR=.52,THICK=[.20,.12,.16,.09,.24,.14],GAPS=[.08,.08,.08,.17,.08],SPRUNG=[.13,.15,.18,.24,.16],DEG=Math.PI/180;
/** How the storeys lie while it walks: turned, pushed aside, off level. The plaster of no two neighbours looks the same way. */
const YAW=[0,90,50,85,-34,80].map(a=>a*DEG),ASIDE=[0,-.04,.03,-.03,.02,-.04],TIP=[.010,-.020,.018,-.012,.016,-.122];
/** The opening at which each storey turns to the front, and the seconds into the windup at which each gap shuts: the one with the face last. */
const TURNS=[.03,.12,.25,.37,.49,.62],SHUTS=[.10,.35,.60,1.10,.85],DROPS=[.9,1.2,1.5,1.8,2.1];
/** Where it falls, struck: out of line, off level, and the six pieces of plaster face down before it. */
const FALLEN={yaw:[-7,16,-19,29,-14,22].map(a=>a*DEG),aside:[0,.060,-.070,.085,-.055,.065],back:[0,-.03,.02,.03,-.02,-.035],tip:[.004,.050,-.055,.050,-.045,.070],gap:[.020,.026,.024,.024,.030]},
 PIECES=[[-.205,.385,.35,0],[.055,.335,-.5,1],[.225,.385,-.35,0],[-.320,.265,1.2,1],[.010,.435,1.45,0],[.325,.270,.6,1]] as const;
/** Thigh .22 and shin .36 on a hip .50 above the ankle: the knees are never straight while it stands, and pass just below
 * the edge of the lowest storey when it walks. */
const LEG={hip:.56,knee:.3912,kneeZ:.1410,ankle:.06,stance:.11},WINDUP=1.3,RUSH=1.2,ROUND=5.2,JOINTS=[1,2,3,4,5,6];
/** The plaster runs in one ragged stripe over all six storeys; this is its left or right edge at a height of the shut pile. */
const stripe=(at:number,side:number)=>side*(.100+.036*(noise(at*5.1,side*3+5)-.5)+.022*(noise(at*17,side*3+9)-.5));

/** What the pile remembers from one picture to the next. Storeys are heavy and stop hard, which no value that merely glides can show. */
type Pile={turn:number[];gap:number[];lean:number;back:number;slide:number;sink:number;/** How much it moved in the last picture. */moving:number;feet:Tread[];/** The foot that comes home first when it halts. */first:number;/** What the legs stand on: these feet instead of the plain footfalls. */legs:Frame};
/** A footfall as this body needs it: `home` 0…1 on the way beside the other foot, where that way began, and what it is still away from the plain footfall. */
type Tread=Footfall&{home:number;from:Footfall;dx:number;dz:number};
const fresh=(r:Rig):Pile=>{const fall=():Footfall=>({x:0,y:0,z:0,pitch:0,load:1,bear:1}),feet=[0,1].map(():Tread=>({...fall(),home:0,from:fall(),dx:0,dz:0}));return {turn:YAW.map(()=>0),gap:[...GAPS],lean:0,back:0,slide:0,sink:0,moving:0,feet,first:0,legs:{rig:r,stride:{feet}} as unknown as Frame};};
const piles=new WeakMap<Rig,Pile>();
const toward=(from:number,to:number,most:number)=>from+Math.max(-most,Math.min(most,to-from)),clamp=(x:number)=>x<0?0:x>1?1:x;
const v=new THREE.Vector3(),p=new THREE.Vector3(),q=new THREE.Quaternion(),h=new THREE.Quaternion(),m=new THREE.Matrix4(),n=new THREE.Matrix4(),e=new THREE.Euler(),o=new THREE.Quaternion(),ONE=new THREE.Vector3(1,1,1),SIDE=new THREE.Vector3(),THIGH=new THREE.Vector3(0,LEG.knee-LEG.hip,LEG.kneeZ).normalize(),SHIN=new THREE.Vector3(0,LEG.ankle-LEG.knee,-LEG.kneeZ).normalize();
/** Turning stone on stone: it sticks, gives, sticks. */
const grind=(x:number,teeth:number)=>x-.85*Math.sin(x*teeth*Math.PI*2)/(teeth*Math.PI*2);
/** Seconds since it began to wake, out of the eased weight the frame carries. */
const woken=(sleep:number)=>sleep<=0?9:1.5*(.5-Math.sin(Math.asin(1-2*clamp(1-sleep))/3));

function pose(f:Frame){
 const r=f.rig,w=f.stride,snap=f.dt===0,dt=f.dt;let pile=piles.get(r);if(!pile)piles.set(r,pile=fresh(r));
 const windup=f.beat==='windup',rush=f.beat==='rush',recover=f.beat==='recover',into=f.into,struck=f.read==='stunned',awake=woken(f.sleep),looking=f.read==='look',
  // Struck, it remembers how it stood: the fall alone moves it, and what was under way goes on when it climbs back.
  flow=struck?0:dt;
 // One blow per footfall runs up the stack, over long before the next foot lands.
 const beat=(w.phase*2)%1,since=beat/(2*w.walk.cadence(Math.max(.6,w.speed))),lands=w.phase<.5?-1:1,stirred=f.idle*smooth(.25,.7,w.moving)*(windup||rush?0:recover?smooth(2.2,2.4,into):1),blow=(late:number)=>{const t=since-late;return stirred*smooth(0,.028,t)*(1-smooth(.040,.115,t));};
 // Squared up: a storey turns when the opening passes its mark, and stays while it hunts, follows or looks round. Touched in the dark it does not know where to turn.
 const held=f.read==='startle'||f.read==='trace'||looking||f.read==='chase';
 for(let i=0;i<6;i++){const goal=held||f.open>TURNS[i]&&!f.felt&&f.read!=='giveup'?1:0;pile.turn[i]=snap?goal:toward(pile.turn[i],goal,flow/(goal?held&&f.open<TURNS[i]?.5:.06:.45));}
 const square=pile.turn.map(t=>t*(.45+.55*t));
 // Gaps. In the windup the legs brace a little under every blow and give way under the last.
 const slam=f.near>.5&&!rush&&f.read==='chase',stuck=(1-f.idle)*smooth(0,.3,f.alert)*(1-f.chase);
 const gaps=GAPS.map((g,i)=>{
  let to=g-.035*blow(.03*(i+1))*(i===3?1.4:1);
  // The blow that is not given back; touched in the dark, two of them.
  if(i===1||f.felt&&i===2)to-=.040*stuck*(1-square[i+1]);
  if(windup)to*=1-clamp((into-SHUTS[i])/.05)**1.6;else if(rush)to=0;
  else if(recover){const up=1-(1-clamp(into/.15))**2.2,down=clamp((into-DROPS[i])/.075)**1.8;to=mix(mix(0,SPRUNG[i],up),to,down);}
  if(f.read==='giveup')to-=.018*smooth(0,.8,f.since);
  return slam?0:to;
 });
 gaps.forEach((to,i)=>{pile.gap[i]=snap?to:toward(pile.gap[i],to,flow*(slam?2.2:3.7));});
 const shut=pile.gap.map((g,i)=>clamp(g/GAPS[i])),sprung=recover?(1-(1-clamp(into/.15))**2)*(1-smooth(.55,.75,into)):0,strewn=recover?clamp(into/.15):0,tremor=windup?.003*Math.sin(into*Math.PI*10)*smooth(0,.06,into)*(1-smooth(1.04,1.10,into)):0;
 const ease=(key:'lean'|'back'|'slide'|'sink',to:number,rate:number)=>{pile[key]=snap?to:toward(pile[key],to,flow*rate);return pile[key];};
 const tipped=rush?f.near:0,lean=ease('lean',rush?mix(10,22,tipped)*DEG*smooth(0,.10,into):0,4),back=ease('back',.22*tipped,4.4),slide=ease('slide',rush?smooth(0,.08,into):0,recover?9:14),sink=ease('sink',windup?.06*clamp((into-SHUTS[3])/.05)**1.5-.015*[0,1,2,4].reduce((sum,i)=>sum+clamp((into-SHUTS[i])/.05),0):f.read==='giveup'?.04*smooth(0,.8,f.since):0,1.4);
 // Asleep it is a plinth: everything in line on the floor. The storeys lift from the top, then turn out of line, the legs come last.
 const lifted=(i:number)=>smooth(.12*(4-i),.12*(4-i)+.16,awake),strayed=(i:number)=>smooth(.62+.07*(5-i),.80+.07*(5-i),awake),stood=smooth(1.0,1.48,awake);
 // Struck, all of it falls within a sixth of a second; afterwards it climbs back from the lowest storey up, and the plaster last.
 // The frame's weight is an exponential; taken back to seconds it falls like stone and not like a curtain.
 const falling=clamp(-Math.log(Math.max(1e-9,1-f.stun))/26/.16)**1.35,rising=f.stun>0?-Math.log(f.stun)/5:9,fell=(from:number,to:number)=>struck?falling:1-smooth(from,to,rising),down=fell(.04,.46),height=(i:number)=>fell(.04+.06*i,.21+.06*i),pieces=fell(.42,.68);
 // The pile walks the way one walks a wardrobe: a corner forward, a stop, the other corner. The weight drops onto each foot.
 const waddle=stirred*(1-2*smooth(.30,.92,beat))*lands,thud=blow(0),b=r.bone('base'),ground=-FLOOR*Math.max(1-stood,down);
 b.position.set((.018*waddle)*(1-down),ground-(sink+.022*thud)*(1-down)*stood,-back*(1-down));b.rotation.set(lean*(1-down),.055*waddle*(1-down),(-.016*waddle+4*DEG*sprung*Math.sin(into*11))*(1-down));
 // Look and search: the upper storeys turn on the lower ones like a millstone.
 const quern=38*DEG*f.search*(1-f.open)*(grind(Math.sin((f.t+f.own*7)*Math.PI)*.5+.5,5)*2-1),gaze=(looking?Math.sign(f.lead)*grind(Math.abs(f.lead)/.9,4)*.9:f.lead)*(1-f.stun);
 let y=FLOOR;for(let i=0;i<6;i++){
  const a=square[i],s=strayed(i),fall=height(i),bone=r.bone('storey'+(i+1)),loose=Math.min(1,shut[Math.max(0,i-1)]);
  const out=mix(YAW[i]+quern*(i<3?-1:1),a*(rush?0:looking&&i<4?0:gaze)+strewn*(1-clamp((into-(DROPS[i-1]??.6))/.075))*[0,-5,6,-7,5,-8][i]*DEG,a)*s;
  bone.rotation.set(TIP[(i+2)%6]*.6*loose*s*(1-fall),mix(out,FALLEN.yaw[i],fall),mix(TIP[i]*loose*s*mix(1,.55,a),FALLEN.tip[i],fall));
  bone.position.set(mix(ASIDE[i]*s*loose*mix(1,.25,a)+(i>2?tremor:-tremor*.4),FALLEN.aside[i],fall),y+(i?tremor*.5*Math.sin(i*2.1):0),FALLEN.back[i]*fall);
  if(i<5)y+=r.joint('storey'+(i+2)).y-r.joint('storey'+(i+1)).y-GAPS[i]+mix(pile.gap[i]*lifted(i),FALLEN.gap[i],height(i+1));
 }
 // The face belongs to the fourth joint: it is pressed flat with it and gone when that is shut. Torn open, mortar does not stretch; it stays on the storey below.
 const under=r.bone('storey4'),over=r.bone('storey5'),room=over.position.y-(under.position.y+r.joint('storey5').y-GAPS[3]-r.joint('storey4').y),face=r.bone('head'),tall=Math.min(room,GAPS[3]*1.06);
 face.position.y=over.position.y-room+tall/2;face.position.x=(under.position.x+over.position.x)/2;face.scale.set(1,Math.max(.02,tall/GAPS[3]),mix(.35,1,smooth(0,.06,room)));face.rotation.y=(rush?0:gaze)*(looking?1:Math.max(square[3],square[4]))+quern;
 r.solve();tread(f,pile,slide,b.position.z);stand(pile,slide,Math.max(1-smooth(1.08,1.26,awake),fell(.16,.32)));shed(r,pieces);
}
/** The footfalls, corrected twice. When it hears something it stands within a quarter of a second, foot after foot, while the
 * walk's own last steps take up to three times that. And in the rush both feet go together under the block. */
function tread(f:Frame,pile:Pile,slide:number,back:number){
 const w=f.stride,dt=f.dt,halted=dt>0&&w.moving<.6&&w.moving<=pile.moving&&Math.abs(w.turning)<.3&&slide<=0;pile.moving=w.moving;
 if(halted&&!pile.feet[0].home&&!pile.feet[1].home)pile.first=w.feet[1].load<w.feet[0].load?1:0;
 for(const i of [pile.first,1-pile.first]){const plain=w.feet[i],foot=pile.feet[i],side=i?1:-1;
  if(halted){
   if(!foot.home){const {x,y,z,pitch}=foot;Object.assign(foot.from,{x,y,z,pitch});}
   if(i===pile.first||pile.feet[pile.first].home>=1)foot.home=Math.min(1,foot.home+dt/.10);
   const k=smooth(0,1,foot.home),far=Math.hypot(foot.from.x-side*LEG.stance,foot.from.z);foot.x=mix(foot.from.x,side*LEG.stance,k);foot.z=mix(foot.from.z,0,k);foot.pitch=foot.from.pitch*(1-k);foot.y=mix(foot.from.y,plain.load?plain.y:0,k)+.03*Math.sin(Math.PI*foot.home)*Math.min(1,far/.06);foot.dx=foot.x-plain.x;foot.dz=foot.z-plain.z;
  }else{
   foot.home=0;foot.dx=dt?toward(foot.dx,0,dt*.35):0;foot.dz=dt?toward(foot.dz,0,dt*.35):0;
   foot.x=mix(plain.x+foot.dx,side*.052,slide);foot.z=mix(plain.z+foot.dz,back*.6-.02,slide);foot.y=plain.y*(1-slide);foot.pitch=dt?toward(foot.pitch,mix(plain.pitch,.10,slide),plain.load&&plain.pitch<foot.pitch?1:dt*12):plain.pitch;
  }
  foot.bear=halted?1:plain.bear;
 }
}
/** Legs: on their feet; and folded away inside the lowest storey when it lies on the floor. */
function stand(pile:Pile,slide:number,gone:number){
 const r=pile.legs.rig,b=r.bone('base'),feet=pile.feet;
 // The pile never rides higher than the loaded legs can span.
 const span=r.span('legL')*.996;let low=0;for(const [k,foot] of [['R',feet[0]],['L',feet[1]]] as const){r.at('thigh'+k,v);const most=LEG.ankle+foot.y+Math.max(0,foot.pitch)*.11+Math.sqrt(Math.max(.01,span*span-(foot.x-v.x)**2-(foot.z-v.z)**2));low=Math.max(low,(v.y-most)*foot.bear*(1-slide));}
 if(low>0&&gone<=0){b.position.y-=low;r.solve();}
 plantFeet(pile.legs,{toe:.15,knees:mix(.24,0,slide),turnout:mix(.16,.03,slide)});
 for(const [k,d] of [['L',1],['R',-1]] as const){
  if(gone<=0)continue;
  const thigh=r.bone('thigh'+k),shin=r.bone('shin'+k),foot=r.bone('foot'+k),at=feet[d>0?1:0];
  // The foot stays where the ground has it and shrinks away; thigh and shin close like a pocket knife, lengthwise in the lowest storey.
  const shinAt=r.names.indexOf('shin'+k);r.at('foot'+k,v);v.lerp(p.set(at.x,LEG.ankle+at.y+.15*Math.sin(Math.max(0,at.pitch)),at.z),Math.min(1,gone*6));h.setFromRotationMatrix(r.frames[shinAt+1]);q.setFromUnitVectors(p.copy(THIGH),SIDE.set(-d,0,0));thigh.quaternion.slerp(q,gone);shin.quaternion.slerp(q.invert().multiply(o.setFromUnitVectors(p.copy(SHIN),SIDE.negate())),gone);thigh.position.z+=d*.045*gone;r.solve();
  foot.position.copy(v).applyMatrix4(m.copy(r.frames[shinAt]).invert());foot.quaternion.setFromRotationMatrix(m).multiply(h);foot.scale.setScalar(Math.max(.001,1-smooth(.1,.75,gone)));
 }
}
/** The plaster comes off its wall and lies face down on the floor. */
function shed(r:Rig,off:number){
 if(off<=0)return;r.solve();
 JOINTS.forEach((j,i)=>{const bone=r.bone('dash'+j),at=r.names.indexOf('dash'+j),wall=r.frames[r.names.indexOf('storey'+j)],[x,z,turn,over]=PIECES[i];
  v.setFromMatrixPosition(r.frames[at]);h.setFromRotationMatrix(r.frames[at]);v.set(mix(v.x,x,off),mix(v.y,.014+.011*over+.001*i,off),mix(v.z,z,Math.sqrt(off)));h.slerp(q.setFromEuler(e.set(Math.PI/2,turn,0,'YXZ')),smooth(.1,.95,off));e.order='XYZ';
  m.copy(wall).invert().multiply(n.compose(v,h,ONE));bone.position.setFromMatrixPosition(m);bone.quaternion.setFromRotationMatrix(m);});
}
export const crusher:Design={
 variants:2,
 *build(s,variant){
  const thick=variant?[.20,.16,.12,.09,.24,.14]:THICK,levels:{bone:string;y:number;thick:number}[]=[];let y=FLOOR,shut=0;const floors:number[]=[];
  s.bone('base',null,[0,0,0]);thick.forEach((t,i)=>{levels.push({bone:'storey'+(i+1),y,thick:t});floors.push(shut);s.bone('storey'+(i+1),'base',[0,y,0]);shut+=t;y+=t+(GAPS[i]??0);});
  levels.forEach((l,i)=>s.bone('dash'+(i+1),l.bone,[0,l.y+l.thick/2,.17]));
  const joint=levels[4].y-GAPS[3]/2;s.bone('head','base',[0,joint,0]);
  for(const [k,d] of [['L',1],['R',-1]] as const){s.bone('thigh'+k,'base',[LEG.stance*d,LEG.hip,0]);s.bone('shin'+k,'thigh'+k,[LEG.stance*d,LEG.knee,LEG.kneeZ]);s.bone('foot'+k,'shin'+k,[LEG.stance*d,LEG.ankle,0]);}
  // One storey at a time: `house` passes over the holes in a list and still counts them.
  for(let i=0;i<levels.length;i++){const one:typeof levels=[];one[i]=levels[i];yield;house(s,one,variant===1,(bone,home,front,at,t,i)=>remnant(s,bone,home,front,at,t,i+1+variant*7,(h,side)=>stripe(floors[i]+h*t+variant*3.7,side)));}
  yield;for(let i=0;i<5;i++)if(i!==3)dark(s,levels[i].bone,levels[i+1].bone,levels[i].y+thick[i],levels[i+1].y);
  yield;sleepingJoint(s,'head',[0,joint,.100]);yield;legs(s,LEG,'storey1',FLOOR);
 },
 joints(r){for(const k of ['L','R'])r.limb('leg'+k,'thigh'+k,'shin'+k,'foot'+k,[0,0,1]);},
 feet:[{x:-LEG.stance,z:0,phase:0},{x:LEG.stance,z:0,phase:.5}],walk:gait(.85,.19,.40,.05,{plant:.28}),
 beat(e){const t=Math.max(0,e.traitTime)%ROUND;return t<WINDUP?{beat:'windup',into:t}:t<WINDUP+RUSH?{beat:'rush',into:t-WINDUP}:{beat:'recover',into:t-WINDUP-RUSH};},
 pose,
};
