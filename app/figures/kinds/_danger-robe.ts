import {skirt} from '../cloth.ts';
import {mix,noise,smooth,type Bind,type Layer,type Sculpt,type Stuff,type Vec,type Weights} from '../sculpt.ts';
import {BENI,DORO_DRY,HOLE,KURO,SHIBU,SUSU,hem} from '../palette.ts';

const TAU=Math.PI*2,bump=(x:number,at:number,wide:number)=>Math.exp(-(((x-at)/wide)**2)),clamp=(x:number)=>x<0?0:x>1?1:x;
/** The column between hem and box: four joints, and between them three rolls of slack, of which the first and the last may swell, so that the
 * cloth stretches when the stand is lifted and rolls over itself when it is put down. Name, parent, height. */
export const COLUMN=[['hips',null,.45],['roll1','hips',.76],['spine','hips',1.05],['roll2','spine',1.375],['chest','spine',1.70],['roll3','chest',1.87],['neck','chest',2.02]] as const;
export const SKIRT=skirt({top:.45,knee:.22,hem:.012,knees:[.285,.252],hems:[.30,.268]});
/** Six chains round the hem, by bearing. */
export const HEMS=[0,1.05,2.1,Math.PI,-2.1,-1.05] as const;
const hangs=SKIRT.bind as (p:{x:number;y:number;z:number})=>readonly (readonly [string,number])[],
 cling:Bind=p=>{const y=p.y;if(y<.53){const t=clamp((y-.45)/.31);return [...hangs(p).map(([b,w])=>[b,w*(1-t)] as const),['roll1',t]];}
  for(let i=1;i<COLUMN.length;i++){const [a,,low]=COLUMN[i-1],[b,,high]=COLUMN[i];if(y<high)return [[a,(high-y)/(high-low)],[b,(y-low)/(high-low)]];}return 'neck';};
/** Half widths, half depths and squareness by height: no shoulders anywhere, the neck is as wide as the box it carries. */
const SHAPE=[[0,.300,.270,1],[.30,.283,.253,1],[.80,.232,.202,1],[1.20,.186,.163,.95],[1.40,.172,.150,.9],[1.65,.173,.153,.72],[1.90,.164,.151,.48],[2.07,.150,.150,.30]] as const;
function shape(y:number,k:1|2|3){let i=0;while(i<SHAPE.length-2&&y>SHAPE[i+1][0])i++;const a=SHAPE[i],b=SHAPE[i+1];return mix(a[k],b[k],clamp((y-a[0])/(b[0]-a[0])));}
/** The fourteen valleys, front first, towards its left: bearing in degrees under the box, at the sash and at the hem; depth
 * under the box and at the hem; the height at which the lower part begins; which lip hangs over. The cloth hangs from the
 * four corners of the box, so the deep ones stand in pairs beside each corner; the hands come out of the two at its sides. */
const VALLEYS=[[14,8,12,.045,.13,1.30,1],[33,30,41,.13,.27,1.30,-1],[57,50,66,.12,.13,.80,1],[90,90,97,.05,.31,1.30,1],[123,108,120,.12,.15,1.30,-1],[147,133,147,.13,.28,1.02,1],[171,156,176,.06,.17,1.30,-1],[195,183,201,.08,.30,1.30,1],[213,206,221,.12,.12,.72,1],[238,229,246,.14,.26,1.30,-1],[270,267,268,.05,.16,1.30,-1],[303,287,293,.13,.31,1.30,1],[327,312,313,.13,.14,1.05,-1],[347,337,340,.035,.29,1.30,1]] as const,SLITS=[3,10],D=Math.PI/180;
/** Across one fold: where the columns of the net stand, and how far each lies in the valley. The cloth climbs slowly out of
 * a valley and drops back over a sharp lip, to the one side or to the other. */
const ACROSS=[0,.12,.38,.68,.88],RISING=[1,.80,.40,.02,.30],FALLING=[1,.30,.02,.40,.80],K=ACROSS.length,sinks=(i:number)=>VALLEYS[i][6]>0?RISING:FALLING;
/** Depth of a fold as a share of the radius. */
function depth(i:number,y:number){
 const [,,,top,low,from]=VALLEYS[i];
 if(y<1.36)return low*smooth(from+.03,from-.70,y)**.75+.062*bump(y,1.29,.11)*(from>1.2?1:.4);
 return top*smooth(1.52,1.98,y)**.7+.058*bump(y,1.44,.10)+.012+(SLITS.includes(i)?.085*smooth(1.50,1.60,y)*smooth(1.99,1.90,y):0);
}
/** Where a valley runs at a height; no fold hangs plumb. */
function bearing(i:number,y:number){
 const [top,waist,low]=VALLEYS[i],a=y>1.36?mix(waist,top,smooth(1.40,2.0,y)):mix(low,waist,smooth(.05,1.32,y));return a*D+(.050*Math.sin(y*4.3+i*4.1)+.030*Math.sin(y*9.1+i*2.3))*smooth(2.06,1.9,y);
}
/** A point of the robe's outside: `col` counts net columns, a handful to a fold. */
function drape(col:number,y:number):[number,number,number]{
 const folds=VALLEYS.length,i=Math.floor(col/K)%folds,c=col%K,next=(i+1)%folds,lean=VALLEYS[i][6],sink=sinks(i)[c],from=bearing(i,y),to=bearing(next,y)+(next?0:TAU),d=mix(depth(i,y),depth(next,y),ACROSS[c]),
  // One lip of each fold hangs over its valley, which is what makes cloth look heavy.
  over=smooth(2.04,1.8,y)*clamp(d*6),t=ACROSS[c]+(c===4&&lean>0?.19*over:c===1&&lean<0?-.19*over:0),
  a=mix(from,to,t),e=shape(y,3),p=mix(.35,1,e),si=Math.sin(a),co=Math.cos(a),wide=(to-from)/.45,
  cinch=1-.105*bump(y,1.36,.05)+.060*bump(y,1.49,.065)*(1+.8*Math.sin(a*2+.8))+.030*bump(y,1.215,.06),
  // Buckles where the weight is caught: short ridges that run slantwise, above the sash and again where the hem breaks.
  buckle=.0095*Math.sin(y*47+a*3.4+2.4*noise(Math.cos(a)*2,y*4,Math.sin(a)*2))*(bump(y,1.56,.11)+bump(y,.19,.12)+.16)*(1-sink*.6)+.0075*Math.sin(y*23-a*2.7+3*noise(Math.cos(a)*2,y*2,Math.sin(a)*2))*bump(y,1.80,.17),
  // Under the box the cloth is held by its four corners only: between them it hangs in shallow bows, one under the other.
  face=Math.round(a/TAU*4),side=(a/TAU*4-face)*2,bow=1-side*side,swag=(face%2?.0045:.0125)*bow*smooth(1.50,1.62,y)*smooth(2.045,1.96,y)*(.35+1.1*noise(y*7+face*3.7,2.2,face))*Math.sin((y+.105*bow+.045*noise(y*5,face*1.7,8)+.012*Math.sin(a*5+face))*TAU/.150+face*1.9),
  slack=.022*(noise(Math.cos(a)*2.4+3,Math.sin(a)*2.4+y*2.6,1.7)-.5)*smooth(2.05,1.8,y),crest=.042*(noise(i*2.7,y*1.6,4)-.42)*wide,
  // Behind, the cloth is longer than it is tall and lies out on the floor.
  train=.34*smooth(.16,.0,y)*Math.max(0,-co)**1.5,r=cinch*(1-d*sink+crest*(1-sink)*smooth(2.03,1.85,y))+(buckle+slack+swag)/.2+train;
 return [shape(y,1)*Math.sign(si)*Math.abs(si)**p*r,shape(y,2)*Math.sign(co)*Math.abs(co)**p*r,sink*clamp(d*8)];
}
/** Heights of the net from the hem upward; close together where the soaked edge, the tide line and the buckles are. */
const LEVELS=[.012,.035,.075,.120,.142,.158,.180,.22,.28,.35,.44,.55,.68,.82,.96,1.08,1.17,1.24,1.29,1.36,1.425,1.46,1.50,1.545,1.588,1.630,1.672,1.714,1.756,1.798,1.840,1.882,1.924,1.966,2.008,2.045,2.072],FEW=[.012,.06,.142,.160,.20,.33,.55,.85,1.12,1.25,1.29,1.36,1.425,1.49,1.60,1.76,1.92,2.03,2.072];
/** Old silk has lost its sheen; `cavity` below 1 keeps a torch from lifting the dark cloth to grey. */
const RED:Stuff={...BENI,rough:.88,weave:1,mottle:.55,cavity:.63},TANNED:Stuff={...SHIBU,rough:.95,cavity:.38},BLACK_SILK:Stuff={color:'#1d1917',rough:.80,weave:.6,mottle:.3,cavity:.40};

/** Cotton of the sleeves and of whatever lies inside the cloth. */
export const BLACK:Stuff={...KURO,cavity:.42};

export function robe(s:Sculpt){
 const small=s.detail<.9,ys=small?FEW:LEVELS,step=small?[0,2,4]:[0,1,2,3,4],n=VALLEYS.length*step.length,colAt=(i:number)=>{const j=((i%n)+n)%n;return Math.floor(j/step.length)*K+step[j%step.length];};
 for(const [name,parent,y] of COLUMN)s.bone(name,parent,[0,y,0]);SKIRT.bones(s);s.bone('sole','hips',[0,.12,0]);
 // Below the hem the net turns in and climbs up again: the edge is doubled, a finger thick, and dark inside.
 const inside=[[-.0065,.968],[.004,.935],[.050,.925],[.100,.915]] as const,rows=ys.length+inside.length,row=(v:number)=>Math.round(v*(rows-1))-inside.length,lip=(col:number)=>col%K===(VALLEYS[Math.floor(col/K)%VALLEYS.length][6]>0?4:1);
 s.net({nu:n,nv:rows-1,exact:true,closed:true,flip:true,stuff:RED,bind:cling,at:(u,v,out)=>{
   const j=row(v),col=colAt(Math.round(u*n)),y=j<0?ys[0]:ys[j],[x,z,sink]=drape(col,y),a=Math.atan2(x,z),lift=.018*noise(a*2.2+5,3.3)+.008*noise(a*9,1.1);
   if(j<0){const [h,k]=inside[-1-j],[ix,iz]=drape(col,ys[0]+Math.max(0,h));out.set(ix*k,ys[0]+h+lift*(1-smooth(.03,.1,h)),iz*k);}
   // Above the sash the cloth is slack and hangs over it, lowest on the crests.
   else out.set(x,y+lift*smooth(.16,.01,y)-.022*bump(y,1.445,.035)*(1-sink)*(1+.6*Math.sin(a*2+.8)),z);},
  shade:(p,u)=>{const col=colAt(Math.round(u*n)),q=drape(col,p.y)[2];return (lip(col)?1:.62)*(1-.6*q)*mix(.55,1,smooth(.02,.75,p.y));},
  // The red has lived on only where the cloth stood out to the light: on the lips of the folds.
  blend:[[TANNED,(p,u)=>{const col=colAt(Math.round(u*n)),q=drape(col,p.y)[2];return Math.max(lip(col)?0:mix(.84,1,smooth(.05,.5,q)),.85*smooth(.36,.62,noise(p.x*8+2,p.y*2.6,p.z*8)),.6*smooth(.75,.2,p.y));}],
   [SUSU,(p,u)=>{const col=colAt(Math.round(u*n));return SLITS.includes(Math.floor(col/K)%VALLEYS.length)&&col%K===0?smooth(1.50,1.62,p.y)*smooth(2.0,1.9,p.y):0;}],
   // What the floors have thrown up at it has dried in runs; the soaked edge is wet only in places, or it would shine like oilcloth.
   [DORO_DRY,p=>.34*smooth(.50,.74,noise(p.x*17+3,p.y*2.3,p.z*17))*smooth(1.05,.12,p.y)],
   [{...TANNED,rough:.70,wet:.35},p=>smooth(.17,.06,p.y+.05*(noise(p.x*9,3.1,p.z*9)-.5))],...hem(TANNED,{top:.15,seed:3,wet:.55,rough:.34}).map(([stuff,cover],i)=>[stuff,(p,u,v)=>cover(p,u,v)*(i?1:smooth(.46,.70,noise(p.x*21,p.y*16,p.z*21)))] as Layer),[BLACK,(_p,_u,v)=>row(v)<-1?1:0]]});
 s.net({nu:n,nv:1,exact:true,closed:true,stuff:{...KURO,color:'#0d0b0b'},bind:(p,u,v)=>v<.5?(cling as (p:unknown,u:number,v:number)=>Weights)(p,u,v):'sole',at:(u,v,out)=>{const [x,z]=drape(colAt(Math.round(u*n)),.112);out.set(x*.915*(1-v),.112+.03*v,z*.915*(1-v));}});
 collar(s,small);sash(s,small);
}
/** The top of the cloth, seen only when the stand is lifted off: a rolled edge, a flat margin, and nothing in the middle. */
function collar(s:Sculpt,small:boolean){
 const n=small?14:32,rows=[[.149,2.066],[.1485,2.078],[.142,2.083],[.134,2.078],[.127,2.066],[.104,2.060],[.0995,2.052]] as const,m=rows.length-1,
  ring=(u:number,r:number,y:number,out:{set(x:number,y:number,z:number):unknown})=>{const a=u*TAU,q=r>.12?.62:1,si=Math.sin(a),co=Math.cos(a),k=r*(1+.012*Math.sin(a*7+1)+.01*Math.sin(a*13));out.set(Math.sign(si)*Math.abs(si)**q*k,y,Math.sign(co)*Math.abs(co)**q*k);};
 s.net({nu:n,nv:m,exact:true,closed:true,flip:true,stuff:TANNED,bind:'neck',occlusion:.6,at:(u,v,out)=>{const [r,y]=rows[Math.round(v*m)];ring(u,r,y+.004*Math.sin(u*TAU*5),out);},blend:[BLACK,(_p,_u,v)=>smooth(.45,.7,v)]});
 s.net({nu:n,nv:1,exact:true,closed:true,flip:true,stuff:HOLE,bind:'neck',at:(u,v,out)=>{ring(u,mix(.103,0,v),2.057,out);}});
}
/** Black silk wound twice and tied at the back; it cuts into the cloth and sags a little in front. */
function sash(s:Sculpt,small:boolean){
 const n=small?16:32,rows=[[1.298,.955],[1.302,1.03],[1.326,1.052],[1.352,1.032],[1.358,1.062],[1.388,1.070],[1.414,1.045],[1.420,.955]] as const,m=rows.length-1;
 s.net({nu:n,nv:m,exact:true,closed:true,flip:true,stuff:BLACK_SILK,bind:'roll2',at:(u,v,out)=>{const a=u*TAU,[y,k]=rows[Math.round(v*m)],w=1+.010*Math.sin(a*5+v*5)+.012*(noise(Math.sin(a)*3,v*4,Math.cos(a)*3)-.5);out.set(Math.sin(a)*.1645*k*w,y-.012*Math.cos(a)+.006*Math.sin(a+.6)+.004*Math.sin(a*3+v*4),Math.cos(a)*.1435*k*w);},shade:(_p,_u,v)=>Math.abs(v*m-3)<.6?.4:.75});
 const z=-.162;s.ball([.012,1.366,z-.012],[.040,.034,.026],{around:small?9:12,steps:small?6:8,stuff:BLACK_SILK,bind:'roll2',push:p=>{const a=Math.atan2(p.y-1.366,p.x-.012);const k=1+.12*Math.sin(a*3+.7)+.07*Math.sin(a*7);p.x=.012+(p.x-.012)*k;p.y=1.366+(p.y-1.366)*k;}});
 for(const [name,x,tip,long,seed] of [['endL',.026,.060,.30,1],['endR',-.012,-.040,.255,4]] as const){
  s.bone(name,'roll2',[x,1.352,z-.018]);const path:Vec[]=[[x,1.360,z-.010],[x+(tip-x)*.25,1.325,z-.034],[x+(tip-x)*.6,1.352-long*.55,z-.030],[tip,1.352-long,z-.036]];
  s.strip(path,v=>mix(.040,.078,smooth(0,.5,v)),{thick:.008,steps:7,curl:.10,ragged:.25,across:[1,0,seed*.05],stuff:BLACK_SILK,bind:name,shade:(_p,_u,v)=>mix(.6,1,smooth(0,.3,v))});
 }
}
export const SASH_ENDS=[['endL',[.060,1.052,-.198]],['endR',[-.040,1.097,-.198]]] as const satisfies readonly (readonly [string,Vec])[];
