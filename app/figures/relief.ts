import * as THREE from 'three';
import {mix,smooth,type Bind,type Sculpt,type Stuff,type Vec} from './sculpt.ts';

/** Faces are modelled as a dense height field over a curved oval: x to the figure's left, y up, both in metres from the
 * middle of the face, the returned number pushes the surface outwards. The helpers below are the chisels. */
export type Height=(x:number,y:number)=>number;
/** Smooth mound or, with a negative factor, a hollow: 1 in the middle, 0 at the rim of the ellipse. */
export function mound(x:number,y:number,cx:number,cy:number,rx:number,ry:number,turn=0){const c=Math.cos(turn),s=Math.sin(turn),a=((x-cx)*c+(y-cy)*s)/rx,b=((y-cy)*c-(x-cx)*s)/ry,q=1-a*a-b*b;return q>0?q*q*(3-2*q):0;}
/** Flat-bottomed pit with a crisp edge: eye holes, an open mouth. `edge` is the share of the radius that slopes. */
export function pit(x:number,y:number,cx:number,cy:number,rx:number,ry:number,turn=0,edge=.35){const c=Math.cos(turn),s=Math.sin(turn),a=((x-cx)*c+(y-cy)*s)/rx,b=((y-cy)*c-(x-cx)*s)/ry;return 1-smooth(1-edge,1,Math.hypot(a,b));}
/** Closeness to a drawn line, 1 on it and 0 beyond `width`: wrinkles, brows, seams, cracks, lips. */
export function line(x:number,y:number,points:readonly (readonly [number,number])[],width:number,taper=false){
 let best=Infinity,where=0,run=0;
 // Asked for every point of a face and mostly far from the line: nothing is allocated, and nothing worked out that a miss does not need.
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],ax=a[0],ay=a[1],dx=b[0]-ax,dy=b[1]-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1))),ox=x-ax-dx*t,oy=y-ay-dy*t,d=ox*ox+oy*oy,l=taper?Math.sqrt(dx*dx+dy*dy):0;if(d<best){best=d;where=run+l*t;}run+=l;}
 if(best>=width*width)return 0;
 const w=taper?width*Math.sin(Math.PI*Math.min(.97,Math.max(.03,where/run)))**.6:width,q=1-best/(w*w);return q>0?q*q:0;
}
export type FaceOptions={
 /** Middle of the face and its half sizes. */at:Vec;width:number;height:number;
 /** How far the oval curves back at its edge, in metres, and the head tilt about x, y, z. */curve?:number;turn?:Vec;
 /** Outline factor by bearing (0 up, positive towards the figure's left): chins, broken edges. */edge?:(angle:number)=>number;
 relief:Height;stuff:Stuff;bind:Bind;
 /** 0…1 blends into a second material: soot, bare wood, blood-dark lacquer. Several lie on top of each other in order. */blend?:readonly [Stuff,Height]|readonly (readonly [Stuff,Height])[];
 /** Darkness of holes, 0…1. A hole reflects nothing whatever the lamp does. */hole?:Height;
 /** Brightness factor. */shade?:Height;
 /** Scales the baked occlusion, 1 by default. Its cells are a fifth of a small face wide and can show as patches on it. */occlusion?:number;
 /** Leaves pieces out altogether. */cut?:(x:number,y:number)=>boolean;
 /** Net density across and down. The default is about 3 mm on a life-size face. */nu?:number;nv?:number;/** Depth of the rim that closes the mask behind its edge. */rim?:number;
};
/** Adds a carved face or mask to a figure. */
export function face(s:Sculpt,o:FaceOptions){
 const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.turn??[0,0,0]))),curve=o.curve??.05,rim=o.rim??.018;
 const plane=(u:number,v:number):[number,number,number]=>{
  // The outermost ring of the net folds back as the rim.
  const over=Math.max(0,Math.max(Math.abs(u),Math.abs(v))-.965)/.035,a=u/Math.max(1,Math.max(Math.abs(u),Math.abs(v))/.965)/.965,b=v/Math.max(1,Math.max(Math.abs(u),Math.abs(v))/.965)/.965;
  const x=a*Math.sqrt(1-b*b/2),y=b*Math.sqrt(1-a*a/2),k=o.edge?o.edge(Math.atan2(x,y)):1;return [x*o.width*mix(1,k,Math.hypot(x,y)),y*o.height*mix(1,k,Math.hypot(x,y)),over];
 };
 // Relief, shade, holes and every coat ask for the same point one after the other.
 let lastU=NaN,lastV=NaN,last:[number,number,number]=[0,0,0];const spot=(u:number,v:number)=>{if(u!==lastU||v!==lastV){lastU=u;lastV=v;last=plane(u*2-1,v*2-1);}return last;};
 s.net({nu:o.nu??54,nv:o.nv??72,flip:true,stuff:o.stuff,occlusion:o.occlusion,
  at:(u,v,out)=>{const [x,y,over]=spot(u,v),r=(x/o.width)**2+(y/o.height)**2;out.set(x*(1-.05*over),y*(1-.05*over),-curve*r+(1-over)*o.relief(x,y)-over*rim).applyQuaternion(q);out.x+=o.at[0];out.y+=o.at[1];out.z+=o.at[2];},
  bind:o.bind,
  shade:(_p,u,v)=>{const [x,y]=spot(u,v);return (o.shade?.(x,y)??1)*(1-Math.min(1,o.hole?.(x,y)??0));},
  blend:!o.blend?undefined:(Array.isArray(o.blend[0])?o.blend as readonly (readonly [Stuff,Height])[]:[o.blend as readonly [Stuff,Height]]).map(([stuff,cover])=>[stuff,(_p,u,v)=>{const [x,y]=spot(u,v);return cover(x,y);}] as const),
  cut:o.cut?(u,v)=>{const [x,y]=spot(u,v);return o.cut!(x,y);}:undefined});
}
