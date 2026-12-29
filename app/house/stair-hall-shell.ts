import {UPPER_HEIGHT,upperRims,VOID_RAIL} from '../annex.ts';
import {ALL,COLUMNS,DOWN_X,DOWN_Z,HEADROOM,LOW,MID,NX,NY,NZ,PX,PY,PZ,SIDES,SOFFIT,STAIRS,TOP,U,VOID,hallLamp,overHole,table,underFlight,type Bench,type Kit,type Look,type MaterialKey} from './stair-hall-look.ts';

/** One run of an edge in the plan. `out`: unit vector from the floor towards the opening. */
type Run={x1:number;z1:number;x2:number;z2:number;out:readonly [number,number]};
const VOID_EDGES:readonly Run[]=[
  {x1:VOID.minX,z1:VOID.minZ,x2:VOID.minX,z2:VOID.maxZ,out:[1,0]},{x1:VOID.maxX,z1:VOID.minZ,x2:VOID.maxX,z2:VOID.maxZ,out:[-1,0]},{x1:VOID.minX,z1:VOID.maxZ,x2:VOID.maxX,z2:VOID.maxZ,out:[0,-1]},
];
const NORTH:Run={x1:VOID.minX,z1:VOID.minZ,x2:VOID.maxX,z2:VOID.minZ,out:[0,1]};
const STAIR_EDGES:readonly Run[]=STAIRS.flatMap((s):Run[]=>[{x1:s.minX,z1:s.minZ,x2:s.minX,z2:s.maxZ,out:[1,0]},{x1:s.maxX,z1:s.minZ,x2:s.maxX,z2:s.maxZ,out:[-1,0]},{x1:s.minX,z1:s.minZ,x2:s.maxX,z2:s.minZ,out:[0,1]}]);
/** A level bar along a run, `off` metres towards the opening, in lengths that the batch can hide singly. */
export function along(b:Bench,{x1,z1,x2,z2,out}:Run,y:number,h:number,w:number,key:MaterialKey,off=0,faces=ALL){
  const ew=z1===z2,l=ew?x2-x1:z2-z1,n=Math.ceil(l/7.9),ox=out[0]*off,oz=out[1]*off,ends=ew?PX|NX:PZ|NZ;
  for(let i=0;i<n;i++){const t=(i+.5)*l/n;b.box(ew?x1+t:x1+ox,y,ew?z1+oz:z1+t,ew?l/n:w,h,ew?w:l/n,key,n>1?faces&~ends:faces);}
}
/** Timber under the gallery: a grid of beams with a joist in every field. Long smears of light have nowhere to run. */
export function* buildSoffit(kit:Kit,L:Look){
  const b=table(kit),fine=!kit.mobile;
  for(let x=12;x<=23;x++){for(let z=0;z<=8;z++){
    if(overHole(x,z)||underFlight(x,z))continue;const X=x*4,Z=z*4;
    b.box(X,SOFFIT-.13,Z+2,4,.26,.20,L.beam,DOWN_Z);b.box(X+2,SOFFIT-.12,Z,.20,.24,3.8,L.beam,DOWN_X);
    if(fine){b.box(X,SOFFIT-.06,Z,3.8,.12,.12,L.beam,DOWN_Z);b.box(X,SOFFIT-.05,Z-1,3.8,.10,.07,L.beam,DOWN_Z);b.box(X,SOFFIT-.05,Z+1,3.8,.10,.07,L.beam,DOWN_Z);}
  }if(x%3===2){b.done();yield;}}
}
/** The columns that carry the edge of the void and go on through the gallery up to the roof. */
export function buildColumns(kit:Kit,L:Look){
  const b=table(kit),fine=!kit.mobile;
  for(const z of [6,VOID.minZ,VOID.maxZ])for(const x of COLUMNS){
    const high=z!==6,top=high?SOFFIT-.45:SOFFIT-.24;kit.block(x,z,.5,.5,LOW);shaft(kit,b,L,x,z,0,top,.25);
    if(high&&L.shape!=='rock'){shaft(kit,b,L,x,z,U,TOP-.1,.19);if(fine&&L.shape==='round'&&!kit.circus)for(const y of [U+2.9,TOP-.75])b.box(x,y,z,.44,.07,.44,L.cap,ALL);}
    // Brackets carry the load over from the beam to the shaft.
    if(high&&L.shape==='round'){const k=L.beam;b.box(x,top+.05,z,1.5,.22,.24,k,ALL&~PY);b.box(x,top+.05,z,.24,.22,1.5,k,ALL&~PY);b.box(x,top-.14,z,.86,.17,.25,k,ALL&~PY);b.box(x,top-.14,z,.25,.17,.86,k,ALL&~PY);}
  }
  b.done();
}
function shaft(kit:Kit,b:Bench,L:Look,x:number,z:number,y0:number,y1:number,r:number){
  const fine=!kit.mobile,foot=y0===0;
  if(L.shape==='rock'){b.lathe([[r*2.9,-.05],[r*1.7,.5],[r*1.15,1.7],[r*1.7,3.1],[r*3.4,y1+.5]],0,'rock',fine?9:6,x,z);return;}
  if(L.shape==='square'||L.shape==='prop'){
    b.box(x,(y0+y1)/2,z,r*2,y1-y0,r*2,L.column,SIDES);if(foot){b.box(x,.09,z,r*2+.08,.18,r*2+.08,L.foot,ALL&~NY);b.box(x,y1-.06,z,r*2+.08,.12,r*2+.08,L.cap,ALL&~PY);}
    // A prop leans its arms against the beam it holds.
    if(L.shape==='prop'&&foot)for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]] as const)b.beam([x+dx*.2,y1-1.1,z+dz*.2],[x+dx*1.15,y1+.05,z+dz*1.15],.16,.16,L.column,false);
    return;
  }
  if(L.shape==='pier'){
    if(foot)b.box(x,.12,z,r*2.7,.24,r*2.7,L.foot,ALL&~NY);b.lathe([[r,y0+(foot?.24:0)],[r,y1-.42],[r*1.7,y1-.08],[r*1.7,y1]],0,L.column,fine?10:6,x,z);
    if(foot&&fine)for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]] as const)b.lathe([[r*.36,.24],[r*.36,y1-.40]],0,L.column,6,x+dx*r,z+dz*r);
    b.lathe([[r*1.12,y1-.52],[r*1.25,y1-.47],[r*1.12,y1-.42]],0,L.cap,fine?10:6,x,z);return;
  }
  if(foot)b.lathe([[r*1.9,0],[r*1.7,.13],[r*1.1,.16]],0,L.foot,fine?12:8,x,z);
  b.lathe([[r,y0+(foot?.14:0)],[r,y1]],0,L.column,fine?14:8,x,z);
  if(kit.circus)for(const y of foot?[.9,2.4]:[U+1.6])b.lathe([[r+.012,y],[r+.012,y+.5]],0,'circusPaint',fine?14:8,x,z);
  else if(foot)b.lathe([[r+.012,.16],[r+.012,.55]],0,L.cap,fine?14:8,x,z);
}
/** The edge of the upper floor round the void and round both flights: a deep beam with a moulding, and a hanging lattice under it. */
export function buildEdges(kit:Kit,L:Look){
  const b=table(kit),fine=!kit.mobile,rocky=L.shape==='rock';
  for(const e of [...VOID_EDGES,NORTH]){
    along(b,e,(SOFFIT-.45+U+.02)/2,U+.02-SOFFIT+.45,.34,L.edge,0,ALL&~PY);along(b,e,U+.05,.08,.44,L.edge,0,ALL);along(b,e,SOFFIT-.47,.07,.40,L.cap==='rope'?L.edge:L.cap,0,ALL&~PY);
    // Towards the two aisles from which one comes nothing hangs in the way: the first look goes up.
    if(rocky||e.z1===e.z2)continue;
    // 欄間: high enough for every head, and it turns the aisles behind it into rooms of their own.
    const ew=e.z1===e.z2,l=ew?e.x2-e.x1:e.z2-e.z1,low=SOFFIT-1.35;along(b,e,low,.12,.13,L.beam,0,ALL);
    const n=Math.round(l/(fine?.4:1));for(let i=1;i<n;i++){const t=i*l/n;b.box(ew?e.x1+t:e.x1,(low+SOFFIT-.5)/2,ew?e.z1:e.z1+t,ew?.045:.05,SOFFIT-.5-low,ew?.05:.045,L.bars==='glass'?L.beam:L.bars,ew?SIDES:SIDES);}
    along(b,e,(low+SOFFIT-.5)/2,.05,.06,L.beam,0,ALL);
  }
  for(const e of STAIR_EDGES)along(b,e,(SOFFIT-.18+U)/2,U-SOFFIT+.18,.18,L.edge,-.02,ALL&~PY);
  b.done();
}
/** A balustrade as high as the box that stops a body. */
export function railing(kit:Kit,b:Bench,L:Look,run:Run,posts=2,plain=false){
  const {x1,z1,x2,z2}=run,ew=z1===z2,l=ew?x2-x1:z2-z1,n=Math.max(1,Math.round(l/posts)),fine=!kit.mobile,at=(t:number):[number,number]=>ew?[x1+t,z1]:[x1,z1+t],H=VOID_RAIL,fill=plain&&L.fill!=='glass'?'plain':L.fill;
  along(b,run,U+H-.05,.10,.13,L.rail);if(fill!=='glass')along(b,run,U+.12,.07,.08,L.rail,0,ALL);
  for(let i=0;i<=n;i++){
    const [x,z]=at(i*l/n),main=i%2===0||n<3;b.box(x,U+(H+(main?.08:-.1))/2,z,main?.12:.07,H+(main?.08:-.1),main?.12:.07,L.rail,ALL&~NY);
    if(main&&fine&&L.cap==='gold')b.lathe([[.085,0],[.085,.05],[.05,.08],[.082,.16],[.07,.22],[.012,.30]],U+H+.08,'gold',8,x,z);
  }
  const bar=(t:number,w:number,key=L.bars)=>{const [x,z]=at(t);b.box(x,U+.60,z,w,H-.30,w,key,SIDES);};
  if(fill==='lattice'){const m=Math.round(l/(fine?.2:.5));for(let i=1;i<m;i++)if(i%Math.round(m/n))bar(i*l/m,.032);along(b,run,U+.78,.035,.045,L.bars);along(b,run,U+.42,.035,.045,L.bars);}
  else if(fill==='balusters'){const m=Math.round(l/(fine?.25:.6));for(let i=1;i<m;i++){const [x,z]=at(i*l/m);if(fine)b.lathe([[.045,.16],[.02,.28],[.05,.5],[.018,.78],[.04,1.0]],U,L.bars,5,x,z);else bar(i*l/m,.05);}}
  else if(fill==='cross'){for(let i=0;i<n;i++){const [ax,az]=at(i*l/n),[cx,cz]=at((i+1)*l/n);b.beam([ax,U+.18,az],[cx,U+H-.12,cz],.035,.05,L.bars,false);b.beam([ax,U+H-.12,az],[cx,U+.18,cz],.03,.05,L.bars,false);}}
  else if(fill==='rope'||fill==='plain')for(let i=0;i<n;i++)for(const y of [.42,.76]){const [ax,az]=at(i*l/n),[cx,cz]=at((i+1)*l/n),[mx,mz]=at((i+.5)*l/n),sag=fill==='rope'?.10:0;b.beam([ax,U+y,az],[mx,U+y-sag,mz],.05,.05,L.bars,false);b.beam([mx,U+y-sag,mz],[cx,U+y,cz],.05,.05,L.bars,false);}
  else for(let i=0;i<n;i++){const [x,z]=at((i+.5)*l/n);b.box(x,U+.55,z,ew?l/n-.16:.02,H-.2,ew?.02:l/n-.16,'glass',ew?PZ|NZ:PX|NX);}
}
export function* buildRailings(kit:Kit,L:Look){
  const b=table(kit);for(const e of VOID_EDGES)railing(kit,b,L,e);b.done();yield;
  // Beside the flights the rail ends where the handrail of the steps has come up to it.
  for(const e of STAIR_EDGES)railing(kit,b,L,e.z1===e.z2?e:{...e,z2:e.z2-1.2},2,true);
  for(const o of upperRims.slice(0,-STAIRS.length)){const w=o.maxX-o.minX,d=o.maxZ-o.minZ;b.box((o.minX+o.maxX)/2,U+.55,(o.minZ+o.maxZ)/2,w,1.1,d,L.dado,ALL&~NY);b.box((o.minX+o.maxX)/2,U+1.12,(o.minZ+o.maxZ)/2,w+.05,.05,d+.05,L.beam,ALL&~NY);}
  b.done();
}
/** The paper rooms: seen from below their south wall is the lantern of the whole hall. */
export function* buildScreens(kit:Kit,L:Look,walls:readonly {minX:number;maxX:number;minZ:number;maxZ:number}[]){
  const b=table(kit),fine=!kit.mobile,H=TOP-U;
  for(const w of walls){
    const ew=w.maxX-w.minX>w.maxZ-w.minZ,l=ew?w.maxX-w.minX:w.maxZ-w.minZ,x=(w.minX+w.maxX)/2,z=(w.minZ+w.maxZ)/2,n=Math.round(l/2),both=ew?PZ|NZ:PX|NX,parts=Math.ceil(l/7.9);
    const band=(y0:number,y1:number,deep:number,key:MaterialKey,faces:number)=>{for(let i=0;i<parts;i++){const t=-l/2+(i+.5)*l/parts,ends=(ew?PX|NX:PZ|NZ);b.box(ew?x+t:x,U+(y0+y1)/2,ew?z:z+t,ew?l/parts:deep,y1-y0,ew?deep:l/parts,key,parts>1&&i>0&&i<parts-1?faces&~ends:faces);}};
    const open=!ew,/* These two ends stand free beside a door. */end=open?PZ|NZ:PX|NX;
    band(0,.62,.26,L.dado,both|PY|end);band(.62,2.72,.10,L.pane,both|end);band(2.72,2.90,.32,L.frame,ALL);band(2.90,3.62,.10,L.pane,both|end);band(3.62,H,.24,L.wall,both|NY|end);band(3.56,3.68,.30,L.frame,ALL);
    for(let i=0;i<=n;i++){const t=-l/2+i*l/n;b.box(ew?x+t:x,U+1.82,ew?z:z+t,ew?.13:.24,3.64,ew?.24:.13,L.frame,SIDES);}
    const rows=fine?[1.04,1.46,1.88,2.30]:[1.35,2.05];for(const y of rows)band(y-.016,y+.016,.15,L.frame,both|(fine?PY|NY:0));band(3.24,3.27,.15,L.frame,both);
    if(fine)for(let i=0;i<n;i++)for(const s of [.25,.5,.75]){const t=-l/2+(i+s)*l/n,wide=s===.5;b.box(ew?x+t:x,U+1.67,ew?z:z+t,ew?(wide?.07:.028):.16,2.1,ew?.16:(wide?.07:.028),L.frame,SIDES);}
    b.done();yield;
  }
}
/** What stands over the wall that the hall shares with the neck, and closes the walls of the stages that build them low. */
export function* buildUpperWalls(kit:Kit,L:Look){
  const b=table(kit),{grid}=kit.layout;
  for(const x of [76,84]){b.box(x,(LOW+TOP)/2,34,4,TOP-LOW,.3,L.wall,PZ|NZ);b.box(x,U+3.7,33.8,4,.14,.12,L.beam,DOWN_Z);}
  const from=kit.circus?4.2:kit.parallel?2.9:kit.mountain?SOFFIT-.34:0;if(!from){b.done();return;}
  const flat=(x:number,z:number,ew:boolean,nx:number,nz:number,top=TOP)=>{
    if(kit.circus){for(let i=0;i<4;i++){const t=-1.5+i;b.box(ew?x+t:x,(from+top)/2,ew?z:z+t,ew?1:.08,top-from,ew?.08:1,i%2?'circusRed':'circusIvory',PX|NX|PZ|NZ);}}
    else b.box(x,(from+top)/2,z,ew?4:.24,top-from,ew?.24:4,L.wall,ew?PZ|NZ:PX|NX);
    b.box(x+nx*.14,4.2,z+nz*.14,ew?4:.14,.18,ew?.14:4,L.beam,ALL&~(ew?PX|NX:PZ|NZ));if(top<TOP)return;b.box(x+nx*.14,U+3.72,z+nz*.14,ew?4:.14,.16,ew?.14:4,L.beam,ALL&~(ew?PX|NX:PZ|NZ));
    if(!kit.circus)b.box(ew?x-2:x+nx*.16,(U+1.1+TOP)/2,ew?z+nz*.16:z-2,.16,TOP-U-1.1,.16,L.beam,SIDES);
  };
  for(let x=12;x<=23;x++)for(const [z,nz] of [[-2,1],[34,-1]] as const){if(nz<0&&x>=19&&x<=21)continue;if(!grid.has(x+','+(nz>0?-1:9)))flat(x*4,z,true,0,nz);}
  b.done();yield;
  for(let z=0;z<=8;z++)for(const [x,nx] of [[46,1],[94,-1]] as const)if(!grid.has((nx>0?11:24)+','+z))flat(x,z*4,false,nx,0);
  b.done();
  // The neck is lower, but its walls end below its ceiling as well. On the mountain it has none: the wind goes through.
  if(kit.mountain)return;
  for(let z=9;z<=13;z++)for(const [x,next,nx] of [[74,18,1],[86,22,-1]] as const)if(!grid.has(next+','+z))flat(x,z*4,false,nx,0,LOW+.04);
  for(let x=19;x<=21;x++)if(!grid.has(x+',14'))flat(x*4,54,true,0,-1,LOW+.04);
  b.done();
}
/** The gate of the southern neck: three openings under one beam, as the deck passes over the middle one. */
export function buildNeckGate(kit:Kit,L:Look){
  const b=table(kit),fine=!kit.mobile;
  for(const [z,face] of [[34,1],[42,0],[54,0]] as const){
    for(const x of [78,82]){kit.block(x,z,.5,.5,LOW);shaft(kit,b,L,x,z,0,LOW-.1,.26);}
    b.box(80,LOW-.17,z,12,.34,.32,L.edge,DOWN_Z);b.box(80,LOW-.80,z,12,.24,.2,L.beam,ALL);
    for(const x of fine?[75,76,77,79,80,81,83,84,85]:[76,80,84])b.box(x,LOW-.51,z,.12,.36,.14,L.beam,SIDES);
    if(!face)continue;
    // Its face looks into the hall: a small roof of its own, and the ends of the beam in metal.
    b.quad(L.skin,[74,LOW-.36,33.05],[74,LOW-.02,33.86],[86,LOW-.02,33.86],[86,LOW-.36,33.05]);b.quad(L.timber,[74,LOW-.42,33.05],[86,LOW-.42,33.05],[86,LOW-.10,33.86],[74,LOW-.10,33.86]);b.box(80,LOW-.39,33.04,12,.10,.07,L.cap==='rope'?L.beam:L.cap,ALL);
    if(fine)for(let i=0;i<=16;i++)b.beam([74+i*.75,LOW-.43,33.1],[74+i*.75,LOW-.13,33.84],.06,.07,L.beam,false,false);
  }
  b.done();
}
/** Lamps of both storeys. The aisles stay dark between them; the gallery has its warm points on the rail. */
export function* buildHallLamps(kit:Kit,L:Look){
  const b=table(kit),rest=()=>b.done();
  for(const [x,z,power] of [[60,2,5],[72,8,4],[84,2,5],[48,12,5],[48,26,5],[92,12,5],[92,26,5],[62,30,5],[74,30,5],[56,2,4],[80,40,5],[76,50,5],[84,46,4]] as const){
    // The walls of the hotel bring lamps of their own; of these only the ones in the neck are left.
    if(kit.hotel&&z<34)continue;hallLamp(kit,b,L,x,HEADROOM,z,z>34?LOW:SOFFIT,power);if(x%8){rest();yield;}}
  rest();yield;
  for(const [x,z] of [[56,16],[56,24],[84,16],[84,24]] as const)hallLamp(kit,b,L,x,U+2.45,z,TOP,5);
  rest();yield;
  for(const [x,z] of [[48,2],[48,16],[92,2],[92,16],[70,0],[48,30],[92,30],[60,0],[80,0]] as const){hallLamp(kit,b,L,x,U+2.5,z,TOP,5);if(z===16){rest();yield;}}
  rest();yield;
  for(const [x,z] of [[62,28],[70,28],[74,32]] as const)hallLamp(kit,b,L,x,U+2.45,z,TOP,5);
  b.done();
  // The night that falls through the roof. It is hung low enough to end on the ground and not on the gallery.
  for(const x of [-7,7])for(const z of [-2.6,2.6])kit.fixture(MID.x+x,6.7,MID.z+z,L.moon,UPPER_HEIGHT,0,L.moonPower/2);
  // The storey of light ends at 9.42 m; what is above it, the inside of the roof, has a pale light of its own.
  if(kit.stage!=='error')for(const s of [-1,1])kit.fixture(MID.x+s*4.5,11.2,MID.z,L.moon,9.6,0,L.moonPower/3);
}
