import * as THREE from 'three';
import {Sculpt} from './sculpt.ts';
import {Rig} from './rig.ts';
import {Bend,outline} from './bend.ts';
import {Stride,span,type FootHome,type Ground,type Walk} from './stride.ts';
import {figureMaterial,type FigureUniforms} from './skin.ts';
import {enemyRead,type EnemyRead,type Manner} from '../enemy-manner.ts';
import type {Enemy} from '../shrine-gameplay.ts';

export type Beat='windup'|'rush'|'recover';
/** A scripted stand: the being stops for a reason of its own. */
export type Stand={why:'listen'|'heard'|'signal'|'landed'|'stop';left:number;whole:number};
/** What a being may tell its body beyond the plain enemy record. Everything here may be missing. */
export type Being=Enemy&{gaze?:number;stand?:Stand|null;dip?:number;seenLow?:boolean;manner?:Manner|null;trail?:number;/** How often it has swung from one side to the other. */swings?:number;/** It pushes against the ring round the altar. */inRing?:boolean};
/** Everything a pose may depend on. Weights glide between 0 and 1; nothing here knows more than the being does. */
export type Frame={
 rig:Rig;stride:Stride;e:Being;
 /** Simulation clock in seconds; it stands still while time is stopped. */
 t:number;dt:number;
 chase:number;/** 0…1 while it is noticing somebody, before any chase. */alert:number;search:number;stun:number;
 /** 1 asleep. Waking takes 1.5 s from the first movement of the feet to the white, which comes last. */
 sleep:number;
 /** Attack rhythm of kinds that have one, and how far into that beat it is. Null in the startle and while it follows a trace. */
 beat:Beat|null;into:number;
 /** Where it believes the visitor's eyes are, in its own space. Null when it has noticed nobody. */
 quarry:THREE.Vector3|null;
 /** A constant number that differs between two of the same kind. */
 own:number;
 /** What it is doing, and for how many seconds. */
 read:EnemyRead;since:number;
 /** The one opening gesture: 0 folded, 1 fully open. */
 open:number;
 /** Factor on every secondary motion. It dies before anything else happens: stillness is the warning. */
 idle:number;
 /** Heading the body is drawn with. In a sharp turn it is behind `e.facing`, and `lead` cannot tell by how much. */
 yaw:number;
 /** Seconds for which it has been posed. The clock stands still while nobody sees the being, and while it is held stunned. */
 posed:number;
 /** The first picture after nobody saw it, or after a leap of place: whatever a pose remembers is out of date. A gap in `t` alone may also be a stun. */
 fresh:boolean;
 /** Seconds left of the startle, the look round or the giving up. */
 left:number;
 /** It hunts but does not perceive you now. */
 lost:boolean;
 /** Angle by which head, box or mask is ahead of the drawn body. */
 lead:number;
 /** The last metre of a chase, 0…1. */
 near:number;
 /** It noticed by touch, in the dark: where the white does not turn. */
 felt:boolean;
 stand:Stand|null;
 /** Seconds into a dip under the lamps, or -1. */
 dip:number;
 /** 1 while its next or running swing goes to its own left, else -1. */
 side:number;
 /** Seconds until one of the final pair begins, else 0. */
 arrive:number;/** 1 while it pushes against the ring round the altar. */ring:number;
 /** What a pose may write: how much of it is there (the white comes first and goes last), the glow inside open joints, and
  * the share of its paper that has fallen. They are 1, 0 and 0 before every pose. */
 presence:number;ember:number;shed:number;
};
export type Design={
 /** Bones and surfaces, in metres, standing on y=0 and facing +z. `variant` counts beings of one kind, so that no two are twins. */
 build(s:Sculpt,variant:number):void|Generator<void>;
 /** How many variants `build` tells apart. */
 variants?:number;
 /** Limbs and spring chains. */
 joints?(r:Rig):void;
 feet?:readonly FootHome[];walk?:Walk;
 /** Turns bones for this frame. Runs after `rig.rest()` and must end with `rig.solve()` and any `rig.reach(...)`. */
 pose(f:Frame):void;
 /** After the common bend, for what has to hang plumb or be carried level while the back is bent. */
 bent?(f:Frame,share:number):void;
 /** The attack rhythm, for kinds that have one. */
 beat?(e:Enemy):{beat:Beat;into:number}|null;
 /** Share of its turning that the body holds back while the head already goes: 1 leaves it standing as it stood. */
 hold?(f:Frame):number;
 /** Height factors by count, for kinds whose variants bring their own size. */
 heights?:readonly number[];
};
export type Cast={geometry:THREE.BufferGeometry;sculpt:Sculpt;/** Outermost points of every bone, for `Bend`. */outline:Float32Array};
const clamp=(x:number)=>x<0?0:x>1?1:x,smooth=(t:number)=>t*t*(3-2*t),wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** Two of a kind never have the same height; nobody grows, because doorways do not. */
const HEIGHTS=[1,.96,.98,.94,.97,.95];
/** The drawn body follows its heading like something with weight: critically damped, never faster than a person turns. */
const TURN=14,MOST=8,WAKE=1.5,/** Radians a second by which a head gets ahead of its body. */QUICK=12,/** A glow deep in a joint, never a light. */EMBER=.35;
const OPEN:Partial<Record<EnemyRead,number>>={startle:1,chase:1,trace:1,sleep:0,stunned:0,giveup:0},/** The most of its collapse a struck body gets done in a second. */FOLD=11,/** What hangs from a being that stops to listen settles this much faster. */HUSH=3,STILL=new Set<EnemyRead>(['suspect','startle','giveup','sleep','stunned']);
/** One being: a skinned mesh, its skeleton and the state of its motion. */
export class Figure{
 readonly root=new THREE.Group();readonly mesh:THREE.SkinnedMesh;readonly rig:Rig;readonly stride:Stride;readonly uniforms:FigureUniforms;readonly material:THREE.MeshStandardMaterial;readonly size:number;
 private design:Design;private frame:Frame;private aim=new THREE.Vector3();private spot=new THREE.Vector3();private at=new THREE.Vector3();private drawn=false;
 /** Struck while it was bent double. */private caught=false;private yaw=0;private spin=0;private woke=Infinity;private was=0;private fading=false;private bend:Bend;private shadow:THREE.MeshDepthMaterial;private walker={position:{x:0,z:0},floor:0,facing:0,brain:{mode:'patrol'}};private last={x:NaN,z:NaN};
 constructor(name:string,design:Design,cast:Cast,count=0){
  this.design=design;this.root.name=name;const {material,uniforms,shadow}=figureMaterial();this.material=material;this.shadow=shadow;this.uniforms=uniforms;this.fine(cast.sculpt.detail===1);const heights=design.heights??HEIGHTS,size=this.size=heights[count%heights.length];
  this.rig=new Rig(cast.sculpt);design.joints?.(this.rig);this.bend=new Bend(this.rig,cast.outline,!!design.bent);this.stride=new Stride(design.feet??[{x:-.11,z:.02,phase:0},{x:.11,z:.02,phase:.5}],design.walk,size);
  const mesh=this.mesh=new THREE.SkinnedMesh(cast.geometry,material);mesh.name='figure';mesh.castShadow=mesh.receiveShadow=true;mesh.customDepthMaterial=shadow;mesh.frustumCulled=true;for(const b of this.rig.roots)mesh.add(b);mesh.updateMatrixWorld(true);mesh.bind(this.rig.skeleton,new THREE.Matrix4());
  // Limbs and cloth swing beyond the resting shape; a fixed generous sphere never needs recomputing.
  mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1.3,0),2.4);this.root.add(mesh);this.root.scale.setScalar(size);
  // Nobody needs the bones of a being that is not drawn.
  const root=this.root,update=root.updateMatrixWorld.bind(root);root.updateMatrixWorld=(force?:boolean)=>{if(root.visible)update(force);};
  this.frame={rig:this.rig,stride:this.stride,e:null as unknown as Being,t:0,dt:0,chase:0,alert:0,search:0,stun:0,sleep:0,beat:null,into:0,quarry:null,own:0,read:'patrol',since:0,open:0,idle:1,yaw:0,posed:0,fresh:true,left:0,lost:false,lead:0,near:0,felt:false,stand:null,dip:-1,side:1,arrive:0,ring:0,presence:1,ember:0,shed:0};
 }
 /** Whether the finest relief of the surface is drawn. Bodies made for phones do without from the start. */
 fine(on:boolean){this.uniforms.fine.value=on?1:0;}
 /** A see-through copy that shares shape and pose. */
 echo(material:THREE.Material){const m=new THREE.SkinnedMesh(this.mesh.geometry,material);m.name='echo';m.bind(this.rig.skeleton,new THREE.Matrix4());m.boundingSphere=this.mesh.boundingSphere;m.layers.set(1);m.renderOrder=20;m.visible=false;this.root.add(m);return m;}
 private turn(facing:number,dt:number,jumped:boolean){
  if(jumped){this.yaw=facing;this.spin=0;return;}
  // Exact step of a critically damped spring, so a long frame cannot overshoot.
  const off=wrap(this.yaw-facing),v=this.spin+TURN*off,e=Math.exp(-TURN*dt),next=(off+v*dt)*e,most=MOST*dt,step=next-off;
  if(Math.abs(step)>most){this.spin=Math.sign(step)*MOST;this.yaw=wrap(this.yaw+Math.sign(step)*most);}else{this.spin=(v-TURN*(off+v*dt))*e;this.yaw=wrap(this.yaw+step);}
 }
 /** Follows the being's movement. `drawn` false keeps only the footsteps and the clocks, which cost nothing. `bend` 0…1 is how far
  * it has to stoop to pass under something low; the caller eases it. */
 animate(e:Being,time:number,drawn=true,ground?:Ground,bend=0){
  // One number that is none would stay in joints and cloth for the rest of the night: such a picture is left out.
  if(!Number.isFinite(e.position.x+e.position.z+e.facing+e.floor+time+(e.gaze??0)+(e.alert??0)))return;
  const f=this.frame,s=this.stride,w=this.walker,before=f.t,mode=e.brain.mode,moved=!(span(e.position.x-this.last.x,e.position.z-this.last.z)<1.2)||Math.abs(this.walker.floor-e.floor)>.5,first=!this.drawn||moved,step=before&&time/1000>before?Math.min(.1,time/1000-before):0;
  // Struck while it crawls it has nowhere to fold up to: it stays as the blow has found it, and goes on from there.
  this.caught=mode==='stunned'&&!first&&(this.caught||f.read!=='stunned'&&bend>.5);
  const held=first?0:clamp(this.design.hold?.(f)??0);this.turn(this.yaw+wrap(e.facing-this.yaw)*(1-held),step,first);this.last.x=e.position.x;this.last.z=e.position.z;
  w.position.x=e.position.x;w.position.z=e.position.z;w.floor=e.floor;w.facing=this.yaw;w.brain.mode=mode;s.sample(w,time,ground);
  const dt=s.dt;f.e=e;f.dt=dt;f.t=time/1000;f.own=(e.id*.6180339887)%1;
  // Weights that ran on behind a body that is held as it was would let it leap when it is let go.
  const caught=this.caught,ease=(from:number,to:number,rate:number)=>first?to:caught?from:from+(to-from)*(1-Math.exp(-dt*rate)),read=enemyRead(e),alert=e.alert??0;
  if(read!==f.read){f.read=read;f.since=0;}else f.since+=dt;
  /* Whoever is struck folds up at once, but no body starts at full speed. Several bodies read the time since the blow out of this very curve: 26 is theirs as well. */if(!caught)f.stun=mode==='stunned'&&!first?Math.min(f.stun+FOLD*dt,ease(f.stun,1,26)):ease(f.stun,mode==='stunned'?1:0,5);f.chase=ease(f.chase,mode==='chase'?1:0,7);f.alert=ease(f.alert,mode==='patrol'?Math.min(1,alert):0,9);
  f.search=ease(f.search,mode==='patrol'&&(e.searchTime>0||!!e.investigate)?1:0,3);
  if(e.dormant&&!(e.wakeTurn!>0)){f.sleep=ease(f.sleep,1,4);this.woke=0;}else{this.woke+=dt;f.sleep=Math.min(first?1:f.sleep,1-smooth(clamp(this.woke/WAKE)));}
  // Falling attention is as good as none: it has lost what it had half noticed.
  if(Math.abs(alert-this.was)>1e-5)this.fading=alert<this.was;this.was=alert;
  const goal=OPEN[read]??clamp(Math.max((alert-.35)/.65,(e.hunting??0)>0?.4:0));f.open=ease(f.open,goal,read==='stunned'?26:goal>f.open?16:3);
  f.idle=ease(f.idle,STILL.has(read)?0:read==='patrol'?1-smooth(clamp((alert-.2)/.15)):1,20);
  f.left=e.manner?.left??0;f.lost=read==='trace'||read==='suspect'&&this.fading||mode==='chase'&&(e.brain.lostFor??0)>0;f.felt=e.alertSource==='dark';f.stand=e.stand??null;f.dip=e.dip??-1;f.side=(e.id+(e.swings??0))%2?-1:1;f.arrive=e.wakeIn??0;f.ring=ease(f.ring,e.inRing?1:0,4);
  f.yaw=this.yaw;
  // The rules turn a being in one step; a neck takes a moment, however sharp the corner.
  const lead=wrap(e.facing+(e.gaze??0)-this.yaw),far=held?lead:Math.max(-1.2,Math.min(1.2,lead)),most=QUICK*dt;f.lead=caught?f.lead:first||held?far:f.lead+Math.max(-most,Math.min(most,far-f.lead));
  const seen=mode==='chase'?e.brain.lastSeen??null:null,close=seen&&read==='chase'?smooth(clamp((3.6-span(seen.x-e.position.x,seen.z-e.position.z))/2.5)):0;f.near=close>f.near?close:ease(f.near,close,8);
  if(!drawn){this.drawn=false;return;}
  if(first)this.rig.still();this.drawn=true;
  const b=read==='startle'||read==='trace'?null:this.design.beat?.(e)??null;f.beat=b&&(mode==='chase'||(e.riftWindup??0)>0)?b.beat:null;f.into=b?.into??0;
  const known=seen??(alert>=.35?e.suspect??e.investigate:null);
  if(known){const dx=known.x-e.position.x,dz=known.z-e.position.z,sin=Math.sin(this.yaw),cos=Math.cos(this.yaw),k=1/this.size;this.aim.set((dx*cos-dz*sin)*k,(e.seenLow?1:1.6)*k,(dx*sin+dz*cos)*k);if(!f.quarry||first)this.spot.copy(this.aim);else this.spot.lerp(this.aim,1-Math.exp(-dt*6));f.quarry=this.spot;}
  // Whoever was within its reach stays before its eyes for as long as it takes to draw the arm back.
  else if(!caught&&(first||mode!=='patrol'||f.near<.01))f.quarry=null;
  // Struck beings and stopped time hold every joint, hair and hem included.
  if(!first&&(dt===0||caught||mode==='stunned'&&f.stun>.995)){/* A photograph does not turn: what is left of a corner is turned when it gets up. */this.yaw=this.root.rotation.y;if(dt)this.spin=0;return;}
  this.root.position.set(e.position.x,e.floor,e.position.z);this.root.rotation.y=this.yaw;
  // Cloth is worked out in the figure's own measure, in a world shrunk to fit.
  f.fresh=first;f.presence=1;f.ember=f.shed=0;this.rig.rest();this.rig.least=-Infinity;this.rig.most=Infinity;f.posed+=dt;this.design.pose(f);
  if(bend>0&&this.bend.apply(f,Math.min(1,bend),this.size)){this.design.bent?.(f,this.bend.share);this.rig.solve();}
  const u=this.uniforms;u.presence.value=clamp(f.presence);u.ember.value=Math.max(0,Math.min(EMBER,f.ember));u.shed.value=clamp(f.shed);this.mesh.castShadow=u.presence.value>.02;
  this.rig.haste=read==='suspect'||read==='startle'||read==='giveup'?HUSH:1;this.rig.settle(this.at.copy(this.root.position).divideScalar(this.size),this.yaw,dt);
 }
 dispose(){this.material.dispose();this.shadow.dispose();this.rig.skeleton.dispose();}
}
const casts=new WeakMap<Design,Map<string,Cast>>();
/** Shapes are built once per design and variant and shared by every being that has them. */
export function cast(kind:string,design:Design,detail=1,count=0):Cast{const work=castInSlices(kind,design,detail,count);let step;do step=work.next();while(!step.done);return step.value;}
/** The same with a pause every few milliseconds, for a stage that goes on drawing while its beings are made:
 * call `next()` until it is done; its value is what `cast` gives. */
export function* castInSlices(_kind:string,design:Design,detail=1,count=0):Generator<void,Cast>{
 const variant=detail<1?0:count%(design.variants??1),key=detail+':'+variant;let own=casts.get(design);if(!own)casts.set(design,own=new Map());const known=own.get(key);if(known)return known;
 const sculpt=new Sculpt(detail),geometry=yield* sculpt.slices(()=>design.build(sculpt,variant)),ready=own.get(key);
 // Somebody who could not wait has finished the same shape in the meantime.
 if(ready){geometry.dispose();return ready;}
 yield;const made={geometry,sculpt,outline:outline(sculpt,geometry)};own.set(key,made);return made;
}
/** Turns head bones towards a point, shared between neck and head and kept within what a spine allows. */
export function lookAt(f:Frame,target:THREE.Vector3|null,weight:number,bones:readonly {name:string;share:number}[],limit={yaw:1.2,pitch:.7}){
 if(!target||weight<=0)return;const head=f.rig.joint(bones.at(-1)!.name),dx=target.x-head.x,dy=target.y-head.y,dz=target.z-head.z,yaw=Math.max(-limit.yaw,Math.min(limit.yaw,Math.atan2(dx,dz)))*weight,pitch=Math.max(-limit.pitch,Math.min(limit.pitch,-Math.atan2(dy,span(dx,dz))))*weight;
 for(const b of bones){const r=f.rig.bone(b.name).rotation;r.y+=yaw*b.share;r.x+=pitch*b.share;}
}
