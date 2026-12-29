import {DIR,type Dir,type PlanCell} from '../corridor-plans.ts';
import {siteOf,chance,HOUSE,OPEN,UNDER,type Site,type Style} from './site.ts';
import {B,F,L,R,SHOWN,T,U,letters,shell,type P,type Shell} from './shell.ts';
import {type Bay,type Works} from './bays.ts';
import {MINE,SPRING,rough} from './mine.ts';
import {DAM} from './dam.ts';
import {ORE} from './ore.ts';
import {HUT} from './hut.ts';
import type {Kit} from '../build-kit.ts';
import type {Cell} from '../shrine-layout.ts';
import type {MaterialKey} from '../world-materials.ts';

export const WORKS:Readonly<Record<Style,Works>>={mine:MINE,dam:DAM,ore:ORE,hut:HUT};
/** Where walls and ceilings of a room meet, and of a lane between two linings: one stoops there without having to. */
export const CEILING=3.84,LANE=3.24;
/** What lamps shed under each roof: tallow, a bulb behind wire, an enamel shade, paraffin. */
export const GLOW:Readonly<Record<Style,string>>={mine:'#d9ab6c',dam:'#b9c2ae',ore:'#d6c29a',hut:'#dda764'};
const nodes=new WeakMap<object,Set<string>>();
/** A post where a wall ends or turns: no edge of a wall is ever left open. Four cells may ask for the same one; the first of them gets it. */
export function pierAt(kit:Kit,cx:number,cz:number,d:number,e:-1|1,top:number,m:MaterialKey,w=.35){
  let all=nodes.get(kit.batch);if(!all)nodes.set(kit.batch,all=new Set());const [dx,dz]=DIR[d],u=dx*2-dz*2*e,t=dz*2+dx*2*e,low=top<3,k=(cx*4+u)+','+(cz*4+t)+low;if(all.has(k))return;all.add(k);
  const s=shell(kit,cx,cz,0);s.box(m,t,top/2,u,w,top,w,F|B|L|R|(low?T:0));if(m==='wood'&&!low&&!kit.mobile)s.box('concrete',t,.07,u,.36,.14,.36,F|B|L|R|T);s.done();
}
/** What stands in this bay: the letter of the rhythm, and which of the special things if it is one. */
export function choose(site:Site,style:Style,x:number,z:number,d:number,deep:number):{letter:ReturnType<Site['letter']>;special:Works['specials'][number]|null}{
  const letter=site.letter(x,z,d),list=WORKS[style].specials;if(letter!=='special')return {letter,special:null};
  const first=site.pick(x,z,d);for(let i=0;i<list.length;i++){const s=list[(first+i)%list.length];if(s.deep<=deep+.001)return {letter,special:s};}return {letter:'quiet',special:null};
}
/** Room behind a wall, in metres past its plane. */
export const depthOf=(site:Site,x:number,z:number,d:Dir)=>site.lined(x,z)?.50:site.hollow(x,z,d)?.96:0;
/** One side of a cell under a roof. */
export function raiseBay(kit:Kit,x:number,z:number,d:Dir){
  const site=siteOf(kit),side=site.side(x,z,d);if(side!=='lone'&&side!=='wall')return;
  const style=site.style(x,z),works=WORKS[style],s=shell(kit,x,z,d),lane=site.lined(x,z),vault=site.drift(x,z)>=0,top=vault?SPRING.y:lane&&!site.taken(x,z)?LANE:CEILING,deep=depthOf(site,x,z,d);
  const line=(d<2?x*4+DIR[d][0]*2:z*4+DIR[d][1]*2)*.37+d,b:Bay={s,v:chance(kit.seed,x,z,d+5),u:lane?1.48:side==='lone'?2:1.94,near:lane?1.37:1.835,deep,top,vault,l:site.turn(x,z,d,-1),r:site.turn(x,z,d,1),along:d<2?z*4:x*4,line,low:kit.mobile};
  const {letter,special}=choose(site,style,x,z,d,deep);
  if(special)special.make(b);else if(letter==='frame')works.frame(b);else works.quiet(b,letter==='quiet'&&site.beat(x,z,d)%4===3);
  if(lane)jambs(kit,site,b,x,z,d,works.post);
  else for(const [i,t] of [b.l,b.r].entries())if(t!=='on')pierAt(kit,x,z,d,i?1:-1,CEILING,works.post);
  s.done();
}
/** What a door leaves open between its frame and the ceiling. A bare board stood there, black under every lamp, in rock, iron and logs alike. */
export function raiseLintel(kit:Kit,x:number,z:number,d:Dir,from:number){
  const site=siteOf(kit);if(site.at(x,z)!==UNDER&&site.at(x,z)!==HOUSE||site.lined(x,z)&&!site.taken(x,z))return;
  const s=shell(kit,x,z,d);WORKS[site.style(x,z)].over({s,v:chance(kit.seed,x,z,d+5),u:1.94,near:1.835,deep:0,top:CEILING,vault:false,l:'on',r:'on',along:d<2?z*4:x*4,line:(d<2?x*4+DIR[d][0]*2:z*4+DIR[d][1]*2)*.37+d,low:kit.mobile},from);s.done();
}
/** The end of a lining: a post in front of the hollow behind it. */
function jambs(kit:Kit,site:Site,b:Bay,x:number,z:number,d:Dir,m:MaterialKey){
  const rx=-DIR[d][1]||0,rz=DIR[d][0];
  for(const s of [-1,1] as const)if(!site.lined(x+s*rx,z+s*rz)){b.s.box(m,s*1.91,b.top/2,(b.near+2.1)/2,.18,b.top,2.1-b.near,F|(s<0?L:R));}
}
/** Which walls the way of a cell runs between: 0 east and west, 2 south and north, -1 where it opens to the side. */
export const between=(site:Site,x:number,z:number)=>{const closed=(d:number)=>!!site.side(x,z,d)&&site.side(x,z,d)!=='door';return closed(0)&&closed(1)?0:closed(2)&&closed(3)?2:-1;};
/** Floor, roof and lamp of a cell that has a roof. */
export function raiseCell(kit:Kit,c:Cell,lit:boolean){
  const {x,z}=c,site=siteOf(kit),style=site.style(x,z),way=between(site,x,z),s=shell(kit,x,z,way<0?0:way as Dir),vault=site.drift(x,z)>=0,lane=site.lined(x,z)&&!site.taken(x,z);
  s.quad(FLOOR[style],[-2,0,-2],[2,0,-2],[2,0,2],[-2,0,2]);
  // A floor is a piece of its own: with a ceiling of the same rock in one box, nobody could tell where one stands.
  if(FLOOR[style]===LID[style])s.done();
  if(vault)arch(kit,site,s,style,x,z,way as Dir,(c as PlanCell).section!=='rail');else if(lane){const h=LANE-.02;s.quad(LID[style],[-2,h,1.7],[2,h,1.7],[2,h,-1.7],[-2,h,-1.7]);header(site,s,style,x,z,way);}else lid(kit,site,s,style,c,way);
  if(style==='ore'&&!lane&&skylit(site,x,z,way)&&(lit||c.section==='room'&&site.at(x,z)!==HOUSE))s.lamp(0,3.55,0,'#9fb4c6',lit?8:7);
  else if(lit)hangLamp(kit,site,s,style,x,z,way,lane);
  for(let d=0;d<4;d++)if(site.at(x+DIR[d][0],z+DIR[d][1])===OPEN&&site.joined(x,z,d))mouth(kit,site,style,x,z,d);
  s.done();
}
const FLOOR:Readonly<Record<Style,MaterialKey>>={mine:'rock',dam:'concrete',ore:'concrete',hut:'planks'},LID:Readonly<Record<Style,MaterialKey>>={mine:'rock',dam:'concreteWall',ore:'roofMetal',hut:'planks'};
/** Between the low ceiling of a lane and the room before it. */
function header(site:Site,s:Shell,style:Style,x:number,z:number,way:number){
  const rx=way===0?0:-1,rz=way===0?1:0;
  for(const e of [-1,1] as const){if(site.lined(x+e*rx,z+e*rz)&&!site.taken(x+e*rx,z+e*rz))continue;const y0=LANE-.04,t=e*1.995,m=WORKS[style].post;
    if(e>0)s.quad(m,[t,y0,-2],[t,y0,2],[t,CEILING,2],[t,CEILING,-2]);else s.quad(m,[t,y0,2],[t,y0,-2],[t,CEILING,-2],[t,CEILING,2]);}
}
/** The profile of a drift from one spring to the other: wide and flat, as it is blown out of the rock. */
const ARCH:readonly (readonly [u:number,y:number])[]=[[SPRING.u,SPRING.y],[1.66,3.26],[1.02,3.55],[0,3.66],[-1.02,3.55],[-1.66,3.26],[-SPRING.u,SPRING.y]];
function arch(kit:Kit,site:Site,s:Shell,style:Style,x:number,z:number,way:Dir,rail:boolean){
  const mine=style==='mine',n=ARCH.length-1,columns=mine&&!kit.mobile?4:s.climbs?2:mine?2:1,along=way<2?z*4:x*4,sense=way<2?1:-1,rx=way===0?0:-1,rz=way===0?1:0,line=way<2?x:z,p=site.beat(x,z,way)%4;
  const point=(t:number,j:number):P=>{const [u,y]=ARCH[j],k=mine&&j>0&&j<n?.11*rough(along+t*sense,u*1.7,line):0;return [t,y+k*.7,u+k*Math.sign(u)*.6];};
  s.sheet(LID[style],columns,n,(i,j)=>point(-2+i*4/columns,j),undefined,(q,w)=>[(way<2?w[2]:w[0])*(mine?1/2.7:1/2.16),(q[1]-q[2])*(mine?1/2.7:1/2.16)]);
  // Where no vault follows, its end is closed up to the ceiling that begins there.
  for(const e of [-1,1] as const)if(site.drift(x+e*rx,z+e*rz)!==way||site.style(x+e*rx,z+e*rz)!==style){
    const t=e*1.998,ring=[[2.2,SPRING.y-.02],...ARCH.map((_,j)=>[point(t,j)[2],point(t,j)[1]]),[-2.2,SPRING.y-.02]];for(let j=0;j+1<ring.length;j++){const [a,b]=[ring[j],ring[j+1]],q:P[]=[[t,a[1],a[0]],[t,CEILING,a[0]],[t,CEILING,b[0]],[t,b[1],b[0]]];s.quad(LID[style],...((e>0?[q[0],q[1],q[2],q[3]]:[q[3],q[2],q[1],q[0]]) as [P,P,P,P]));}
    if(mine){s.bar('wood',[e*1.86,2.98,-1.98],[e*1.86,2.98,1.98],.14,kit.mobile?5:7);}
    else s.box('concreteWall',e*1.93,3.72,0,.16,.24,4,U|(e>0?L:R));
  }
  if(mine){
    if(p===1){for(const t of [-1,1])s.bar('wood',[t,2.985,-1.96],[t,2.985,1.96],.125,kit.mobile?5:7);for(const u of kit.mobile?[-.6,.6]:[-1.15,-.4,.4,1.15])s.box('planks',0,3.15,u,2.7,.05,.22,F|B|U);}
    // Rails lie flush in the floor of every drift; ore went out on them. The railway round the mountain has its own.
    if(rail)for(const u of [-.31,.31])s.box('steel',0,.012,u,4,.030,.055,F|B|T);if(rail&&!kit.mobile)for(const t of [-1.5,-.5,.5,1.5])s.quad('wood',[t-.09,.006,-.55],[t+.09,.006,-.55],[t+.09,.006,.55],[t-.09,.006,.55],[[.2,.80],[.2,.84],[.6,.84],[.6,.80]]);
  }else if(p===1){
    // The rib of the gallery goes on over the vault, a hand thick.
    const inner=ARCH.map(([u,y])=>[u*.93,y-.13] as const);for(let j=0;j<n;j++){const [a,b]=[inner[j],inner[j+1]],[c,e]=[ARCH[j],ARCH[j+1]];s.quad('concreteWall',[-.31,a[1],a[0]],[.31,a[1],a[0]],[.31,b[1],b[0]],[-.31,b[1],b[0]]);s.quad('concreteWall',[.31,a[1],a[0]],[.31,c[1],c[0]],[.31,e[1],e[0]],[.31,b[1],b[0]]);s.quad('concreteWall',[-.31,c[1],c[0]],[-.31,a[1],a[0]],[-.31,b[1],b[0]],[-.31,e[1],e[0]]);}
  }
}
const down=(s:Shell,m:MaterialKey,y:number,t0=-2,t1=2,u0=-2,u1=2)=>s.quad(m,[t0,y,u1],[t1,y,u1],[t1,y,u0],[t0,y,u0]);
/** Which ends of a duct are closed with a lid: those where the next ceiling does not carry it on. */
const shut=(site:Site,x:number,z:number,way:number)=>{
  const on=(s:number)=>{const nx=x+(way===0?0:-s),nz=z+(way===0?s:0),n=site.cell(nx,nz) as PlanCell|undefined;return n?.section==='low'&&site.style(nx,nz)===site.style(x,z)&&between(site,nx,nz)===way&&!site.lined(nx,nz)&&site.drift(nx,nz)<0;};return (on(-1)?0:1)|(on(1)?0:2);
};
/** Where the roof of the sorting plant has a pane of glass in it. */
const skylit=(site:Site,x:number,z:number,way:number)=>way<0?(((x+z*2)%5)+5)%5===0:site.beat(x,z,way)%8===3;
/** The flat ceiling of rooms and crossings: closed from wall to wall, and carried by something. */
function lid(kit:Kit,site:Site,s:Shell,style:Style,c:Cell,way:number){
  const {x,z}=c,p=way<0?-1:site.beat(x,z,way)%4,beam=way<0?(z&1)===0:p===1,wide=way<0,low=kit.mobile;
  if(style==='mine'){
    s.sheet('rock',2,2,(i,j)=>{const t=-2+i*2,u=2-j*2,[wx,,wz]=s.at([t,0,u]);return [t,3.74+.055*rough(wx*.8,wz*.9,3),u];},undefined,(_,w)=>[w[0]/2.7,w[2]/2.7]);
    if(beam){if(wide)s.box('wood',0,3.58,0,.26,.24,4,L|R|U);else for(const t of [-1,1])s.bar('wood',[t,3.56,-1.96],[t,3.56,1.96],.12,low?5:7);if(!low)for(const u of [-1.5,-.55,.55,1.5])s.box('planks',0,3.70,u,3.6,.05,.24,F|B|U);}
    if(c.section==='low'&&!wide){s.bar('linen',[-2,3.24,.95],[2,3.24,.95],.25,low?6:9,.25,shut(site,x,z,way));if(!low)for(const t of [-1,1])s.bar('steel',[t-.02,3.24,.95],[t+.02,3.24,.95],.262,9);}return;
  }
  if(style==='dam'){
    down(s,'concreteWall',3.80);if(beam){s.box('concreteWall',0,3.62,0,wide?.42:.62,.40,4,L|R|U);if(!wide&&!low)for(const e of [-1,1])s.quad('concreteWall',...((e>0?[[-.31,3.42,1.30],[.31,3.42,1.30],[.31,2.96,1.84],[-.31,2.96,1.84]]:[[.31,3.42,-1.30],[-.31,3.42,-1.30],[-.31,2.96,-1.84],[.31,2.96,-1.84]]).map(q=>q as unknown as P).reverse() as unknown as [P,P,P,P]));}
    if(c.section==='low'&&!wide){for(const [u,r,m] of [[.35,.13,'rust'],[.72,.09,'steel'],[1.02,.13,'rust']] as const)s.bar(m,[-2,3.24,u],[2,3.24,u],r,low?5:8,r,shut(site,x,z,way));s.box('steel',0,3.42,.68,.06,.05,1.1,F|B|U|L|R);}return;
  }
  if(style==='ore'){
    const sky=skylit(site,x,z,way);
    if(sky){
      const w=.72,l=1.25;down(s,'roofMetal',3.80,-2,-l);down(s,'roofMetal',3.80,l,2);down(s,'roofMetal',3.80,-l,l,-2,-w);down(s,'roofMetal',3.80,-l,l,w,2);down(s,'coolLight',3.93,-l,l,-w,w);
      for(const u of [-w,w])s.box('steel',0,3.86,u,l*2,.16,.05,F|B|U);for(const t of [-l,l])s.box('steel',t,3.86,0,.05,.16,w*2,L|R|U);for(const t of [-.42,.42])s.box('steel',t,3.90,0,.04,.05,w*2,L|R|U);s.box('steel',0,3.90,0,l*2,.05,.04,F|B|U);
      // Leaves and soot of many winters lie on the glass.
      s.quad('black',[-l,3.925,w],[.1,3.925,w],[-.35,3.925,.1],[-l,3.925,-.15]);s.quad('black',[.5,3.925,-.1],[l,3.925,.2],[l,3.925,-w],[.3,3.925,-w]);
    }else down(s,'roofMetal',3.80);
    if(!low)for(const u of [-1,1])s.box('steel',0,3.73,u,4,.13,.07,F|B|U);
    if(beam){s.box('steel',0,3.03,0,.12,.09,4,L|R|U);s.box('steel',0,3.72,0,.14,.12,4,L|R|U);for(let i=0;i<4;i++){const a=-2+i,up=i&1;s.bar('steel',[0,up?3.68:3.06,a],[0,up?3.06:3.68,a+1],.035,4);}}
    return;
  }
  down(s,'planks',3.80);if(wide||low){if(beam)s.box('wood',0,3.68,0,.24,.24,4,L|R|U);}else for(const t of p===1?[-1,0,1]:[-1,1])s.bar('wood',[t,3.68,-1.98],[t,3.68,1.98],t?.095:.15,6);
}
/** A lamp hangs at the side, above whatever is worth seeing there: its light runs down the wall and leaves the other one dark. */
function hangLamp(kit:Kit,site:Site,s:Shell,style:Style,x:number,z:number,way:number,lane:boolean){
  const sides=([0,1,2,3] as const).filter(d=>{const q=site.side(x,z,d);return (q==='lone'||q==='wall')&&!site.busy(x,z,d);}),best=sides.find(d=>site.letter(x,z,d)==='special')??sides[(x+z&1)%Math.max(1,sides.length)];
  if(best===undefined){
    const e=chance(kit.seed,x,z,9),t=e&1?1.15:-1.15,u=e&2?1.15:-1.15;s.bar('black',[t,3.12,u],[t,3.78,u],.010,4);fitting(s,style,t,3.02,u);s.lamp(t,2.78,u,GLOW[style]);return;
  }
  const f=best===s.dir?s:shell(kit,x,z,best),near=lane||site.lined(x,z)?1.37:1.835,frame=site.letter(x,z,best)==='frame',t=frame&&style==='mine'?1:0,y=lane?2.96:2.99,u=near-.20;
  f.box('steel',t,y+.16,near-.08,.035,.035,.26+(near<1.5?0:.12),F|L|R|U);fitting(f,style,t,y,u);f.lamp(t,2.80,u-.10,GLOW[style]);if(f!==s)f.done();
}
export function fitting(s:Shell,style:Style,t:number,y:number,u:number){
  const n=s.mobile?5:8;
  if(style==='ore'){s.bar('steel',[t,y+.13,u],[t,y-.02,u],.05,n,.20);s.quad('light',[t-.10,y-.015,u+.10],[t+.10,y-.015,u+.10],[t+.10,y-.015,u-.10],[t-.10,y-.015,u-.10]);s.bar('light',[t,y,u],[t,y-.07,u],.055,5,.03,2);return;}
  if(style==='dam'){s.box('steel',t,y+.02,u+.05,.20,.26,.10,SHOWN|B);s.box('light',t,y,u-.02,.13,.17,.07,F|L|R|U);if(!s.mobile)for(const k of [-.045,.045])s.box('steel',t+k,y,u-.06,.012,.20,.012,F|L|R);return;}
  s.box('light',t,y-.03,u,.095,.15,.095,F|B|L|R);s.bar('steel',[t,y+.05,u],[t,y+.13,u],.10,4,.02);s.box('steel',t,y-.125,u,.125,.04,.125,F|B|L|R|U);
}
/** Where a way leaves the works and comes out under the sky: a lintel, and over it what the place is called. */
function mouth(kit:Kit,site:Site,style:Style,x:number,z:number,d:number){
  const [dx,dz]=DIR[d],s=shell(kit,x+dx,z+dz,(d^1) as Dir),m=style==='mine'?'wood':WORKS[style].post,taken=site.taken(x,z)||site.taken(x+dx,z+dz),y0=taken?3.80:3.34;
  s.box(m,0,(y0+4.04)/2,2.02,4.3,4.04-y0,.42,F|B|U|L|R);
  if(!taken&&style!=='hut'){const text=style==='mine'?'山口':style==='dam'?'水口':'出口';s.box('planks',0,3.68,1.78,1.10,.44,.05,SHOWN);for(let i=0;i<2;i++)letters(s,text[i],-.25+i*.5,3.68,1.748,.38);}
  for(const e of [-1,1] as const)pierAt(kit,x,z,d,e,CEILING,WORKS[style].post);s.done();
}
