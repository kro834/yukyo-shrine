import {UNDER_CANVAS,type Garden} from '../corridor-plans.ts';
import {ALL,NY,PY} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import {edgeFrame,type EdgeFrame} from './frame.ts';
import {Sheet} from './ground-plan.ts';

/** 大天幕: the inside of the big top. The four pockets between the alleys are the ring, the eight behind them the seats. No
 * cell of it can be walked: whoever is in the alleys looks over a boarded fence. */
export function* raiseBigTop(kit:Kit):Generator<void>{
  const {plan,relief}=kit.layout,pockets=plan?.gardens.filter(g=>UNDER_CANVAS.has(g.motif))??[];if(!pockets.length)return;
  kit.level(relief.gardens[pockets[0].id].ground);
  for(const g of pockets){earth(kit,g);yield;}
  kit.level(0);
  for(const e of plan.edges)if(UNDER_CANVAS.has(plan.gardens[e.garden].motif)){fence(kit,edgeFrame(kit,e.x,e.z,e.dir),e.garden);yield;}
}
/** Dark trodden earth, as wide as the pocket. */
function earth(kit:Kit,g:Garden){const s=new Sheet();for(const [x,z] of g.cells)s.level({x1:x*4-2,x2:x*4+2,z1:z*4-2,z2:z*4+2},0,true);s.into(kit,'earth');}

/** Panels between their stiles, and how far down the ring side reaches: the ground there lies lower than the walk. */
const PANELS=4,FENCE=1.1,SILL=.5;
/** ピスタ囲い: painted boards up to the hand, closed to the floor on both sides, since one looks at its far side across the ring. */
function fence(kit:Kit,f:EdgeFrame,garden:number){
  const {IN,OUT,LEFT,RIGHT}=f,both=IN|OUT,w=4/PANELS;
  for(let i=0;i<PANELS;i++){
    const t=-2+(i+.5)*w,red=(i+Math.round((f.cx+f.cz)/3))%2===0;
    f.box(t,(FENCE-.08-SILL)/2,2,w,FENCE-.08+SILL,.07,red?'circusPaint':'circusIvoryPaint',both);
    f.box(t-w/2,.5,2,.07,1.02,.12,'circusDark',both|LEFT|RIGHT);
  }
  f.box(0,.09,2,4,.18,.11,'circusDark',both|PY);
  // It stands out over the boards: whoever crouches there has it overhead.
  f.box(0,FENCE-.045,2,4,.09,.2,'circusPaint',both|PY|NY);
  for(const s of [-1,1])if(!kit.layout.plan.edges.some(e=>e.garden===garden&&e.dir===f.dir&&e.x===f.cx-s*f.dz&&e.z===f.cz+s*f.dx))f.box(s*2,.6,2,.17,1.3,.17,'circusDark',ALL&~NY);
}
