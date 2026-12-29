import {hotelFront} from '../hotel/front.ts';
import {DIR,buildingAt,key,type Dir} from '../corridor-plans.ts';
import type {Wall} from '../shrine-layout.ts';
import {NY,PY} from '../static-batch.ts';
import type {StageId} from '../stage-profile.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';
import {buildHood,cellUnderDeck,crest,roofedStage,sheets,type HoodEnd,type HoodSkin,type Point} from './bridges.ts';
import {edgeFrame,type EdgeFrame} from './frame.ts';
import {dirOf,insideOf,litPanels,litTransom,plate,FIRST,LIT,type Plate} from './panels.ts';

/** What the outside of a house is made of. `roof` null: the stage has a ceiling over its courts, the wall goes up to it. */
export type FacadeSkin={panel:MaterialKey;dado:MaterialKey;frame:MaterialKey;rail:MaterialKey;foot:MaterialKey;roof:MaterialKey;gable:MaterialKey;soffit:MaterialKey;/** The high wall under the roof of a covered court. */upper:MaterialKey;cornice:MaterialKey;hood:HoodSkin|null;/** Ways to fill a bay, taken in turns along a front. */bays:readonly string[];/** Behind it lies a cave, whose vault rises into the roof. */vault?:boolean};
const TIMBER:FacadeSkin={panel:'plaster',dado:'wood',frame:'dark',rail:'dark',foot:'stone',roof:'tile',gable:'plaster',soffit:'dark',upper:'plaster',cornice:'dark',hood:{top:'wood',under:'wood',rafter:'dark'},bays:['ffw','bbf','ssf','fwf','fbf']};
/** Buildings of a kind that is no wooden house. */
const KINDS:Partial<Record<string,Partial<FacadeSkin>>>={
  shop:{panel:'wood',bays:['ssw','sbs','bws']},yokocho:{panel:'wood',bays:['bbw','sbw','bsb']},
  factory:{panel:'roofMetal',dado:'concrete',frame:'steel',rail:'steel',foot:'concrete',bays:['ggw','gwg']},
  bath:{dado:'tile',foot:'tile',bays:['ffw','fwf']},cistern:{panel:'concrete',dado:'concrete',frame:'concrete',rail:'steel',foot:'concrete',bays:['fff','ffw']}};
const STAGES:Partial<Record<StageId,Partial<FacadeSkin>>>={
  abyss:{foot:'rock',upper:'rock',gable:'dark'},
  orchestra:{panel:'concrete',dado:'parallelVelvet',frame:'stone',rail:'stone',foot:'concrete',upper:'parallelVelvet',cornice:'gold',hood:null,bays:['fff','ffw']},
  circus:{panel:'circusIvoryPaint',dado:'circusPaint',frame:'circusDark',rail:'circusBrass',foot:'circusDark',roof:'circusRed',gable:'circusIvoryPaint',soffit:'circusDark',upper:'circusIvoryPaint',hood:{top:'circusRed',under:'circusIvoryPaint',rafter:'circusDark'},bays:['ccc','ccw']},
  ultrareal:{panel:'concrete',dado:'stone',frame:'hotelPorcelain',rail:'hotelPorcelain',foot:'stone',upper:'concrete',cornice:'hotelPorcelain',hood:null,bays:['hhn','hnh']}};
export const facadeSkin=(stage:StageId,kind:string|undefined):FacadeSkin=>({...TIMBER,...stage==='orchestra'||stage==='circus'||stage==='ultrareal'?undefined:KINDS[kind??''],...STAGES[stage],...kind==='cave'?{vault:true}:undefined});

/** How a front goes on at one end. `out`: round a corner of its own house; `in`: into a corner of the court; `on`: straight; `end`: against something else. */
export type Turn='out'|'in'|'on'|'end';
export type End={turn:Turn;/** The next roof lies as high as this one. */same:boolean;/** The next one is higher and hides the end of this. */under:boolean;/** The next side is a rail or a lattice, whose hood knows nothing of ours. */rail:boolean;/** Somebody can walk past this corner: nothing may step out there. */way?:boolean};
/** One bay of a house as the garden sees it. Heights count from `level`, the floor of the house. */
export type Front={
  f:EdgeFrame;level:number;/** Metres from the floor down to the ground of the garden, and to the lowest edge of a floor that climbs. */drop:number;low:number;/** Eaves. */top:number;/** Underside of what hangs over the court, or null under the night. */lid:number|null;
  ends:readonly [End,End];skin:FacadeSkin;/** `full`: up to the ridge; `eave`: a gallery roof already covers the cell; `coping`: a wall under the open sky. */roof:'full'|'eave'|'coping'|null;
  /** No room for eaves beside a deck. */tight:boolean;hood:boolean;lit:'first'|'lit'|null;bay:string;/** The house behind it has an inside. */house:boolean};

const UP:Point=[0,1,0],DOWN:Point=[0,-1,0];
/** The face that looks into the garden, a finger before the shared posts of the walls inside, which come out to 2.18. */
export const FACE=2.19;
const EAVE=.08,RIDGE=1.47,OVER=.35,HOOD={root:3.45,reach:.9,drop:.7},CORNER=4-FACE;

/** Where a front has its end posts: the one round an outer corner covers both sides, in an inner corner the other wall stands before it. */
const postAt=(e:End,s:number)=>s*(e.turn==='in'?CORNER-.07:e.turn==='out'?1.97:1.93);
/** Panels run to the middle of the shared post, round an outer corner up to the face of the other side. That face is plaster or boards and lies
 * up to eight millimetres before the plane: whoever stops at the plane leaves a crack, and the lamp behind it draws a white hair from the eaves
 * to the water. */
const REACH=FACE+.008,spanOf=([l,r]:Front['ends'])=>{const a=l.turn==='out'?-REACH:-2,b=r.turn==='out'?REACH:2;return {t:(a+b)/2,w:b-a};};

export function buildFront(kit:Kit,o:Front){
  const p=plate(o.f,FACE,true);
  buildFoot(kit,o);kit.level(o.level);
  buildFrame(p,o);
  if(o.hood)hood(kit,o);
  if(o.lid!==null)upperWall(p,o,o.lid);
  if(o.roof==='coping')coping(kit,o);else if(o.roof)roof(kit,o,o.roof);
}
/** Stone from the ground of the garden up to the floor; a high one steps outwards on its way down like masonry. */
export function buildFoot(kit:Kit,{f,level,drop,low,ends,skin}:Pick<Front,'f'|'level'|'drop'|'low'|'ends'|'skin'>){
  const high=drop-low;if(high<.02)return;kit.level(level-drop);
  const courses=Math.max(1,Math.ceil((high-.5)/1.15)),step=(high+.3)/courses,a=ends[0].turn==='out',b=ends[1].turn==='out';
  // Two feet of one house meet in the line of the corner; only against something else does the end of a stone show.
  const shows=(e:End)=>e.turn==='out'&&(e.rail||!!e.way||!e.same||low>.02);
  for(let i=0;i<courses;i++){
    // The top course carries the sill; each lower one stands a hand further out.
    const u=FACE+.06+(courses-1-i)*.07,y0=-.3+i*step,l=a?ends[0].way?FACE-2:u-2:0,r=b?ends[1].way?FACE-2:u-2:0;
    f.box((r-l)/2,y0+step/2,u-.15,4+l+r,step,.3,skin.foot,f.OUT|PY|(shows(ends[0])?f.LEFT:0)|(shows(ends[1])?f.RIGHT:0));
  }
}
/** How far a post stands before the plaster: the rails between the posts lie at .055 and .06, and no two members may share a plane. */
const PROUD=.065;
/** Posts, rails and what fills them. */
function buildFrame(p:Plate,o:Front){
  const {kit,SIDES,f}=p,{skin,top,low,ends,bay}=o,{mobile}=kit,{t,w}=spanOf(ends),wall=Math.min(top,o.hood?HOOD.root:top),variation=f.cx*3+f.cz*5+f.dir;
  for(const [e,s] of [[ends[0],-1],[ends[1],1]] as const){
    // One post serves both sides of an outer corner: the side whose right end it is brings it.
    if(e.turn==='out'&&s<0&&!e.rail)continue;
    // Two bays of one front share a post as well.
    const shared=e.turn==='on'&&e.same&&!e.rail&&low<.02;if(shared&&s<0)continue;const width=e.turn==='out'?.5:shared?.26:.14;
    p.bar(e.turn==='out'?s*(FACE+.05-.25):shared?s*2:postAt(e,s),(top-low)/2,PROUD,width,top+low,skin.frame,e.turn==='out'?s>0?f.LEFT:f.RIGHT:mobile?0:SIDES);
    if(e.turn==='out')f.box(s*(FACE+.05-.02),(top-low)/2,FACE+PROUD-.25,.04,top+low,.5,skin.frame,s>0?f.RIGHT:f.LEFT);
  }
  if(low>.02)p.bar(t,-low/2,.02,w,low,skin.dado);
  p.bar(t,.08,.075,w,.16,skin.rail,PY);
  if(o.lit){
    p.bar(t,wall/2,.004,w,wall,skin.panel);const shape=o.lit==='first'?FIRST:{...LIT,frame:skin.frame};litPanels(p,shape);
    if(!mobile)p.boards(0,.02,3.7,.16,shape.sill-.09,.53,variation,skin.dado);
    if(o.lit==='first')litTransom(p,2.45,2.85,3.5);
  }else fill(p,bay,t,w,wall,skin,variation);
  p.bar(t,wall-.1,.07,w,.2,skin.rail,NY);
  if(top>wall+.3)gallery(p,o,wall);
  else if(top>wall+.01)p.bar(t,(top+wall)/2,.01,w,top-wall,skin.panel);

}
/** The filling of one bay by its letter: framed plaster, boards, shutters, a barred window, tin, painted canvas boards. */
function fill(p:Plate,bay:string,t:number,w:number,top:number,skin:FacadeSkin,variation:number){
  const {kit:{mobile},SIDES}=p,{panel,dado,frame,rail}=skin;
  if(bay==='h'||bay==='n'){hotelFront(p,bay,t,w,top,variation);return;}
  if(bay==='c'){
    // Wagon boards in turns of two colours.
    const n=mobile?4:8;for(let i=0;i<n;i++)p.bar(t-w/2+(i+.5)*w/n,(top+.16)/2,.01,w/n,top-.16,i%2?panel:dado);p.bar(t,1.1,.045,w,.09,rail,PY);return;
  }
  if(bay==='b'||bay==='g'){
    const high=bay==='g'?top:Math.min(2.3,top);
    if(bay==='g'){p.bar(t,(top+1.02)/2,.01,w,top-1.02,panel);p.bar(t,.55,.03,w,1.02,dado);if(!mobile)for(let i=-4;i<=4;i++)p.bar(i*.44,(top+1.02)/2,.035,.05,top-1.02,panel);p.bar(t,1.1,.06,w,.1,rail,PY);return;}
    if(mobile)p.bar(t,(high+.16)/2,.01,w,high-.16,'wood');else p.boards(t,.01,w,.16,high,.5,variation);
    if(top>high)p.bar(t,(top+high)/2,.008,w,top-high,panel);p.bar(t,high,.06,w,.12,rail,NY);
    if(!mobile)for(const s of [-1,0,1])p.bar(s*1.0,high/2+.08,.035,.045,high-.16,frame);
    return;
  }
  p.bar(t,(top+1.02)/2,.008,w,top-1.02,panel);
  if(bay==='s'){
    // 雨戸: shutters that have been closed for a long time, one of them not quite.
    const gap=variation%3===0?.07:0;p.bar(0,1.2,.004,3.7,2.1,'black');
    for(const [i,x] of [-1.2,0,1.2].entries())p.bar(x+(i===1?gap/2:0),1.2,.03,1.2-(i===1?gap:0),2.08,'wood');
    if(!mobile)for(const y of [.55,1.2,1.85])p.bar(0,y,.045,3.6,.05,frame,NY);
    p.bar(t,2.3,.085,w,.12,rail,NY);return;
  }
  if(mobile)p.bar(t,.59,.02,w,.86,dado);else p.boards(t,.02,w,.16,1.02,.5,variation,dado);
  p.bar(t,1.1,.055,w,.12,rail,PY);
  if(bay==='w'){
    // 連子窓: a barred window with nothing behind it but the dark.
    p.bar(0,1.75,.012,1.9,.86,'black');const n=mobile?5:7;for(let i=0;i<n;i++)p.bar(-.95+(i+.5)*1.9/n,1.75,.04,.05,.86,frame);
    for(const y of [1.28,2.22])p.bar(0,y,.06,2.1,.08,frame,y<2?PY:NY);for(const s of [-1,1])p.bar(s*1.0,1.75,.06,.1,.86,frame,mobile?0:SIDES);
  }else if(!mobile)p.bar(0,1.72,.04,.11,1.12,frame,SIDES);
  if(top>2.5)p.bar(t,2.36,.055,w,.12,rail,NY);
}
/** Where a structure opens the far side of a garden, somebody walks past the end of what stands there: it is closed from the ground up to its gable. */
export function buildEnd(kit:Kit,{f:own,level,drop,top,lid,skin}:Front,s:-1|1){
  const f=edgeFrame(kit,own.cx,own.cz,dirOf((-own.dz||0)*s,own.dx*s)),p=plate(f,2,true),w=2+FACE,t=-s*(FACE-2)/2,high=lid??top+EAVE;kit.level(level);
  p.bar(t,(high-drop)/2,.004,w,high+drop,skin.panel);p.bar(t,(.95-drop)/2,.05,w,.95+drop,skin.dado,PY);p.bar(t,top-.1,.055,w,.2,skin.rail,NY);
  for(const u of [-1.93,0,FACE-.07])p.bar(-s*u,(top-drop)/2,PROUD,.14,top+drop,skin.frame,kit.mobile?0:p.SIDES);
}
/** What a high hall shows over its hood: plaster between short posts, and a belt every two metres. */
function gallery(p:Plate,{skin,top,ends}:Front,from:number){
  const {t,w}=spanOf(ends),{mobile}=p.kit;p.bar(t,(from+top)/2,.008,w,top-from,skin.panel);
  const high=top-from,belts=Math.max(1,Math.round(high/2.1));
  for(let i=1;i<=belts;i++)p.bar(t,from+high*i/belts-(i===belts?.1:0),.06,w,.18,skin.rail,NY);
  if(!mobile&&high>.8)for(const s of [-.67,.67])p.bar(s,(from+top)/2,.04,.1,high,skin.frame);
}
/** From the eaves of a house in a covered court up to what hangs over it. */
function upperWall(p:Plate,{skin,top,ends}:Front,lid:number){
  if(lid-top<.04)return;const {t,w}=spanOf(ends),high=lid-top,belts=Math.floor(high/2.4),{mobile}=p.kit;
  p.bar(t,(top+lid)/2,.006,w,high,skin.upper);p.bar(t,top+.04,.12,w,.12,skin.cornice,PY|NY);
  for(let i=1;i<=belts;i++)p.bar(t,top+i*2.4,.05,w,.09,skin.cornice,NY);
  if(!mobile&&high>1.2)for(const s of [-1,1])p.bar(s*1.93,(top+lid)/2,.042,.14,high,skin.frame,p.SIDES);
}
function hood(kit:Kit,{f,ends,skin}:Front){
  if(!skin.hood)return;const {root,reach,drop}=HOOD;
  const end=(e:End):HoodEnd=>({lip:!e.same?0:e.turn==='out'?reach:e.turn==='in'?-reach:0,closed:!e.same||e.turn==='end'});
  buildHood(kit,f,root,reach,drop,end(ends[0]),end(ends[1]),skin.hood);
  // A rail round the corner ends its hood square: the missing half of the hip is ours.
  const out=sheets(kit),P=(t:number,y:number,u:number):Point=>{const [x,z]=f.point(t,u);return [x,y,z];};
  for(const [e,s] of [[ends[0],-1],[ends[1],1]] as const)if(e.turn==='out'&&e.rail&&e.same){
    const lip=root-drop,far=2+reach,side:Point=[(-f.dz||0)*s,0,f.dx*s];
    out.face(skin.hood.top,[P(s*2,root,2),P(s*far,lip,far),P(s*far,lip,2)],UP);out.face(skin.hood.under,[P(s*2,root-.035,2),P(s*far,lip-.035,far),P(s*far,lip-.035,2)],DOWN);
    out.face(skin.hood.rafter,[P(s*far,lip-.05,far),P(s*far,lip+.05,far),P(s*far,lip+.05,2),P(s*far,lip-.05,2)],side);
  }
  out.done();
}
/** The main roof seen from the court: one slope from the eaves to the ridge over the middle of the cell behind, cut to meet its neighbours in hips and valleys. */
function roof(kit:Kit,{f,top,ends,skin,tight}:Front,mode:'full'|'eave'){
  const out=sheets(kit),over=tight?0:OVER,far=2+Math.max(over,.2),base=top+EAVE,P=(t:number,y:number,u:number):Point=>{const [x,z]=f.point(t,u);return [x,y,z];};
  const look:Point=[f.dx,0,f.dz],along:Point=[-f.dz||0,0,f.dx];
  // A gallery roof comes down to the wall; ours only carries it on over the edge.
  const foot=mode==='eave'?base-(far-2)*RIDGE/2:base,y=(u:number)=>mode==='eave'?base-(u-2)*RIDGE/2:base+RIDGE*(far-u)/far,back=mode==='eave'?2:0;
  const end=(e:End,s:number):readonly [lip:number,ridge:number]=>!e.same||tight?[s*2,s*2]:e.turn==='out'?[s*far,s*(mode==='eave'?2:0)]:e.turn==='in'?mode==='eave'?[s*2,s*2]:[s*(4-far),s*3.94]:[s*2,s*2];
  const [l0,l1]=end(ends[0],-1),[r0,r1]=end(ends[1],1),slope=[P(l0,foot,far),P(r0,foot,far),P(r1,y(back),back)];if(r1-l1>.01)slope.push(P(l1,y(back),back));
  out.face(skin.roof,slope,UP);
  out.face(skin.soffit,[P(l0,foot-.02,far),P(r0,foot-.02,far),P(r0,foot-.02,FACE),P(l0,foot-.02,FACE)],DOWN,along);
  out.face(skin.soffit,[P(l0,foot-.1,far),P(r0,foot-.1,far),P(r0,foot+.03,far),P(l0,foot+.03,far)],look,along);
  // The wall goes on behind the eaves until it meets the slope.
  out.face(skin.panel,[P(-2,top-.01,FACE),P(2,top-.01,FACE),P(2,y(FACE),FACE),P(-2,y(FACE),FACE)],look);
  // The gable goes down on the far side as well: half of one would stand against the sky like a fin.
  for(const [e,s] of [[ends[0],-1],[ends[1],1]] as const)if(!e.same&&!e.under||e.turn==='end'||tight&&e.turn!=='on')if(mode==='full'){
    const side:Point=[along[0]*s,0,along[2]*s];if(!skin.vault){out.face(skin.gable,[P(s*2,foot,far),P(s*2,y(0),0),P(s*2,y(2),-2),P(s*2,foot,-2)],side);continue;}
    // Over a cave its lower edge is an arch: a straight one would hang through the vault as a dark wedge.
    const line=[[far,foot,2,foot],[1,y(1),1,foot+.62],[0,y(0),0,foot+.80],[-1,y(1),-1,foot+.62],[-2,y(2),-2,foot]] as const;
    for(let i=0;i<4;i++){const [a,b]=[line[i],line[i+1]];out.face(skin.gable,[P(s*2,a[1],a[0]),P(s*2,b[1],b[0]),P(s*2,b[3],b[2]),P(s*2,a[3],a[2])],side);}
  }
  if(mode==='full'&&!kit.mobile&&r1-l1>1){
    const W=.11,crest=y(0),a=Math.max(-2,l1),b=Math.min(2,r1);
    out.face(skin.roof,[P(a,crest-.08,W),P(b,crest-.08,W),P(b,crest+.13,W),P(a,crest+.13,W)],look);out.face(skin.roof,[P(a,crest+.13,W),P(b,crest+.13,W),P(b,crest+.13,-W),P(a,crest+.13,-W)],UP);
  }
  out.done();
}
/** A little roof of its own over a wall that stands under the open sky. */
function coping(kit:Kit,{f,top,ends,skin}:Pick<Front,'f'|'top'|'ends'|'skin'>){
  const out=sheets(kit),crest=top+.42,P=(t:number,y:number,u:number):Point=>{const [x,z]=f.point(t,u);return [x,y,z];},along:Point=[-f.dz||0,0,f.dx];
  // Where two of these cross at a corner their undersides would lie in one plane.
  const sill=top-.05-(f.dx?.008:0);
  for(const w of [1,-1]){
    const u=2+w*.55,tip=(e:End,s:number)=>s*(e.turn==='out'&&e.same?2+w*.55:e.turn==='in'&&e.same?2-w*.55:2),a=tip(ends[0],-1),b=tip(ends[1],1),look:Point=[f.dx*w,0,f.dz*w];
    out.face(skin.roof,[P(a,top,u),P(b,top,u),P(2,crest,2),P(-2,crest,2)],UP);
    out.face(skin.soffit,[P(a,top-.09,u),P(b,top-.09,u),P(b,top+.03,u),P(a,top+.03,u)],look,along);
    out.face(skin.soffit,[P(a,sill,u),P(b,sill,u),P(2,sill,2),P(-2,sill,2)],DOWN,along);
  }
  for(const [e,s] of [[ends[0],-1],[ends[1],1]] as const)if(!e.same||e.turn==='end')out.face(skin.gable,[P(s*2,top-.05,1.45),P(s*2,crest,2),P(s*2,top-.05,2.55)],[along[0]*s,0,along[2]*s]);
  out.done();
}
/** 築地塀: the earthen wall round open country, with the five pale lines of a temple of rank. Its inner face and its roof come from `fieldWall`; this is the face towards a garden. */
export function buildPrecinctFront(kit:Kit,o:Front,rocky:boolean){
  const {f,top,low,skin}=o;buildFoot(kit,o);kit.level(o.level);
  const p=plate(f,FACE,true),{t,w}=spanOf(o.ends);earthFace(p,t,w,low,top,rocky,skin.rail);if(o.lid!==null)upperWall(p,o,o.lid);
}
function earthFace(p:Plate,t:number,w:number,low:number,top:number,rocky:boolean,rail:MaterialKey){
  p.bar(t,(top-low)/2,.004,w,top+low,rocky?'rock':'plaster');if(rocky)return;
  p.bar(t,(.55-low)/2,.05,w,.55+low,'stone',PY);for(let i=0;i<5;i+=p.kit.mobile?2:1)p.bar(t,1.3+i*.52,.012,w,.045,'paper');p.bar(t,top-.14,.06,w,.2,rail,NY);
}
/** Height of the walls round open country. The eye takes everything under the open sky to end at 4.15 m. */
export const PRECINCT=4.2;
/** The wall between open country and whatever is not: one earthen face for every side one can stand on, and a little roof. Under rock it is rock up to the ceiling. */
export function fieldWall(kit:Kit,w:Wall){
  const {layout}=kit,[cx,cz]=insideOf(w),rocky=roofedStage(kit.stage)||cellUnderDeck(cx,cz),sides:readonly (readonly [number,number,number])[]=w.twoSided?[[cx,cz,1],[cx-w.insideX,cz-w.insideZ,-1]]:[[cx,cz,1]],level=Math.max(...sides.map(([x,z])=>crest(layout,x,z)));
  kit.level(level);
  for(const [x,z,s] of sides){
    const c=layout.grid.get(key(x,z));if(!c)continue;const f=edgeFrame(kit,x,z,dirOf(-w.insideX*s,-w.insideZ*s)),floor=layout.relief.plane(x,z),low=Math.max(0,level-Math.min(floor(...f.point(-2,1.9)),floor(...f.point(2,1.9))));
    // Round the free end of a wall its two faces meet in the line of the corner: they are longer there by the half of its thickness,
    // to the millimetre: four less, and the lamps behind the corner shine through the crack.
    const [dx,dz]=DIR[f.dir],free=(e:number)=>{const rx=(-dz||0)*e,rz=dx*e;return layout.grid.has(key(x+rx,z+rz))&&layout.grid.has(key(x+rx+dx,z+rz+dz))&&!shut(layout).has((w.x+rx*4)+','+(w.z+rz*4))?.144:0;},a=free(-1),b=free(1);
    earthFace(plate(f,1.86),(b-a)/2,4+a+b,low,rocky?Math.max(c.h,w.h):PRECINCT,rocky,'dark');
  }
  if(!rocky)laneCoping(kit,w,PRECINCT);
}
const shutEdges=new WeakMap<object,Set<string>>();
/** Every edge between two cells that a wall of full height or a door closes, by its middle in metres. */
function shut(layout:Kit['layout']){
  let set=shutEdges.get(layout.walls);if(!set)shutEdges.set(layout.walls,set=new Set([...layout.walls.filter(w=>!w.open&&w.h>=2),...layout.doors].map(w=>w.x+','+w.z)));return set;
}
/** The little roof over a wall between two places that have none. */
export function laneCoping(kit:Kit,w:Wall,top:number){
  const {layout}=kit,[cx,cz]=insideOf(w),dir=dirOf(-w.insideX,-w.insideZ),[dx,dz]=DIR[dir],has=(x:number,z:number)=>layout.grid.has(key(x,z)),height=crest(layout,cx,cz);
  const end=(s:number):End=>{
    const x=cx+(-dz||0)*s,z=cz+dx*s,there=has(x,z),same=!there||Math.abs(crest(layout,x,z)-height)<.02,rail=false,under=false;
    // Where another wall runs on from here the little roof runs on with it.
    return !there?{turn:'out',same:!w.twoSided,rail,under}:!w.twoSided&&has(x+dx,z+dz)&&!shut(layout).has((w.x+(-dz||0)*s*4)+','+(w.z+dx*s*4))?{turn:'in',same,rail,under}:{turn:'on',same,rail,under};
  };
  coping(kit,{f:edgeFrame(kit,cx,cz,dir),top,ends:[end(-1),end(1)],skin:facadeSkin(kit.stage,'field')});
}

/** Which letter fills a bay: fronts are dealt by building and side, and their pattern runs along the wall. */
export function bayOf(kit:Kit,skin:FacadeSkin,cx:number,cz:number,dir:Dir,deal:(x:number,z:number)=>number){
  const b=buildingAt(cx,cz),pattern=skin.bays[deal(b*7+dir,b*3+(DIR[dir][0]?cx:cz))%skin.bays.length],along=DIR[dir][0]?cz:cx;return pattern[((along%pattern.length)+pattern.length)%pattern.length];
}
