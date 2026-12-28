import * as THREE from 'three';
import type {Design} from '../figure.ts';
import {skirt} from '../cloth.ts';
import {bipedBones,bipedLimbs,carry,plantFeet} from '../biped.ts';
import {lookAt} from '../figure.ts';
import {handOver,mix,noise,smooth,type Stuff,type Vec} from '../sculpt.ts';
import {face,line,mound,pit} from '../relief.ts';
import {hand} from '../hand.ts';
import {hair} from '../hair.ts';

const ROBE:Stuff={color:'#23211f',rough:.93,weave:1,mottle:.5},LINING:Stuff={color:'#5a1512',rough:.8,weave:.7},UNDER:Stuff={color:'#a59a86',rough:.95,weave:1,mottle:.6},SKIN:Stuff={color:'#8b8175',rough:.55,mottle:.35},NAIL:Stuff={color:'#1a1512',rough:.3},
 HAIR:Stuff={color:'#15110f',rough:.42,wet:.5,grain:.45},MASK:Stuff={color:'#cfc3ab',rough:.42,grain:.8,mottle:.35},SOOT:Stuff={color:'#1c1714',rough:.7,grain:.5};
const SKIRT=skirt({top:.97,knee:.50,hem:.035,knees:[.215,.175],hems:[.27,.225]});
const HAIR_SHAPE=hair({head:'head',at:[0,1.735,.115],skull:[.086,.122,.104],stuff:HAIR,length:a=>a<.9?.40:a<1.7?.52:.60,part:.62,shoulders:{y:1.53,wide:.150,deep:.125,z:-.05},seed:4});
/** Worked example for the toolkit: a stooped mourner. */
export const sample:Design={
 build(s){
  bipedBones(s,{hips:.98,spine:1.13,chest:1.36,neck:1.585,head:1.70,chestZ:.02,neckZ:.09,headZ:.15,shoulder:[.185,1.53,.04],elbow:[.215,1.20,.01],wrist:[.225,.90,.06],stance:.095});
  SKIRT.bones(s);
  s.bone('jaw','head',[0,1.70,.19]);
  for(const [k,d] of [['L',1],['R',-1]] as const){s.bone('sleeve'+k,'fore'+k,[d*.225,1.02,.0]);}
  const trunk=handOver(['hips','spine','chest','neck'],[1.06,1.26,1.545],.07);
  const robe:Stuff=ROBE,soil=(p:THREE.Vector3)=>mix(.55,1,smooth(.03,.55,p.y));
  // Skirt with a torn hem, then the upper robe crossing left over right.
  s.loft([{at:[0,.035,.02],rx:.27,rz:.225},{at:[0,.35,.01],rx:.235,rz:.20},{at:[0,.72,0],rx:.205,rz:.17},{at:[0,1.0,0],rx:.172,rz:.135},{at:[0,1.06,0],rx:.165,rz:.13}],{around:44,steps:18,level:true,folds:{depth:.13,count:11,seed:2,to:.86,twist:.25},stuff:robe,bind:SKIRT.bind,shade:soil,push:(p,u,v)=>{if(v<.06)p.y+=.05*noise(u*31,2.2)*(1-v/.06);},cut:(u,v)=>v<.22&&noise(u*17,1.3)>.62+v*1.6});
  s.loft([{at:[0,.98,0],rx:.176,rz:.139},{at:[0,1.14,.005],rx:.178,rz:.145},{at:[0,1.34,.03],rx:.20,rz:.155},{at:[0,1.50,.06],rx:.20,rz:.135},{at:[0,1.585,.085],rx:.105,rz:.09},{at:[0,1.61,.10],rx:.085,rz:.08}],{around:34,steps:14,level:true,folds:{depth:.05,count:8,seed:5,twist:.9},stuff:robe,bind:trunk});
  for(const d of [1,-1])s.strip([[d*.075,1.63,.075],[d*.075,1.575,.165],[d*.03,1.42,.195],[-d*.04,1.22,.165],[-d*.085,1.04,.12]],.052,{across:[.93,0,-.28*d],thick:.012,curl:.05,stuff:d>0?UNDER:robe,bind:trunk});
  s.loft([{at:[0,1.005,0],rx:.188,rz:.150},{at:[0,1.05,0],rx:.186,rz:.148},{at:[0,1.095,0],rx:.186,rz:.150}],{around:36,steps:6,level:true,folds:{depth:.02,count:14,seed:3},stuff:LINING,bind:trunk});
  s.limb([[0,1.52,.07],[0,1.60,.11],[0,1.70,.13]],[.052,.046,.050],{around:12,stuff:SKIN,bind:handOver(['chest','neck','head'],[1.56,1.66],.035)});
  for(const [k,d] of [['L',1],['R',-1]] as const){
   const joint=handOver(['chest','arm'+k,'fore'+k,'sleeve'+k],[1.545,1.20,.99],.05);
   s.loft([{at:[d*.10,1.545,.055],rx:.075,rz:.085},{at:[d*.185,1.50,.035],rx:.088,rz:.092},{at:[d*.212,1.36,.02],rx:.080,rz:.095},{at:[d*.222,1.18,.005],rx:.086,rz:.112},{at:[d*.232,1.02,.0],rx:.090,rz:.135},{at:[d*.236,.90,-.02],rx:.075,rz:.150}],{around:20,steps:16,folds:{depth:.12,count:7,seed:d*3+7,from:.15,twist:1.2},stuff:robe,bind:joint,blend:[LINING,(_p,_u,v)=>smooth(.965,.985,v)]});
   s.limb([[d*.215,1.20,.01],[d*.222,1.05,.03],[d*.225,.90,.06]],[.040,.036,.024],{around:10,stuff:SKIN,bind:handOver(['fore'+k,'hand'+k],[.915],.02)});
   hand(s,{parent:'hand'+k,at:[d*.225,.895,.062],side:d,size:1.08,reach:1.45,stuff:SKIN,nail:NAIL,curl:.5});
   s.loft([{at:[d*.095,.105,-.035],rx:.038,rz:.045},{at:[d*.095,.055,-.02],rx:.040,rz:.060},{at:[d*.095,.018,.01],rx:.044,rz:.098}],{around:14,steps:6,level:true,ends:[true,true],stuff:UNDER,bind:'foot'+k,push:p=>{p.y=Math.max(p.y,.004);if(p.z>.03)p.y=Math.min(p.y,.075-(p.z-.03)*.35);}});
   s.limb([[d*.095,.93,0],[d*.095,.52,.012],[d*.095,.10,-.005]],[.075,.054,.034],{around:8,steps:6,stuff:UNDER,bind:handOver(['thigh'+k,'shin'+k,'foot'+k],[.52,.10],.03)});
  }
  // Head, carved mask, wet hair.
  HAIR_SHAPE.build(s);
  const sock=(x:number,y:number)=>Math.max(pit(x,y,-.036,.020,.021,.0145,-.12),pit(x,y,.036,.018,.022,.016,.18)),mouth=(x:number,y:number)=>pit(x,y,.004,-.066,.026,.0085,.10,.4);
  face(s,{at:[0,1.725,.232],width:.078,height:.112,curve:.055,nu:40,nv:52,edge:a=>1-.13*Math.max(0,-Math.cos(a))**3-.03*noise(a*5,3),stuff:MASK,bind:'head',
   relief:(x,y)=>.016*mound(x,y,0,.066,.085,.05)+.012*(mound(x,y,-.036,.043,.034,.014,-.2)+mound(x,y,.036,.044,.034,.014,.25))-.020*(mound(x,y,-.036,.018,.030,.022)+mound(x,y,.036,.017,.030,.024))-.012*sock(x,y)+.027*mound(x,y,0,-.012,.013,.045)+.010*mound(x,y,0,-.030,.020,.013)+.013*(mound(x,y,-.043,-.018,.026,.022)+mound(x,y,.043,-.020,.026,.024))-.012*(mound(x,y,-.040,-.055,.017,.032,.35)+mound(x,y,.040,-.055,.017,.032,-.35))+.010*(line(x,y,[[-.030,-.056],[0,-.050],[.032,-.055]],.010)+line(x,y,[[-.026,-.080],[.004,-.084],[.028,-.076]],.011))-.012*mouth(x,y)+.012*mound(x,y,0,-.098,.030,.018)
    -.0035*(line(x,y,[[-.060,.080],[0,.074],[.058,.082]],.0045,true)+line(x,y,[[-.050,.094],[0,.089],[.050,.095]],.004,true)+line(x,y,[[-.008,.05],[-.006,.036]],.004)+line(x,y,[[.008,.05],[.007,.035]],.004))-.006*line(x,y,[[.012,.112],[.020,.075],[.010,.052],[.022,.020],[.034,-.012],[.030,-.05],[.045,-.08]],.0022),
   hole:(x,y)=>Math.max(sock(x,y),mouth(x,y),.85*line(x,y,[[.012,.112],[.020,.075],[.010,.052],[.022,.020],[.034,-.012],[.030,-.05],[.045,-.08]],.0018)),
   blend:[SOOT,(x,y)=>Math.max(.75*mound(x,y,-.036,.012,.045,.045),.75*mound(x,y,.036,.010,.045,.050),.8*smooth(.075,.105,y+.02*noise(x*70,4)),.55*line(x,y,[[-.036,.01],[-.040,-.04],[-.037,-.09]],.010),.5*line(x,y,[[.036,.01],[.043,-.05],[.038,-.10]],.012))]});
 },
 joints(r){
  bipedLimbs(r);
  SKIRT.springs(r);
  HAIR_SHAPE.springs(r);
  for(const [k,d] of [['L',1],['R',-1]] as const)r.spring(['sleeve'+k],[d*.24,.86,-.03],{stiff:10,keep:.9,gravity:6,limit:.8});
 },
 feet:[{x:-.095,z:.02,phase:0},{x:.095,z:.02,phase:.5}],
 pose(f){
  const {rig:r,stride:w}=f,b=(n:string)=>r.bone(n).rotation,run=w.run,breath=Math.sin(f.t*1.1+f.own*6)*(1-w.moving);
  carry(f,{low:.03+.05*run,bob:.012+.02*run,sway:.028*(1-.5*run),twist:.16+.12*run,lean:.05+.20*f.chase*run});
  b('spine').set(.10+.03*breath+.12*f.chase-.10*f.alert,-.10*w.wave(1,.25),0);b('chest').set(.16+.02*breath+.10*run*f.chase-.12*f.alert,-.12*w.wave(1,.25),.03*w.wave(1,.0));
  b('neck').set(.22*(1-f.alert)-.10*f.chase,0,.10*Math.sin(f.t*.37+f.own*9)*(1-f.chase));b('head').set(.20*(1-f.alert)*(1-f.chase),0,.12*(1-f.alert)*(1-f.chase)+.28*f.alert);
  for(const [k,d] of [['L',1],['R',-1]] as const){const s=w.wave(1,d>0?.5:0);b('arm'+k).set(.16+s*(.30+.35*run)-.75*f.chase*(1-.3*run),0,d*(.05+.10*f.chase));b('fore'+k).set(-.22-.45*run-.35*f.chase+.12*s,0,0);b('hand'+k).set(.10,0,d*.05);b('hand'+k+'-fingers').set(0,0,d*(.10+.25*f.chase));b('hand'+k+'-tips').set(0,0,d*(.18+.45*f.chase));}
  lookAt(f,f.quarry,Math.max(f.alert,f.chase)*.9,[{name:'neck',share:.35},{name:'head',share:.65}]);
  r.solve();plantFeet(f);
 },
};
