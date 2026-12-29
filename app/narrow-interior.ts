import {ALL,NX,NY,NZ,PX,PY,PZ} from './static-batch.ts';
type Material='dark'|'wood'|'paper'|'plaster'|'red'|'light';
type Box=(x:number,y:number,z:number,w:number,h:number,d:number,m:Material,faces?:number)=>void;
/** Upright boards on the plane through (x, z) whose outward normal is (nx, nz). */
type Boards=(x:number,z:number,nx:number,nz:number,width:number,bottom:number,top:number,pitch:number,variation:number)=>void;
export const NARROW_CEILING=3;
/** The lamp of a lining without a plan: it hangs in the middle of the way. */
export const NARROW_LAMP={y:2.70,r:.14,h:.34};
/** The andon of a planned lining stands in the wall, in a niche of its own: `t` metres beside the middle of the bay, the light at `y`. */
export const NICHE={t:.955,width:.42,bottom:.075,top:.695,depth:.30,y:.38} as const;
const FACE=1.36;
export type LiningOptions={/** Underside of the ceiling. */h?:number;/** The height at which a ceiling shaped like the bottom of a boat, which somebody else draws, comes down to the wall. */boat?:number;/** Somebody else lays the boards over the beams. */lid?:boolean;/** Side (sign of u) and place along the run of a lit niche. */niche?:{side:number;t:number}|null;
 /** Which ends of the run, −t and +t, can be seen: beside another lining nobody ever sees them. */ends?:readonly [boolean,boolean];plain?:boolean};
/** Lower joinery stays behind the same 1.36 m plane as the navigation walls. Faces turned to the solid wall behind, or
 * butted against the next module, are never drawn. */
export function buildNarrowInterior(box:Box,x:number,z:number,alongX:boolean,variant:number,boards?:Boards,o:LiningOptions={}){
 const {h=NARROW_CEILING,boat=0,lid=false,niche=null,ends:open=[true,true],plain=false}=o,wall=boat||h;
 const p=(t:number,y:number,u:number,w:number,h:number,d:number,m:Material,faces=ALL)=>box(x+(alongX?t:u),y,z+(alongX?u:t),alongX?w:d,h,alongX?d:w,m,faces);
 const ends=alongX?PX|NX:PZ|NZ,level=PY|NY,up=alongX?PX:PZ,down=alongX?NX:NZ;
 for(const sign of [-1,1]){
  const screen=(variant+(sign===1?2:0))%4===0,back=alongX?(sign>0?PZ:NZ):(sign>0?PX:NX),lit=niche?.side===sign?niche.t:null;
  const front=(t:number,y:number,u:number,w:number,h:number,d:number,m:Material,hidden=0)=>p(t,y,sign*u,w,h,d,m,ALL&~back&~hidden);
  /** Something that runs along the foot of the wall from `a` to `b` and stops at the niche. */
  const foot=(a:number,b:number,put:(t:number,w:number)=>void)=>{if(lit===null){put((a+b)/2,b-a);return;}const l=lit-NICHE.width/2,r=lit+NICHE.width/2;put((a+l)/2,l-a);put((r+b)/2,b-r);};
  // The mass behind the joinery: of it only the front shows, through the joints.
  if(lit===null)front(0,h/2,1.74,4,h,.52,'dark',level|ends);
  else{foot(-2,2,(t,w)=>front(t,NICHE.top/2,1.74,w,NICHE.top,.52,'dark',level|ends));front(0,(NICHE.top+h)/2,1.74,4,h-NICHE.top,.52,'dark',level|ends);}
  // Recessed infill and individually laid waist boards show the wall's construction.
  const top=boat?boat-.10:h-.35,mid=(.75+top)/2,tall=top-.75;
  front(0,mid,1.46,3.78,tall,.045,screen?'paper':'plaster',ends|level);
  if(!boat)front(0,h-.21,1.46,3.78,.30,.045,'plaster',ends|level);
  const face=alongX?0:-sign,side=alongX?-sign:0;
  if(boards)foot(-1.98,1.98,(t,w)=>boards(x+(alongX?t:sign*1.415),z+(alongX?sign*1.415:t),face,side,w,.03,.71,.33,variant+sign));
  else for(let i=0;i<12;i++){const t=-1.815+i*.33;if(lit===null||Math.abs(t-lit)>.38)front(t,.37,1.44,.319,.68,.05,'wood');}
  for(const t of [-1.91,0,1.91])front(t,wall/2,1.405,.18,wall,.09,'wood',level);
  // Rails run a few millimetres behind the posts they are let into: in one plane the two grains would flicker.
  foot(-1.91,1.91,(t,w)=>front(t,.075,1.407,w,.15,.086,'wood',ends|NY));
  for(const y of boat?[.745]:[.745,h-.345,h-.07])front(0,y,1.407,3.82,.095,.086,'wood',ends);
  // Under a boat's bottom the top rail also closes the joint to the ceiling.
  if(boat)front(0,boat-.045,1.422,3.82,.17,.116,'wood',ends|PY);
  if(screen){
   const n=plain?3:5,pitch=1.59/n;for(let i=-n;i<=n;i++)if(i!==0)front(i*pitch,mid,1.41,.022,tall-.09,.038,'wood',level);
   for(const y of plain?[1.25,1.85]:boat?[1.05,1.40,1.75]:[1.05,1.45,1.85,2.25])front(0,y,1.415,3.65,.026,.036,'wood',ends);
  }else{
   // An offset joint keeps neighbouring plaster bays from reading as one flat sheet.
   front(variant%2?.96:-.96,mid,1.425,.045,tall-.09,.04,'wood',level);
  }
  // Cover terminal faces at intersections, from the back of the last post to the solid wall.
  const inwards=alongX?(sign>0?NZ:PZ):(sign>0?NX:PX);
  if(open[0])front(-1.985,h/2,1.725,.03,h,.55,'wood',level|up|inwards);
  if(open[1])front(1.985,h/2,1.725,.03,h,.55,'wood',level|down|inwards);
  if(lit!==null)litNiche(front,p,lit,sign,alongX,plain);
 }
 if(boat)return;
 if(!lid)p(0,h+.04,0,4,.08,4,'dark',NY);
 for(const u of [-.98,0,.98])p(0,h-.018,u,4,.036,.048,'wood',ALL&~PY&~ends);
 // No beam comes lower than 2.80 m, including where two modules meet.
 const deep=Math.min(.16,h-2.81);for(const t of [-1.95,1.95])p(t,h-deep/2,0,.10,deep,2.72,'wood',ALL&~PY&~(alongX?PZ|NZ:PX|NX));
}
type Piece=(t:number,y:number,u:number,w:number,h:number,d:number,m:Material,faces?:number)=>void;
/** An andon in the wall, a hand above the boards: nothing of it stands out, so nobody walks into it or stands before it unseen. */
function litNiche(front:Piece,p:Piece,t:number,sign:number,alongX:boolean,plain:boolean){
 const {width:w,bottom,top,depth,y}=NICHE,tall=top-bottom,mid=(top+bottom)/2,deep=FACE+depth/2+.005,towards=alongX?(sign>0?NZ:PZ):(sign>0?NX:PX),up=alongX?PX:PZ,down=alongX?NX:NZ;
 // Five boards turned inwards, each with the one face that shows.
 p(t,mid,sign*(FACE+depth+.015),w,tall,.03,'wood',towards);
 p(t-w/2-.01,mid,sign*deep,.02,tall,depth,'wood',up);p(t+w/2+.01,mid,sign*deep,.02,tall,depth,'wood',down);
 p(t,top+.01,sign*deep,w,.02,depth,'dark',NY);p(t,bottom/2,sign*deep,w,bottom,depth,'wood',PY|towards);
 // The andon: a lit body between four posts, on a foot and under a lid, which one sees from above under the edge of the niche.
 const u=1.52,r=.13,low=bottom+.02,high=y+.225,body=high-low-.07;
 p(t,low+.0175,sign*u,.27,.035,.27,'dark',ALL&~NY);p(t,high-.015,sign*u,.28,.03,.28,'dark');
 p(t,(low+high)/2,sign*u,.21,body,.21,'light',(up|down|towards));
 for(const a of [-1,1])p(t+a*(r-.012),(low+high)/2,sign*(u-r+.012),.022,body,.022,'dark',up|down|towards);
 if(plain)return;
 for(const a of [-1,1])p(t+a*(r-.012),(low+high)/2,sign*(u+r-.012),.022,body,.022,'dark',up|down);
 for(const share of [.36,.68])p(t,low+.035+body*share,sign*(u-.11),.21,.009,.012,'wood',towards|PY|NY);
 p(t,(low+high)/2,sign*(u-.11),.009,body,.012,'wood',towards|up|down);
}
