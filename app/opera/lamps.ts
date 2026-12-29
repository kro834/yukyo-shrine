import {ALL,NY,PY} from '../static-batch.ts';
import type {Dir} from '../corridor-plans.ts';
import type {Kit} from '../build-kit.ts';
import type {Bench} from '../structures/joinery.ts';
import {edgeFrame} from '../house/frame.ts';
import {turned} from '../house/court-shapes.ts';
import {pointed,rib,type P} from '../gothic-architecture.ts';
import {joiner,type Joiner} from './joiner.ts';
import type {Style} from './bays.ts';
import {CLEAR,RAIL,carcass} from './quiet-bays.ts';

/** Height of the flames on the walls, and how far before the face of the wall their light is counted from. */
const FLAME=2.26,BEFORE=.44;
/** The bay behind a wall lamp: two ribs that carry a small arch, and between them a plate that throws the light back. */
export function sconceBay(j:Joiner,h:number,style:Style){
  const a=.58,foot=style==='foyer'?RAIL+.04:.18,spring=Math.min(h-1.15,2.95),crown=Math.min(h-.46,spring+.95),stone=style==='foyer'?'gold' as const:'stone' as const,half=CLEAR/2;carcass(j,style,h,{dado:style==='foyer'});
  if(style==='foyer'){for(const s of [-1,1])j.pane('circusRed',s<0?-half:a,s<0?-a:half,foot,h-.34,.02);j.pane('circusRed',-a,a,crown,h-.34,.02);j.bar(0,(foot+crown)/2,.012,a*2,crown-foot,'dark');}
  else j.bar(0,.60,.06,CLEAR,.10,'stone',PY|NY);
  const path=pointed(a,spring,crown,j.fine?6:3);
  if(style!=='foyer')for(let k=1;k<path.length;k++){const [ax,ay]=path[k-1],[bx,by]=path[k];j.quad('concrete',[ax,ay,.06],[bx,by,.06],[bx,crown+.02,.06],[ax,crown+.02,.06]);}
  j.put(rib([[-a,foot],...path,[a,foot]] as P[],style==='foyer'?.028:.055,.02,false,true),stone,0,0,style==='foyer'?.05:.09);
  for(const s of [-1,1])j.bar(s*a,spring,.13,style==='foyer'?.12:.20,.10,stone,PY|NY|j.SIDES);
}
/** The lamp itself: a brass shield, two arms, two globes of milk glass. Its light comes from the side, at the height of a hand held up. */
export function hangSconce(kit:Kit,cx:number,cz:number,dir:Dir,power=8){
  const j=joiner(edgeFrame(kit,cx,cz,dir),1.85),n=j.fine?10:6;
  j.put(turned([[.0,.03],[.07,.026],[.12,.008],[.13,0]],n,1).scale(1,1,1.7).rotateX(Math.PI/2),'gold',0,FLAME-.14,.012);
  for(const s of [-1,1]){
    const t=s*.20,o=.19;j.tube([[s*.02,FLAME-.24,.03],[s*.09,FLAME-.33,.13],[t,FLAME-.28,o],[t,FLAME-.15,o]],.014,j.fine?6:4,'gold');
    j.put(turned([[.012,-.16],[.055,-.12],[.060,-.095],[.03,-.085]],n),'gold',t,FLAME,o);
    j.put(turned([[.03,-.09],[.075,-.045],[.088,.01],[.070,.07],[.032,.10],[.030,.125]],n),'light',t,FLAME,o);
  }
  j.done();j.f.fixture(0,FLAME,1.85-BEFORE,undefined,0,power);
}
/** The lamp that hangs in the passages behind the scenes and wherever no wall is free: milk glass between a brass foot and an iron
 * hood. The foot is one piece round its rim, so that no edge of it stands alone against the light. */
export function hangingLamp(b:Bench,y:number,top:number,x=0,z=0,fine=true){
  const n=fine?12:8;
  b.lathe([[0,-.185],[.10,-.18],[.155,-.155],[.158,-.125],[.112,-.112]],y,'gold',n,x,z);b.lathe([[.108,-.125],[.120,0],[.108,.13]],y,'light',n,x,z);b.lathe([[.112,.118],[.185,.125],[.18,.145],[.06,.215],[.02,.23]],y,'dark',n,x,z);
  b.box(x,(y+.22+top)/2,z,.018,top-y-.22,.018,'dark',ALL&~PY&~NY);
}
