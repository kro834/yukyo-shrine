import * as THREE from 'three';
import {dice,mix,noise,smooth,type Bind,type Sculpt,type Stuff,type Vec} from './sculpt.ts';
import type {Rig,SpringTuning} from './rig.ts';

export type HairOptions={
 /** Bone of the head, the middle of the skull and its half sizes. */head:string;at:Vec;skull:Vec;
 stuff:Stuff;/** Length below the middle of the skull, by bearing: 0 over the face, half a turn at the nape. */length:(bearing:number)=>number;
 /** Bearings at which the curtain hangs open, as a half angle around the face. 0 closes it completely. */part?:number;
 /** How far the ends stand off the body. Lengths beyond the shoulders need more. */flare?:number;
 /** Height at which the shoulders push the hair outwards, and the half widths there. */shoulders?:{y:number;wide:number;deep:number;z?:number};
 seed?:number;/** Loose locks outside the main curtain. */locks?:number;/** Clumps around the head. */clumps?:number;prefix?:string;
};
const BACK=Math.PI,KEYS=[['L',1.15],['R',-1.15],['B',BACK]] as const;
/** Long hair as one wet, clumped curtain with torn ends plus a few loose locks. A curtain reads as hair at every distance,
 * where separate strands turn into rods up close and into noise far away. Swings on three two-link chains. */
export function hair(o:HairOptions){
 const pre=o.prefix??'hair',[cx,cy,cz]=o.at,[rx,ry,rz]=o.skull,seed=o.seed??1,clumps=o.clumps??15,part=o.part??.55,flare=o.flare??.02,r=dice(seed),longest=Math.max(...Array.from({length:17},(_,i)=>o.length(i/16*Math.PI)));
 const top=cy-ry*.25,mid=cy-longest*.55,wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
 /** Point of the curtain at a bearing, a share of its length and a height above the scalp. */
 const spot=(a:number,v:number,off:number,out:THREE.Vector3)=>{
  const long=o.length(Math.abs(wrap(a))),over=ry*1.12,total=over+long,s=v*total,sin=Math.sin(a),cos=Math.cos(a);
  // From the crown over the skull to its widest line, then straight down.
  const q=Math.min(1,s/over),b=q*Math.PI/2,down=Math.max(0,s-over),y=q<1?cy+ry*Math.cos(b)*1.03:cy-down,k=q<1?Math.sin(b):1;
  const sh=o.shoulders,t=sh?smooth(sh.y+.16,sh.y-.02,y):0,w=mix(rx,sh?.wide??rx,t),d=mix(rz,sh?.deep??rz,t),stand=1.05+flare*down/longest*4;
  // A clump is round on the outside and pinches at its edges; ends taper towards the middle of the clump.
  const n=a*clumps/2+1.3*noise(Math.cos(a)*2+seed,Math.sin(a)*2,v*1.5),ridge=Math.abs(Math.cos(n)),depth=(.006+.020*smooth(.15,1,v))*(1-ridge**.6);
  out.set(cx+sin*(w*k*stand+off-depth),y,cz+(sh?mix(0,sh.z??0,t):0)+cos*(d*k*stand+off-depth));return ridge;
 };
 const chains=(p:THREE.Vector3)=>{const a=Math.atan2(p.x-cx,p.z-cz),w=KEYS.map(([,k])=>Math.max(0,1-Math.abs(wrap(a-k))/1.9)**2),sum=w.reduce((x,y)=>x+y,0)||1;return w.map(x=>x/sum);};
 const bind:Bind=p=>{const t=smooth(top+.03,top-.12,p.y),u=smooth(mid+.09,mid-.09,p.y),w=chains(p),k=w.indexOf(Math.max(...w)),j=w.map((x,i)=>i===k?-1:x).indexOf(Math.max(...w.map((x,i)=>i===k?-1:x)));return t<=0?o.head:[[o.head,1-t],[pre+KEYS[k][0],t*(1-u*.999)*w[k]],[pre+KEYS[k][0]+'b',t*u*w[k]],[pre+KEYS[j][0]+(u>.5?'b':''),t*w[j]]];};
 return {bind,
  /** Call after the head bone exists. */
  build(s:Sculpt){
   const v=new THREE.Vector3();for(const [k,a] of KEYS){s.bone(pre+k,o.head,[cx+Math.sin(a)*rx,top,cz+Math.cos(a)*rz]);s.bone(pre+k+'b',pre+k,[cx+Math.sin(a)*rx*1.1,mid,cz+Math.cos(a)*rz*1.1]);}
   const open=(u:number)=>mix(part,Math.PI*2-part,u),stand=(o.stuff.wet??0)>.3?.7:1;
   // The curtain: open over the face, two layers of ends so that light never shines through a straight edge.
   for(const layer of [0,1]){const off=layer?-.016:0,short=layer?.80:1;
    s.net({nu:layer?30:clumps*4,nv:layer?8:13,flip:true,stuff:o.stuff,bind,occlusion:layer?1:.75,at:(u,w,out)=>{const a=open(u);spot(a,w*short,off,out);},shade:(_p,u,w)=>{const a=open(u),ridge=spot(a,w*short,off,v);return (.42+.75*ridge**1.5)*stand*(layer?.55:1);},
     cut:(u,w)=>{const a=open(u),ridge=spot(a,w,0,v),end=.60+.38*ridge**.5-.20*noise(a*9+seed,3.1);return w>end&&w>.55;}});}
   // Scalp behind the parting, then loose locks that break the outline.
   s.ball([cx,cy,cz],[rx*1.0,ry*1.0,rz*1.0],{around:16,steps:10,stuff:o.stuff,bind:o.head,shade:()=>.7});
   const count=s.many(o.locks??16);for(let i=0;i<count;i++){
    const edge=i<4?(i%2?1:-1)*(part-.05+.10*r()):0,a=edge||mix(part,Math.PI*2-part,r()),from=i<4?.30:mix(.35,.75,r()),to=Math.min(1.12,from+mix(.35,.6,r())),points:Vec[]=[],drift=.12*(r()-.5);
    for(let k=0;k<=4;k++){const w=mix(from,to,k/4);spot(a+drift*k,w,.004+.012*k/4*r(),v);points.push([v.x,v.y,v.z]);}
    s.strand(points,.006+.006*r(),.0012,{steps:6,flat:.45,stuff:o.stuff,bind});}
  },
  springs(rig:Rig,tune:Partial<SpringTuning>={}){for(const [k,a] of KEYS)rig.spring([pre+k,pre+k+'b'],[cx+Math.sin(a)*rx*1.15,cy-longest,cz+Math.cos(a)*rz*1.15],{stiff:3.4,keep:.93,gravity:9,limit:.95,...tune});},
 };
}
