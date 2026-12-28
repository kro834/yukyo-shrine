import * as THREE from 'three';
import {dice,mix,noise,smooth,type Layer,type Sculpt,type Stuff,type Weights} from '../sculpt.ts';
import {line,mound} from '../relief.ts';
import {HOLE} from '../palette.ts';

/** The faces of 憎悪: wet paper that has taken the shape of the person whose name is on it. Everything is in centimetres from the
 * middle of the face, x to its own left, y up. The net has no rim: its rows run along lips and lids, and its edge dives under the hair. */
type Eye={x:number;y:number;w:number;h:number;/** Rise of the outer corner. */cant?:number;/** Share of the opening above the line between the corners. */arch?:number};
export type Person={
 /** Middle of the face on the column, metres, and how it hangs. */x:number;y:number;roll:number;w:number;h:number;
 /** Half width by height, −1 chin … 1 hairline, as a share of `w`. */outline:readonly (readonly [number,number])[];
 /** Its left eye first. */eyes:readonly [Eye,Eye];mouth:{x:number;y:number;w:number;h:number;tilt?:number;/** Rise of the corners. */smile?:number;/** Fullness of the lips. */full:number;/** How it opens: how far the chin drops, how much the lips draw together, 0…1, and how far they slip aside. */cry:readonly [number,number,number]};
 nose:{base:number;high:number;wide:number;/** Bulge of the bridge. */hook?:number;bend?:number};
 brow:number;cheek:number;gaunt:number;fold:number;chin:number;/** How the lids lie in their sockets. */socket:number;lid:number;
 /** What only this one has. */own?:(x:number,y:number)=>number;/** 1 where the paper has gone and hair fills the place. */gone?:(x:number,y:number)=>number;
 tone:number;seed:number;nu?:number;dense?:number;
};
const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x;
export const PAPER:Stuff={color:'#d2c8b4',rough:.70,grain:.3,mottle:.22};
const STAIN:Stuff={color:'#7d705a',rough:.62,grain:.3,mottle:.3},/** Ink of the names that were pasted above, washed down over the paper. */INK:Stuff={color:'#2a231c',rough:.55,grain:.3};
/** How deep eyes and mouths are, and how far a face stands out of the hair. */
const DEEP=1.6,RISE=5.2,SUNK=1.0;

const width=(p:Person,y:number)=>{const q=clamp(y/p.h,-1,1),o=p.outline;let i=0;while(i<o.length-2&&q>o[i+1][0])i++;const t=clamp((q-o[i][0])/(o[i+1][0]-o[i][0]));return p.w*mix(o[i][1],o[i+1][1],t*t*(3-2*t)*.5+t*.5);};
/** Lids at a column of the net: middle line, upper and lower edge, and how far inside the opening it lies. */
function lids(p:Person,x:number){
 const one=(e:Eye,d:number)=>{const t=(x-e.x)/(e.w/2),k=clamp(1-t*t),open=e.h*k**.62,mid=e.y+(e.cant??0)*clamp(t*d,-1.5,1.5);return {up:mid+open*(e.arch??.62),low:mid-open*(1-(e.arch??.62)),dip:smooth(0,.35,k)*(e.h>.12?1:0)};};
 const a=one(p.eyes[0],1),b=one(p.eyes[1],-1),t=smooth(-.9,.9,x);return {up:mix(b.up,a.up,t),low:mix(b.low,a.low,t),dip:x>0?a.dip:b.dip};
}
function lips(p:Person,x:number){const m=p.mouth,t=(x-m.x)/(m.w/2),k=clamp(1-t*t),far=1-smooth(1,2.4,Math.abs(t)),open=m.h*k**.6,mid=m.y+((m.tilt??0)*(x-m.x)+(m.smile??0)*Math.min(1.4,t*t))*far;
 // A shut mouth is never a straight line: the upper lip dips in the middle.
 const bow=.13*m.full*(Math.exp(-((t/.16)**2))*-1+Math.exp(-(((Math.abs(t)-.34)/.2)**2)));return {up:mid+open*.42+bow*.5,low:mid-open*.58+bow*.3,mid,t,dip:smooth(0,.25,k)};}
/** Height of the bare face above the hair. */
function relief(p:Person,x:number,y:number){
 const k=p.h/10.75,X=x/(p.w/8),Y=y/k,a=Math.min(1,Math.abs(x)/width(p,y)),side=Math.abs(X),m=(cx:number,cy:number,rx:number,ry:number,turn=0)=>mound(X,Y,cx,cy,rx,ry,turn),two=(cx:number,cy:number,rx:number,ry:number,turn=0)=>m(cx,cy,rx,ry,turn)+m(-cx,cy,rx,ry,-turn);
 // The head behind the paper: a flat front, temples and jaws that fall away, a brow that leans back.
 const front=1-a**2.7,top=Y>4?1-.34*((Y-4)/6.75)**2-.66*smooth(8.6,10.75,Y):1,under=1-smooth(-9.3,-10.75,Y);
 let h=-SUNK+(RISE+SUNK)*front*top*under;
 const n=p.nose,nb=n.base/k,ridge=Y>nb+1?mix(.45,1,smooth(4.2,nb+1.2,Y))*n.high*(1-smooth(3.6,5.6,Y)):n.high*smooth(nb-.35,nb+.75,Y),nw=mix(.85,1.28,smooth(3.4,nb+1,Y))*n.wide,nx=X-(n.bend??0)*smooth(3.5,nb,Y);
 h+=ridge*clamp(1-(Math.abs(nx)/(nw*1.35))**2)**1.25+(n.hook??0)*mound(nx,Y,0,1.0,.9,1.6)+.42*mound(nx,Y,0,nb+.95,1.15,1.05)+.85*n.wide*(mound(nx,Y,1.32*n.wide,nb+.5,.82,.80)+mound(nx,Y,-1.32*n.wide,nb+.5,.82,.80))-.45*(mound(nx,Y,.62,nb-.05,.5,.38)+mound(nx,Y,-.62,nb-.05,.5,.38));
 // Brow, sockets with the ball of the eye in them, cheekbones.
 h+=p.brow*(two(3.1,4.5,3.3,1.25,.10)+.55*m(0,4.2,1.7,1.5))-p.socket*(two(3.3,2.35,2.7,1.95,-.05)+.55*two(1.55,2.5,1.15,1.5));
 for(const [i,e] of p.eyes.entries())h+=p.lid*mound(X,Y,e.x/(p.w/8),e.y/k+.10,Math.min(2.15,e.w/2+.45),1.35,i?.05:-.05);
 h-=.28*(line(side,Y,[[1.3,1.6],[2.6,.45],[4.3,.35]],.75));
 h+=p.cheek*two(4.7,.05,2.7,1.9,-.25)+.35*two(3.7,-2.6,1.9,2.2)-p.gaunt*two(5.0,-4.3,2.5,3.3,.2)-p.fold*line(side,Y,[[1.75,-1.7],[2.75,-3.2],[3.25,-5.3]],.62);
 // Round of the teeth, lips, groove, chin.
 const l=lips(p,x),up=(y-l.up)/k,low=(l.low-y)/k,wide=p.mouth.w/2,lx=(x-p.mouth.x)/wide,full=p.mouth.full,within=clamp(1-lx*lx*.92);
 h+=.75*m(0,p.mouth.y/k,3.5,2.7)-.16*line(X,Y,[[0,nb-.3],[0,(p.mouth.y+1)/k]],.55)+full*.62*within**.55*(up>0?(1-smooth(.15,1.05,up)):0)+full*.85*within**.7*(low>0?smooth(-.1,.25,low)*(1-smooth(.35,1.35,low)):0)
  -.42*mound(X,Y,p.mouth.x,(p.mouth.y-1.95)/k,2.4,.75)-.35*two(wide+.35,p.mouth.y/k-.1,.8,.8)+p.chin*m(0,-8.3,2.3,1.75);
 h+=p.own?.(x,y)??0;
 // Soaked paper never lies quite down: long soft pulls and small blisters.
 return h+.30*(noise(x*.42+p.seed*3.1,y*.24,p.seed)-.5)+.17*(noise(x*1.15-y*.35+p.seed,y*.8+x*.3,p.seed*2)-.5)*(1-.6*Math.max(mound(x,y,p.eyes[0].x,p.eyes[0].y,2.4,1.6),mound(x,y,p.eyes[1].x,p.eyes[1].y,2.4,1.6)));
}
/** Share of the jaw in a point: the lower lip drops with the chin, the corners of the mouth and the cheeks only give. */
function jaw(p:Person,x:number,y:number,below:boolean){
 const l=lips(p,x),c=Math.max(2.6,p.mouth.w/2*1.12),t=Math.min(1,Math.abs(x-p.mouth.x)/c),give=.40,lip=mix(give,1,(1-t*t)**.7),far=Math.max(0,l.mid-y),chin=1-.65*smooth(.35,1,Math.abs(x)/p.w);
 return below?mix(lip,chin,smooth(.6,4.2,far)):give*smooth(.35,1,t)*(1-smooth(.2,5,y-l.mid))*(1-.6*smooth(.45,.9,Math.abs(x)/p.w));
}
/** The column as faces need it: where its surface is at a bearing and a height, in metres. */
type Column=(bearing:number,y:number)=>number;
export type Placed={person:Person;/** Point of the face, `lift` cm above the paper; beyond its edge it lies on the hair. */at(x:number,y:number,lift:number,out:THREE.Vector3,dip?:number):THREE.Vector3;weights(x:number,y:number,below?:boolean):Weights;/** Built-in turn of the face away from straight ahead. */turned:number;build(s:Sculpt):void};
export function place(p:Person,column:Column,bone:string,chin:string):Placed{
 const r0=column(0,p.y),bearing=Math.asin(clamp(p.x/r0,-.9,.9)),turned=bearing*.5,sin=Math.sin(turned),cos=Math.cos(turned),ro=Math.cos(p.roll),so=Math.sin(p.roll),ox=Math.sin(bearing)*r0,oz=Math.cos(bearing)*r0;
 const at=(x:number,y:number,lift:number,out:THREE.Vector3,dip=0)=>{
  const w=width(p,y),a=Math.abs(x)/w,gone=p.gone?.(x,y)??0,h=(mix(relief(p,x,clamp(y,-p.h,p.h)),-.9,gone)-dip*DEEP+lift)/100,rx=(x*ro-y*so)/100,ry=(x*so+y*ro)/100,forward=h-rx*rx/(2*r0);
  out.set(ox+rx*cos+forward*sin,p.y+ry,oz-rx*sin+forward*cos);
  // Towards its edge the paper goes under the hair, wherever the column is there.
  const edge=Math.max(smooth(.80,1,a),smooth(.90,1,Math.abs(y)/p.h));if(edge>0){const b=Math.atan2(out.x,out.z),r=Math.hypot(out.x,out.z),to=column(b,out.y)-SUNK/100*clamp(1-lift*2)+lift/100,q=mix(r,to,edge);out.x*=q/r;out.z*=q/r;}
  return out;
 };
 const weights=(x:number,y:number,below=y<lips(p,x).mid):Weights=>{const j=jaw(p,x,y,below);return [[bone,1-j],[chin,j]];};
 return {person:p,at,weights,turned,build(s){
  const small=s.detail<.8,k=p.h/10.75,nu=small?14:p.nu??22;
  // The rows of the net, chin to hairline. Between two named lines lie `n` more at even distances.
  type Row={y:(x:number)=>number;dip?:(x:number)=>number;below?:boolean};const rows:Row[]=[],put=(y:Row['y'],n=0,more:Partial<Row>={})=>{const last=rows.at(-1)?.y;if(last)for(let i=1;i<=n;i++){const t=i/(n+1);rows.push({y:x=>mix(last(x),y(x),t),below:more.below});}rows.push({y,...more});},more=(n:number)=>small?Math.floor(n/2):Math.round(n*(p.dense??1)),low={below:true},nb=p.nose.base;
  put(()=>-p.h,0,low);put(()=>-p.h+2.5*k,more(2),low);put(x=>lips(p,x).low-1.35*k,more(1),low);put(x=>lips(p,x).low-.62*k,0,low);put(x=>lips(p,x).low-.09,0,low);
  put(x=>lips(p,x).low+.03,0,{dip:x=>lips(p,x).dip,below:true});put(x=>Math.max(lips(p,x).low+.07,lips(p,x).up-.03),0,{dip:x=>lips(p,x).dip});
  put(x=>lips(p,x).up+.09);put(x=>lips(p,x).up+.62*k);put(()=>nb-.42*k,more(1));if(!small)put(()=>nb+.05*k);put(()=>nb+.5*k);put(()=>nb+1.15*k);
  put(x=>lids(p,x).low-.62*k,more(2));put(x=>lids(p,x).low-.08);put(x=>lids(p,x).low+.03,0,{dip:x=>lids(p,x).dip});put(x=>Math.max(lids(p,x).low+.07,lids(p,x).up-.03),0,{dip:x=>lids(p,x).dip});
  put(x=>lids(p,x).up+.09);put(x=>lids(p,x).up+.48*k);put(x=>lids(p,x).up+.98*k);put(()=>4.75*k,more(1));put(()=>9.6*k,more(4));put(()=>p.h);
  const nv=rows.length-1,column=(u:number)=>{const t=u*2-1;return t*(.70+.30*t*t);},known:{x:number;y:number;row:Row;a:number}[]=[],
   // Asked six times for every point, by its place, its bones, its shade and its three surfaces.
   spot=(u:number,v:number)=>known[Math.round(v*nv)*(nu+1)+Math.round(u*nu)]??=(()=>{const row=rows[Math.round(v*nv)],a=column(u);let y=row.y(0),x=a*width(p,y);y=row.y(x);x=a*width(p,y);return {x,y:row.y(x),row,a:Math.abs(a)};})();
  const hollow=(x:number,y:number)=>{const h=relief(p,x,y);let sum=0;for(const [a,b] of [[1.25,0],[-1.25,0],[0,1.25],[0,-1.25]] as const)sum+=relief(p,x+a,y+b);return h-sum/4;};
  // Where it lies on lids and lips the paper is soaked through and takes the colour of what is under it: flesh, not a white plate.
  const wet:Layer=[STAIN,(_p,u,v)=>{const {x,y,a}=spot(u,v),q=noise(x*.33+p.seed,y*.20,p.seed*1.7),m=p.mouth;return .62*smooth(.55,.95,a+.22*(q-.5))+.50*smooth(.50,.72,q)+.35*smooth(-5,-p.h,y)+.70*mound(x,y,m.x,m.y,m.w/2+1.1,m.h/2+1.9)+p.eyes.reduce((sum,e)=>sum+(e.w>1?.58*mound(x,y,e.x,e.y+.1,e.w/2+1.2,2.1):0),0);}],
   r=dice(p.seed*17+3),runs=[...p.eyes.filter(e=>e.w>1).map(e=>({x:e.x+(r()-.5)*e.w*.7,y:e.y-e.h*.4,long:mix(2.5,7,r()),wide:mix(.45,.70,r())})),...Array.from({length:5},()=>({x:(r()*2-1)*p.w*.8,y:p.h*mix(.45,1,r()),long:mix(3,9,r()),wide:mix(.45,.85,r())}))],
   ink:Layer=[INK,(_p,u,v)=>{const {x,y}=spot(u,v);let most=0;for(const q of runs)if(y<q.y+1&&y>q.y-q.long-1)most=Math.max(most,line(x,y,[[q.x,q.y],[q.x+.25*Math.sin(q.long*5),q.y-q.long*.5],[q.x+.1,q.y-q.long]],q.wide,true)*smooth(q.y-q.long,q.y-q.long*.3,y));return .66*most;}];
  s.net({nu,nv,exact:true,flip:true,stuff:PAPER,occlusion:0,
   at:(u,v,out)=>{const {x,y,row}=spot(u,v);at(x,y,0,out,row.dip?.(x)??0);},
   bind:(_p,u,v)=>{const {x,y,row}=spot(u,v);return weights(x,y,!!row.below);},
   // The hollows of a face hold their own shadow; it has to stay when the slips in front of them have fallen, so it is not baked.
   // Towards the hair the paper is in its shade, so that no face ends at a line.
   shade:(_p,u,v)=>{const {x,y,row,a}=spot(u,v),c=hollow(x,y);return p.tone*(1-.34*smooth(.55,.95,Math.max(a,Math.abs(y)/p.h)))*clamp(1+(c<0?.85:.10)*c,.24,1.06)*(1-.5*(row.dip?.(x)??0));},
   blend:[wet,ink,[HAIR,(_p,u,v)=>{const {x,y,a}=spot(u,v),streak=noise(x*2.6+p.seed*7,y*.35,3.3),end=Math.abs(y)/p.h;const out=y>0?Math.max(a,end*.985):Math.max(a*(1-.25*smooth(-.55,-.95,y/p.h)),end*.93);
    // Strands reach in by different lengths, but the last of the paper is always under them.
    return Math.max(p.gone?.(x,y)??0,smooth(.80,.97,out+(y>-p.h*.6?mix(.26,.66,smooth(.5,.85,y/p.h)):.04)*(streak-.5)*(1-smooth(.90,.98,out))));}],[HOLE,(_p,u,v)=>{const {x,row}=spot(u,v);return row.dip?.(x)??0;}]]});
 }};
}
export const HAIR:Stuff={color:'#1a1512',rough:.38,wet:.4,grain:.45,mottle:.15},/** Single locks are wetter than the mass they came out of. */SLICK:Stuff={color:'#181310',rough:.42,wet:.45,grain:.45},DULL:Stuff={color:'#120e0c',rough:.82,grain:.45};
/** A thin tear in the paper: black, with the edges a hair's breadth above the face. */
export function tear(s:Sculpt,f:Placed,points:readonly (readonly [number,number])[],wide:number,steps=14){
 const path=new THREE.CatmullRomCurve3(points.map(([x,y])=>new THREE.Vector3(x,y,0)),false,'centripetal'),q=new THREE.Vector3(),t=new THREE.Vector3(),spot=(u:number,v:number)=>{path.getPoint(v,q);path.getTangent(v,t);const w=wide*Math.sin(Math.PI*clamp(v,.02,.98))**.5*(.55+.9*noise(v*11,wide*9)),k=(u-.5)*w,j=.16*(noise(v*23,4.4)-.5);return {x:q.x-t.y*k+j,y:q.y+t.x*k};};
 s.net({nu:1,nv:steps,flip:true,stuff:HOLE,occlusion:0,at:(u,v,out)=>{const c=spot(u,v);f.at(c.x,c.y,.06,out);},bind:(_p,u,v)=>{const c=spot(u,v);return f.weights(c.x,c.y);}});
}
/** One flat wet lock that lies on whatever it is given: `at` takes a way along the surface, a height and a lift, all in the measure of
 * `points`. It grows out of the mass at its root and runs out into a tip, so no lock has an end one could see. */
export function wisp(s:Sculpt,points:readonly (readonly [number,number,number])[],wide:number,o:{at:(x:number,y:number,lift:number,out:THREE.Vector3)=>void;bind:(x:number,y:number,p:THREE.Vector3)=>Weights;steps?:number;tone?:number;thick?:number;seed?:number;stuff?:Stuff}){
 const path=new THREE.CatmullRomCurve3(points.map(q=>new THREE.Vector3(...q)),false,'centripetal'),q=new THREE.Vector3(),t=new THREE.Vector3(),seed=o.seed??0;
 const spot=(u:number,v:number)=>{path.getPoint(v,q);path.getTangent(v,t);const n=1/Math.max(1e-6,Math.hypot(t.x,t.y)),k=u*2-1,w=wide*Math.min(1,.22+v*4.2)*(1-v)**.55*(.75+.5*noise(v*5,seed,1.7));return {x:q.x-t.y*n*k*w,y:q.y+t.x*n*k*w,l:q.z-(o.thick??.35)*wide*k*k};};
 s.net({nu:2,nv:Math.max(3,Math.round((o.steps??5)*(s.detail<.8?.7:1))),exact:true,stuff:o.stuff??HAIR,occlusion:0,at:(u,v,out)=>{const c=spot(u,v);o.at(c.x,c.y,c.l,out);},bind:(p,u,v)=>{const c=spot(u,v);return o.bind(c.x,c.y,p);},shade:(_p,u,v)=>(o.tone??1)*(u===.5?1.15:.40)*(.60+.6*noise(v*6+seed,seed*3.1))*smooth(-.15,.25,v),
  // Wet in places only: one highlight from end to end would make a cable of it.
  blend:[DULL,(_p,u,v)=>smooth(.36,.62,noise(v*7+seed*1.3,seed*2.1+u*1.6,5.2))]});
}
/** A lock laid over a face, x, y and lift in centimetres. It moves with that face, and gives a little where the chin drops. */
export const lock=(s:Sculpt,f:Placed,points:readonly (readonly [number,number,number])[],wide:number,steps=8)=>wisp(s,points.map(([x,y,l])=>[x,y,l+.22] as const),wide,{at:(x,y,l,out)=>{f.at(x,y,l,out);},bind:(x,y)=>f.weights(x,y),steps,stuff:SLICK,seed:points[0][0]*3.3+points[1][0]+f.person.seed});
/** Wet hair parted over a brow and falling to both sides, so that no edge of the paper is ever seen whole. `part` is where it parts, `close` how far it comes in on its left and right, 0 at the edge. */
export function curtain(s:Sculpt,f:Placed,part:number,close:readonly [number,number],most:number){
 const {w,h,seed}=f.person,count=s.detail<.8?most-2:most;
 for(const [k,d] of [[0,1],[1,-1]] as const)for(let i=0;i<count;i++){
  const t=i/(count-1),n=(a:number)=>noise(i*3.7+k*11+seed*5.3,a*1.7,seed)-.5,inner=(1-close[k]*(1-t))*w;
  lock(s,f,[[part+d*(.1+1.6*t),h+3.6-2.6*t,.3],[part*.5+d*(inner*(.40+.30*t)+.8*n(1)),h*(.86-.10*t),.75],[d*(inner*.86+w*.20*t+1.1*n(2)),h*(.36+.16*n(5)),.85+.4*n(9)],[d*(inner*.92+w*.20*t+1.5*n(3)),-h*(.22+.2*n(6)),.85+.5*n(8)],[d*(inner*.74+w*.36*t+2.2*n(4)),-h*(.92+.5*t+.4*n(7)),.4]],.78+.75*n(8)+.30*t,7);
 }
}
