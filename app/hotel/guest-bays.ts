import * as THREE from 'three';
import {chamferedBox} from '../chamfered-box.ts';
import type {MaterialKey} from '../world-materials.ts';
import {B,F,L,PAPER,R,T,type BayPen} from './pen.ts';
import {NEWSPAPER,PICTURES,PLATES,SPINES,TAG,numberOf} from './papers.ts';
import {SKINS,brass,field,hang,oak,opening,sconce,stone} from './wall.ts';

/** A bay worth stopping at. `h`: a number of its own; `lit`: it carries the lamp of its cell. */
export type Bay=(p:BayPen,h:number,lit:boolean)=>void;
export const ALL=F|L|R|T|B;
export const soft=(p:BayPen,t0:number,t1:number,y0:number,y1:number,d0:number,d1:number,key:MaterialKey,round=.03)=>{if(p.plain)p.box(t0,t1,y0,y1,d0,d1,key,ALL);else p.put(chamferedBox(t1-t0,y1-y0,d1-d0,Math.min(round,(d1-d0)*.4,(y1-y0)*.4)),(t0+t1)/2,(y0+y1)/2,(d0+d1)/2,key);};
/** Cloth that hangs in folds. `gather`: how much of its depth the folds take. */
export function drape(p:BayPen,t0:number,t1:number,y0:number,y1:number,d:number,gather:number,key:MaterialKey,folds=6){
  const steps=folds*(p.plain?2:4),n=steps+1,position=new Float32Array(n*6),normal=new Float32Array(n*6),uv=new Float32Array(n*4),index:number[]=[],w=t1-t0,scale=key==='hotelLinen'||key==='hotelShade'?3.5:1.7;
  for(let i=0;i<n;i++){
    const a=i/steps*folds*Math.PI*2,x=w*i/steps,slope=-Math.sin(a)*gather/2*folds*Math.PI*2/w,l=Math.hypot(1,slope);
    for(const k of [0,1]){const j=(i*2+k)*3,spread=k?1:1.12;position[j]=(x-w/2)*(k?1:1.03);position[j+1]=(k?y1:y0);position[j+2]=Math.cos(a)*gather/2*spread;normal[j]=-slope/l;normal[j+2]=1/l;uv[(i*2+k)*2]=x*1.6*scale;uv[(i*2+k)*2+1]=(k?y1:y0)*scale;}
    if(i<steps){const v=i*2;index.push(v,v+2,v+1,v+1,v+2,v+3);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(position,3));g.setAttribute('normal',new THREE.BufferAttribute(normal,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(index);g.userData.surfaceUV='authored';p.put(g,(t0+t1)/2,0,d,key);
}
export const turned=(p:BayPen,profile:readonly (readonly [number,number])[],t:number,y:number,d:number,key:MaterialKey,sides=12)=>p.put(new THREE.LatheGeometry(profile.map(([r,v])=>new THREE.Vector2(r,v)),p.plain?6:sides),t,y,d,key);
/** A vase, and in it what is left of the flowers. */
export function dried(p:BayPen,t:number,y:number,d:number,size:number,key:MaterialKey=stone,h=0){
  const r=Math.min(.075*size,d-.012,p.deep-d-.006);turned(p,[[r*.5,0],[r,.06*size],[r*.95,.12*size],[r*.38,.21*size],[r*.5,.245*size]],t,y,d,key,10);
  const n=p.plain?4:9;for(let i=0;i<n;i++){const a=(i+.5)/n*2-1,l=(.27+(i*7+h)%4*.045)*size,lean=a*.62;p.put(new THREE.BoxGeometry(.004,l,.004).translate(0,l/2,0).rotateZ(-lean),t,y+.22*size,d,'earth');
    const x=Math.sin(lean)*l,v=Math.cos(lean)*l;p.put(new THREE.OctahedronGeometry(.020*size+(i%3)*.004,0).scale(1,1.5,Math.min(1,r*18)),t+x,y+.22*size+v,Math.max(.02,d+((i%3)-1)*r*.5),i%2?'hotelShade':'earth');}
}
/** A table lamp whose shade glows when it is the lamp of this cell. */
export function tableLamp(p:BayPen,t:number,y:number,d:number,lit:boolean,size=1){
  const r=Math.min(.13*size,d-.01,p.deep-d-.005);p.round(t,y,y+.02,d,r*.62,r*.62,brass,10,false);p.round(t,y+.02,y+.21*size,d,.022*size,.012,brass,6);p.round(t,y+.19*size,y+.42*size,d,r,r*.66,lit?'hotelLampShade':'hotelShade',14);if(lit)p.lamp(t,y+.32*size,SKINS[p.area].lamp);
}
function leaf(p:BayPen,t0:number,t1:number,y1:number,d:number,handle:-1|1,key:MaterialKey=oak){
  p.box(t0,t1,.012,y1,d,d+.03,key,F);const m=.13;for(const [a,b] of [[.24,.92],[1.10,y1-.16]])p.box(t0+m,t1-m,a,b,d-.014,d,key,p.plain?F:ALL);
  const t=handle>0?t1-.075:t0+.075;p.box(t-.022,t+.022,.93,1.10,d-.012,d,brass,ALL);p.box(Math.min(t,t-handle*.12),Math.max(t,t-handle*.12),1.035,1.06,d-.05,d-.028,brass,ALL);if(!p.plain)p.box(t-.010,t+.010,1.037,1.058,d-.03,d-.01,brass,F|T|B|L|R);
}
/** What came up an hour ago and was put outside again: a cover, a glass, the napkin. */
function tray(p:BayPen,t:number,d:number){
  p.box(t-.23,t+.23,0,.022,d-.15,d+.15,brass,ALL);p.put(new THREE.SphereGeometry(.105,p.plain?8:14,p.plain?3:6,0,Math.PI*2,0,Math.PI/2),t-.07,.022,d,'steel');p.round(t-.07,.125,.15,d,.012,.018,brass,6,false);
  p.round(t+.13,.022,.13,d-.04,.024,.032,'hotelGlass',8);p.box(t+.07,t+.19,.022,.032,d+.03,d+.11,'hotelLinen',ALL);
}
/** Two rooms side by side under one lintel, as in every hotel that has to save its corridors. */
const doors:Bay=(p,h,lit)=>{
  const w=1.50,top=2.34,D=p.deep,y=2.13;opening(p,-w,w,0,top,'parallelPaint',{w:.11,key:oak,lining:oak});
  p.box(-w,w,0,.012,.02,D,brass,T);p.box(-w,w,y+.075,top,D-.03,D,oak,F|B);
  for(const s of [-1,1] as const){
    const a=s*.42,b=s*1.36,t0=Math.min(a,b),t1=Math.max(a,b);for(const [x,v] of [[t0-.07,t0],[t1,t1+.07]])p.box(x,v,0,y+.075,D-.075,D,oak,F|L|R);p.box(t0,t1,y,y+.075,D-.075,D,oak,F|B);leaf(p,t0,t1,y,D-.04,-s as -1|1);
    p.print(s*.245,1.62,.155,.0775,D-.012,numberOf(h+(s>0?1:0)));if(!p.plain)p.box((t0+t1)/2-.012,(t0+t1)/2+.012,1.50,1.524,D-.058,D-.04,brass,ALL);
    if((h>>(s>0?3:4)&3)===0)p.print(s*.495,.86,.075,.18,D-.066,TAG);
  }
  sconce(p,0,1.86,D-.012,lit);
  if(h%3===0)p.box(-1.30,-.48,.012,.020,D-.045,D-.03,'hotelLampShade',F);
  if(D>.3){if(h%2)tray(p,h%4>1?.98:-.92,.30);else p.lay(h%4>1?.86:-.80,.016,.30,.26,.36,NEWSPAPER);}
};
/** Mirror, table, flowers of another year. */
export const mirror=(p:BayPen,t:number,y0:number,y1:number,w:number,d:number)=>{p.box(t-w/2,t+w/2,y0,y1,d-.012,d,'hotelGlass',F);const f=.045;for(const [a,b,c,e] of [[-w/2-f,w/2+f,y1,y1+f],[-w/2-f,w/2+f,y0-f,y0],[-w/2-f,-w/2,y0,y1],[w/2,w/2+f,y0,y1]])p.box(t+a,t+b,c,e,d-.03,d,brass,p.plain?F:ALL);if(!p.plain)p.box(t-.09,t+.09,y1+f,y1+f+.05,d-.028,d,brass,ALL);};
const consoleBay:Bay=(p,h,lit)=>{
  const D=p.deep;
  if(D>.3){
    opening(p,-.92,.92,0,2.30,'parallelPaint',{key:oak,lining:oak});p.paper(-.92,.92,.0,2.30,D-.003,'wine');
    p.box(-.74,.74,.80,.845,.10,D,oak,F|L|R|T);p.box(-.68,.68,.69,.80,.13,D,oak,p.plain?F:F|L|R|B);for(const s of [-1,1])for(const d of [.15,D-.07])p.box(s*.65-.022,s*.65+.022,0,.69,d-.02,d+.02,oak,F|L|R);
    mirror(p,0,1.10,1.98,.80,D);dried(p,(h&1?1:-1)*.44,.845,D-.16,1.2,stone,h);tableLamp(p,(h&1?-1:1)*.46,.845,D-.20,lit);p.lay((h&1?-1:1)*.12,.850,.24,.22,.28,NEWSPAPER);return;
  }
  field(p,-2,-.62);field(p,.62,2);field(p,-.62,.62,0,.80);field(p,-.62,.62,2.10);p.paper(-.62,.62,.80,2.10,PAPER,'wine');p.box(-.62,.62,.80,.845,.0,PAPER,oak,ALL);for(const s of [-1,1])p.box(s*.5-.03,s*.5+.03,.62,.80,.03,PAPER,oak,F|L|R);
  for(const s of [-1,1])p.box(s*.62-.03,s*.62+.03,.845,2.10,.03,PAPER,oak,F|L|R);p.box(-.65,.65,2.07,2.13,.02,PAPER,oak,F|T|B);mirror(p,0,1.12,1.92,.62,PAPER-.002);dried(p,-.44,.845,.055,.85,stone,h);if(lit)sconce(p,0,2.02,.06,true);
};
/** A window to the floor. What lies behind it at this hour is only blue. */
const curtain:Bay=(p,h,lit)=>{
  const D=p.deep,w=1.24,top=2.46,wide=D>.3;opening(p,-w,w,0,top,lit?'parallelWindow':'hotelGlass',{w:.09,key:oak,lining:'hotelShade'});
  for(const t of [-.41,.41])p.box(t-.02,t+.02,.10,top,D-.05,D,brass,F|L|R);for(const y of [.10,1.02,1.78])p.box(-w,w,y-.02,y+.02,D-.045,D,brass,F|T|B);
  const d=wide?.17:.062,g=wide?.12:.07,open=h%3===0?.34:.52;for(const s of [-1,1]){const a=s*(w+.05),b=s*(open+(s>0?.12:0));drape(p,Math.min(a,b),Math.max(a,b),.02,top-.05,d,g,h%5<3?'hotelLinen':'parallelVelvet',s>0?5:6);if(!p.plain)p.box(Math.min(a,b),Math.max(a,b),.98,1.03,d-g/2-.012,d-g/2-.002,brass,F|T|B);}
  p.box(-w-.12,w+.12,top-.16,top+.10,-.012,.05,oak,ALL);if(lit)p.lamp(0,1.95,'#9fb6cc');
};
/** A seat for whoever waits. Somebody has read here. */
const settee:Bay=(p,h,lit)=>{
  const D=p.deep;opening(p,-1.42,1.42,0,2.28,'parallelPaint',{key:oak,lining:oak});p.paper(-1.42,1.42,1.22,2.28,D-.003,'wine');
  p.box(-1.42,1.42,0,.20,.10,D,oak,F);soft(p,-1.40,1.40,.20,.45,.05,D,'parallelVelvet',.05);const n=p.plain?4:8;for(let i=0;i<n;i++){const w=2.8/n;soft(p,-1.4+i*w+.006,-1.4+(i+1)*w-.006,.45,1.16,D-.12,D,'parallelVelvet',.045);}
  p.box(-1.42,1.42,1.16,1.22,D-.13,D,oak,F|T);hang(p,0,1.74,h>>>3,.85);for(const s of [-1,1]){sconce(p,s*.98,1.74,D-.01,lit&&s>0);soft(p,s*1.08-.19,s*1.08+.19,.45,.76,D-.24,D-.13,h&1?'hotelLinen':'hotelLeather',.05);}
  p.lay(h&2?-.34:.30,.458,.24,.26,.34,NEWSPAPER);
};
/** The closet on every floor, and what the maid had in her hands when she was called away. */
const linen:Bay=(p,h,lit)=>{
  const D=p.deep;if(D<.3){
    opening(p,-.72,.72,0,2.18,oak,{key:oak});for(const s of [-1,1]){const a=s>0?.015:-.70,b=s>0?.70:-.015;p.box(a,b,.03,2.16,.085,.12,oak,F|L|R);const n=p.plain?6:15;for(let i=0;i<n;i++)p.box(a+.09,b-.09,.22+i*1.8/n,.22+(i+.62)*1.8/n,.06,.085,oak,F|T|B);p.box(s*.06-.012,s*.06+.012,.98,1.12,.04,.085,brass,F|L|R|T|B);}
    p.print(0,2.23,.44,.088,-.004,PLATES.linen);if(lit){p.box(-.2,.2,2.32,2.35,-.0,.05,brass,ALL);p.box(-.18,.18,2.305,2.32,.01,.04,'hotelBulb',F|B);p.lamp(0,2.22,SKINS[p.area].lamp);}return;
  }
  opening(p,-1.05,1.05,0,2.22,'parallelPaint',{key:oak,lining:'parallelPaint'});p.print(0,2.27,.44,.088,-.004,PLATES.linen);
  for(const y of [.42,.92,1.40,1.86])p.box(-1.05,1.05,y-.03,y,.10,D,oak,F|T|B);
  for(const [j,y] of [.42,.92,1.40].entries())for(let i=0;i<4;i++){if((h>>(i+j*2)&3)===0)continue;const t=-.78+i*.52,n=p.plain?1:3+(h>>(i+j)&1);for(let k=0;k<n;k++)soft(p,t-.20,t+.20-(k%2)*.012,y+k*(p.plain?.3:.075)+.002,y+(k+1)*(p.plain?.3:.075)-.004,.14+(k%2)*.012,D-.03,k%3===2?'hotelShade':'hotelLinen',.022);}
  for(const [i,t] of [-.7,-.2,.42].entries())p.round(t,0,.28+(i&1)*.04,.34,.10,.13,i===1?'hotelBrass':stone,8);p.box(-.9,.9,2.16,2.19,.16,.24,lit?'hotelBulb':'hotelShade',F|B);if(lit)p.lamp(0,1.95,'#dcd2b8');
};
/** Pale damask behind the oak frames and brass on the rail. At a door both stop at the
 * outside of the casing. The shallow walls beside working doors use the same depth scale as the oak. */
export function inlay(p:BayPen,jamb=0){
  if(p.area!=='executive')return;
  const q=p.press,back=.05*q-.0015;
  const panel=(a:number,b:number)=>{
    p.paper(a,b,.34,1.02,PAPER*q-.004,'sand');
    p.box(a,b,1.055,1.085,.042*q,back,brass,p.plain?F:F|T|B);
    if(!p.plain)p.box(a,b,.345,.357,.044*q,back,brass,F|T);
  };
  if(jamb){panel(-2,-jamb);panel(jamb,2);}else panel(-2,2);
}
/** Double doors of a suite: brass, dark wood, and nobody has answered. */
const suite:Bay=(p,h,lit)=>{
  const D=p.deep,w=.98,trim=.16,top=2.30;opening(p,-w,w,0,top,oak,{w:trim,key:oak});inlay(p,w+trim);p.box(-w,w,0,.012,.02,D,brass,T);
  for(const s of [-1,1]){const a=s>0?.006:-w,b=s>0?w:-.006;p.box(a,b,.015,top-.01,D-.05,D,oak,F|(s>0?L:R));const m=.11;for(const [y0,y1] of [[.22,.80],[1.00,1.98]]){p.box(a+m,b-m,y0,y1,D-.062,D-.05,oak,p.plain?F:ALL);if(!p.plain)for(const [c,d,e,f] of [[a+m-.012,b-m+.012,y1,y1+.012],[a+m-.012,b-m+.012,y0-.012,y0],[a+m-.012,a+m,y0,y1],[b-m,b-m+.012,y0,y1]])p.box(c,d,e,f,D-.057,D-.05,brass,F);}
    p.round(s*.075,.90,1.24,D-.085,.011,.011,brass,6);for(const y of [.92,1.22])p.box(s*.075-.012,s*.075+.012,y-.012,y+.012,D-.085,D-.05,brass,ALL);}
  p.print(0,2.375,.22,.11,-.004,numberOf(h));for(const s of [-1,1])sconce(p,s*1.48,1.80,.035,lit&&s<0);if(D>.3&&h%2)tray(p,.52,.26);
};
/** Porcelain behind glass, lit from above; one place is empty. */
const vitrine:Bay=(p,h,lit)=>{
  const D=p.deep,w=1.02;opening(p,-w,w,.72,2.18,lit?'hotelShade':'parallelVelvet',{w:.10,key:oak,lining:oak});for(const t of [-w/3,w/3])p.box(t-.011,t+.011,.72,2.18,.03,.05,brass,F|L|R);for(const y of [1.18,1.64])p.box(-w,w,y-.012,y,.05,D,'hotelGlass',F|T|B);
  p.box(-w,w,2.13,2.18,.05,D*.6,lit?'hotelBulb':'hotelShade',B|F);const r=Math.min(.10,D/2-.02);
  for(const [j,y] of [.72,1.18,1.64].entries())for(let i=0;i<3;i++){if((h>>>4)%9===j*3+i)continue;const t=(i-1)*w*2/3,k=(h>>(i+j*3))&3,key:MaterialKey=(i+j)%3===1?'parallelBlue':stone;
    if(D<.3&&k<2||k===0){p.put(new THREE.CylinderGeometry(.13,.08,.018,p.plain?8:16).rotateX(Math.PI/2-.14),t,y+.145,D-.035,key);if(!p.plain)p.put(new THREE.TorusGeometry(.10,.006,4,14).rotateX(-.14),t,y+.147,D-.05,brass);}
    else turned(p,k===1?[[r*.5,0],[r*.95,.05],[r*.7,.14],[r*.3,.22],[r*.42,.27]]:k===2?[[r*.45,0],[r*.5,.03],[r,.10],[r*1.02,.13]]:[[r*.55,0],[r*.8,.09],[r*.95,.18],[r*.5,.26],[r*.5,.29]],t,y,D*.55,key);}
  if(lit)p.lamp(0,1.98,SKINS[p.area].lamp);
};
/** The backing already fills the recess. One piece of cloth covers all the pads, pulled down at the seams.
 * Each pad needs a face and four sloping edges. The weave runs unbroken across them. */
function quilt(p:BayPen,w:number,depth:number){
  const cols=4,rows=p.plain?3:5,a=2*w/cols,b=2.22/rows,n=cols*rows;
  const xyz=new Float32Array(n*8*3),normals=new Float32Array(xyz.length),uv=new Float32Array(n*8*2);
  const index=new Uint16Array(n*30);
  for(let k=0;k<n;k++){
    const x=-w+(k%cols+.5)*a,y=.22+(Math.floor(k/cols)+.5)*b,start=8*k;
    for(let j=0;j<4;j++){
      const sx=j===0||j===3?-1:1,sy=j<2?-1:1;
      for(let ring=0;ring<2;ring++){
        const v=start+ring*4+j,inset=ring?.035:.003;
        const u=x+sx*(a/2-inset),t=y+sy*(b/2-inset);
        xyz[3*v]=u;xyz[3*v+1]=t;xyz[3*v+2]=ring?.055:.002;
        normals[3*v]=ring?0:sx*.6;normals[3*v+1]=ring?0:sy*.6;normals[3*v+2]=ring?1:Math.sqrt(.28);
        uv[2*v]=u/.6;uv[2*v+1]=t/.6;
      }
      const l=start+j,r=start+(j+1)%4;
      index.set([l,r,r+4,l,r+4,l+4],k*30+j*6);
    }
    const f=start+4;
    index.set([f,f+1,f+2,f,f+2,f+3],k*30+24);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(xyz,3));
  g.setAttribute('normal',new THREE.BufferAttribute(normals,3));
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  g.setIndex(new THREE.BufferAttribute(index,1));
  g.userData.surfaceUV='authored';
  p.put(g,0,0,depth,'parallelVelvet');
}
/** Quilted silk from the dado to the cornice, and one picture under its own small lamp. */
const upholstery:Bay=(p,h,lit)=>{
  const w=1.30,D=Math.min(p.deep,.13);opening(p,-w,w,.22,2.44,'parallelVelvet',{w:.07,key:brass,lining:oak,deep:D});
  quilt(p,w,D);
  p.print(0,1.62,.86,.573,.035,PICTURES[h&1]);for(const [c,d,e,f] of [[-.49,.49,1.9065,1.965],[-.49,.49,1.275,1.3335],[-.49,-.43,1.3335,1.9065],[.43,.49,1.3335,1.9065]])p.box(c,d,e,f,.012,D-.05,brass,ALL);
  p.box(-.18,.18,2.05,2.075,-.0,.03,brass,ALL);p.box(-.012,.012,1.96,2.06,.02,.035,brass,F|L|R);p.box(-.16,.16,2.038,2.05,.004,.026,lit?'hotelBulb':'hotelShade',F|B);if(lit)p.lamp(0,1.96,SKINS[p.area].lamp);
};
const books:Bay=(p,h,lit)=>{
  const D=Math.min(p.deep,.34),w=1.34;opening(p,-w,w,.24,2.36,oak,{w:.09,key:oak,deep:D});for(const t of [-.45,.45])p.box(t-.02,t+.02,.24,2.36,.02,D,oak,F|L|R);
  for(let j=0;j<5;j++){const y=.24+j*.424;if(j)p.box(-w,w,y-.028,y,.02,D,oak,F|T|B);for(let i=0;i<3;i++){const t=(i-1)*.895;if((h>>>5)%15===j*3+i){dried(p,t,y,Math.min(D/2,.10),.8,brass,h);continue;}const cut=((h>>(j+i))&3)*30;p.print(t,y+.16,.80,.31,D*.45,[SPINES[0]+cut,SPINES[1],150,SPINES[3]],.75);p.box(t-.40,t+.40,y+.31,y+.312,D*.45,D,'black',T);}}
  if(lit){p.box(-.5,.5,2.46,2.485,-.0,.05,brass,ALL);p.box(-.48,.48,2.448,2.46,.01,.04,'hotelBulb',F|B);p.lamp(0,2.30,SKINS[p.area].lamp);}
};
export const GUEST_BAYS:Readonly<Record<string,Bay>>={doors,console:consoleBay,curtain,settee,linen,suite,vitrine,upholstery,books};
