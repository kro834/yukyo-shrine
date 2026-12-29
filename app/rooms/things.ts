import type {MaterialKey} from '../world-materials.ts';
import {ALL,NY,PY,PZ,flowing,slack,type Craft,type Pose,type V} from './craft.ts';
import type {Nook,Setting} from './setting.ts';
import {STRETCH} from './setting.ts';

/** Small things of the house that more than one sentence needs. Each stands at the height 0 of the pose it is given. */

/** Something stuffed: a futon, a cushion, a pillow. Its edge bulges and its top gives way in the middle. */
export function pad(c:Craft,w:number,h:number,d:number,key:MaterialKey,at:Pose={},sag=.18){
  const n=c.fine?16:10,ring=(share:number,y:number,k:number):V=>{const a=share*Math.PI*2,x=Math.cos(a),z=Math.sin(a),f=.34;return [Math.sign(x)*Math.abs(x)**f*w/2*k,y,Math.sign(z)*Math.abs(z)**f*d/2*k];};
  const rows:[number,number][]=c.fine?[[.90,0],[1,h*.32],[1,h*.66],[.93,h*.94],[.62,h*(1-sag*.4)],[.02,h*(1-sag)]]:[[.92,0],[1,h*.5],[.90,h*.95],[.02,h*(1-sag)]];
  c.pose(at,()=>c.sheet(n,rows.length-1,(u,v)=>{const [k,y]=rows[Math.round(v*(rows.length-1))];return ring(u,y,k);},key,true));
}
/** A wooden clog, heel towards +z. `far`: only what one sees of it from a few steps away. */
export function clog(c:Craft,at:Pose,strap:MaterialKey='red',far=false){
  c.pose(at,()=>{
    if(far&&!c.fine){c.box(0,.042,0,.092,.06,.225,'wood',ALL&~NY);c.sheet(1,1,(u,v)=>[(u-.5)*.085*v,.076+.03*v,-.07+.10*v],strap,true);return;}
    c.box(0,.062,0,.092,.02,.225,'wood',ALL&~(far?NY:0));for(const z of far?[-.055]:[-.055,.055])c.box(0,.026,z,.086,.052,.022,'wood',far?ALL&~NY&~PY&~PZ:ALL&~NY);
    if(!far)for(const s of [-1,1])c.limb([[0,.074,-.068],[s*.030,.104,-.01],[s*.036,.074,.05]],.007,3,strap,false);
    else c.sheet(2,1,(u,v)=>[(u-.5)*.08*v,.076+.03*v,-.07+.10*v],strap,true);
  });
}
export const pair=(c:Craft,x:number,z:number,ry:number,strap:MaterialKey='red',far=false,y=0)=>c.pose({x,y,z,ry},()=>{for(const s of [-1,1])clog(c,{x:s*.062,z:s*.012,ry:s*.05},strap,far);});
/** A pail of staves with two hoops and a bail. */
export function pail(c:Craft,at:Pose,{r=.16,h=.26,water=false,bail=true}:{r?:number;h?:number;water?:boolean;bail?:boolean}={}){
  const n=c.fine?14:8;c.pose(at,()=>{
    c.lathe([[r*.84,0],[r,h],[r*.90,h],[r*.78,water?h*.74:.03],[0,water?h*.74:.03]],n,'wood');if(water)c.lathe([[r*.86,h*.76],[0,h*.76]],n,'water');
    for(const y of [.2,.72])c.hoop(r*(.845+.155*y)+.004,.008,'dark',{y:h*y},n,3);
    if(bail){for(const s of [-1,1])c.box(s*r*.97,h+.05,0,.022,.14,.05,'wood');c.box(0,h+.105,0,r*2,.022,.03,'wood');}
  });
}
/** A lidded box with a cord round it. */
export function tiedBox(c:Craft,w:number,h:number,d:number,key:MaterialKey,at:Pose,cord:MaterialKey|null='rope'){
  c.pose(at,()=>{c.box(0,h*.41,0,w,h*.82,d,key,ALL&~NY);c.box(0,h*.90,0,w+.02,h*.2,d+.02,key);if(cord){c.box(0,h/2+.002,0,.022,h+.012,d+.034,cord,ALL&~NY);c.box(0,h/2+.004,0,w+.034,h+.012,.022,cord,ALL&~NY);}});
}
/** A bowl, a cup, a dish. */
export const bowl=(c:Craft,at:Pose,r=.065,h=.055,key:MaterialKey='black',inside:MaterialKey='red')=>{const n=c.fine?12:7;c.lathe([[r*.45,0],[r*.5,h*.16],[r*.86,h*.5],[r,h]],n,key,at);c.lathe([[r,h],[r*.80,h*.5],[0,h*.24]],n,inside,at);};
/** A tray on four short legs. */
export function tray(c:Craft,at:Pose,w=.36,h=.16,key:MaterialKey='black'){
  c.pose(at,()=>{c.box(0,h-.012,0,w,.024,w,key);for(const s of [-1,1]){c.box(0,h+.014,s*(w/2-.008),w,.03,.016,'red');c.box(s*(w/2-.008),h+.014,0,.016,.03,w-.032,'red');for(const z of [-1,1])c.box(s*w*.38,(h-.024)/2,z*w*.38,.026,h-.024,.026,key,ALL&~NY);}});
}
/** A coil of rope lying on the floor. */
export function coil(c:Craft,at:Pose,r=.26,rounds=3,thick=.022,key:MaterialKey='rope'){
  const n=c.fine?14:8,line=Array.from({length:Math.round(rounds*n)+1},(_,i)=>{const a=i/n*Math.PI*2,k=r*(1-.10*(i/n%1.7));return [Math.cos(a)*k,thick+Math.floor(i/n)*thick*1.55+(i%n)/n*thick*1.4,Math.sin(a)*k] as V;});c.pose(at,()=>c.limb(line,thick,c.fine?5:4,key));
}
/** Straw rope with its paper lightnings, hung between two points. */
export function sacred(c:Craft,p:V,q:V,sag:number,papers=4,thick=.03){
  const line=slack(p,q,sag,c.fine?10:6);c.limb(line,s=>thick*(.6+.7*Math.sin(Math.PI*s)),c.fine?6:4,'rope',false);
  const yaw=Math.atan2(-(q[2]-p[2]),q[0]-p[0]);
  for(let i=0;i<papers;i++){const t=(i+.5)/papers,o=slack(p,q,sag,40)[Math.round(t*40)];c.pose({x:o[0],y:o[1]-thick,z:o[2],ry:yaw},()=>c.sheet(1,c.fine?4:2,(u,v)=>{const n=c.fine?4:2,j=Math.round(v*n);return [(u-.5)*.09+(j%2?.05:0),-v*.34,.012*(j%2)];},'paper'));}
}
/** A sheet of cloth thrown over the edge of something or lying on the floor in folds: a path of points and its width. */
export function trail(c:Craft,path:readonly V[],width:number|((s:number)=>number),key:MaterialKey,fold=.02,seed=0){
  const line=flowing(path,c.fine?4:2),n=line.length-1,wide=(s:number)=>typeof width==='number'?width:width(s);
  c.sheet(c.fine?6:3,n,(u,v)=>{const i=Math.round(v*n),p=line[i],e=line[Math.max(0,i-1)],f=line[Math.min(n,i+1)],l=Math.hypot(f[0]-e[0],f[2]-e[2])||1,sx=-(f[2]-e[2])/l,sz=(f[0]-e[0])/l,a=(u-.5)*wide(v),up=fold*(.5+.5*Math.sin(u*13+v*17+seed)*Math.cos(v*9-u*5+seed*2));return [p[0]+sx*a,p[1]+up+.006,p[2]+sz*a];},key);
}
/** Lattice paper leaves of a door, taken out and leant against something: the top towards −z at the wall behind. */
export function leaf(c:Craft,at:Pose,w=.88,h=1.86,key:MaterialKey='paper',lattice=true){
  c.pose(at,()=>{const f=.04;for(const s of [-1,1]){c.box(s*(w-f)/2,h/2,0,f,h,.032,'dark',ALL&~NY);c.box(0,s>0?h-f/2:f/2+.001,0,w-f*2,f,.032,'dark');}
    c.box(0,h/2,-.004,w-f*2,h-f*2,.006,key);if(lattice){const n=c.fine?4:2;for(let i=1;i<=n;i++)c.box(0,h*i/(n+1),.006,w-f*2,.012,.014,'dark');if(c.fine)for(const s of [-.5,.5])c.box(s*w*.33,h/2,.006,.012,h-f*2,.014,'dark');}});
}
/** Folded screen: leaves of paper in dark frames, standing in a zigzag from `x1` to `x2`. */
export function screen(c:Craft,at:Pose,leaves:number,w:number,h:number,key:MaterialKey='paper',fold=.42){
  c.pose(at,()=>{const run=w*Math.cos(fold);
    for(let i=0;i<leaves;i++)c.pose({x:(i-(leaves-1)/2)*run,z:0,ry:i%2?fold:-fold},()=>{c.box(0,h/2+.01,0,w-.03,h-.05,.022,key);for(const s of [-1,1]){c.box(s*(w/2-.016),h/2,0,.032,h,.034,'black',ALL&~NY);c.box(0,s>0?h-.016:.018,0,w-.06,.032,.034,'black');}});});
}
/** Chest with iron corners, 1 m of it against a wall. */
export function chest(c:Craft,at:Pose,w=1,h=.95,d=.44,rows=3){
  c.pose(at,()=>{c.box(0,h/2,0,w,h,d,'wood',ALL&~NY);c.box(0,h+.012,0,w+.03,.024,d+.03,'dark');
    for(let r=0;r<rows;r++){const y=.05+(h-.08)*(r+.5)/rows,dh=(h-.08)/rows-.025;for(const s of r===rows-1?[0]:[-.25,.25]){const dw=(s?w/2:w)-.05;c.box(s*w*.96,y,-d/2-.006,dw,dh,.014,'dark');c.box(s*w*.96,y,-d/2-.018,.10,.022,.014,'steel');}}
    for(const s of [-1,1])for(const y of [.05,h-.05])c.box(s*(w/2-.04),y,-d/2-.004,.09,.09,.022,'steel');});
}

/** What stands along the walls of the corners that nobody furnished: one or two quiet things a room, never a store of them.
 * The wall lies at z 0, the thing on the −z side of it, `x` metres from the corner. */
export type Trifle=(r:Setting,c:Nook,x:number)=>void;
const against=(c:Nook,x:number,w:number,d:number,h:number,make:()=>void)=>{c.pose({x:-x,z:-d/2-.02},make);const deep=Math.min(d+.02,c.deep);c.block(-x,-deep/2,w,deep,h);};
export const TRIFLES={
  chest:((r,c,x)=>against(c,x,1.06,.46,1,()=>chest(c,{ry:0},1,r.between(.8,1.1)))) as Trifle,
  leaves:((r,c,x)=>against(c,x,1.5,.34,1.9,()=>{for(let i=0;i<3;i++)leaf(c,{x:-.32+i*.3+r.between(-.05,.05),z:.10-i*.10,rx:.075+i*.012},.86,1.84,i===1?'plaster':'paper',i!==1);})) as Trifle,
  cushions:((r,c,x)=>against(c,x,.6,.6,.7,()=>{const n=c.fine?6:5;for(let i=0;i<n;i++)pad(c,.54,.09,.54,(['red','linen','tatamiTrim'] as const)[(i*2+1)%3],{x:r.between(-.02,.02),y:i*.082,z:r.between(-.02,.02),ry:r.between(-.12,.12)});})) as Trifle,
  mats:((r,c,x)=>against(c,x,1.3,.36,1.9,()=>{for(let i=0;i<3;i++)c.pose({x:-.36+i*.36,z:.02-.03*i,rx:.07,rz:r.between(-.05,.05)},()=>{c.lathe([[0,0],[.14,.0],[.145,.05],[.145,1.75],[.12,1.8],[0,1.8]],c.fine?11:7,'tatami');for(const y of [.45,1.3])c.hoop(.148,.012,'rope',{y},c.fine?10:6,3);});})) as Trifle,
  umbrellas:((r,c,x)=>against(c,x,.7,.4,1,()=>{c.lathe([[.16,0],[.21,.08],[.17,.42],[.19,.5],[.155,.5],[.13,.1]],c.fine?12:8,'pottery');for(let i=0;i<4;i++)c.pose({x:(i-1.5)*.05,z:.03*(i%2),y:.08,rz:(1.5-i)*.09+r.between(-.03,.03),rx:.06},()=>{c.lathe([[.012,0],[.055,.10],[.032,.66],[.014,.72]],6,(['red','paper','black','paper'] as const)[i]);c.pole([0,.7,0],[0,1.0,0],.011,'wood',5);});})) as Trifle,
  buckets:((r,c,x)=>against(c,x,.9,.42,.6,()=>{pail(c,{x:-.24});pail(c,{x:.2,z:.02,ry:.6});pail(c,{x:-.02,y:.27,z:-.02,ry:1.1,rx:r.between(-.03,.03)},{bail:false});})) as Trifle,
  boxes:((r,c,x)=>against(c,x,1.1,.5,1,()=>{tiedBox(c,.5,.34,.42,'wood',{x:-.26,ry:r.between(-.06,.06)});tiedBox(c,.46,.30,.40,'wood',{x:-.24,y:.35,ry:r.between(-.2,.2)});tiedBox(c,.52,.42,.40,'black',{x:.28,ry:r.between(-.1,.1)},'red');})) as Trifle,
  jars:((_r,c,x)=>{against(c,x,1.15,.46,.9,()=>{for(const [i,s] of [1,.78,.9].entries())c.pose({x:-.38+i*.38,z:i%2?.03:-.02,scale:s},()=>{c.lathe([[.10,0],[.15,.05],[.205,.30],[.19,.48],[.12,.60],[.125,.64]],c.fine?14:8,'pottery');if(i===1){c.lathe([[0,.655],[.12,.645]],8,'black');return;}c.lathe([[.15,.60],[.14,.67],[.10,.69],[0,.695]],c.fine?12:7,'paper');c.hoop(.13,.010,'rope',{y:.625},c.fine?10:6,3);});});}) as Trifle,
};
/** One or two of them, at a wall that has room for it. */
export function trifles(r:Setting,names:readonly (keyof typeof TRIFLES)[],share=.75){
  for(const [i,c] of r.corners().entries()){
    if(!r.chance(share)||i&&!r.fine&&r.hw*r.hd>50)continue;const make=TRIFLES[names[Math.floor(r.random()*names.length)]],x=r.between(1.1,STRETCH-.95);
    if(c.x)make(r,c,x);
  }
}
/** Dust sheets of straw on the floor in front of a thing: gives a large piece its own ground. */
export const matting=(c:Craft,w:number,d:number,at:Pose={},key:MaterialKey='tatami')=>c.pose(at,()=>c.box(0,.012,0,w,.018,d,key,ALL&~NY));
