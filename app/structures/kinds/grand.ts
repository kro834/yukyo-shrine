import * as THREE from 'three';
import type {Kit} from '../../build-kit.ts';
import type {Cell,Wall} from '../../shrine-layout.ts';
import type {StageId} from '../../stage-profile.ts';
import type {MaterialKey} from '../../world-materials.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../../static-batch.ts';
import {areaLamp} from '../../stage-look.ts';
import {bench,type Bench,type P3} from '../joinery.ts';
import {planLift} from '../lift.ts';
import {frameTop} from '../../house/walls.ts';
import {box,DIR,plan} from '../plan.ts';
import type {MoverPart} from '../movers.ts';
import type {Kind,Placed,Rule,RuleContext,Shape,Skin} from '../types.ts';
import {facing,gone} from './court-hanging.ts';

// 大座敷: an existing room of three by four cells, furnished for somebody four times as tall. A room of six mats, each of them
// 3.9 by 7.8 metres. What tells the scale is what everybody has held in his hand: a bowl, a pillow, the pull of a sliding door,
// the cord of a lamp. The doors of the visitor are the only things of his own size.

/** Inner face of the walls, height of the lintel, of the ceiling, of the eaves and of the ridge. */
const U=5.82,V=7.82,LINTEL=7,CEILING=9.1,EAVE=8.4,RIDGE=13.4;
/** The bed lies between the lines on which people walk from door to door; whoever crosses it wades over a soft mound. */
const BED={u:2,half:1.95,long:4,pitch:.15};
/** The hollow under the turned quilt: a crouched body fits, open to the east and to the south. */
const DEN=[.9,-1.25,3.25,1.5] as const,CLEAR=1.15;
const LAMP={u:-5.25,v:-7.2},TRAY={u:5.13,v:0},FIRE={u:-5.22,v:4},CUSHION={u:-2,v:-4},CORD={u:-2,v:.2},SCREEN={u:2,v:-4.4,w:2.9};
const MOON='#A9BEE0',EMBER='#FF8C4C';
/** Light is kept by storeys, and the second begins halfway up these walls. Every lamp of the room has its image in that border, or
 * the light would end on paper and plaster as if cut with a ruler. Nor may an upper one hang over the bed: over a floor with a height of its
 * own the game counts it to the ground storey. */
const imaged=(y:number)=>2*4.62-y;
/** The full quilt ends just under 1.1 m: from there on the runtime takes a gate for a wall of the house and hides rooms behind it. */
const SOFT=1.095;
/** Its two closed sides are no gates, so they may be as high as the cloth hides: no eye at 2.05 m looks over them at a body
 * crouched anywhere in the hollow. A hand higher than the brim, for the cloth on top cannot be a box. */
const HIDE=1.85;

// ---- Colours -----------------------------------------------------------------------------------------------------------
type Cloth={quilt:MaterialKey;tint:string;sheet:MaterialKey;pale:string;lacquer:MaterialKey;bowl:MaterialKey;cushion:MaterialKey;fire:MaterialKey;pull:MaterialKey;roof:MaterialKey};
const HOUSE:Cloth={quilt:'circusRed',tint:'#6d2026',sheet:'linen',pale:'#8f8570',lacquer:'red',bowl:'pottery',cushion:'parallelGreen',fire:'wood',pull:'gold',roof:'tile'};
/** パラレル furnishes with plastic, the hotel with velvet; the farmhouse of 外縁 is thatched. */
const CLOTHS:Partial<Record<StageId,Cloth>>={
  parallel:{quilt:'candyPink',tint:'#b86a8c',sheet:'linen',pale:'#8f8570',lacquer:'candyYellow',bowl:'candyBlue',cushion:'candyBlue',fire:'candyRed',pull:'candyYellow',roof:'tile'},
  ultrareal:{...HOUSE,lacquer:'wood',cushion:'parallelVelvet'},
  outer:{...HOUSE,roof:'rope'}};
const clothOf=(stage:StageId)=>CLOTHS[stage]??HOUSE;

// ---- What the house has to leave out -------------------------------------------------------------------------------------
/** The walls of the house around a dressed room, from outside only (between two rooms either may have raised the wall): the room has its own inside, and toward the garden
 * its own outside as well. Every other wall comes back as it is; null: not needed at all. */
export function wallBeside(room:Pick<Placed,'cells'>|undefined,w:Wall,grid:{get(key:string):Cell|undefined}):Wall|null{
  if(!room)return w;
  const at=(s:number)=>[Math.round((w.x+w.insideX*2*s)/4),Math.round((w.z+w.insideZ*2*s)/4)] as const,inside=([x,z]:readonly [number,number])=>room.cells.some(c=>c.x===x&&c.z===z);
  if(!inside(at(1)))return w.twoSided&&inside(at(-1))?{...w,twoSided:false}:w;
  const beyond=grid.get(at(-1).join());return beyond?{...w,insideX:-w.insideX,insideZ:-w.insideZ,kind:beyond.kind,h:beyond.h,twoSided:false}:null;
}

// ---- Shell ---------------------------------------------------------------------------------------------------------------
type Bay={/** middle on the wall, in local metres */u:number;v:number;/** outward */nu:number;nv:number;door:boolean;beyond:boolean};
/** The fourteen bays round the room: where one of the house's doors stands, and where a lane runs behind the wall. */
export function baysOf(p:Placed,layout:{doors?:readonly {x:number;z:number}[];grid?:{has(key:string):boolean}}|undefined):Bay[]{
  const out:Bay[]=[];
  for(let i=0;i<3;i++)for(let j=0;j<4;j++)DIR.forEach(([nu,nv])=>{
    if(i+nu>=0&&i+nu<3&&j+nv>=0&&j+nv<4)return;
    const u=(i-1)*4+nu*2,v=(j-1.5)*4+nv*2,at=p.point(u,v),next=p.point(u+nu*2,v+nv*2);
    out.push({u,v,nu,nv,door:layout?.doors?.some(d=>Math.abs(d.x-at.x)<.1&&Math.abs(d.z-at.z)<.1)??false,beyond:layout?.grid?.has(Math.round(next.x/4)+','+Math.round(next.z/4))??false});
  });
  return out;
}
/** A point of a bay: `a` along the wall, `o` metres into the room from the inner face (negative: outward). */
const onBay=(w:Bay,a:number,y:number,o:number):P3=>w.nu?[w.nu*(U-o),y,Math.max(-V,Math.min(V,w.v+a))]:[Math.max(-U,Math.min(U,w.u+a)),y,w.nv*(V-o)];
const sheet=(b:Bench,w:Bay,key:MaterialKey,a0:number,a1:number,y0:number,y1:number,o:number,out=false)=>facing(b,key,[onBay(w,a0,y0,o),onBay(w,a1,y0,o),onBay(w,a1,y1,o),onBay(w,a0,y1,o)],out?[w.nu,0,w.nv]:[-w.nu,0,-w.nv]);
/** A flat stick on the wall: only the faces one can see. */
function stick(b:Bench,w:Bay,key:MaterialKey,a:number,y:number,wide:number,high:number,o:number,deep:number,out=false){
  const p=onBay(w,a,y,o+deep/2*(out?-1:1)),back=w.nu>0?out?NX:PX:w.nu<0?out?PX:NX:w.nv>0?out?NZ:PZ:out?PZ:NZ;
  b.box(p[0],y,p[2],w.nu?deep:wide,high,w.nu?wide:deep,key,ALL&~back);
}
function* walls(b:Bench,bays:readonly Bay[],skin:Skin,cloth:Cloth):Generator<void>{
  const {fine}=skin,leaf=frameTop(skin.stage);
  for(const w of bays){
    const foot=w.door?leaf:0;
    if(w.nu>0){
      // 障子, four of them, seven metres tall. The night garden stands behind the paper.
      sheet(b,w,'planks',-2,2,0,1.25,0);sheet(b,w,'paper',-2,2,1.25,LINTEL,0);
      for(const a of fine?[-1,0,1]:[0])stick(b,w,'dark',a,(1.3+LINTEL)/2,.07,LINTEL-1.3,0,.06);
      for(let k=1;k<(fine?6:4);k++)stick(b,w,'dark',0,1.25+(LINTEL-1.25)*k/(fine?6:4),4,.07,0,.05);
      stick(b,w,'dark',0,1.25,4,.18,0,.1);for(const a of [-1.88,1.88])stick(b,w,'wood',a,LINTEL/2,.24,LINTEL,0,.12);
    }else{
      // 襖: over a door of the house the panel is simply cut, as one saws a flap for a cat.
      sheet(b,w,'paper',-2,2,foot,LINTEL,0);for(const a of [-1.92,1.92])stick(b,w,'dark',a,(foot+LINTEL)/2,.16,LINTEL-foot,0,.08);
      stick(b,w,'dark',0,foot+.08,4,.16,0,.08);
      // 引手 at the height of a hand: four metres.
      const s=(Math.round((w.nu?w.v:w.u)/4+4)&1)?1:-1;stick(b,w,cloth.pull,s*1.45,4,fine?.42:.5,.42,0,.05);if(fine)stick(b,w,'black',s*1.45,4,.26,.26,.05,.012);
    }
    stick(b,w,'wood',0,LINTEL+.17,4,.36,0,.2);sheet(b,w,'plaster',-2,2,LINTEL+.35,CEILING,0);if(fine)stick(b,w,'wood',0,CEILING-.12,4,.24,0,.14);
    if(bays.indexOf(w)===7){b.done();yield;}
  }
  // Four posts; the one in the corner of the lamp stands behind it.
  for(const u of [-U+.14,U-.14])for(const v of [-V+.14,V-.14])for(const [y0,y1] of [[0,4.8],[4.8,CEILING]])b.box(u,(y0+y1)/2,v,.34,y1-y0,.34,'wood',ALL&~(PY|NY));
  b.done();yield;
}
/** One sheet of woven straw. The kit lays stone wherever the concert house asks for mats; this room was furnished elsewhere, so there
 * its mats go into the batch by themselves, with the grain at the size every other place shows it. */
function straw(b:Bench,kit:Kit,p:[P3,P3,P3,P3]){
  if(!kit.gothic){facing(b,'tatami',p,[0,1,0]);return;}
  const q=p.map(b.at),up=(q[1][2]-q[0][2])*(q[2][0]-q[0][0])-(q[1][0]-q[0][0])*(q[2][2]-q[0][2])>0,g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(q.flat(),3));g.setAttribute('normal',new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0],3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(p.flatMap(c=>[(c[2]-p[0][2])/2.2,(c[0]-p[0][0])/2.2]),2));g.setIndex(up?[0,1,2,0,2,3]:[0,2,1,0,3,2]);
  kit.batch.geometry('tatami',g);g.dispose();
}
function floorAndCeiling(b:Bench,kit:Kit,skin:Skin){
  // Six mats: drawn as sheets, because a box of this material is laid out in mats of the ordinary size. They touch: with a slit of
  // two centimetres between them the seams broke into white dashes from across the room.
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){const u=(i-1)*3.94,v=(j-.5)*7.9,h=3.94/2,sheet=(x0:number,x1:number,y:number):[P3,P3,P3,P3]=>[[x0,y,v-3.95],[x1,y,v-3.95],[x1,y,v+3.95],[x0,y,v+3.95]];
    straw(b,kit,sheet(u-h,u+h,.004));for(const s of [-1,1])facing(b,'tatamiTrim',sheet(u+s*h-(s>0?.2:0),u+s*h+(s>0?0:.2),.012),[0,1,0]);}
  facing(b,'planks',[[-U,CEILING,-V],[U,CEILING,-V],[U,CEILING,V],[-U,CEILING,V]],[0,-1,0]);
  for(let k=1;k<(skin.fine?7:3);k++){const v=-V+2*V*k/(skin.fine?7:3);b.beam([-U,CEILING-.09,v],[U,CEILING-.09,v],.16,.18,'dark',false,false);}
}

// ---- Outside -------------------------------------------------------------------------------------------------------------
/** Everything over the roofs of the lanes, and the whole front toward the garden. */
function* outside(b:Bench,bays:readonly Bay[],skin:Skin,cloth:Cloth):Generator<void>{
  const {fine}=skin,far=skin.stage==='outer';
  for(const w of bays){
    const front=w.nu>0,foot=w.door?frameTop(skin.stage):w.beyond?3.3:0,skinned=-.2;
    if(front){sheet(b,w,'dark',-2,2,0,1.25,skinned,true);sheet(b,w,'washiLit',-2,2,1.25,LINTEL,skinned,true);sheet(b,w,'plaster',-2,2,LINTEL,EAVE,skinned,true);
      for(const a of fine?[-1,0,1]:[0])stick(b,w,'dark',a,(1.3+LINTEL)/2,.08,LINTEL-1.3,skinned,.06,true);for(let k=1;k<(fine?6:4);k++)stick(b,w,'dark',0,1.25+(LINTEL-1.25)*k/(fine?6:4),4,.08,skinned,.05,true);
      stick(b,w,'dark',0,LINTEL+.1,4,.3,skinned,.14,true);stick(b,w,'dark',2,LINTEL/2,.34,LINTEL,skinned,.16,true);}
    // A wall down to the ground comes in two storeys: no piece may be longer than eight metres, upright ones neither.
    else{for(const [y0,y1] of foot?[[foot,EAVE]]:[[0,4.4],[4.4,EAVE]]){sheet(b,w,far?'planks':'plaster',-2.2,2.2,y0,y1,skinned,true);stick(b,w,'dark',2,(y0+y1)/2,.3,y1-y0,skinned,.1,true);}if(fine)stick(b,w,'dark',0,LINTEL,4,.26,skinned,.1,true);}
  }
  b.done();yield;
  // 寄棟: a hipped roof, steep and concave. Thatch is thick at the eave and has no gutter.
  const eu=U+1.5,ev=V+1.5,ridge=4.2,thick=far?.75:.3,rows=fine?4:2,cols=fine?4:3;
  const profile=(t:number)=>EAVE+(RIDGE-EAVE)*(t-(far?.02:.05)*4*t*(1-t));
  const at=(s:number,f:number,t:number,long:boolean):P3=>long?[s*eu*(1-t),profile(t),f*(ev+(ridge-ev)*t)]:[f*eu*(1-t),profile(t),s*(ev+(ridge-ev)*t)];
  for(const long of [true,false])for(const s of [-1,1]){
    const n:P3=long?[s,1,0]:[0,1,s];
    for(let r=0;r<rows;r++)for(let k=0;k<cols;k++){const t0=r/rows,t1=(r+1)/rows,f0=-1+2*k/cols,f1=-1+2*(k+1)/cols;facing(b,cloth.roof,[at(s,f0,t0,long),at(s,f1,t0,long),at(s,f1,t1,long),at(s,f0,t1,long)],n);}
    for(let k=0;k<3;k++){const a=at(s,k*2/3-1,0,long),c=at(s,k*2/3-1/3,0,long),d:P3=[a[0],a[1]-thick,a[2]],e:P3=[c[0],c[1]-thick,c[2]];facing(b,far?'rope':'dark',[a,c,e,d],long?[s,0,0]:[0,0,s]);
      const i=(p:P3):P3=>long?[s*(U+.1),EAVE-.02,p[2]*V/ev]:[p[0]*U/eu,EAVE-.02,s*(V+.1)];facing(b,'dark',[d,e,i(e),i(d)],[0,-1,0]);}
  }
  b.beam([0,RIDGE+.05,-ridge-.3],[0,RIDGE+.05,ridge+.3],.9,.5,far?'rope':'dark');
  if(far)for(let k=0;k<(fine?6:3);k++){const v=-ridge+.4+(2*ridge-.8)*k/(fine?5:2);for(const s of [-1,1])b.beam([s*1.25,RIDGE-1,v],[-s*.35,RIDGE+.95,v],.2,.2,'wood');}
  else{b.beam([0,RIDGE+.38,-ridge],[0,RIDGE+.38,ridge],.5,.2,'dark');for(const s of [-1,1])b.box(0,RIDGE+.42,s*(ridge+.3),1,1,.22,'dark');if(fine)for(const su of [-1,1])for(const sv of [-1,1])for(let r=0;r<rows;r++){const p=(t:number):P3=>[su*eu*(1-t),profile(t)+.1,sv*(ev+(ridge-ev)*t)];b.beam(p(r/rows),p((r+1)/rows),.34,.26,'dark',r===0);}}
  // Rafters only where the garden looks up at them.
  if(fine)for(let k=0;k<=12;k++){const v=-V+2*V*k/12;b.beam([U+.2,EAVE-.12,v],[eu-.1,EAVE-thick-.08,v],.16,.18,'wood',true,false);}
  b.done();yield;
}
/** 遠い家: a veranda at the height of a brow, a stone to step up to it, and sandals a metre long, toes outward. */
function veranda(b:Bench,skin:Skin){
  const {fine}=skin,top=1.7,u0=U+.24,u1=U+1.9,n=fine?6:2;
  for(let k=0;k<n;k++){const a=u0+(u1-u0)*k/n,c=u0+(u1-u0)*(k+1)/n-.03;for(const s of [-1,1])facing(b,'planks',[[a,top,0],[c,top,0],[c,top,s*(V+.05)],[a,top,s*(V+.05)]],[0,1,0]);}
  b.beam([u1,top-.2,-V-.05],[u1,top-.2,V+.05],.16,.4,'wood');for(const v of [-7.6,-3.8,0,3.8,7.6]){b.box(u1-.12,(top-.4)/2,v,.42,top-.4,.42,'wood',ALL&~(PY|NY));b.box(u1-.12,.08,v,.8,.2,.8,'rock',ALL&~NY);b.beam([u1-.05,top,v],[u1-.05,EAVE-.5,v],.34,.34,'wood',false);}
  facing(b,'black',[[u0+.3,0,-V],[u0+.3,0,V],[u0+.3,top,V],[u0+.3,top,-V]],[1,0,0]);
  const at=u1+.85;b.box(at,.4,1.9,1.5,.8,2.9,'rock',ALL&~NY);
  for(const v of [1.35,2.35]){
    // A sole, a heel, the thong in a V.
    b.box(at+.05,.87,v,1.04,.12,.46,'rope');if(fine)b.box(at-.42,.86,v,.1,.14,.5,'black');
    for(const s of [-1,1])b.beam([at-.05,.96,v+s*.2],[at+.34,1.06,v],.06,.06,'candyRed');b.box(at+.35,1,v,.05,.14,.05,'candyRed',ALL&~NY);}
}

// ---- Furniture -------------------------------------------------------------------------------------------------------------
const MOUND:Record<string,Shape>=Object.fromEntries([1,2].flatMap(j=>[1,2].map(i=>[i+','+j,{k:'hip',eave:0,pitch:BED.pitch,half:2,cx:BED.u,cz:j===1?-2:2}])));
/** The upper half of the quilt, thrown back as by an arm and never fallen: stiff, padded, open to the east and the south.
 * Its cross sections, from the floor in the west and in the north up to the brim. */
const WEST=[[.36,0],[.47,.72],[.72,1.27],[1.1,1.52],[1.8,1.62],[2.6,1.57],[3.32,1.5]] as const,NORTH=[[-1.63,0],[-1.55,.7],[-1.38,1.28],[-1.02,1.53],[-.4,1.62],[.4,1.58],[1.1,1.64],[1.62,1.55]] as const,PAD=.24;
function den(b:Bench,fine:boolean,cloth:Cloth){
  // Its cover is a white frame with a coloured field, as every quilt in the country has one: at once it is bedding and not a tent.
  const thin=<T>(list:readonly T[])=>fine?list:list.filter((_,i)=>i!==4&&i!==(list===WEST as unknown?3:6)),us=thin(WEST),vs=thin(NORTH),n=us.length-1,m=vs.length-1;
  const over=(a:number,c:number):P3=>{const y=Math.min(us[a][1],vs[c][1]);return [us[a][0],y+(y>1?.05*((a+c)&1):0),vs[c][0]];},under=(a:number,c:number):P3=>{const [u,y,v]=over(a,c);return [a<3?u+PAD:u,Math.max(0,y-PAD),c<3?v+PAD:v];};
  for(let a=0;a<n;a++)for(let c=0;c<m;c++){const out:P3=[a<3?-1:0,1,c<3?-1:0];facing(b,a===n-1||c===m-1?cloth.sheet:cloth.quilt,[over(a,c),over(a+1,c),over(a+1,c+1),over(a,c+1)],out);facing(b,cloth.sheet,[under(a,c),under(a+1,c),under(a+1,c+1),under(a,c+1)],[-out[0],-1,-out[2]]);}
  for(let c=0;c<m;c++)facing(b,cloth.sheet,[over(n,c),over(n,c+1),under(n,c+1),under(n,c)],[1,0,0]);for(let a=0;a<n;a++)facing(b,cloth.sheet,[over(a,m),over(a+1,m),under(a+1,m),under(a,m)],[0,0,1]);
}
function* bed(b:Bench,p:Placed,skin:Skin,cloth:Cloth):Generator<void>{
  const {fine}=skin,lift=planLift(p.plan),ground=(u:number,v:number)=>lift(u,v)??0,{u,half,long}=BED;
  /** Cloth over the mound; `puff` is what the filling adds between two seams, `hem` how thick its northern edge is. */
  const spread=(key:MaterialKey,v0:number,v1:number,over:number,puff:number,nu:number,nv:number,hem=.012,frame=key)=>{
    const y=(a:number,c:number)=>{const e=Math.min(a,nu-a,1)*Math.min(c,nv-c,1);return ground(u-half+2*half*a/nu,v0+(v1-v0)*c/nv)+(e>0?over+puff*((a+c)&1):c?.012:hem);},at=(a:number,c:number):P3=>[u-half+2*half*a/nu,y(a,c),v0+(v1-v0)*c/nv];
    for(let a=0;a<nu;a++)for(let c=0;c<nv;c++)facing(b,a%(nu-1)===0||c===nv-1?frame:key,[at(a,c),at(a+1,c),at(a+1,c+1),at(a,c+1)],[0,1,0]);
    // とじ糸: where two seams meet, a knot of thread as long as a hand holds the filling.
    if(fine&&puff)for(let a=2;a<nu-1;a+=2)for(let c=1;c<nv-1;c++)if((a+c)%2===0||puff<.05){const q=at(a,c);for(const s of [-1,1])b.beam([q[0]-.09,q[1]+.012,q[2]-.07*s],[q[0]+.09,q[1]+.012,q[2]+.07*s],.02,.02,cloth.sheet,false);}
  };
  // It ends just under the hem of the quilt: on a coarse mesh the two would cut through each other on top of the mound.
  spread(cloth.sheet,-long,1.72,.035,0,fine?6:4,fine?8:4);b.done();yield;
  // The foot of the quilt lies as it was left; its upper half is thrown back over the hollow.
  spread(cloth.quilt,1.62,long+.1,.07,.07,fine?9:4,fine?6:3,.05,cloth.sheet);
  den(b,fine,cloth);
  // Pillow: the ends stay, the middle is a moving part.
  // It tapers toward them, as anything stuffed and sewn up does.
  for(const s of [-1,1]){
    const ring=(x:number,h:number,d:number):[P3,P3,P3,P3]=>[[u+s*x,.44-h,-3.3-d],[u+s*x,.44+h,-3.3-d],[u+s*x,.44+h,-3.3+d],[u+s*x,.44-h,-3.3+d]],rings=[ring(.47,.21,.475),ring(.8,.19,.45),ring(1.02,.10,.33)];
    for(let k=0;k<2;k++){const [i,o]=[rings[k],rings[k+1]],key=k?cloth.quilt:cloth.sheet;for(const [e,g,out] of [[0,1,[0,0,-1]],[1,2,[0,1,0]],[2,3,[0,0,1]]] as [number,number,P3][])facing(b,key,[i[e],i[g],o[g],o[e]],out);}
    facing(b,cloth.sheet,rings[0],[-s,0,0]);facing(b,cloth.quilt,rings[2],[s,0,0]);}
  // 枕屏風 in two folds; a head board in the hotel. Behind it one is not seen from the northern door.
  const {v,w}=SCREEN,hotel=skin.stage==='ultrareal',high=hotel?2.6:2.3;
  for(const s of [-1,1]){const a:P3=[u,0,v+(hotel?0:.1)],c:P3=[u+s*w/2,0,v-(hotel?0:.1)];b.panel(a,c,high,high,.09,'paper');
    for(const y of [.1,high-.05])b.beam([a[0],y,a[2]],[c[0],y,c[2]],.14,.12,'wood');b.box(c[0],high/2,c[2],.12,high,.14,'wood');}
  b.box(u,high/2,v+(hotel?0:.1),.1,high,.14,'wood');b.done();yield;
}
function* things(b:Bench,skin:Skin,cloth:Cloth):Generator<void>{
  const {fine}=skin,color=areaLamp(skin.stage,'zashiki');
  // 行灯: the lamp of the bed, taller than you.
  {const {u,v}=LAMP,w=.98;b.box(u,1.75,v,w,2.5,w,'light',ALL&~(PY|NY));for(const [y,h,g] of [[.09,.18,1.1],[.46,.1,1.06],[3.02,.1,1.06]])b.box(u,y,v,g,h,g,'dark');
    for(const s of [-1,1])for(const t of [-1,1])b.box(u+s*.5,1.6,v+t*.5,.09,3.2,.09,'dark');if(fine)for(const y of [1.3,2.1])b.box(u,y,v,1.03,.05,1.03,'dark');
    b.fixture(u+.62,2.95,v+.62,color,12,'grand');b.fixture(u+.62,imaged(2.95),v+.62,color,11,'grand-high');}
  // What comes through seven metres of paper is colder than any lamp, and it does not go out with the second bell.
  for(const v of [-4.1,4.1]){b.fixture(U-1.1,2.8,v,MOON,6);b.fixture(U-1.1,imaged(2.8),v,MOON,6);}
  // The embers shine out over the front edge of their box: straight above it their image would paint a red spot under the ceiling.
  for(const y of [1.35,imaged(1.35)])b.fixture(FIRE.u+.75,y,FIRE.v,EMBER,2.4);
  // 膳: supper, served to somebody who has not come yet. Legs, tray, rim.
  {const {u,v}=TRAY,t=.45;b.box(u,t-.05,v,1.2,.07,1.2,cloth.lacquer);for(const s of [-1,1]){b.box(u+s*.45,.18,v,.08,.36,1,cloth.lacquer,ALL&~(PY|NY));b.box(u+s*.575,t+.02,v,.05,.09,1.2,cloth.lacquer);b.box(u,t+.02,v+s*.575,1.1,.09,.05,cloth.lacquer);}
    const bowl=(x:number,z:number,r:number,h:number,key:MaterialKey)=>b.lathe([[r*.46,0],[r*.46,h*.14],[r*.86,h*.5],[r,h],[r*.93,h],[r*.78,h*.55],[0,h*.5]],t-.01,key,fine?16:7,x,z);
    bowl(u-.26,v-.24,.29,.33,cloth.bowl);bowl(u-.24,v+.3,.24,.25,'black');b.box(u+.22,t+.01,v-.05,.42,.04,.3,cloth.bowl,ALL&~NY);
    for(const s of [0,.05])b.beam([u+.44+s,t+.045,v-.5],[u+.44+s*.4,t+.045,v+.5],.03,.03,'candyRed');}
  b.done();yield;
  // 火鉢 with a kettle one could bathe in.
  {const {u,v}=FIRE;for(const s of [-1,1]){b.box(u+s*.5,.56,v,.1,1.12,1.8,cloth.fire,ALL&~NY);b.box(u,.56,v+s*.85,.9,1.12,.1,cloth.fire,ALL&~NY);}b.box(u,.9,v,.92,.04,1.62,'pavement',PY);
    if(fine)for(let k=0;k<5;k++)b.box(u-.18+(k%3)*.17,.95,v-.42+(k>>1)*.14,.15,.09,.12,k%2?'black':'candyRed',ALL&~NY);
    b.lathe([[.2,0],[.38,.12],[.42,.3],[.34,.5],[.14,.58],[.14,.63],[.05,.66],[.06,.74],[0,.76]],1.02,'steel',fine?14:6,u,v+.28);b.beam([u,1.34,v-.1],[u,1.58,v-.36],.1,.1,'steel');
    b.beam([u,1.45,v-.1],[u,2,v+.05],.05,.05,'steel');b.beam([u,2,v+.05],[u,2,v+.5],.05,.05,'steel');b.beam([u,2,v+.5],[u,1.45,v+.66],.05,.05,'steel');}
  // 座布団, a hand high, with a tuft in the middle.
  {const {u,v}=CUSHION,r=1.02,m:P3=[u,.22,v];for(let k=0;k<4;k++){const [a,c]=[k,k+1].map(n=>{const s=[[-1,-1],[1,-1],[1,1],[-1,1]][n%4];return [u+s[0]*r,.1,v+s[1]*r] as P3;}),out:P3=[(a[0]+c[0])/2-u,0,(a[2]+c[2])/2-v],top=(q:P3):P3=>[u+(q[0]-u)*.86,.3,v+(q[2]-v)*.86],low=(q:P3):P3=>[u+(q[0]-u)*.9,0,v+(q[2]-v)*.9];
      facing(b,cloth.cushion,[low(a),low(c),c,a],out);facing(b,cloth.cushion,[a,c,top(c),top(a)],[out[0],1,out[2]]);facing(b,cloth.cushion,[top(a),top(c),m,m],[0,1,0]);}for(const s of [-1,1])b.beam([u-.15,.235,v-.15*s],[u+.15,.235,v+.15*s],.03,.02,cloth.sheet,false);}
  // The lamp of the ceiling is out. Its cord hangs where a hand would find it in the dark: a hand four times as high as yours.
  {const {u,v}=CORD,y=2.15;b.lathe([[.1,.5],[.75,.12],[.82,0],[.72,0],[.09,.4]],8.4,skin.stage==='parallel'?'candyYellow':'plaster',fine?14:6,u,v);b.beam([u-.01,CEILING,v],[u+.01,8.85,v],.06,.06,'black',false);
    b.beam([u,y+.3,v+.3],[u,8.4,v+.3],.045,.045,'rope',false);b.lathe([[0,.62],[.07,.58],[.09,.4],[.05,.34],[.16,.08],[.13,0],[0,.02]],y-.28,skin.stage==='ultrareal'?'gold':cloth.lacquer,fine?10:5,u,v+.3);}
  b.done();yield;
}
function* build(kit:Kit,p:Placed,skin:Skin):Generator<void>{
  const b=bench(kit,p.centre.x,p.centre.z,p.turn),cloth=clothOf(skin.stage),bays=baysOf(p,kit.layout),own=kit.roomProps;
  // In the concert house paper is red outside of furnished rooms.
  kit.roomProps=true;
  try{
    floorAndCeiling(b,kit,skin);b.done();yield;yield* walls(b,bays,skin,cloth);yield* outside(b,bays,skin,cloth);if(skin.stage==='outer'){veranda(b,skin);b.done();yield;}
    yield* bed(b,p,skin,cloth);yield* things(b,skin,cloth);
    // One light under the eaves makes a crown of the roof.
    b.fixture(U+1,LINTEL+.6,0,areaLamp(skin.stage,'zashiki'),7);
  }finally{kit.roomProps=own;}
}

// ---- What the bells change -----------------------------------------------------------------------------------------------
function movers(_p:Placed,skin:Skin):MoverPart[]{
  const {tint,pale}=clothOf(skin.stage),out:MoverPart[]=[],soft=(size:P3,at:P3,group='tuck',color=tint,turn?:P3)=>out.push({part:'beam',key:'wood',tint:color,gloss:1,size,at,group,...turn?{turn}:{}});
  // Tucked in: folds that close both openings of the hollow.
  for(let k=0;k<4;k++)soft([.2,1.5,.86],[3.2+(k%2)*.06,.75,-1.1+k*.8],'tuck',tint,[.02*(k-1.5),.12*(k%2?1:-1),.04]);
  for(let k=0;k<4;k++)soft([.8,1.5,.2],[.82+k*.74,.75,1.46+(k%2)*.05],'tuck',tint,[-.04,.12*(k%2?1:-1),.02*(k-1.5)]);
  soft([.96,.42,.95],[BED.u,.21,0],'pillow',pale);
  // Two squares across each other: round enough for a bowl, and no corner comes through its side.
  for(const a of [0,Math.PI/4])soft([.32,.05,.32],[TRAY.u-.26,.655+a*.004,TRAY.v-.24],'meal','#c9c4b4',[0,a,0]);
  out.push({part:'beam',key:'steel',tint:'#010202',gloss:1,size:[.03,LINTEL-.1,.9],at:[U-.14,LINTEL/2,5.52],group:'gap'});
  return out;
}
function rule(_p:Placed,ctx:RuleContext):Rule{
  let tolls=0;const burn=(seconds:number)=>{const low=tolls>1;ctx.power('grand',low?5:12,seconds);ctx.power('grand-high',low?4.6:11,seconds);};
  return {
    // From the second bell on somebody has tucked the quilt in, and it is full: there is no hollow any more.
    state:()=>tolls>1?1:0,
    toll(count){tolls=Math.max(tolls,count);if(tolls>1)burn(0);},
    pose(group,out){
      if(group==='tuck'){if(tolls<2)gone(out);}
      else if(group==='pillow'){out[5]=tolls>2?.38:1;out[13]=.25;out[14]=-3.3;}
      else if(group==='meal'){if(tolls>2)gone(out);}
      // One of the paper doors stands open by the width of a face, and what is behind it is not the garden.
      else if(tolls<1||tolls>2)gone(out);
    },
    reset(){tolls=0;burn(0);}};
}

const MARK=['.....##.....','....####....','...######...','..########..','.##########.','############','.#........#.','.#.######.#.','.#.######.#.','.#.######.#.','.#.######.#.','.#.##..##.#.'];
const kind:Kind={id:'grand',name:stage=>stage==='outer'?'遠い家':'大座敷',max:1,top:RIDGE,underDeck:false,tris:{high:4900,phone:3100,crown:2000},mark:()=>MARK,build,movers,rule,
  plans:[plan({rows:['ooo','ooo','ooo','ooo'],mouths:[],need:0,stub:0,lifts:MOUND,
    boxes:[box(LAMP.u,LAMP.v,1.1,1.1,3.2),box(TRAY.u,TRAY.v,1.2,1.2,.45),box(FIRE.u,FIRE.v,1.1,1.8,1.2),box(CUSHION.u,CUSHION.v,2.04,2.04,.3),box(SCREEN.u,SCREEN.v,SCREEN.w,.3,2.3),box(.675,0,.45,3.1,HIDE),box(1.9,-1.41,2.8,.3,HIDE)],
    // The full quilt covers its two sides to the last centimetre: whoever rolls out of it must not end in one of them.
    gates:[[],[box(1.925,-.005,2.95,3.11,SOFT)]],
    zones:[{kind:'low',value:CLEAR,states:[0],rects:[DEN]}]})]};
export default kind;
