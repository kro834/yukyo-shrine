import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import {gait} from '../gait.ts';
import {HOLE,SHIRAKI} from '../palette.ts';
import {Rig} from '../rig.ts';
import type {Sculpt,Vec} from '../sculpt.ts';
import {ARM,arm,cloth,coat,LEG,leg,skirts,type Page} from './_parallax-body.ts';
import {head} from './_parallax-head.ts';

/** 継ぎ目を渡る者: one ordinary man, printed twice and out of register, his left half in pale ink, his right half in black.
 * The halves never agree until he has seen you. He moves in cuts: nothing takes longer than .14 s, nothing eases, and
 * between two cuts everything above the knees stands still. */
type Side='L'|'R';
const SIDES=['L','R'] as const,HIPS=.96,SPINE:Vec=[0,1.12,0],CHEST:Vec=[0,1.36,0],NECK:Vec=[0,1.725,-.014],HEAD:Vec=[0,1.790,-.010];
/** How one half stands: its place and turn, the bends of its back from the hips up, where the half-face looks, one arm held
 * out, and whether its foot belongs to the walk (0) or to the page (1). */
type Stance={x:number;y:number;z:number;yaw:number;lean:number;waist:number;back:number;nape:number;nod:number;look:number;out:number;ahead:number;arm:number;page:number;/** How far the foot stands ahead of a page's axis. */heel:number};
const KEYS=['x','y','z','yaw','lean','waist','back','nape','nod','look','out','ahead','arm','page','heel'] as const;
const stance=(o:Partial<Stance>):Stance=>({x:0,y:0,z:0,yaw:0,lean:0,waist:0,back:0,nape:0,nod:0,look:0,out:0,ahead:0,arm:0,page:0,heel:.02,...o});
const side=(k:Side)=>k==='L'?1:-1;
/** Swings a half about a hinge of its own, `hx` from the cut and `hz` before its axis, by `angle` away from the other half. */
const swung=(k:Side,angle:number,hx:number,hz:number)=>{const d=side(k),a=d*angle,s=Math.sin(a),c=Math.cos(a),x=d*hx;return {x:x-(x*c+hz*s),z:hz-(-x*s+hz*c),yaw:a};};

const COVER=.128,ASLEEP=(k:Side)=>{const q=swung(k,-Math.PI/2,0,COVER);return stance({...q,x:q.x+side(k)*.004,z:q.z-.20,y:-.03,waist:-.05,nape:.20,nod:.26,page:1});},
 /** Struck: folded over like a coat over a chair, the pale side inside. */
 FOLDED=(k:Side)=>stance({x:side(k)*.08,z:-.24,y:-.22,lean:.45,waist:1.10,back:.86,nape:.30,nod:.28,arm:-1.35,page:1,heel:.26});
const bend=(r:Rig,k:Side,p:Stance)=>{
 const b=(n:string)=>r.bone(n+k),h=b('hip');h.position.x+=p.x;h.position.y+=p.y;h.position.z+=p.z;h.rotation.set(p.lean,p.yaw,0,'YXZ');
 b('spine').rotation.x=p.waist;b('chest').rotation.x=p.back;b('neck').rotation.set(p.nape,p.look*.3,0,'YXZ');b('head').rotation.set(p.nod,p.look*.7,0,'YXZ');
 const d=side(k);b('arm').rotation.set(p.arm-p.ahead*.34,0,d*p.out*.20);b('fore').rotation.set(-p.ahead*.30,0,d*p.out*.36);
};

const build=(s:Sculpt,variant:number)=>{
 const pale:Side=variant===1?'R':'L';
 for(const k of SIDES){const d=side(k),m=([x,y,z]:Vec):Vec=>[d*x,y,z];
  s.bone('hip'+k,null,[0,HIPS,0]);s.bone('spine'+k,'hip'+k,SPINE);s.bone('chest'+k,'spine'+k,CHEST);s.bone('neck'+k,'chest'+k,NECK);s.bone('head'+k,'neck'+k,HEAD);
  ['arm','fore','hand'].forEach((n,i)=>s.bone(n+k,i?['arm','fore'][i-1]+k:'chest'+k,m(ARM[i])));['thigh','shin','foot'].forEach((n,i)=>s.bone(n+k,i?['thigh','shin'][i-1]+k:'hip'+k,m(LEG[i])));
  s.bone('front'+k,'hip'+k,[0,.95,.03]);s.bone('back'+k,'hip'+k,[0,.95,-.03]);}
 // The name of the void tells the pose which half is the pale one.
 const hollow=s.bone('void'+pale,null,[0,1,0]);s.bone('thread',null,[0,.9,-.2]);
 for(const k of SIDES){const g:Page={s,k,d:side(k),pale:k===pale,few:s.detail<.8,bare:variant===2};coat(g);arm(g);leg(g);head(g);}
 s.net({nu:1,nv:1,exact:true,flip:true,stuff:HOLE,occlusion:0,bind:hollow,at:(u,v,out)=>{out.set((u-.5)*.5,.02+1.96*v,0);}});
 stitches(s);
};
/** Nine stitches down two bent backs. They are laid where the struck body will be, because the thread has only one bone. */
function stitches(s:Sculpt){
 const r=new Rig(s),v=new THREE.Vector3(),sum=new THREE.Vector3();r.rest();for(const k of SIDES)bend(r,k,FOLDED(k));for(const k of SIDES)hangLeaves(r,k,FOLDED(k),0,0);r.solve();
 const spot=(k:Side,y:number,x:number,off:number):Vec=>{const [,,z]=cloth(y,Math.PI),p:Vec=[side(k)*x,y,z-off];sum.set(0,0,0);let all=0;for(const [name,w] of skirts({s,k,d:side(k),pale:false,few:false,bare:false})({x:p[0],y,z:p[2]})){sum.addScaledVector(r.at(name,v,p),w);all+=w;}return [sum.x/all,sum.y/all,sum.z/all];};
 for(let i=0;i<9;i++){const y=1.70-.15*i,slip=.012*(i%2?1:-1);s.limb([spot('L',y+slip,.026,-.006),spot('L',y+slip*.9,.020,.004),spot('L',y+slip*.3,-.055,.002),spot('R',y-slip*.9,.020,.004),spot('R',y-slip,.026,-.006)],[.003],{around:5,steps:6,stuff:{...SHIRAKI,grain:0,mottle:.15},bind:'thread',occlusion:.3});}
}
/** The skirt hangs straight whatever the hips do, and gives way to a knee in front and a calf behind. */
const hangLeaves=(r:Rig,k:Side,p:Stance,fore:number,aft:number)=>{r.bone('front'+k).rotation.x=-p.lean-fore;r.bone('back'+k).rotation.x=-p.lean+aft;};

export const parallax:Design={
 build,variants:3,hold:()=>1e-9,
 joints(r){for(const k of SIDES)r.limb('leg'+k,'thigh'+k,'shin'+k,'foot'+k,[0,0,1]);},
 feet:[{x:-LEG[0][0],z:.02,phase:0},{x:LEG[0][0],z:.02,phase:.5}],walk:gait(.91,.148,.42,.05,{plant:.36,roll:.62}),
 beat:e=>(e.riftWindup??0)>0?{beat:'windup',into:1.6-e.riftWindup!}:null,
 pose,
};

/** What one half is doing: a cut runs from where it was to where it has to be, straight and without easing. */
type Cut={now:Stance;from:Stance;to:Stance;t:number;long:number;turn:number;held:number;goal:number;wait:number};
type Memory={L:Cut;R:Cut;clock:number;yaw:number;struck:number};
const MEMORY=new WeakMap<Rig,Memory>();
const fresh=(goal:Stance):Cut=>({now:{...goal},from:goal,to:goal,t:1,long:1,turn:0,held:0,goal:0,wait:0});
const cutTo=(c:Cut,goal:Stance,long:number,dt:number)=>{
 let far=0;for(const n of KEYS)far=Math.max(far,Math.abs(goal[n]-c.to[n]));if(far>1e-4){c.from={...c.now};c.to=goal;c.t=0;c.long=long;}
 c.t+=dt;const q=Math.min(1,c.t/c.long);for(const n of KEYS)c.now[n]=q>=1?c.to[n]:c.from[n]+(c.to[n]-c.from[n])*q;
};
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),step=(x:number,by:number)=>Math.round(x/by)*by;
const target=new THREE.Vector3(),pole=new THREE.Vector3(),hold=new THREE.Quaternion(),euler=new THREE.Euler(0,0,0,'YXZ'),joint=new THREE.Vector3();
const TOE=.15,CUT=.14,SNAP=.08;

/** The struck half gets up before the pale one, and wakes before it. */
const UP={black:.12,pale:.42},OPENS={black:.6,pale:.9};
function wish(f:Frame,k:Side,m:Memory,white:boolean,front:boolean,woke:number,landed:number):[Stance,number]{
 const d=side(k),{read}=f;
 if(read==='stunned'||m.struck<(white?UP.pale:UP.black))return [FOLDED(k),CUT];
 const wakes=white?OPENS.pale:OPENS.black;
 if(woke<wakes+.3){const p=ASLEEP(k);if(woke>=wakes){const q=swung(k,-.72,0,COVER);return [stance({...q,x:q.x+d*.02,z:q.z-.10,y:-.02,nod:.10,page:1}),.12];}return [woke<.3?p:stance({...p,x:p.x+d*.022}),.12];}
 if(landed>=0){const wide=landed<.08?.1:landed<.16?.2:landed<.25?.3:landed<.40?.15:.012;return [stance({x:d*wide/2,z:white?.035:0,y:-.02,page:1}),SNAP];}
 if(f.beat==='windup'&&f.into>=.25){
  // Both halves open like the doors of a cupboard. There is nothing in it, and then it shuts on itself.
  const q=f.into,doors=q<.41?1:q<.57?2:q<.73?3:4,wide=q<1.2?.5:q<1.3?.35:q<1.4?.2:.05,p=swung(k,doors*.349,.25,0);return [stance({...p,x:p.x+d*(wide/2-.25),y:-.02,page:1}),q<1.2?.10:.07];}
 if(read==='giveup')return [stance({...swung(k,-1.45,0,COVER),z:-.02,y:-.05,nape:.14,nod:.24,page:1}),CUT];
 if(read==='look'){const a=Math.abs(f.lead)<.44?0:Math.sign(f.lead)*.79,angle=d*(white?a:-a),p=swung(k,angle,0,angle>0?-COVER:COVER);return [stance({...p,x:p.x+d*.05,y:-.03,page:1}),.10];}
 const whole=read==='startle'||read==='chase'||read==='trace'||f.beat==='windup'||f.open>.05&&!(f.felt&&read==='suspect');
 if(whole){
  const run=read==='chase'||read==='trace',lean=run?.12:0,q=read==='trace'?null:f.quarry,yaw=q?step(Math.max(-.9,Math.min(.9,Math.atan2(q.x,q.z))),.10):0,down=q?step(Math.max(-.3,Math.min(.5,Math.atan2(1.86-q.y,Math.hypot(q.x,q.z)))),.06):0;
  if(f.near>.10){const shut=f.near>.85,p=swung(k,-.52,0,COVER);return [stance({x:shut?p.x+d*.004:d*.18,z:shut?p.z:.02,yaw:p.yaw,y:-.075,lean,nod:down-lean}),.10];}
  return [stance({x:d*.006,y:run?-.080:-.022,z:white?.035:0,lean,look:yaw,nod:down-lean}),SNAP];
 }
 // Out of register: the half whose foot has just come down stands ahead, the other hangs back on a bent knee.
 const q=f.quarry,out=f.felt&&read==='suspect'&&q&&(q.x>0?1:-1)===d?1:0;
 return [stance({x:d*.020,y:front?-.030:-.210,z:front?.13:-.13,look:read==='search'?d*.52:white&&f.e.gaze?step(f.lead,.40):0,out,ahead:out?Math.max(0,Math.cos(Math.atan2(q!.x,q!.z))):0}),CUT];
}

function pose(f:Frame){
 const {rig:r,stride:w,e,dt}=f,pale:Side=r.has('voidL')?'L':'R',truth=e.facing+(e.gaze??0)-f.lead,ahead:Side=w.phase<.5?'R':'L';
 const woke=1.5*(.5-Math.sin(Math.asin(Math.max(-1,Math.min(1,2*f.sleep-1)))/3)),stand=f.stand?.why==='landed'?f.stand:null,landed=stand?(stand.whole-stand.left)/stand.whole*.8:-1;
 let m=MEMORY.get(r);const anew=!m||dt===0||f.t-m.clock>dt+.02;
 if(!m||anew){m={struck:9,...(m??{}),clock:f.t,yaw:truth} as Memory;MEMORY.set(r,m);}m.clock=f.t;m.struck=f.read==='stunned'?0:m.struck+dt;
 const poses={} as Record<Side,Stance>;
 for(const k of SIDES){
  const [goal,long]=wish(f,k,m,k===pale,k===ahead,woke,landed);let c=m[k];if(anew||!c){c=m[k]=fresh(goal);c.held=c.goal=c.turn=e.facing;}else cutTo(c,goal,long,dt);
  // Each half keeps its own heading and snaps to the next one: the leading half at once, the other a cut later.
  const apart=goal.page===0&&Math.abs(goal.x)===.020;if(!apart)c.held=c.goal=c.turn=truth;else if(Math.abs(wrap(e.facing-c.goal))>.10){c.turn=c.held;c.goal=e.facing;c.wait=(k===ahead?0:CUT)+CUT;}
  if(c.wait>0){c.wait-=dt;c.held=c.turn+wrap(c.goal-c.turn)*Math.max(0,Math.min(1,1-c.wait/CUT));}
  poses[k]={...c.now};
 }
 const gap=.11*Math.abs(Math.sin(m.L.held-m.R.held));
 for(const k of SIDES){
  const d=side(k),p=poses[k],c=m[k],own=wrap(c.held-truth),sn=Math.sin(own),cs=Math.cos(own),x=p.x+d*gap,z=p.z;p.x=x*cs+z*sn;p.z=-x*sn+z*cs;p.yaw+=own;
  // The foot: planted in the world while it walks, moved with the page and set down again when the page turns.
  const foot=w.feet[k==='R'?0:1],roll=foot.pitch*(1-p.page),ankle=LEG[2][1],b=roll>0?TOE:-.045,sy=Math.sin(p.yaw),cy=Math.cos(p.yaw),q=c.t/c.long,hop=p.page*(q<1?.03*Math.sin(Math.PI*q):0);
  target.set(foot.x,foot.y+ankle*Math.cos(roll)+b*Math.sin(roll),foot.z+b-b*Math.cos(roll)+ankle*Math.sin(roll));joint.set(p.x+d*LEG[0][0]*cy+p.heel*sy,ankle+hop,p.z-d*LEG[0][0]*sy+p.heel*cy);target.lerp(joint,p.page);
  joint.set(p.x+d*LEG[0][0]*cy,0,p.z-d*LEG[0][0]*sy);const flat=Math.hypot(target.x-joint.x,target.z-joint.z),span=r.span('leg'+k)*.995,most=target.y+Math.sqrt(Math.max(.05,span*span-flat*flat))-LEG[0][1];if(most<p.y)p.y+=(most-p.y)*Math.max(p.page,foot.bear);
  bend(r,k,p);r.solve();
  pole.set(d*.10*cy+sy,0,-d*.10*sy+cy);r.reach('leg'+k,target,pole,hold.setFromEuler(euler.set(roll,p.yaw*p.page+d*.06,0)));
  // Cloth over the leg, measured from where the skirt is sewn on.
  const top=HIPS+p.y-.01,lean=(v:THREE.Vector3)=>{const fz=(v.x-p.x)*sy+(v.z-p.z)*cy;return [fz,Math.max(.12,top-v.y)] as const;},[kz,ky]=lean(r.at('shin'+k,joint)),[az,ay]=lean(r.at('foot'+k,joint)),t=Math.max(0,Math.min(1,(.50-ky)/Math.max(.01,ay-ky))),hz=kz+(az-kz)*t,hy=ky+(ay-ky)*t;
  hangLeaves(r,k,p,Math.max(0,Math.min(.95,Math.max(Math.atan2(kz+.042,ky)-Math.atan2(.098,ky),Math.atan2(hz+.030,hy)-Math.atan2(.098,hy)))),Math.max(0,Math.min(.9,Math.max(Math.atan2(-kz+.040,ky)-Math.atan2(.098,ky),Math.atan2(-hz+.030,hy)-Math.atan2(.098,hy)))));
 }
 const closing=f.beat==='windup'&&f.into>=.25?f.into:-1,wide=landed>=0?2*Math.abs(poses.L.x):closing<0?0:closing<1.2?.5:closing<1.3?.35:closing<1.4?.2:.05;
 r.bone('void'+pale).scale.set(Math.max(1e-4,wide>.02?wide*2:0),1,1);r.bone('thread').scale.setScalar(f.read==='stunned'&&m.L.t>=CUT*.9?1:1e-4);
 f.presence=closing>=1.2?closing<1.3?.8:closing<1.4?.55:closing<1.5?.3:0:landed>=0?Math.min(1,.3+landed*4):1;
}
