import * as THREE from 'three';
import type {Frame} from './figure.ts';
import type {Rig} from './rig.ts';
import type {Sculpt,Vec} from './sculpt.ts';

/** Heights and offsets of a two-legged skeleton. */
export type Stature={hips:number;spine:number;chest:number;neck:number;head:number;/** Forward offsets of chest, neck and head for a stoop. */chestZ?:number;neckZ?:number;headZ?:number;
 shoulder:Vec;elbow:Vec;wrist:Vec;/** Half distance between the hip joints. */stance:number;knee?:number;ankle?:number;kneeZ?:number};
/** Adds the bones hips, spine, chest, neck, head and, for L (+x, the figure's left) and R: arm, fore, hand, thigh, shin, foot. */
export function bipedBones(s:Sculpt,b:Stature){
 const ankle=b.ankle??.085,knee=b.knee??(b.hips-.03+ankle)/2+.02;
 s.bone('hips',null,[0,b.hips,0]);s.bone('spine','hips',[0,b.spine,0]);s.bone('chest','spine',[0,b.chest,b.chestZ??0]);s.bone('neck','chest',[0,b.neck,b.neckZ??0]);s.bone('head','neck',[0,b.head,b.headZ??0]);
 for(const [k,side] of [['L',1],['R',-1]] as const){
  const m=([x,y,z]:Vec):Vec=>[x*side,y,z];s.bone('arm'+k,'chest',m(b.shoulder));s.bone('fore'+k,'arm'+k,m(b.elbow));s.bone('hand'+k,'fore'+k,m(b.wrist));
  s.bone('thigh'+k,'hips',[b.stance*side,b.hips-.03,0]);s.bone('shin'+k,'thigh'+k,[b.stance*side,knee,b.kneeZ??.012]);s.bone('foot'+k,'shin'+k,[b.stance*side,ankle,0]);
 }
}
export function bipedLimbs(r:Rig){for(const k of ['L','R']){r.limb('leg'+k,'thigh'+k,'shin'+k,'foot'+k,[0,0,1]);r.limb('arm'+k,'arm'+k,'fore'+k,'hand'+k,[0,0,-1]);}}
export type Carriage={/** Pelvis drop in metres. */low?:number;/** Rise and fall per step. */bob?:number;/** Sideways weight shift. */sway?:number;/** Pelvis turn with each stride, radians. */twist?:number;/** Forward tilt of the whole trunk from the hips. */lean?:number;/** Which leg takes which footfall, as in `plantFeet`; the pelvis does not answer to an empty one. */order?:readonly string[]};
/** Moves the pelvis over the feet. Call before posing the spine; follow with `rig.solve()` and `plantFeet`. */
export function carry(f:Frame,c:Carriage){
 const h=f.rig.bone('hips'),w=f.stride,rest=f.rig.joint('hips').y;let y=rest-(c.low??0)+(c.bob??0)*w.wave(2,.12);
 // The pelvis never rises beyond what the loaded legs can span.
 const span=f.rig.span('legL')*.995,ankle=f.rig.joint('footL').y,drop=rest-f.rig.joint('thighL').y;for(let i=0;i<w.feet.length;i++){const foot=w.feet[i];if(!foot.bear||c.order?.[i]==='')continue;const flat=Math.sqrt(foot.z*foot.z+foot.x*foot.x*.16),most=drop+ankle+foot.y+Math.max(0,foot.pitch)*.11+Math.sqrt(Math.max(.05,span*span-flat*flat));if(most<y)y+=(most-y)*foot.bear;}
 h.position.y=y;h.position.x=(c.sway??0)*w.wave(1,.02);h.rotation.set((c.lean??0),(c.twist??0)*w.wave(1,.25),-(c.sway??0)*1.4*w.wave(1,.02));
}
const target=new THREE.Vector3(),pole=new THREE.Vector3(),hold=new THREE.Quaternion(),euler=new THREE.Euler(),LEGS:readonly string[]=['R','L'];
/** Puts both feet on their footfalls. `order` maps footfalls to legs, and an empty name is a footfall that is no foot, such
 * as a staff; `toe` is the distance from ankle to ball; `pole` is where the knees point, given for the left leg. */
export function plantFeet(f:Frame,o:{toe?:number;knees?:number;turnout?:number;order?:readonly string[];pole?:Vec}={}){
 const toe=o.toe??.12,ankle=f.rig.joint('footL').y,feet=f.stride.feet;for(let i=0;i<feet.length;i++){const foot=feet[i],k=(o.order??LEGS)[i];if(!k)continue;const side=k==='L'?1:-1,p=foot.pitch,back=p>0?toe:-.045;
  target.set(foot.x,foot.y+ankle*Math.cos(p)+back*Math.sin(p),foot.z+back-back*Math.cos(p)+ankle*Math.sin(p));if(o.pole)pole.set(side*o.pole[0],o.pole[1],o.pole[2]);else pole.set(side*(o.knees??.12),0,1);hold.setFromEuler(euler.set(p,side*(o.turnout??.10),0));f.rig.reach('leg'+k,target,pole,hold);}
}
