import * as THREE from 'three';
import {HOLE,WARA} from '../palette.ts';
import {line,mound,pit} from '../relief.ts';
import {mix,noise,smooth,type Bind,type Layer,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {FACE,large} from './_errorWeep-robe.ts';

/** The face is measured in centimetres from its middle: x to its own left, y up, depth outwards. It is a mask in two pieces,
 * sawn apart along one straight line, so its mouth is that cut and can open farther than a face allows. */
const WHITE:Stuff={color:'#d2c8b4',rough:.55,grain:.62,mottle:.22},WOOD:Stuff={color:'#5a4b3a',rough:.82,grain:.75,mottle:.4},INK:Stuff={color:'#14110f',rough:.34,wet:.5,mottle:.1},GRIME:Stuff={color:'#6b5d4b',rough:.7,grain:.5};
export const CUT=-4.5,SLOT=.8,CHIN=-13.7;
/** The jaw is sawn a little lower at its ends: shut, the mouth is drawn down there; hanging forward, its edge looks straight. */
const SAG=.28;
const cm=.01,clamp=(x:number)=>x<0?0:x>1?1:x,both=(f:(side:number)=>number)=>f(1)+f(-1);
/** Half width of the upper piece: broad over the cheekbones, thin towards the saw cut. */
const width=(y:number)=>y>3?8*Math.max(0,1-((y-3)/9.05)**2.5)**.46:8*Math.sqrt(1-((3-y)/12.4)**2);
/** How the wood curves back round the head. */
const bowl=(x:number,y:number)=>-4.9*(1-Math.sqrt(Math.max(0,1-(x/8.75)**2)))/(1-Math.sqrt(1-(8/8.75)**2))-2.6*Math.max(0,(y-4)/8)**2.4-.8*Math.max(0,(1-y)/6)**2;
/** Where the lids have closed: almost level, a little lower on the side that lies to the ground. */
const lash=(x:number)=>{const a=Math.abs(x),t=clamp((a-1.7)/4.1);return mix(3.9,3.5,t)-1.05*Math.sin(Math.PI*t)**.9*(1-.12*t)-(x<0?.12:0);};
const lids=(x:number,y:number,wide:number)=>{const a=Math.abs(x),end=smooth(1.35,2.0,a)*smooth(6.15,5.4,a);return end*Math.max(0,1-Math.abs(y-lash(x))/wide);};
/** The two channels that weeping has worn. They end where the wood ends. */
const TEARS=[[[3.0,3.0],[3.35,1.4],[3.55,-.6],[3.25,-2.6],[3.4,-4.6]],[[-3.15,2.9],[-3.3,1.0],[-3.6,-1.2],[-3.45,-3.0],[-3.75,-4.6]]] as const;
const tears=(x:number,y:number,wide:number)=>Math.max(line(x,y,TEARS[0],wide),line(x,y,TEARS[1],wide*.92));
const upper=(x:number,y:number)=>
 .55*mound(x,y,0,8.2,7.5,5.2)
  // Brows drawn up in the middle: the one line of the face that still says why.
  +.78*both(k=>line(x,y,[[k*1.15,6.95],[k*2.3,6.55],[k*4.2,5.75],[k*6.6,4.75]],1.25))+.35*both(k=>mound(x,y,k*1.3,6.9,1.1,1.0))-.30*both(k=>line(x,y,[[k*.55,7.7],[k*.40,6.4],[k*.62,5.4]],.42))-.16*both(k=>line(x,y,[[k*.9,8.5],[k*3.0,8.7],[k*5.2,7.9]],.35))
  -1.15*both(k=>mound(x,y,k*3.75,4.55,3.1,1.75,-k*.10))-.55*both(k=>mound(x,y,k*1.75,4.5,1.2,1.5))
  +1.10*both(k=>mound(x,y,k*3.72,3.55,2.75,1.75))-.95*lids(x,y,.34)-.16*both(k=>line(x,y,[[k*1.9,4.7],[k*3.7,5.0],[k*5.9,4.35]],.32))
  -.22*both(k=>line(x,y,[[k*2.0,2.0],[k*3.8,1.35],[k*5.6,2.0]],.5))
  // A narrow nose, sharp from hunger.
  +(.50+1.05*smooth(5.0,.4,y))*smooth(-1.3,-.2,y)*smooth(6.2,4.6,y)*Math.exp(-((x/mix(.92,.72,smooth(-.5,4,y)))**2))+.62*mound(x,y,0,-.35,.95,1.05)+.50*both(k=>mound(x,y,k*1.02,-.55,.70,.72))-.5*both(k=>pit(x,y,k*.48,-1.12,.30,.16))
  +.30*both(k=>mound(x,y,k*5.2,1.6,2.6,1.7,-k*.25))-1.25*both(k=>mound(x,y,k*5.3,-2.6,2.3,3.0,k*.12))-.45*both(k=>mound(x,y,k*7.0,4.6,1.5,2.6))
  -.30*both(k=>line(x,y,[[k*1.45,-.2],[k*2.35,-1.9],[k*2.75,-4.5]],.65))+.45*mound(x,y,0,-3.3,3.0,2.4)-.20*line(x,y,[[0,-1.4],[0,-3.4]],.42)
  +.34*line(x,y,[[-3.5,-5.0],[-1.6,-4.15],[0,-3.95],[1.6,-4.1],[3.4,-4.9]],.60)-.72*tears(x,y,.52);
const lower=(x:number,y:number)=>
 .50*line(x,y,[[-3.5,-6.9],[-1.7,-6.05],[0,-5.8],[1.7,-6.0],[3.4,-6.8]],.72)-.30*both(k=>line(x,y,[[k*3.4,-6.7],[k*4.0,-7.7],[k*4.1,-9.0]],.5))-.55*mound(x,y,0,-7.35,3.0,1.0)+1.25*mound(x,y,0,-10.6,3.4,2.9)-.22*mound(x,y,.2,-10.9,.5,1.1)-.35*both(k=>line(x,y,[[k*3.4,-5.2],[k*3.7,-7.2],[k*3.2,-9.6]],.75))-.5*both(k=>mound(x,y,k*4.5,-8.0,1.4,2.6));
const jawWide=(y:number)=>y>-8?5.5-.10*(-5.3-y):mix(5.23,1.7,clamp((-8-y)/5.7)**1.85);
/** From centimetres on the face to the resting figure. */
const place=(x:number,y:number,z:number,out:THREE.Vector3)=>out.set(FACE[0]+x*cm,FACE[1]+y*cm,FACE[2]+z*cm);
const front=(x:number,y:number)=>bowl(x,y)+upper(x,y),chinZ=(x:number,y:number)=>bowl(x*1.10,Math.max(y,-6))-1.5+lower(x,y)-3.2*clamp((-11.6-y)/2.1)**2;
/** Everything between the two pieces is stretched evenly between head and jaw. */
const between=(from:number,to:number):Bind=>p=>{const w=clamp((from-(p.y-FACE[1])/cm)/(from-to));return [['head',1-w],['jaw',w]];};

export function mask(s:Sculpt,broken:boolean){
 const dirt=(x:number,y:number)=>clamp(.55*smooth(.62,1,Math.hypot(x/8.2,(y-3)/9.3))+.55*both(k=>mound(x,y,k*3.8,4.9,2.9,1.1))+.5*both(k=>mound(x,y,k*1.35,.6,.6,2.4))+.35*both(k=>mound(x,y,k*5.4,-2.8,2.2,2.6))+.35*mound(x,y,0,-1.7,1.6,.7))*(.45+.9*noise(x*1.1+5,y*.9+3));
 // Upper piece. A row of the net follows the lashes, and its columns crowd where the features are.
 const spot=(u:number,v:number)=>{const e=(u*2-1)*1.045,q=Math.max(-1,Math.min(1,e)),t=Math.min(1,v*1.03),y0=t<.80?mix(CUT,6.2,t/.80):mix(6.2,12.02,((t-.80)/.20)**1.0),x=width(y0)*(.80*q+.20*q*q*q),over=Math.max(0,(Math.abs(e)-1)/.045,(v*1.03-1)/.03),a=Math.abs(x),y=y0+(lash(x)-3.15)*Math.exp(-(((y0-3.15)/.95)**2))*smooth(.6,1.7,a)*smooth(7.6,6,a);return [x,y,Math.min(1,over)] as const;};
 const layers=(wear:number):readonly Layer[]=>[
  [GRIME,(_p,u,v)=>{const [x,y]=spot(u,v);return .62*dirt(x,y);}],
  [WOOD,(_p,u,v)=>{const [x,y,over]=spot(u,v);return Math.max(over,smooth(.05,.30,tears(x,y,.66))*wear,smooth(.62,.80,noise(x*2.2+9,y*2.2+4,2))*smooth(-3.6,-4.4,y),.9*smooth(.55,.75,noise(x*1.7+2,y*1.7+8))*smooth(.93,1,Math.abs(x)/Math.max(.5,width(y))));}],
  [INK,(_p,u,v)=>{const [x,y]=spot(u,v);return Math.max(smooth(.12,.50,tears(x,y,.50))*(.62+.55*noise(x*3,y*1.3)),.9*smooth(.25,.7,lids(x,y,.40)),.55*both(k=>mound(x,y,k*3.2,2.7,1.3,.8)));}],
  [HOLE,(_p,u,v)=>{const [x,y]=spot(u,v);return Math.max(smooth(.35,.75,lids(x,y,.30)),both(k=>pit(x,y,k*.48,-1.12,.30,.16)));}]];
 s.net({nu:large(s,36),nv:large(s,40),flip:true,stuff:WHITE,bind:'head',blend:layers(1),occlusion:.9,at:(u,v,out)=>{const [x,y,over]=spot(u,v);place(x*(1-.02*over),y,front(x,y)-.9*over,out);}});
 // Lower piece, clean: nothing has ever run down so far.
 const chin=(u:number,v:number)=>{const e=(u*2-1)*1.08,q=Math.max(-1,Math.min(1,e)),t=Math.min(1,v*1.07),low=mix(CUT-SLOT,CHIN,t),y=low-SAG*(jawWide(low)*q/5.5)**2*(1-t);return [jawWide(y)*q,y,Math.min(1,Math.max(0,(Math.abs(e)-1)/.08,(v*1.07-1)/.07))] as const;};
 s.net({nu:large(s,22),nv:large(s,16),stuff:WHITE,bind:'jaw',occlusion:.7,blend:[[GRIME,(_p,u,v)=>{const [x,y]=chin(u,v);return .55*clamp(.8*smooth(.7,1,Math.abs(x)/jawWide(y))+.5*mound(x,y,0,-7.4,2.6,.8)+.7*smooth(-11.6,-13.4,y))*(.4+noise(x+7,y+2));}],[WOOD,(_p,u,v)=>{const [x,y,over]=chin(u,v);return Math.max(over,.8*smooth(.60,.74,noise(x*2+1,y*2+6))*smooth(-6.0,-5.4,y));}]],
  at:(u,v,out)=>{const [x,y,over]=chin(u,v);place(x*(1-.03*over),y+.25*over*smooth(-12,CHIN,y),chinZ(x,y)-(.9+1.6*smooth(-9,CHIN,y))*over,out);}});
 // Both saw cuts, eight millimetres of bare wood; the plane has torn a few fibres out.
 const cut=(y:number,half:number,z:(x:number)=>number,bone:string,down:boolean)=>s.net({nu:34,nv:1,flip:down,stuff:WOOD,bind:bone,occlusion:.6,shade:(_p,u)=>.75+.5*noise(u*40,2),at:(u,v,out)=>{const x=(u*2-1)*half;place(x,y-(down?0:SAG*(x/5.5)**2)+(down?1:-1)*.05*noise(u*37,v),z(x)-(down?.85:1.15)*v,out);}});
 cut(CUT,width(CUT)*.995,x=>front(x,CUT),'head',true);cut(CUT-SLOT,5.45,x=>chinZ(x,CUT-SLOT),'jaw',false);
 // The ear: nothing but depth, as wide as the cut is long, drawn out like a throat when the jaw goes down.
 s.net({nu:8,nv:4,stuff:HOLE,bind:between(-4.0,-6.2),at:(u,v,out)=>{const e=u*2-1,x=Math.max(-4.9,Math.min(4.9,e*6)),deep=Math.max(0,Math.abs(e*6)-4.9),y=mix(-3.4,-7.4,v);place(x,y,bowl(x,-4.5)-mix(1.3,2.9,smooth(-4.2,-5.4,y))-deep*4.2,out);}});
 // Two straw cords have carried the jaw ever since; the second woman has lost one.
 for(const k of [1,-1]){
  const hole:Vec=[k*5.2,-3.5,0],peg:Vec=[k*4.55,-6.35,0],at=(x:number,y:number,z:number):Vec=>{const p=place(x,y,z,new THREE.Vector3());return [p.x,p.y,p.z];},top=front(hole[0],hole[1]),foot=chinZ(peg[0],peg[1]),torn=broken&&k<0;
  s.rope(torn?[at(hole[0],-3.5,top-.7),at(hole[0]+.05,-3.45,top+.30),at(hole[0]-.25,-4.3,top+.45),at(hole[0]-.1,-5.1,top+.25)]:[at(hole[0],-3.5,top-.8),at(hole[0],-3.45,top+.26),at(mix(hole[0],peg[0],.35),-4.5,mix(top,foot,.25)+.30),at(mix(hole[0],peg[0],.8),-5.6,mix(top,foot,.8)+.32),at(peg[0],-6.3,foot+.26),at(peg[0],-6.45,foot-.7)],.30*cm,{around:5,steps:10,lay:.011,stuff:WARA,bind:torn?'head':between(-3.7,-6.2)});
  // The straw is knotted, not capped: two ends stand away from every knot.
  for(const [x,y,z,bone] of [[hole[0],-3.4,top+.2,'head'],...(torn?[]:[[peg[0],-6.5,foot+.2,'jaw'] as const])] as const)for(const d of [.35,-.6])s.strand([at(x,y,z),at(x+k*(.45+.2*d),y+d,z+.35),at(x+k*.7,y+d*2.1-.35,z+.30)],.0017,.0008,{steps:2,flat:.7,stuff:WARA,bind:bone});
  s.ball(at(hole[0]+k*.05,-3.42,top+.18),[.0052,.0040,.0040],{around:6,steps:3,stuff:WARA,bind:'head'});if(!torn)s.ball(at(peg[0],-6.5,foot+.16),[.0050,.0040,.0038],{around:6,steps:3,stuff:WARA,bind:'jaw'});
 }
}
