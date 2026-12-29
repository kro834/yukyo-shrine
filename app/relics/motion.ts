import {noteById} from '../lore.ts';
/** Pure numbers, without a scene: size over distance, the torsion pendulum, detail switching, the path of a taken thing, and
 * whose hand a scroll is from. */
export type RelicKind='blue'|'red'|'gold'|'mirror'|'bell'|'ward'|'scroll';
const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x)),smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export const HANG_HEIGHT=.95;
export const SCALE_CAP:Record<RelicKind,number>={blue:3,red:3,bell:3,mirror:2.6,ward:2.6,scroll:2.6,gold:2};
/** Grows with distance, never faster than perspective shrinks it: an object always looks smaller farther away. */
export const relicScale=(kind:RelicKind,distance:number)=>Math.min(SCALE_CAP[kind],Math.max(1.15,(Math.max(.01,distance)/2.2)**.7));
/** 0 near, 1 middle (phones: beads only), 2 far. `now` keeps the choice from flickering at the border. */
export const relicDetail=(kind:RelicKind,distance:number,phone:boolean,now:0|1|2):0|1|2=>{
 if(phone){const bead=kind==='blue'||kind==='red'||kind==='gold';return bead&&distance<(now===1?4.5:4)?1:2;}
 return distance<(now===0?7.5:6.5)?0:2;
};
/** Everything with an outline slowly turns its broad side to whoever comes; only the bell turns freely. */
export const facesVisitor=(kind:RelicKind)=>kind!=='bell';
export const swingAngle=(kind:RelicKind)=>kind==='mirror'||kind==='ward'||kind==='scroll'?.42:.55;
export type Swing={yaw:number;sway:number};
/** `time` is environment time in seconds (stands still in a time stop), `phase` 0-1 from the position, `bearing` = followed yaw towards the visitor, `base` = the bell's own yaw. */
export function relicSwing(kind:RelicKind,time:number,phase:number,distance:number,bearing:number,base:number,reduced=false,out:Swing={yaw:0,sway:0}){
 const calm=(.25+.75*smooth(1.2,3.2,distance))*(reduced?.5:1),turn=6.2831853,face=facesVisitor(kind);
 out.yaw=(face?bearing:base)+calm*(swingAngle(kind)*Math.sin(turn*(time/(kind==='mirror'||kind==='ward'||kind==='scroll'?6.4:5.2)+phase))+.06*Math.sin(turn*(time/2.3+phase*3)));
 out.sway=.035*calm*Math.sin(turn*(time/3.7+phase*1.7));return out;
}
/** Slow follower for `bearing`: time constant 1.2 s, shortest way round. */
export const followBearing=(now:number,target:number,dt:number)=>now+Math.atan2(Math.sin(target-now),Math.cos(target-now))*(1-Math.exp(-dt/1.2));
// ------------------------------------------------------------------------------------------------ the take
export const TAKE={depth:-.34,calm:{part:.09,drawn:.30,seen:.42,away:.62},short:{part:.04,drawn:.16,seen:.16,away:.30},count:{calm:.56,short:.26},dipPx:5} as const;
export type TakeMode='calm'|'short';
export type TakePlan={mode:TakeMode;/** camera space, metres */from:readonly [number,number,number];/** pictures are higher than the thing in them: by how much */room?:number;/** world height of the object when it was touched */size0:number;/** slot centre, CSS px */slot:readonly [number,number];/** picture height in the slot, CSS px */icon:number;w:number;h:number;/** vertical, degrees */fov:number;/** the round keys of a touch screen, which nothing may rise behind */keys?:KeyRim|null};
export type TakePose={x:number;y:number;z:number;size:number;turn:number;done:boolean};
/** Short in danger: sprinting, seen, chased, finale, or another object waiting. */
export const takeMode=(s:{sprinting:boolean;seen:boolean;chased:boolean;finale:boolean;queued:number}):TakeMode=>s.sprinting||s.seen||s.chased||s.finale||s.queued>0?'short':'calm';
/** What the keys under the thumb take up: how high and how far to the left they reach, CSS px. */
export type KeyRim={left:number;top:number};
/** Half the picture, which has air around the thing, and a little distance to the next key. */
const SHOWN_HALF=.6,KEY_GAP=8;
/** Where a found thing is looked at: beside the middle of the picture, on touch clear of the keys: above them on a tall screen,
 * inwards of them on a flat one. */
export function showSpot(w:number,h:number,keys?:KeyRim|null,out={x:0,y:0,size:0}){
 if(w>=h){out.size=Math.min(.20*h,170);out.y=.65*h;out.x=Math.min(.61*w,keys&&keys.left>w/2?keys.left-SHOWN_HALF*out.size-KEY_GAP:w);return out;}
 out.size=.28*w;out.x=.72*w;out.y=Math.min(.50*h,(keys?keys.top:h)-SHOWN_HALF*out.size-KEY_GAP);return out;
}
const spot={x:0,y:0,size:0};
export const restingPose=():TakePose=>({x:0,y:0,z:TAKE.depth,size:0,turn:0,done:false});
/** Camera-space pose at `t` seconds. Allocates nothing; `size` is the wanted world height of the object. */
export function takePose(t:number,p:TakePlan,out:TakePose=restingPose()){
 const k=TAKE[p.mode],Z=TAKE.depth,half=Math.tan(p.fov*Math.PI/360)*-Z,wide=half*p.w/p.h,px=2*half/p.h,s=showSpot(p.w,p.h,p.keys,spot);
 const rx=(s.x/p.w*2-1)*wide,ry=(1-s.y/p.h*2)*half,big=(p.mode==='short'?Math.min(s.size,.12*p.h):s.size)*(p.room??1)*px,small=p.icon*px;
 // Things touched at the feet start no lower than just under the frame, and always on the show side.
 const depth=-p.from[2],fx=p.from[0]/depth,fy=p.from[1]/depth,H=Math.tan(p.fov*Math.PI/360),sx=Math.max(fx,.22*H*p.w/p.h)*depth,sy=Math.max(fy,-1.24*H)*depth;
 out.done=t>=k.away;
 if(t<k.part){const u=t/k.part,e=u*u*(3-2*u);out.x=sx;out.y=sy+.05*e;out.z=p.from[2];out.size=p.size0*(1+.06*e);out.turn=0;return out;}
 if(t<k.drawn){const u=(t-k.part)/(k.drawn-k.part),e=1-(1-u)**3;out.x=sx+(rx-sx)*e;out.y=sy+(ry-sy)*e+.05*(1-e)-.035*Math.sin(Math.PI*u);out.z=p.from[2]+(Z-p.from[2])*e;out.size=p.size0*1.06+(big-p.size0*1.06)*e;out.turn=e;return out;}
 if(t<k.seen){const u=(t-k.drawn)/(k.seen-k.drawn);out.x=rx;out.y=ry;out.z=Z;out.size=big;out.turn=1+.12*u;return out;}
 const u=clamp((t-k.seen)/(k.away-k.seen)),e=u**1.7,left=p.slot[0]<p.w/2,tall=p.h>p.w,mx=((left?tall?.62:.24:.80)*2-1)*wide,my=(1-(tall?(s.y+(p.slot[1]-s.y)*.8)/p.h:.68)*2)*half,tx=(p.slot[0]/p.w*2-1)*wide,ty=(1-p.slot[1]/p.h*2)*half,a=(1-e)*(1-e),b=2*e*(1-e),c=e*e;
 out.x=a*rx+b*mx+c*tx;out.y=a*ry+b*my+c*ty;out.z=Z;out.size=big+(small-big)*(1-(1-u)**1.6);out.turn=1.12-.12*u;return out;
}
/** Frame of the small picture of each thing in the interface: how many metres are as high as the picture, and how high its
 * middle lies. The thing in the hand grows into exactly this picture. */
export const PICTURE:Readonly<Record<RelicKind,readonly [height:number,middle:number]>>={blue:[.224,.014],red:[.236,.013],gold:[.402,.016],mirror:[.375,-.040],bell:[.172,.022],ward:[.318,.010],scroll:[.292,-.012]};
/** Picture poses: rotation (x, y, z) in which an object is shown in the hand and in every icon. */
export const SHOW_POSE:Record<RelicKind,readonly [number,number,number]>={blue:[-.10,.36,-.06],red:[-.10,.34,-.06],gold:[-.08,.32,-.04],mirror:[-.10,-.28,-.42],bell:[.16,.62,.10],ward:[-.08,.26,-.12],scroll:[.34,-.34,.36]};
/** A thrown bell leaves the lower right of the view; the visual offset is gone after .28 s. Camera space, metres. */
export const THROWN={seconds:.28,hand:[.24,-.22,-.30]} as const;
/** How much of that offset is left at `t`. */
export const throwOffset=(t:number)=>1-smooth(0,THROWN.seconds,t);

/** Whose hand wrote it decides the cover: the priests (0), ひより (1), the surveyors (2). */
export const noteCover=(author:string):0|1|2=>author==='ひより'?1:author.startsWith('調査員')?2:0;
/** The scroll as which a found document hangs in the world. */
export const noteRelic=(id:string)=>(['scroll0','scroll1','scroll2'] as const)[noteCover(noteById(id)?.author??'')];
