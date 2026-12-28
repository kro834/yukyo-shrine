import * as THREE from 'three';
import {seededRandom} from '../seeded-random.ts';
import type {Kit} from '../build-kit.ts';

/** Things put away in the rooms. Each fills the box it is given, so whatever stops a body or a look is really there. */
export type Stored={x:number;z:number;w:number;d:number;h:number;seed:number};

type Beneath='lid'|'chair'|'mirror';
/** A dust sheet over something. The cloth rests on what stands beneath it, breaks softly over the edge and hangs in
 * folds that deepen towards the floor; at the corners there is more cloth than side, so the folds stand out there. */
export function shroudGeometry({w,d,h,seed}:Omit<Stored,'x'|'z'>,segments=60){
  const random=seededRandom(seed>>>0),pick=random(),beneath:Beneath=h<.9||pick<.3?'lid':pick<.65?'chair':'mirror';
  const phase=[random()*7,random()*7,random()*7],side=random()<.5?-1:1,along=w>=d,fold=Math.min(.075,Math.min(w,d)*.07);
  const a=w/2-fold-.02,b=d/2-fold-.02,smooth=THREE.MathUtils.smoothstep;
  // How far the top reaches, as shares of the hem, and how high it lies there. A tall mirror leaves only a ridge.
  const reach=beneath==='mirror'?{x:along?.84:.2,z:along?.2:.84}:beneath==='chair'?{x:.8,z:.8}:{x:.9,z:.9};
  const top=(u:number,v:number)=>{
    const long=along?u:v,across=(along?v:u)*side,sag=.012*Math.sin(u*5+phase[0])*Math.cos(v*4+phase[1]);
    if(beneath==='mirror')return h*(1-.1*long*long)-.02+sag;
    if(beneath==='chair')return h*(1-.5*smooth(across,-.35,.42)-.05*long*long)+sag;
    return h-.02-.02*(u*u+v*v)+sag;
  };
  const inner=[0,.36,.68,.9,1],falls=[.05,.14,.28,.45,.64,.84,1],position:number[]=[],index:number[]=[];
  // Rounded ridges with narrow valleys: cloth never hangs in a sine wave.
  const ridge=(angle:number)=>[[5,1],[8,.7],[13,.4]].reduce((sum,[k,weight],i)=>sum+weight*(Math.abs(Math.sin(angle*k/2+phase[i]))**.6-.62),0)/1.3;
  for(const [r,share] of [...inner.map(s=>[0,s]),...falls.map(f=>[1,f])] as [number,number][])for(let i=0;i<segments;i++){
    const angle=i/segments*Math.PI*2,c=Math.cos(angle),s=Math.sin(angle),n=beneath==='lid'?.32:.5;
    const u=Math.sign(c)*Math.abs(c)**n,v=Math.sign(s)*Math.abs(s)**n,edge=top(u*reach.x,v*reach.z);
    if(!r){position.push(u*share*a*reach.x,top(u*share*reach.x,v*share*reach.z)-.03*share**6,v*share*b*reach.z);continue;}
    // The cloth leaves the edge sideways, then falls; the hem comes to rest on the floor in a slight outward sweep.
    const out=1-(1-share)**2.4,sweep=1+.05*smooth(share,.8,1),hang=smooth(share,.02,.6),corner=Math.abs(Math.sin(angle*2))**5;
    const x=THREE.MathUtils.lerp(u*a*reach.x,u*a*sweep,out),z=THREE.MathUtils.lerp(v*b*reach.z,v*b*sweep,out),length=Math.hypot(x,z)||1,push=(ridge(angle)*fold+corner*fold*.7)*hang;
    const hem=.012+.035*Math.max(0,Math.sin(angle*3+phase[2]))*(1-corner);
    position.push(THREE.MathUtils.clamp(x+x/length*push,-w/2,w/2),THREE.MathUtils.lerp(edge-.03,hem,share**1.15),THREE.MathUtils.clamp(z+z/length*push,-d/2,d/2));
  }
  const rings=inner.length+falls.length;
  for(let r=0;r<rings-1;r++)for(let i=0;i<segments;i++){
    const j=(i+1)%segments,p=r*segments,q=p+segments;if(r)index.push(p+i,p+j,q+i);index.push(q+i,p+j,q+j);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setIndex(index);g.computeVertexNormals();
  g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(position.length/3*2),2));
  return g;
}
export function buildShroud(kit:Kit,at:Stored){kit.add(shroudGeometry(at,kit.mobile?36:60).translate(at.x,0,at.z),'linen');}

/** Crates and a tied bundle, set down by somebody who did not mean to come back. */
export function buildCrates(kit:Kit,{x,z,w,d,h,seed}:Stored){
  const random=seededRandom(seed>>>0),lower=Math.min(h*.52,1.05),turn=(random()-.5)*.24;
  const crate=(cx:number,y:number,cz:number,cw:number,ch:number,cd:number,yaw:number)=>{
    const put=(dx:number,dy:number,dz:number,bw:number,bh:number,bd:number,m:'wood'|'dark'|'black')=>kit.add(new THREE.BoxGeometry(bw,bh,bd).translate(dx,dy,dz).rotateY(yaw).translate(cx,y,cz),m);
    // Boards with open joints around a dark core, held by corner posts and two battens on each side.
    put(0,ch/2,0,cw-.05,ch-.02,cd-.05,'black');
    const rows=Math.max(2,Math.round(ch/.21)),pitch=ch/rows;
    for(let r=0;r<rows;r++)for(const end of [-1,1]){put(0,pitch*(r+.5),end*(cd/2-.022),cw-.02,pitch-.014,.022,'wood');put(end*(cw/2-.022),pitch*(r+.5),0,.022,pitch-.014,cd-.02,'wood');}
    for(const side of [-1,1])for(const end of [-1,1])put(side*(cw/2-.02),ch/2,end*(cd/2-.02),.075,ch,.075,'dark');
    for(const side of [-1,1])put(side*cw*.22,ch/2,-(cd/2),.07,ch,.03,'dark');
    const lids=Math.max(3,Math.round(cd/.2));for(let r=0;r<lids;r++)put(0,ch+.012,(r-(lids-1)/2)*cd/lids,cw+.03,.024,cd/lids-.012,'wood');
  };
  const cw=w-.08,cd=d-.09;crate(x,0,z,cw,lower,cd,0);
  const room=h-lower-.04;if(room<.28)return;
  const upper=Math.min(room,.95),uw=cw*.72,ud=cd*.72;crate(x+(random()-.5)*(cw-uw)*.6,lower+.025,z+(random()-.5)*(cd-ud)*.6,uw,upper,ud,turn);
}

/** A closed chest with iron bands: long and low, or tall with rows of drawers. */
export function buildChest(kit:Kit,{x,z,w,d,h}:Stored){
  const {box}=kit,body=w-.06,deep=d-.06;
  box(x,.04,z,body-.04,.08,deep-.04,'dark');
  if(h<1.1){
    const lid=Math.min(.14,h*.25);box(x,(h-lid+.08)/2,z,body,h-lid-.08,deep,'wood');box(x,h-lid/2,z,body+.05,lid,deep+.05,'dark');
    for(const side of [-1,1])box(x+side*body*.32,h/2+.03,z,.045,h-.05,deep+.056,'steel');
    return;
  }
  box(x,(h+.03)/2,z,body,h-.13,deep,'wood');box(x,h-.03,z,body+.06,.06,deep+.06,'dark');
  const rows=Math.max(3,Math.round((h-.3)/.3)),pitch=(h-.24)/rows,columns=body>1.3?3:2,span=(body-.08)/columns;
  for(const face of [-1,1])for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){
    const dx=(c-(columns-1)/2)*span,y=.14+pitch*(r+.5);
    box(x+dx,y,z+face*(deep/2+.006),span-.035,pitch-.035,.02,'dark');box(x+dx,y,z+face*(deep/2+.022),.05,.018,.016,'gold');
  }
}

/** Which of these stands in for the second of two equal pieces; `null` keeps the pair. */
export function secondPiece(number:number):typeof buildShroud|null{return number%2===0?buildShroud:number%4===1?buildCrates:null;}
