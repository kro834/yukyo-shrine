import type {Kit} from '../build-kit.ts';
import type {Wall} from '../shrine-layout.ts';
import type {Dir} from '../corridor-plans.ts';
import {ALL,NY} from '../static-batch.ts';
import {underUpperDeck,UNDER_DECK} from '../ground-clearance.ts';
import {edgeFrame} from '../house/frame.ts';
import {lined} from '../house/interior.ts';
import {dirOf,insideOf} from '../house/panels.ts';
import {bayAt,type Bay} from './bays.ts';
import {joiner,type Joiner} from './joiner.ts';
import {sconceBay} from './lamps.ts';
import {arcade,arch,archBay,carcass,flats,laths,low,plaster,velvet} from './quiet-bays.ts';
import {bills,box,bust,cases,cloaks,empty,ladder,organ,ropes,scores,seats,stand} from './special-bays.ts';

/** Bays that cut the wall open and therefore bring it along. */
const CUT=new Set<Bay['kind']>(['bust','cloaks','cases','ladder','stand']);
function dress(j:Joiner,{kind,style,pick}:Bay,h:number){
  switch(kind){
    case 'velvet':velvet(j,h);break;case 'plaster':plaster(j,h);break;case 'arch':archBay(j,h);break;case 'arcade':arcade(j,h);break;case 'flats':flats(j,h,pick);break;case 'laths':laths(j,h,pick);break;
    // The room behind it is lit, and its window is of paper: the stone of it stands black before the light.
    case 'window':carcass(j,style,h,{dado:false});arch(j,h,'washiLit',1.42,.80);break;
    case 'low':low(j,h,style);break;case 'sconce':sconceBay(j,h,style);break;
    case 'bust':bust(j,h,style,pick);break;case 'scores':scores(j,h,style,pick);break;case 'bills':bills(j,h,style,pick);break;case 'cloaks':cloaks(j,h,style,pick);break;case 'box':box(j,h,style,pick);break;case 'cases':cases(j,h,style,pick);break;
    case 'ladder':ladder(j,h,style,pick);break;case 'frame':empty(j,h,style,pick);break;case 'organ':organ(j,h,style);break;case 'ropes':ropes(j,h,style,pick);break;case 'stand':stand(j,h,style,pick);break;case 'seats':seats(j,h,style,pick);
  }
  j.done();
}
/** One bay of the opera with everything on both of its sides. */
export function buildOperaWall(kit:Kit,w:Wall){
  const {layout}=kit,[cx,cz]=insideOf(w),dir=dirOf(-w.insideX,-w.insideZ),inner=bayAt(kit,cx,cz,dir),deck=underUpperDeck(w.x-2,w.x+2,w.z-2,w.z+2),h=deck?Math.min(w.h,UNDER_DECK):w.h;
  if(!inner||!CUT.has(inner.kind)||lined(kit,cx,cz))kit.box(w.x,w.h/2,w.z,w.alongX?4:.3,w.h,w.alongX?.3:4,'concrete',ALL&~NY);
  const props=kit.roomProps;kit.roomProps=true;
  const face=(x:number,z:number,d:Dir,bay:Bay|undefined)=>{
    // Behind a lining nobody will ever see the wall.
    if(!bay||lined(kit,x,z))return;const c=layout.grid.get(x+','+z),j=joiner(edgeFrame(kit,x,z,d),1.85);dress(j,bay,Math.min(h,c?.h??h));
  };
  face(cx,cz,dir,inner);if(w.twoSided){const ox=cx-w.insideX,oz=cz-w.insideZ,d=dirOf(w.insideX,w.insideZ);face(ox,oz,d,bayAt(kit,ox,oz,d));}
  kit.roomProps=props;
}
