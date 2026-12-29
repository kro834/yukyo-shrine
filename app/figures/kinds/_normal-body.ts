import * as THREE from 'three';
import {HADA,HADA_K,GOFUN,HOLE,KAMI_NO_KE,KOBOKU,KURO,SUSU,TSUME} from '../palette.ts';
import {hand} from '../hand.ts';
import {line,mound} from '../relief.ts';
import {dice,handOver,mix,noise,smooth,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';

/** What hides inside the kimono of 空蝉: a head whose face is pressed inwards like the inside of a mask, two arms, two legs.
 * Arms and legs are modelled far beside the robe, where the baked shadows of the cloth do not reach them, and are drawn
 * into it by the pose. */
export const ASIDE={arm:1.15,leg:.72},HEAD:Vec=[0,2.235,.048];
const W=.0975,H=.140,DEEP=.045,SHELL:Stuff={...GOFUN,rough:.55,grain:.35,mottle:.36},HAIR:Stuff={...KAMI_NO_KE,wet:.2};
type Pit={x:number;y:number;rx:number;ry:number;lean:number;droop:number};
/** Eyes and mouth are openings in the shell. Nobody cut them with compasses: the lids hang, the mouth is pulled down on one side. */
const EYES:readonly Pit[]=[{x:.036,y:.013,rx:.0250,ry:.0165,lean:-.24,droop:.30},{x:-.036,y:.023,rx:.0255,ry:.0172,lean:.16,droop:.24}],MOUTH:Pit={x:.003,y:-.064,rx:.0185,ry:.0290,lean:.06,droop:-.26};
const around=(o:Pit,x:number,y:number)=>{const c=Math.cos(o.lean),s=Math.sin(o.lean),a=((x-o.x)*c+(y-o.y)*s)/o.rx,b=((y-o.y)*c-(x-o.x)*s)/o.ry,b1=b+o.droop*(a*a-.35);return Math.hypot(a,b1)*(1+.05*Math.sin(Math.atan2(b1,a)*3+o.x*90));};
/** Where the break ends, as a bearing from the crown. */const TEMPLE=1.24;
/** Outline by bearing, 0 up and positive to the left. From the crown down to one temple a piece has broken out, along a line no comb would draw. */
const outline=(a:number,broken:number)=>{
 const full=1/Math.hypot(Math.sin(a)/W,Math.cos(a)/H),t=a*-broken,jaw=1-.10*Math.max(0,-Math.cos(a))**2.2*Math.abs(Math.sin(a))**.8-.012*noise(a*4+9,2);
 if(t<.02||t>TEMPLE)return jaw;const cut=t<.78?mix(.088,.070,smooth(.22,.78,t)):mix(.070,.108,((t-.78)/(TEMPLE-.78))**.8),r=mix(full,cut,smooth(-.04,.34,t));return Math.min(1,(r+.010*(noise(a*17,5)-.5)+.0025*Math.sin(a*37))/full);
};
/** The face as it would be if it came towards you; the shell shows it the other way round. */
const features=(x:number,y:number)=>{
 const m=(cx:number,cy:number,rx:number,ry:number,turn=0)=>mound(x,y,cx,cy,rx,ry,turn);
 return .024*mound(x,y,.001,-.008,.0165,.052)+.010*m(.001,-.034,.023,.015)-.004*m(-.018,-.030,.010,.010)-.004*m(.020,-.032,.010,.010)
  +.011*(m(.036,.050,.040,.017,-.16)+m(-.036,.057,.040,.017,.12))-.013*(m(.036,.012,.036,.028)+m(-.036,.022,.036,.028))+.007*(m(.052,-.026,.036,.034,.3)+m(-.052,-.022,.036,.034,-.3))
  -.007*(m(.046,-.064,.024,.044,-.35)+m(-.046,-.062,.024,.044,.35))+.011*m(.003,-.066,.040,.054)+.012*m(.002,-.118,.034,.020)+.006*m(.004,.090,.060,.040)
  -.0030*(line(x,y,[[.022,-.030],[.040,-.052],[.042,-.084]],.0055,true)+line(x,y,[[-.020,-.028],[-.040,-.048],[-.043,-.082]],.0055,true))-.0022*(line(x,y,[[-.030,.083],[.005,.079],[.052,.086]],.0042,true)+line(x,y,[[-.012,.096],[.018,.094],[.060,.101]],.0038,true))-.0024*(line(x,y,[[-.007,.060],[-.005,.044]],.0040)+line(x,y,[[.009,.056],[.007,.040]],.0040));
};
export function head(s:Sculpt,variant:number){
 const broken=variant%2?-1:1,fine=s.detail<.8?.86:1,nu=Math.round(36*fine),nv=Math.round(39*fine),cell=2*H/(nv*Math.sqrt(s.detail));
 const P=new THREE.Vector2(),plane=(u:number,v:number)=>{
  const a=u*2-1,b=v*2-1,far=Math.max(Math.abs(a),Math.abs(b)),over=Math.max(0,far-.955)/.045,k=1/Math.max(1,far/.955)/.955,x=a*k*Math.sqrt(1-(b*k)**2/2),y=b*k*Math.sqrt(1-(a*k)**2/2),r=Math.hypot(x,y),o=mix(1,outline(Math.atan2(x,y),broken),r**1.5);P.set(x*W*o,y*H*o);let into=0,rim=0;
  // The net snaps to the edge of every opening: one ring lies on the rim, the next one just inside and deeper, so the edge is as sharp as broken plaster.
  for(const o of [...EYES,MOUTH]){const q=around(o,P.x,P.y),step=cell*1.05/Math.min(o.rx,o.ry);if(q>=1+step)continue;const to=q>=1?1.0:q>1-step?.965:q;if(q>.05){P.x=o.x+(P.x-o.x)*to/q;P.y=o.y+(P.y-o.y)*to/q;}into=q>=1?0:q>1-step?.16:1;rim=q>=1?1:rim;}
  return {over,into,rim,r};
 };
 const edgeOf=(u:number,v:number)=>smooth(.80,.955,Math.max(Math.abs(u*2-1),Math.abs(v*2-1))),crack:readonly (readonly [number,number])[]=[[-.040*broken,.062],[-.026*broken,.047],[-.033*broken,.030]],crack2:readonly (readonly [number,number])[]=[[.004,-.100],[.010,-.116],[.005,-.139]];
 s.net({nu,nv,flip:true,stuff:SHELL,bind:'head',occlusion:.30,
  at:(u,v,out)=>{const {over,into}=plane(u,v),{x,y}=P,r=(x/W)**2+(y/H)**2;out.set(HEAD[0]+x*(1+.012*over),HEAD[1]+y*(1+.012*over),HEAD[2]+DEEP*r-features(x,y)-.014*into-.017*over+.0012*(noise(x*160,y*160)-.5));},
  shade:(_p,u,v)=>{const {into}=plane(u,v),{x,y}=P;return (into?1-Math.min(1,into*3.4)*.9:1.12)*mix(.86,1.12,.6*noise(x*55+4,y*40)+.4*noise(x*150,y*120,3))*(1-.42*Math.max(line(x,y,crack,.0030),line(x,y,crack2,.0026)));},
  blend:[[SUSU,(_p,u,v)=>{const {over}=plane(u,v),{x,y}=P;let soot=0;for(const o of [...EYES,MOUTH])soot=Math.max(soot,.62*(1-smooth(1.0,1.42,around(o,x,y+.004))));
    for(const [cx,cy,l] of [[.037,-.004,.070],[-.034,.006,.055],[.004,-.098,.034]])soot=Math.max(soot,.42*line(x,y,[[cx,cy],[cx*1.10,cy-l*.5],[cx*1.04,cy-l]],.0065,true));
    return Math.max(soot,.38*smooth(.30,.75,noise(x*34,y*26,6))*edgeOf(u,v),over*.2);}],
   [SUSU,(_p,u,v)=>.95*smooth(.10,.55,plane(u,v).over)],
   [KOBOKU,(_p,u,v)=>{plane(u,v);const {x,y}=P,a=Math.atan2(x,y)*-broken;return a>.02&&a<TEMPLE?.75*edgeOf(u,v)*smooth(.35,.6,noise(x*70,y*70,2)+.25):0;}],
   [HOLE,(_p,u,v)=>plane(u,v).into>=1?1:0]]});
 // Behind every opening lies the same emptiness.
 s.net({nu:Math.round(14*fine),nv:1,closed:true,ends:[false,true],flip:true,stuff:HOLE,bind:'head',at:(u,v,out)=>{const a=u*Math.PI*2,q=v?.5:.93;out.set(HEAD[0]+Math.sin(a)*W*q,HEAD[1]+Math.cos(a)*H*q,HEAD[2]-.042);}});
 // The back of the head: a round skull, its hair combed down from a whorl at the crown and cropped at the nape, with nothing in front of it but the hollow.
 const lock=(a:number,v:number)=>Math.abs(Math.cos(a*4.5+3.2*noise(Math.cos(a)*2+3,Math.sin(a)*2,v*2)))**.6;
 s.net({nu:Math.round(24*fine),nv:Math.round(8*fine),closed:true,ends:[false,true],flip:true,stuff:HAIR,bind:'head',occlusion:.8,
  at:(u,v,out)=>{const a=u*Math.PI*2,full=1/Math.hypot(Math.sin(a)/W,Math.cos(a)/H),q=Math.max(0,v-.08)/.92,arc=q*1.53,wide=v<.08?1.026:mix(1.02,1.05,Math.min(1,q*5))*Math.cos(arc)**.8,nape=smooth(-.3,-1,Math.cos(a)),r=full*wide*(1+(.060*lock(a,v)-.012)*smooth(.05,.2,v)*(1-q*.6))*(1-.10*Math.max(0,-Math.cos(a))**2.2*Math.abs(Math.sin(a))**.8);
   out.set(HEAD[0]+Math.sin(a)*r,HEAD[1]+Math.cos(a)*r+.040*q**1.6,HEAD[2]+DEEP-.004-(v<.08?v*.06:.005+(.140-.020*nape)*Math.sin(arc)**.85));},
  shade:(p,u,v)=>(.16+.52*lock(u*Math.PI*2,v)*(1-.4*v))*mix(.7,1.1,noise(u*61,v*3))*mix(.6,1,smooth(2.12,2.2,p.y))});
 // Wet hair in three thin locks: they come from behind the edge of the break, cling together towards their tips and hang plumb before the hollow, one as far as the cheek. A few more at the temples and along the nape.
 const r=dice(7+variant),z0=HEAD[2]+DEEP;for(let i=0,n=s.many(17);i<n;i++){
  const front=i<11,[at,long]=[[.24,.066],[.60,.150],[1.04,.098]][i%3],a=front?-broken*(at+.20*(r()-.5)):i<15?(i%2?1:-1)*mix(1.2,1.9,r()):Math.PI+mix(-1,1,r()),rim=(b:number)=>1/Math.hypot(Math.sin(b)/W,Math.cos(b)/H),full=rim(a),x=Math.sin(a)*full,y=Math.cos(a)*full,l=front?long*mix(.45,1,r()**.6):mix(.045,.09,r()),top=HEAD[1]+y,tip=-broken*Math.sin(at)*rim(at)*.90+.005*(r()-.5);
  const p:Vec[]=front?[[x*.96,top+.002,z0-.030],[x*.99,top+.003,z0-.004],[mix(x*.97,tip,.55),top-l*.42,z0+.001+.005*r()],[mix(x,tip,.94),HEAD[1]+Math.cos(at)*rim(at)-l,z0-.002+.004*r()]]:[[x*.98,top,z0-.045],[x*1.06,top-l*.45,z0-.050-.03*r()],[x*1.03+.02*(r()-.5),top-l,z0-.055-.03*r()]];
  s.strand(p,front?.0019+.0016*r():.0030,.0006,{steps:front?5:3,flat:.6,stuff:HAIR,bind:'head'});}
 // No throat: a stalk of black cloth, twisted like something wrung out. It ends between the hair and the pressed-in nose, which reaches back almost as far.
 s.loft([{at:[0,1.36,-.016],rx:.060,rz:.036},{at:[.004,1.74,.000],rx:.045,rz:.037,turn:.9},{at:[-.003,1.98,.006],rx:.041,rz:.040,turn:1.9},{at:[0,2.075,.004],rx:.043,rz:.038,turn:2.5},{at:[0,2.135,.000],rx:.036,rz:.026,turn:2.9},{at:[0,2.185,-.006],rx:.020,rz:.013,turn:3.2}],{around:10,steps:9,folds:{depth:.22,count:5,seed:3,twist:5},stuff:KURO,shade:p=>mix(.25,.62,smooth(1.7,2.0,p.y))*(1-.72*smooth(2.07,2.17,p.y)),bind:handOver(['chest','neck','head'],[1.72,2.03],.12)});
}
/** Sections of the foot from the heel to the ball: z, height of the instep, height of the sole, half width. */
const FOOT=[[-.054,.040,.014,.012],[-.040,.060,.002,.0235],[-.004,.084,.003,.0265],[.036,.064,.010,.030],[.078,.038,.002,.0365],[.108,.027,.005,.034]] as const;
/** The toes from the great one outwards: distance from the middle of the foot, z of the tip, thickness. */
const TOES=[[-.0255,.150,.0105],[-.0080,.152,.0075],[.0065,.146,.0070],[.0190,.137,.0066],[.0295,.126,.0062]] as const;
export function limbs(s:Sculpt){
 const fine=s.detail<.8?.86:1;
 for(const [k,d] of [['L',1],['R',-1]] as const){
  const x=d*ASIDE.arm,l=d*ASIDE.leg,n=(c:number)=>Math.round(c*fine);
  // Thin arms: the elbow is their thickest part, two tendons stand out at the wrist.
  s.limb([[x,1.80,-.01],[x+d*.006,1.66,-.012],[x+d*.004,1.55,-.012],[x,1.51,-.016],[x,1.46,-.010],[x-d*.002,1.36,-.004],[x,1.26,-.001],[x,1.215,.001]],[.010,.026,.024,.0285,.027,.0225,.0165,.0185],{around:n(8),steps:n(10),flat:1.12,ends:[false,false],stuff:HADA,bind:handOver(['arm'+k,'fore'+k,'hand'+k],[1.51,1.225],.022),shade:p=>mix(.72,1.05,noise(p.x*60,p.y*14,p.z*60))});
  hand(s,{parent:'hand'+k,at:[x,1.225,.001],side:d,size:.98,reach:1.28,stuff:HADA,nail:TSUME,curl:.35,spread:1.2});
  s.limb([[l,.98,0],[l,.73,.008],[l,.575,.016],[l,.530,.020],[l,.480,.010],[l,.36,-.008],[l,.24,-.006],[l,.15,-.002],[l,.105,0],[l,.07,.004]],[.052,.044,.034,.038,.032,.036,.027,.0200,.0235,.025],{around:n(8),steps:n(11),flat:1.10,ends:[false,false],stuff:HADA_K,bind:handOver(['thigh'+k,'shin'+k,'foot'+k],[.53,.095],.03),shade:p=>mix(.70,1.06,noise(p.x*44,p.y*11,p.z*44))*(p.z>.008?1.08:.95),blend:[KURO,p=>smooth(.60,.64,p.y+.03*noise(p.x*40,p.z*40))]});
  // A narrow bare foot: round heel, high instep, five toes that grip. It has the colour of the shin, or it would look like a slipper.
  const skin=(p:THREE.Vector3)=>mix(.74,1.08,noise(p.x*44,p.y*24,p.z*30))*mix(.70,1,smooth(.002,.026,p.y));
  s.net({nu:n(12),nv:5,closed:true,ends:[true,true],stuff:HADA_K,bind:'foot'+k,occlusion:.45,shade:skin,at:(u,v,out)=>{
   const i=Math.min(FOOT.length-2,Math.floor(v*(FOOT.length-1))),q=v*(FOOT.length-1)-i,[z,top,sole,wide]=FOOT[i].map((c,j)=>mix(c,FOOT[i+1][j],q)),X=Math.sin(u*Math.PI*2),Y=Math.cos(u*Math.PI*2);
   out.set(l+d*.002+X*wide*(1-.16*Math.max(0,Y)),mix(sole,top,.5+.5*Y),z);}});
  for(const [x,tip,r] of TOES)s.limb([[l+d*x*.88,.018,.088],[l+d*x,.017,tip-.028],[l+d*x*1.04,.007,tip]],[r*1.05,r*1.1,r*.62],{around:4,steps:2,ends:[false,true],stuff:HADA_K,bind:'foot'+k,occlusion:.45,shade:skin});
 }
}
