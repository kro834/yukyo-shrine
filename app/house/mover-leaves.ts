import * as THREE from 'three';
import {BLIND,LEAF} from '../mover-motion.ts';
import {composeFinish} from '../material-finish.ts';
import {surfaceTag} from '../surface-tag.ts';
import type {StageId} from '../stage-profile.ts';
/** What the moving joinery looks like: four shapes and four surfaces. Nothing here moves by itself and nothing is
 * photographed: every plank, crack and leaf of gold is worked out where it is seen, so a leaf is as sharp at the tip of the
 * nose as across a court and costs no picture. */

// ---- Colours -----------------------------------------------------------------------------------------------------------
type Skin={/** Frame of the moon doors and how it shines: roughness, metalness. */lacquer:string;shine:readonly [number,number];/** Paper of the night sky, the moon in front and behind. */night:string;moon:string;tarnish:string;
  /** Board of the white gate, what shows where the white is gone, the black gate, and the iron on both. */lime:string;timber:string;char:string;iron:string;/** Blinds: splints, silk bands, cord. */slat:string;silk:string;cord:string};
const OLD:Skin={lacquer:'#1d120e',shine:[.34,0],night:'#0d1524',moon:'#d9a94e',tarnish:'#7f8583',lime:'#c9c4b4',timber:'#5d4c3a',char:'#191613',iron:'#3a342e',slat:'#7c6843',silk:'#1c2a25',cord:'#8e1f16'};
/** One table, as for every other thing that changes its coat from place to place. */
const SKINS:Partial<Record<StageId,Partial<Skin>>>={
  abyss:{lacquer:'#171a19',lime:'#aeb6ad',timber:'#3f4740',moon:'#b99a5c',slat:'#7d7a58',silk:'#1d3a3c'},
  outer:{lacquer:'#241812',timber:'#6a5b49'},
  error:{lacquer:'#1a0d0d',silk:'#3b1012',cord:'#a81614'},
  circus:{lacquer:'#4a1512',moon:'#e0b352',silk:'#5a1a1c',cord:'#c39a3c'},
  orchestra:{lacquer:'#3b3733',shine:[.6,0],night:'#141017',moon:'#c9a55a',lime:'#a9a49a',timber:'#4f4a44',char:'#19171a',slat:'#6d655a',silk:'#3c1218',cord:'#8c7238'},
  parallel:{lacquer:'#5c6467',shine:[.42,.7],night:'#16202b',moon:'#c9c39a',tarnish:'#8c9494',lime:'#c4c7c0',timber:'#7b827f',char:'#1b1e21',iron:'#6d7678',slat:'#a9aea8',silk:'#59615f',cord:'#77807d'},
  mountain:{lacquer:'#3a4244',shine:[.55,.6],night:'#121a22',moon:'#bfa164',lime:'#b9b7ab',timber:'#5b564c',char:'#17181a',iron:'#4a5052',slat:'#7c7462',silk:'#2f3a38',cord:'#6a3a24'},
  ultrareal:{lacquer:'#4a2c19',shine:[.36,0],moon:'#d8b264',lime:'#c6c0b2',timber:'#6b4a2f',char:'#1c1512',iron:'#8a6a35',slat:'#7b5532',silk:'#3a1417',cord:'#b08a45'}};
export const skinOf=(stage:StageId):Skin=>({...OLD,...SKINS[stage]});

// ---- Shapes ------------------------------------------------------------------------------------------------------------
/** What a face is made of. */
export const PART={frame:0,sheet:1,board:2,metal:3} as const;
type P=readonly [number,number,number];
const FRONT=1,BACK=2,LEFT=4,RIGHT=8,UP=16,DOWN=32,FACES=FRONT|BACK,SIDES=LEFT|RIGHT;
/** Collects faces. Every corner carries its place on the face and the size of the face, which is all the surfaces need to
 * wear down an edge or to draw the joint beside it. */
class Shape{
  private position:number[]=[];private normal:number[]=[];private edge:number[]=[];private part:number[]=[];private index:number[]=[];
  get triangles(){return this.index.length/3;}
  quad(points:readonly P[],normal:P,half:readonly [number,number],part:number,seed:number){
    const first=this.position.length/3;points.forEach((p,i)=>{this.position.push(...p);this.normal.push(...normal);this.edge.push((i===0||i===3?-1:1)*half[0],(i<2?-1:1)*half[1],half[0],half[1]);this.part.push(part,seed);});
    this.index.push(first,first+1,first+2,first,first+2,first+3);
  }
  box(x1:number,x2:number,y1:number,y2:number,z1:number,z2:number,part:number,seed:number,faces:number){
    const w=(x2-x1)/2,h=(y2-y1)/2,d=(z2-z1)/2;
    if(faces&FRONT)this.quad([[x1,y1,z2],[x2,y1,z2],[x2,y2,z2],[x1,y2,z2]],[0,0,1],[w,h],part,seed);
    if(faces&BACK)this.quad([[x2,y1,z1],[x1,y1,z1],[x1,y2,z1],[x2,y2,z1]],[0,0,-1],[w,h],part,seed);
    if(faces&RIGHT)this.quad([[x2,y1,z2],[x2,y1,z1],[x2,y2,z1],[x2,y2,z2]],[1,0,0],[d,h],part,seed);
    if(faces&LEFT)this.quad([[x1,y1,z1],[x1,y1,z2],[x1,y2,z2],[x1,y2,z1]],[-1,0,0],[d,h],part,seed);
    if(faces&UP)this.quad([[x1,y2,z2],[x2,y2,z2],[x2,y2,z1],[x1,y2,z1]],[0,1,0],[w,d],part,seed);
    if(faces&DOWN)this.quad([[x1,y1,z1],[x2,y1,z1],[x2,y1,z2],[x1,y1,z2]],[0,-1,0],[w,d],part,seed);
  }
  /** Rings around the z axis through (x,y): radius and height over the leaf, from the outside in. */
  dish(x:number,y:number,sign:1|-1,rings:readonly (readonly [r:number,z:number])[],sides:number,part:number,seed:number){
    const row=(k:number)=>{const [r,z]=rings[k],[a,b]=[rings[Math.max(0,k-1)],rings[Math.min(rings.length-1,k+1)]],dr=a[0]-b[0],dz=b[1]-a[1],l=Math.hypot(dr,dz)||1,first=this.position.length/3;
      for(let i=0;i<sides;i++){const t=i/sides*Math.PI*2,c=Math.cos(t),s=Math.sin(t);this.position.push(x+c*r,y+s*r,sign*z);this.normal.push(c*dz/l,s*dz/l,sign*dr/l);this.edge.push(0,0,9,9);this.part.push(part,seed);}return first;};
    let from=row(0);
    for(let k=1;k<rings.length;k++){const to=row(k),last=rings[k][0]===0;
      for(let i=0;i<sides;i++){const j=(i+1)%sides,face=(a:number,b:number,c:number)=>sign>0?this.index.push(a,b,c):this.index.push(a,c,b);face(from+i,from+j,to+j);if(!last)face(from+i,to+j,to+i);}
      from=to;}
  }
  build(){const g=new THREE.BufferGeometry(),set=(name:string,a:number[],n:number)=>g.setAttribute(name,new THREE.Float32BufferAttribute(a,n));set('position',this.position,3);set('normal',this.normal,3);set('aEdge',this.edge,4);set('aPart',this.part,2);g.setIndex(this.index);return g;}
}
/** A leaf hangs from its lintel by this much and slides on a sill, so neither end is ever seen. */
const TOP=LEAF.height+.03,FOOT=.012,WIDE=LEAF.half,DEEP=LEAF.thick;
/** Place of the ring by which a leaf is pulled; the moon has to stay clear of it. */
export const RING={x:.17,y:1.02,r:.058} as const;
/** A leaf reaches from the middle of the way (x 0) into its pocket. Both leaves of a pair are the same piece, one of them
 * turned round: whatever is painted on it has to be the same on either side. */
export function moonLeaf(mobile=false){
  const s=new Shape(),{frame,sheet,board,metal}=PART,inner=WIDE-.11;
  s.box(0,.05,FOOT,TOP,-DEEP,DEEP,frame,.13,FACES|SIDES);s.box(inner,WIDE,FOOT,TOP,-DEEP,DEEP,frame,.71,FACES|LEFT);
  s.box(.05,inner,2.69,TOP,-DEEP,DEEP,frame,.37,FACES|DOWN);s.box(.05,inner,FOOT,.12,-DEEP,DEEP,frame,.52,FACES|UP);s.box(.05,inner,.60,.67,-DEEP,DEEP,frame,.86,FACES|UP|DOWN);
  s.box(.05,inner,.67,2.69,-.018,.018,sheet,.4,FACES);
  const planks=mobile?1:3;for(let i=0;i<planks;i++){const a=.05+(inner-.05)*i/planks,b=.05+(inner-.05)*(i+1)/planks;s.box(a,b,.12,.60,-.021,.021,board,.2+i*.29,FACES);}
  if(!mobile)for(const sign of [1,-1] as const)s.dish(RING.x,RING.y,sign,[[RING.r,.018],[RING.r-.008,.030],[RING.r-.018,.021],[0,.013]],14,metal,.5);
  return s.build();
}
const PLANKS=[.29,.25,.28,.24,.30] as const;
/** Heights of the ledges across a gate and the distance of the nails on them. */
export const LEDGES=[.40,1.43,2.40] as const;const NAILS=[.17,.50,.83,1.16] as const;
export function gateLeaf(mobile=false){
  const s=new Shape(),{board,metal}=PART;let x=0;
  // The planks are not quite equal in width or thickness: seen along the leaf that is what makes it wood.
  PLANKS.forEach((w,i)=>{const d=DEEP-.001-[0,.005,.002,.006,.001][i];s.box(x,i===PLANKS.length-1?WIDE:x+w,FOOT,TOP,-d,d,board,.07+i*.19,FACES|SIDES);x+=w;});
  for(const y of LEDGES)for(const sign of [1,-1]){const a=sign>0?DEEP-.008:-DEEP-.022,b=a+.030;s.box(.028,WIDE,y-.065,y+.065,a,b,board,y*.4,(sign>0?FRONT:BACK)|LEFT|UP|DOWN);}
  if(!mobile)for(const y of LEDGES)for(const n of NAILS)for(const sign of [1,-1] as const)s.dish(n,y,sign,[[.027,.055],[0,.078]],6,metal,n);
  return s.build();
}
/** Kinds of vertices of a blind; the card bends each in its own way. */
const HANGS=0,ROLLS=1,CORDS=2;
export const SHEET={/** From the head rail down to the hem. */length:BLIND.maxY-BLIND.minY,half:1.315,/** The cords hang where nobody's head is. */cord:.86} as const;
/** `aEdge` of a blind: how far down (0…1), distance from the middle of the sheet, angle round the roll or the cord, kind. */
export function blindSheet(mobile=false){
  const position:number[]=[],normal:number[]=[],bend:number[]=[],index:number[]=[],w=SHEET.half;
  const row=(points:readonly (readonly [x:number,down:number,off:number,round:number,kind:number,nx:number,ny:number,nz:number])[])=>{const first=position.length/3;for(const [x,d,o,r,k,a,b,c] of points){position.push(x,-d*SHEET.length,o);normal.push(a,b,c);bend.push(d,o,r,k);}return first;};
  const strip=(rows:number,at:(i:number)=>number)=>{for(let i=0;i<rows;i++){const a=at(i),b=at(i+1);index.push(a,b,a+1,a+1,b,b+1);}};
  // The sheet, then the strip of silk in front of its head and behind it.
  const rows=mobile?5:11,sheet=Array.from({length:rows+1},(_,i)=>row([[-w,i/rows,0,0,HANGS,0,0,1],[w,i/rows,0,0,HANGS,0,0,1]]));strip(rows,i=>sheet[i]);
  for(const o of [.014,-.014]){const cloth=[0,1,2].map(i=>row([[-w,i*.07,o,0,HANGS,0,0,1],[w,i*.07,o,0,HANGS,0,0,1]]));strip(2,i=>cloth[i]);}
  // The hem is a rod that grows as the sheet winds itself onto it.
  const round=mobile?6:10,tube=Array.from({length:round+1},(_,i)=>{const t=i/round*Math.PI*2;return row([[-w-.02,1,0,t,ROLLS,0,Math.cos(t),Math.sin(t)],[w+.02,1,0,t,ROLLS,0,Math.cos(t),Math.sin(t)]]);});strip(round,i=>tube[i]);
  for(const s of [-1,1]){const cap=Array.from({length:round},(_,i)=>row([[s*(w+.02),1,0,i/round*Math.PI*2,ROLLS,s,0,0]]));for(let i=1;i<round-1;i++)s>0?index.push(cap[0],cap[i],cap[i+1]):index.push(cap[0],cap[i+1],cap[i]);}
  // Red cords with a tassel: straight down to the knot, then the head, the waist and the skirt.
  const sides=mobile?3:4,knot:readonly (readonly [down:number,r:number])[]=mobile?[[0,.006],[.62,.006],[.65,.026],[.74,.020]]:[[0,.006],[.60,.006],[.62,.022],[.645,.012],[.66,.021],[.75,.027]];
  for(const x of [-SHEET.cord,SHEET.cord])for(const o of [.034,-.034]){
    const rings=knot.map(([d,r])=>row(Array.from({length:sides},(_,i)=>{const t=i/sides*Math.PI*2;return [x+Math.cos(t)*r,d,o+Math.sin(t)*r,0,CORDS,Math.cos(t),0,Math.sin(t)] as const;})));
    for(let k=0;k+1<rings.length;k++)for(let i=0;i<sides;i++){const j=(i+1)%sides,a=rings[k],b=rings[k+1];index.push(a+i,a+j,b+i,a+j,b+j,b+i);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));g.setAttribute('aEdge',new THREE.Float32BufferAttribute(bend,4));g.setIndex(index);return g;
}
/** The pane of a plate over a gate, one metre high and wide in its own proportions; an instance scales it. */
export const PLATE={w:.74,h:.34} as const;
export function platePane(){const s=new Shape();s.box(-PLATE.w/2,PLATE.w/2,-PLATE.h/2,PLATE.h/2,0,0,PART.sheet,0,FRONT);return s.build();}

// ---- Surfaces ----------------------------------------------------------------------------------------------------------
const VERTEX=`attribute vec4 aEdge;attribute vec2 aPart;attribute vec4 aLeaf;
varying vec3 vMvAt,vMvX,vMvY;varying vec4 vMvEdge;flat varying vec4 vMvLeaf;flat varying vec2 vMvPart;flat varying vec3 vMvFace;`;
const PLACE=`vMvAt=position;vMvEdge=aEdge;vMvLeaf=aLeaf;vMvPart=aPart;vMvFace=normal;
vMvX=normalize((modelViewMatrix*vec4(instanceMatrix[0].xyz,0.0)).xyz);vMvY=normalize((modelViewMatrix*vec4(instanceMatrix[1].xyz,0.0)).xyz);`;
const FRAGMENT=`#include <common>
varying vec3 vMvAt,vMvX,vMvY;varying vec4 vMvEdge;flat varying vec4 vMvLeaf;flat varying vec2 vMvPart;flat varying vec3 vMvFace;
float mvHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float mvNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mvHash(i),mvHash(i+vec2(1.0,0.0)),f.x),mix(mvHash(i+vec2(0.0,1.0)),mvHash(i+vec2(1.0)),f.x),f.y);}
`;
/** Shared by all four: what a face has to know about itself, and the arris that hands and damp have rounded. */
const BEGIN=`#include <color_fragment>
 float mvRough=.8,mvMetal=0.0,mvSeed=vMvPart.y;vec2 mvBend=vec2(0.0),mvP=abs(vMvFace.x)>.5?vMvAt.zy:abs(vMvFace.y)>.5?vMvAt.xz:vMvAt.xy;vec3 mvGlow=vec3(0.0);
 float mvFoot=max(length(dFdx(vMvAt)),length(dFdy(vMvAt)))+1e-5,mvFine=1.0-smoothstep(.002,.012,mvFoot),mvNear=1.0-smoothstep(.0006,.003,mvFoot);
`;
const ARRIS=` {vec2 gap=max(vMvEdge.zw-abs(vMvEdge.xy),vec2(0.0));float radius=min(.007,.24*min(vMvEdge.z,vMvEdge.w));
  vec2 near=clamp(1.0-gap/radius,0.0,1.0)*(1.0-smoothstep(.5,1.6,mvFoot/radius));if(abs(vMvFace.z)>.5)mvBend+=near*near*sign(vMvEdge.xy)*vec2(sign(vMvFace.z),1.0);
  mvArris=(1.0-smoothstep(0.0,radius*(1.0+2.4*mvNoise(mvP*9.0+mvSeed*17.0)),min(gap.x,gap.y)))*smoothstep(.40,.72,mvNoise(mvP*13.0+mvSeed*31.0))*(1.0-smoothstep(1.0,5.0,mvFoot/radius));}
`;
const MOON=BEGIN+` float mvArris=0.0;
`+ARRIS+` {float turned=vMvLeaf.y,front=vMvFace.z*turned,phase=vMvLeaf.x;vec2 at=vec2(vMvAt.x*turned,vMvAt.y);
  if(vMvPart.x>2.5){float spots=mvNoise(mvP*70.0);diffuseColor.rgb=mvMoon*(.34+.30*spots)*(.35+.65*smoothstep(.012,.030,abs(vMvAt.z)));mvRough=.42+.2*spots;mvMetal=.75;}
  else if(vMvPart.x>.5&&vMvPart.x<1.5){
   // Night paper: clouds of ground silver, a scatter of cut foil, and below them pampas grass that somebody drew in one evening.
   float cloud=mvNoise(at*vec2(1.1,2.6)+phase*9.0)*.62+mvNoise(at*vec2(3.7,8.0)-phase*5.0)*.38,fibre=mvNoise(at*vec2(210.0,26.0))-.5,mist=smoothstep(.50,.80,cloud+.16*(1.0-smoothstep(.0,.5,abs(at.y-1.16-.10*sin(at.x*2.3+phase*7.0)))));
   diffuseColor.rgb=mvNight*(.75+.75*cloud+.35*fibre*mvFine);mvRough=.92;
   vec2 cell=at*46.0,id=floor(cell),f=fract(cell)-.5;float foil=step(1.0-.17*mist,mvHash(id+7.0))*step(max(abs(f.x),abs(f.y)),.16+.24*mvHash(id+3.0));
   vec3 dust=front>0.0?mvMoon:mvTarnish;float strewn=max(foil*mvFine,mist*.12);diffuseColor.rgb=mix(diffuseColor.rgb,dust*(.40+.3*mvHash(id)),strewn);mvMetal=.6*strewn;mvRough-=.4*strewn;
   float grass=0.0;for(int i=0;i<7;i++){float n=float(i),r=mvHash(vec2(n*3.7,phase*41.0+turned)),up=(at.y-.66)/(.55+.75*r);if(up<0.0||up>1.0)continue;
     float stem=turned*(.10+n*.175+.07*r)+(r-.45)*.85*up*up,ear=smoothstep(.62,.74,up)*(1.0-smoothstep(.86,1.0,up)),d=at.x-stem,hair=.5+.5*sin((at.y-abs(d)*2.6)*420.0+r*40.0),wide=.0013+.0150*ear*(.45+.55*mix(.6,hair,mvFine));d=abs(d-.004*ear*(r-.5));grass=max(grass,(1.0-smoothstep(wide*.55,wide+max(mvFoot,.0016),d))*(1.0-.35*ear*(1.0-hair)));}
   diffuseColor.rgb=mix(diffuseColor.rgb,mvTarnish*.42,grass*.62*(1.0-smoothstep(.004,.02,mvFoot)));
  }else if(vMvPart.x>1.5){float grain=mvNoise(vec2(mvP.x*60.0,mvP.y*2.0)+mvSeed*40.0)*.6+mvNoise(vec2(mvP.x*170.0,mvP.y*6.0))*.4,gap=vMvEdge.z-abs(vMvEdge.x);diffuseColor.rgb=mvLacquer*(.75+.9*grain*mvFine+.35*mvSeed);mvRough=mvShine.x+.16;mvMetal=mvShine.y;diffuseColor.rgb*=1.0-.8*(1.0-smoothstep(.002,.002+max(mvFoot,.002),gap));}
  else{float slow=mvNoise(mvP*vec2(3.0,1.3)+mvSeed*23.0),hands=exp(-8.0*abs(vMvAt.y-1.06))*(1.0-smoothstep(.0,.2,vMvAt.x));diffuseColor.rgb=mvLacquer*(.85+.4*slow);mvRough=mvShine.x+.18*slow-.10*hands;mvMetal=mvShine.y;
   // Red undercoat where the black has been rubbed through.
   diffuseColor.rgb=mix(diffuseColor.rgb,mvLacquer*vec3(3.4,1.9,1.6)+vec3(.010,.002,.001),mvArris*.8);}
  // The moon is painted last, across paper and stile alike, so that shut leaves show one whole disc.
  if(abs(vMvFace.z)>.5&&vMvPart.x<1.5){
   vec2 d=(at-vec2(0.0,${1.72.toFixed(2)}))/.34;float r=length(d),soft=max(mvFoot/.34,.004),disc=1.0-smoothstep(1.0-soft,1.0+soft,r);
   if(r<1.12){
    float share=.10+.90*phase,edge=(1.0-2.0*share)*sqrt(max(0.0,1.0-d.y*d.y)),lit=disc*smoothstep(-soft,soft,d.x-edge+.012*(mvNoise(at*90.0)-.5));
    // Leaf metal is laid in squares, but what one sees is the moon: the joints are hairlines, the squares differ by a breath, and
    // where the metal has rubbed off, the loss follows the hands and the damp and never the squares.
    vec2 q=at/.106+vec2(.5,.27),id=floor(q),f=abs(fract(q)-.5);float seam=(1.0-smoothstep(.0,.012+mvFoot/.106,.5-max(f.x,f.y)))*(1.0-smoothstep(.0015,.006,mvFoot)),tilt=mvHash(id+phase*37.0),seas=mvNoise(at*7.0+phase*5.0)*.62+mvNoise(at*19.0-phase*3.0)*.38,rub=mvNoise(at*11.0+phase*11.0)*.50+mvNoise(at*43.0)*.30+mvNoise(at*131.0)*.20,bare=smoothstep(.64,.82,rub);
    // Seas like clouds and a brighter limb: a ball of light, not a disc cut from foil. Behind it the same moon in old silver.
    float body=(1.10-.34*smoothstep(.42,.74,seas)+.10*smoothstep(.4,1.0,r)+.05*(tilt-.5))*(1.0+.10*seam);vec3 metal=front>0.0?mvMoon*body*.92:mvTarnish*mix(vec3(1.0),vec3(.80,.84,.92),seas)*body*.66;
    float keep=lit*(1.0-.45*bare);diffuseColor.rgb=mix(diffuseColor.rgb,metal,keep);mvMetal=mix(mvMetal,front>0.0?.42:.36,keep);mvRough=mix(mvRough,(front>0.0?.44:.54)+.10*seas,keep);mvBend=mix(mvBend,(vec2(tilt,mvHash(id.yx+5.0))-.5)*.035,keep);
    // The dark of the moon: a breath of silver and a hair of metal round it.
    float rest=disc*(1.0-lit);diffuseColor.rgb+=mvTarnish*.020*rest;float line=(1.0-smoothstep(.006,.006+2.0*soft,abs(r-.985)))*(1.0-lit);diffuseColor.rgb=mix(diffuseColor.rgb,metal*.40,line*.45);mvGlow=mvMoon*vec3(1.25,.80,.50)*.075*body*keep*step(0.0,front);
    mvArris*=1.0-disc;
   }
  }
 }
`;
const GATE=BEGIN+` float mvArris=0.0;
`+ARRIS+` {float black=vMvLeaf.x,low=1.0-smoothstep(.0,.75,vMvAt.y);
  if(vMvPart.x>2.5){float rust=mvNoise(vMvAt.xy*90.0+mvSeed*9.0);diffuseColor.rgb=mix(mvIron*(.8+.5*rust),vec3(.085,.034,.016),.45*smoothstep(.45,.8,rust));mvMetal=.7-.5*rust;mvRough=.46+.3*rust;}
  else{
   bool ledge=vMvEdge.w<.1;vec2 p=ledge?mvP.yx:mvP;
   float fibre=mvNoise(vec2(p.x*46.0,p.y*1.6)+mvSeed*50.0)*.55+mvNoise(vec2(p.x*150.0,p.y*5.0)-mvSeed*20.0)*.45,slow=mvNoise(p*vec2(3.0,1.1)+mvSeed*19.0),gap=min(vMvEdge.z-abs(vMvEdge.x),9.0);
   if(black<.5){
    // Lime brushed on by hand, thin over the grain, gone where feet, rain and shoulders have been.
    float brush=mvNoise(vec2(p.x*24.0,p.y*.9)+7.0),worn=smoothstep(.44,.72,fibre*.46+slow*.32+low*.30+mvArris*.5+(ledge?.24:0.0));
    diffuseColor.rgb=mix(mvLime*(.52+.20*brush+.10*mvSeed+.12*slow),mvTimber*(.45+.70*fibre),worn*.90);mvRough=.94-.16*worn;mvBend+=vec2((fibre-.5)*.35*mvNear,0.0);
    for(int i=0;i<4;i++){vec2 nail=vec2(.17+.33*float(i),vMvAt.y>1.43?2.40:vMvAt.y>.40?1.43:.40),d=vMvAt.xy-nail;if(d.y>.0)continue;float run=(1.0-smoothstep(.004,.020,abs(d.x+.006*sin(d.y*31.0))))*exp(d.y*(2.2+3.0*mvHash(nail)));diffuseColor.rgb*=mix(vec3(1.0),vec3(.62,.42,.27),run*.75);}
    diffuseColor.rgb*=1.0-.35*low*mvNoise(vMvAt.xy*3.0);
   }else{
    // Charred cedar: the fire has split the face into scales that shine like a crow, and the splits are blacker than anything.
    vec2 q=vec2(p.x*62.0,p.y*(9.0+6.0*mvSeed))+mvSeed*60.0;q+=1.5*vec2(mvNoise(q*.37),mvNoise(q*.31+9.0));vec2 id=floor(q),f=fract(q);float one=9.0,two=9.0;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(mvHash(id+g),mvHash(id+g+17.0))*.72+.14;float d=length((g+o-f)*vec2(1.0,.85));if(d<one){two=one;one=d;}else if(d<two)two=d;}
    float show=1.0-smoothstep(.0012,.0075,mvFoot),deep=smoothstep(.25,.55,mvNoise(p*vec2(9.0,2.3)+mvSeed*11.0)),crack=(1.0-smoothstep(.02,.11,two-one))*show*(.35+.65*deep),scale=mix(.62,smoothstep(.04,.5,two-one),show),shine=smoothstep(.42,.80,slow*.55+fibre*.45);
    diffuseColor.rgb=mvChar*(.22+.40*scale+.75*shine*fibre+.25*mvSeed);diffuseColor.rgb*=1.0-.8*crack;mvRough=mix(.96,.66,scale*shine)+.2*crack;if(ledge){diffuseColor.rgb=mix(diffuseColor.rgb,mvTimber*(.10+.22*fibre),.75);mvRough=.85;}mvBend+=(f-.5)*vec2(.55,.35)*scale*mvNear;
    // Rubbed corners show the brown under the char.
    diffuseColor.rgb=mix(diffuseColor.rgb,mvTimber*.45,mvArris*.55);
   }
   if(!ledge&&abs(vMvFace.z)>.5)diffuseColor.rgb*=1.0-.90*(1.0-smoothstep(.0022,.0022+max(mvFoot,.0018),gap));
   // Under every ledge lies its shadow.
   if(!ledge)for(int i=0;i<3;i++){float d=(i==0?.335:i==1?1.365:2.335)-vMvAt.y;if(d>0.0)diffuseColor.rgb*=1.0-.42*exp(-d*38.0);}
   else if(abs(vMvFace.z)>.5)for(int i=0;i<4;i++){float d=length(vMvAt.xy-vec2(.17+.33*float(i),vMvAt.y<.9?.40:vMvAt.y<1.9?1.43:2.40));diffuseColor.rgb=mix(diffuseColor.rgb*(1.0-.5*exp(-max(d-.027,0.0)*90.0)),mvIron*.8,1.0-smoothstep(.026,.026+mvFoot,d));}
   // An iron plate with a ring, forged in one heat.
   vec2 k=vMvAt.xy-vec2(${RING.x.toFixed(2)},${RING.y.toFixed(2)});float r=length(k);if(r<.075&&abs(vMvFace.z)>.5){float plate=1.0-smoothstep(.066,.066+mvFoot,r*(1.0+.05*cos(8.0*atan(k.y,k.x)))),ring=1.0-smoothstep(.007,.010,abs(length(k+vec2(0.0,.014))-.036));diffuseColor.rgb=mix(diffuseColor.rgb,mvIron*(.55+.9*ring+.3*mvNoise(k*120.0)),plate);mvMetal=mix(mvMetal,.6,plate);mvRough=mix(mvRough,.5,plate);mvBend=mix(mvBend,ring*k/.036*.5,plate);}
  }
 }
`;
const BLIND_SURFACE=BEGIN+` {float down=-vMvAt.y,kind=vMvEdge.w,side=abs(vMvAt.x),mid=side>.40&&side<.47||side>${(SHEET.half-.075).toFixed(3)}?1.0:0.0;mvSeed=vMvLeaf.z;
  if(kind>1.5){float twist=abs(fract(vMvAt.y*38.0+vMvAt.x*9.0)-.5);diffuseColor.rgb=mvCord*(.65+.7*twist*mvFine);mvRough=.82;}
  else if(abs(vMvEdge.y)>.005||mid>.5){
   // Silk with a crest woven in at every span.
   vec2 q=vec2(abs(vMvEdge.y)>.005?vMvAt.x/.17:.5+(side>1.0?(side-${(SHEET.half-.0375).toFixed(4)}):side-.435)/.17,down/.17),f=(fract(q)-.5)*.17;float r=length(f),leaf=cos(4.0*atan(f.y,f.x))*.006,crest=(1.0-smoothstep(.0012,.0012+max(mvFoot,.001),abs(r-.026-leaf)))+1.0-smoothstep(.008,.008+max(mvFoot,.001),r),weave=mvNoise(vMvAt.xy*vec2(700.0,420.0));
   diffuseColor.rgb=mix(mvSilk*(.75+.5*weave*mvNear+.2*mvSeed),mvMoon*.62,clamp(crest,0.0,1.0)*.8*(1.0-smoothstep(.003,.012,mvFoot)));mvRough=.74;}
  else{
   // Splints as thick as a finger-nail is wide, each from another cane, tied with thread every hand's breadth.
   float n=down/.0085,id=floor(n),f=abs(fract(n)-.5),show=1.0-smoothstep(.0016,.0055,mvFoot),cane=mvHash(vec2(id,mvSeed*91.0)),knot=mvHash(vec2(id,floor(vMvAt.x*2.1+cane*7.0))),dirt=mvNoise(vec2(vMvAt.x*2.0,down*1.7)+mvSeed*13.0);
   diffuseColor.rgb=mvSlat*(.62+.40*dirt)*(1.0+(cane-.5)*.7*show);diffuseColor.rgb*=1.0-.85*smoothstep(.36,.49,f)*show;mvBend.y+=(fract(n)-.5)*1.3*show;mvRough=.58+.2*cane;
   diffuseColor.rgb*=1.0-.5*step(.93,knot)*show;
   float thread=1.0-smoothstep(.0011,.0011+max(mvFoot,.0008),abs(mod(vMvAt.x+.09,.18)-.09));diffuseColor.rgb=mix(diffuseColor.rgb,mvSilk*1.6,thread*.8*(1.0-smoothstep(.002,.008,mvFoot)));
  }
  if(kind>.5&&kind<1.5&&vMvLeaf.x<.02){diffuseColor.rgb=mvLacquer*1.4;mvRough=.4;}
 }
`;
/** White is a lamp; black is a lamp that something stands in front of. */
const PLATE_SURFACE=BEGIN+` {vec2 at=vMvAt.xy;float left=length(at+vec2(.175,0.0))/.118,right=length(at-vec2(.175,0.0))/.118,soft=mvFoot/.118+.012,fibre=mvNoise(at*vec2(240.0,60.0))*.5+mvNoise(at*31.0)*.5;
  diffuseColor.rgb=mvLacquer*(.55+.5*mvNoise(at*vec2(9.0,70.0)));mvRough=.5;
  vec2 rim=vec2(${(PLATE.w/2).toFixed(3)},${(PLATE.h/2).toFixed(3)})-abs(at);float line=1.0-smoothstep(.003,.003+mvFoot,abs(min(rim.x,rim.y)-.020));diffuseColor.rgb=mix(diffuseColor.rgb,mvMoon*.5,line);mvMetal=.6*line;
  float white=1.0-smoothstep(1.0-soft,1.0+soft,left),black=1.0-smoothstep(1.0-soft,1.0+soft,right),ring=1.0-smoothstep(.03,.03+soft,abs(right-1.03));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.17,.135)*(.7+.4*fibre),white);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.004),black);diffuseColor.rgb=mix(diffuseColor.rgb,mvLime*.32,ring*.8);mvRough=mix(mvRough,.95,max(white,black));mvMetal*=1.0-max(white,black);
  vec3 flame=vec3(1.0,.66,.33);mvGlow=flame*vMvLeaf.x*(white*(.72+.38*fibre)*(1.15-.45*left*left)+.10*exp(-max(left-1.0,0.0)*5.0)*(1.0-white));
  float corona=(1.0-black)*exp(-max(right-1.0,0.0)*(5.5+2.0*sin(atan(at.y,at.x-.175)*7.0)));mvGlow+=flame*vMvLeaf.y*(corona*.95+ring*.5);}
`;
const FINISH={rough:'float roughnessFactor=clamp(mvRough,.06,1.0);',metal:'float metalnessFactor=clamp(mvMetal,0.0,1.0);',
  bend:'#include <normal_fragment_maps>\n if(mvBend.x!=0.0||mvBend.y!=0.0)normal=normalize(normal+(vMvX*mvBend.x+vMvY*mvBend.y)*.9);'};
/** Winds, lifts and sways one blind. `aLeaf` is: share rolled up, angle at the head, its own number, sway of the lower half. */
export const HANG=`vec3 mvHang(vec3 at,vec4 bend,vec4 leaf,out vec2 mvLean){
 float whole=${SHEET.length.toFixed(3)},free=whole*(1.0-leaf.x),down=bend.x,off=bend.y;
 if(bend.w>1.5)down*=1.0-.55*leaf.x;
 float along=bend.w>1.5?down*whole:min(down*whole,free),turn=leaf.y*(.80+.20*along/whole)+leaf.w*along/whole;mvLean=vec2(sin(turn),cos(turn));
 if(bend.w>.5&&bend.w<1.5){float r=sqrt(.00032+leaf.x*.0074);along=free+r*.9;off=r*sin(bend.z);along-=r*cos(bend.z);}
 return vec3(at.x,off*mvLean.x-along*mvLean.y,along*mvLean.x+off*mvLean.y);}
`;
type Look='moon'|'gate'|'blind'|'plate';
const SURFACE:Record<Look,string>={moon:MOON,gate:GATE,blind:BLIND_SURFACE,plate:PLATE_SURFACE};
/** One of the four surfaces in the coat of a place. The colours are uniforms: every place shares the shaders. */
export function leafSurface(look:Look,stage:StageId,finish?:(m:THREE.MeshStandardMaterial)=>void){
  const skin=skinOf(stage),blind=look==='blind',m=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:1,metalness:1,side:blind?THREE.DoubleSide:THREE.FrontSide});m.name='mover-'+look;
  const paint={mvLacquer:skin.lacquer,mvNight:skin.night,mvMoon:skin.moon,mvTarnish:skin.tarnish,mvLime:skin.lime,mvTimber:skin.timber,mvChar:skin.char,mvIron:skin.iron,mvSlat:skin.slat,mvSilk:skin.silk,mvCord:skin.cord},used=Object.entries(paint).filter(([k])=>SURFACE[look].includes(k)),shine=new THREE.Vector2(...skin.shine);
  composeFinish(m,'house-mover-v2-'+look,shader=>{
    const put=(text:string,from:string,to:string)=>{if(!text.includes(from))throw new Error('three shader changed: '+from);return text.replace(from,to);};
    for(const [k,c] of used)shader.uniforms[k]={value:new THREE.Color(c)};shader.uniforms.mvShine={value:shine};
    let v=put(shader.vertexShader,'#include <common>','#include <common>\n'+(blind?VERTEX.replace('attribute vec2 aPart;','const vec2 aPart=vec2(0.0);')+'\n'+HANG:VERTEX));
    if(blind)v=put(v,'#include <beginnormal_vertex>','vec2 mvLean;vec3 mvBent=mvHang(position,aEdge,aLeaf,mvLean);vec3 objectNormal=vec3(normal.x,normal.y*mvLean.y+normal.z*mvLean.x,normal.z*mvLean.y-normal.y*mvLean.x);');
    shader.vertexShader=put(v,'#include <begin_vertex>',(blind?'vec3 transformed=mvBent;':'#include <begin_vertex>')+'\n'+PLACE);
    let f=put(shader.fragmentShader,'#include <common>',FRAGMENT+used.map(([k])=>`uniform vec3 ${k};`).join('')+'uniform vec2 mvShine;');
    f=put(f,'#include <color_fragment>',SURFACE[look]);f=put(f,'#include <roughnessmap_fragment>',FINISH.rough);f=put(f,'#include <metalnessmap_fragment>',FINISH.metal);f=put(f,'#include <normal_fragment_maps>',FINISH.bend);
    // The pane of a plate is a lamp; the gold of a moon keeps a breath of light of its own, or it would be brown in the dark.
    if(look==='plate'||look==='moon')f=put(f,'#include <emissivemap_fragment>','totalEmissiveRadiance=mvGlow;');
    shader.fragmentShader=f;
  });
  finish?.(m);if(look==='plate')surfaceTag(m,.7);return m;
}
/** The shadow of a blind has to hang, swing and roll up as the blind does. */
export function blindShadow(){
  const m=new THREE.MeshDepthMaterial({side:THREE.DoubleSide});m.name='mover-blind-shadow';
  m.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aEdge;attribute vec4 aLeaf;\n'+HANG).replace('#include <begin_vertex>','vec2 mvLean;vec3 transformed=mvHang(position,aEdge,aLeaf,mvLean);');};
  m.customProgramCacheKey=()=>'house-mover-blind-shadow-v1';return m;
}
