import type {CellAt,Dir,Kind,Placed,Plan,Shape,Skin} from '../types.ts';
import type {Court} from './court.ts';
import type {Kit} from '../../build-kit.ts';
import type {MaterialKey} from '../../world-materials.ts';
import type {StageId} from '../../stage-profile.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../../static-batch.ts';
import {DIR,box,flat,plan,ramp,winder} from '../plan.ts';
import {columns,planLift,shapeAt} from '../lift.ts';
import {bench,type Bench,type Grain,type P3} from '../joinery.ts';
import {around,type Around} from './sazae-wall.ts';

// 懸造り: a stage on crossed stilts over black water, half of it under a roof thrown against the rock, one gap in its rail.
// Local metres: stage x −6…2, z −4…4, landing x −6…−2, z −8…−4, ramp in the column x 2…6 from the south.

const B=1.3,TOP=3*B,DEEP=-.5,/** Metres over the boards of the stage at which the map of the light changes storeys, and every upright its tone: there a rail, a
 * ledge or the edge of a metal shoe lies on each of them. */SEAM=4.62-TOP,GAP={x:-4,z:-4,w:1.6} as const,WATER=-.17;
/** `at`: column of the landing. Everything else keeps its place, so one builder serves the court of 霧嶺 as well. */
function stage(foot:Dir,landing:Dir,at=0,rows:readonly string[]=['v##','ooo','ooo','##o']):Plan{
  const c=(i:number,j:number):CellAt=>[i+at,j],k=(i:number,j:number)=>(i+at)+','+j,level=flat(TOP),lifts:Record<string,Shape>={
    [k(2,3)]:foot===1?ramp(3,0,B):winder(foot,3,0,B),[k(2,2)]:ramp(3,B,2*B),[k(2,1)]:winder(1,2,2*B,TOP),
    [k(0,1)]:level,[k(1,1)]:level,[k(0,2)]:level,[k(1,2)]:level,[k(0,0)]:ramp(landing,DEEP,0)};
  return plan({rows,mouths:[[2+at,3,foot],[at,0,landing]],need:2,stub:2,gain:10,outer:()=>'rail',lifts,
    shut:[[c(1,2),c(2,2),'rail'],[c(0,0),c(0,1),'rail']],
    // The hinge of the winding part, the free post of the hall, and the hinge below where the ramp comes in from the side.
    boxes:[box(2,0,1,1),box(-2,0,.36,.36),...(foot===1?[]:[box(6,4,1,1)])],
    zones:[{kind:'wade',value:.45,rects:[[-6,-8,-2,-4]]},{kind:'loud',value:1,rects:[[-6,-8,-2,-4]]},{kind:'lookout',value:1.2,rects:[[-6,-4,2,4]]}],
    drop:{edge:[GAP.x,GAP.z,3,GAP.w],to:[-4,-6],hold:.25,fall:.95,stagger:.5,noise:60,prompt:'飛び降りる',carries:true}});
}
/** 投入堂 in the court in which a night on 霧嶺 begins: the same stage between two more columns of rock. */
export const courtPlan:Plan={...stage(1,3,1,['#v###','#ooo#','#ooo#','###o#']),turns:[0],stub:0};

// ---- What the places make of it ------------------------------------------------------------------------------------
type Roof='hip'|'thatch'|'tent'|'sheet'|'box'|'glass'|'none';
type Look={post:MaterialKey;tie:MaterialKey;rail:MaterialKey;cap:MaterialKey;board:MaterialKey;roof:Roof;skin:MaterialKey;edge:MaterialKey;kerb:MaterialKey;pool:MaterialKey;crag:boolean;back:MaterialKey;light:string;under:string};
const SHRINE:Look={post:'wood',tie:'dark',rail:'red',cap:'gold',board:'planks',roof:'hip',skin:'tile',edge:'dark',kerb:'stone',pool:'water',crag:true,back:'wood',light:'#ffc184',under:'#ff9a55'};
const LOOKS:Partial<Record<StageId,Look>>={
  outer:{...SHRINE,rail:'wood',cap:'dark',roof:'thatch',skin:'rope',edge:'rope'},
  abyss:{...SHRINE,post:'steel',tie:'rust',rail:'steel',cap:'rust',roof:'sheet',skin:'rust',edge:'steel',kerb:'concrete',back:'rust',light:'#9fd3c4',under:'#ffb070'},
  circus:{...SHRINE,post:'circusPaint',tie:'dark',rail:'circusPaint',cap:'circusBrass',roof:'tent',skin:'circusRed',edge:'circusBrass',crag:false,back:'circusIvory',light:'#ffd08a'},
  orchestra:{...SHRINE,post:'stone',tie:'dark',rail:'gold',cap:'gold',roof:'box',skin:'red',edge:'gold',crag:false,back:'red',light:'#ffcf96'},
  mountain:{...SHRINE,rail:'wood',cap:'steel',tie:'wood',skin:'roofMetal',edge:'wood',kerb:'rock',pool:'bank'},
  parallel:{...SHRINE,post:'parallelPaint',tie:'steel',rail:'steel',cap:'steel',roof:'none',skin:'parallelPaint',edge:'steel',kerb:'parallelTiles',crag:false,back:'parallelPaint',light:'#e8f0ff',under:'#dfe9ff'},
  ultrareal:{...SHRINE,post:'hotelOak',tie:'hotelOak',rail:'hotelBrass',cap:'hotelBrass',roof:'glass',skin:'hotelBrass',edge:'hotelOak',kerb:'stone',crag:false,back:'hotelOak',light:'#ffd9a8',under:'#ffc58a'},
  error:{...SHRINE,rail:'dark',roof:'hip',back:'paper',light:'#ffc9a0'},
};
export const lookOf=(id:StageId)=>LOOKS[id]??SHRINE;

// ---- Small tools ---------------------------------------------------------------------------------------------------
type Ground=(x:number,z:number)=>number;
/** A quad that looks towards `n`, whichever way round its corners were named. */
function face(b:Bench,key:MaterialKey,p:readonly [P3,P3,P3,P3],n:P3,grain:Grain=[p[0],p[1]]){
  const [a,c,d,e]=p,ux=d[0]-a[0],uy=d[1]-a[1],uz=d[2]-a[2],vx=e[0]-c[0],vy=e[1]-c[1],vz=e[2]-c[2];
  const towards=(uy*vz-uz*vy)*n[0]+(uz*vx-ux*vz)*n[1]+(ux*vy-uy*vx)*n[2]>=0;
  if(towards)b.quad(key,a,c,d,e,grain);else b.quad(key,e,d,c,a,grain);
}
const UP:P3=[0,1,0],DOWN:P3=[0,-1,0];
/** On the mountain the kit builds every box whole. Boards that lie side by side show two of their six faces. */
function thrifty(b:Bench):Bench{
  return {...b,box:(x,y,z,w,h,d,key,faces=ALL)=>{
    const X=w/2,Y=h/2,Z=d/2,p=(i:number,j:number,k:number):P3=>[x+i*X,y+j*Y,z+k*Z],long:Grain=w>=d&&w>=h?[p(-1,0,0),p(1,0,0)]:d>=h?[p(0,0,-1),p(0,0,1)]:[p(0,-1,0),p(0,1,0)];
    for(const s of [-1,1]){
      if(faces&(s>0?PX:NX))face(b,key,[p(s,-1,-1),p(s,1,-1),p(s,1,1),p(s,-1,1)],[s,0,0],long);
      if(faces&(s>0?PY:NY))face(b,key,[p(-1,s,-1),p(1,s,-1),p(1,s,1),p(-1,s,1)],[0,s,0],long);
      if(faces&(s>0?PZ:NZ))face(b,key,[p(-1,-1,s),p(1,-1,s),p(1,1,s),p(-1,1,s)],[0,0,s],long);}
  }};
}
/** A paper lamp in a frame. Its light is an entry of the field of its own. */
function andon(b:Bench,x:number,y:number,z:number,s:number,fine:boolean){
  b.box(x,y,z,s,s*1.45,s,'washiLit',ALL&~(PY|NY));for(const h of fine?[-.78,.78]:[.78])b.box(x,y+h*s,z,s*1.25,s*.12,s*1.25,'dark',fine?ALL:ALL&~PY);
}
/** What an upright on the stage stands in, up to the line of the light. */
function socket(b:Bench,x:number,z:number,w:number,key:MaterialKey){b.box(x,TOP+(SEAM+.01)/2,z,w,SEAM+.01,w,key,ALL&~NY);}
/** Rail between two points of the plan. It follows the floor beside it (`dx,dz` point to the walked side). */
function rail(b:Bench,l:Look,fine:boolean,h:Ground,p:readonly [number,number],q:readonly [number,number],dx:number,dz:number,first=true,last=true){
  const long=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.max(1,Math.round(long/(fine?1.3:2))),in01=(v:number)=>Math.max(.012,Math.min(.988,v));
  const at=Array.from({length:n+1},(_,i):P3=>{const f=in01(i/n),x=p[0]+(q[0]-p[0])*i/n,z=p[1]+(q[1]-p[1])*i/n;return [x,h(p[0]+(q[0]-p[0])*f+dx*.3,p[1]+(q[1]-p[1])*f+dz*.3),z];});
  at.forEach(([x,y,z],i)=>{
    const end=i===0||i===n;if(end&&!(i?last:first))return;
    const w=end?.15:.085,top=end?1.06:.9;b.box(x,y+top/2-.06,z,w,top+.12,w,l.rail,ALL&~(NY|PY));if(end)b.box(x,y+top+.05,z,.19,.1,.19,l.cap,ALL&~NY);
    if(fine&&end&&Math.abs(y-TOP)<.02)socket(b,x,z,.19,l.cap);
  });
  for(let i=0;i<n;){
    // As far as the slope stays the same it is one piece of wood.
    let k=i+1;while(k<n&&Math.abs((at[k+1][1]-at[k][1])-(at[i+1][1]-at[i][1]))<.004)k++;
    for(const [y,w,t] of fine?[[.92,.10,.075],[SEAM-.02,.11,.07],[.16,.06,.09]]:[[.92,.10,.09],[SEAM-.02,.12,.07]])b.beam([at[i][0],at[i][1]+y,at[i][2]],[at[k][0],at[k][1]+y,at[k][2]],w,t,l.rail,false);
    i=k;
  }
}
/** Treads over one sloping cell; each lies at the mean height of the floor that is walked on. */
function treads(b:Bench,s:Shape,cx:number,cz:number,key:MaterialKey,n:number,thick:number){
  if(s.k!=='ramp'&&s.k!=='winder')return;
  const step=(s.h1-s.h0)/n,[tx,tz]=DIR[s.to],level=(k:number)=>s.h0+(k+.5)*step;
  if(s.k==='ramp'){
    const p=(t:number,a:number,y:number):P3=>[cx+tx*(t*4-2)-tz*a,y,cz+tz*(t*4-2)+tx*a],w=1.86;
    for(let k=0;k<n;k++){const y=level(k),f=k/n-.012,g=(k+1)/n;
      face(b,key,[p(f,-w,y),p(f,w,y),p(g,w,y),p(g,-w,y)],UP);face(b,key,[p(f,-w,y-thick),p(f,w,y-thick),p(f,w,y),p(f,-w,y)],[-tx*Math.sign(step),0,-tz*Math.sign(step)]);}
    face(b,'dark',[p(0,-w,s.h0-.16),p(0,w,s.h0-.16),p(1,w,s.h1-.16),p(1,-w,s.h1-.16)],DOWN);return;
  }
  // Boards fan out from the corner that both open sides share.
  const [fx,fz]=DIR[s.from],hx=cx+2*(fx+tx),hz=cz+2*(fz+tz),out=(t:number,y:number,r?:number):P3=>{const a=t*Math.PI/2,u=Math.cos(a),v=Math.sin(a),d=r??3.86/Math.max(u,v);return [hx-tx*u*d-fx*v*d,y,hz-tz*u*d-fz*v*d];};
  for(let k=0;k<n;k++){const y=level(k),f=k/n,g=(k+1)/n,mid=(f+g)/2*Math.PI/2,n0:P3=[tx*Math.sin(mid)*-1+fx*Math.cos(mid),0,-tz*Math.sin(mid)+fz*Math.cos(mid)];
    face(b,key,[out(f,y,.4),out(f,y),out(g,y),out(g,y,.4)],UP);face(b,key,[out(f,y-thick,.4),out(f,y-thick),out(f,y),out(f,y,.4)],n0);
    if(k%2)face(b,'dark',[out(f-1/n,y-step-.16,.4),out(f-1/n,y-step-.16),out(g,y-.16),out(g,y-.16,.4)],DOWN);}
}

// ---- Under the boards ----------------------------------------------------------------------------------------------
function ground(b:Bench,l:Look,p:Placed,fine:boolean,a:Around){
  // The water of the garden runs on below the stage, however far down it lies: only the basin is held up to the walk.
  const pool=a.wet&&l.pool==='water'?'pond':l.pool,deep=Math.min(DEEP-.06,a.level),foot=deep-.3;
  // Four sheets, none so large that sight could not hide it.
  for(const x of [-3,3])for(const z of [-4,4])b.box(x,deep-.015,z,6,.03,8,pool,PY);
  treads(b,shapeAt(p.plan,p.plan.rows[0].indexOf('v'),0)!,-4,-6,l.kerb,fine?6:4,.1);
  // The basin into which one falls: stone to the knee, black water to the shin, open only to its lane.
  if(l.pool==='water')b.box(-4,WATER-.02,-6,3.7,.03,3.7,pool,PY);
  const open=p.plan.mouths[1][2];for(const to of [0,2,3] as const){if(to===open)continue;const [dx,dz]=DIR[to];
    b.box(-4+dx*2,(.2+foot)/2,-6+dz*2,dx?.36:4,.2-foot,dz?.36:4,l.kerb,ALL&~NY);b.box(-4+dx*2,.24,-6+dz*2,dx?.44:4.08,.08,dz?.44:4.08,l.kerb,ALL&~NY);}
  // Under the stage goes nobody: a lower stone, over which one sees the posts stand.
  b.box(-4,(.1+foot)/2,-4,3.64,.1-foot,.3,l.kerb,PY|NZ|PZ);
  if(foot<-1){const [dx,dz]=DIR[open];b.box(-4+dx*1.98,(DEEP+foot)/2,-6+dz*1.98,dx?.1:4,DEEP-foot,dz?.1:4,l.kerb,ALL&~(PY|NY));}
}
function crag(kit:Kit,b:Bench,p:Placed,fine:boolean){
  const wide=columns(p.plan)===5,rock=(x:number,y:number,z:number,w:number,h:number,d:number)=>{const c=b.at([x,y,z]),t=p.turn&1;kit.rock(c[0],c[1],c[2],t?d:w,h,t?w:d);};
  rock(-3.9,.3,6.2,3.7,2.5,2.9);if(fine||wide)rock(-1.5,1.0,6.5,2.3,4.3,2.4);if(fine)rock(3.4,-.1,-6.1,3.2,1.5,2.5);
  if(wide){rock(-8.1,2.2,3.7,3.2,6.6,7.2);rock(8.2,1.2,-3,2.8,4.6,7);if(fine){rock(-8.2,.4,-4.6,2.9,2.8,5);rock(8.3,.3,4.6,2.6,2.4,5);}}
}
function stilts(b:Bench,l:Look,fine:boolean,water:number){
  const xs=fine?[-5.7,-3.2,-.8,1.7]:[-5.7,-2,1.7],zs=fine?[-3.5,-1.2,1.2,3.6]:[-3.5,.1,3.6],foot=Math.min(DEEP-.1,water-.25),head=TOP-.55;
  for(const x of xs)for(const z of zs)b.post(x,z,foot,head,fine?.16:.17,l.post,false,fine?8:5);
  // 貫: ties through the posts, their ends left long; every second one lower, as they wedge past each other.
  for(const [i,y] of (fine?[.75,2.05]:[1.4]).entries()){for(const z of zs)b.box(-2,y,z,7.8,.17,.09,l.tie,ALL&~NY&~(PX|NX));for(const x of xs)b.box(x,y+(i?-.2:.2),.05,.09,.17,7.8,l.tie,ALL&~(PZ|NZ));}
  // Crossed braces only where somebody looks at them, and never behind the falling body.
  const cross=(p:P3,q:P3)=>{b.beam(p,q,.08,.13,l.tie,false);b.beam([p[0],q[1],p[2]],[q[0],p[1],q[2]],.08,.13,l.tie,false);};
  const last=xs.length-1;for(let k=1;k<last;k++)cross([xs[k],.1,-3.62],[xs[k+1],3.1,-3.62]);
  for(let k=0;k<zs.length-1;k++)cross([-5.84,.1,zs[k]],[-5.84,3.1,zs[k+1]]);
  // Edge beams with their noses out, joists across them.
  for(const z of [zs[0],zs[zs.length-1]])b.box(-2,TOP-.42,z,7.9,.26,.2,l.tie);
  for(const x of [xs[0],xs[last]])b.box(x,TOP-.44,0,.2,.24,7.9,l.tie);
  if(fine)for(let x=-4.9;x<1.5;x+=.95)b.box(x,TOP-.23,0,.09,.12,7.7,l.tie,ALL&~(PY|PZ|NZ));
}
/** Boards of the stage, laid towards the drop. Before the gap they are worn through, broken off and hang. */
function deck(b:Bench,l:Look,fine:boolean){
  const n=fine?28:9,w=8/n,rear=fine?3.96:3.7,jag=(i:number)=>.07+.10*(((i*7.13)%1+1)%1),plank=(x:number,z0:number,z1:number,f:number)=>b.box(x,TOP-.03,(z0+z1)/2,w-.012,.06,z1-z0,l.board,f);
  for(let i=0;i<n;i++){
    const x=-6+(i+.5)*w,broken=fine&&Math.abs(x-GAP.x)<GAP.w/2,end=-4-(broken?-.08-.35*jag(i*3+1):jag(i));
    // No timber is eight metres long: they meet over a joist, never two beside each other over the same one.
    if(!fine){plank(x,end,rear,PY|NZ);continue;}
    const joint=.2+(i*2%3)*.95,first=broken&&i%3===1?end+.7:end;plank(x,first,joint-.006,PY|NZ|(broken?NY:0));plank(x,joint+.006,rear,PY);
  }
  for(const x of [-4,0])for(const z of [-2,2])b.box(x,TOP-.075,z,4,.02,4,'dark',NY);
  // Three boards that hang by one nail each: this is where it gives way, and people have gone.
  const hang=(x:number,drop:number,out:number,twist:number)=>b.beam([x,TOP-.05,-3.98],[x+twist,TOP-drop,-4-out],.22,.045,l.board);
  hang(-4.5,.85,.42,.06);hang(-3.95,.5,.62,-.05);if(fine)hang(-3.42,1.15,.2,.03);
  // Light from below stands in the cracks.
  if(fine)for(const [x,z,d] of [[-4.86,-2.6,1.5],[-4.0,-2.35,1.9],[-3.14,-2.7,1.1]])b.box(x,TOP+.004,z,.022,.004,d,'light',PY);
}
function stair(b:Bench,l:Look,p:Placed,fine:boolean,h:Ground,water:number){
  const DEEP=Math.min(-.5,water-.25);
  const i=p.plan.mouths[0][0],foot=p.plan.mouths[0][2];
  treads(b,shapeAt(p.plan,i,3)!,4,6,l.board,fine?10:6,.09);treads(b,shapeAt(p.plan,i,2)!,4,2,l.board,fine?10:6,.09);treads(b,shapeAt(p.plan,i,1)!,4,-2,l.board,fine?8:6,.09);
  for(const x of [2.12,5.88]){
    b.beam([x,B-.2,4],[x,2*B-.2,0],.12,.36,l.tie,false);if(foot===1||x<3)b.beam([x,foot===1?-.2:h(2.3,7.7)-.2,8],[x,B-.2,4],.12,.36,l.tie,true);
    for(const [z,y] of [[4,B],[0,2*B]])b.box(x,(DEEP+y-.36)/2,z,.17,y-.36-DEEP,.17,l.post,ALL&~(PY|NY));}
  b.box(5.88,(DEEP+TOP-1)/2,-3.8,.17,TOP-1-DEEP,.17,l.post,ALL&~(PY|NY));b.box(5.88,1.1,-1.9,.09,.17,3.7,l.tie,ALL&~NY);b.box(4,1.1,-3.8,3.7,.17,.09,l.tie,ALL&~NY);
  // The pier in which the stair turns carries the corner of the hall: a cabinet nobody has opened for long.
  b.box(2,(DEEP+TOP)/2,0,1,TOP-DEEP,1,l.kerb,ALL&~(PY|NY));b.box(2,TOP+1.1,0,.96,2.2,.96,l.back,ALL&~NY);
  for(const y of [.12,2.2])b.box(2,TOP+y,0,1.08,.12,1.08,l.tie);if(fine)socket(b,2,0,1.02,l.tie);
  for(const [dx,dz] of fine?[[-1,0],[0,-1]]:[[-1,0]]){b.box(2+dx*.485,TOP+1.18,dz*.485,dx?.02:.62,1.3,dz?.02:.62,l.tie,ALL&~(PY|NY));b.box(2+dx*.5,TOP+1.18,dz*.5,dx?.012:.03,1.24,dz?.012:.03,l.cap,ALL);}
}
function rails(b:Bench,l:Look,p:Placed,fine:boolean,h:Ground,deep:number){
  const r=(a:readonly [number,number],c:readonly [number,number],dx:number,dz:number,first=true,last=true)=>rail(b,l,fine,h,a,c,dx,dz,first,last),foot=p.plan.mouths[0][2];
  r([-5.9,-4],[-4.8,-4],0,1,true,false);r([-3.2,-4],[2,-4],0,1,false);r([-5.9,-4],[-5.9,3.9],1,0,false);r([-5.9,3.9],[2,3.9],0,-1,false);r([2,.5],[2,3.9],-1,0,false,false);
  r([2,-4],[5.9,-4],0,1,false);r([5.9,-4],[5.9,0],-1,0,false);r([5.9,0],[5.9,4],-1,0,false,foot!==1);
  if(foot===1)r([5.9,4],[5.9,7.9],-1,0,false);else r([2.1,7.9],[6,7.9],0,-1,false);
  r([2.1,4],[2.1,7.9],1,0);r([2.1,.5],[2.1,4],1,0,false,false);
  if(foot!==1)b.box(6,(2.35+deep)/2,4,.94,2.35-deep,.94,l.kerb,ALL&~NY);
  // Two taller posts say that this is no hole in the rail but a place.
  for(const x of [-4.8,-3.2]){b.box(x,TOP+.62,-4,.2,1.24,.2,l.post,ALL&~(PY|NY));b.box(x,TOP+1.29,-4,.27,.12,.27,l.cap);if(fine)socket(b,x,-4,.25,l.cap);}
}

// ---- The hall ------------------------------------------------------------------------------------------------------
const HALL={x:-2,z:1.95,lx:5.25,ez:3.2,ye:6.95,yr:10.05,wx:3.85,wz:1.95} as const;
type Shell={gable:number;lift:number;sag:number;along:number;across:number;rafters:number;stripe?:MaterialKey;edge:number;/** straight down to the wall, no curve to see */ribs?:boolean};
/** 入母屋 over a rectangle: long sides run up to the ridge, short ones end below a gable. `gable` 1 is a plain hip. */
function* shell(b:Bench,l:Look,o:Shell):Generator<void>{
  const {x:cx,z:cz,lx,ez,ye,yr,wx,wz}=HALL,g=o.gable,over=g<1?.34:0,crest=lx-g*ez+over;
  const y=(u:number,v:number)=>ye+(yr-ye)*(v-o.sag*4*v*(1-v)*(1-v*.35))+o.lift*Math.pow(Math.abs(u),3.2)*(1-v)*(1-v);
  const steps=g<1?[0,g/2,g,(1+g)/2,1]:[0,1/3,2/3,1];
  for(const [a,c] of [[1,0],[0,1],[-1,0],[0,-1]] as const){
    const long=a!==0,E=long?ez:lx,L=long?lx:ez,wall=long?wz:wx,side=long?wx:wz,n=long?o.along:o.across,f=(u:number,out:number,h:number):P3=>[cx+a*u+c*out,h,cz-c*u+a*out],off:P3=[c,.6,a];
    for(let r=0;r+1<steps.length;r++){const v0=steps[r],v1=steps[r+1];if(!long&&v0>=g)break;
      const w0=v0>=g&&g<1?crest:L-v0*ez,w1=v0>=g&&g<1?crest:L-v1*ez;
      for(let k=0;k<n;k++){const u0=-1+2*k/n,u1=-1+2*(k+1)/n,q=[f(u0*w0,E-v0*ez,y(u0,v0)),f(u1*w0,E-v0*ez,y(u1,v0)),f(u1*w1,E-v1*ez,y(u1,v1)),f(u0*w1,E-v1*ez,y(u0,v1))] as const;
        if(o.ribs){if(k)b.beam(q[0],q[3],.06,.09,l.skin,false);}else face(b,o.stripe&&k&1?o.stripe:l.skin,q,off,[q[0],q[3]]);}
    }
    for(let k=0;k<n;k++){const u0=-1+2*k/n,u1=-1+2*(k+1)/n,h0=y(u0,0),h1=y(u1,0),t=o.edge;
      face(b,l.edge,[f(u0*L,E,h0-t),f(u1*L,E,h1-t),f(u1*L,E,h1+.03),f(u0*L,E,h0+.03)],[c,0,a]);
      if(!o.ribs)face(b,l.tie,[f(u0*L,E,h0-t),f(u1*L,E,h1-t),f(u1*side,wall,ye-.02),f(u0*side,wall,ye-.02)],DOWN);}
    if(o.rafters){const m=Math.round(2*L/o.rafters);for(let k=1;k<m;k++){const u=(-1+2*k/m)*(L-.1),inner=Math.max(wall,E-(L-Math.abs(u)));if(E-inner<.4)continue;b.beam(f(u,inner,ye-.08),f(u,E-.1,y(u/L,0)-o.edge-.05),.07,.09,l.post,true,false);}}
  }
  yield;
  // Hip ridges, gables with their boards, and the ridge with an end piece on either side.
  const hips=g<1?2:3;for(const sx of [-1,1])for(const sz of [-1,1])for(let r=0;r<hips;r++){const v0=g*r/hips,v1=g*(r+1)/hips;b.beam([cx+sx*(lx-v0*ez),y(1,v0)+.06,cz+sz*ez*(1-v0)],[cx+sx*(lx-v1*ez),y(1,v1)+.06,cz+sz*ez*(1-v1)],.16,.18,l.edge,r===0);}
  if(g<1)for(const s of [-1,1]){const x=cx+s*(lx-g*ez),X=cx+s*(crest-.05),w=ez*(1-g),m=(1+g)/2,q=(v:number,sz:number,d:number,xx:number):P3=>[xx,y(0,v)-d,cz+sz*ez*(1-v)];
    face(b,l.back,[q(g,-1,.05,x),q(g,1,.05,x),q(1,1,.05,x),q(1,-1,.05,x)],[s,0,0],[[x,ye,cz],[x,yr,cz]]);
    for(const sz of [-1,1]){b.beam(q(g,sz,.08,X),q(m,sz,.08,X),.07,.26,l.tie);b.beam(q(m,sz,.08,X),q(1,sz,.08,X),.07,.28,l.tie);
      face(b,l.tie,[q(g,sz,.02,x),q(g,sz,.02,X),q(1,sz,.02,X),q(1,sz,.02,x)],DOWN);}
    for(const t of [-.5,0,.5])b.box(x+s*.03,(y(0,g)+y(0,1-Math.abs(t)*(1-g)))/2-.1,cz+t*w,.05,y(0,1-Math.abs(t)*(1-g))-y(0,g)-.1,.09,l.tie,ALL&~(PY|NY));
    b.box(X,yr-.36,cz,.09,.34,.3,l.cap);}
  const r=g<1?crest:lx-ez,top=y(0,1);for(const s of [-1,1])b.box(cx+s*(r/2+.04),top+.12,cz,r+.08,.32,.3,l.edge,ALL&~(PX|NX));for(const s of [-1,1])b.box(cx+s*(r+.1),top+.2,cz,.16,.52,.42,l.edge);
  if(!o.ribs)for(const x of [cx-wx/2,cx+wx/2])b.box(x,ye-.03,cz,wx,.02,2*wz,l.back,NY);
}
/** Posts, ties and bracket sets that carry it; blinds half let down at the back, over them the dark. */
function frame(b:Bench,l:Look,fine:boolean,brackets:boolean){
  const {ye}=HALL,head=ye-(brackets?.5:.14),xs=[-5.72,-2,1.72],zs=[0,3.75];
  for(const x of xs)for(const z of zs)if(!(x>1&&z===0)){b.post(x,z,TOP,head,.15,l.post,false,fine?7:5);b.lathe([[.19,0],[.155,SEAM+.03]],TOP,l.cap,fine?7:5,x,z);}
  b.box(2,(TOP+2.2+head)/2,0,.3,head-TOP-2.2,.3,l.post,ALL&~(PY|NY));
  for(const z of zs){b.box(-2,head-.14,z,7.8,.24,.12,l.tie,ALL&~(PX|NX));if(fine)b.box(-2,TOP+2.12,z,7.5,.1,.16,l.tie,ALL&~(PX|NX));}
  for(const x of [xs[0],xs[2]])b.box(x,head-.14,1.9,.12,.24,3.8,l.tie,ALL&~(PZ|NZ));
  if(brackets)for(const x of xs)for(const z of zs)b.bracket(x,head,z,0,z?1:-1,.38,0,l.post);
  // Bodies and eyes pass under the blinds in thought only: a mask in the lane behind sees what the rail lets it see.
  for(const x of [-3.86,-.14]){b.box(x,head-.62,3.68,3.3,.72,.03,l.back==='wood'?'rope':l.back,ALL&~(PX|NX));b.box(x,head-1.02,3.68,3.36,.1,.1,l.tie,ALL&~(PX|NX));}
}
function lamps(b:Bench,l:Look,fine:boolean){
  const cord=(x:number,y0:number,y1:number,z:number)=>b.box(x,(y0+y1)/2,z,.03,y1-y0,.03,'dark',ALL&~(PY|NY));
  if(l.roof==='none'){b.box(-4,TOP+.8,3.5,.1,1.6,.1,l.post);andon(b,-4,TOP+1.85,3.5,.34,fine);b.fixture(-4,5.6,1.6,l.light,5);}
  else{andon(b,-4,5.72,.35,.42,fine);cord(-4,6.05,6.75,.35);b.fixture(-4,5.6,0,l.light,7);}
  // The one on the front rail stands over the pool and not over the boards, and so it lights what is higher than a storey:
  // posts, brackets, the inside of the roof, and the faces of those who look out.
  b.box(.2,TOP+.62,-4.12,.1,1.24,.1,l.post,ALL&~(PY|NY));andon(b,.2,TOP+1.5,-4.12,.3,false);b.fixture(.2,TOP+1.55,-4.15,l.light,10);
  // The map of the light goes by storeys, and a lamp over boards belongs to the one below: the great lantern stands in it a
  // second time, a step beyond the rail, for everything over the visitor's knees.
  b.fixture(-6.9,5.6,.35,l.light,12);
  andon(b,-4,3.02,-3.05,.26,fine);cord(-4,3.2,3.6,-3.05);b.fixture(-4,3.3,-3,l.under,2.5);
  andon(b,2.34,2.35,7.5,.26,fine);b.box(2.2,2.68,7.7,.5,.06,.06,'dark');b.box(2.1,1.6,7.88,.12,2.4,.12,l.post);b.fixture(2.5,2.4,7.4,l.light,4);
}
function* hall(b:Bench,l:Look,fine:boolean):Generator<void>{
  const {x,z,wx,wz,ye}=HALL;
  switch(l.roof){
    case 'hip':frame(b,l,fine,fine);yield;yield* shell(b,l,{gable:.5,lift:.42,sag:.13,along:fine?6:4,across:fine?4:2,rafters:fine?1.2:0,edge:.16});break;
    // 茅葺き: a thick soft edge, hardly any curve, and no brackets: this was built by the people who use it.
    case 'thatch':frame(b,l,fine,false);yield;yield* shell(b,l,{gable:.72,lift:.12,sag:.05,along:fine?6:4,across:fine?4:2,rafters:fine?.8:0,edge:.42});break;
    case 'tent':frame(b,l,fine,false);yield;yield* shell(b,l,{gable:1,lift:.3,sag:.2,along:fine?12:6,across:fine?8:4,rafters:0,stripe:'circusIvory',edge:.34});
      // The spring board: a metre more over the water, for whoever does it for applause.
      b.box(-4,TOP+.05,-4.3,.7,.07,1.7,'circusIvory');b.box(-4,TOP+.09,-5.05,.7,.02,.2,'circusRed');break;
    case 'glass':frame(b,l,fine,false);yield;yield* shell(b,l,{gable:1,lift:0,sag:-.1,along:fine?8:4,across:fine?6:2,rafters:0,edge:.12,ribs:true});break;
    case 'sheet':{frame(b,l,fine,false);const n=fine?10:4,w=(2*wx+1.6)/n;
      for(let i=0;i<n;i++){const u=x-wx-.8+(i+.5)*w;b.beam([u,ye+.5+(i&1?.05:0),z-wz-1.3],[u,ye+1.5+(i&1?.05:0),z+wz+.7],w+.03,.05,l.skin);}
      for(const u of [-5.6,-2,1.6]){b.beam([u,ye+.32,z-wz-1],[u,ye+1.32,z+wz+.5],.12,.18,l.post);b.beam([u,ye-.1,z-wz],[u,ye+1,z+wz],.07,.1,l.post,false);b.beam([u,ye+1,z+wz],[u,ye-.1,z+wz],.1,.1,l.post,false);}
      // Two pumps that have run dry, with one pipe that still goes down through the boards.
      for(const u of [-3.7,-.7]){b.lathe([[.5,0],[.5,.2],[.36,.26],[.36,1.0],[.44,1.05],[.44,1.2],[.2,1.45],[0,1.5]],TOP,'steel',fine?12:7,u,3.2);b.post(u+.62,3.4,DEEP,ye+.6,.09,'rust',false,fine?8:5);}
      break;}
    case 'box':{frame(b,l,fine,false);
      // An opera box: cornice, valance in scallops, curtains gathered at every post.
      b.box(x,ye+.28,z,7.9,.56,2*wz+.9,l.back,ALL&~NY);for(const [y,o,h] of [[ye+.62,.14,.16],[ye+.02,.08,.12]])for(const s of [-1,1]){b.box(x,y,z+s*(wz+.45+o/2),7.9,h,.12+o,l.edge);b.box(x+s*(3.95+o/2),y,z,.12+o,h,2*wz+.9,l.edge);}
      b.box(x,ye-.02,z,7.7,.02,2*wz+.8,l.back,NY);b.lathe([[1.1,0],[1.0,.3],[.5,.62],[.2,.8],[.26,1.0],[0,1.3]],ye+.7,l.edge,fine?12:6,x,z);
      const n=fine?10:5;for(let i=0;i<n;i++){const w=7.6/n,u=x-3.8+(i+.5)*w;b.beam([u-w/2,ye-.2,z-wz-.3],[u,ye-.42,z-wz-.3],.05,.42,l.skin,false);b.beam([u,ye-.42,z-wz-.3],[u+w/2,ye-.2,z-wz-.3],.05,.42,l.skin,false);}
      for(const u of [-5.55,-2.2,-1.8,1.35])for(const k of fine?[-1,0,1]:[0])b.beam([u+k*.13,ye-.1,-.12-.05*(k&1)],[u+k*.05,TOP+1.35,-.1],.13,.1,l.skin,false),b.beam([u+k*.05,TOP+1.35,-.1],[u+k*.11,TOP+.05,-.12-.05*(k&1)],.13,.1,l.skin,false);
      break;}
    case 'none':
      // A balcony that has lost its house: the window still slides, washing poles, the box that cools nothing.
      for(const u of [-3.4,-.6]){for(const s of [-.72,.72])b.box(u+s,TOP+1.05,3.55,.07,2.1,.08,'steel');for(const y of [.05,2.1])b.box(u,TOP+y,3.55,1.5,.07,.08,'steel');}
      b.box(-2.72,TOP+1.05,3.6,1.3,2,.03,'parallelWindow');b.box(1.0,TOP+.36,3.4,.86,.68,.42,'parallelPaint');b.lathe([[.27,0],[.27,.02],[0,.02]],TOP+.7,'steel',fine?12:6,1.0,3.4);
      for(const u of [-5.5,.2]){b.box(u,TOP+1.1,1.2,.06,2.2,.06,'steel');b.box(u,TOP+2.1,1.2,.06,.06,.5,'steel');}b.box(-2.65,TOP+2.18,1.36,6.2,.045,.045,'steel');b.box(-2.65,TOP+2.18,1.04,6.2,.045,.045,'steel');
  }
}
/** What only one place has. */
function extras(b:Bench,skin:Skin,l:Look,fine:boolean){
  if(skin.stage==='outer'){
    // The house in the tree: the trunk comes up through the rock behind the hall and holds what the posts no longer do.
    b.lathe(fine?[[1.5,-.6],[1.05,.3],[.8,1.4],[.72,3.4],[.62,5.6],[.5,7.4],[.34,9.2]]:[[1.2,-.2],[.75,2.4],[.34,9.2]],0,'wood',fine?9:5,-2.4,5.7);
    for(const [x,y,z] of [[-6.6,8.6,6.6],[1.9,9.1,6.9],[-3.4,9.9,7.6]])b.beam([-2.4,6.4,5.7],[x,y,z],.26,.26,'wood');
  }
  if(skin.stage==='error'){
    // 鏡板: the back wall of a noh stage. The pine on it leans over the gap, the wrong way for every wind there is.
    b.box(-2,TOP+1.45,3.72,7.3,1.7,.05,'paper',NZ|PZ);let x=-.8,y=TOP+.7;
    for(const [dx,dy] of [[-.6,.46],[-.9,.34],[-1.1,.3]]){b.beam([x,y,3.67],[x+dx,y+dy,3.67],.03,.19,'dark',false);x+=dx;y+=dy;b.beam([x+.62,y+.24,3.655],[x-.5,y+.2,3.655],.03,.4,'black',false);}
  }
  if(skin.stage==='mountain')for(const [x,z] of fine?[[-5.2,-5.4],[-2.7,-6.6],[-5.3,-7.2]]:[[-5.2,-5.4]])b.box(x,-.08,z,.5,.3,.42,'rock');
}

function* build(kit:Kit,p:Placed,skin:Skin):Generator<void>{
  const whole=bench(kit,p.centre.x,p.centre.z,p.turn),b=kit.mountain?thrifty(whole):whole,l=lookOf(skin.stage),fine=!kit.mobile&&skin.fine,a=around(kit,p),lift=planLift(p.plan),h:Ground=(x,z)=>lift(x,z)??0,rest=()=>b.done();
  // What reaches out over a neighbouring deck is still part of the ground storey, so `kit.ground` stays as it is.
  ground(b,l,p,fine,a);if(l.crag||columns(p.plan)===5)crag(kit,b,p,fine);rest();yield;
  stilts(b,l,fine,a.level);rest();yield;
  deck(b,l,fine);stair(b,l,p,fine,h,a.level);rest();yield;
  rails(b,l,p,fine,h,Math.min(-.55,a.level-.25));lamps(b,l,fine);extras(b,skin,l,fine);rest();yield;
  for(const _ of hall(b,l,fine)){rest();yield;}
  rest();
}
/** Stage on stilts, and an arrow that only goes down. */
const MARK=['............','....######..','..##########','....#....#..','....#....#..','.#..########','.#..#.#.#.#.','.#..##.#.##.','###.#.#.#.#.','.#..##.#.##.','....#.#.#.#.','~~~~~~~~~~~~'.replaceAll('~','#')];
const kind:Kind={id:'butai',name:id=>id==='mountain'?'投入堂':'舞台',plans:[stage(1,3),stage(1,2),stage(0,3),stage(0,2)],max:2,top:10.4,underDeck:false,
  tris:{high:5000,phone:2100,crown:1600},mark:()=>MARK,build};
/** What 霧嶺 enters under its name in the list of the first courts. */
export const thrownHall:Court={name:'投入堂',plan:courtPlan,top:10.4,tris:{high:5000,phone:2400,crown:1600},mark:MARK,build};
export default kind;
