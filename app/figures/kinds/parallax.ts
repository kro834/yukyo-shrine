import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import {gait} from '../gait.ts';
import {HOLE,KURO,SHIRAKI} from '../palette.ts';
import {Rig} from '../rig.ts';
import type {Sculpt,Vec} from '../sculpt.ts';
import {ARM,arm,band,cloth,coat,LAP,LEG,leg,rim,skirts,type Page} from './_parallax-body.ts';
import {head,profile} from './_parallax-head.ts';

/** 継ぎ目を渡る者: one ordinary man, printed twice and out of register, his left half in pale ink, his right half in black.
 * The halves never agree until he has seen you. He moves in cuts: nothing takes longer than .14 s, nothing eases, and
 * between two cuts everything above the knees stands still. */
type Side='L'|'R';
const SIDES=['L','R'] as const,HIPS=.96,SPINE:Vec=[0,1.12,0],CHEST:Vec=[0,1.36,0],NECK:Vec=[0,1.725,-.014],HEAD:Vec=[0,1.790,-.010],FRONT:Vec=[0,.95,.03];
/** How one half stands: its place and turn, the bends of its back from the hips up, where the half-face looks, one arm held
 * out, and whether its foot belongs to the walk (0) or to the page (1). */
type Stance={x:number;y:number;z:number;yaw:number;lean:number;waist:number;back:number;nape:number;nod:number;look:number;out:number;ahead:number;arm:number;elbow:number;page:number;/** How far the foot stands ahead of a page's axis. */heel:number;/** Share of the page's turn that the foot takes part in. */toes:number;/** The front of the skirt lifted to meet a chest that comes down on it. */lap:number};
const KEYS=['x','y','z','yaw','lean','waist','back','nape','nod','look','out','ahead','arm','elbow','page','heel','toes','lap'] as const;
const stance=(o:Partial<Stance>):Stance=>({x:0,y:0,z:0,yaw:0,lean:0,waist:0,back:0,nape:0,nod:0,look:0,out:0,ahead:0,arm:0,elbow:0,page:0,heel:.02,toes:1,lap:0,...o});
const side=(k:Side)=>k==='L'?1:-1;
/** Swings a half about a hinge of its own, `hx` from the cut and `hz` before its axis, by `angle` away from the other half. */
const swung=(k:Side,angle:number,hx:number,hz:number)=>{const d=side(k),a=d*angle,s=Math.sin(a),c=Math.cos(a),x=d*hx;return {x:x-(x*c+hz*s),z:hz-(-x*s+hz*c),yaw:a};};

const COVER=.128,ASLEEP=(k:Side)=>{const q=swung(k,-1.74,0,COVER);return stance({...q,x:q.x+side(k)*.004,z:q.z-.16,y:-.008,waist:-.02,nape:.17,nod:.27,page:1,toes:.40});},
 /** Struck: folded over like a coat over a chair, the pale side inside. */
 FOLDED=(k:Side)=>stance({x:side(k)*.08,z:-.17,y:-.19,lean:.85,waist:1.20,back:.62,nape:.50,nod:.62,look:-side(k)*.25,arm:-.33,elbow:-1.62,page:1,heel:.16,lap:.5}),
 /** Halfway down he is curled over his own belt, or his head would sweep the corridor. */
 CURLED=(k:Side)=>stance({x:side(k)*.05,z:-.305,y:-.20,lean:-.30,waist:1.20,back:.90,nape:.30,nod:.30,arm:-.80,elbow:-.60,page:1,heel:.16,lap:.25});
const bend=(r:Rig,k:Side,p:Stance)=>{
 const b=(n:string)=>r.bone(n+k),h=b('hip');h.position.x+=p.x;h.position.y+=p.y;h.position.z+=p.z;h.rotation.set(p.lean,p.yaw,0,'YXZ');
 b('spine').rotation.x=p.waist;b('chest').rotation.x=p.back;b('neck').rotation.set(p.nape,p.look*.3,0,'YXZ');b('head').rotation.set(p.nod,p.look*.7,0,'YXZ');
 const d=side(k);b('arm').rotation.set(p.arm-p.ahead*.34,0,d*p.out*.16);b('fore').rotation.set(p.elbow-p.ahead*.30,0,d*p.out*.30);
};

const build=(s:Sculpt,variant:number)=>{
 const pale:Side=variant===1?'R':'L';
 for(const k of SIDES){const d=side(k),m=([x,y,z]:Vec):Vec=>[d*x,y,z];
  s.bone('hip'+k,null,[0,HIPS,0]);s.bone('spine'+k,'hip'+k,SPINE);s.bone('chest'+k,'spine'+k,CHEST);s.bone('neck'+k,'chest'+k,NECK);s.bone('head'+k,'neck'+k,HEAD);
  ['arm','fore','hand'].forEach((n,i)=>s.bone(n+k,i?['arm','fore'][i-1]+k:'chest'+k,m(ARM[i])));['thigh','shin','foot'].forEach((n,i)=>s.bone(n+k,i?['thigh','shin'][i-1]+k:'hip'+k,m(LEG[i])));
  s.bone('front'+k,'hip'+k,FRONT);s.bone('lap'+k,'hip'+k,[0,LAP,FRONT[2]]);s.bone('back'+k,'hip'+k,[0,.95,-.03]);}
 // The name of the void tells the pose which half is the pale one.
 const hollow=s.bone('void'+pale,null,[0,.02,0]);s.bone('thread',null,[0,.9,-.2]);
 for(const k of SIDES){const g:Page={s,k,d:side(k),pale:k===pale,few:s.detail<.8,bare:variant===2};coat(g);arm(g);leg(g);head(g);}
 s.net({nu:1,nv:1,exact:true,flip:true,stuff:HOLE,occlusion:0,bind:hollow,at:(u,v,out)=>{out.set((u-.5)*.5,.02+1.96*v,0);}});
 sewn(s,pale,variant===2);
};
/** What is only there when he is down: nine stitches across two bent backs, and the unprinted reverse of the sheet, which
 * has slid over everything pale. Both are laid where the struck body will be, because the thread has only one bone. */
function sewn(s:Sculpt,pale:Side,bare:boolean){
 const r=new Rig(s),v=new THREE.Vector3(),sum=new THREE.Vector3();parallax.joints!(r);r.rest();
 for(const k of SIDES){const p=FOLDED(k);bend(r,k,p);r.solve();r.reach('leg'+k,joint.set(p.x+side(k)*LEG[0][0],LEG[2][1],p.z+p.heel),pole.set(side(k)*.10,0,1),hold.identity());drape(r,k,p);r.solve();}
 const moved=(p:Vec,weights:readonly (readonly [string,number])[]):Vec=>{sum.set(0,0,0);let all=0;for(const [name,w] of weights){const j=r.joint(name),q=r.bone(name).scale.y;sum.addScaledVector(r.at(name,v,[p[0],j.y+(p[1]-j.y)*q,p[2]]),w);all+=w;}return [sum.x/all,sum.y/all,sum.z/all];};
 const page=(k:Side):Page=>({s,k,d:side(k),pale:false,few:false,bare:false}),spot=(k:Side,y:number,x:number,off:number):Vec=>{const p:Vec=[side(k)*x,y,cloth(y,Math.PI)[2]-off];return moved(p,skirts(page(k))({x:p[0],y,z:p[2]}));};
 for(let i=0;i<9;i++){const y=1.70-.15*i,slip=.012*(i%2?1:-1);s.limb([spot('L',y+slip,.026,-.006),spot('L',y+slip*.9,.020,.004),spot('L',y+slip*.3,-.055,.002),spot('R',y-slip*.9,.020,.004),spot('R',y-slip,.026,-.006)],[.003],{around:3,steps:5,stuff:{...SHIRAKI,grain:0,mottle:.15},bind:'thread',occlusion:.3});}
 // The reverse lies a finger's breadth in front of coat and face and is turned in over the cut, as the pale edge is.
 const d=side(pale),hang=skirts(page(pale)),few=s.detail<.8,heights=few?[.43,.60,.74,.88,1.0,1.2,1.45,1.62,1.70]:[.43,.52,.60,.68,.76,.84,.92,1.0,1.06,1.12,1.18,1.25,1.35,1.45,1.56,1.64,1.70],over=[...band(bare),...profile(few)],rows=heights.length+over.length;
 s.net({nu:4,nv:rows-1,exact:true,flip:d<0,stuff:{...KURO,color:'#1f1e1f',mottle:.3},bind:'thread',occlusion:.6,at:(u,w,out)=>{
  const i=Math.round(u*4),j=Math.round(w*(rows-1)),y=heights[j];let p:Vec;
  if(y!==undefined){const a=[0,0,.5,1,1][i]*(rim(Math.max(.45,y))+(y>1.4?.30:.05)),c=cloth(Math.max(.45,y),a,[-.058,.026,.014,.013,-.012][i]);p=moved([d*(i<2?-.004:c[0]+(i>2?.010:0)),y,c[2]],hang({x:c[0]*d,y,z:c[2]}));}
  else{const c=over[j-heights.length][i];p=moved([d*c[0],c[1],c[2]],[[(j<heights.length+2?'chest':'head')+pale,1]]);}
  out.set(p[0],p[1],p[2]);}});
}
/** The skirt hangs straight whatever the hips do, and gives way to a knee in front and a calf behind. */
const hangLeaves=(r:Rig,k:Side,p:Stance,fore:number,below:number,aft:number)=>{
 const front=r.bone('front'+k),lap=r.bone('lap'+k),short=1-.66*p.lap,down=(FRONT[1]-LAP)*short;front.rotation.x=-p.lean-fore;lap.rotation.x=-p.lean-below;r.bone('back'+k).rotation.x=-p.lean+aft;
 // The lower half of the front hangs from the end of the upper one.
 front.scale.y=lap.scale.y=short;lap.position.set(front.position.x,front.position.y-down*Math.cos(front.rotation.x),front.position.z-down*Math.sin(front.rotation.x));
};

export const parallax:Design={
 build,variants:3,hold:()=>1e-9,
 joints(r){for(const k of SIDES)r.limb('leg'+k,'thigh'+k,'shin'+k,'foot'+k,[0,0,1]);},
 feet:[{x:-LEG[0][0],z:.03,phase:0},{x:LEG[0][0],z:.03,phase:.5}],walk:gait(.91,.148,.42,.05,{plant:.33,roll:.85}),
 beat:e=>(e.riftWindup??0)>0?{beat:'windup',into:1.6-e.riftWindup!}:null,
 pose,
};

/** What one half is doing: a cut runs from where it was to where it has to be, straight and without easing. */
type Cut={now:Stance;from:Stance;to:Stance;t:number;long:number;turn:number;held:number;goal:number;wait:number;/** How far the sole stands from where the walk would have it, in the world. */offX:number;offZ:number;offYaw:number;/** How far the heel is up, and how long the foot has carried him. */roll:number;down:number};
type Memory={L:Cut;R:Cut;clock:number;/** Seconds since the blow, and since he may move again. */hit:number;struck:number;/** How much of the thread is drawn out, and of the black board that closes the shut book. */sewn:number;board:number};
const MEMORY=new WeakMap<Rig,Memory>();
const fresh=(goal:Stance):Cut=>({now:{...goal},from:goal,to:goal,t:1,long:1,turn:0,held:0,goal:0,wait:0,offX:0,offZ:0,offYaw:0,roll:0,down:1});
/** On a slow machine the next cut may be called for before the last one was seen to end; it ends all the same. */
const cutTo=(c:Cut,goal:Stance,long:number,dt:number)=>{
 let far=0;for(const n of KEYS)far=Math.max(far,Math.abs(goal[n]-c.to[n]));if(far>1e-4){c.from=c.t+dt>=c.long?c.to:{...c.now};c.to=goal;c.t=0;c.long=long;}
 c.t+=dt;const q=Math.min(1,c.t/c.long);for(const n of KEYS)c.now[n]=q>=1?c.to[n]:c.from[n]+(c.to[n]-c.from[n])*q;
};
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),step=(x:number,by:number)=>Math.round(x/by)*by;
const knee=new THREE.Vector3(),pole=new THREE.Vector3(),hold=new THREE.Quaternion(),euler=new THREE.Euler(0,0,0,'YXZ'),joint=new THREE.Vector3();
const TOE=.19,CUT=.10,SNAP=.08;

/** The struck half gets up before the pale one, and wakes before it. */
const UP={black:.12,pale:.42},OPENS={black:.6,pale:.9};
function wish(f:Frame,k:Side,m:Memory,white:boolean,front:boolean,woke:number,landed:number):[Stance,number]{
 const d=side(k),{read}=f;
 const up=white?UP.pale:UP.black;if(read==='stunned')return m.hit<.09?[CURLED(k),.09]:[FOLDED(k),.07];
 if(m.struck<up+.10)return [{...(m.struck<up?FOLDED(k):CURLED(k)),page:0},CUT];
 const wakes=white?OPENS.pale:OPENS.black;
 if(woke<wakes+.3){const p=ASLEEP(k);if(woke>=wakes){const q=swung(k,-.72,0,COVER);return [stance({...q,x:q.x+d*.02,z:q.z-.10,y:-.02,nod:.10,page:1}),.12];}return [woke<.3?p:stance({...p,x:p.x+d*.022}),.12];}
 if(landed>=0){const wide=landed<.08?.1:landed<.16?.2:landed<.25?.3:landed<.40?.15:.012;return [stance({x:d*wide/2,z:white?.035:0,y:-.004,page:1}),SNAP];}
 if(f.beat==='windup'&&f.into>=.25){
  // Both halves open like the doors of a cupboard. There is nothing in it, and then it shuts on itself.
  const q=f.into,doors=q<.41?1:q<.57?2:q<.73?3:4,wide=q<1.2?.5:q<1.3?.35:q<1.4?.2:.05,p=swung(k,doors*.349,.25,0);return [stance({...p,x:p.x+d*(wide/2-.25),y:-.004,page:1}),q<1.2?.10:.07];}
 if(read==='giveup')return [stance({...swung(k,-1.66,0,COVER),z:-.10,y:-.04,nape:.17,nod:.27,page:1,toes:.40}),CUT];
 if(read==='look'){const a=Math.abs(f.lead)<.44?0:Math.sign(f.lead)*.79,angle=d*(white?a:-a),p=swung(k,angle,0,angle>0?-COVER:COVER);return [stance({...p,x:p.x+d*.05,y:-.004,page:1,toes:.35}),.10];}
 const whole=read==='startle'||read==='chase'||read==='trace'||f.beat==='windup'||f.open>.05&&!(f.felt&&read==='suspect');
 if(whole){
  const run=read==='chase'||read==='trace',lean=run?.12:0,q=read==='trace'?null:f.quarry,yaw=q?step(Math.max(-.9,Math.min(.9,Math.atan2(q.x,q.z))),.10):0,down=q?step(Math.max(-.3,Math.min(.5,Math.atan2(1.86-q.y,Math.hypot(q.x,q.z)))),.06):0;
  if(f.near>.10){const shut=f.near>.85,p=swung(k,-.52,0,.140);return [stance({x:shut?p.x+d*.004:d*.18,z:shut?p.z:.02,yaw:p.yaw,y:-.09,nod:down}),.10];}
  const crane=read==='trace'?.24:0;return [stance({x:d*.006,y:run?-.078:-.004,z:white?.060:.025,lean,nape:crane,look:yaw,nod:down-lean-crane}),SNAP];
 }
 // A stride needs a lower hip than a stand; it changes at a cut like everything else.
 const low=f.stride.speed>1?-.040:-.018;
 // Out of register: the half whose foot has just come down stands ahead, the other hangs back on a bent knee.
 const q=f.quarry,out=f.felt&&read==='suspect'&&q&&(q.x>0?1:-1)===d?1:0;
 return [stance({x:d*.020,y:front?low:low-.17,z:front?.13:-.13,look:read==='search'?d*.52:white&&f.e.gaze?step(f.lead,.40):0,out,ahead:out?Math.max(0,Math.cos(Math.atan2(q!.x,q!.z))):0}),CUT];
}

/** Where the ankles have to be this frame, and how the soles lie. */
const SOLES={L:{at:new THREE.Vector3(),roll:0,yaw:0},R:{at:new THREE.Vector3(),roll:0,yaw:0}};
/** The foot: planted in the world while it walks, moved with the page and set down again when the page turns. Returns how
 * far the hip has to come down for the leg to reach it. A foot torn loose in a turn does not throw up
 * its heel at once, and one that has just landed keeps it down, whatever the beat says. */
function sole(f:Frame,k:Side,p:Stance,c:Cut,truth:number){
 const {rig:r,stride:w,dt}=f,d=side(k),foot=w.feet[k==='R'?0:1],{at}=SOLES[k],asked=foot.load&&(c.down+=dt)<.045?0:foot.pitch*(1-p.page),roll=c.roll=foot.load?Math.min(asked,Math.max(0,c.roll)+20*dt):c.roll+Math.max(-14*dt,Math.min(14*dt,asked-c.roll)),ankle=LEG[2][1],b=roll>0?TOE:-.045,sy=Math.sin(p.yaw),cy=Math.cos(p.yaw),st=Math.sin(truth),ct=Math.cos(truth),hx=p.x+d*LEG[0][0]*cy,hz=p.z-d*LEG[0][0]*sy;
 if(!foot.load)c.down=0;
 const left=(t:number)=>Math.max(0,1-t/c.long),lift=(far:number)=>far>.004?.03*Math.sin(Math.PI*left(c.t)):0;
 at.set(foot.x,foot.y+ankle*Math.cos(roll)+b*Math.sin(roll),foot.z+b-b*Math.cos(roll)+ankle*Math.sin(roll));
 if(!foot.load){const room=Math.sqrt(.355-Math.min(.4,Math.abs(at.x)+.045)**2);at.x=Math.max(-.355,Math.min(.355,at.x));at.z=Math.max(-.41,.075-room,Math.min(room-.212,at.z));}
 if(c.to.page>0){joint.set(hx+p.heel*sy,ankle,hz+p.heel*cy).sub(at).multiplyScalar(p.page);c.offX=joint.x*ct+joint.z*st;c.offZ=-joint.x*st+joint.z*ct;c.offYaw=p.yaw*p.page*p.toes;at.y+=joint.y+lift(p.page);}
 // A sole that carries him stays where the page put it until the walk lifts it; when he only stands it steps home with the cut.
 else if(w.speed>.1){const stay=foot.load?1:Math.max(0,1-dt/.03);c.offX*=stay;c.offZ*=stay;c.offYaw*=stay;}
 else{const was=left(c.t-dt),stay=was>0?left(c.t)/was:0;at.y+=lift(Math.hypot(c.offX,c.offZ));c.offX*=stay;c.offZ*=stay;c.offYaw*=stay;}
 at.x+=c.offX*ct-c.offZ*st;at.z+=c.offX*st+c.offZ*ct;SOLES[k].roll=roll;SOLES[k].yaw=c.offYaw;
 const span=r.span('leg'+k)*.995,most=at.y+Math.sqrt(Math.max(.05,span*span-(at.x-hx)**2-(at.z-hz)**2))-LEG[0][1];
 return Math.max(0,p.y-most)*Math.max(p.page,foot.bear);
}
/** Cloth over the leg: how far each leaf has to swing until thigh, knee and shin lie behind it, seen from where it is sewn
 * on. In front it rises a little more than the thigh asks for and falls again over the knee, as a weight of cloth does. */
function drape(r:Rig,k:Side,p:Stance){
 const sy=Math.sin(p.yaw),cy=Math.cos(p.yaw),top=HIPS+p.y-.01,low=r.at('foot'+k,joint),thigh=r.at('thigh'+k,pole);r.at('shin'+k,knee);thigh.lerp(knee,.62);low.lerpVectors(knee,low,Math.max(0,Math.min(1,(knee.y-top+.50)/Math.max(.01,knee.y-low.y))));
 const clear=(v:THREE.Vector3,thick:number,way:number,y=top,z=FRONT[2])=>{const ahead=way*((v.x-p.x)*sy+(v.z-p.z)*cy)-z,below=Math.max(.05,y-v.y);return Math.atan2(ahead,below)+Math.asin(Math.max(-1,Math.min(1,thick/Math.hypot(ahead,below))));},within=(a:number)=>Math.max(0,Math.min(1.42,a));
 const need=within(Math.max(clear(thigh,.004,1),clear(knee,0,1),clear(low,-.018,1))),fore=within(need+Math.min(.10,need*.25)+p.lap*.45),y=top-(FRONT[1]-LAP)*Math.cos(fore),z=FRONT[2]+(FRONT[1]-LAP)*Math.sin(fore);
 hangLeaves(r,k,p,fore,Math.min(fore,within(Math.max(clear(knee,.004,1,y,z),clear(low,-.010,1,y,z))+p.lap*.45)),within(Math.max(clear(thigh,.026,-1),clear(knee,.022,-1),clear(low,.004,-1))));
}

function pose(f:Frame){
 const {rig:r,stride:w,e,dt}=f,pale:Side=r.has('voidL')?'L':'R',truth=e.facing+(e.gaze??0)-f.lead,ahead:Side=w.phase<.5?'R':'L';
 const woke=1.5*(.5-Math.sin(Math.asin(Math.max(-1,Math.min(1,2*f.sleep-1)))/3)),stand=f.stand?.why==='landed'?f.stand:null,landed=stand?(stand.whole-stand.left)/stand.whole*.8:-1;
 let m=MEMORY.get(r);
 // A struck body is not posed again until it may move, and has to go on from where it lies.
 const anew=!m||dt===0||f.t-m.clock>dt+.02&&m.struck>0;
 if(!m||anew){const down=f.read==='stunned'?1:0;m={...(m??{}),struck:9,hit:down,sewn:down,board:f.sleep>=1?1:0,clock:f.t} as Memory;MEMORY.set(r,m);}m.clock=f.t;m.struck=f.read==='stunned'?0:m.struck+dt;m.hit=f.read==='stunned'?m.hit+dt:0;
 const poses={} as Record<Side,Stance>;
 for(const k of SIDES){
  const [goal,long]=wish(f,k,m,k===pale,k===ahead,woke,landed);let c=m[k];if(anew||!c){c=m[k]=fresh(goal);c.held=c.goal=c.turn=e.facing;}else cutTo(c,goal,long,dt);
  // Each half keeps its own heading and snaps to the next one: the leading half at once, the other a cut later.
  const apart=goal.page===0&&Math.abs(goal.x)===.020;if(!apart)c.held=c.goal=c.turn=truth;else if(Math.abs(wrap(e.facing-c.goal))>.10){c.turn=c.held;c.goal=e.facing;c.wait=(k===ahead?0:CUT)+CUT;}
  if(c.wait>0){c.wait-=dt;c.held=c.turn+wrap(c.goal-c.turn)*Math.max(0,Math.min(1,1-c.wait/CUT));}
  poses[k]={...c.now};
 }
 const gap=.11*Math.abs(Math.sin(m.L.held-m.R.held)),sink={} as Record<Side,number>;
 for(const k of SIDES){
  const d=side(k),p=poses[k],own=wrap(m[k].held-truth),sn=Math.sin(own),cs=Math.cos(own),x=p.x+d*gap,z=p.z;p.x=x*cs+z*sn;p.z=-x*sn+z*cs;p.yaw+=own;
  sink[k]=sole(f,k,p,m[k],truth);
 }
 // In register the halves stay level, whichever leg is the short one.
 if(Math.abs(poses.L.y-poses.R.y)<1e-3)sink.L=sink.R=Math.max(sink.L,sink.R);
 for(const k of SIDES){
  const d=side(k),p=poses[k],sy=Math.sin(p.yaw),cy=Math.cos(p.yaw),{at,roll,yaw}=SOLES[k];p.y-=sink[k];bend(r,k,p);r.solve();
  pole.set(d*.10*cy+sy,0,-d*.10*sy+cy);r.reach('leg'+k,at,pole,hold.setFromEuler(euler.set(roll,yaw+d*.06,0)));drape(r,k,p);
 }
 const closing=f.beat==='windup'&&f.into>=.25?f.into:-1,wide=landed>=0?2*Math.abs(poses.L.x):closing<0?0:closing<.41?.05:closing<.57?.14:closing<.73?.29:closing<1.2?.5:closing<1.3?.35:closing<1.4?.2:.05,hollow=r.bone('void'+pale);
 // Shut like a book he shows the corridor his two cuts. The void stands across the joint, or the edge that took the ink would shine there.
 const shut=Math.min(Math.abs(poses.L.yaw),Math.abs(poses.R.yaw))>1.6;m.board=Math.max(0,Math.min(1,m.board+(shut?dt:-dt)/.12));
 if(m.board){hollow.scale.set(.56,.78*m.board,1);hollow.position.y=.435;hollow.position.z=Math.min(poses.L.z+.135*Math.cos(poses.L.yaw),poses.R.z+.135*Math.cos(poses.R.yaw))-.014;}else{const w=wide>.02?1:1e-4;hollow.scale.set(w*wide*2+1e-4,w,w);}
 // The stitches are pulled out of the seam when he is down, and are gone with the first half that rises.
 m.sewn=Math.max(0,Math.min(1,m.sewn+(m.hit>.11?dt:-dt)/.055));r.bone('thread').scale.setScalar(Math.max(1e-4,m.sewn));
 f.presence=closing>=1.2?closing<1.3?.8:closing<1.4?.55:closing<1.5?.3:0:landed>=0?Math.min(1,.3+landed*4):1;
}
