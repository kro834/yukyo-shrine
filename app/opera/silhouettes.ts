import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {limb,turned,type V3} from '../house/court-shapes.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';

/** One thing on the floor of a well, seen from a rail across the dark: what counts is its outline. Everything of one
 * material goes in as one piece. Either it is higher than any head or it lies lower than a hand on the rail, so that
 * nobody takes it for a visitor. */
export type Kind='harp'|'chandelier'|'chairs'|'bell'|'piano'|'pipes'|'stands';
/** On a dry floor and in black water things stand differently, and not everything floats. */
export const DRY:readonly Kind[]=['harp','chairs','bell','chandelier','stands','piano'],WET_KINDS:readonly Kind[]=['piano','pipes','chandelier','stands','chairs'];
class Heap{
  private parts=new Map<MaterialKey,THREE.BufferGeometry[]>();
  readonly fine:boolean;readonly kit:Kit;readonly place:THREE.Matrix4;
  constructor(kit:Kit,x:number,z:number,yaw:number){this.kit=kit;this.fine=!kit.mobile;this.place=new THREE.Matrix4().makeRotationY(yaw).setPosition(x,0,z);}
  add(key:MaterialKey,g:THREE.BufferGeometry,m?:THREE.Matrix4){
    const flat=g.index?g.toNonIndexed():g;for(const name of Object.keys(flat.attributes))if(name!=='position'&&name!=='normal'&&name!=='uv')flat.deleteAttribute(name);
    if(m)flat.applyMatrix4(m);flat.applyMatrix4(this.place);let l=this.parts.get(key);if(!l)this.parts.set(key,l=[]);l.push(flat);
  }
  box(key:MaterialKey,x:number,y:number,z:number,w:number,h:number,d:number,m?:THREE.Matrix4){this.add(key,new THREE.BoxGeometry(w,h,d).translate(x,y,z),m);}
  tube(key:MaterialKey,line:readonly V3[],r:number|((i:number)=>number),sides:number,m?:THREE.Matrix4,close=true){this.add(key,limb(line,typeof r==='number'?()=>r:r,sides,{coat:'metre'},close),m);}
  /** Quads with both sides: cloth, paper, a lid. */
  sheet(key:MaterialKey,quads:readonly (readonly [V3,V3,V3,V3])[],m?:THREE.Matrix4){
    const p:number[]=[];for(const [a,b,c,d] of quads)p.push(...a,...b,...c,...a,...c,...d,...c,...b,...a,...d,...c,...a);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(p.length/3*2),2));g.computeVertexNormals();this.add(key,g,m);
  }
  done(){this.kit.air='garden';for(const [key,l] of this.parts){const g=mergeGeometries(l);if(!g)throw new Error('silhouette: '+key);this.kit.add(g,key);}this.parts.clear();this.kit.air=null;}
}
const pose=(x:number,y:number,z:number,rx=0,ry=0,rz=0)=>new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z);
/** A concert harp under its dust sheet. The sheet has slipped: pillar and neck stand free, gilt in the pale light. */
function harp(h:Heap){
  const {fine}=h,n=fine?9:6,top=2.82;
  h.add('gold',turned([[.20,0],[.20,.05],[.12,.10],[.085,.20],[.07,.34],[.062,1.5],[.066,2.42],[.12,2.52],[.15,2.62],[.10,2.70],[.12,2.76],[.04,2.82],[0,2.82]],fine?10:6),pose(.86,0,0));
  // Neck: it falls from the pillar and rises again to the shoulder.
  const neck:V3[]=[[.86,2.62,0],[.58,2.66,0],[.26,2.42,0],[-.06,2.24,0],[-.36,2.30,0],[-.52,2.16,0]];h.tube('gold',neck,i=>[.07,.09,.085,.075,.08,.05][i],fine?7:5);
  h.tube('wood',[[-.56,2.22,0],[-.20,1.10,0],[.22,.20,0]],i=>[.10,.17,.25][i],fine?8:5);h.box('wood',.42,.10,0,1.15,.20,.56);
  const strings=fine?17:9;h.sheet('steel',Array.from({length:strings},(_,i):[V3,V3,V3,V3]=>{const q=(i+.6)/strings,x=.74-1.14*q,y=2.60-.42*Math.sin(q*2.1),b:V3=[.16-.62*q,.34+1.66*q,0];return [[b[0]-.004,b[1],0],[b[0]+.004,b[1],0],[x+.004,y,0],[x-.004,y,0]];}));
  // The sheet hangs from the shoulder over the sounding board and lies on the floor in folds.
  const rows:readonly (readonly [number,number,number])[]=[[-.50,2.66,.05],[-.58,2.34,.26],[-.66,1.5,.36],[-.74,.6,.46],[-.80,.02,.60]],ring=(r:number)=>Array.from({length:n+1},(_,k):V3=>{const a=k/n*Math.PI*2,[x,y,w]=rows[r],f=1+(k&1?.16:-.06)*r/4;return [x+Math.cos(a)*w*f*.86+r*.045,y+(r===4?0:Math.sin(a*2)*.03),Math.sin(a)*w*f];});
  const cloth:[V3,V3,V3,V3][]=[];for(let r=1;r<5;r++){const a=ring(r-1),b=ring(r);for(let k=0;k<n;k++)cloth.push([b[k+1],b[k],a[k],a[k+1]]);}h.sheet('linen',cloth);
}
/** The chandelier came down with its chain. It stands on its rim, as it hit. */
function chandelier(h:Heap,low:number,ceiling:number){
  const {fine}=h,n=fine?16:9,m=pose(0,low+1.30,0,-.86,0,.10),on=(k:number,r:number,y:number,c=n):V3=>[Math.cos(k/c*Math.PI*2)*r,y,Math.sin(k/c*Math.PI*2)*r];
  for(const [r,y] of [[1.72,-.25],[1.10,.45]] as const){h.tube('gold',Array.from({length:n+1},(_,k)=>on(k,r,y)),.05,4,m,false);
    for(let k=0;k<n;k+=1){const [x,,z]=on(k,r,0);if((k*7+(r>1.5?0:3))%5===0)continue;h.box('gold',x,y+.09,z,.11,.05,.11,m);if(k%3)h.box('linen',x,y+.20,z,.045,.18,.045,m);}
    for(let k=0;k<5;k++)h.tube('gold',[on(k,r,y,5),on(k,r*.55,y+.22,5),on(k,.06,y+.10,5)],.03,4,m,false);}
  h.add('gold',turned([[0,-.62],[.12,-.52],[.20,-.32],[.10,-.12],[.18,.10],[.09,.5],[.13,.75],[.05,1.0],[.05,1.25],[0,1.3]],fine?10:6),m);
  // Ropes of glass between the rings; half of them hang torn.
  const glass:[V3,V3,V3,V3][]=[];for(let k=0;k<n;k++){const a=on(k,1.72,-.22),b=on(k+.5,k%3?1.10:1.45,k%3?.45:-.05),w=.03;glass.push([[a[0]-w,a[1],a[2]],[a[0]+w,a[1],a[2]],[b[0]+w,b[1],b[2]],[b[0]-w,b[1],b[2]]]);}h.sheet('linen',glass,m);
  // The chain, up to the hook that let go of all but its last link.
  const p=new THREE.Vector3(0,1.28,0).applyMatrix4(m),line:V3[]=[[p.x,p.y,p.z],[p.x+.10,p.y+.5,p.z+.26],[p.x-.20,p.y+1.6,p.z+.30],[0,ceiling-.02,0]];
  h.tube('gold',line,.028,4,undefined,false);h.box('linen',.9,low+.03,1.5,.4,.02,.10);
}
/** One chair of the house, its seat at .46. `m` puts it anywhere, on any side. */
function chair(h:Heap,m:THREE.Matrix4){
  h.box('parallelVelvet',0,.45,0,.44,.08,.42,m);
  if(!h.fine){h.box('wood',0,.72,-.20,.42,.50,.04,m);for(const s of [-1,1])h.box('wood',s*.19,.21,0,.04,.42,.40,m);return;}
  for(const s of [-1,1]){h.box('wood',s*.20,.49,-.20,.04,.98,.04,m);h.box('wood',s*.19,.21,.18,.04,.42,.04,m);}
  h.box('wood',0,.93,-.20,.38,.08,.04,m);h.box('wood',0,.70,-.20,.38,.05,.03,m);h.box('wood',0,.20,-.01,.36,.03,.03,m);
}
/** The chairs of a whole hall in one heap, thrown there row upon row. Seen from afar it is a hill with thorns. */
function chairs(h:Heap,low:number,random:()=>number){
  const layers=h.fine?[[13,1.75],[10,1.30],[7,.86],[4,.46],[1,.0]] as const:[[7,1.6],[5,1.0],[3,.5],[1,0]] as const,step=h.fine?.50:.62;
  layers.forEach(([n,r],l)=>{for(let k=0;k<n;k++){const a=(k+(l&1)*.5+random()*.3)/n*Math.PI*2,q=r*(.88+random()*.22),y=low+l*step+(l?-.10:0)+random()*.06,last=l===layers.length-1;
    const m=pose(Math.cos(a)*q,last?low+l*step+.10:y+(l?.12:0),Math.sin(a)*q,last?.34:(random()-.5)*(l?1.5:.5)+(l?.4:0),random()*6.3,last?.2:(random()-.5)*(l?1.3:.4));chair(h,m);}});
}
/** The bell of the house in its trestle. The rope has given way, and the bell sits on the floor below. */
function bell(h:Heap){
  const {fine}=h,n=fine?18:10,W=1.35,D=.72,H=3.05;
  for(const s of [-1,1]){for(const d of [-1,1])h.tube('wood',[[s*(W+.16),0,d*D],[s*W,H-.1,d*.16]],.085,4);h.box('wood',s*(W+.13),.42,0,.12,.14,D*1.9);h.box('wood',s*(W+.05),1.72,0,.12,.14,D*1.06);h.tube('wood',[[s*(W-.02),2.18,0],[s*.66,H-.02,0]],.055,4);}
  h.box('wood',0,H,0,W*2+.7,.22,.26);h.box('wood',0,H+.17,0,.9,.14,.32);
  const m=pose(.12,.03,.04,.0,.3,-.10);h.add('gold',turned([[.62,.0],[.665,.02],[.62,.10],[.53,.24],[.46,.44],[.42,.68],[.36,.84],[.20,.93],[0,.95]],n),m);h.add('black',turned([[0,.30],[.60,.012]],n).toNonIndexed(),m);
  for(const y of [.17,.74])h.add('gold',turned([[y<.5?.575:.402,y-.022],[y<.5?.60:.43,y],[y<.5?.555:.385,y+.022]],n),m);h.tube('gold',[[-.12,.92,0],[-.09,1.04,0],[.09,1.04,0],[.12,.92,0]],.035,5,m);
  // What is left of the rope: a long end from the beam, frayed.
  h.tube('rope',[[-.02,H-.1,.02],[-.05,2.0,.03],[.02,1.3,.0],[-.03,.98,.08]],i=>[.03,.03,.028,.045][i],fine?6:4);
}
/** A concert grand. In water it goes down like a ship, its tail in the air; on a dry floor its front leg has broken. */
function piano(h:Heap,wet:boolean){
  const {fine}=h,L=2.9,W=.76,T=.34,m=wet?pose(0,-.35,.35,1.2,0,.07).scale(new THREE.Vector3(1.13,1.13,1.13)):pose(0,.36,.95,.13,0,.05);
  // Outline from the keyboard round the bent side to the tail; it lies in the plane x, −z.
  const half:readonly (readonly [number,number])[]=fine?[[W,0],[W,.55],[W,1.05],[.62,1.45],[.36,1.75],[.18,2.1],[.10,2.5],[-.12,2.80],[-.42,L],[-.70,2.78],[-W,2.5],[-W,0]]:[[W,0],[W,.95],[.40,1.7],[.12,2.45],[-.35,L],[-W,2.6],[-W,0]];
  const wall:[V3,V3,V3,V3][]=[],pan=(y:number):[V3,V3,V3,V3][]=>half.slice(1,-1).map((p,i)=>[[half[0][0],y,-half[0][1]],[p[0],y,-p[1]],[half[i+2][0],y,-half[i+2][1]],[half[i+2][0],y,-half[i+2][1]]]);
  half.forEach((a,i)=>{const b=half[(i+1)%half.length];wall.push([[a[0],0,-a[1]],[b[0],0,-b[1]],[b[0],T,-b[1]],[a[0],T,-a[1]]]);});
  h.sheet('black',[...wall,...pan(0)],m);h.sheet('gold',pan(T*.62),m);
  // Strings over the iron frame, the raised lid, and the keys.
  if(!wet)h.sheet('steel',Array.from({length:fine?14:6},(_,i):[V3,V3,V3,V3]=>{const x=-.62+i*(fine?.095:.22),e=Math.min(2.6,2.75-Math.max(0,x+.3)*1.55);return [[x-.006,T*.66,-.5],[x+.006,T*.66,-.5],[x+.006,T*.66,-e],[x-.006,T*.66,-e]];}),m);
  const lid=pose(-W,T+.02,0,0,0,.92),open=half.map(([x,z]):V3=>[x+W,0,-z]);h.sheet('black',open.slice(1,-1).map((p,i):[V3,V3,V3,V3]=>[open[0],p,open[i+2],open[i+2]]),m.clone().multiply(lid));h.tube('black',[[.35,T*.6,-.9],[-.05,T+.94,-.95]],.018,4,m);
  h.box('black',0,T*.34,.16,W*2,T*.5,.34,m);if(!wet){h.box('linen',0,T*.62,.17,W*1.72,.03,.20,m);const keys=fine?25:9;for(let k=0;k<keys;k++)if(k%7!==2&&k%7!==6)h.box('black',-W*.84+(k+.5)*W*1.68/keys,T*.66,.13,.022,.03,.11,m);}
  const legs:readonly (readonly [number,number])[]=wet?[[-.6,-.25],[.6,-.25],[-.35,-2.35]]:[[.6,-.25],[-.35,-2.35]];for(const [x,z] of legs)h.tube('black',[[x,0,z],[x,-.30,z],[x,-.62,z]],i=>[.075,.055,.04][i],fine?7:4,m);
  if(!wet)h.tube('black',[[-1.0,.06,1.0],[-.42,.05,1.25]],i=>[.075,.04][i],6);
}
/** Pipes of an organ whose case has rotted away under them: they stand in the water like trees after a flood. */
function pipes(h:Heap,low:number,random:()=>number,ceiling:number){
  const {fine}=h,n=fine?17:10,sides=fine?9:6;
  for(let i=0;i<n;i++){
    const q=(i-(n-1)/2)/((n-1)/2),a=q*1.25,x=Math.sin(a)*2.1,z=-Math.cos(a)*1.5+.9,tall=Math.min(ceiling-.4,2.9+2.5*(1-Math.abs(q))**1.3+random()*.25),r=.08+.075*(1-Math.abs(q)),lean=random()<.24?.16:.03,m=pose(x,low,z,(random()-.5)*lean,-a,(random()-.5)*lean*1.6);
    const key=i%4===1?'gold':'steel';h.add(key,turned([[r*.3,0],[r,.42],[r,tall],[r*.86,tall],[r*.80,tall-.4]],sides),m);h.box('black',0,.62,r*.93,r*1.1,.09,.03,m);
  }
  // Two have fallen across the others' feet.
  for(const [x,z,t] of [[-.5,1.0,.4],[.9,1.35,-.7]] as const)h.add('steel',turned([[.03,0],[.10,.4],[.10,2.4],[.08,2.4],[.07,2.1]],sides),pose(x,low+.22,z,Math.PI/2-.05,t,0));
}
/** Music for an orchestra: stand by stand in their arcs, every one with a sheet on it, and nobody. */
function stands(h:Heap,low:number,random:()=>number){
  const rows=h.fine?[[6,1.1],[9,1.95],[12,2.8]] as const:[[5,1.2],[8,2.4]] as const;
  for(const [n,r] of rows)for(let i=0;i<n;i++){
    const a=(i/(n-1)-.5)*2.7,down=random()<.10,m=pose(Math.sin(a)*r,down?low+.05:low,-Math.cos(a)*r+1.2,down?1.45:(random()-.5)*.06,-a+(random()-.5)*.3,down?.3:(random()-.5)*.08),y=1.0-Math.max(0,low+.02);
    h.box('steel',0,y/2,0,.022,y,.022,m);h.box('steel',0,.02,0,.42,.022,.03,m);h.box('steel',0,.02,0,.03,.022,.42,m);
    const at=(x:number,v:number,o=0):V3=>[x,y-.13+v*.88+o*.4,.08-v*.42+o];h.sheet('steel',[[at(-.24,0),at(.24,0),at(.24,.29),at(-.24,.29)]],m);
    if((i*5+n)%7)h.sheet('paper',[[at(-.21,.01,.012),at(0,.01,.026),at(0,.27,.026),at(-.21,.27,.012)],[at(0,.01,.026),at(.21,.01,.012),at(.21,.27,.012),at(0,.27,.026)]],m);
  }
}
/** `low`: the ground they stand on, under the black water where there is some. `ceiling`: metres above the ground of the well. */
export function raiseSilhouette(kit:Kit,kind:Kind,{x,z,yaw,wet,ceiling}:{x:number;z:number;yaw:number;wet:boolean;ceiling:number},random:()=>number){
  const h=new Heap(kit,x,z,yaw),low=wet?-.36:0;
  if(kind==='harp')harp(h);else if(kind==='chandelier')chandelier(h,low,ceiling);else if(kind==='chairs')chairs(h,low,random);else if(kind==='bell')bell(h);else if(kind==='piano')piano(h,wet);else if(kind==='pipes')pipes(h,low,random,ceiling);else stands(h,wet?-.24:0,random);
  h.done();
}
/** Small things for small wells, none higher than a hand on the rail. */
export function raiseLeavings(kit:Kit,pick:number,x:number,z:number,yaw:number,random:()=>number){
  const h=new Heap(kit,x,z,yaw),n=h.fine?10:6;
  if(pick===0){chair(h,pose(0,.24,0,1.45,.2,.1));h.sheet('paper',Array.from({length:h.fine?7:3},(_,i):[V3,V3,V3,V3]=>{const a=i*2.4,r=.5+i*.13,cx=Math.cos(a)*r,cz=Math.sin(a)*r,c=Math.cos(a*3)*.13,s=Math.sin(a*3)*.13,y=.012+i*.003;return [[cx-c+s,y,cz-s-c],[cx-c-s,y,cz-s+c],[cx+c-s,y+.01,cz+s+c],[cx+c+s,y,cz+s-c]];}));}
  else if(pick===1){// The case of a cello, open: red inside, and empty.
    const line=(k:number,y:number):V3[]=>([[0,-.62],[.20,-.58],[.27,-.36],[.19,-.10],[.23,.12],[.17,.30],[.08,.44],[.07,.62],[-.07,.62],[-.08,.44],[-.17,.30],[-.23,.12],[-.19,-.10],[-.27,-.36],[-.20,-.58]] as const).map(([a,b])=>[a*k,y,b*k]),out=line(1,.24),foot=line(1,.02),rim=line(.9,.10),fan=(l:V3[]):[V3,V3,V3,V3][]=>l.slice(1,-1).map((p,i)=>[l[0],p,l[i+2],l[i+2]]);
    h.sheet('black',out.map((a,i):[V3,V3,V3,V3]=>{const j=(i+1)%out.length;return [foot[i],foot[j],out[j],a];}));h.sheet('circusRed',fan(rim));const lid=pose(-.28,.24,0,0,0,1.95);h.sheet('black',fan(line(1,0).map(([a,b,c]):V3=>[a+.28,b,c])),lid);h.sheet('circusRed',fan(line(.88,.012).map(([a,b,c]):V3=>[a+.28,b,c])),lid);}
  else if(pick===2){for(let i=0;i<(h.fine?6:4);i++)h.box(i%3===1?'red':i%3?'linen':'paper',(random()-.5)*.05,.04+i*.075,(random()-.5)*.05,.36,.07,.28,pose(0,0,0,0,(random()-.5)*.5));h.box('paper',.5,.02,.2,.34,.035,.26,pose(0,0,0,0,.6));}
  else if(pick===3){h.add('steel',turned([[.10,0],[.34,.0],[.36,.03],[.10,.10],[.05,.16],[.04,.30]],n),pose(0,0,0));h.tube('rope',Array.from({length:h.fine?26:12},(_,i):V3=>{const a=i*(h.fine?.75:1.6),r=.30+.05*Math.sin(i);return [.72+Math.cos(a)*r,.03+i*.0065*(h.fine?1:2),Math.sin(a)*r];}),.026,h.fine?5:3);h.box('dark',-.55,.12,.3,.5,.24,.34);h.box('gold',-.55,.17,.475,.07,.05,.012);}
  else{h.add('gold',turned([[.0,0],[.16,.02],[.18,.10],[.10,.16],[.045,.30],[.035,.85],[.16,.90],[.17,.93],[0,.94]],n),pose(0,0,0,0,0,.04));h.add('linen',turned([[.036,0],[.036,.12],[0,.125]],6),pose(-.036,.925,0));h.box('parallelVelvet',.62,.26,.1,.42,.10,.42);for(const s of [-1,1])for(const t of [-1,1])h.box('wood',.62+s*.17,.105,.1+t*.17,.045,.21,.045);}
  h.done();
}
