import * as THREE from 'three';
import {leafCard} from '../garden-materials.ts';
import {limb,mix,set,slack,type Paint,type V3} from './court-shapes.ts';
import {EAVES,floor,rolling,swell,type Court,type Spot} from './court-ground.ts';
/** What grows in a file over one's head: bamboo, or in サーカス the poles of a tent that nobody pitched again. */
/** Culms in a cell of 16 m². */
const DENSE=28/9;
/** Places for `count` slender things, none nearer to another than `apart`, all of them clear of the eaves. */
export function scatter({cells,clear,random}:Court,count:number,apart:number,margin=EAVES):Spot[]{
  const out:Spot[]=[];for(let n=0;n<count*14&&out.length<count;n++){const [x,z]=cells[Math.floor(random()*cells.length)],p={x:x*4+(random()-.5)*4,z:z*4+(random()-.5)*4};if(clear(p.x,p.z)>=margin&&out.every(o=>Math.hypot(o.x-p.x,o.z-p.z)>=apart))out.push(p);}
  return out;
}
export function* bamboo(court:Court):Generator<void>{
  const {kit,random,clear,fine,roofed,cells,rails}=court,rise=swell(court,.16);yield* rolling(court,'moss',rise,2);kit.air='garden';
  const near=(p:Spot)=>rails.reduce((n,r)=>Math.min(n,Math.hypot(r.x-p.x,r.z-p.z)),9);
  for(const p of scatter(court,Math.round(cells.length*DENSE),.62)){
    // Old culms are grey, young ones green; all of them pale where the light comes from above.
    const age=random(),paint:Paint=(y,_,t)=>{const v=(.10+.10*t)*(y<.3?.6:1);return [v*(.72+.42*age),v,v*(.42+.36*age)];};
    const tall=roofed?4.5:5.8+random()*1.9,a=random()*Math.PI*2,bow=(roofed?.35:.6)+random()*.9;let far=bow;while(far>.1&&clear(p.x+Math.cos(a)*far,p.z+Math.sin(a)*far)<EAVES)far-=.2;
    const at=(t:number):V3=>[p.x+Math.cos(a)*far*t*t,rise(p.x,p.z)-.05+(tall-(roofed?0:far*.25))*t,p.z+Math.sin(a)*far*t*t],r=.030+random()*.016;
    kit.add(limb((fine?[0,.42,.75,1]:[0,.5,1]).map(at),i=>r*(1-.7*(i/(fine?3:2))),fine?5:3,{paint,plank:random()}),'outdoorTimber');
    // Twigs hang where one looks up at them; nothing is spent on those that no rail comes near.
    const twigs=fine?near(p)<8?4:3:2;for(let i=0;i<twigs;i++){const t=.50+.46*(i+random()*.5)/twigs,q=at(t),w=1.15+random()*.6,g=leafCard('bamboo',w,w*.72).translate(w*.28,-w*.40,0);if(q[1]+w*.4>tall+.2)g.translate(0,-.25,0);kit.add(set(g,q[0],q[1],q[2],random()*Math.PI*2),'foliage');}
    yield;
  }
  // Culms that somebody took, cut a hand above the ground.
  if(fine)for(const p of scatter(court,Math.ceil(cells.length*.35),.5,.6))kit.add(limb([[p.x,-.05,p.z],[p.x,.10+random()*.18,p.z]],()=>.042,5,{paint:()=>[.14,.12,.07]},true),'outdoorTimber');
  kit.air=null;yield;
}
/** Painted poles, slack ropes between their heads, and pegs. */
export function* tentPoles(court:Court):Generator<void>{
  const {kit,random,clear,fine,roofed,cells}=court,poles=scatter(court,Math.max(2,Math.round(cells.length*.55)),2.1),tall=roofed?4.4:6.4,bands=fine?6:3;floor(court,'earth');yield;kit.air='garden';
  const heads:V3[]=[];
  for(const p of poles){
    const a=random()*Math.PI*2,o=.25+random()*.5,h=tall-random()*.8,foot:V3=[p.x,-.05,p.z];let far=o;while(far>.1&&clear(p.x+Math.cos(a)*far,p.z+Math.sin(a)*far)<EAVES)far-=.15;const head:V3=[p.x+Math.cos(a)*far,h,p.z+Math.sin(a)*far];heads.push(head);
    for(let k=0;k<bands;k++)kit.add(limb([mix(foot,head,k/bands),mix(foot,head,(k+1)/bands)],()=>.055,fine?6:4,{coat:'metre'}),k&1?'circusIvoryPaint':'circusPaint');
    kit.add(set(new THREE.SphereGeometry(.10,fine?8:5,fine?5:3),head[0],head[1]+.05,head[2]),'circusBrass');yield;
  }
  const line=(a:V3,b:V3,sag:number)=>kit.add(limb(slack(a,b,sag,fine?7:4),()=>.016,3,{coat:'metre'}),'rope');
  /** Whether a rope between two heads stays over its own ground: round the corner of a court it would run through a roof. */
  const own=(a:V3,b:V3)=>Array.from({length:9},(_,i)=>mix(a,b,i/8)).every(p=>clear(p[0],p[2])>=EAVES-.3);
  for(const [i,a] of heads.entries()){
    // From head to head, sagging as deep as one may without touching anybody's hair.
    const b=heads.map((h,j)=>({h,j,d:Math.hypot(h[0]-a[0],h[2]-a[2])})).filter(q=>q.j>i&&q.d<7.5&&own(a,q.h)).sort((x,y)=>x.d-y.d)[0];if(b)line(a,b.h,.4+random()*Math.min(1.6,tall-3.4));
    const t=random()*Math.PI*2;let far=2.2;while(far>.4&&clear(a[0]+Math.cos(t)*far,a[2]+Math.sin(t)*far)<EAVES)far-=.3;const peg:V3=[a[0]+Math.cos(t)*far,.12,a[2]+Math.sin(t)*far];line(a,peg,.35);kit.box(peg[0],.08,peg[2],.06,.24,.06,'wood');yield;
  }
  kit.air=null;
}
