import type {Kit} from '../build-kit.ts';
import type {HotelRoom} from '../hotel-layout.ts';
import type {Room} from '../shrine-layout.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../static-batch.ts';
import {turned} from './furniture.ts';
import {DYE,sheet} from './pen.ts';

const EDGE=NX|PX|NZ|PZ;
/** An eight-petal inlay in the reception floor, or the same flower woven into a suite's carpet.
 * Its centre stays empty for the bead. A table here would also cut across every route between doors. */
function flower(kit:Kit,x:number,z:number,cloth:boolean){
  const y=cloth?.018:.014,r=cloth?1.51:1.79,step=Math.PI/4;
  const point=(a:number,t:number):[number,number,number]=>[x+Math.cos(a)*r*t,y,z+Math.sin(a)*r*t];
  type Corner=ReturnType<typeof point>;
  const lay=(rim:boolean,a:Corner,b:Corner,c:Corner,d:Corner)=>{
    const corners=[a,b,c,d] as const;
    sheet(kit,cloth?'hotelRug':rim?'hotelBrass':'hotelGlass',corners,[0,1,0],
      corners.flatMap(([u,,v])=>[(u-x)/.95,.5+(v-z)*.14]),cloth?rim?DYE.ochre:DYE.rose:undefined);
  };
  // Keep the joints and black diamonds of the surrounding tiles outside the compass rose.
  if(!cloth){
    const rim=(i:number):Corner=>{const [u,,v]=point((i+.5)*step,.988);return [u,.010,v];};
    for(let i=7;i>1;i-=2){
      const corners=[rim(0),rim(i),rim(i-1),rim(i-2)] as const;
      sheet(kit,'hotelPorcelain',corners,[0,1,0],corners.flatMap(([u,,v])=>[u,v]));
    }
  }
  for(let i=0;i<8;i++){
    const a=step*i,b=a+step/2;
    lay(false,point(a,.86),point(a-.24,.4),point(a,.17),point(a+.24,.4));
    lay(true,point(b,.67),point(b-.092,.48),point(b,.32),point(b+.092,.48));
    lay(true,point(b-step,1),point(b-step,.975),point(b,.975),point(b,1));
    if(!kit.mobile)lay(false,point(b-step,.95),point(b-step,.91),point(b,.91),point(b,.95));
  }
}
/** A shallow box of frosted panes and a brass grille. The mount reaches the back of a recessed coffer, too. */
function pendant({box,mobile,batch}:Kit,x:number,y:number,z:number,long:boolean){
  const w=long?1.04:.84,d=long?1.82:.96;
  box(x,y+.36,z,.15,.46,.15,'hotelBrass',EDGE);
  box(x,y+.12,z,w+.12,.052,d+.12,'hotelOak',ALL);
  batch.marked=true;
  box(x,y+.047,z,w,.094,d,'hotelLampShade',ALL&~PY);
  batch.marked=false;
  for(const side of [-1,1]){
    box(x+side*(w/2+.013),y+.035,z,.026,.112,d+.052,'hotelBrass',EDGE|NY);
    box(x,y+.035,z+side*(d/2+.013),w,.112,.026,'hotelBrass',NZ|PZ|NY);
    box(x,y-.01,z+side*d*.32,w,.02,.03,'hotelBrass',NZ|PZ|NY);
    if(!mobile)box(x+side*w*.36,y-.012,z,.018,.024,d,'hotelBrass',NX|PX|NY);
  }
  box(x,y-.016,z,.038,.032,d,'hotelBrass',NX|PX|NY);
}
/** Milk glass, a stepped lip and two brass hoops. The larger fitting belongs to the taller entrance. */
function globe({add,box,mobile,batch}:Kit,x:number,y:number,z:number){
  const n=mobile?10:16;
  box(x,y+.60,z,.043,.78,.043,'hotelBrass',EDGE);
  batch.marked=true;
  turned(add,x,y,z,[[.05,0],[.35,.04],[.62,.18],[.62,.33],[.39,.37],[.024,.37]],'hotelLampShade',n);
  batch.marked=false;
  turned(add,x,y,z,[[.615,.16],[.637,.18],[.637,.215]],'hotelBrass',n);
  if(!mobile)turned(add,x,y,z,[[.615,.305],[.633,.305],[.633,.346]],'hotelBrass',n);
  box(x,y,z,.115,.09,.115,'hotelBrass',EDGE|NY);
}
/** The records and service wings have paired strips in metal trays, with no upholstered or gilt fittings. */
function strips({box}:Kit,x:number,y:number,z:number){
  for(const side of [-1,1]){
    box(x+side*.54,y+.2,z,.025,.31,.025,'steel',EDGE);
    box(x,y+.085,z+side*.14,1.64,.068,.19,'steel',ALL);
    box(x,y+.025,z+side*.14,1.49,.056,.082,'coolLight',EDGE|NY);
  }
  box(x,y+.125,z,1.13,.028,.47,'steel',ALL);
}
/** Keep the light inside its own room, clear of walls even at the coarsest texel spacing.
 * There is no wall-light to borrow in the middle of a twelve-metre room. */
export function lightCentre(kit:Kit,r:Room,type:HotelRoom){
  const x=(r.x1+r.x2)*2,z=(r.z1+r.z2)*2,h=r.h;
  const radius=Math.min(6,(r.x2-r.x1+1)*2-1,(r.z2-r.z1+1)*2-1);
  if(radius<5||type==='atrium'||type==='conservatory'||type==='bath'||type==='spa')return;
  if(type==='lobby'||type==='cloak'){
    globe(kit,x,h-.71,z);
    if(type==='lobby')flower(kit,x,z,false);
    kit.pool(x,h-.85,z,radius,'#ffe0ad',2.6);
  }else if(type==='archive'||type==='security'||type==='kitchen'||type==='pantry'||type==='laundry'||type==='linen'){
    strips(kit,x,h-.25,z);
    kit.pool(x,h-.37,z,radius,'#c7e1e0',4.4);
  }else{
    const suite=type==='executive'||type==='lounge'||type==='penthouse'||type==='suite';
    pendant(kit,x,h-.25,z,suite);
    if(suite)flower(kit,x,z,true);
    kit.pool(x,h-.39,z,radius,'#ffdbb2',suite?5.6:3.4);
  }
}
