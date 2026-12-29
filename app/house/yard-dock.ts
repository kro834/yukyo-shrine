import * as THREE from 'three';
import {NY,PY} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import {boulder,dyed,limb,set,type Rgb} from './court-shapes.ts';
import {chance} from './ground-plan.ts';
import type {Bay,Scene} from './yard-bays.ts';
/** 道具蔵: what is left of all the plays that nobody gives any more. The tower stands behind the scenery: a painted evening across the widest
 * wall with the moon hung before it, the backs of flats, clouds of board on ropes, iron weights, and one bare bulb on a stand
 * that burns while the house is empty. */
const mixed=(a:Rgb,b:Rgb,t:number):Rgb=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
/** From the ground upwards: ochre haze, rose, violet, the blue in which the stars begin. Linear light. */
const DUSK:readonly (readonly [at:number,colour:Rgb])[]=[[0,[.30,.105,.036]],[.16,[.40,.15,.055]],[.34,[.25,.075,.062]],[.55,[.075,.045,.085]],[1,[.012,.022,.058]]];
function dusk(v:number,s:number):Rgb{
  const drift=v+.035*Math.sin(s*.55)+.02*Math.sin(s*1.3+v*7),t=Math.max(0,Math.min(1,drift));let k=1;while(k<DUSK.length-1&&DUSK[k][0]<t)k++;
  const [a,ca]=DUSK[k-1],[b,cb]=DUSK[k],base=mixed(ca,cb,Math.max(0,Math.min(1,(t-a)/(b-a)))),band=Math.max(0,Math.sin(v*23+Math.sin(s*.42)*2.2)-.62)*(v<.62?1:0);
  return mixed(base,[.55,.24,.10],band*.75);
}
export function* raiseDock(scene:Scene):Generator<void>{
  const {kit,walls,high,heart}=scene,fine=!kit.mobile,wide=walls.find(w=>w.length>=2&&w.every(b=>b.blind))??walls.find(w=>w.length>=2)??walls[0],top=Math.min(high-1,12);
  // The evening hangs where nothing stands before it; its bays share one picture.
  if(wide){const cloth=wide.slice(0,4);for(const [i,b] of cloth.entries()){evening(kit,b,i*4,cloth.length*4,b.narrow?Math.min(top,7):top);yield;}moon(kit,cloth,high,top);yield;}
  // Across from it, or wherever there is room, the old pine that belongs behind every stage.
  const across=(wide?.[0].d??0)^1,second=high>7.5?walls.filter(w=>w!==wide&&w.length>=2).sort((a,b)=>+(b[0].d===across)-+(a[0].d===across)||b.length-a.length)[0]:undefined;
  if(second){pine(kit,second.slice(0,3),second.every(b=>b.blind&&!b.narrow)?.5:4,Math.min(high-.9,10));yield;}
  let n=0;
  for(const w of walls){
    if(w===wide||w===second)continue;
    for(const b of w){
      const roll=chance(b.p.x*3+b.d,b.p.z,17);if(b.narrow){n++;continue;}
      if(!b.blind){if(high>6.5&&roll<.5)ropes(kit,b,high,fine);}
      else if(roll<.66)flats(kit,b,Math.min(high-1.2,5.2+roll*3),n,fine);else ropes(kit,b,high,fine);
      n++;yield;
    }
  }
  if(high>7)yield* clouds(scene);
  ghost(kit,heart.x*4+(chance(heart.x,heart.z,2)-.5)*1.2,heart.z*4+(chance(heart.x,heart.z,3)-.5)*1.2,fine);yield;
}
/** One bay of painted canvas, a hand before the wall, with the black hills and cypresses of its horizon. */
function evening(kit:Kit,{f}:Bay,from:number,all:number,top:number){
  const U=1.62,rows=kit.mobile?6:12,cols=kit.mobile?2:5,g=new THREE.PlaneGeometry(4,top-.25,cols,rows).translate(0,(top+.25)/2,-U);
  const p=g.getAttribute('position'),colours=new Float32Array(p.count*3);for(let i=0;i<p.count;i++)colours.set(dyedAt(dusk((p.getY(i)-.25)/(top-.25),from+p.getX(i)+2)),i*3);
  g.setAttribute('color',new THREE.BufferAttribute(colours,3));f.put(g,'outdoorTimber');
  const line=(s:number)=>1.5+.5*Math.sin(s*.7)+.28*Math.sin(s*1.9+1)+.5*Math.sin(s*Math.PI/all),shape=new THREE.Shape(),n=kit.mobile?4:10;shape.moveTo(-2,.25);for(let i=0;i<=n;i++){const t=-2+4*i/n;shape.lineTo(t,line(from+t+2));}shape.lineTo(2,.25);
  f.put(new THREE.ShapeGeometry(shape).translate(0,0,-U+.03),'black');
  for(const [i,s] of (kit.mobile?[-.9]:[-1.3,.35,1.4]).entries()){const tall=1.5+chance(from+i,all,5)*1.5,at=line(from+s+2)-.15,w=.17+.05*i;const tree=new THREE.Shape();tree.moveTo(s-w,at);tree.quadraticCurveTo(s-w*1.25,at+tall*.5,s,at+tall);tree.quadraticCurveTo(s+w*1.25,at+tall*.5,s+w,at);f.put(new THREE.ShapeGeometry(tree,kit.mobile?2:4).translate(0,0,-U+.045),'black');}
  f.box(0,top+.05,U+.02,4,.12,.1,'wood',f.IN|NY|PY);f.box(0,.16,U-.02,4,.2,.08,'wood',f.IN|PY);
}
const dyedAt=(c:Rgb)=>c.map(v=>v*19) as unknown as Rgb;
/** The moon of the play: a disc of boards as tall as a man and a half, on four ropes, a little before its sky. */
function moon(kit:Kit,cloth:readonly Bay[],high:number,top:number){
  const b=cloth[Math.floor((cloth.length-1)/2)],R=Math.min(1.25,top*.16),y=top*.66,f=b.f,n=kit.mobile?18:40,t=cloth.length>1?1.4:0,u=1.12;
  const disc=dyed(new THREE.CircleGeometry(R,n,0,Math.PI*2),()=>[.62,.47,.25]);f.put(disc.translate(t,y,-u),'outdoorTimber');f.put(new THREE.RingGeometry(R*.93,R,n).translate(t,y,-u+.012),'gold');
  f.put(new THREE.CylinderGeometry(R,R,.07,n,1,true).rotateX(Math.PI/2).translate(t,y,-u-.035),'wood');
  for(const s of [-.72,.72]){const from=y+Math.sqrt(R*R-(R*s)**2)-.05;f.box(t+s*R,(from+high)/2,u,.03,high-from,.03,'rope');}
  // It is the lamp behind it that makes a moon of it.
  f.fixture(t,y,u-.9,'#e8c792',0,16);
}
/** 松羽目: an old pine on a ground of tarnished gold, three storeys wide. One tree grows through all the lengths of the cloth. */
function pine(kit:Kit,bays:readonly Bay[],low:number,top:number){
  const U=1.5,W=bays.length*4,H=top-low,fine=!kit.mobile,disc=(x:number,y:number,rx:number,ry:number,z:number,ink:Rgb)=>{
    const i=Math.max(0,Math.min(bays.length-1,Math.floor((x+W/2)/4))),t=x+W/2-i*4-2,g=new THREE.CircleGeometry(1,fine?14:7).scale(rx,ry,1).translate(t,y,-U+z);bays[i].f.put(dyed(g,()=>ink),'outdoorTimber');};
  for(const [i,{f}] of bays.entries()){
    const g=new THREE.PlaneGeometry(4,H,fine?4:2,fine?6:3).translate(0,low+H/2,-U),p=g.getAttribute('position'),c=new Float32Array(p.count*3);
    for(let k=0;k<p.count;k++){const v=(p.getY(k)-low)/H,s=p.getX(k)+i*4,worn=.75+.25*Math.sin(s*1.7+v*5)*Math.sin(s*.6-v*3);c.set(dyedAt([.40*worn,.245*worn,.075*worn*(1-.3*v)]),k*3);}
    g.setAttribute('color',new THREE.BufferAttribute(c,3));f.put(g,'outdoorTimber');f.box(0,top+.05,U+.02,4,.14,.1,'wood',f.IN|NY|PY);f.box(0,low-.05,U,4,.1,.07,'wood',f.IN|PY|NY);
    for(const t of fine?[-1.3,1.3]:[0])f.box(t,top+.9,U,.025,1.7,.025,'rope',f.IN|f.LEFT|f.RIGHT);
  }
  // The trunk, a thick line that bends twice, then boughs with clouds of needles.
  const x=(v:number)=>W*(-.12+.16*Math.sin(v*3.6)-.05*v),y=(v:number)=>low+H*(.02+.8*v),n=fine?16:9;
  for(let i=0;i<n;i++){const v=i/(n-1);disc(x(v),y(v),(.42-.26*v)*(W/9),H*.8/n*.8,.012+i*.0006,[.050,.026,.014]);}
  const boughs=[[.34,-.27,.50],[.45,.24,.52],[.62,-.22,.70],[.74,.27,.74],[.86,-.10,.87],[.98,.08,.93],[.60,.40,.60],[.52,-.40,.56]] as const;
  for(const [k,[v,dx,h]] of boughs.entries()){
    const bx=x(v)+dx*W*.72,by=low+H*h,r=(1.35-.07*k)*Math.min(1,W/11),steps=fine?5:3;for(let i=1;i<steps;i++){const t=i/steps;disc(x(v)+(bx-x(v))*t,y(v)+(by-y(v))*t,.22,.09,.024,[.050,.026,.014]);}
    for(const [ox,oy,s] of fine?[[0,0,1],[-.62,-.1,.62],[.66,-.06,.58],[.1,.24,.6]]:[[0,0,1.1]])disc(bx+ox*r,by+oy*r,r*s*.86,r*s*.36,.034+k*.003+s*.001,[.016+.008*s,.052+.018*s,.030]);
  }
}
/** Flats lean against the wall one before the other: the last one shows its back, laths, corner blocks and a number. */
function flats(kit:Kit,{f}:Bay,height:number,n:number,fine:boolean){
  const lean=.13,put=(g:THREE.BufferGeometry,u:number,key:Parameters<Kit['add']>[1])=>f.put(g.rotateX(-lean).translate(0,0,-u),key);
  const board=(t:number,y:number,w:number,h:number,z:number,d=.05)=>new THREE.BoxGeometry(w,h,d).translate(t,y,z);
  for(const [k,u] of (fine?[1.2,.86]:[1.0]).entries()){
    const w=3.1-k*.75,h=height-k*1.1,t=(k?-.35:.2)+(chance(f.cx,f.cz,n+k)-.5)*.5;
    put(new THREE.PlaneGeometry(w,h).translate(t,h/2,0),u,'linen');
    for(const s of [-1,1])put(board(t+s*(w/2-.05),h/2,.1,h,.03),u,'wood');
    for(let i=0,m=fine?4:3;i<m;i++)put(board(t,.06+(h-.12)*i/(m-1),w-.2,.1,.034),u,'wood');
    if(fine){const l=Math.hypot(w-.2,h/3);put(new THREE.BoxGeometry(.07,l,.03).rotateZ(Math.atan2(w-.2,h/3)).translate(t,h/6+.04,.03),u,'wood');}
  }
}
/** The lines of the fly loft: from the grid down to a pin rail, and beside them the iron weights that hold up clouds and moon. */
function ropes(kit:Kit,{f,p}:Bay,high:number,fine:boolean){
  const U=1.45,count=fine?9:5,rail=1.15;
  f.box(0,rail,U,3.5,.12,.14,'wood');for(const s of [-1.6,1.6])f.box(s,rail/2,U,.12,rail,.12,'wood',f.IN|f.LEFT|f.RIGHT);
  for(let i=0;i<count;i++){const t=-1.55+3.1*i/(count-1),r=chance(p.x+i,p.z,f.dir+7);f.box(t,(rail+high)/2,U,.026,high-rail,.026,'rope',f.IN|f.LEFT|f.RIGHT);if(fine)f.box(t,rail-.12-.1*r,U-.09,.09,.26+.2*r,.06,'rope',f.IN|f.LEFT|f.RIGHT|NY);}
  // Every weight hangs where its scene was left.
  for(let i=0;i<(fine?4:2);i++){const t=-1.2+i*(fine?.8:2.2),r=chance(p.x-i,p.z,f.dir+31),y=2.2+r*Math.max(.5,high-5.5),h=.5+.9*chance(p.x,p.z-i,9);f.box(t,y+h/2,U-.2,.34,h,.2,'steel',f.IN|f.LEFT|f.RIGHT|NY|PY);f.box(t,(y+h+high)/2,U-.2,.03,high-y-h,.03,'steel',f.IN|f.LEFT|f.RIGHT);}
}
/** Clouds sawn from board, one row behind the other over the heads of the houses. Never over the way to a mouth, and never before the rail of the tower. */
function* clouds({kit,plots,high,tower}:Scene):Generator<void>{
  let made=0;
  for(const p of plots){
    const r=chance(p.x,p.z,23),x=p.x*4,z=p.z*4,dx=tower.x-x,dz=tower.z-z,d=Math.hypot(dx,dz);if(r>.42||d<7)continue;if(made++>(kit.mobile?2:5))break;
    const w=2.4+r*3,y=high-1.6-r*3.4,yaw=Math.abs(dx)>Math.abs(dz)?(dx>0?Math.PI/2:-Math.PI/2):dz>0?0:Math.PI,s=new THREE.Shape();s.moveTo(-w/2,0);
    const lobes=[[-.3,.34],[.02,.52],[.32,.3]] as const;for(const [t,h] of lobes)s.absarc(t*w,h*.25,h*w*.42,Math.PI,0,true);s.lineTo(w/2,0);s.closePath();
    const paint=(v:number):Rgb=>mixed([.34,.17,.10],[.60,.50,.40],Math.max(0,Math.min(1,v/(w*.24)))),g=new THREE.ShapeGeometry(s,kit.mobile?3:6);
    // Its other side is the same board: turned about, a lopsided cloud would show an edge with nothing behind it.
    const back=g.clone(),index=back.index!;for(let i=0;i<index.count;i+=3){const v=index.getX(i+1);index.setX(i+1,index.getX(i+2));index.setX(i+2,v);}back.scale(1,1,-1);const n=back.getAttribute('normal');for(let i=0;i<n.count;i++)n.setXYZ(i,0,0,-1);
    for(const [board,u] of [[g,.02],[back,-.02]] as const)kit.add(dyed(board,paint).translate(0,0,u).rotateY(yaw).translate(x,y,z),'outdoorTimber');
    for(const t of [-.3,.3]){const ox=Math.cos(yaw)*t*w,oz=-Math.sin(yaw)*t*w;kit.box(x+ox,(y+high)/2,z+oz,.025,high-y,.025,'rope',~(PY|NY)&63);}
    yield;
  }
}
/** The light that theatres leave burning for nobody: a bare bulb in a cage on an iron stand. */
function ghost(kit:Kit,x:number,z:number,fine:boolean){
  const n=fine?8:5;kit.add(set(new THREE.CylinderGeometry(.26,.32,.07,fine?14:8),x,.035,z),'steel');kit.add(set(limb([[0,.06,0],[0,1.62,0]],()=>.018,n,{coat:'metre'}),x,0,z),'steel');
  kit.add(set(new THREE.SphereGeometry(.075,fine?12:7,fine?9:5),x,1.75,z),'light');
  for(let k=0;k<(fine?5:3);k++){const a=k*Math.PI*2/(fine?5:3);kit.add(set(limb([[0,1.62,0],[Math.cos(a)*.13,1.72,Math.sin(a)*.13],[Math.cos(a)*.11,1.85,Math.sin(a)*.11],[0,1.93,0]],()=>.006,3,{coat:'metre'}),x,0,z),'steel');}
  // The flex runs away over the boards until nobody sees it any more.
  if(fine){kit.add(set(limb([[.25,.015,0],[.9,.015,.3],[1.4,.015,-.1],[2.1,.015,.25]],()=>.013,4,{coat:'metre'}),x,0,z),'black');const random=()=>chance(x,z,41);kit.add(set(boulder(.42,.22,.3,random,7,3),x-.8,0,z+.5),'linen');}
  kit.fixture(x,1.75,z,'#ffd9a0',kit.floor,0,26);
}
