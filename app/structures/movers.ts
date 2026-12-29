import * as THREE from 'three';
import {composeFinish} from '../material-finish.ts';
import {seededRandom} from '../seeded-random.ts';
import type {StageId} from '../stage-profile.ts';
import type {Kind,KindId,MoverSpec,Skin,StructurePlan} from './types.ts';

type P3=readonly [number,number,number];
/** What the front (z) of a beam shows. One flat board carries hundreds of drawers, so that a turning library costs no
 * more than its frame. */
export type Look='plain'|'drawers'|'pipes'|'mirror'|'plates'|'pane'|'stream';
/** Outline of a turned piece inside the unit cylinder. */
export type Turned='rod'|'bell'|'barrel'|'ring'|'jewel'|'spool';
/** A moving part. `size` is the box it fills; `at` its middle in metres of the group, `turn` the angles about x, then y,
 * then z. A beam is worked along its longest side, a lathe stands upright until it is turned. */
export type MoverPart=MoverSpec&{at?:P3;turn?:P3;/** instead of the colour of its key */tint?:string;/** roughness, for what is wet or polished */gloss?:number;look?:Look;shape?:Turned};
/** Where a group stands right now: a column-major matrix in local metres of the structure. `out` comes in as identity. */
export type Pose=(placed:number,group:string,out:Float32Array)=>void;
type Sees=(x:number,z:number,floor:number)=>boolean;
export type MoverOptions={
  /** The common light finish of the world. */
  finish?:(material:THREE.MeshStandardMaterial)=>void;mobile?:boolean;
  /** Height of the ground under a structure where it is not level. */
  lift?:(x:number,z:number)=>number};

const LOOKS:readonly Look[]=['plain','drawers','pipes','mirror','plates','pane','stream'];
const MOVERS=0x3d1a77;
/** At most this many parts per world, both draws together. */
export const MOST_PARTS=200;

// ---- Colours ---------------------------------------------------------------------------------------------------------
type Coat=readonly [color:string,roughness:number,metalness:number];
type Palette=Readonly<Record<MoverSpec['key'],Coat>>;
const TIMBER:Palette={wood:['#4c3525',.82,0],red:['#5c2018',.5,0],gold:['#b7934c',.36,.75],steel:['#2f3638',.52,.8]};
/** The build kit swaps finishes per place; movers carry their own colours and have to follow. */
const PALETTES:Record<StageId,Palette>={shrine:TIMBER,error:TIMBER,
  outer:{...TIMBER,wood:['#5b4c3c',.9,0],red:['#5f2d22',.72,0]},
  abyss:{wood:['#3a4038',.8,0],red:['#6b3823',.86,.2],gold:['#80774a',.55,.6],steel:['#3b4742',.62,.6]},
  circus:{wood:['#c3b088',.62,0],red:['#8a2621',.52,0],gold:['#c79a43',.34,.78],steel:['#8f9696',.32,.85]},
  orchestra:{wood:['#33211b',.55,0],red:['#48181d',.6,0],gold:['#b58d45',.34,.8],steel:['#8e918c',.36,.85]},
  mountain:{wood:['#54493d',.9,0],red:['#5f3626',.85,.25],gold:['#6f6b5f',.6,.55],steel:['#3b4244',.6,.7]},
  parallel:{wood:['#b4b6b1',.8,0],red:['#aeb0ab',.8,0],gold:['#bcbeb9',.7,.1],steel:['#9aa09e',.55,.3]},
  ultrareal:{wood:['#3c2518',.42,0],red:['#571c1a',.8,0],gold:['#b38d4c',.28,.88],steel:['#8c918e',.28,.85]}};

// ---- Geometry --------------------------------------------------------------------------------------------------------
type Outline=readonly (readonly [r:number,y:number])[];
/** Radius and height from 0 to 1, from the foot up. */
const OUTLINES:Record<Turned,Outline>={
  rod:[[0,0],[1,0],[1,1],[0,1]],
  bell:[[.80,.02],[1,0],[.985,.05],[.92,.22],[.875,.5],[.85,.72],[.70,.9],[.36,.985],[0,1]],
  barrel:[[0,.03],[.80,.03],[.80,0],[.94,.22],[1,.5],[.94,.78],[.80,1],[0,.97]],
  ring:[[.86,0],[1,0],[1,1],[.86,1],[.86,0]],
  jewel:[[0,0],[.62,0],[.62,.1],[.36,.22],[.86,.42],[1,.6],[.8,.8],[.24,.94],[0,1]],
  spool:[[0,0],[1,0],[1,.16],[.46,.24],[.46,.76],[1,.84],[1,1],[0,1]]};
const SHAPES=Object.keys(OUTLINES) as Turned[];
/** Rows of radius, height and normal. A sharp corner needs two rows, one for each side of it. */
export function outlineRows(points:Outline):number[][]{
  const sides=points.slice(1).map(([r,y],i)=>{const dr=r-points[i][0],dy=y-points[i][1],l=Math.hypot(dr,dy)||1;return [dy/l,-dr/l];}),rows:number[][]=[];
  points.forEach(([r,y],i)=>{
    const before=sides[i-1]??sides[i],after=sides[i]??sides[i-1];
    if(before[0]*after[0]+before[1]*after[1]<.72){rows.push([r,y,...before],[r,y,...after]);return;}
    const x=before[0]+after[0],z=before[1]+after[1],l=Math.hypot(x,z);rows.push([r,y,x/l,z/l]);
  });
  return rows;
}
const PROFILES=SHAPES.map(name=>outlineRows(OUTLINES[name])),ROWS=PROFILES.reduce((n,rows)=>Math.max(n,rows.length),0);
/** All outlines in one table: the card bends the same tube into whichever piece an instance is. */
const profileTable=()=>PROFILES.flatMap(rows=>Array.from({length:ROWS},(_,i)=>{const [r,y,nr,ny]=rows[Math.min(i,rows.length-1)];return new THREE.Vector4(r/2,y-.5,nr,ny);}));

/** A tube of `ROWS` rings, standing there as a plain rod for whoever draws it without the table. */
function turnedGeometry(sides:number){
  const position:number[]=[],normal:number[]=[],row:number[]=[],index:number[]=[],rod=PROFILES[0];
  for(let i=0;i<ROWS;i++){const [r,y,nr,ny]=rod[Math.min(i,rod.length-1)];
    for(let k=0;k<=sides;k++){const a=k/sides*Math.PI*2,c=Math.cos(a),s=Math.sin(a);position.push(c*r/2,y-.5,s*r/2);normal.push(c*nr,ny,s*nr);row.push(i,c,s,a);}}
  for(let i=0;i<ROWS-1;i++)for(let k=0;k<sides;k++){const a=i*(sides+1)+k,b=a+sides+1;index.push(a,b,a+1,b,b+1,a+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));g.setAttribute('aRow',new THREE.Float32BufferAttribute(row,4));g.setIndex(index);return g;
}
function beamGeometry(){const g=new THREE.BoxGeometry(1,1,1);g.deleteAttribute('uv');g.clearGroups();return g;}

// ---- Surface ---------------------------------------------------------------------------------------------------------
const VERTEX=`#include <common>
attribute vec4 aTrim;
varying vec4 vMvAt;varying vec3 vMvA,vMvC;flat varying vec4 vMvTrim;flat varying float vMvFace;`;
const BEAM_VERTEX=`#include <begin_vertex>
{vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)),at=position*size;
 vMvTrim=aTrim;vMvFace=abs(normal.x)>.5?0.0:abs(normal.y)>.5?1.0:2.0;
 vMvAt=vMvFace<.5?vec4(at.yz,size.yz*.5):vMvFace<1.5?vec4(at.xz,size.xz*.5):vec4(at.xy,size.xy*.5);
 vMvA=normalize((modelViewMatrix*vec4(vMvFace<.5?instanceMatrix[1].xyz:instanceMatrix[0].xyz,0.0)).xyz);
 vMvC=normalize((modelViewMatrix*vec4(vMvFace>1.5?instanceMatrix[1].xyz:instanceMatrix[2].xyz,0.0)).xyz);}`;
const TABLE=`attribute vec4 aRow;
uniform vec4 mvShape[${SHAPES.length*ROWS}];`;
const TURNED_PLACE=`vec3 transformed;{vec4 row=mvShape[int(aTrim.z+.5)*${ROWS}+int(aRow.x+.5)];transformed=vec3(aRow.y*row.x,row.y,aRow.z*row.x);}`;
const TURNED_VERTEX=TURNED_PLACE+`
{float wide=length(instanceMatrix[0].xyz),high=length(instanceMatrix[1].xyz);vMvTrim=aTrim;vMvFace=3.0;
 vMvAt=vec4(aRow.w*wide*.5,transformed.y*high,wide,high*.5);vMvA=vec3(0.0);vMvC=normalize((modelViewMatrix*vec4(instanceMatrix[1].xyz,0.0)).xyz);}`;
const TURNED_NORMAL=`vec3 objectNormal;{vec4 row=mvShape[int(aTrim.z+.5)*${ROWS}+int(aRow.x+.5)];objectNormal=vec3(aRow.y*row.z,row.w,aRow.z*row.z);}`;

const FRAGMENT=`#include <common>
uniform float mvClock;
varying vec4 vMvAt;varying vec3 vMvA,vMvC;flat varying vec4 vMvTrim;flat varying float vMvFace;
float mvHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float mvNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mvHash(i),mvHash(i+vec2(1.0,0.0)),f.x),mix(mvHash(i+vec2(0.0,1.0)),mvHash(i+vec2(1.0)),f.x),f.y);}`;
/** Fibre, tarnish and what hands and damp have done to every part. */
const BODY=`#include <color_fragment>
 vec2 mvAt=vMvAt.xy,mvHalf=vMvAt.zw,mvBend=vec2(0.0);float mvRough=vMvTrim.x,mvMetal=vMvTrim.y,mvSeed=fract(vMvTrim.w);
 float mvFoot=max(length(dFdx(mvAt)),length(dFdy(mvAt)))+1e-5,mvFine=1.0-smoothstep(.003,.014,mvFoot);
 {vec2 along=mvHalf.x>mvHalf.y&&vMvFace<2.5?mvAt:mvAt.yx;float seed=mvSeed*61.0,slow=mvNoise(along*vec2(.9,2.3)+seed);
  float fibre=mvNoise(vec2(along.x*1.6+seed,along.y*44.0))*.6+mvNoise(vec2(along.x*7.0-seed,along.y*150.0))*.4;
  diffuseColor.rgb*=.80+.28*slow+.10*mvSeed;
  if(mvMetal<.5){diffuseColor.rgb*=1.0+(fibre-.5)*.55*mvFine;mvRough+=(fibre-.5)*.16*mvFine;}
  else{float spots=mvNoise(along*vec2(2.2,7.0)+seed)*.6+mvNoise(along*37.0)*.4;mvRough+=.14*(spots-.4);diffuseColor.rgb*=.86+.22*spots;}}
`;
const ARRIS=` if(vMvFace<2.5){vec2 gap=max(mvHalf-abs(mvAt),vec2(0.0));float radius=min(.009,.22*min(mvHalf.x,mvHalf.y));
  vec2 near=clamp(1.0-gap/radius,0.0,1.0)*(1.0-smoothstep(.5,1.6,mvFoot/radius));mvBend+=near*near*sign(mvAt);
  float scuff=mvNoise(mvAt*7.0+mvSeed*17.0)*.65+mvNoise(mvAt*33.0)*.35,worn=(1.0-smoothstep(0.0,radius*(1.2+2.6*scuff),min(gap.x,gap.y)))*smoothstep(.36,.7,scuff)*(1.0-smoothstep(1.0,5.0,mvFoot/radius));
  // Lacquer shows the timber beneath it, bare timber and metal only shine where they were touched.
  diffuseColor.rgb=mix(diffuseColor.rgb,vMvTrim.w>=1.0?vec3(.115,.058,.032):diffuseColor.rgb*1.45,worn*.65);mvRough+=vMvTrim.w>=1.0?.14*worn:-.10*worn;}
`;
const FRONTS=` if(vMvTrim.z>5.5&&vMvFace<1.5)discard;// water has no edges
 if(vMvFace>1.5&&vMvFace<2.5&&vMvTrim.z>.5){
  if(vMvTrim.z<1.5){
   // Sutra drawers: a paper slip, a ring, every fourth front gilded, and a few that somebody has taken away.
   vec2 cell=2.0*mvHalf/max(vec2(1.0),floor(2.0*mvHalf/vec2(.168,.128)+.5)),q=(mvAt+mvHalf)/cell,id=floor(q),f=(fract(q)-.5)*cell,gap=cell*.5-abs(f);
   float pick=mvHash(id+floor(mvSeed*911.0)),close=1.0-smoothstep(.003,.010,mvFoot),edge=min(gap.x,gap.y);
   if(pick<.24){diffuseColor.rgb=vec3(.40,.245,.075)*(.55+1.6*pick);mvMetal=.72;mvRough=.40+.2*mvHash(id.yx+3.0);}else diffuseColor.rgb*=.78+.5*mvHash(id+7.0);
   if(pick>.982){diffuseColor.rgb=vec3(.004);mvRough=1.0;mvMetal=0.0;mvBend=vec2(0.0);}
   else if(close>0.0){
    vec2 lip=1.0-smoothstep(vec2(.003),vec2(.010),gap);mvBend+=lip*sign(f)*.8*close;
    float slip=(1.0-smoothstep(.030,.032,abs(f.x)))*(1.0-smoothstep(.017,.019,abs(f.y-.022))),ink=smoothstep(.52,.62,mvNoise(f*vec2(300.0,210.0)+id*13.7))*(1.0-smoothstep(.017,.020,abs(f.x)))*(1.0-smoothstep(.011,.013,abs(f.y-.022)));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.225,.125)*(.7+.5*mvHash(id+1.0))*(1.0-.85*ink),slip*close);mvMetal*=1.0-slip*close;mvRough=mix(mvRough,.95,slip*close);
    vec2 eye=f+vec2(0.0,.026);float ring=1.0-smoothstep(.0018,.0034,abs(length(eye)-.0115)),boss=1.0-smoothstep(.004,.006,length(f+vec2(0.0,.013)));
    float brass=max(ring,boss)*close;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.30,.11),brass);mvMetal=mix(mvMetal,.8,brass);mvRough=mix(mvRough,.34,brass);
   }
   diffuseColor.rgb*=1.0-.88*(1.0-smoothstep(.0022,.0022+max(mvFoot,.0015),edge))*(1.0-smoothstep(.02,.07,mvFoot));
  }else if(vMvTrim.z<2.5){
   // Organ pipes in a rising row, each with its mouth.
   float n=max(1.0,floor(2.0*mvHalf.x/.13+.5)),u=(mvAt.x+mvHalf.x)/(2.0*mvHalf.x)*n,id=floor(u),t=fract(u)*2.0-1.0,mid=abs((id+.5)/n*2.0-1.0),low=mvAt.y+mvHalf.y;
   float top=2.0*mvHalf.y*(.62+.34*mid*mid),mouth=.34+.16*(1.0-mid);
   if(low>top||abs(t)>.95){diffuseColor.rgb=vec3(.006,.004,.004);mvRough=1.0;mvMetal=0.0;}
   else{diffuseColor.rgb=vec3(.36,.35,.31)*(.62+.5*mvNoise(vec2(id*3.1,low*2.2)));mvMetal=.85;mvRough=.34;mvBend.x+=t*1.15;
    float lip=smoothstep(.0,.012,low-mouth)*(1.0-smoothstep(.040,.052,low-mouth))*(1.0-smoothstep(.62,.72,abs(t)));diffuseColor.rgb*=1.0-.97*lip;mvMetal*=1.0-lip;mvBend.y+=.5*(1.0-smoothstep(.0,.05,abs(low-mouth-.08)));}
  }else if(vMvTrim.z<3.5){
   // Old looking-glass in a gilt frame: the silver has gone from the rim inward.
   vec2 gap=mvHalf-abs(mvAt);float rim=min(gap.x,gap.y),haze=mvNoise(mvAt*vec2(2.6,1.1)+mvSeed*31.0),blot=mvNoise(mvAt*9.0+mvSeed*31.0)*.5+mvNoise(mvAt*31.0)*.3+mvNoise(mvAt*83.0)*.2;
   if(rim<.055){diffuseColor.rgb=vec3(.40,.25,.085);mvMetal=.7;mvRough=.4;mvBend+=(gap.x<gap.y?vec2(sign(mvAt.x),0.0):vec2(0.0,sign(mvAt.y)))*(rim/.055*2.0-1.0)*-.7;}
   else{float gone=smoothstep(.60,.90,blot*.75+.58*exp(-(rim-.055)*8.0)),pox=smoothstep(.62,.95,mvNoise(mvAt*29.0+9.0)*.6+mvNoise(mvAt*71.0)*.4)*smoothstep(.55,.85,haze);gone=max(gone,.45*pox);
    // Nothing is reflected here but lamps: silver that were all metal would be a black hole. What it has lost of its shine it has as a grey veil.
    diffuseColor.rgb=mix(vec3(.225,.235,.220)*(.45+.95*haze)*(.62+.38*smoothstep(-1.0,.6,mvAt.y/mvHalf.y)),vec3(.050,.040,.030),gone);mvMetal=mix(.35,.1,gone);mvRough=mix(.16+.16*haze,.8,gone);mvBend=vec2(haze-.5,blot-.5)*.10;}
  }else if(vMvTrim.z<4.5){
   // Riveted plates: seams, two rows of heads, rust that runs down from them.
   vec2 cell=2.0*mvHalf/max(vec2(1.0),floor(2.0*mvHalf/vec2(.72,.92)+.5)),f=(fract((mvAt+mvHalf)/cell)-.5)*cell,gap=cell*.5-abs(f);
   float side=gap.x<gap.y?0.0:1.0;vec2 head=side<.5?vec2(cell.x*.5-abs(f.x)-.045,(fract(f.y/.115)-.5)*.115):vec2((fract(f.x/.115)-.5)*.115,cell.y*.5-abs(f.y)-.045);
   float ball=1.0-smoothstep(.012,.016,length(head)),grit=mvNoise(mvAt*61.0),flake=mvNoise(mvAt*19.0+7.0),below=cell.y*.5-f.y,streak=mvNoise(vec2(mvAt.x*34.0+mvSeed*23.0,mvAt.y*.9))*.7+mvNoise(vec2(mvAt.x*90.0,mvAt.y*2.0))*.3,rust=smoothstep(.40,.86,streak*.55+.42*exp(-below*3.4)+flake*.24+grit*.10-.12);
   diffuseColor.rgb=mix(diffuseColor.rgb*(.75+.4*flake),mix(vec3(.020,.013,.010),vec3(.066,.034,.020),flake*.5+grit*.5),rust*.85);mvMetal*=1.0-.8*rust;mvRough=mix(mvRough,.95,rust);
   mvBend+=ball*mvFine*head/.016*(side<.5?vec2(-sign(f.x),1.0):vec2(1.0,-sign(f.y)))*.9;diffuseColor.rgb*=1.0-.8*(1.0-smoothstep(.003,.003+max(mvFoot,.002),min(gap.x,gap.y)));
  }else if(vMvTrim.z>5.5){
   // Running water: threads that part and close, brighter where they are thin and torn the farther they have fallen.
   float fall=mvAt.y+mvClock*2.6,side=mvAt.x+.02*sin(mvAt.y*5.0+mvClock*3.0),broad=mvNoise(vec2(side*11.0+mvSeed*9.0,fall*.8)),thread=mvNoise(vec2(side*52.0,fall*2.4))*.6+mvNoise(vec2(side*120.0,fall*6.0))*.4;
   float edge=smoothstep(0.0,.10,mvHalf.x-abs(mvAt.x)),fallen=.5-mvAt.y/(2.0*mvHalf.y),body=(broad*.62+thread*.55)*(.55+.45*edge)-.09*fallen;if(body<.45)discard;
   float foam=smoothstep(.62,.86,body+.18*mvNoise(vec2(side*30.0,fall*9.0)));diffuseColor.rgb=mix(vec3(.030,.052,.050),vec3(.19,.235,.23),foam*.8);mvMetal=0.0;mvRough=mix(.10,.42,foam);mvBend=vec2((thread-.5)*2.6,(broad-.5)*.8);
  }else{
   // Plate glass has nothing to draw but its ground rim and the pattern etched at the height of a hand.
   vec2 gap=mvHalf-abs(mvAt);float rim=min(gap.x,gap.y),low=mvAt.y+mvHalf.y;vec2 d=vec2(mvAt.x+mvAt.y,mvAt.x-mvAt.y)/.17;vec2 l=abs(fract(d)-.5);
   bool etched=low>.62&&low<1.02&&(min(l.x,l.y)<.07||low<.65||low>.99);if(rim>.05&&!etched)discard;
   diffuseColor.rgb=vec3(.27,.31,.30);mvMetal=0.0;mvRough=.55;
  }}
`;
const TURNED_FRONT=` if(vMvTrim.z>.5&&vMvTrim.z<1.5){
   // 袈裟襷 and 乳: the bands of a temple bell and its rows of bosses.
   float h=(mvAt.y+mvHalf.y)/(2.0*mvHalf.y),turn=mvAt.x/max(mvHalf.x,.001)/3.14159;vec2 up=vec2(abs(fract(turn*4.0)-.5),0.0);
   float band=(1.0-smoothstep(.006,.010,abs(h-.20)))+(1.0-smoothstep(.006,.010,abs(h-.30)))+(1.0-smoothstep(.006,.010,abs(h-.62)))+step(h,.62)*step(.30,h)*(1.0-smoothstep(.02,.03,up.x));
   vec2 nipple=(fract(vec2(turn*20.0,(h-.64)*22.0))-.5);float boss=step(.64,h)*step(h,.82)*step(.08,up.x)*(1.0-smoothstep(.22,.36,length(nipple)));
   diffuseColor.rgb*=1.0+.45*clamp(band,0.0,1.0)+.35*boss;mvBend.y+=nipple.y*boss*1.6;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.115,.092),.55*smoothstep(.45,.75,mvNoise(vec2(turn*9.0,h*5.0)+mvSeed*9.0)));
 }else if(vMvTrim.z>1.5&&vMvTrim.z<2.5){
   float h=(mvAt.y+mvHalf.y)/(2.0*mvHalf.y),stave=abs(fract(mvAt.x/.11)-.5);diffuseColor.rgb*=1.0-.7*(smoothstep(.46,.5,stave))*mvFine;
   if(abs(h-.16)<.035||abs(h-.84)<.035||abs(h-.36)<.025||abs(h-.64)<.025){diffuseColor.rgb=vec3(.026,.030,.032);mvMetal=.75;mvRough=.5;}
 }
`;
type Part='beam'|'lathe';
function surface(part:Part,table:{value:THREE.Vector4[]},clock:{value:number},finish?:(m:THREE.MeshStandardMaterial)=>void){
  const m=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:1,metalness:1}),lathe=part==='lathe';m.name='structure-'+part;
  composeFinish(m,'mover-v7-'+part,shader=>{
    const put=(text:string,from:string,to:string)=>{if(!text.includes(from))throw new Error('three shader changed: '+from);return text.replace(from,to);};
    let v=put(shader.vertexShader,'#include <common>',VERTEX+(lathe?'\n'+TABLE:''));
    if(lathe){shader.uniforms.mvShape=table;v=put(v,'#include <beginnormal_vertex>',TURNED_NORMAL);}
    shader.vertexShader=put(v,'#include <begin_vertex>',lathe?TURNED_VERTEX:BEAM_VERTEX);
    shader.uniforms.mvClock=clock;let f=put(shader.fragmentShader,'#include <common>',FRAGMENT);
    f=put(f,'#include <color_fragment>',BODY+(lathe?TURNED_FRONT:ARRIS+FRONTS));
    f=put(f,'#include <roughnessmap_fragment>','float roughnessFactor=clamp(mvRough,.06,1.0);');
    f=put(f,'#include <metalnessmap_fragment>','float metalnessFactor=clamp(mvMetal,0.0,1.0);');
    shader.fragmentShader=put(f,'#include <normal_fragment_maps>','#include <normal_fragment_maps>\n if(mvBend.x!=0.0||mvBend.y!=0.0)normal=normalize(normal+(vMvA*mvBend.x+vMvC*mvBend.y)*.95);');
  });
  finish?.(m);return m;
}
/** The shadow pass has materials of its own: it must bend the same tube, and glass throws no shadow. */
function shadowOf(part:Part,table:{value:THREE.Vector4[]}){
  const m=new THREE.MeshDepthMaterial();
  m.onBeforeCompile=shader=>{
    if(part==='lathe')shader.uniforms.mvShape=table;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aTrim;'+(part==='lathe'?'\n'+TABLE:''))
      .replace('#include <begin_vertex>',part==='lathe'?TURNED_PLACE:`vec3 transformed=aTrim.z>${LOOKS.indexOf('pane')-.5}?vec3(0.0):position;`);
  };
  m.customProgramCacheKey=()=>'mover-shadow-v1-'+part;return m;
}

// ---- Parts to instances ------------------------------------------------------------------------------------------------
type Piece={part:Part;matrix:THREE.Matrix4;color:THREE.Color;trim:readonly [number,number,number,number]};
type Group={placed:number;name:string;pieces:Record<Part,Piece[]>;base:THREE.Matrix4;cells:readonly {x:number;z:number}[];x:number;z:number;tall:boolean;
  held:Float32Array;fresh:boolean;shown:boolean;moved:boolean;slot:Record<Part,number>};
const PARTS:readonly Part[]=['beam','lathe'];
/** Mirrored footprints turn every part inside out; both unit shapes are symmetrical, so the part is mirrored back. */
const BACK=new THREE.Matrix4().makeScale(-1,1,1);

/** Every moving part of a plan, grouped, in the order in which the kinds name them. */
export function moverGroups(plan:Pick<StructurePlan,'stage'|'seed'|'placed'>,kinds:readonly Pick<Kind,'id'|'movers'>[],fine:boolean,lift?:MoverOptions['lift']):Group[]{
  const byId=new Map<KindId,Pick<Kind,'id'|'movers'>>(kinds.map(k=>[k.id,k])),palette=PALETTES[plan.stage],groups:Group[]=[];
  for(const p of plan.placed){
    const random=seededRandom(plan.seed^MOVERS^p.index*7919),skin:Skin={stage:plan.stage,fine,random},parts=(byId.get(p.kind)?.movers?.(p,skin)??[]) as readonly MoverPart[];if(!parts.length)continue;
    const o=p.point(0,0),u=p.point(1,0),v=p.point(0,1),ux=u.x-o.x,uz=u.z-o.z,vx=v.x-o.x,vz=v.z-o.z,mirrored=ux*vz-uz*vx<0;
    const base=new THREE.Matrix4().set(ux,0,vx,o.x, 0,1,0,p.level??lift?.(o.x,o.z)??0, uz,0,vz,o.z, 0,0,0,1),own=new Map<string,Group>();
    for(const s of parts){
      let g=own.get(s.group);
      if(!g){g={placed:p.index,name:s.group,pieces:{beam:[],lathe:[]},base,cells:p.cells.map(c=>({x:c.x*4,z:c.z*4})),x:o.x,z:o.z,tall:p.top>4.5,held:new Float32Array(16),fresh:true,shown:false,moved:false,slot:{beam:0,lathe:0}};own.set(s.group,g);groups.push(g);}
      const [color,rough,metal]=palette[s.key],[x,y,z]=s.at??[0,0,0],[a,b,c]=s.turn??[0,0,0];
      const matrix=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(a,b,c,'ZYX')),new THREE.Vector3(...s.size));if(mirrored)matrix.multiply(BACK);
      const face=s.part==='lathe'?SHAPES.indexOf(s.shape??'rod'):LOOKS.indexOf(s.look??'plain');
      g.pieces[s.part].push({part:s.part,matrix,color:new THREE.Color(s.tint??color),trim:[s.gloss??rough,metal,face,random()*.999+(s.key==='red'&&metal<.1?1:0)]});
    }
  }
  return groups;
}

export type Movers={
  /** Once per frame after the sight. `open`: open sky is in view, so crowns above the walls show from afar. `seconds`: the clock by which water runs. */
  update(viewer:{x:number;z:number},range:number,sees:Sees,open?:boolean,seconds?:number):void;
  /** Did a part near this place move in the last update? For the one lamp that throws a shadow. */
  moving(near:(x:number,z:number)=>boolean):boolean;
  /** Shows everything during `draw`, so that the shaders exist before the first machine comes into view. */
  rehearse(draw:()=>void):void;
  readonly parts:number;readonly triangles:number;/** of the last picture */readonly drawn:number;dispose():void};

/** Everything that moves in the structures, in two draws. Groups out of sight take no slot and are not asked where they
 * stand; one matrix per part is written, and only when its group has moved. */
export function createMovers(scene:THREE.Scene,plan:Pick<StructurePlan,'stage'|'seed'|'placed'>,kinds:readonly Pick<Kind,'id'|'movers'>[],pose:Pose,{finish,mobile=false,lift}:MoverOptions={}):Movers{
  const groups=moverGroups(plan,kinds,!mobile,lift),table={value:profileTable()},clock={value:0},total={beam:0,lathe:0};
  for(const g of groups)for(const part of PARTS)total[part]+=g.pieces[part].length;
  const draws=PARTS.map(part=>{
    const geometry=part==='beam'?beamGeometry():turnedGeometry(mobile?8:14),room=Math.max(1,total[part]),trim=new THREE.InstancedBufferAttribute(new Float32Array(room*4),4);geometry.setAttribute('aTrim',trim);
    const mesh=new THREE.InstancedMesh(geometry,surface(part,table,clock,finish),room);mesh.name='structure-'+part+'s';mesh.count=0;mesh.visible=false;mesh.castShadow=mesh.receiveShadow=true;
    // Sight has already chosen; a box around machines all over the house would cull nothing.
    mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.setColorAt(0,new THREE.Color());mesh.userData.mountainTerrain=true;
    const shadow=shadowOf(part,table);mesh.customDepthMaterial=shadow;if(total[part])scene.add(mesh);
    return {part,mesh,trim,shadow,each:geometry.index!.count/3};
  });
  const local=new Float32Array(16),stand=new THREE.Matrix4(),whole=new THREE.Matrix4();let rehearsing=false;
  const inView=(g:Group,viewer:{x:number;z:number},range:number,sees:Sees,open:boolean)=>{
    if(Math.hypot(g.x-viewer.x,g.z-viewer.z)>range)return false;if(open&&g.tall)return true;
    for(let i=0;i<g.cells.length;i++)if(sees(g.cells[i].x,g.cells[i].z,0))return true;return false;
  };
  /** Closes the gaps between the groups in view; colours and surfaces move with them. */
  const settle=()=>{
    for(const d of draws){let n=0;
      for(const g of groups){if(!g.shown)continue;g.slot[d.part]=n;g.fresh=true;for(const piece of g.pieces[d.part]){d.mesh.setColorAt(n,piece.color);d.trim.set(piece.trim,n*4);n++;}}
      d.mesh.count=n;d.mesh.visible=n>0;d.mesh.instanceColor!.needsUpdate=true;d.trim.needsUpdate=true;d.mesh.boundingSphere=null;d.mesh.boundingBox=null;}
  };
  const place=(g:Group)=>{
    local.fill(0);local[0]=local[5]=local[10]=local[15]=1;pose(g.placed,g.name,local);
    let same=!g.fresh;for(let i=0;same&&i<16;i++)same=local[i]===g.held[i];
    g.moved=!same&&!g.fresh;if(same)return;
    g.held.set(local);g.fresh=false;stand.fromArray(local).premultiply(g.base);
    for(const d of draws){const list=g.pieces[d.part],from=g.slot[d.part];if(!list.length)continue;
      for(let i=0;i<list.length;i++)d.mesh.setMatrixAt(from+i,whole.multiplyMatrices(stand,list[i].matrix));
      d.mesh.instanceMatrix.needsUpdate=true;}
  };
  const run=(viewer:{x:number;z:number}|null,range:number,sees:Sees|null,open:boolean)=>{
    let changed=false;for(const g of groups){const shown=!viewer||inView(g,viewer,range,sees!,open);if(shown!==g.shown){g.shown=shown;changed=true;}if(!shown)g.moved=false;}
    if(changed)settle();for(const g of groups)if(g.shown)place(g);
  };
  return {
    update(viewer,range,sees,open=false,seconds=0){clock.value=seconds%600;if(!rehearsing&&groups.length)run(viewer,range,sees,open);},
    moving(near){for(const g of groups)if(g.moved&&near(g.x,g.z))return true;return false;},
    rehearse(draw){rehearsing=true;run(null,0,null,true);try{draw();}finally{rehearsing=false;}},
    parts:total.beam+total.lathe,triangles:draws.reduce((n,d)=>n+total[d.part]*d.each,0),
    get drawn(){return draws.reduce((n,d)=>n+(d.mesh.visible?d.mesh.count*d.each:0),0);},
    dispose(){for(const d of draws){d.mesh.removeFromParent();d.mesh.dispose();d.mesh.geometry.dispose();(d.mesh.material as THREE.Material).dispose();d.shadow.dispose();}},
  };
}
