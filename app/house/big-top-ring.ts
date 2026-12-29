import * as THREE from 'three';
import {seededRandom} from '../seeded-random.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';
import type {Garden} from '../corridor-plans.ts';
import {circusRoofHeight} from '../circus-scenery.ts';
import {limb,set,slack,turned,type V3} from './court-shapes.ts';

/** 円形舞台: sawdust inside a stuffed kerb that runs through all four pockets, and in each pocket what the last number was
 * about. The ground is that of the ring; the fence reaches to the breast, so every main thing stands clearly above it. */
const RING=9.3,RING_STREAM=0x3a7c19;
/** What can stand in a pocket. The high wire always takes two that lie opposite each other. */
export type Act='wire'|'tubs'|'hoops'|'cage'|'cannon'|'seesaw';
export type Pocket={garden:number;/** Signs of its quarter. */sx:number;sz:number;act:Act;yaw:number};
/** The programme of the evening, from a stream of its own: which act stands in which quarter, and how it is turned. */
export function programme(seed:number,arenas:readonly Garden[]):Pocket[]{
  const random=seededRandom(seed^RING_STREAM),acts:Act[]=['tubs','hoops','cage','cannon','seesaw'],across=random()<.5?1:-1;
  for(let i=acts.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[acts[i],acts[j]]=[acts[j],acts[i]];}
  return arenas.map((g):Pocket=>{const sx=Math.sign(g.cells[0][0]),sz=Math.sign(g.cells[0][1]),turn=(random()-.5)*.9;
    // Turned towards the middle, as everything in a ring is, but nobody has set it straight since.
    return {garden:g.id,sx,sz,act:sx*sz===across?'wire':acts.pop()!,yaw:Math.atan2(-sx,-sz)+turn};});
}
type Put=(g:THREE.BufferGeometry,key:MaterialKey)=>void;
const box=(x:number,y:number,z:number,w:number,h:number,d:number)=>new THREE.BoxGeometry(w,h,d).translate(x,y,z);
const pole=(a:V3,b:V3,r:number,sides=5)=>limb([a,b],()=>r,sides,{coat:'metre'});
const placed=(kit:Kit,x:number,z:number,yaw:number):Put=>(g,key)=>kit.add(set(g,x,0,z,yaw),key);
const hoop=(r:number,thick:number,sides:number)=>new THREE.TorusGeometry(r,thick,4,sides);

/** Builds one quarter. `fine`: not a phone. */
export function* raiseQuarter(kit:Kit,seed:number,p:Pocket):Generator<void>{
  const random=seededRandom(seed^RING_STREAM^(p.garden+1)*0x9e37),{sx,sz}=p;
  sawdust(kit,sx,sz);yield;kerb(kit,sx,sz,random);yield;
  const put=placed(kit,sx*5.7,sz*5.7,p.yaw);
  if(p.act!=='wire')ACTS[p.act](put,random,!kit.mobile);yield;
  leavings(kit,p,random);yield;
}
/** Pale ground up to the kerb, worn dark where the horses went round. */
function sawdust(kit:Kit,sx:number,sz:number){
  const from=Math.asin(2/RING),to=Math.PI/2-from,steps=10,g=new THREE.BufferGeometry(),points:number[]=[2,.012,2],index:number[]=[];
  for(let i=0;i<=steps;i++){const a=from+(to-from)*i/steps;points.push(Math.cos(a)*RING,.012,Math.sin(a)*RING);if(i)index.push(0,...(sx*sz>0?[i+1,i]:[i,i+1]));}
  for(let i=0;i<points.length;i+=3){points[i]*=sx;points[i+2]*=sz;}
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  // Raked gravel is cold and drawn in lines. The ivory of the cloths, soiled as everything is that lies low, has the warm streaks of sawdust.
  g.setAttribute('uv',new THREE.Float32BufferAttribute(points.flatMap((_,i)=>i%3?[]:[points[i],points[i+2]]),2));g.userData.surfaceUV='authored';g.setIndex(index);g.computeVertexNormals();kit.add(g,'circusIvory');
}
/** Stuffed segments, red and ivory in turn. One or two have burst; the wool lies in front of them. */
function kerb(kit:Kit,sx:number,sz:number,random:()=>number){
  const from=Math.asin(2/RING),n=9,span=(Math.PI/2-2*from)/n,burst=Math.floor(random()*n),steps=kit.mobile?2:3,round=kit.mobile?4:6;
  for(let k=0;k<n;k++){
    const flat=k===burst?.62:1,g=new THREE.BufferGeometry(),p:number[]=[],uv:number[]=[],index:number[]=[];
    for(let i=0;i<=steps;i++){
      // Tied off at both ends, fat in the middle.
      const a=from+span*(k+.02+.96*i/steps),fat=i===0||i===steps?.80:1;
      for(let j=0;j<=round;j++){const b=j/round*Math.PI,r=RING+.02+Math.cos(b)*.20*fat,y=Math.sin(b)**.7*.45*fat*flat;p.push(Math.cos(a)*r*sx,y,Math.sin(a)*r*sz);uv.push(a*RING,j/round*.9);
        if(i&&j){const o=i*(round+1)+j,q=o-round-1;index.push(...(sx*sz>0?[q-1,q,o,q-1,o,o-1]:[q-1,o,q,q-1,o-1,o]));}}
    }
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();kit.add(g,k&1?'circusIvoryPaint':'circusPaint');
    if(k===burst)for(let i=0;i<3;i++){const a=from+span*(k+.3+random()*.5),r=RING-.35-random()*.35;kit.add(set(turned([[.16+random()*.1,0],[.13,.07],[0,.11]],6),Math.cos(a)*r*sx,.01,Math.sin(a)*r*sz,random()*6),'linen');}
  }
}
/** Where an alley cuts the kerb its circle goes on in paint, level with the boards: from the walks one sees neither the
 * sawdust nor the kerb behind the fence, and without this nobody would know that the four pockets are one ring. */
export function* raiseCrossings(kit:Kit):Generator<void>{
  const half=Math.asin(2/RING),n=9,span=half*2/n;
  for(let q=0;q<4;q++){
    for(let k=0;k<n;k++){
      const a=q*Math.PI/2-half+span*(k+.04),b=a+span*.92,p:number[]=[],uv:number[]=[];
      for(const [t,r] of [[a,RING-.2],[b,RING-.2],[b,RING+.24],[a,RING+.24]]){p.push(Math.sin(t)*r,.009,Math.cos(t)*r);uv.push(t*RING,r);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex([0,2,1,0,3,2]);g.computeVertexNormals();
      kit.add(g,k&1?'circusPaint':'circusIvoryPaint');
    }
    yield;
  }
}
/** Staves in two colours under a brass rim. */
function tub(put:Put,y:number,h:number,r:number,n:number,x=0,z=0){
  for(let k=0;k<n;k++){
    const a=k/n*Math.PI*2,b=(k+1)/n*Math.PI*2,q=(t:number,v:number,c:number)=>[x+Math.cos(t)*c,y+v,z+Math.sin(t)*c],g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute([...q(a,0,r),...q(b,0,r),...q(b,h-.07,r*.8),...q(a,h-.07,r*.8)],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,.3,0,.3,h,0,h],2));g.setIndex([0,2,1,0,3,2]);g.computeVertexNormals();put(g,k&1?'circusIvoryPaint':'circusPaint');
  }
  put(new THREE.CylinderGeometry(r*.86,r*.86,.08,n).translate(x,y+h-.04,z),'circusBrass');
}
/** A ball of painted gores. */
function ball(put:Put,x:number,y:number,z:number,r:number,n:number){for(let k=0;k<n;k++)put(new THREE.SphereGeometry(r,1,6,k/n*Math.PI*2,Math.PI*2/n).rotateZ(.35).translate(x,y+r,z),k&1?'circusIvoryPaint':'circusPaint');}

const ACTS:Record<Exclude<Act,'wire'>,(put:Put,random:()=>number,fine:boolean)=>void>={
  /** Three tubs and the ball, still balanced. */
  tubs(put,random,fine){
    const n=fine?14:8;tub(put,0,1.05,1.15,n);tub(put,1.05,.9,.86,n);tub(put,1.95,.75,.6,n);ball(put,.06,2.70,0,.46,fine?10:6);
    tub(put,0,.55,.6,n,2.3,.6+random()*.5);
  },
  /** Two hoops of paper to be jumped through; the third lies on the ground. The paper of one is torn from the wrong side. */
  hoops(put,random,fine){
    const n=fine?22:12,stand=(x:number,z:number,y:number,r:number)=>{
      put(hoop(r,.045,n).translate(x,y,z),'circusBrass');for(const s of [-1,1]){put(pole([x+s*(r+.05),0,z],[x+s*(r+.05),y+.1,z],.035),'circusMetal');put(box(x+s*(r+.05),.03,z,.1,.06,.9),'circusDark');}
      put(pole([x-r-.05,y-r-.08,z],[x+r+.05,y-r-.08,z],.025),'circusMetal');};
    stand(0,.9,1.95,.95);stand(.25,-1.1,2.15,.95);
    for(let i=0;i<11;i++){if(i===4||i===5||i===8)continue;const a=i/11*Math.PI*2,b=(i+1)/11*Math.PI*2,q=(t:number,r:number,z:number)=>[Math.cos(t)*r,1.95+Math.sin(t)*r,.9+z],g=new THREE.BufferGeometry(),c=.25+random()*.4,d=.18+random()*.2;
      g.setAttribute('position',new THREE.Float32BufferAttribute([...q(a,.93,0),...q(b,.93,0),...q((a+b)/2,c,d),...q(b,.93,0),...q(a,.93,0),...q((a+b)/2,c,d)],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,.5,1,1,0,0,0,.5,1],2));g.computeVertexNormals();put(g,'circusIvoryPaint');}
    put(hoop(.95,.045,n).rotateX(Math.PI/2-.12).translate(2.1,.13,.2),'circusBrass');tub(put,0,.6,.62,fine?12:8,-.1,2.7);
  },
  /** The wagon of the beasts. Its door stands open, towards the middle of the ring. */
  cage(put,_,fine){
    const w=3.7,d=1.9,floor=.95,top=2.75;put(box(0,floor-.10,0,w,.2,d),'circusPaint');put(box(0,top+.05,0,w+.24,.1,d+.3),'circusDark');
    for(const s of [-1,1]){put(box(0,top+.22,s*(d/2+.1),w+.1,.34,.05),'circusPaint');put(box(0,top+.22,s*(d/2+.13),w-.5,.14,.02),'circusBrass');put(box(s*(w/2+.02),(floor+top)/2,0,.06,top-floor,d),'circusPaint');}
    for(const x of [-w/2+.05,w/2-.05])for(const z of [-d/2+.05,d/2-.05])put(box(x,(floor+top)/2,z,.12,top-floor,.12),'circusIvoryPaint');
    const bars=fine?13:8;for(const s of [-1,1])for(let i=1;i<bars;i++){const x=-w/2+i/bars*w;if(s>0&&x>.2&&x<1.4)continue;put(pole([x,floor,s*(d/2-.05)],[x,top,s*(d/2-.05)],.019,3),'circusMetal');}
    // The door, on hinges at x .2, swung out by more than a right angle.
    const out=(u:number,y:number):V3=>[.2-Math.cos(1.25)*u,y,d/2+Math.sin(1.25)*u];for(const y of [floor+.06,top-.06])put(pole(out(0,y),out(1.2,y),.024,4),'circusMetal');for(let i=0;i<=5;i++)put(pole(out(i*.24,floor+.06),out(i*.24,top-.06),.019,3),'circusMetal');
    for(const x of [-w/2+.6,w/2-.6])for(const s of [-1,1]){const z=s*(d/2+.12),n=fine?14:9;put(hoop(.44,.05,n).translate(x,.47,z),'circusPaint');put(new THREE.CylinderGeometry(.1,.1,.16,6).rotateX(Math.PI/2).translate(x,.47,z),'circusBrass');for(let k=0;k<6;k++)put(box(0,0,0,.05,.84,.04).rotateZ(k*Math.PI/6).translate(x,.47,z),'circusIvoryPaint');}
    for(let i=0;i<3;i++)put(box(.8,floor-.2-i*.28,d/2+.28+i*.27,1,.05,.26),'wood');put(box(-.6,floor+.05,.1,2.1,.1,1.3),'linen');
  },
  /** It has been fired. */
  cannon(put,_,fine){
    const n=fine?14:9,barrel=turned([[.30,0],[.50,.06],[.52,.7],[.46,.76],[.44,2.5],[.52,2.56],[.52,2.78],[.36,2.8],[.34,2.3],[0,2.25]],n).rotateX(.92).translate(0,1.05,-.75);put(barrel,'circusPaint');
    for(const [at,r] of [[.72,.54],[1.7,.475],[2.6,.55]] as const)put(new THREE.CylinderGeometry(r,r,.08,n,1,true).translate(0,at,0).rotateX(.92).translate(0,1.05,-.75),'circusBrass');
    for(const s of [-1,1]){const x=s*.72;put(hoop(.72,.06,fine?18:11).rotateY(Math.PI/2).translate(x,.77,0),'circusIvoryPaint');for(let k=0;k<5;k++)put(box(0,0,0,.05,1.4,.06).rotateX(k*Math.PI/5).translate(x,.77,0),'circusPaint');put(box(s*.52,.62,-.55,.1,.24,2.4).rotateX(-.14).translate(0,.1,0),'circusDark');}
    put(new THREE.CylinderGeometry(.06,.06,1.6,6).rotateZ(Math.PI/2).translate(0,.77,0),'circusMetal');
    for(let i=0;i<4;i++)put(box(-1.45,.14+i*.28,-.1-i*.3,.7,.06,.28),'wood');for(const s of [-1,1])put(pole([-1.45+s*.36,0,.12],[-1.45+s*.36,1.2,-1.1],.03,4),'circusMetal');
  },
  /** The plank down on one side, the stand to jump from beside it, and at the top a chair. */
  seesaw(put,_,fine){
    const n=fine?12:8;put(box(0,0,0,.44,.07,3.9).rotateX(.24).translate(0,.52,.5),'circusPaint');for(const s of [-1,1])put(box(s*.27,.26,.5,.06,.52,.5),'circusDark');put(pole([-.32,.47,.5],[.32,.47,.5],.05,6),'circusBrass');
    tub(put,0,.5,.55,n,.2,-2.1);const h=2.35,x=-.1,z=3.1;for(const sx of [-.42,.42])for(const s of [-.42,.42])put(pole([x+sx*1.35,0,z+s*1.35],[x+sx,h,z+s],.045,5),'circusIvoryPaint');
    put(box(x,h+.03,z,1.15,.08,1.15),'circusPaint');put(box(x,h-.05,z,1.2,.08,1.2),'circusBrass');for(let i=1;i<7;i++)put(pole([x-.5,i*.34,z+.55-i*.022],[x+.5,i*.34,z+.55-i*.022],.02,4),'wood');
    // A bentwood chair on two of its legs, against the rail of nothing.
    for(const [a,b] of [[-.18,-.18],[.18,-.18],[-.18,.18],[.18,.18]])put(pole([x+a,h+.07,z+b],[x+a*.9,h+.52,z+b*.9],.018,4),'circusDark');put(new THREE.CylinderGeometry(.21,.21,.04,8).translate(x,h+.54,z),'wood');for(const s of [-.17,.17])put(pole([x+s,h+.54,z+.17],[x+s,h+1.05,z+.24],.018,4),'circusDark');put(box(x,h+.98,z+.23,.38,.12,.03),'circusDark');
  },
};
/** Few small things: enough to see that somebody meant to come back. They are drawn only from near by. */
function leavings(kit:Kit,p:Pocket,random:()=>number){
  kit.air='garden';const spot=(r:number,a:number):[number,number]=>{const rim=Math.asin(2.75/r),t=rim+a*(Math.PI/2-2*rim);return [Math.cos(t)*r*p.sx,Math.sin(t)*r*p.sz];},pick=Math.floor(random()*4);
  // Slippers, neatly side by side, beside the kerb.
  if(p.act==='wire'){const [x,z]=spot(8.5,.5),yaw=Math.atan2(p.sx,p.sz);for(const s of [-1,1])kit.add(limb([[s*.07,.05,-.12],[s*.07,.05,.02],[s*.075,.035,.13]],i=>[.036,.045,.028][i],6,{coat:'metre'},true).rotateY(yaw).translate(x,0,z),'circusIvoryPaint');}
  else{const [x,z]=spot(4.7,random());for(let i=0;i<3;i++){const a=random()*6;kit.add(set(turned([[0,-.24],[.03,-.22],[.02,-.02],[.065,.14],[.05,.24],[0,.26]],7).rotateX(Math.PI/2),x+Math.cos(i*2.1)*.35,.07,z+Math.sin(i*2.1)*.35,a),i===1?'circusIvoryPaint':'circusPaint');}}
  {const [x,z]=spot(8.2,pick&1?.12:.88);ball(placed(kit,x,z,random()*6),0,0,0,.24,8);}
  if(pick>1){const [x,z]=spot(7.9,.35+random()*.3);kit.add(set(turned([[.27,0],[.27,.025],[.155,.03],[.16,.27],[0,.275]],12),x,.01,z,0),'circusDark');kit.add(new THREE.CylinderGeometry(.162,.162,.05,12,1,true).translate(x,.075,z),'circusPaint');}
  else{const [x,z]=spot(6.9,.15),[u,v]=spot(8.6,.62);kit.add(pole([x,.09,z],[u,.46,v],.022,5),'circusIvoryPaint');}
  kit.air=null;
}
/** Four quarter poles from the corners up to the cloth. Two of them carry the platforms of the high wire, which runs over
 * the heads of whoever walks there. Halfway across, a parasol: it keeps its balance without anybody under it. */
export function* raiseWire(kit:Kit,pockets:readonly Pocket[]):Generator<void>{
  const ends:V3[]=[],fine=!kit.mobile;
  for(const {sx,sz,act} of pockets){
    // Not on the diagonal itself: a lamp hangs in the middle of the tent.
    const aside=act==='wire'?.55:0,x=sx*8.95+aside,z=sz*8.95-sx*sz*aside,top=circusRoofHeight(x,z)-.12;
    kit.add(pole([x,0,z],[x,top,z],.085,fine?8:6),'circusIvoryPaint');for(const y of [.5,2.6,3.3,8.2])kit.add(new THREE.CylinderGeometry(.1,.1,.16,fine?8:6,1,true).translate(x,y,z),'circusPaint');
    for(const [dx,dz] of [[-1.7,.3],[.3,-1.7]])kit.add(pole([x,top-.6,z],[x+sx*dx*1.6,circusRoofHeight(x+sx*dx*1.6,z+sz*dz*1.6)-.1,z+sz*dz*1.6],.014,3),'rope');yield;
    if(act!=='wire')continue;
    const y=6.35,c=Math.SQRT1_2,ix=-sx*c,iz=-sz*c,at=(u:number,t:number,h:number):V3=>[x+ix*u-iz*t,h,z+iz*u+ix*t];ends.push(at(1.15,0,y+.35));
    kit.add(set(box(0,0,.5,1.15,.09,1.3),x,y,z,Math.atan2(ix,iz)),'circusPaint');kit.add(set(box(0,-.09,.5,1.2,.08,1.35),x,y,z,Math.atan2(ix,iz)),'circusBrass');
    kit.add(pole(at(1.15,0,y),at(1.15,0,y+.35),.05,6),'circusMetal');for(const s of [-1,1])kit.add(pole(at(1.05,s*.5,y),at(0,0,y+2.2),.012,3),'rope');
    for(const s of [-1,1])kit.add(pole(at(.35,s*.17,.05),at(.35,s*.17,y),.013,3),'rope');for(let i=1;i<(fine?18:10);i++){const h=i*y/(fine?18:10);kit.add(pole(at(.35,-.18,h),at(.35,.18,h),.016,3),'wood');}
    // The long balancing pole leans where it was put back.
    kit.add(pole(at(-.1,.55,0),at(.05,.18,y+.9),.022,5),'circusBrass');yield;
  }
  if(ends.length<2)return;const [a,b]=ends;const line=slack(a,b,.34,14);kit.add(limb(line,()=>.016,4,{coat:'metre'}),'circusMetal');
  const m=line[6],r=.85,n=10,up=1.05;kit.add(limb([[m[0],m[1]+.01,m[2]],[m[0]+.05,m[1]+up+.24,m[2]+.03]],()=>.018,5,{coat:'metre'},true),'circusDark');
  for(let k=0;k<n;k++){const q=(t:number,c:number,h:number)=>[m[0]+.05+Math.cos(t)*c,m[1]+up+h,m[2]+.03+Math.sin(t)*c],s=k/n*Math.PI*2,e=(k+1)/n*Math.PI*2,tip=q(0,0,.16),mid=(t:number)=>q(t,r*.55,.06),rim=(t:number)=>q(t,r,-.16),g=new THREE.BufferGeometry();
    // Seen from below, hardly ever from above: both faces.
    const p=[...tip,...mid(e),...mid(s),...mid(s),...mid(e),...rim(e),...mid(s),...rim(e),...rim(s)],back:number[]=[];for(let i=0;i<p.length;i+=9)back.push(...p.slice(i,i+3),...p.slice(i+6,i+9),...p.slice(i+3,i+6));
    g.setAttribute('position',new THREE.Float32BufferAttribute([...p,...back],3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Array(36).fill(.3),2));g.computeVertexNormals();kit.add(g,k&1?'circusIvoryPaint':'circusPaint');}
  yield;
}
