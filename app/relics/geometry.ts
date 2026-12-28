import * as THREE from 'three';
/** The shapes of everything a visitor can own. Metres, y up, front = +z. One thing is one geometry and one draw. A net never
 * changes its KIND, so the kind reaches the shader unblended. */
export const KIND={plain:0,glass:1,agate:2,gilt:3,bronze:4,paper:5,cover:6,face:7,back:8,bell:9,cord:11} as const;
export type Detail='near'|'mid'|'far';
/** line = hangs in the world; loop = tied, without the long line (pictures, the hand); none = bare (altar, floor). */
export type Tie='line'|'loop'|'none';
export type Coat={color:string;rough:number;metal?:number;kind?:number;ao?:number;fibre?:number;/** 0 lets go of the pixel: upper end of a hanging cord */fade?:number;/** glass and agate: half thickness; gilt: metres along the spine (-1 = no marks); cord: radius */span?:number};
export type V2=readonly [number,number];export type V3=readonly [number,number,number];
const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const girth=(ra:readonly number[],t:number)=>{const n=ra.length-1,f=clamp(t)*n,i=Math.min(n-1,Math.floor(f)),q=f-i,a=ra[Math.max(0,i-1)],b=ra[i],c=ra[i+1],d=ra[Math.min(n,i+2)];return .5*(2*b+(c-a)*q+(2*a-5*b+4*c-d)*q*q+(3*b-a-3*c+d)*q*q*q);};
const P=new THREE.Vector3(),A=new THREE.Vector3(),B=new THREE.Vector3(),C=new THREE.Vector3(),D=new THREE.Vector3(),M=new THREE.Vector3();
/** Length of the hemp line above every knot, in world metres whatever the scale of the thing below it. */
export const CORD={length:.62,gold:.75,scroll:.50,radius:.0034,free:1e3} as const;
/** What a net belongs to. Lying in this order in the index, one set of vertices serves the thing itself, the thing with its
 * tie, and the thing that hangs: each is the same geometry, cut off earlier. */
const BODY=0,KNOT=1,LINE=2;type Part=typeof BODY|typeof KNOT|typeof LINE;
type Grid={nu:number;nv:number;at:(u:number,v:number,out:THREE.Vector3)=>void;coat:Coat|((p:THREE.Vector3,u:number,v:number)=>Coat);closed?:boolean;flip?:boolean;solid?:boolean;uv?:(u:number,v:number,p:THREE.Vector3)=>V2;pierced?:boolean;knot?:number;/** Share of the length between which a swept body may not fold over itself. */unfold?:V2};
/** Colours travel as the square root of their linear light, which keeps the dark ones apart in eight bits. */
const tones=new Map<string,V3>(),toneOf=(name:string)=>{let t=tones.get(name);if(!t){const c=new THREE.Color(name),b=(x:number)=>Math.round(255*Math.sqrt(clamp(x)));tones.set(name,t=[b(c.r),b(c.g),b(c.b)]);}return t;};
const byte=(x:number)=>Math.round(255*clamp(x));
/** Where a body bends tighter than it is thick, the rings swept along its spine cross on the inner side and leave a crumpled
 * seam. Points that run backwards there are drawn out evenly between their neighbours, until the hollow is smooth. */
function unfold(pts:Float32Array,from:number,w:number,nv:number,first:number,end:number){
 const mid=(j:number,out:THREE.Vector3)=>{out.set(0,0,0);for(let i=0;i<w-1;i++)out.add(D.fromArray(pts,from+(j*w+i)*3));return out.divideScalar(w-1);},steps:THREE.Vector3[]=[],marks=new Uint8Array(nv+1);
 for(let j=0;j<nv;j++)steps.push(mid(j+1,new THREE.Vector3()).sub(mid(j,A)));
 for(let i=0;i<w;i++)for(let round=0;round<60;round++){
  marks.fill(0);let folded=false;
  for(let j=first;j<end;j++){A.fromArray(pts,from+(j*w+i)*3);B.fromArray(pts,from+((j+1)*w+i)*3).sub(A);if(B.dot(steps[j])<LEAST_STEP*steps[j].lengthSq()){folded=true;for(let k=Math.max(first,j-1);k<=Math.min(end,j+2);k++)marks[k]=1;}}
  if(!folded)break;
  for(let j=first;j<=end;j++)if(marks[j]){A.fromArray(pts,from+((j-1)*w+i)*3);B.fromArray(pts,from+((j+1)*w+i)*3);C.fromArray(pts,from+(j*w+i)*3).lerp(A.add(B).multiplyScalar(.5),.6).toArray(pts,from+(j*w+i)*3);}
 }
}
/** Share of the spine's own step that every line along a body keeps, however tight the bend. */
const LEAST_STEP=.18;
type Lanes={position:Float32Array<ArrayBuffer>;normal:Float32Array<ArrayBuffer>;uv:Float32Array<ArrayBuffer>;tone:Uint8Array<ArrayBuffer>;trait:Uint8Array<ArrayBuffer>;aux:Float32Array<ArrayBuffer>;index:Uint16Array<ArrayBuffer>|Uint32Array<ArrayBuffer>;ends:[number,number,number]};
export class Relic{
 private readonly nets:{o:Grid;part:Part}[]=[];part:Part=BODY;
 /** String hole: x, y, radius. */hole:V3=[9,9,.001];
 /** Local height of the knot where the hanging line starts, and that line's world length. */knot=0;line=0;
 /** Only noted here; `forge` works the nets out one by one, so that no single step is long. */
 net(o:Grid){this.nets.push({o,part:this.part});}
 private raise(o:Grid,part:Part,at:{vertex:number;index:number},into:Lanes){
  const {nu,nv}=o,w=nu+1,first=at.vertex,from=first*3,{position:pts,normal:nor}=into,size=w*(nv+1)*3;let flip=!!o.flip;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){o.at(o.closed&&i===nu?0:i/nu,j/nv,P);P.toArray(pts,from+(j*w+i)*3);}
  if(o.unfold)unfold(pts,from,w,nv,Math.ceil(o.unfold[0]*nv),Math.floor(o.unfold[1]*nv));
  // Solids find their own outside from the sign of their volume.
  if(o.solid){let vol=0;M.set(0,0,0);for(let i=0;i<size;i+=3)M.add(A.fromArray(pts,from+i));M.divideScalar(size/3);const V=(k:number,t:THREE.Vector3)=>t.fromArray(pts,k).sub(M);for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=from+(j*w+i)*3,b=a+3,c=a+w*3,d=c+3;vol+=V(a,A).dot(V(b,B).cross(V(c,C)))+V(b,A).dot(V(d,B).cross(V(c,C)));}flip=vol<0;}
  const lean=(k:number,q:THREE.Vector3)=>{nor[k]+=q.x;nor[k+1]+=q.y;nor[k+2]+=q.z;};
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=from+(j*w+i)*3,b=a+3,c=a+w*3,d=c+3;A.fromArray(pts,a);B.fromArray(pts,b);C.fromArray(pts,c);D.fromArray(pts,d);D.sub(A);B.sub(C);const q=D.cross(B);if(!flip)q.negate();lean(a,q);lean(b,q);lean(c,q);lean(d,q);}
  if(o.closed)for(let j=0;j<=nv;j++){const a=from+j*w*3,b=a+nu*3;for(let k=0;k<3;k++)nor[a+k]=nor[b+k]=nor[a+k]+nor[b+k];}
  const {tone,trait,aux,uv}=into,h=this.hole;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
   const n=first+j*w+i,k=n*3,f=n*4;P.fromArray(pts,k);A.fromArray(nor,k);if(A.lengthSq()<1e-20)A.set(0,0,1);A.normalize().toArray(nor,k);
   const c=typeof o.coat==='function'?o.coat(P,i/nu,j/nv):o.coat,rgb=toneOf(c.color),at=o.uv?.(i/nu,j/nv,P);
   tone[f]=rgb[0];tone[f+1]=rgb[1];tone[f+2]=rgb[2];tone[f+3]=byte(c.ao??1);trait[f]=byte(c.rough);trait[f+1]=byte(c.metal??0);trait[f+2]=byte(c.fibre??0);trait[f+3]=byte(c.fade??1);
   aux[f]=c.kind??0;aux[f+1]=c.span??.01;aux[f+2]=o.pierced?(P.x-h[0])/h[2]:o.knot??9;aux[f+3]=o.pierced?(P.y-h[1])/h[2]:9;uv[n*2]=at?at[0]:i/nu;uv[n*2+1]=at?at[1]:j/nv;
  }
  const t=into.index;let q=at.index;
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=first+j*w+i,b=a+1,c=a+w,d=c+1;t[q]=a;t[q+1]=flip?c:b;t[q+2]=flip?b:c;t[q+3]=b;t[q+4]=flip?c:d;t[q+5]=flip?d:c;q+=6;}
  at.vertex+=w*(nv+1);at.index=q;into.ends[part]=q;
 }
 /** Works out one net per step. Returns the whole, and how much of the index belongs to the bare thing and to the tied one. */
 *forge():Generator<undefined,{geometry:THREE.BufferGeometry;bare:number;tied:number}>{
  const nets=[BODY,KNOT,LINE].flatMap(part=>this.nets.filter(n=>n.part===part)),n=nets.reduce((s,{o})=>s+(o.nu+1)*(o.nv+1),0),m=nets.reduce((s,{o})=>s+o.nu*o.nv*6,0);
  const into:Lanes={position:new Float32Array(n*3),normal:new Float32Array(n*3),uv:new Float32Array(n*2),tone:new Uint8Array(n*4),trait:new Uint8Array(n*4),aux:new Float32Array(n*4),index:n>65535?new Uint32Array(m):new Uint16Array(m),ends:[0,0,0]},at={vertex:0,index:0};
  for(const {o,part} of nets){this.raise(o,part,at,into);yield;}
  const g=new THREE.BufferGeometry(),[bare,tied]=into.ends;
  for(const [name,size] of [['position',3],['normal',3],['uv',2],['tone',4],['trait',4],['aux',4]] as const)g.setAttribute(name,new THREE.BufferAttribute(into[name],size,name==='tone'||name==='trait'));
  g.setIndex(new THREE.BufferAttribute(into.index,1));g.name='relic';g.userData={knot:this.knot,line:this.line};g.computeBoundingSphere();return {geometry:g,bare,tied:Math.max(bare,tied)};
 }
 geometry(){const work=this.forge();for(;;){const step=work.next();if(step.done)return step.value.geometry;}}
 /** Comma body: a tube swept along a plane spine with round ends. `section` maps the unit circle to the cross-section; its first value points away from the curl. */
 comma(spine:readonly V2[],radii:readonly number[],o:{nu:number;nv:number;flat:number;square?:number;section?:(c:number,s:number,t:number)=>V2;coat:(p:THREE.Vector3,u:number,v:number,s:number)=>Coat;pierced?:boolean;z?:number;caps?:V2;uv?:(u:number,v:number)=>V2}){
  const path=new THREE.CatmullRomCurve3(spine.map(([x,y])=>new THREE.Vector3(x,y,o.z??0)),false,'centripetal'),caps=o.caps??[.14,.10],e=o.square??1,T=new THREE.Vector3(),Q=new THREE.Vector3(),len=path.getLength(),pw=(x:number)=>Math.sign(x)*Math.abs(x)**e;
  const along=(v:number)=>v<caps[0]?0:v>1-caps[1]?1:(v-caps[0])/(1-caps[0]-caps[1]);
  this.net({nu:o.nu,nv:o.nv,closed:true,solid:true,pierced:o.pierced,uv:o.uv,unfold:[caps[0],1-caps[1]],at:(u,v,out)=>{
   let s=1,back=0;const t=along(v);if(v<caps[0]){const q=v/caps[0]*Math.PI/2;s=Math.sin(q);back=-Math.cos(q);}else if(v>1-caps[1]){const q=(1-v)/caps[1]*Math.PI/2;s=Math.sin(q);back=Math.cos(q);}
   path.getPointAt(t,Q);path.getTangentAt(t,T);const r=girth(radii,t),a=u*Math.PI*2,[x,z]=o.section?o.section(Math.cos(a),Math.sin(a),t):[pw(Math.cos(a)),pw(Math.sin(a))];
   out.copy(Q).addScaledVector(T,back*r);out.x+=-T.y*x*r*s;out.y+=T.x*x*r*s;out.z+=z*r*s*o.flat;
  },coat:(p,u,v)=>o.coat(p,u,v,along(v)*len)});
 }
 lathe(profile:readonly V2[],o:{nu:number;nv?:number;coat:Coat|((p:THREE.Vector3,u:number,v:number)=>Coat);at?:V3;axis?:'x'|'y'|'z';uv?:(u:number,v:number,p:THREE.Vector3)=>V2}){
  const n=profile.length-1,[ox,oy,oz]=o.at??[0,0,0],axis=o.axis??'y';
  this.net({nu:o.nu,nv:o.nv??n,closed:true,solid:true,uv:o.uv,coat:o.coat,at:(u,v,out)=>{const f=v*n,i=Math.min(n-1,Math.floor(f)),q=f-i,r=mix(profile[i][0],profile[i+1][0],q),y=mix(profile[i][1],profile[i+1][1],q),a=u*Math.PI*2,x=Math.sin(a)*r,z=Math.cos(a)*r;if(axis==='y')out.set(x+ox,y+oy,z+oz);else if(axis==='x')out.set(y+ox,z+oy,x+oz);else out.set(z+ox,x+oy,y+oz);}});
 }
 /** Twisted cord. The shader keeps it at least 1.44 px wide. `knot` marks a hanging line whose length ignores the object's scale. */
 cord(points:readonly V3[],radius:number,o:{nu?:number;step?:number;strands?:number;color?:string;rough?:number;kind?:number;metal?:number;fade?:boolean;knot?:number}={}){
  const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'centripetal'),len=path.getLength(),lay=radius*7,nv=Math.max(3,Math.round(len/(o.step??radius*1.6))),f=path.computeFrenetFrames(nv,false),spots=f.tangents.map((_,i)=>path.getPointAt(i/nv)),k=o.strands??3,kind=o.kind??KIND.cord,base:Coat={color:o.color??HEMP,rough:o.rough??.95,metal:o.metal,kind,fibre:1,span:kind===KIND.gilt?-1:radius};
  const twist=(u:number,v:number)=>k<2?1:Math.abs(Math.cos((u*Math.PI*2-v*len/lay*Math.PI*2)*k/2));
  this.net({nu:o.nu??7,nv,closed:true,solid:true,knot:kind===KIND.cord?o.knot??CORD.free:9,at:(u,v,out)=>{const i=Math.round(v*nv),a=u*Math.PI*2,r=radius*(.78+.22*twist(u,v));out.copy(spots[i]).addScaledVector(f.normals[i],Math.cos(a)*r).addScaledVector(f.binormals[i],Math.sin(a)*r);},
   coat:(_p,u,v)=>({...base,fade:o.fade?1-smooth(.35,1,v):1,ao:.5+.5*twist(u,v)})});
 }
 /** One folded sheet; both faces are modelled so each is lit from its own side. */
 sheet(nu:number,nv:number,at:(u:number,v:number,out:THREE.Vector3)=>void,front:Coat|((p:THREE.Vector3)=>Coat),back:Coat,uvF?:(u:number,v:number)=>V2,uvB?:(u:number,v:number)=>V2,thick=.0005){
  const q=new THREE.Vector3(),r=new THREE.Vector3(),n=new THREE.Vector3(),side=(s:number)=>(u:number,v:number,out:THREE.Vector3)=>{at(u,v,out);at(Math.min(1,u+.01),v,q);at(Math.max(0,u-.01),v,r);q.sub(r);at(u,Math.min(1,v+.01),n);at(u,Math.max(0,v-.01),r);n.sub(r);q.cross(n).normalize();out.addScaledVector(q,s*thick);};
  this.net({nu,nv,at:side(-1),coat:front,uv:uvF,flip:true});this.net({nu,nv,at:side(1),coat:back,uv:uvB??uvF});
 }
}
// ---------------------------------------------------------------- colours of the hand-made parts
const HEMP='#cdbf9c',MADDER='#5a1e1a',WASHI:Coat={color:'#f3efe2',rough:.94,kind:KIND.paper,fibre:.4};
// ---------------------------------------------------------------- the three beads: one spine each, shared by near, mid, far, icon and picture
type Outline={size:number;span:number;sp:readonly V2[];ra:readonly number[];flat:number};
/** Units: 1 = `size` metres / `span`. The curl opens to the left. */
export const BEAD={
 blue:{size:.174,span:.90,flat:.70,sp:[[-.095,.235],[.045,.262],[.165,.165],[.205,.010],[.155,-.150],[.030,-.245],[-.105,-.262]],ra:[.226,.216,.190,.166,.138,.104,.066]},
 red:{size:.188,span:.94,flat:.62,sp:[[-.150,.300],[-.010,.318],[.118,.285],[.168,.150],[.172,-.020],[.164,-.185],[.105,-.300],[-.020,-.322],[-.150,-.306]],ra:[.150,.154,.150,.143,.138,.134,.126,.114,.096]},
 gold:{size:.34,span:.94,flat:.50,sp:[[-.135,.262],[.010,.290],[.130,.212],[.176,.045],[.146,-.130],[.034,-.258],[-.118,-.296]],ra:[.186,.182,.166,.152,.132,.104,.062]},
} as const satisfies Record<string,Outline>;
const CHILD=.108;
const spline=(sp:readonly V2[])=>{const c=new THREE.CatmullRomCurve3(sp.map(([x,y])=>new THREE.Vector3(x,y,0)),false,'centripetal'),v=new THREE.Vector3();return (t:number,tangent=false):V2=>{if(tangent)c.getTangentAt(t,v);else c.getPointAt(t,v);return [v.x,v.y];};};
/** Children on the parent's back: x, y, heading. One even row; 60 % of each is sunk in the parent. */
export const CHILDREN:readonly V3[]=[.32,.545,.77].map(t=>{const at=spline(BEAD.gold.sp),[x,y]=at(t),[a,b]=at(t,true),out=girth(BEAD.gold.ra,t)-.10*CHILD;return [x-b*out,y+a*out,Math.atan2(a,-b)];});
const NET={blue:{near:[30,44],mid:[18,26],far:[12,16]},red:{near:[32,46],mid:[20,28],far:[14,18]},gold:{near:[34,48],mid:[20,28],far:[14,18]}} as const;
const cordNet=(d:Detail)=>d==='near'?{nu:6,step:.008}:{nu:4,step:.09};
/** 依り緒: a hemp line that comes out of the dark. y = where the object is tied. */
function hang(r:Relic,y:number,d:Detail,tie:Tie,len:number=CORD.length){
 r.knot=y;if(tie==='line'){r.part=LINE;r.line=len;r.cord([[0,y,0],[.0015,y+len*.3,.001],[-.0015,y+len*.7,0],[0,y+len,0]],CORD.radius,{...cordNet(d),fade:true,knot:y});}
 r.part=KNOT;
 if(d==='near')r.cord(Array.from({length:19},(_,i)=>{const t=i/18*6.2832,k=.0027;return [(Math.sin(t)+2*Math.sin(2*t))*k,y+(Math.cos(t)-2*Math.cos(2*t))*k,-Math.sin(3*t)*k*1.3] as V3;}),.0032,{nu:6,step:.0045});
 else r.lathe([[0,-.010],[.0072,-.008],[.0098,0],[.0072,.008],[0,.010]],{nu:5,at:[0,y,0],coat:{color:HEMP,rough:.95,fibre:1,ao:.8}});
 r.part=BODY;
}
/** 紙垂: one strip of washi cut from alternate sides and folded three times. Every panel hangs behind the lower third of the one above. */
function shide(r:Relic,x:number,y:number,z:number,s:number,side:1|-1,d:Detail,/** Turned a quarter, to be seen along the other corridor. */across=false){
 const w=.021*s,h=.029*s,n=d==='near'?2:1;for(let k=0;k<4;k++){const cx=x+side*(k*.50+.5)*w,top=y-k*h*.70,back=k%2?-.0016*s:0,curl=(k===3?.22:.09)*h;
  r.sheet(n,n,(u,v,out)=>{const a=cx+(u-.5)*w+side*.05*w*v,b=z+back+(k%2?-.07:.10)*v*h+curl*v*v+.05*w*(u-.5)*side;out.set(across?b:a,top-v*h+(u-.5)*side*.07*h,across?-a:b);},(p:THREE.Vector3)=>({...WASHI,ao:k?.62+.38*smooth(0,.36,(top-p.y)/h):1}),{...WASHI,ao:.74},()=>[.99,.01],()=>[.99,.01],.0004*s);}
}
function tube(r:Relic,h:V3,half:number,color:string,d:Detail){r.net({nu:d==='near'?16:8,nv:2,closed:true,flip:true,at:(u,v,out)=>out.set(h[0]+Math.cos(u*6.2832)*h[2],h[1]+Math.sin(u*6.2832)*h[2],(v-.5)*1.92*half),coat:(_p,_u,v)=>({color,rough:.45,ao:.25+.75*Math.abs(v-.5)*1.4})});}
/** Two turns of hemp through the string hole, meeting in the knot. */
function loop(r:Relic,h:V3,half:number,top:number,d:Detail){const z=half+.0035,y=top+.030;r.part=KNOT;for(const s of [-1,1])r.cord([[h[0],h[1],0],[h[0],h[1]+.002,s*z*.8],[h[0]*.9,h[1]+.022,s*(z+.0035)],[h[0]*.35,top+.001,s*z*.62],[0,y,0]],.0034,{nu:d==='near'?6:4,step:d==='near'?.007:.03});r.part=BODY;return y;}
/** 青勾玉. 丁子頭, cobalt glass, 17.4 cm, three grooves over the bore. */
export function blueBead(d:Detail,tie:Tie='line',L:number=BEAD.blue.size){
 const r=new Relic(),b=BEAD.blue,k=L/b.span,sp=b.sp.map(([x,y])=>[x*k,y*k] as V2),ra=b.ra.map(x=>x*k),hole:V3=[sp[0][0]+.008*k,sp[0][1]+.030*k,.036*k],[nu,nv]=NET.blue[d];r.hole=hole;
 r.comma(sp,ra,{nu,nv,flat:b.flat,pierced:true,coat:(_p,u,v)=>({color:'#1c5fae',rough:.13,kind:KIND.glass,span:b.flat*girth(ra,clamp((v-.14)/.76))*(.35+.65*Math.abs(Math.sin(u*6.2832)))*(v<.14?Math.sin(v/.14*1.57)*.8+.2:v>.9?Math.sin((1-v)/.1*1.57)*.8+.2:1)})});
 tube(r,hole,ra[0]*b.flat,'#0b2a55',d);if(tie!=='none')hang(r,loop(r,hole,ra[0]*b.flat,sp[0][1]+ra[0],d),d,tie);return r;
}
/** 赤勾玉. コの字形, banded carnelian, 18.8 cm, flat faces with a worn 2 mm edge. */
export function redBead(d:Detail,tie:Tie='line',L:number=BEAD.red.size){
 const r=new Relic(),b=BEAD.red,k=L/b.span,sp=b.sp.map(([x,y])=>[x*k,y*k] as V2),ra=b.ra.map(x=>x*k),hole:V3=[sp[0][0]+.030*k,sp[0][1]+.012*k,.033*k],[nu,nv]=NET.red[d];r.hole=hole;
 r.comma(sp,ra,{nu,nv,flat:b.flat,square:.60,caps:[.09,.07],pierced:true,coat:(_p,u,v)=>({color:'#a5281a',rough:.24,kind:KIND.agate,span:b.flat*girth(ra,clamp((v-.09)/.84))*(.30+.70*Math.min(1,1.35*Math.abs(Math.sin(u*6.2832))))*(v<.09?Math.sin(v/.09*1.57)*.8+.2:v>.93?Math.sin((1-v)/.07*1.57)*.8+.2:1)})});
 tube(r,hole,ra[0]*b.flat,'#3a0c08',d);if(tie!=='none')hang(r,loop(r,hole,ra[0]*b.flat,sp[0][1]+ra[0],d),d,tie);return r;
}
/** Gold section: flat cheeks, a soft ridge where they meet. The raised rim and the punched field are cut by the shader from cos(u). */
const goldSection=(c:number,s:number):V2=>[Math.sign(c)*Math.abs(c)**.80,Math.sign(s)*Math.abs(s)**.62*(1-.12*c*c)];
/** 金勾玉. 子持勾玉, gilt bronze, 34 cm: one parent, three children in an even row on its back. */
export function goldBead(d:Detail,tie:Tie='line',L:number=BEAD.gold.size){
 const r=new Relic(),b=BEAD.gold,k=L/b.span,sp=b.sp.map(([x,y])=>[x*k,y*k] as V2),ra=b.ra.map(x=>x*k),hole:V3=[sp[0][0]-.010*k,sp[0][1]+.020*k,.038*k],[nu,nv]=NET.gold[d];r.hole=hole;
 r.comma(sp,ra,{nu,nv,flat:b.flat,section:goldSection,pierced:true,uv:(u,v)=>[u,girth(ra,clamp((v-.14)/.76))],coat:(_p,_u,_v,s)=>({color:'#d9a440',rough:.42,metal:1,kind:KIND.gilt,span:.02+s})});tube(r,hole,ra[0]*b.flat,'#2b1706',d);
 for(const [x,y,out] of CHILDREN){const c=Math.cos(out),q=Math.sin(out),at=(a:number,e:number):V2=>[(x+(a*c-e*q)*CHILD)*k,(y+(a*q+e*c)*CHILD)*k];
  r.comma(([[-.42,.62],[.10,.58],[.30,.10],[.10,-.44],[-.46,-.78]] as V2[]).map(([a,e])=>at(a,e)),[.44,.44,.37,.27,.15].map(v=>v*CHILD*k),{nu:d==='near'?12:d==='mid'?8:6,nv:d==='near'?18:d==='mid'?12:8,flat:.92,caps:[.2,.16],coat:()=>({color:'#d9a440',rough:.42,metal:1,kind:KIND.gilt,span:-1,ao:.95})});}
 if(tie!=='none'){const y=loop(r,hole,ra[0]*b.flat,sp[0][1]+ra[0],d);hang(r,y,d,tie,CORD.gold);if(tie==='line'){r.part=LINE;for(const s of [-1,1] as const)shide(r,s*.006,y+.150,s*.004,1.45,s,d);}}return r;
}
/** 手鏡. Cast bronze, 22 cm disc, 12.4 cm grip wound with split rattan. */
export function mirror(d:Detail,tie:Tie='line'){
 const r=new Relic(),n=d==='near',R=.110,nu=n?56:22,bronze:Coat={color:'#8f7440',rough:.38,metal:1,kind:KIND.bronze};
 const disc=(z:number,rad:number,flip:boolean,kind:number,bulge:number)=>r.net({nu,nv:n?6:2,closed:true,flip,at:(u,v,out)=>{const a=u*6.2832,q=v*rad;out.set(Math.sin(a)*q,Math.cos(a)*q,z+bulge*(1-(q/rad)**2));},coat:{color:kind===KIND.face?'#c9c4ad':'#8f7440',rough:kind===KIND.face?.08:.42,metal:1,kind},uv:(u,v)=>{const a=u*6.2832;return [.5+Math.sin(a)*v*.5,.5+Math.cos(a)*v*.5];}});
 disc(.0028,R-.0045,false,KIND.face,.0022);disc(-.0010,R-.008,true,KIND.back,-.0004);
 r.lathe([[R-.0045,.0028],[R-.0022,.0042],[R,.0026],[R,-.0044],[R-.0030,-.0062],[R-.0062,-.0056],[R-.0080,-.0010]],{nu,axis:'z',coat:bronze});
 const top=-R+.004,foot=-R-.124,G=.124+.004,wrap=(v:number)=>Math.abs(Math.sin(v*G/.0042*Math.PI));
 const grip=(from:number,to:number,rows:number,wound:boolean)=>r.net({nu:n?14:8,nv:n?rows:Math.max(1,Math.round(rows/5)),closed:true,solid:true,at:(u,q,out)=>{const v=mix(from,to,q),a=u*6.2832,w=.0125+.0022*Math.abs(v-.5)*2,e=wound?.0011*wrap(v):-.0004,end=v>.97?1-(v-.97)/.03*.5:1,c=Math.cos(a),s=Math.sin(a);out.set(Math.sign(c)*Math.abs(c)**.6*(w+e)*end,mix(top,foot,v),Math.sign(s)*Math.abs(s)**.7*(.0044+e)*end-.0008);},coat:wound?(_p,_u,q)=>({color:'#5a3a1f',rough:.55,ao:.45+.55*wrap(mix(from,to,q)),fibre:.5}):bronze});
 grip(0,.10,3,false);grip(.10,.88,40,true);grip(.88,1,4,false);
 r.lathe([[0,0],[.0143,0],[.0148,-.002],[.0143,-.004],[0,-.0045]],{nu:n?16:8,at:[0,foot,-.0008],coat:bronze});
 r.cord(Array.from({length:9},(_,i)=>[Math.sin(i/8*6.283)*.0085,R+.0075+Math.cos(i/8*6.283)*.0085,-.0008] as V3),.0022,{nu:6,step:.004,strands:1,kind:KIND.bronze,color:'#8f7440',rough:.38,metal:1});
 for(const s of [-1,1])r.cord([[0,R+.014,-.001],[s*.006,R+.022,s*.0035],[0,R+.036,0]],.0026,{step:.005,nu:n?6:4});
 tassels(r,0,top-.012,.0068,n);hang(r,R+.036,d,tie);return r;
}
function tassels(r:Relic,x:number,y:number,z:number,n:boolean){for(const s of [-1,1]){r.cord([[x,y,z],[x+s*.012,y-.012,z+.004],[x+s*.017,y-.045,z+.002]],.0020,{color:MADDER,rough:.72,step:n?.004:.02,nu:n?5:3});r.lathe([[0,.004],[.0042,.002],[.0046,-.005],[.0034,-.007],[.0052,-.012],[.0062,-.034],[.0046,-.036],[0,-.034]],{nu:n?9:5,at:[x+s*.017,y-.048,z+.002],coat:(_p,u,v)=>({color:MADDER,rough:.72,fibre:.8,ao:v>.55?.62+.38*Math.abs(Math.sin(u*28)):.9})});}}
/** 鈴. 本坪鈴, 11 cm brass, two shells joined at a flange, one sound slot with round ends. */
export function bell(d:Detail,tie:Tie='line'){
 const r=new Relic(),n=d==='near',R=.055,N=n?26:12,nu=n?52:20,pro=Array.from({length:N+1},(_,i):V2=>{const a=Math.PI*i/N,y=Math.cos(a)*R*.96;return [Math.max(0,Math.sin(a)*R),y>.004?y+.0012:y];});
 r.lathe(pro,{nu,coat:{color:'#d09a38',rough:.30,metal:1,kind:KIND.bell},uv:(u,v)=>[u,v]});
 r.lathe([[R-.002,.0040],[R+.0040,.0032],[R+.0054,0],[R+.0040,-.0032],[R-.002,-.0040]],{nu,coat:{color:'#b8872f',rough:.34,metal:1,kind:KIND.bronze}});
 r.lathe(([[0,.93],[.6,.72],[.93,0],[.6,-.72],[0,-.93]] as V2[]).map(([a,b])=>[a*R,b*R]),{nu:n?20:10,coat:{color:'#060403',rough:1,ao:.05}});
 r.lathe([[0,.018],[.0065,.018],[.0085,.012],[.0062,.004],[.0150,.0012],[.0175,-.002]],{nu:n?16:8,at:[0,R*.96,0],coat:{color:'#b8872f',rough:.36,metal:1,kind:KIND.bronze}});
 if(tie!=='none'){const y=R*.96+.013;r.part=KNOT;for(const s of [-1,1])r.cord([[0,y,0],[s*.0095,y+.004,s*.004],[s*.007,y+.018,s*.002],[0,y+.034,0]],.0030,{step:.005,nu:n?6:4});tassels(r,0,y+.020,.010,n);hang(r,y+.034,d,tie);}
 return r;
}
export const WARD_SHEET={w:.088,h:.270} as const;
/** 御札. 剣先 talisman of thick kozo paper, 8.8 x 27 cm, folded twice. Tie `none` lies almost flat, for the floor. */
export function ward(d:Detail,tie:Tie='line'){
 const r=new Relic(),n=d==='near',{w:W,h:H}=WARD_SHEET,at=(u:number,v:number,out:THREE.Vector3)=>{const tip=.026*(1-Math.abs(u-.5)*2),y=H/2-.026-v*(H-.026)+(1-v)**6*tip;out.set((u-.5)*W,y,(tie==='none'?.35:1)*(-.0042*Math.max(0,1-Math.abs(v-.34)/.16)+.0036*Math.max(0,1-Math.abs(v-.67)/.16)+.040*(v-.5)**2+.0055*Math.sin(u*3.1416)+.012*smooth(.86,1,v)*smooth(.45,1,u)));};
 r.sheet(n?12:4,n?36:12,at,{color:'#e4d8ba',rough:.93,kind:KIND.paper,fibre:1},{color:'#d8cba9',rough:.95,kind:KIND.paper,fibre:1},(u,v)=>[(4+u*248)/1024,1-(4+v*792)/1024],(u,v)=>[(260+(1-u)*120)/1024,1-(4+v*380)/1024]);
 if(tie!=='none'){const y=H/2-.008;r.part=KNOT;r.cord([[0,y-.012,.006],[0,y+.004,.009],[0,y+.030,0]],.0022,{step:.004,nu:n?6:4});r.cord([[0,y-.012,-.001],[0,y+.006,-.004],[0,y+.030,0]],.0022,{step:.004,nu:n?6:4});hang(r,y+.030,d,tie);}
 return r;
}
export type Author=0|1|2;
/** 手記. Handscroll, 24 cm wide, 5.4 cm thick. Cover 0 = 宮司覚書, 1 = ひより日記, 2 = 民俗調査. */
export function scroll(d:Detail,who:Author=0,tie:Tie='line'){
 const r=new Relic(),n=d==='near',R=.027,W=.24,cell=[[512,512],[768,512],[512,768]][who];
 r.net({nu:n?36:14,nv:n?8:2,at:(u,v,out)=>{const a=u*6.2832+.9,q=R+.0011*(1-u);out.set((v-.5)*W,Math.cos(a)*q,Math.sin(a)*q);},coat:{color:'#ffffff',rough:.78,kind:KIND.cover,fibre:.7},uv:(u,v)=>[(cell[0]+4+(u*.72%1)*248)/1024,1-(cell[1]+4+v*248)/1024]});
 for(const s of [-1,1]){const rings=n?6:1;for(let i=0;i<rings;i++){const a=i/rings,b=(i+1)/rings,y=s*(W/2-.0012-.0011*(i%2));r.lathe([[R*(1-a)*.96+.010*a,y],[R*(1-b)*.96+.010*b,y+s*1e-5]],{nu:n?24:10,axis:'x',coat:{color:i%2?'#c9b78e':'#8f7c55',rough:.95,ao:.8}});}
  r.lathe(([[.0085,0],[.0092,.004],[.0150,.0065],[.0165,.011],[.0150,.0155],[.0080,.0175],[0,.018]] as V2[]).map(([q,y])=>[q,s*(W/2-.004+y)]),{nu:n?18:8,axis:'x',coat:{color:['#1a0c08','#7a1c14','#2a2622'][who],rough:.16}});}
 const seam=.9,arc=(rise:number)=>(a:number)=>[Math.cos(a)*(R+rise),Math.sin(a)*(R+rise)];
 r.net({nu:4,nv:2,at:(u,v,out)=>{const [y,z]=arc(.0024+.0014*Math.sin(u*3.14))(seam+(u-.5)*.16);out.set((v-.5)*(W-.002),y,z);},coat:{color:'#6b4a26',rough:.5}});
 r.net({nu:4,nv:6,at:(u,v,out)=>{const [y,z]=arc(.0019)(seam+.42+(u-.5)*.85);out.set(-.082+v*.104,y,z);},coat:{color:'#efe6cd',rough:.93,kind:KIND.paper,fibre:.6},uv:(u,v)=>[(768+who*72+2+(1-u)*60)/1024,1-(768+4+v*248)/1024]});
 r.cord(Array.from({length:55},(_,i)=>{const [y,z]=arc(.0040)(i/54*Math.PI*6.4+seam);return [.052+(i/54-.5)*.022,y,z] as V3;}),.0021,{nu:n?6:3,step:n?.005:.02,color:MADDER,rough:.72});
 for(const s of [-1,1])r.cord([[.052,-R-.002,s*.004],[.054+s*.006,-R-.020,s*.008],[.054+s*.013,-R-.062,s*.004]],.0021,{color:MADDER,rough:.72,step:n?.005:.02,nu:n?6:3});
 const y=R+.105;for(const s of [-1,1]){const x=s*.094;r.cord(Array.from({length:13},(_,i)=>{const [a,b]=arc(.0030)(i/12*6.2832);return [x,a,b] as V3;}),.0026,{step:n?.006:.02,nu:n?6:3});r.cord([[x,R+.002,0],[s*.052,R+.052,0],[0,y,0]],.0026,{step:n?.006:.03,nu:n?6:3});}
 hang(r,y,d,tie,CORD.scroll);return r;
}
/** Everything a capture leaves on the floor except the beads: aubergine wrapper, torn cord, one upright line with double streamers. */
export function bundle(d:Detail='near'){
 const near=d==='near',r=new Relic(),h=(x:number,z:number)=>{const q=Math.hypot(x,z);return .006+.010*Math.max(0,Math.sin(x*21+z*8)*Math.sin(z*17-x*5+1.3))+.028*smooth(.16,.30,q)*Math.max(0,Math.sin(Math.atan2(z,x)*7+q*9))**2;};
 r.sheet(near?26:10,near?26:10,(u,v,out)=>{const x=(u-.5)*.86*(1+.05*Math.sin(v*9)),z=(v-.5)*.86*(1+.04*Math.sin(u*11));out.set(x*.94-z*.30,h(x,z),z*.94+x*.30);},{color:'#5c2a3c',rough:.55,fibre:.6,ao:.7},{color:'#c9c2b4',rough:.7,fibre:.6},undefined,undefined,.0009);
 r.cord([[-.30,.02,.10],[-.15,.03,.24],[.08,.028,.18],[.20,.03,-.02],[.06,.03,-.20],[-.14,.03,-.12],[-.05,.032,.06],[.02,.06,.02],[0,.30,0]],.0045,{step:near?.018:.05,nu:near?6:3});
 r.cord([[0,.28,0],[.004,.7,0],[-.004,1.2,.003],[0,1.75,0]],.005,{step:near?.024:.12,nu:near?6:3,fade:true,knot:.28});r.knot=.28;r.line=1.47;
 // The cloth does not turn towards whoever comes, so one pair of streamers faces each way a corridor can run.
 for(const y of [1.30,.96])for(const s of [-1,1] as const)shide(r,s*.008,y,s*.004,2.6,s,d,y<1);
 return r;
}
// ---------------------------------------------------------------- outlines and the altar
const capsule=(px:number,py:number,ax:number,ay:number,bx:number,by:number,ra:number,rb:number)=>{const dx=bx-ax,dy=by-ay,t=clamp(((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy||1));return Math.hypot(px-ax-dx*t,py-ay-dy*t)-mix(ra,rb,t);};
/** Signed distance to a bead's outline in outline units; negative inside. HUD pips and icons are cut from this. */
export function beadDistance(kind:keyof typeof BEAD,px:number,py:number){
 const o:Outline=BEAD[kind];let best=9;const n=24,at=spline(o.sp);let a=at(0),ra=girth(o.ra,0);
 for(let i=1;i<=n;i++){const b=at(i/n),rb=girth(o.ra,i/n);best=Math.min(best,capsule(px,py,a[0],a[1],b[0],b[1],ra,rb));a=b;ra=rb;}
 if(kind==='gold')for(const [x,y,out] of CHILDREN){const c=Math.cos(out),q=Math.sin(out);best=Math.min(best,capsule(px,py,x+(.05*c-.58*q)*CHILD,y+(.05*q+.58*c)*CHILD,x+(.05*c+.52*q)*CHILD,y+(.05*q-.52*c)*CHILD,.50*CHILD,.30*CHILD));}
 return best;
}
/** 供え玉: what `createGoalMeshes(…,{bead})` asks for: one metre tall, upright, centred, face +z, no cord. `rest` turns its positions back
 * into the metres the shader was written for: rest = position * rest[3] + rest.xyz. */
export function offeredBead(kind:keyof typeof BEAD,d:Detail='mid'){
 const g=({blue:blueBead,red:redBead,gold:goldBead})[kind](d,'none').geometry();g.computeBoundingBox();const c=g.boundingBox!.getCenter(new THREE.Vector3()),h=g.boundingBox!.max.y-g.boundingBox!.min.y;
 g.translate(-c.x,-c.y,-c.z);g.scale(1/h,1/h,1/h);g.computeBoundingSphere();g.name='offered-'+kind;return {geometry:g,rest:[c.x,c.y,c.z,h] as const};
}
export const RELICS={blue:blueBead,red:redBead,gold:goldBead,mirror,bell,ward,scroll0:(d:Detail,tie?:Tie)=>scroll(d,0,tie),scroll1:(d:Detail,tie?:Tie)=>scroll(d,1,tie),scroll2:(d:Detail,tie?:Tie)=>scroll(d,2,tie),bundle:(d:Detail,_tie?:Tie)=>bundle(d)} satisfies Record<string,(d:Detail,tie?:Tie)=>Relic>;
export type RelicName=keyof typeof RELICS;
