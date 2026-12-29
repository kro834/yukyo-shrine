import * as THREE from 'three';
import type {Layer,Sculpt,Stuff,Vec} from '../sculpt.ts';
import {mix,noise,smooth} from '../sculpt.ts';
import {HADA} from '../palette.ts';

/** A stoker's hand: broad palm, swollen joints, coal in everything. It hangs like the toolkit's hand, thumb forward and
 * palm to the body, and has the same three bones, but is modelled where that one is bent: the wiping is all he does. */
const COAL:Stuff={color:'#231e1b',rough:.74,mottle:.35},WORN:Stuff={color:'#5a5048',rough:.6,mottle:.3},NAIL:Stuff={color:HADA.color,rough:.38},
 /** What is left when somebody has wiped one palm for thirty years. */CLEAN:Stuff={color:'#b9ae9c',rough:.62,mottle:.12},CUT:Stuff={color:'#3a302a',rough:.7};
export function workHand(s:Sculpt,at:Vec,side:number,parent:string,clean:number){
 const k=1.05,thin=(n:number)=>Math.round(n*(s.detail<1?.80:1)),thick=1.17,[X,Y,Z]=at,spot=(a:number,b:number,c:number):Vec=>[X-side*a*k,Y+b*k,Z+c*k],bones={fingers:parent+'-fingers',tips:parent+'-tips',thumb:parent+'-thumb'};
 s.bone(bones.fingers,parent,spot(0,-.092,0));s.bone(bones.tips,bones.fingers,spot(.010,-.136,0));s.bone(bones.thumb,parent,spot(.004,-.028,.030));
 /** Palm side of a round member: 1 on the inside, 0 on the back. Cleaned skin ends in a ragged black edge. */
 const inner=(u:number)=>-side*Math.sin(u*Math.PI*2),skin=(rub:(p:THREE.Vector3,u:number,v:number)=>number,wear:(p:THREE.Vector3,u:number,v:number)=>number):Layer[]=>[[WORN,wear],[CLEAN,(p,u,v)=>clean*rub(p,u,v)*smooth(.06,.40,inner(u)+.34*(noise(p.x*90,p.y*70,p.z*90)-.5))]];
 const bends=[[.0085,.0360,-.0300,-.0120],[.0085,.0140,-.0560,.0250],[.0090,-.0060,-.0820,.0100]] as const;
 s.loft([{at:spot(0,.026,0),rx:.0140*k,rz:.0205*k},{at:spot(.001,-.014,.001),rx:.0215*k,rz:.0335*k},{at:spot(.002,-.046,.002),rx:.0205*k,rz:.0430*k},{at:spot(.002,-.076,.001),rx:.0175*k,rz:.0465*k},{at:spot(.001,-.097,0),rx:.0135*k,rz:.0445*k},{at:spot(.001,-.106,0),rx:.0085*k,rz:.0400*k}],{around:thin(18),steps:thin(9),level:true,ends:[false,true],stuff:COAL,
  bind:p=>{const t=smooth(-.080,-.104,(p.y-Y)/k);return [[parent,1-t],[bones.fingers,t]];},
  push:(p,u)=>{const a=inner(u),y=(p.y-Y)/k,z=(p.z-Z)/k,g=(cy:number,cz:number,ry:number,rz:number)=>Math.max(0,1-((y-cy)/ry)**2-((z-cz)/rz)**2);
   let d=a>0?.0125*g(-.040,.026,.040,.022)+.0065*g(-.055,-.030,.045,.018)-.0060*g(-.060,.002,.034,.020):0;if(a<0)for(let i=0;i<4;i++)d+=.0042*g(-.092,(1.5-i)*.0212,.015,.0095)+.0016*Math.max(0,1-(Math.abs(z-(1.5-i)*.0180)/.0035)**2)*smooth(-.012,-.040,y)*smooth(-.094,-.080,y);p.x-=side*(a>0?1:-1)*d*k;},
  blend:[...skin(p=>smooth(.012,-.012,(p.y-Y)/k),(p,u)=>{const a=inner(u),y=(p.y-Y)/k,z=(p.z-Z)/k;return a<0?.55*Math.max(...[0,1,2,3].map(i=>Math.max(0,1-((y+.092)/.010)**2-((z-(1.5-i)*.0212)/.007)**2))):.18*a;}),
   [CUT,(p,u)=>{if(inner(u)<.2)return 0;const y=(p.y-Y)/k,z=(p.z-Z)/k;let q=0;for(const [,z0,y0,z1] of bends){const t=Math.max(0,Math.min(1,(z0-z)/(z0-z1))),line=mix(y0,y0-.012,t)+.010*Math.sin(t*3.1);q=Math.max(q,1-smooth(.0010,.0034,Math.abs(y-line)));}return .75*q;}]]});
 const fingers=[[.0850,.0102,.20,.0318],[.0945,.0106,.17,.0106],[.0880,.0101,.23,-.0106],[.0690,.0088,.32,-.0312]] as const;
 fingers.forEach(([length,wide,curl,z],i)=>{
  const path:Vec[]=[],radii:number[]=[],angles=[curl*.4,curl*1.35,curl*1.9],parts=[.50,.28,.22],fan=(1.5-i)*.05;let a=.001,b=-.088,c=z,knuckle=0;
  parts.forEach((part,j)=>{const l=part*length,dx=Math.sin(angles[j])*l,dy=-Math.cos(angles[j])*l;if(!j){path.push(spot(a,b,c));radii.push(wide*1.02);}path.push(spot(a+dx*.5,b+dy*.5,c+fan*l*.5));radii.push(wide*[.94,.86,.86][j]);a+=dx;b+=dy;c+=fan*l*(j===2?-.4:1);path.push(spot(a,b,c));radii.push(wide*[1.05,.92,.42][j]);if(!j)knuckle=Y+b*k;});
  s.limb(path,radii.map(r=>r*k*thick),{around:8,steps:thin(9),flat:.94,stuff:COAL,bind:p=>{const t=smooth(knuckle+.009*k,knuckle-.009*k,p.y);return [[bones.fingers,1-t],[bones.tips,t]];},
   blend:[...skin(()=>1,(_p,u,v)=>inner(u)<-.2?.6*Math.max(0,1-((v-.50)/.055)**2)+.4*Math.max(0,1-((v-.78)/.04)**2):.12),[CUT,(_p,u,v)=>inner(u)>.1?.7*Math.max(1-smooth(.004,.022,Math.abs(v-.49)),1-smooth(.004,.020,Math.abs(v-.77)),1-smooth(.004,.02,Math.abs(v-.07))):0]]});
  // The nail lies on the back of the last joint; its rim is what stays black longest.
  const turn=angles[2],nx=Math.cos(turn),ny=-Math.sin(turn),dx=Math.sin(turn),dy=-Math.cos(turn),w=wide*thick*.80,tip=.0125;
  s.net({nu:3,nv:2,flip:side>0,stuff:NAIL,bind:bones.tips,occlusion:.3,blend:[COAL,(_p,u,v)=>Math.max(smooth(.62,.95,Math.abs(u-.5)*2),smooth(.72,1,v),.5*smooth(.2,0,v))],at:(u,v,out)=>{const q=(u-.5)*2,h=wide*thick*(.90-.16*q*q-.22*v)*1.0,l=-.0165+tip*v*1.15;out.set(X-side*(a+dx*l-nx*h)*k,Y+(b+dy*l-ny*h)*k,Z+(c+q*w*(1-.12*v))*k);}});
 });
 s.limb([spot(.004,-.018,.018),spot(.008,-.036,.034),spot(.013,-.056,.050),spot(.017,-.071,.057),spot(.021,-.086,.062),spot(.024,-.100,.064)],[.0160,.0150,.0122,.0128,.0112,.0055].map(r=>r*k*1.08),{around:8,steps:7,stuff:COAL,bind:p=>{const t=smooth(.026,.044,(p.z-Z)/k);return [[parent,1-t],[bones.thumb,t]];},blend:skin(()=>.9,(_p,_u,v)=>.45*Math.max(0,1-((v-.62)/.07)**2))});
 s.net({nu:3,nv:2,flip:side>0,stuff:NAIL,bind:bones.thumb,occlusion:.3,blend:[COAL,(_p,u,v)=>Math.max(smooth(.6,.95,Math.abs(u-.5)*2),smooth(.72,1,v))],at:(u,v,out)=>{const q=(u-.5)*2,o=spot(.0205+.004*v-.0128*(1-.18*q*q-.10*v),-.0845-.0145*v,.0615+.0030*v+q*.0088);out.set(...o);}});
 return bones;
}
