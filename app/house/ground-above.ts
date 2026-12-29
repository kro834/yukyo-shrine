import * as THREE from 'three';
import {DIR,type Garden} from '../corridor-plans.ts';
import {NY,NX,PX,PZ,NZ} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';
import {cellUnderDeck,crest} from './bridges.ts';
import {edgeFrame} from './frame.ts';
import {Sheet,WET,chance,joined,squaresOf,survey,type Plot} from './ground-plan.ts';
import {raiseFangs} from './yard-cave.ts';
import {OPEN_ABOVE,type Yard} from './yards.ts';
/** What hangs over a garden without a sky. Below a deck its underside; elsewhere the rock of 深淵, the ceiling of the opera
 * with its one pale lamp a court, or the glass roof of the hotel. */
export const CEILING={abyss:8,orchestra:9,ultrareal:6} as const,/** Height of the underside of a deck and of its beams. */DECK=4.5,BEAM=.3;
/** What a ceiling keeps from the highest floor on the rim of its garden: the roof of a bridge fits under it, lumps, ribs and
 * all. Where the floors round one water lie metres apart, the measure from the ground alone would put the rock into the face of
 * whoever stands on the upper one. */
export const CLEARANCE={abyss:5.6,orchestra:4.95,ultrareal:4.55} as const;
const usual=({stage,layout}:Pick<Kit,'stage'|'layout'>,g:Garden)=>(g as Yard).lid??layout.relief.gardens[g.id].ground+(CEILING[stage as keyof typeof CEILING]??DECK);
/** Underside of what hangs over a garden, metres above the storey. */
export const lidOf=(kit:Pick<Kit,'stage'|'layout'>,g:Garden)=>Math.max(usual(kit,g),kit.layout.relief.gardens[g.id].eaves+(CLEARANCE[kit.stage as keyof typeof CLEARANCE]??-Infinity));
const heightOver=(kit:Kit,p:Plot)=>p.deck?DECK:lidOf(kit,p.over);
/** Lumps of the rock that hang into the cave, 0 at the walls would show a slit, so it only ever comes down. */
const lump=(x:number,z:number)=>{const a=Math.sin(x*.31+z*.17)*Math.cos(z*.27-x*.11),b=chance(x,z,11);return .12+.55*(.5+.5*a)+.7*b*b;};
export function* raiseCeilings(kit:Kit):Generator<void>{
  const map=survey(kit.layout),open=bareTops(kit,map),court=firstCourt(kit),plots=[...map.plots.values(),...open.values()].filter(p=>!p.sky);if(!plots.length)return;
  const {stage}=kit,rock=stage==='abyss',over=new Map<string,Plot[]>();for(const p of [...plots,...court]){const k=(p.deck?'d':'c')+Math.round(heightOver(kit,p)*1000),l=over.get(k);if(l)l.push(p);else over.set(k,[p]);}
  const key:MaterialKey=rock?'rock':stage==='ultrareal'?'parallelWindow':'dark';
  for(const list of over.values()){
    const deck=list[0].deck,y=heightOver(kit,list[0]);
    // Heights above a deck are cut by the kit against the height before the lift, so everything here is written from zero.
    kit.level(0);
    if(rock&&!deck){for(const p of list){rocks(kit,p,y);yield;}continue;}
    let n=0;for(const r of [false,true].flatMap(bare=>joined(list.filter(p=>open.has(p.x+','+p.z)===bare).flatMap(p=>[...squaresOf(p,2)]),2))){const s=new Sheet();s.level(r,y,false);s.into(kit,deck?'dark':key,deck?undefined:key==='parallelWindow'?.5:.38);if(++n%10===0)yield;}
    // The roof of a bridge reaches up to where the beams of a deck would hang.
    for(const p of list){if(p.bridge&&deck)continue;if(deck)beams(kit,p);else if(stage==='ultrareal')mullions(kit,p,y);else coffer(kit,p,y);yield;}
  }
  for(const p of plots){kit.level(0);steps(kit,map,open,p,rock);yield;}
  kit.level(0);if(!rock){yield* paleLamps(kit);return;}
  yield* raiseFangs(kit,court,p=>heightOver(kit,p));kit.level(0);
}
/** Two beams a cell carry the deck, with the grain of the boards between them running across. */
function beams(kit:Kit,p:Plot){
  const x=p.x*4,z=p.z*4;for(const s of kit.mobile?[0]:[-1,1])kit.box(x,DECK-BEAM/2,z+s,4,BEAM,.24,'wood',NY|PZ|NZ);
}
function mullions(kit:Kit,p:Plot,y:number){
  const x=p.x*4,z=p.z*4;for(const s of kit.mobile?[-2]:[-2,0]){kit.box(x,y-.06,z+s,4,.12,.07,'steel',NY|PZ|NZ);if(s===-2)kit.box(x+s,y-.05,z,.07,.1,4,'steel',NY|PX|NX);}
}
/** The ceiling of the opera is laid in fields; one sees their edges when somebody lights a match, and not before. The
 * cross ribs are a finger thinner: two undersides in one plane would flicker wherever they cross. */
function coffer(kit:Kit,p:Plot,y:number){const x=p.x*4,z=p.z*4;kit.box(x,y-.09,z-2,4,.18,.2,'wood',NY|PZ|NZ);if(!kit.mobile)kit.box(x-2,y-.08,z,.2,.16,4,'wood',NY|PX|NX);}
/** Rock comes down in lumps; its corners are the same from every cell, so that no light falls between them. */
function rocks(kit:Kit,p:Plot,y:number){
  const n=kit.mobile?1:2,s=new Sheet(),w=4/n,x0=p.x*4-2,z0=p.z*4-2,e=.5,h=(x:number,z:number)=>y-lump(x,z),at:number[]=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const x=x0+i*w,z=z0+j*w,dx=(h(x+e,z)-h(x-e,z))/2/e*.4,dz=(h(x,z+e)-h(x,z-e))/2/e*.4,l=Math.hypot(dx,1,dz);at.push(s.point(x,h(x,z),z,dx/l,-1/l,dz/l));}
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;s.face(at[a],at[a+1],at[a+n+2],at[a+n+1]);}
  s.into(kit,'rock');
}
/** The top of the building on a cell: the hole that it makes in a ceiling is closed above it, and never in front of it. */
const roofOf=({layout}:Kit,x:number,z:number)=>{const s=layout.structures.placed[layout.structures.at(x,z)];return (s.level??0)+s.top+.05;};
/** A bridge that one walks over, and the stepping cells before a mouth, are no buildings: what hangs over the garden round them runs on over
 * them. Otherwise it would be closed towards each of them from its own top up, and two bare walls would hang in the air on either side of the way. */
function bareTops(kit:Kit,map:ReturnType<typeof survey>){
  const {layout}=kit,out=new Map<string,Plot>(),{structures}=layout;if(!structures)return out;
  const cells=structures.placed.flatMap(p=>[...OPEN_ABOVE.has(p.kind)?p.cells.map(c=>[c.x,c.z] as const):[],...p.mouths.flatMap(m=>m.stub)]);
  // From the garden inwards, so that a cell in the middle hangs from its neighbour.
  for(let left=cells.length,n=0;left&&n<8;n++)for(const [x,z] of cells){
    const k=x+','+z;if(out.has(k)||map.at(x,z))continue;let best:Plot|undefined;
    for(const [dx,dz] of DIR){const q=map.at(x+dx,z+dz)??out.get((x+dx)+','+(z+dz));if(q&&(!best||heightOver(kit,q)>heightOver(kit,best)))best=q;}
    if(best){out.set(k,{...best,x,z,bridge:true,deck:cellUnderDeck(x,z)});left--;}
  }
  return out;
}
/** The first court of 深淵 is a building that fills its garden: nobody's ceiling reached over it, and the night began under open sky at the bottom of a cave. */
function firstCourt({layout}:Kit):Plot[]{
  const {structures}=layout,index=structures?.placed.find(p=>p.kind==='court')?.index??-1,own=index<0?undefined:layout.plan.gardens.find(g=>g.cells.some(([x,z])=>structures.at(x,z)===index));if(!own||own.sky)return [];
  return structures.placed[index].cells.map(({x,z})=>({x,z,garden:own,over:own,bridge:false,wet:false,mine:false,level:layout.relief.gardens[own.id].ground,sky:false,deck:cellUnderDeck(x,z)}));
}
// Keep the curtain clear of the building's own inward-facing hood.
const INSET=.015;
/** Where the ceiling next door hangs lower, or there is none at all behind a bridge, an upright face closes the gap. */
function steps(kit:Kit,map:ReturnType<typeof survey>,open:ReadonlyMap<string,Plot>,p:Plot,rock:boolean){
  const {layout}=kit;
  const y=heightOver(kit,p),wall:MaterialKey=rock?'rock':kit.gothic?'parallelVelvet':kit.hotel?'parallelPaint':'dark';
  for(const d of [0,1,2,3] as const){
    const nx=p.x+DIR[d][0],nz=p.z+DIR[d][1],q=map.at(nx,nz)??open.get(nx+','+nz),built=(layout.structures?.at(nx,nz)??-1)>=0,way=open.has(p.x+','+p.z),side=way&&built?'structure':map.side(p,d);let low:number;
    // Behind a stepping cell there may be nothing at all.
    if((way||(layout.structures?.at(p.x,p.z)??-1)>=0)&&!q&&!built){
      // Before the mouth of a bridge one walks through here: the curtain begins where the ceiling of the house ends, never before a face.
      const c=layout.grid.get(nx+','+nz);low=c?crest(layout,nx,nz)+c.h-.05:layout.relief.lift(p.x*4,p.z*4)+3;
    }else
    if(q){low=q.sky?y-.3:heightOver(kit,q);if(low>y-.01)continue;}
    // House walls, galleries and the backs of the mass reach up to the usual height of the ceiling by themselves.
    else if(p.deck)continue;
    else if(!p.bridge&&side!=='structure'){const x=p.x+DIR[d][0],z=p.z+DIR[d][1],own=usual(kit,p.garden),c=layout.grid.get(x+','+z);
      // A house under a deck ends where the deck begins; over it one would look into the open.
      if(cellUnderDeck(x,z))low=DECK-.06;else if(y<own+.02)continue;else low=layout.plan.edges.some(e=>e.x===x&&e.z===z&&e.dir===(d^1))?Math.max(own-.5,crest(layout,x,z)+c!.h-.05):own-.5;}
    else low=side==='structure'?roofOf(kit,p.x+DIR[d][0],p.z+DIR[d][1]):kit.layout.relief.lift(p.x*4,p.z*4)+kit.layout.grid.get(p.x+','+p.z)!.h-.1;
    if(low>y-.02)continue;
    const f=edgeFrame(kit,p.x,p.z,d),s=new Sheet();
    // Around a projecting tower each face must reach the other face's inset. A straight joint needs no overlap.
    const end=(sign:number)=>{
      if(side!=='structure'||q)return sign*2;
      const tx=-f.dz*sign,tz=f.dx*sign,x=nx+tx,z=nz+tz,stub=open.get(x+','+z),next=stub??map.at(x,z);
      if(!next||next.deck||next.sky||next.bridge&&!stub||low>heightOver(kit,next)-.02)return sign*2;
      // An overhang under a deck costs the whole face. Beside a higher lid it would lie on top of the step.
      // In either case turn the last finger of wall back to the actual corner, within this cell.
      const a=p.x+tx,b=p.z+tz,corner=map.at(a,b)??open.get(a+','+b);
      if(cellUnderDeck(a,b)||corner&&heightOver(kit,corner)>Math.min(y,heightOver(kit,next))){
        const edge=f.point(sign*2,2-INSET),tip=f.point(sign*2,2);
        s.upright(...edge,...tip,low,y);s.upright(...tip,...edge,low,y);
        return sign*2;
      }
      return sign*(2+INSET);
    };
    // Only a lumpy lower edge needs the same intermediate samples as the cave ceiling.
    const bent=rock&&q&&!q.deck&&!q.sky,n=bent&&!kit.mobile?2:1;
    for(let i=0;i<n;i++){
      const t1=i?0:end(-1),t2=i+1<n?0:end(1),[x1,z1]=f.point(t1,2-INSET),[x2,z2]=f.point(t2,2-INSET);
      if(bent){
        const h1=low-lump(...f.point(t1,2)),h2=low-lump(...f.point(t2,2)),dx=-f.dx||0,dz=-f.dz||0;
        s.face(s.point(x1,h1,z1,dx,0,dz),s.point(x2,h2,z2,dx,0,dz),s.point(x2,y,z2,dx,0,dz),s.point(x1,y,z1,dx,0,dz));
      }else s.upright(x1,z1,x2,z2,low,y);
      // Past the eaves of a building one sees the curtain on its far side from behind.
      if(side==='structure')s.upright(x2,z2,x1,z1,low,y);
    }
    s.into(kit,wall,kit.gothic?1/.6:kit.hotel?.5:undefined);
  }
}
/** One lamp over the middle of every light well, so pale that the floor below is only just there. In the opera the waters have one too: without it nobody would know that there is water. */
function* paleLamps(kit:Kit):Generator<void>{
  const map=survey(kit.layout);
  for(const g of kit.layout.plan.gardens){
    const well=g.motif==='light',plots=(map.of.get(g.id)??[]).filter(p=>!p.bridge&&!p.deck);if(!plots.length||!well&&!(kit.gothic&&WET.has(g.motif)&&plots.length>=4))continue;
    const mx=plots.reduce((v,p)=>v+p.x,0)/plots.length,mz=plots.reduce((v,p)=>v+p.z,0)/plots.length,many=well?Math.min(3,Math.ceil(plots.length/12)):Math.min(2,Math.ceil(plots.length/24)),left=[...plots].sort((a,b)=>Math.hypot(a.x-mx,a.z-mz)-Math.hypot(b.x-mx,b.z-mz)||a.x-b.x||a.z-b.z),chosen:Plot[]=[];
    for(const p of left){if(chosen.length>=many)break;if(chosen.every(o=>Math.hypot(o.x-p.x,o.z-p.z)>=2.5))chosen.push(p);}
    for(const p of chosen){
      const x=p.x*4,z=p.z*4,y=heightOver(kit,p);kit.level(p.level);const top=y-p.level;
      if(kit.gothic){const n=kit.mobile?8:16;kit.add(new THREE.CylinderGeometry(.62,.7,.12,n,1,true).translate(x,top-.06,z),'steel');kit.add(new THREE.CircleGeometry(.6,n).rotateX(Math.PI/2).translate(x,top-.07,z),'coolLight');}
      kit.fixture(x,top-.4,z,kit.gothic?'#c3d0d6':'#a9bfcc',kit.floor,0,kit.gothic?well?30:20:12);yield;
    }
  }
  kit.level(0);
}
