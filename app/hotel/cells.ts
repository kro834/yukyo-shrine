import {BufferAttribute,CylinderGeometry} from 'three';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../static-batch.ts';
import {DIR,key as cellKey} from '../corridor-plans.ts';
import {hotelArea,hotelRoomHeight,hotelShaftCell,type HotelArea} from '../hotel-layout.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';
import {DYE,sheet,type Dye} from './pen.ts';
import {SKINS,brass,oak,stone} from './wall.ts';
import {beat,hotelPlan,sideKey} from './plan.ts';

type CellLike={x:number;z:number;kind:string;section?:string;h?:number};
/** What the cell is told about itself by whoever builds the storey. */
export type Storey={/** Height of the floor. */floor?:number;/** Faces of an upper slab, including the edges of stair openings. */floorFaces?:number;/** Where the floor goes on: east, west, south, north. */open?:readonly boolean[];/** Others lay the floor: planks of a bridge, treads of a steep climb, the hole of a stair. */bare?:boolean;/** Whether the carpet that leads on lies here. */runner?:boolean;ceiling?:boolean;/** Burns although no plan of the ground storey knows it. */lit?:boolean};
export const floorOf=(area:HotelArea):MaterialKey=>({guest:'parallelCarpet',executive:oak,lobby:stone,restaurant:'parallelCarpet',spa:'tile',kitchen:'parallelTiles',service:'concrete',archive:'concrete',atrium:'stone'} as const)[area];
const FACE=[PX,NX,PZ,NZ] as const;
/** Lower and upper edge of the runner's border on its picture, and of the field between. */
export const HEM=.1406,WIDE=1.9;
/** A piece of the runner on the floor. `along`: its length lies along x. */
export function rug(kit:Kit,x1:number,x2:number,z1:number,z2:number,y:number,along:boolean,v0:number,v1:number,dye:Dye){
  const a=(along?x1:z1)/.95,b=(along?x2:z2)/.95;sheet(kit,'hotelRug',[[x1,y,z2],[x2,y,z2],[x2,y,z1],[x1,y,z1]],[0,1,0],along?[a,v0,b,v0,b,v1,a,v1]:[b,v0,b,v1,a,v1,a,v0],DYE[dye]);
}
/** The carpet that leads on: a strip towards every way out, a square where they meet, and a hem on each side that ends here. */
export function runner(kit:Kit,x:number,z:number,y:number,open:readonly boolean[],dye:Dye){
  const r=WIDE/2;
  if(open[0]&&open[1]&&!open[2]&&!open[3]){rug(kit,x-2,x+2,z-r,z+r,y,true,0,1,dye);return;}if(open[2]&&open[3]&&!open[0]&&!open[1]){rug(kit,x-r,x+r,z-2,z+2,y,false,0,1,dye);return;}
  const w=HEM*WIDE,e=open.map(o=>o?r:r-w);if(!open.some(Boolean))return;
  rug(kit,x-e[1],x+e[0],z-e[3],z+e[2],y,true,HEM,1-HEM,dye);
  if(open[0])rug(kit,x+r,x+2,z-r,z+r,y,true,0,1,dye);else rug(kit,x+r-w,x+r,z-r,z+r,y,false,0,HEM,dye);
  if(open[1])rug(kit,x-2,x-r,z-r,z+r,y,true,0,1,dye);else rug(kit,x-r,x-r+w,z-r,z+r,y,false,HEM,0,dye);
  const a=x-e[1],b=x+e[0];if(open[2])rug(kit,x-r,x+r,z+r,z+2,y,false,0,1,dye);else rug(kit,a,b,z+r-w,z+r,y,true,HEM,0,dye);
  if(open[3])rug(kit,x-r,x+r,z-2,z-r,y,false,0,1,dye);else rug(kit,a,b,z-r,z-r+w,y,true,0,HEM,dye);
}
const plane=(kit:Kit,key:MaterialKey,x:number,z:number,w:number,d:number,y:number)=>kit.box(x,y-.004,z,w,.008,d,key,PY);
/** What lies on the floor of each wing. `wall`: which sides of the cell have one. */
function pattern(kit:Kit,area:HotelArea,x:number,z:number,y:number,open:readonly boolean[],wall:readonly boolean[],room:boolean){
  const lift=y+.006,edge=(u:number,w:number,key:MaterialKey,rise=lift)=>DIR.forEach(([dx,dz],d)=>{if(!wall[d])return;const a=wall[dx?3:1]?u:2,b=wall[dx?2:0]?u:2,m=(b-a)/2,l=a+b;plane(kit,key,x+dx*u+(dx?0:m),z+dz*u+(dx?m:0),dx?w:l,dx?l:w,rise);});
  switch(area){
    case 'guest':if(!room)runner(kit,x,z,y+.010,open,'sand');return;
    case 'executive':if(!room)runner(kit,x,z,y+.010,open,'russet');else edge(1.62,.05,brass);return;
    case 'restaurant':for(let i=0;i<3;i++)rug(kit,x-2,x+2,z-2+i*4/3,z-2+(i+1)*4/3,y+.008,true,HEM,1-HEM,'ochre');edge(1.66,.34,oak,y+.012);return;
    case 'lobby':{
      // Pale slabs a metre wide; where four of them meet lies a dark one the size of a hand.
      const g:MaterialKey='hotelGlass',n=kit.mobile?2:4;if(!kit.mobile)for(const t of [-1.5,-.5,.5,1.5]){plane(kit,'hotelShade',x+t,z,.008,4,lift-.002);plane(kit,'hotelShade',x,z+t,4,.008,lift-.0015);}
      for(let i=0;i<n;i++)for(let j=0;j<n;j++){const cx=x-2+(i+.5)*4/n,cz=z-2+(j+.5)*4/n,r=.13;sheet(kit,g,[[cx-r,lift,cz],[cx,lift,cz+r],[cx+r,lift,cz],[cx,lift,cz-r]],[0,1,0],[0,0,.2,0,.2,.2,0,.2]);}
      edge(1.70,.22,g,lift+.002);edge(1.50,.025,brass,lift+.002);return;}
    case 'spa':edge(1.62,.20,'parallelBlue');return;
    case 'kitchen':{const alongX=open[0]||open[1];plane(kit,'black',x+(alongX?0:.98),z+(alongX?.98:0),alongX?4:.20,alongX?.20:4,lift);if(!kit.mobile)for(let i=0;i<16;i++){const t=-1.875+i*.25;plane(kit,'steel',x+(alongX?t:.98),z+(alongX?.98:t),alongX?.13:.20,alongX?.20:.13,lift+.002);}return;}
    case 'service':edge(1.18,.07,'hotelShade');return;
    case 'atrium':edge(1.62,.22,'hotelGlass');edge(1.44,.04,brass);return;
    default:
  }
}
const rim=(kit:Kit,x:number,z:number,y:number,a:number,b:number,h:number,key:MaterialKey,faces=ALL)=>{const w=b-a,m=(a+b)/2;for(const s of [-1,1]){kit.box(x+s*m,y,z,w,h,b*2,key,faces);kit.box(x,y,z+s*m,a*2,h,w,key,faces);}};
/** A step up into the ceiling, and inside its edge the light that has no lamp. */
function coffer(kit:Kit,x:number,z:number,y:number,wx:number,wz:number,rise:number,lit:boolean,inner:MaterialKey='parallelCeiling'){
  const q=2;for(const s of [-1,1]){kit.box(x+s*(wx+q)/2,y+.05,z,q-wx,.10,4,'parallelCeiling',NY);kit.box(x,y+.05,z+s*(wz+q)/2,wx*2,.10,q-wz,'parallelCeiling',NY);
    kit.box(x+s*(wx+.02),y+rise/2,z,.04,rise,wz*2+.08,oak,s>0?NX:PX);kit.box(x,y+rise/2,z+s*(wz+.02),wx*2,rise,.04,oak,s>0?NZ:PZ);
    if(lit){kit.box(x+s*(wx-.05),y+.045,z,.05,.02,wz*2-.14,'hotelLampShade',ALL&~NY);kit.box(x,y+.045,z+s*(wz-.05),wx*2-.14,.02,.05,'hotelLampShade',ALL&~NY);}
    if(!kit.mobile||lit){kit.box(x+s*(wx-.045),y+.015,z,.09,.035,wz*2,oak,NY|(s>0?NX:PX));kit.box(x,y+.015,z+s*(wz-.045),wx*2-.18,.035,.09,oak,NY|(s>0?NZ:PZ));}}
  kit.box(x,y+rise+.05,z,wx*2,.10,wz*2,inner,NY);
}
/** Eight shades on a ring: the chandelier of a house that bought it once and dusted it ever since. */
function ringLamp(kit:Kit,x:number,z:number,h:number,floor:number,lit:boolean){
  const y=floor+Math.max(2.95,h-.72),r=.52,n=kit.mobile?6:8;kit.cylinder(x,floor+h-.02,z,.10,.04,brass);kit.box(x,(y+floor+h)/2,z,.022,floor+h-y,.022,brass,PX|NX|PZ|NZ);
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;kit.box(px,y+.09,pz,.10,.14,.10,lit?'hotelLampShade':'hotelShade',ALL&~PY);kit.box(px,y,pz,.03,.05,.03,brass);
    const mx=(Math.cos(a)+Math.cos(b))/2*r+x,mz=(Math.sin(a)+Math.sin(b))/2*r+z;for(const [ux,uz] of [[px,pz],[mx,mz]])kit.box((ux+x+Math.cos(a)*r)/2,y-.01,(uz+z+Math.sin(a)*r)/2,.05,.03,.05,brass);}
  for(const [dx,dz] of [[1,0],[0,1]])kit.box(x,y,z,dx?r*2:.018,.02,dz?r*2:.018,brass);
  if(lit)kit.fixture(x,y-.12,z,SKINS.lobby.lamp,floor||kit.floor,0,7.5);
}
/** The back of a flush mount is buried in the ceiling or its surround. Keep the cylinder's
 * separate rim and underside UVs. A few sizes serve the whole hotel, each cut just once. */
function flushMount(r:number,h:number){
  const n=12,g=new CylinderGeometry(r,r,h,n),[,top,bottom]=g.groups,index=g.index!.array;
  const sides=2*(n+1),cap=(g.attributes.position.count-sides)/2;
  g.setIndex([...index.subarray(0,top.start),...index.subarray(bottom.start).map(i=>i-cap)]);g.clearGroups();
  for(const [name,{array,itemSize}] of Object.entries(g.attributes)){
    const end=(sides+cap)*itemSize;
    array.copyWithin(sides*itemSize,end);g.setAttribute(name,new BufferAttribute(array.subarray(0,end),itemSize));
  }
  // The batch copies immediately. Neither a previous translation nor a material's UV scale may carry over.
  const {position,normal,uv}=g.attributes,p=position.array.slice(),nrm=normal.array.slice(),tex=uv.array.slice();
  return (kit:Kit,x:number,y:number,z:number,key:MaterialKey)=>{
    position.array.set(p);normal.array.set(nrm);uv.array.set(tex);kit.add(g.translate(x,y,z),key);
  };
}
const spaRim=flushMount(.20,.024),spaGlass=flushMount(.15,.024),bowlBase=flushMount(.15,.04);
/** A bowl of milk glass close under the ceiling. */
function bowl(kit:Kit,x:number,z:number,h:number,floor:number,lit:boolean,color:string){
  const y=floor+h;bowlBase(kit,x,y-.02,z,brass);kit.cylinder(x,y-.12,z,.21,.15,lit?'hotelLampShade':'hotelShade',.13);kit.cylinder(x,y-.21,z,.03,.03,brass);if(lit)kit.fixture(x,y-.42,z,color,floor||kit.floor,.10,6);
}
/** A tube in its tray, hung out of the middle: whoever works below it has it beside him. */
function tube(kit:Kit,x:number,z:number,h:number,floor:number,alongX:boolean,lit:boolean,color:string){
  const y=floor+h-.10,cx=x+(alongX?0:.86),cz=z+(alongX?.86:0),l=1.24;kit.box(cx,y+.03,cz,alongX?l+.1:.20,.06,alongX?.20:l+.1,'steel',ALL&~PY);kit.box(cx,y-.02,cz,alongX?l:.07,.045,alongX?.07:l,lit?'coolLight':'hotelShade',ALL&~PY);if(lit)kit.fixture(cx,y-.30,cz,color,floor||kit.floor,.06,6.5);
}
function ceiling(kit:Kit,c:CellLike,area:HotelArea,h:number,floor:number,open:readonly boolean[],lamp:boolean,step:number,walls:readonly boolean[]){
  const x=c.x*4,z=c.z*4,y=floor+h,alongX=(open[0]||open[1])&&!(open[2]&&open[3]),straight=open[0]&&open[1]&&!open[2]&&!open[3]||open[2]&&open[3]&&!open[0]&&!open[1],flat=(key:MaterialKey='parallelCeiling')=>kit.box(x,y+.05,z,4,.10,4,key,NY),color=SKINS[area].lamp;
  // Between two piers lies the beam they carry.
  const beam=(w:number,d:number,key:MaterialKey)=>{const from=walls[alongX?2:0]?1.90:2,to=walls[alongX?3:1]?1.90:2,m=(from-to)/2,l=from+to;kit.box(x+(alongX?0:m),y-d/2,z+(alongX?m:0),alongX?w:l,d,alongX?l:w,key,NY|(alongX?PX|NX:PZ|NZ));};
  switch(area){
    case 'guest':case 'restaurant':
      if(step===1&&straight){flat();beam(.34,.24,oak);if(!kit.mobile)beam(.44,.10,oak);}
      else if(step===0||!straight&&lamp){coffer(kit,x,z,y,straight&&!alongX?.86:1.16,straight&&alongX?.86:1.16,.22,lamp);if(lamp)kit.fixture(x,y-.42,z,color,floor||kit.floor,0,6);return;}
      else flat();
      if(lamp)bowl(kit,x,z,h,floor,true,color);return;
    case 'executive':
      if(step===1&&straight){flat();beam(.30,.22,oak);return;}
      if(step!==2||lamp){coffer(kit,x,z,y,1.22,1.22,.24,lamp,oak);if(lamp)kit.fixture(x,y-.42,z,color,floor||kit.floor,0,6);}else flat();return;
    case 'lobby':{
      const hall=c.section==='hall'||c.section==='room';if(step===0||lamp)coffer(kit,x,z,y,1.45,1.45,.22,false);else flat();if(!hall&&step===1&&straight)beam(.36,.30,'parallelPaint');if(lamp)ringLamp(kit,x,z,h,floor,true);return;}
    case 'spa':flat();if(step!==1||lamp){const lit=lamp;for(const [i,j] of kit.mobile?[[0,0]]:[[-.85,-.85],[.85,-.85],[-.85,.85],[.85,.85],[0,0]]){spaRim(kit,x+i,y-.012,z+j,stone);spaGlass(kit,x+i,y-.020,z+j,lit?'washiLit':'hotelShade');}if(lit)kit.fixture(x,y-.45,z,color,floor||kit.floor,.05,6.5);}return;
    case 'service':case 'kitchen':case 'archive':{
      flat(area==='archive'?'concrete':'parallelCeiling');const o=alongX?-1:1;
      // What the guests never see: the duct that breathes for them.
      if(area!=='archive'&&straight&&c.section!=='room'){kit.box(x+(alongX?0:o*-1.18),y-.15,z+(alongX?o*1.18:0),alongX?4:.62,.30,alongX?.62:4,'steel',NY|(alongX?PZ|NZ:PX|NX));if(!kit.mobile)for(const t of [-1.33,0,1.33])kit.box(x+(alongX?t:o*-1.18),y-.155,z+(alongX?o*1.18:t),alongX?.035:.66,.33,alongX?.66:.035,'steel',ALL&~PY);}
      if(step===1&&straight)beam(.16,.14,'steel');if(lamp)tube(kit,x,z,h,floor,alongX,true,color);else if(step===2&&!kit.mobile)tube(kit,x,z,h,floor,alongX,false,color);return;}
    default:{// The glass roof of the winter garden: ribs, panes, and in some of them what is left of the sky.
      flat(step===0?'parallelWindow':'hotelGlass');for(const t of [-1.98,-.66,.66]){kit.box(x+t,y-.05,z,.05,.10,4,'steel',NY|PX|NX);if(!kit.mobile)kit.box(x,y-.03,z+t,4,.06,.035,'steel',NY|PZ|NZ);}if(step===1&&straight)beam(.20,.26,'steel');if(lamp)ringLamp(kit,x,z,h,floor,true);}
  }
}
/** Floor and ceiling of one cell of the hotel, on whatever storey. */
export function raiseHotelCell(kit:Kit,c:CellLike,{floor=0,floorFaces=ALL,open=[true,true,true,true],bare=false,runner:lay=true,ceiling:closed=true,lit}:Storey={}){
  const area=hotelArea(c.kind),h=hotelRoomHeight(c.kind),x=c.x*4,z=c.z*4,key=floorOf(area),grid=kit.layout.grid,room=c.section==='room';
  if(hotelShaftCell(c)){if(floor>0)rim(kit,x,z,floor-.10,1.6,2,.20,key);else if(!bare)kit.box(x,floor-.10,z,4,.20,4,key);rim(kit,x,z,floor+h+.10,1.6,2,.20,'parallelCeiling');return;}
  const plan=floor?null:hotelPlan(kit),walls=[0,1,2,3].map(d=>plan?plan.sides.has(sideKey(c.x,c.z,d)):!open[d]);
  if(!bare){
    const border=floor?floorFaces:PY|DIR.reduce((f,[dx,dz],d)=>grid.has(cellKey(c.x+dx,c.z+dz))?f:f|FACE[d],0);kit.box(x,floor-.10,z,4,.20,4,key,border);pattern(kit,area,x,z,floor,open,walls,room||!lay);
  }
  if(closed)ceiling(kit,c,area,h,floor,open,lit??(plan?plan.hanging.has(cellKey(c.x,c.z)):false),beat(c.x,c.z),walls);
}
