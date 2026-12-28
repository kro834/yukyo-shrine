import * as THREE from 'three';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../../static-batch.ts';
import type {Kit} from '../../build-kit.ts';
import {stageLook} from '../../stage-look.ts';
import type {StageId} from '../../stage-profile.ts';
import type {MaterialKey} from '../../world-materials.ts';
import {bench,type Bench,type P3} from '../joinery.ts';
import type {Placed} from '../types.ts';
import {face,quarter} from './sazae-wall.ts';

/** Half width of the shaft over the chamber: every crown is hollow and holds the great lantern. */
export const SHAFT=1.6;
const PLATE=5.9,LAMP_Y=10.2,LID=11.6,ROUND=ALL&~PY&~NY;
type Style={wall:MaterialKey;/** boards with cover strips */strips:boolean;post:MaterialKey;line:MaterialKey;bar:MaterialKey;lit:MaterialKey;/** the band where no stair runs behind it */painted:MaterialKey;paper:MaterialKey;panel:MaterialKey;floor:MaterialKey;cleat:MaterialKey;
  trunk:MaterialKey;roof:MaterialKey;dark:MaterialKey;metal:MaterialKey;shade:MaterialKey;/** inside, every line falls where the stair climbs */wrong?:boolean};
const TIMBER:Style={wall:'dark',strips:true,post:'red',line:'red',bar:'dark',lit:'washiLit',painted:'plaster',paper:'washiLit',panel:'plaster',floor:'planks',cleat:'dark',trunk:'wood',roof:'tile',dark:'dark',metal:'gold',shade:'light'};
const STYLES:Partial<Record<StageId,Style>>={
  outer:{...TIMBER,wall:'wood',post:'dark',line:'dark',roof:'roofMetal'},
  abyss:{...TIMBER,wall:'rock',strips:false,post:'rock',line:'rock',lit:'light',painted:'rock',panel:'rock',floor:'stone',cleat:'rock',trunk:'rock',roof:'rock',metal:'steel'},
  circus:{...TIMBER,wall:'circusRed',strips:false,post:'circusIvoryPaint',line:'circusIvoryPaint',bar:'circusBrass',lit:'circusGlow',painted:'circusIvoryPaint',panel:'circusIvoryPaint',trunk:'circusRed',roof:'circusRed',metal:'circusBrass'},
  orchestra:{...TIMBER,post:'gold',line:'gold',bar:'gold',painted:'red',panel:'red',trunk:'dark',roof:'dark'},
  parallel:{...TIMBER,wall:'concrete',strips:false,post:'concrete',line:'steel',bar:'steel',lit:'coolLight',painted:'black',paper:'coolLight',panel:'plaster',floor:'concrete',cleat:'steel',trunk:'concrete',roof:'steel',dark:'concrete',metal:'steel',shade:'coolLight'},
  mountain:{...TIMBER,wall:'concrete',strips:false,post:'concrete',line:'steel',bar:'steel',floor:'concrete',cleat:'steel',trunk:'concrete',roof:'roofMetal',metal:'steel'},
  ultrareal:{...TIMBER,wall:'wood',post:'wood',line:'gold',bar:'gold',lit:'light',painted:'plaster',paper:'light',trunk:'gold',roof:'wood'},
  error:{...TIMBER,wrong:true},
};
export const styleOf=(stage:StageId)=>({...STYLES[stage]??TIMBER,glow:stageLook(stage).lamp});
export type Dress=ReturnType<typeof styleOf>;

/** The shaft as seen from the chamber, and the lantern that hangs in it. */
function shaft(b:Bench,round:readonly Bench[],s:Dress,fine:boolean){
  for(const r of round){const f=face(r,-SHAFT,-SHAFT,1,0,0,1);f.fill(s.wall,0,2*SHAFT,PLATE-.1,8.95);f.fill(s.paper,0,2*SHAFT,8.95,LID);if(fine)f.bars(s.bar,0,2*SHAFT,8.95,LID,.8,.08);f.line(s.line,0,2*SHAFT,8.95,.16,.1);}
  b.quad(s.dark,[-SHAFT,LID,-SHAFT],[SHAFT,LID,-SHAFT],[SHAFT,LID,SHAFT],[-SHAFT,LID,SHAFT]);
  // Open below: from the chamber one looks straight up into it.
  b.box(0,LAMP_Y,0,.95,1.3,.95,s.shade,ALL&~PY);b.box(0,LAMP_Y+.7,0,1.2,.1,1.2,s.line);b.box(0,LAMP_Y-.67,0,1.1,.07,.09,s.line);b.box(0,LAMP_Y-.67,0,.09,.07,1.1,s.line);b.box(0,(LAMP_Y+.75+LID)/2,0,.07,LID-LAMP_Y-.75,.07,s.dark,ROUND);b.fixture(0,LAMP_Y,0,s.glow,6);
}
/** 二重: a wide skirt roof, a lit storey whose windows climb at a slant on every face, a steep roof and the jewel. */
function* temple(b:Bench,round:readonly Bench[],s:Style,fine:boolean):Generator<void>{
  for(const r of round){const f=face(r,-6,-6,1,0,0,-1);f.fill(s.dark,0,12,PLATE,6.5);f.line(s.line,0,12,PLATE+.05,.24,.14);
    // Blocks under the eave, one over every post and one between: a row of teeth against the light of the lane.
    for(const x of fine?[-6,-4,-2,0,2,4]:[-6,-2,2])r.block(x,6.05,-6.12,.42,.4,s.dark,true);}
  yield;
  b.roof({e:7.25,ye:6.62,i:2.75,yi:8.95,wall:6,lift:.5,sag:.12,courses:4,across:8,pitch:fine?1.15:9,skin:s.roof,timber:s.dark,edge:s.dark,rafter:[.09,.12],laps:false,ceiling:false,under:6.5});
  b.done();yield;
  const H=2.6,Y0=8.95,Y1=12.1,lo=[9.5,10.75] as const,hi=[10.45,11.7] as const;
  for(const r of round){const f=face(r,-H,-H,1,0,0,-1);
    f.fill(s.wall,0,2*H,Y0,lo);f.fill(s.shade,0,2*H,lo,hi);f.fill(s.wall,0,2*H,hi,Y1);f.bars(s.bar,0,2*H,lo,hi,fine?.4:.9,.07);
    f.line(s.line,0,2*H,[lo[0]-.07,lo[1]-.07],.18,.1);f.line(s.line,0,2*H,[hi[0]+.07,hi[1]+.07],.18,.1);f.line(s.dark,-.1,2*H+.1,Y0+.1,.3,.2);r.box(-H,(Y0+Y1)/2,-H,.26,Y1-Y0,.26,s.post,ROUND);
    if(fine)for(const x of [-1.3,0,1.3])r.block(x,11.86,-H-.08,.3,.26,s.dark,true);}
  yield;
  b.roof({e:4.15,ye:11.75,i:.34,yi:15.1,wall:H,lift:.42,sag:.16,courses:5,across:6,pitch:fine?1.1:9,skin:s.roof,timber:s.dark,edge:s.dark,rafter:[.08,.11],laps:false,ceiling:false,under:12.1});
  b.hoju(15.02,1.04);b.done();yield;
}
/** Closes the roof between its inner edge and the shaft: a round crown on a square hole leaves the corners open. */
function collar(round:readonly Bench[],key:MaterialKey,i:number,y:number){for(const r of round)r.quad(key,[-SHAFT,y,-SHAFT],[SHAFT,y,-SHAFT],[i,y,-i],[-i,y,-i]);}
/** Dry stone, drawn in like a chimney, one slit winding round it, the rim broken off. */
function* chimney(b:Bench,s:Style,fine:boolean,random:()=>number):Generator<void>{
  const n=fine?16:8,rows:readonly (readonly [r:number,y:number])[]=[[6.15,PLATE],[5.9,6.7],[4.3,7.7],[3.3,9],[2.85,10.6],[2.55,12.2],[2.4,13.8],[2.35,15]],jag=Array.from({length:rows.length*n},()=>random()-.5);
  // Square at the foot, round at the top: |cos| and |sin| pulled towards the corners by what is left of the square.
  const at=(k:number,i:number):P3=>{const [r,y]=rows[k],a=i%n/n*Math.PI*2,c=Math.cos(a),q=Math.sin(a),sq=Math.max(0,1-k/3),l=r*(1-sq)+r/Math.max(Math.abs(c),Math.abs(q))*sq,j=jag[k*n+i%n];return [c*l*(1+j*.05),y+(k===rows.length-1?j*2.4+.6*Math.sin(a*1.5):k?j*.2:0),q*l*(1+j*.05)];};
  for(let k=0;k<rows.length-1;k++){for(let i=0;i<n;i++)b.quad(s.wall,at(k,i+1),at(k,i),at(k+1,i),at(k+1,i+1));if(k===3){b.done();yield;}}
  for(let i=0;i<n;i++){const [p,q]=[at(rows.length-1,i),at(rows.length-1,i+1)],m=(v:P3,y:number):P3=>[v[0]*.8,y,v[2]*.8];b.quad(s.wall,p,m(p,p[1]),m(q,q[1]),q);b.quad(s.wall,m(p,13.6),m(q,13.6),m(q,q[1]),m(p,p[1]));}
  // The slit, a hand in front of the stones so that no joint swallows it.
  const m=fine?22:12;for(let i=0;i<m;i++){const u=(t:number,h:number):P3=>{const a=t*Math.PI*3.2,y=8.9+t*4.6,r=3.62-(y+h-8.9)*.2;return [Math.cos(a)*r,y+h,Math.sin(a)*r];};if(i%5===4)continue;b.quad(s.lit,u((i+.9)/m,0),u(i/m,0),u(i/m,.62),u((i+.9)/m,.62));}
  b.box(0,14.2,0,4.2,.16,.2,'wood');b.box(0,13.4,0,.05,1.5,.05,s.metal,ROUND);b.box(0,12.9,0,.5,.7,.5,'light');b.done();yield;
}
/** すべり塔: the tower of the fair with the slide wound round it. */
function* slide(b:Bench,round:readonly Bench[],s:Style,fine:boolean):Generator<void>{
  for(const r of round){const f=face(r,-6,-6,1,0,0,-1);f.fill(s.post,0,12,PLATE,6.4);for(let i=0;i<12;i++)if(i&1^+(!fine))r.quad(s.wall,[i-5,5.62,-6.16],[i-6,5.62,-6.16],[i-6,6.4,-6.16],[i-5,6.4,-6.16]);}
  collar(round,'circusIvoryPaint',2.9,7.7);
  b.roof({e:6.5,ye:6.36,i:2.9,yi:7.7,wall:6,lift:0,sag:.1,courses:2,across:8,pitch:9,skin:'circusIvoryPaint',timber:s.wall,edge:s.metal,laps:false,ceiling:false,under:6.4});
  const sides=fine?16:10,bands=6;for(let i=0;i<bands;i++){const y=7.4+i*.9,r=2.95-i*.1;b.lathe([[r,0],[r-.1,.9]],y,i&1?'circusIvoryPaint':s.wall,sides);}
  b.done();yield;
  const n=fine?38:22,turns=2.3,u=(t:number,r:number,h:number):P3=>{const a=t*turns*Math.PI*2;return [Math.cos(a)*r,12.1-t*4.6+h,Math.sin(a)*r];};
  for(let i=0;i<n;i++){const p=i/n,q=(i+1)/n,k:MaterialKey=(i>>1)&1?'circusIvoryPaint':s.wall;
    b.quad(s.metal,u(p,2.35,0),u(q,2.35,0),u(q,3.75,.08),u(p,3.75,.08));b.quad(s.dark,u(q,2.35,-.05),u(p,2.35,-.05),u(p,3.75,.02),u(q,3.75,.02));b.quad(k,u(q,3.75,-.12),u(p,3.75,-.12),u(p,3.82,.5),u(q,3.82,.5));b.quad(k,u(p,3.75,.05),u(q,3.75,.05),u(q,3.82,.5),u(p,3.82,.5));}
  b.lathe([[2.4,0],[2.7,.12],[2.7,.3],[2,.32]],12.75,s.metal,sides);b.lathe([[1.75,0],[1.75,1.1]],13.05,s.lit,sides);for(let i=0;i<8;i++){const a=i/8*Math.PI*2;b.box(Math.cos(a)*1.95,13.6,Math.sin(a)*1.95,.1,1.1,.1,s.post,ROUND);}
  // A pointed tent, a stripe to every other side.
  for(let i=0;i<sides;i++){const v=(k:number,r:number,y:number):P3=>[Math.cos(k/sides*Math.PI*2)*r,y,Math.sin(k/sides*Math.PI*2)*r],key:MaterialKey=i&1?'circusIvoryPaint':s.wall;b.quad(key,v(i+1,2.5,14.05),v(i,2.5,14.05),v(i,.9,15),v(i+1,.9,15));b.quad(key,v(i+1,.9,15),v(i,.9,15),v(i,.05,16),v(i+1,.05,16));b.quad(s.wall,v(i,2.45,14.05),v(i+1,2.45,14.05),v(i+1,.1,14.15),v(i,.1,14.15));}
  b.box(0,16.35,0,.07,.9,.07,s.metal);for(const k of [1,-1])b.quad(s.wall,[k>0?.03:.95,16.42,0],[k>0?.95:.03,16.5,0],[k>0?.95:.03,16.6,0],[k>0?.03:.95,16.8,0]);b.done();yield;
}
/** An organ whose pipes stand like a stair, each side beginning where the last one ended. */
function* organ(b:Bench,round:readonly Bench[],s:Style,fine:boolean):Generator<void>{
  for(const r of round){const f=face(r,-6,-6,1,0,0,-1);f.fill(s.dark,0,12,PLATE,6.5);f.line(s.line,0,12,PLATE+.08,.2,.14);}
  collar(round,s.dark,3.1,8.2);
  b.roof({e:6.7,ye:6.5,i:3.1,yi:8.2,wall:6,lift:.1,sag:-.14,courses:4,across:6,pitch:fine?1.4:9,skin:s.roof,timber:s.dark,edge:s.line,laps:false,ceiling:false,under:6.5});b.done();yield;
  const H=2.75,n=fine?9:6;
  for(const r of round){const f=face(r,-H,-H,1,0,0,-1),lo=[8.55,9.8] as const,hi=[9.25,10.5] as const;f.fill(s.wall,0,2*H,8.1,lo);f.fill(s.lit,0,2*H,lo,hi);f.fill(s.wall,0,2*H,hi,[hi[0]+.5,hi[1]+.5]);f.line(s.line,0,2*H,lo,.14,.1);f.line(s.line,0,2*H,[hi[0]+.5,hi[1]+.5],.22,.16);f.bars(s.bar,0,2*H,lo,hi,fine?.5:1.1,.07);
    for(let i=0;i<n;i++){const t=(i+.5)/n,x=(t*2-1)*(H-.05),y=9.4+1.25*t,top=11.6+3.1*t,w=.25-.05*t;r.geometry(new THREE.CylinderGeometry(w,w,top-y,fine?8:6,1,true).translate(x,(y+top)/2,-H+.3),s.metal);
      if(fine){r.geometry(new THREE.ConeGeometry(w,w*1.1,8,1,true).translate(x,top+w*.55,-H+.3),s.metal);r.quad(s.dark,[x+w*.5,y+.5,-H+.3-w-.015],[x-w*.5,y+.5,-H+.3-w-.015],[x-w*.36,y+.86,-H+.3-w-.015],[x+w*.36,y+.86,-H+.3-w-.015]);}}
    r.box(-H+.02,11.4,-H+.02,.3,6.6,.3,s.dark,ROUND);r.lathe([[.22,0],[.3,.1],[.12,.3],[.2,.5],[0,.85]],14.7,s.metal,6,-H+.02,-H+.02);b.done();yield;}
  b.lathe([[2,0],[1.9,.5],[.9,1.4],[.3,1.8],[.3,2.4]],LID,s.dark,fine?12:8);b.lathe([[.3,0],[.62,.25],[.72,.65],[.55,1.05],[.2,1.25],[.1,1.7],[0,1.95]],14.85,'light',fine?12:8);b.done();yield;
}
/** Two stairwells of an estate that belong to no block. Somebody pays for the light in one of them. */
function* wells(b:Bench,round:readonly Bench[],s:Style,fine:boolean):Generator<void>{
  for(const r of round)r.box(-2.21,6.12,-3.91,7.82,.44,4.42,s.dark);for(const x of [-6,6]){b.beam([x,6.95,-6],[x,6.95,6],.05,.06,'steel',false);for(let z=-6;z<=6;z+=fine?1.5:3)b.box(x,6.64,z,.05,.62,.05,'steel',ROUND);}for(const z of [-6,6])b.beam([-6,6.95,z],[6,6.95,z],.05,.06,'steel',false);
  b.done();yield;
  for(const [x,top,key] of [[-1.62,15.2,s.lit],[1.62,12.9,s.painted]] as const){
    const w=1.42,d=2.5,foot=6.3,inner=x<0?PX:NX;b.box(x,(foot+top)/2,0,2*w,top-foot,2*d,'concrete',ROUND&~inner);
    // The sides that face each other stand in the shaft: below its lid only the ends are there, or two blades hang over the chamber.
    b.box(x,(LID+top)/2,0,2*w,top-LID,2*d,'concrete',inner);for(const o of [1,-1])b.box(x,(foot+LID)/2,o*2.1,2*w,LID-foot,.8,'concrete',inner);
    b.box(x,top+.1,0,2*w+.3,.2,2*d+.3,'concrete');
    // Landings zigzag behind glass on the long sides, a strip of glass runs up the narrow ones.
    const flights=Math.floor((top-7)/1.35);for(const o of [1,-1]){const f=face(b,x+(o>0?w:-w),o>0?d:-d,0,-o,o,0);if(x*o<0)continue;for(let i=0;i<flights;i++){const y=6.9+i*1.35,up=i&1;f.fill(key,.5,2*d-.5,up?[y+.9,y]:[y,y+.9],up?[y+1.45,y+.55]:[y+.55,y+1.45],.02);if(fine)f.bars('steel',.5,2*d-.5,up?[y+.9,y]:[y,y+.9],up?[y+1.45,y+.55]:[y+.55,y+1.45],.66,.05,.02);}}
    for(const o of [1,-1]){const f=face(b,x-o*.62,o*d,o,0,0,o);for(let i=0;i<flights;i++)f.fill(key,0,1.24,7.05+i*1.35,8+i*1.35,.02);}
  }
  // What closes the gap between them, and the bridge across it.
  b.box(0,(6.3+LID)/2,0,.42,LID-6.3,3.4,'concrete',PZ|NZ|PY);b.box(0,9.7,2.1,.42,.3,.7,'concrete');b.post(-1.62,-.9,15.3,16.6,.8,'parallelBlue',false,fine?14:8);b.lathe([[0,.16],[.82,0]].reverse() as [number,number][],16.6,'parallelBlue',fine?14:8,-1.62,-.9);b.box(1.62,14.1,1.2,.06,2.2,.06,'steel');for(const y of [14.4,14.8,15.1])b.box(1.62,y,1.2,.05,.05,1.1,'steel');b.done();yield;
}
/** The cage of a lift that was never built, as a lantern of brass, and the stair still winding round it. */
function* cage(b:Bench,round:readonly Bench[],s:Style,fine:boolean):Generator<void>{
  for(const r of round){const f=face(r,-6,-6,1,0,0,-1);f.fill(s.wall,0,12,PLATE,6.5);f.line(s.line,0,12,PLATE+.1,.2,.16);}
  collar(round,s.roof,2.9,8.5);
  b.roof({e:6.8,ye:6.56,i:2.9,yi:8.5,wall:6,lift:.08,sag:-.1,courses:4,across:6,pitch:9,skin:s.roof,timber:s.wall,edge:s.line,laps:false,ceiling:false,under:6.5});b.done();yield;
  const n=fine?16:10,k=fine?12:8;b.lathe([[2.95,0],[3.05,.14],[3.05,.36],[2.7,.42]],8.36,s.line,n);b.lathe([[2.3,0],[2.3,3.2],[2.1,3.9],[1.6,4.6],[.9,5.1],[.3,5.3]],8.75,s.lit,n);
  const ribs=[[2.55,8.7],[2.55,12],[2.32,12.8],[1.78,13.55],[1.02,14.12],[.2,14.4]];for(let i=0;i<k;i++){const a=i/k*Math.PI*2,c=Math.cos(a),q=Math.sin(a);for(let j=0;j<ribs.length-1;j++)b.leg([ribs[j][0]*c,ribs[j][1],ribs[j][0]*q],[ribs[j+1][0]*c,ribs[j+1][1],ribs[j+1][0]*q],.1,s.line);}
  // The flight outside the bars, one turn and a half.
  const m=fine?30:16;for(let i=0;i<m;i++){const u=(t:number,r:number,h:number):P3=>{const a=-t*Math.PI*3;return [Math.cos(a)*r,8.8+t*3.2+h,Math.sin(a)*r];},p=i/m,q=(i+1)/m;b.quad(s.wall,u(p,3.2,0),u(q,3.2,0),u(q,3.2,.62),u(p,3.2,.62));b.quad(s.wall,u(q,3.2,0),u(p,3.2,0),u(p,2.5,0),u(q,2.5,0));b.quad(s.line,u(p,3.24,.6),u(q,3.24,.6),u(q,3.24,.72),u(p,3.24,.72));b.quad(s.line,u(p,3.24,.72),u(q,3.24,.72),u(q,3.1,.72),u(p,3.1,.72));}
  b.lathe([[2.62,0],[2.7,.1],[2.62,.2]],12,s.line,n);b.lathe([[.5,0],[.62,.16],[.3,.4],[.14,.9],[.34,1.2],[.4,1.5],[.24,1.8],[.05,2.1],[0,2.45]],14.32,s.line,fine?10:6);b.done();yield;
}
/** Everything above the plate. */
export function* raiseShell(kit:Kit,p:Placed,stage:StageId,fine:boolean,s:Dress,random:()=>number):Generator<void>{
  const round=[0,1,2,3].map(q=>bench(kit,p.centre.x,p.centre.z,quarter(p.turn,q))),b=round[0];
  shaft(b,round,s,fine);for(const r of round)r.done();yield;
  const crown=stage==='abyss'?chimney(b,s,fine,random):stage==='circus'?slide(b,round,s,fine):stage==='orchestra'?organ(b,round,s,fine):stage==='parallel'?wells(b,round,s,fine):stage==='ultrareal'?cage(b,round,s,fine):temple(b,round,s,fine);
  for(const _ of crown){for(const r of round)r.done();yield;}
}
