import * as THREE from 'three';
import {noise,smooth,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {HADA,HADA_K,TSUME} from '../palette.ts';
import {BLACK} from './_danger-robe.ts';

/** The arms are modelled beside the robe, where the light finds them, and are kept inside it until they are wanted. */
const SHOULDER:Vec=[.17,1.72,.02],ELBOW:Vec=[.33,1.50,.02],WRIST:Vec=[.44,1.14,.05];
const TAU=Math.PI*2,bump=(x:number,at:number,wide:number)=>Math.exp(-(((x-at)/wide)**2));
/** Heights below the wrist: knuckles and the middle joints, where the two finger bones sit. */
const KNUCKLE=-.090,MIDDLE=-.142,/** Fingers from the index to the little one: length, thickness. */FINGERS=[[1.04,.0091],[1.14,.0095],[1.06,.0090],[.83,.0077]] as const;
/** What each finger does by itself while the hand is at rest, so that no two of the eight lie alike: how far it is bent at its three joints, and how far it stands apart. */
const HABITS={L:[[.02,.10,.10,.0030],[.07,.16,.12,.0005],[.10,.22,.16,-.0015],[.02,.30,.20,-.0060]],R:[[.10,.08,.06,.0050],[.03,.20,.16,.0015],[.05,.14,.10,-.0005],[.16,.26,.18,-.0035]]} as const;
/** Dead skin drawn over the bones: paler on the knuckles, dark in the creases, under the nails and in the palm. */
const SKIN:Stuff={...HADA,mottle:.55},DEEP:Stuff={...HADA_K,color:'#453d36'};

/** One finger swept along its joints: thick at the joints, thin between them, soft below and hard above. `radii` belong to `path`. */
function digit(s:Sculpt,d:number,path:readonly THREE.Vector3[],radii:readonly number[],joints:readonly number[],back:THREE.Vector3,bind:(i:number)=>readonly (readonly [string,number])[]){
 const n=path.length-1,around=s.detail<.9?5:7,t=new THREE.Vector3(),up=new THREE.Vector3(),side=new THREE.Vector3(),spot=(i:number,a:number,k:number,out:THREE.Vector3)=>{
  t.copy(path[Math.min(n,i+1)]).sub(path[Math.max(0,i-1)]).normalize();up.copy(back).addScaledVector(t,-back.dot(t)).normalize();side.crossVectors(t,up);const co=Math.cos(a),knob=joints.includes(i)?1:0;
  return out.copy(path[i]).addScaledVector(up,co*radii[i]*k*(co>0?.90+.20*knob:1.12-.16*knob)).addScaledVector(side,Math.sin(a)*radii[i]*k);};
 s.net({nu:around,nv:n,exact:true,closed:true,ends:[false,true],flip:true,stuff:SKIN,occlusion:.75,bind:(_p,_u,v)=>bind(Math.round(v*n)),at:(u,v,out)=>{spot(Math.round(v*n),u*TAU,1,out);},
  shade:(_p,u,v)=>{const i=Math.round(v*n);return joints.includes(i)?.86+.26*Math.max(0,Math.cos(u*TAU)):1;},blend:[[DEEP,(_p,u,v)=>.55*Math.max(0,-Math.cos(u*TAU))+.75*smooth(.80,1,v)]]});
 // The nail has gone on growing: it lies on the last joint and reaches past the flesh.
 const root=new THREE.Vector3(),end=new THREE.Vector3().copy(path[n]).sub(path[n-2]).normalize();
 s.net({nu:2,nv:2,exact:true,stuff:TSUME,occlusion:.3,flip:true,bind:bind(n),at:(u,v,out)=>{const wide=(u-.5)*1.7;if(v<.25)spot(n-2,wide,1.04,root);spot(n-1,wide,1.06,out);if(v<.25)out.lerp(root,.45);if(v>.75)out.copy(path[n]).addScaledVector(end,.0035).addScaledVector(side,Math.sin(wide)*radii[n-1]*.8).addScaledVector(up,Math.cos(wide)*radii[n-1]*.75);}});
}
/** A long dead hand that hangs down, thumb forward, palm towards the body. Its bones are those of the toolkit's hand. */
function hand(s:Sculpt,k:'L'|'R',d:number){
 const small=s.detail<.9,parent='hand'+k,at=(a:number,b:number,c:number)=>new THREE.Vector3((WRIST[0]+a)*d,WRIST[1]+b,WRIST[2]+c),point=(v:THREE.Vector3):Vec=>[v.x,v.y,v.z],line=(i:number)=>(1.5-i)*.0186;
 s.bone(parent+'-fingers',parent,point(at(0,KNUCKLE,.004)));s.bone(parent+'-tips',parent+'-fingers',point(at(-.012,MIDDLE,.004)));s.bone(parent+'-thumb',parent,point(at(-.004,-.030,.030)));
 // The back carries most of the columns, because the tendons are there; the palm is hollow between its two balls.
 const front=small?6:11,under=small?4:7,columns=[...Array.from({length:front},(_,i)=>i/front*Math.PI),...Array.from({length:under},(_,i)=>Math.PI+i/under*Math.PI)],
  rows=([[.036,.0165,.0215,0],[.014,.0150,.0225,0],[-.006,.0150,.0250,0],[-.028,.0165,.0315,.001],[-.052,.0150,.0360,.002],[-.074,.0125,.0370,.003],[-.090,.0120,.0360,.003],[-.099,.0052,.0290,.003]] as const).filter((_,i)=>!small||i%2===1||i===0),m=rows.length-1;
 s.net({nu:columns.length,nv:m,exact:true,closed:true,ends:[false,true],flip:d<0,stuff:SKIN,occlusion:.75,
  at:(u,v,out)=>{const a=columns[Math.round(u*columns.length)%columns.length],[y,thick,wide,z]=rows[Math.round(v*m)],si=Math.sin(a),co=Math.cos(a),c=wide*Math.sign(co)*Math.abs(co)**.85,down=smooth(.0,KNUCKLE,y);let x=thick*Math.sign(si)*Math.abs(si)**.8;
   if(si>0){let ridge=0;for(let i=0;i<4;i++)ridge=Math.max(ridge,bump(c,line(i)*(.40+.60*down),.0055));x+=(ridge-.45)*(.0045*smooth(.01,-.03,y)+.0030*bump(y,KNUCKLE,.012))+.0060*bump(y,.014,.013)*bump(c,-.014,.009);}
   else if(si<0)x-=.0085*bump(y,-.036,.022)*bump(c,.020,.013)+.0050*bump(y,-.050,.028)*bump(c,-.024,.012)-.0050*bump(y,-.058,.026)*bump(c,-.002,.014);
   out.copy(at(x,y,c+z));},
  bind:p=>{const t=smooth(WRIST[1]+KNUCKLE+.022,WRIST[1]+KNUCKLE-.006,p.y),w=.75*smooth(WRIST[1]+.010,WRIST[1]+.036,p.y);return [['fore'+k,w],[parent,(1-t)*(1-w)],[parent+'-fingers',t]];},
  shade:(p,u)=>{const a=columns[Math.round(u*columns.length)%columns.length],c=p.z-WRIST[2],down=smooth(0,KNUCKLE,p.y-WRIST[1]);let ridge=0;for(let i=0;i<4;i++)ridge=Math.max(ridge,bump(c-.003*down,line(i)*(.40+.60*down),.006));return a<Math.PI?.74+.34*ridge:1;},
  blend:[[DEEP,(p,u)=>columns[Math.round(u*columns.length)%columns.length]>Math.PI+.1?.65:.45*smooth(WRIST[1]-.02,WRIST[1]+.02,p.y)]]});
 const back=new THREE.Vector3(d,0,0);
 FINGERS.forEach(([long,thick],i)=>{const [a0,a1,a2,apart]=HABITS[k][i],stops=small?[-.012,.024,.046,.078,.098,.1055]:[-.012,.012,.027,.046,.061,.078,.091,.101,.1055],sizes=small?[.80,.88,1.08,.94,.78,.25]:[.80,1.05,.85,1.08,.80,.96,.88,.62,.24],
   path=stops.map(l=>{let x=0,y=KNUCKLE+.006,at0=0,turn=a0,z=line(i)+.003;for(const [end,more] of [[.046,a1],[.078,a2],[.2,0]] as const){const run=(Math.min(l,end)-at0)*long;if(run<0&&at0>0)break;x-=Math.sin(turn)*run;y-=Math.cos(turn)*run;z+=apart*run/.04;if(l<=end)break;at0=end;turn+=more;}return at(x,y,z);}),joint=small?2:3,mid=(j:number)=>j<joint?0:j===joint?.5:1;
  digit(s,d,path,sizes.map(x=>x*thick),small?[2,3]:[3,5],back,j=>[[parent+'-fingers',1-mid(j)],[parent+'-tips',mid(j)]]);});
 const thumb=([[.000,-.010,.006,.0125],[-.005,-.032,.031,.0132],[-.010,-.050,.049,.0112],[-.013,-.066,.058,.0084],[-.016,-.082,.0645,.0098],[-.019,-.097,.068,.0092],[-.022,-.110,.070,.0066],[-.0235,-.116,.0705,.0024]] as const).filter((_,i)=>!small||i%2===0||i===7);
 digit(s,d,thumb.map(([x,y,z])=>at(x,y,z)),thumb.map(x=>x[3]*.93),small?[1,2]:[2,4],new THREE.Vector3(d*.45,0,.9),j=>[[parent,j?0:1],[parent+'-thumb',j?1:0]]);
}
/** Down the sleeve: centre line and radius. The cloth is drawn out of the robe's side fold, clings to the bone below the elbow and is pushed into rings above the wrist. */
const SLEEVE=[[.080,1.812,.020,.030],[.115,1.765,.020,.050],[.160,1.728,.020,.064],[.205,1.673,.021,.056],[.255,1.610,.017,.044],[.292,1.556,.010,.0445],[.332,1.502,.008,.0440],[.352,1.446,.016,.0400],[.371,1.380,.029,.0335],[.390,1.312,.037,.0310],[.400,1.272,.041,.0385],[.4075,1.246,.0425,.0315],[.415,1.222,.044,.0415],[.4195,1.205,.0452,.0325],[.426,1.184,.0465,.0385],[.432,1.158,.0480,.0425]] as const,
 /** Inside the cuff the net turns round and climbs up again: steps back along the centre line, radius. */
 TURNED=[[-.0035,.0385],[.010,.0320],[.028,.0245]] as const;
/** A thin arm in a black sleeve, and the hand. */
export function arm(s:Sculpt,k:'L'|'R',d:number){
 const m=([x,y,z]:Vec):Vec=>[x*d,y,z];s.bone('arm'+k,'chest',m(SHOULDER));s.bone('fore'+k,'arm'+k,m(ELBOW));s.bone('hand'+k,'fore'+k,m(WRIST));
 const small=s.detail<.9,steps=small?14:22,rows=steps+TURNED.length,n=small?9:13,top=SLEEVE.length-1,line=new THREE.CatmullRomCurve3(SLEEVE.map(([x,y,z])=>new THREE.Vector3(x*d,y,z)),false,'centripetal'),
  t=new THREE.Vector3(),out0=new THREE.Vector3(),across=new THREE.Vector3(),cut=(j:number)=>Math.min(1,j/steps),width=(v:number)=>{const q=v*top,i=Math.min(top-1,Math.floor(q));return SLEEVE[i][3]+(SLEEVE[i+1][3]-SLEEVE[i][3])*smooth(0,1,q-i);};
 s.net({nu:n,nv:rows,exact:true,closed:true,ends:[true,true],stuff:BLACK,occlusion:.5,
  at:(u,v,out)=>{const j=Math.round(v*rows),turned=TURNED[j-steps-1],q=cut(j),a=u*TAU,twist=a+5.2*q;line.getPoint(q,out);line.getTangent(q,t);across.set(0,0,1).addScaledVector(t,-t.z).normalize();out0.crossVectors(across,t);
   // Folds run slantwise round the arm; no ring is round and none is as wide as the next.
   const fold=smooth(.10,.25,q)*(1-smooth(.90,1,q))*(.17*Math.abs(Math.sin(twist*1.5+d))+.09*Math.abs(Math.sin(twist*2.5-q*9+d*2))),r=(turned?turned[1]:width(q))*(1+.10*(noise(q*17+(d>0?0:40),2.3)-.5)-fold+(j>=steps?.05*Math.sin(a*3+d*2)+.03*Math.sin(a*5+1):0));
   const wide=Math.sin(a)*d,sag=.034*bump(q,.24,.13)*smooth(.1,1,-wide),tip=.017*bump(q,.42,.045)*smooth(.1,1,wide);
   out.addScaledVector(out0,Math.sin(a)*r+(tip-sag)*d).addScaledVector(across,Math.cos(a)*r*(1.08+.10*Math.sin(q*31+d)));
   if(turned)out.addScaledVector(t,-turned[0]+(turned[0]<0?.0035:0));if(j>=steps)out.addScaledVector(t,(.0060*Math.sin(a*2+d*2)+.0035*Math.sin(a*5))*(turned&&turned[0]>.02?0:1));},
  shade:(_p,_u,v)=>v*rows>steps+1.5?.4:1,bind:(_p,_u,v)=>{const w=smooth(.34,.49,cut(Math.round(v*rows)));return [['arm'+k,1-w],['fore'+k,w]];}});
 s.ball(m([.4395,1.1415,.050]),[.0165,.024,.0215],{around:8,steps:5,stuff:SKIN,occlusion:.4,bind:'hand'+k});
 hand(s,k,d);
}
