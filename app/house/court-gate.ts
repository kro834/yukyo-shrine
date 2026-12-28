import {member,limb,mix,slack,strip,type Paint,type V3} from './court-shapes.ts';
import {kerb,floor,type Court} from './court-ground.ts';
import type {Kit} from '../build-kit.ts';
/** The first court: still black water and the great gate in it, the first thing that a visitor sees. */
export const GATE={z:-4,span:2.6,foot:.31,head:.27,tie:4.9,top:7,length:8.2} as const;
/** Almost black, a little paler where the moon falls on it, and wet to a hand above the water. */
const tarred:Paint=(y,up)=>{const wet=Math.min(1,Math.max(0,(y-.25)/.9)),v=(.022+.040*Math.max(0,up))*(.45+.55*wet);return [v*.98,v,v*1.08];};
/** A 明神鳥居 `k` times life size over the point (x, z), its measures counted from `zero`, its posts down to `bed`. */
export function greatGate(kit:Kit,x:number,z:number,zero:number,bed:number,k=1){
  const at=(a:number,b:number,c:number):V3=>[x+a*k,zero+b*k,z+c*k],look=(plank:number)=>({coat:'plank' as const,paint:tarred,plank}),fine=!kit.mobile,put=(g:Parameters<Kit['add']>[0])=>kit.add(g,'outdoorTimber'),{span,tie,top,length}=GATE;
  for(const s of [-1,1]){
    // 転び: the posts lean towards each other, as on every gate of this kind.
    const foot:V3=[x+s*(span+.10)*k,bed,z],head=at(s*(span-.10),top-.86,0),line=fine?[foot,mix(foot,head,.18),mix(foot,head,.6),head]:[foot,head];
    put(limb(line,i=>(GATE.foot+(GATE.head-GATE.foot)*i/(line.length-1))*k*(fine&&!i?1.06:1),fine?12:8,look(s>0?.21:.63)));
    // 藁座, the collar at the foot, and the wedges beside the tie beam.
    if(fine){const ring=at(s*(span+.085),.30,0);put(limb([ring,[ring[0],ring[1]+.34*k,ring[2]],[ring[0]-s*.004,ring[1]+.36*k,ring[2]]],i=>(i<2?.40:.31)*k,12,look(.5)));
      for(const o of [-1,1]){const c=at(s*(span-.05)+o*.33,tie+.18,0);put(member([[c[0]-.05*k,c[1],c[2]],[c[0]+.05*k,c[1],c[2]]],[[-.17*k,-.03*k],[.17*k,-.03*k],[.17*k,.07*k],[-.17*k,.07*k]],look(.8)));}}
  }
  const beam=(half:number,y:number,rise:number,section:readonly (readonly [number,number])[],plank:number,steps:number)=>put(member(Array.from({length:steps+1},(_,i)=>{const t=-1+2*i/steps;return at(half*t,y+rise*Math.pow(Math.abs(t),2.6),0);}),section.map(([a,b])=>[a*k,b*k] as const),look(plank)));
  const flat=(w:number,h:number)=>[[-w/2,0],[w/2,0],[w/2,h],[-w/2,h]] as const,steps=fine?10:6;
  beam(span+.86,tie,0,flat(.24,.36),.12,1);
  beam(length/2-.42,top-.90,.24,flat(.42,.32),.34,steps);
  beam(length/2,top-.60,.30,[[-.27,0],[.27,0],[.34,.20],[0,.36],[-.34,.20]],.72,steps);
  // 額束 with its tablet. Nothing is written on it.
  put(member([at(-.14,tie+.36,0),at(.14,tie+.36,0)],flat(.2,.70),look(.45),false));
  put(member([at(-.36,tie+.28,.17),at(.36,tie+.28,.17)],flat(.07,.86),look(.55)));
}
/** Straw rope between the posts, with folded paper; one of the papers is missing. */
export function sacredRope(kit:Kit,x:number,z:number,y:number,k:number){
  const fine=!kit.mobile,span=(GATE.span-.34)*k,line=slack([x-span,y,z],[x+span,y,z],.62*k,fine?10:6);
  kit.add(limb(line,i=>(.045+.085*Math.sin(i/(line.length-1)*Math.PI))*k,fine?6:4,{coat:'metre'}),'rope');
  for(const t of [.2,.4,.8]){const p=mix(line[Math.floor(t*(line.length-1))],line[Math.ceil(t*(line.length-1))],.5),w=.10*k,h=.22*k;
    kit.add(strip([[p[0],p[1]-.08*k,p[2]+.05],[p[0]+w*.8,p[1]-.08*k-h,p[2]+.08],[p[0]+w*.2,p[1]-.08*k-h*1.7,p[2]+.05],[p[0]+w*1.3,p[1]-.08*k-h*2.7,p[2]+.09]],[w,0,0]),'paper');}
}
export function* firstCourt(court:Court):Generator<void>{
  const {kit,garden,cells}=court,k=kit.stage==='abyss'?.8:1,built=cells.length<garden.cells.length,ground=kit.layout.relief.gardens[garden.id].ground;
  // In エラー 遠見の橋 lies here: its roof would run into the gate, and one thing of true size would give its false depth away.
  if(built&&kit.stage==='error')return;
  // Where the building without a tower stands, the pond is its own and reaches to a hand below the boards.
  if(cells.length){floor(court,'pond',-.15);kerb(court,.36,-.6,.03,'stone');yield;}
  kit.air='garden';greatGate(kit,0,GATE.z,-ground,built?-ground-3.2:-.5,k);yield;
  sacredRope(kit,0,GATE.z,-ground+(GATE.tie-.12)*k,k);kit.air=null;yield;
}
