import * as THREE from 'three';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../../static-batch.ts';
import {belowUpperDeck} from '../../ground-clearance.ts';
import type {Kit} from '../../build-kit.ts';
import type {Position} from '../../movement.ts';
import type {StageId} from '../../stage-profile.ts';
import type {MaterialKey} from '../../world-materials.ts';
import {bench,type Bench,type P3} from '../joinery.ts';
import {box,DIR,floorAt,plan} from '../plan.ts';
import type {Look,MoverPart} from '../movers.ts';
import type {Kind,Placed,Plan,Ride,Rule,RuleContext,Skin} from '../types.ts';
import type {Court} from './court.ts';

const S=[-1,1] as const,SIDES=[0,1,2,3] as const;
/** Octagon of the drum: middle of a face, corner, and how wide a face is. The slot is exactly one face wide. */
const FACE=1.80,CORNER=FACE/Math.cos(Math.PI/8),WIDTH=2*FACE*Math.tan(Math.PI/8),SLOT=2.3;
const PROMPT='押して回す',ONCE_ROUND='一巡。ひと通り読んだことになった。';

// ---- Footprint ---------------------------------------------------------------------------------------------------------
/** What stands still about the drum, and what closes: the west–east axis, the north–south axis, all four while it turns. */
const quarters=(maxY:number,z=0)=>S.flatMap(i=>S.map(j=>box(i*1.375,z+j*1.375,1.25,1.25,maxY)));
const gates=(maxY:number,z=0)=>{const we=S.map(i=>box(i*1.35,z,1.2,1.5,maxY)),ns=S.map(i=>box(0,z+i*1.35,1.5,1.2,maxY));return [we,ns,[...we,...ns]];};
const hall=plan({rows:['#o#','ooo','#o#'],mouths:[[0,1,2],[2,1,0],[1,0,3],[1,2,1]],need:2,stub:1,turns:[0],within:15,boxes:quarters(3.4),gates:gates(3.4)});
/** 回転扉: the same machine in glass, in the middle of the court where the night in the hotel begins. That court is five
 * cells deep, or four where the corridors leave no more; then the door stands nearer to its north side. */
const lobbyPlan=(rows:readonly string[],middle:number)=>plan({rows,mouths:[[0,middle,2],[4,middle,0],[2,0,3],[2,rows.length-1,1]],need:3,stub:1,turns:[0],within:15,outer:()=>'rail',boxes:quarters(.95,axisOf(rows.length)),gates:gates(.95,axisOf(rows.length))});
/** Metres from the middle of a footprint to the pin on which its drum turns. */
const axisOf=(rows:number)=>rows===4?-2:0;
export const courtPlan=lobbyPlan(['##o##','##o##','ooooo','##o##','##o##'],2);
const shallow=lobbyPlan(['##o##','ooooo','##o##','##o##'],1);

// ---- Rule --------------------------------------------------------------------------------------------------------------
/** Metres from the pin beyond which nobody stands in the drum any more. */
const OUT=2.5;
/** Seconds: led to the middle, a quarter turn, and the least the pawl holds. */
export const LEAD=.15,QUARTER=1.2,PAWL=8;
const MASK_PACE=8.1,BACK=.6;
/** Out of one arm and into the next: ten metres each with a stepping cell before the mouth. */
const ARMS=20;
/** A mask that stood before the shut gate has gone round and is at the slot before the drum can be turned again. */
export const pawlSeconds=(way:number)=>Math.max(PAWL,(way+ARMS)/MASK_PACE+.3);
/** The people of the hotel walk. At the pace of a mask their pawl would fall long before they are round one side of the
 * court, and whoever stands in the glass could keep them walking to and fro all night. Metres out of one arm and into the
 * next, metres a second of somebody who seeks and of the one who comes at the end, and the longest anybody has to wait. */
const DOOR_ARMS=22,SEEKER=2,LAST=2.75,PATIENCE=28;
export const doorSeconds=(way:number,known=false)=>Math.min(PATIENCE,Math.max(PAWL,(way/2+DOOR_ARMS)/(known?LAST:SEEKER)+.3));
/** Share of the quarter `t` seconds after the push: it leans back, tears loose, and is still at speed when the pawl falls. */
export function drumTurn(t:number):number{
  if(t<=0)return 0;const lean=-.012;if(t<LEAD){const s=t/LEAD;return lean*s*s*(3-2*s);}
  const s=Math.min(1,(t-LEAD)/QUARTER);return lean+(1-lean)*s*s*(2.1-1.1*s);
}
/** What the drum still gives, in radians, after it has hit the pawl. */
export const drumRebound=(t:number)=>t<0||t>=BACK?0:.015*Math.exp(-7.5*t)*Math.sin(27*t)*(1-t/BACK);
/** A ride that also turns the head: whoever stands in the drum goes round with it. `yaw`: radians in this step, as the camera counts them. */
export type DrumRide=Ride&{yaw:number};

export function drumRule(p:Placed,ctx:RuleContext):Rule{
  const pin=axisOf(p.plan.rows.length),middle=p.point(0,pin),u=p.point(1,pin),v=p.point(0,pin+1),hand=(u.x-middle.x)*(v.z-middle.z)-(u.z-middle.z)*(v.x-middle.x)<0?-1:1,ride:DrumRide={x:0,y:0,z:0,floor:0,done:false,yaw:0};
  let turns=0,run=-1,hold=0,since=BACK,known=false,from:Position=middle;
  const pawl=()=>p.plan===hall?pawlSeconds(known?0:p.way):doorSeconds(p.way,known);
  /** Inside means in the slot of the drum: the two ends of it are not enough. */
  const inside=(at:Position,floor:number)=>{if(floor>.5)return false;const q=p.local(at.x,at.z),z=q.z-pin,alongX=turns%2===1;return Math.abs(alongX?z:q.x)<.75&&Math.abs(alongX?q.x:z)<1.25;};
  const ready=(at:Position,floor:number)=>run<0&&hold<=0&&inside(at,floor)&&!ctx.masksNear(middle,2);
  return {
    state:()=>run>=0?2:turns%2,
    prompt:(at,floor)=>ready(at,floor)?PROMPT:'',
    use(at,floor){
      if(!ready(at,floor))return false;
      run=0;from={x:at.x,z:at.z};ride.x=at.x;ride.z=at.z;ride.done=false;ctx.cue('drum-turn',middle);ctx.hear(middle,{radius:40,limit:1,cause:'drum'});return true;
    },
    step(dt,at,floor){
      // Whoever was caught in the turn wakes elsewhere: the drum comes round without him and does not fetch him back.
      const gone=run>=0&&(floor>.5||Math.hypot(at.x-middle.x,at.z-middle.z)>OUT);
      if(!(dt>0)){if(run<0||gone)return null;ride.yaw=0;return ride;}
      if(run<0){hold=Math.max(0,hold-dt);since=Math.min(BACK,since+dt);return null;}
      const before=drumTurn(run);run+=dt;const s=Math.min(1,run/LEAD),e=s*s*(3-2*s),end=run>=LEAD+QUARTER;
      ride.x=from.x+(middle.x-from.x)*e;ride.z=from.z+(middle.z-from.z)*e;ride.done=end;
      // The eyes follow the turn, not the shudder before it.
      ride.yaw=hand*(Math.max(0,drumTurn(run))-Math.max(0,before))*Math.PI/2;
      if(end){
        since=run-LEAD-QUARTER;run=-1;turns++;hold=pawl();ctx.cue('drum-pawl',middle);
        if(turns===4){ctx.say(ONCE_ROUND,true);ctx.rest(60);}
      }
      return gone?null:ride;
    },
    pose(group,out){
      if(group!=='drum')return;
      const a=((turns%4)+(run>=0?drumTurn(run):0))*Math.PI/2+(run<0?drumRebound(since):0),c=Math.cos(a),s=Math.sin(a);out[0]=c;out[2]=-s;out[8]=s;out[10]=c;out[14]=pin;
    },
    finale(){known=true;hold=Math.min(hold,pawl());},
    reset(){turns=0;run=-1;hold=0;since=BACK;known=false;},
  };
}

// ---- The drum ----------------------------------------------------------------------------------------------------------
type Key=MoverPart['key'];
type DrumDress={look:Look;/** second look for the slot and the lintels */inner:Look;post:Key;panel:Key;rail:Key;trim:Key;eave:readonly [Key,Key];floor:Key;tints?:Partial<Record<'panel'|'eaveA'|'eaveB',string>>};
const LIBRARY:DrumDress={look:'drawers',inner:'drawers',post:'red',panel:'wood',rail:'red',trim:'gold',eave:['wood','wood'],floor:'wood'};
const DRUMS:Record<StageId,DrumDress>={shrine:LIBRARY,outer:LIBRARY,error:LIBRARY,
  // Down there everything is the colour of water: the one thing that turns keeps its vermilion and its brass.
  abyss:{...LIBRARY,look:'plates',inner:'plates',post:'red',panel:'steel',rail:'red',trim:'gold',eave:['steel','red'],floor:'steel'},
  circus:{...LIBRARY,look:'mirror',inner:'mirror',post:'gold',panel:'steel',eave:['red','wood'],trim:'gold'},
  orchestra:{...LIBRARY,look:'pipes',inner:'plain',post:'wood',panel:'steel',rail:'wood',eave:['wood','wood'],tints:{panel:'#4b2a20'}},
  mountain:{...LIBRARY,look:'plates',inner:'plain',post:'wood',panel:'steel',rail:'steel',trim:'red',eave:['steel','steel']},
  parallel:{...LIBRARY,look:'plain',inner:'plain',post:'wood',panel:'wood',rail:'wood',trim:'wood'},
  ultrareal:{...LIBRARY,look:'pane',inner:'pane',post:'gold',panel:'steel',rail:'gold',trim:'gold',eave:['gold','gold'],floor:'red'}};

/** A bookcase as big as a room about an upright axis. In its first stand the slot runs along z. Everything lies within
 * 1.95 m of the axis up to 3.5 m, its eaves within 2.32 m above that. */
export function drumParts(skin:Skin):readonly MoverPart[]{
  const d=DRUMS[skin.stage],{fine}=skin,out:MoverPart[]=[],beam=(key:Key,size:P3,at:P3,turn:P3=[0,0,0],more:Partial<MoverPart>={})=>out.push({part:'beam',key,size,at,turn,group:'drum',...more});
  const slot=(k:number)=>k%4===2,round=(k:number,r:number,y:number):P3=>[Math.cos(k*Math.PI/4)*r,y,Math.sin(k*Math.PI/4)*r],yaw=(k:number)=>Math.PI/2-k*Math.PI/4,tint=d.tints?.panel?{tint:d.tints.panel}:{};
  for(let k=0;k<8;k++){
    const a=yaw(k),out1=(key:Key,w:number,y:number,h:number,r:number,t:number,more:Partial<MoverPart>={})=>beam(key,[w,h,t],round(k,r-t/2,y),[0,a,0],more);
    beam(d.post,[.15,3.44,.15],round(k+.5,CORNER-.085,1.78),[0,yaw(k+.5),0]);
    if(slot(k)){out1(d.panel,WIDTH-.12,(SLOT+3.30)/2+.05,3.20-SLOT,FACE-.04,.07,{look:d.inner==='plain'?'plain':d.look,...tint});out1(d.trim,WIDTH-.1,SLOT+.05,.09,FACE,.11);}
    else{
      out1(d.panel,WIDTH-.12,1.82,3.0,FACE-.05,.07,{look:d.look,...tint});out1(d.rail,WIDTH-.08,.19,.27,FACE,.12);
      if(fine)out1(d.trim,WIDTH-.12,.36,.035,FACE-.01,.06);
    }
    out1(d.rail,WIDTH+.02,3.42,.2,FACE+.02,.14);if(fine)out1(d.trim,WIDTH+.06,3.545,.05,FACE+.06,.18);
    if(skin.stage==='ultrareal'){
      // Between glass cheeks there is no room for eaves: a flat brass crown.
      out1(d.trim,1.52,3.62,.10,FACE+.06,.30);continue;
    }
    // Its own eaves: a boarded slope and a bright edge, resting on one block over every post.
    beam(d.eave[k%2],[1.86,.05,.84],round(k,1.80,3.79),[.42,a,0]);
    if(fine){beam(d.trim,[1.90,.055,.06],round(k,2.15,3.62),[0,a,0]);beam(d.post,[.22,.15,.34],round(k+.5,CORNER-.02,3.55),[0,yaw(k+.5),0]);}
  }
  for(const g of S){
    beam(d.panel,[2*FACE-.1,SLOT-.05,.05],[g*(WIDTH/2+.02),SLOT/2+.07,0],[0,Math.PI/2,0],{look:d.inner,...(d.inner==='plain'?tint:{})});
    // The rail that a thousand hands have pushed.
    beam('wood',[.05,.07,2.5],[g*.675,1.03,0],[0,0,0],{gloss:.26,...(skin.stage==='parallel'?{}:{tint:'#6d4a2f'})});if(fine)for(const z of S)beam('steel',[.07,.035,.05],[g*.715,1.02,z*.95]);
  }
  beam(d.floor,[WIDTH-.06,.045,2*FACE-.06],[0,.04,0],[0,0,0],{gloss:skin.stage==='ultrareal'?.9:.6});
  beam(d.panel==='steel'?'steel':'wood',[WIDTH-.04,.06,2*FACE-.12],[0,SLOT+.12,0],[0,0,0],skin.stage==='parallel'?{}:{tint:'#4a3524'});
  out.push({part:'lathe',shape:'spool',key:'steel',size:[.46,.56,.46],at:[0,4.12,0],group:'drum'});
  return out;
}

// ---- The hall ----------------------------------------------------------------------------------------------------------
type Fill='sutra'|'pipes'|'valves'|'mirrors'|'ore'|'bare';
type Dress={post:MaterialKey;wall:MaterialKey;dado:MaterialKey;beam:MaterialKey;shelf:MaterialKey;roof:readonly [MaterialKey,MaterialKey];floor:MaterialKey;ceiling:MaterialKey;pane:MaterialKey;trim:MaterialKey;fill:Fill;lamp:string;/** the body of the lamp */bulb?:MaterialKey;sag:number};
const HALL:Dress={post:'red',wall:'plaster',dado:'dark',beam:'dark',shelf:'red',roof:['tile','tile'],floor:'planks',ceiling:'wood',pane:'washiLit',trim:'gold',fill:'sutra',lamp:'#ffb066',sag:.09};
const HALLS:Record<StageId,Dress>={shrine:HALL,error:HALL,ultrareal:HALL,
  outer:{...HALL,post:'wood',shelf:'wood'},
  abyss:{...HALL,post:'rust',wall:'concrete',dado:'rust',beam:'steel',shelf:'steel',roof:['rust','roofMetal'],floor:'concrete',ceiling:'steel',trim:'steel',fill:'valves',lamp:'#a9d3c4',bulb:'coolLight'},
  circus:{...HALL,post:'circusBrass',wall:'circusIvoryPaint',dado:'circusPaint',beam:'circusBrass',shelf:'circusPaint',roof:['circusRed','circusIvory'],ceiling:'circusRed',pane:'circusGlow',trim:'circusBrass',fill:'mirrors',lamp:'#ffc98a',sag:.2},
  orchestra:{...HALL,post:'dark',wall:'wood',shelf:'dark',roof:['roofMetal','roofMetal'],fill:'pipes',lamp:'#ffbe85'},
  mountain:{...HALL,post:'wood',wall:'planks',dado:'rust',beam:'wood',shelf:'wood',roof:['roofMetal','rust'],pane:'light',trim:'rust',fill:'ore'},
  parallel:{...HALL,floor:'parallelTiles',ceiling:'parallelCeiling',pane:'coolLight',trim:'plaster',fill:'bare',lamp:'#dfe9e6',bulb:'coolLight'}};
/** Bits of a box face by direction: east, south, west, north. */
const FACES=[PX,PZ,NX,NZ] as const,UPRIGHT=ALL&~PY&~NY;

/** Everything about the drum is said four times: `s` runs along a side, `d` outward from the axis. */
function sides(b:Bench,loose=false){
  const at=(q:number,s:number,d:number,y:number):P3=>{const [x,z]=DIR[q&3];return [x*d-z*s,y,z*d+x*s];};
  const put=(q:number,s:number,y:number,d:number,w:number,h:number,t:number,key:MaterialKey,faces=ALL)=>{
    const p=at(q,s,d,y),x=(q&1?w:t)/2,z=(q&1?t:w)/2,u=h/2;if(!loose){b.box(p[0],y,p[2],x*2,h,z*2,key,faces);return;}
    // In the mountains every box goes in whole, seen or not. Loose sides keep a library there as light as elsewhere.
    const c=(i:number,j:number,k:number):P3=>[p[0]+i*x,y+j*u,p[2]+k*z],side=(bit:number,a:P3,e:P3,f:P3,g:P3)=>{if(faces&bit)b.quad(key,a,e,f,g);};
    side(PX,c(1,-1,1),c(1,-1,-1),c(1,1,-1),c(1,1,1));side(NX,c(-1,-1,-1),c(-1,-1,1),c(-1,1,1),c(-1,1,-1));side(PZ,c(-1,-1,1),c(1,-1,1),c(1,1,1),c(-1,1,1));side(NZ,c(1,-1,-1),c(-1,-1,-1),c(-1,1,-1),c(1,1,-1));side(PY,c(-1,1,1),c(1,1,1),c(1,1,-1),c(-1,1,-1));side(NY,c(-1,-1,-1),c(1,-1,-1),c(1,-1,1),c(-1,-1,1));
  };
  const face=(q:number,s0:number,s1:number,y0:number,y1:number,d:number,key:MaterialKey,outward=true)=>{const l=outward?s1:s0,r=outward?s0:s1,up=[at(q,l,d,y0),at(q,l,d,y1)] as const;b.quad(key,at(q,l,d,y0),at(q,r,d,y0),at(q,r,d,y1),at(q,l,d,y1),up);};
  return {at,put,face,front:(q:number)=>FACES[q+2&3],across:(q:number)=>FACES[q+1&3]|FACES[q+3&3]};
}
type Sides=ReturnType<typeof sides>;

/** Shelves against a wall whose room side looks back at the axis. `d` is where their fronts stand. */
function shelves(b:Bench,o:Sides,dress:Dress,skin:Skin,q:number,s0:number,s1:number,d:number,top:number){
  const {fine,random}=skin,mid=(s0+s1)/2,w=s1-s0,deep=.27,rows=4,foot=.26,pitch=(top-foot)/rows,front=o.front(q),flank=o.across(q);
  o.face(q,s0,s1,0,top,d+deep,dress.fill==='bare'?dress.wall:'black',false);o.put(q,mid,foot/2,d+deep/2,w,foot,deep,dress.beam,front|PY);
  for(let r=1;r<=rows;r++)o.put(q,mid,foot+pitch*r,d+deep/2,w,.05,deep,dress.shelf,front|NY|(r<3?PY:0));
  for(const s of fine?[s0+.04,mid,s1-.04]:[mid])o.put(q,s,top/2,d+deep/2-.01,.08,top,deep+.02,dress.shelf,front|flank);
  if(dress.fill==='bare')return;
  for(let r=0;r<rows;r++)for(const g of S)for(let k=0;k<(fine?2:1);k++){
    if(random()<.12)continue;
    // Boxes of scrolls as somebody left them: never the same width, a few drawn forward, some shelves half empty.
    const room=(w/2-.14)/(fine?2:1),wide=room*(.45+.5*random()),high=pitch*(.42+.4*random()),s=mid+g*(.08+room*(k+.5))+(room-wide)*(random()-.5)*.8,out=d+.03+random()*.05,y=foot+pitch*r+.025+high/2,pick=random();
    o.put(q,s,y,out+.1,wide,high,.2,pick<.34?'wood':pick<.62?'dark':pick<.90?'red':dress.trim,front|(r<2?PY:0)|(fine?flank:0));
    if(fine&&random()<.7){const m=Math.max(1,Math.round(wide/.3));for(let i=0;i<m;i++){const t=s+((i+.5)/m-.5)*wide;o.face(q,t-.045,t+.045,y-high*.32,y+high*.2,out-.004,'paper',false);}}
  }
}
/** Pipes in a rising row, on a low chest. */
function pipes(b:Bench,o:Sides,dress:Dress,skin:Skin,q:number,s0:number,s1:number,d:number,top:number){
  const n=skin.fine?11:5;o.face(q,s0,s1,0,top,d+.27,'black',false);o.put(q,(s0+s1)/2,.4,d+.13,s1-s0,.8,.28,dress.beam,o.front(q)|PY);
  for(let i=0;i<n;i++){const s=s0+(s1-s0)*(i+.5)/n,h=Math.abs((i+.5)/n*2-1),p=o.at(q,s,d+.13,0),end=.8+(top-.8)*(.55+.42*h*h);b.post(p[0],p[2],.8,end,(s1-s0)/n*.42,i%4===1?'gold':'steel',false,skin.fine?8:4);o.put(q,s,.8+.35+.2*(1-h),d+.02,(s1-s0)/n*.36,.055,.05,'black',o.front(q));}
}
function valves(b:Bench,o:Sides,dress:Dress,skin:Skin,q:number,s0:number,s1:number,d:number,top:number){
  o.face(q,s0,s1,0,top,d+.27,dress.wall,false);
  for(const [t,r] of [[.14,.13],[.36,.09],[.62,.17],[.86,.1]] as const){const p=o.at(q,s0+(s1-s0)*t,d+.14,0);b.post(p[0],p[2],0,top,r,t<.5?'rust':'steel',false,skin.fine?10:6);for(const y of skin.fine?[.55,2.35]:[])o.put(q,s0+(s1-s0)*t,y,d+.14,r*2.7,.07,r*2.7,'steel',UPRIGHT|PY);}
  const a=o.at(q,s0,d+.05,1.32),e=o.at(q,s1,d+.05,1.32);b.beam(a,e,.12,.12,'rust',false);
  // A hand wheel nobody has turned for a long time.
  const c=(s0+s1)/2,ring=6;if(!skin.fine)o.put(q,c,1.32,d-.03,.36,.36,.05,'steel',o.front(q)|PY);else for(let i=0;i<ring;i++){const f=i/ring*Math.PI*2,g=(i+1)/ring*Math.PI*2;b.beam(o.at(q,c+Math.cos(f)*.24,d-.02,1.32+Math.sin(f)*.24),o.at(q,c+Math.cos(g)*.24+.001,d-.02,1.32+Math.sin(g)*.24),.035,.045,'steel',false);}
}
/** Looking-glasses in painted frames; one of the four walls keeps the last wooden horse. */
function mirrors(b:Bench,o:Sides,dress:Dress,skin:Skin,q:number,s0:number,s1:number,d:number,top:number,horse:boolean){
  const n=skin.fine||horse?3:2,w=(s1-s0)/n;
  for(let i=0;i<n;i++){const s=s0+w*(i+.5);
    if(horse&&i===1)continue;
    o.face(q,s-w/2+.09,s+w/2-.09,.5,top-.2,d+.2,'circusMetal',false);o.put(q,s,.25,d+.13,w,.5,.24,dress.dado,o.front(q)|PY);o.put(q,s,top-.1,d+.13,w,.2,.24,dress.dado,o.front(q)|NY);}
  for(let i=0;i<=n;i++)o.put(q,s0+w*i+(i?i===n?-.05:0:.05),top/2,d+.11,.12,top,.22,dress.trim,o.front(q)|o.across(q));
  if(!horse)return;
  // The niche reaches into the block behind the wall: there is nothing else in it. No pale wall in there: it would stand in the moon.
  const c=(s0+s1)/2,deep=d+1.5;o.face(q,c-w/2,c+w/2,0,top,deep,'circusRed',false);for(const g of S){const f=q+(g>0?1:3),p=o.at(q,c+g*w/2,d,0),e=o.at(q,c+g*w/2,deep,0);b.panel(p,e,top,top,.04,'circusRed',false);}
  o.put(q,c,.12,d+.8,w,.24,1.4,dress.dado,o.front(q)|PY);
  // It comes half round out of the dark, its head towards whoever walks by: `a` along its back, `k` across it.
  const turn=.42,co=Math.cos(turn),si=Math.sin(turn),h=(a:number,y:number,k:number)=>o.at(q,c+a*si+k*co,d+.93-a*co+k*si,y),m:MaterialKey='circusIvoryPaint',fine=skin.fine;
  const p=h(0,1.12,0),n1=h(1,1.12,0),body=new THREE.SphereGeometry(1,fine?12:7,fine?8:4);body.scale(.52,.25,.20).rotateY(Math.atan2(p[2]-n1[2],n1[0]-p[0]));b.geometry(body.translate(p[0],p[1],p[2]),m);
  b.beam(h(.32,1.14,0),h(.60,1.72,0),.17,.32,m);b.beam(h(.52,1.80,0),h(.86,1.52,0),.15,.2,m);b.beam(h(-.46,1.24,0),h(-.60,.66,0),.09,.14,'circusDark');
  if(fine){b.beam(h(.24,1.40,0),h(.50,1.92,0),.05,.15,'circusDark');for(const g of S){b.beam(h(.53,1.84,g*.055),h(.50,1.99,g*.075),.04,.06,m);const y=h(.63,1.75,g*.077);b.box(y[0],y[1],y[2],.045,.05,.045,'black');}}
  for(const [s,t] of [[.34,.62],[.28,.40],[-.36,-.20],[-.42,-.60]] as const){const k=s>.3||s<-.4?.1:-.1;if(!fine){b.beam(h(s,1.02,k),h(t,.40,k),.08,.12,m,false);continue;}b.beam(h(s,1.02,k),h((s+t)/2+.04*Math.sign(t-s),.68,k),.1,.13,m,false);b.beam(h((s+t)/2+.04*Math.sign(t-s),.68,k),h(t,.40,k),.07,.1,m);}
  b.beam(h(-.18,1.36,0),h(.18,1.36,0),.40,.08,'circusPaint');const pole=h(.05,0,0);b.post(pole[0],pole[2],.24,top,.03,'circusBrass',false,fine?6:4);
}
function ore(b:Bench,o:Sides,dress:Dress,skin:Skin,q:number,s0:number,s1:number,d:number,top:number){
  o.face(q,s0,s1,0,top,d+.27,'planks',false);const n=2,w=(s1-s0)/n;
  for(let i=0;i<n;i++){const s=s0+w*(i+.5);for(const y of [.2,.52,.84])o.put(q,s,y,d+.05,w-.1,.27,.06,'planks',o.front(q)|PY);
    for(let k=0;k<(skin.fine?3:1);k++){const g=new THREE.IcosahedronGeometry((skin.fine?.22:.34)+.13*skin.random(),0),p=o.at(q,s+(skin.fine?k/2-.5:.1)*(w-.5),d+.2,.95+.08*skin.random());b.geometry(g.rotateY(skin.random()*3).translate(p[0],p[1],p[2]),'rock');}}
  for(const s of [s0+.06,(s0+s1)/2,s1-.06])o.put(q,s,top/2,d+.08,.14,top,.18,dress.post,o.front(q)|o.across(q));o.put(q,(s0+s1)/2,2.5,d+.08,s1-s0,.16,.16,dress.post,o.front(q)|PY|NY);
}
const furnish=(b:Bench,o:Sides,dress:Dress,skin:Skin,q:number,s0:number,s1:number,d:number,top:number,horse=false)=>{
  if(dress.fill==='pipes')pipes(b,o,dress,skin,q,s0,s1,d,top);else if(dress.fill==='valves')valves(b,o,dress,skin,q,s0,s1,d,top);
  else if(dress.fill==='mirrors')mirrors(b,o,dress,skin,q,s0,s1,d,top,horse);else if(dress.fill==='ore')ore(b,o,dress,skin,q,s0,s1,d,top);else shelves(b,o,dress,skin,q,s0,s1,d,top);
};

/** 花頭窓, the cusped window of a sutra hall, lit from within. */
const CUSP=[[-.52,-.85],[.52,-.85],[.47,.18],[.30,.56],[0,.90],[-.30,.56],[-.47,.18]] as const;
function cusped(b:Bench,o:Sides,dress:Dress,fine:boolean,q:number,s:number,y:number,d:number){
  const p=(i:number,k=1)=>o.at(q,s-CUSP[i][0]*k,d,y+CUSP[i][1]*k);
  b.quad(dress.pane,p(0),p(1),p(2),p(6));b.quad(dress.pane,p(6),p(2),p(3),p(5));b.quad(dress.pane,p(5),p(3),p(4),p(4));
  if(!fine){o.face(q,s-.6,s+.6,y-.97,y-.85,d+.01,dress.beam);return;}
  for(let i=0;i<7;i++){const a=o.at(q,s-CUSP[i][0],d+.03,y+CUSP[i][1]),e=o.at(q,s-CUSP[(i+1)%7][0]+.001,d+.03,y+CUSP[(i+1)%7][1]);b.beam(a,e,.09,.10,dress.beam,false);}
  for(const g of S)o.put(q,s+g*.2,y-.08,d+.02,.035,1.5,.03,dress.beam,FACES[q&3]|o.across(q));
}

function outside(b:Bench,o:Sides,dress:Dress,fine:boolean,q:number,open:boolean,top:number){
  const out=FACES[q],skirt=(s0:number,s1:number)=>{o.face(q,s0,s1,.28,1.2,5.90,dress.dado);o.face(q,s0,s1,1.2,top,5.88,dress.wall);o.put(q,(s0+s1)/2,1.22,5.92,s1-s0,.11,.1,dress.beam,out|PY|NY);o.put(q,(s0+s1)/2,3.52,5.92,s1-s0,.18,.1,dress.beam,out|PY|NY);};
  for(const g of S){
    skirt(Math.min(g*2,g*5.8),Math.max(g*2,g*5.8));cusped(b,o,dress,fine,q,g*3.95,2.42,5.91);
    o.put(q,g*4.1,.11,6.02,4.0,.36,.34,'stone',out|PY|o.across(q));o.put(q,g*2.0,top/2,5.92,.3,top,.32,dress.post,UPRIGHT);o.put(q,g*3.02,top-.08,5.93,6.04,.26,.26,dress.post,out|NY|PY);
    const p=o.at(q,g*2.0,5.92,0),[nx,nz]=DIR[q];if(top>5&&fine){b.block(p[0],top+.02,p[2],.34,.16,dress.beam,true);b.arm(p[0],top+.18,p[2],-nz,nx,.95,.14,.17,dress.beam);}
  }
  o.put(q,5.92,top/2,5.92,.34,top,.34,dress.post,UPRIGHT);
  if(!open){skirt(-2,2);o.put(q,0,.11,6.02,4.2,.36,.34,'stone',out|PY);return;}
  o.put(q,0,3.30,5.92,3.72,.26,.3,dress.post,ALL&~o.across(q));o.face(q,-1.86,1.86,3.42,top,5.90,dress.wall);o.face(q,-1.86,1.86,3.42,4.3,5.84,dress.wall,false);
  if(!fine)return;
  // A bare name board: whoever built this did not say what one reads by turning it.
  o.put(q,0,3.86,6.0,1.36,.46,.07,dress.beam);for(const y of [3.61,4.11])o.put(q,0,y,6.02,1.44,.045,.09,dress.trim,ALL&~o.front(q));
}
function inside(kit:Kit,b:Bench,o:Sides,dress:Dress,skin:Skin,q:number,open:boolean,low:boolean,horse:boolean){
  const {fine}=skin,flat=low?4.36:4.90,cx=o.at(q,0,4,0);
  const corner=o.at(q,1.93,1.93,0);b.post(corner[0],corner[2],0,4.44,.17,dress.post,fine&&!kit.mountain,fine?10:6);if(!low)o.put(q,1.93,4.68,1.93,.40,.48,.40,dress.beam,UPRIGHT);
  const curb=o.at(q,1.60,1.60,0);b.box(curb[0],.15,curb[2],.36,.30,.36,dress.beam,ALL&~NY);
  o.put(q,0,4.22,2.07,3.6,.28,.24,dress.post,ALL&~o.across(q));if(!low)o.face(q,-2,2,4.3,flat,2.0,dress.ceiling,false);
  if(!open){furnish(b,o,dress,skin,q,-1.8,1.8,2.0,3.5);o.face(q,-1.8,1.8,3.5,4.2,2.06,dress.wall,false);return;}
  b.box(cx[0],-.06,cx[2],4,.12,4,dress.floor,dress.floor==='planks'?ALL:PY);b.box(cx[0],4.38,cx[2],4,.12,4,dress.ceiling,NY);
  if(fine)for(const d of [3.1,4.9])o.put(q,0,4.22,d,3.7,.2,.18,dress.beam,ALL&~PY&~o.across(q));
  // Its two side walls, each seen in the frame of the direction it closes.
  for(const g of S){const f=q+(g>0?1:3)&3,s=(d:number)=>g>0?-d:d,a=Math.min(s(2.15),s(5.72)),e=Math.max(s(2.15),s(5.72));furnish(b,o,dress,skin,f,a,e,1.84,3.2,horse&&g>0);o.face(f,a,e,3.2,4.34,2.0,dress.wall,false);o.put(f,(a+e)/2,3.26,1.93,e-a,.13,.2,dress.post,o.front(f)|NY|PY);}
  const lamp=o.at(q,0,4,3.0);b.box(lamp[0],3.0,lamp[2],.28,.42,.28,dress.bulb??'light',UPRIGHT);for(const y of [2.77,3.23])b.box(lamp[0],y,lamp[2],.35,.05,.35,dress.beam);b.box(lamp[0],3.78,lamp[2],.025,1.06,.025,dress.beam,UPRIGHT);
  b.fixture(lamp[0],3.0,lamp[2],dress.lamp,4.5);
}
function* build(kit:Kit,p:Placed,skin:Skin):Generator<void>{
  const b=bench(kit,p.centre.x,p.centre.z,p.turn),o=sides(b,kit.mountain),dress=HALLS[skin.stage],{fine}=skin,low=belowUpperDeck(p.centre.x-7,p.centre.x+7,p.centre.z-7,p.centre.z+7),top=low?4.42:5.28;
  const open=SIDES.map(q=>floorAt(p,1+DIR[q][0],1+DIR[q][1])),stall=open.indexOf(true);
  b.box(0,-.06,0,4,.12,4,dress.floor,dress.floor==='planks'?ALL:PY);b.lathe([[1.99,0],[1.99,.03],[1.83,.03],[1.83,0]],0,'steel',fine?20:7);
  b.box(0,low?4.42:4.96,0,4,.12,4,dress.ceiling,NY);if(!low)b.box(0,4.70,0,3.9,.32,.36,dress.beam,ALL&~PY&~PX&~NX);b.box(0,low?4.36:4.50,0,.62,.12,.62,'steel',ALL&~PY);
  // The pawl: an iron tongue on one curb, where the drum comes to rest against it.
  b.beam([1.74,.55,1.74],[1.42,.24,1.42],.1,.1,'steel');
  for(const q of SIDES){inside(kit,b,o,dress,skin,q,open[q],low,q===stall);b.done();yield;}
  for(const q of SIDES){outside(b,o,dress,fine,q,open[q],top);b.done();if(q&1)yield;}
  if(low){for(const q of SIDES)for(const g of S)o.put(q,g*3.05,4.42,6.1,6.3,.16,.6,dress.roof[0],ALL&~o.front(q));b.done();return;}
  // Two broad roofs and between them a lit band: that is what one sees of it from afar.
  b.roof({e:7.05,ye:5.36,i:4.2,yi:6.62,wall:5.95,lift:.36,sag:dress.sag,courses:fine?2:1,across:4,laps:false,pitch:1.45,skin:dress.roof[0],timber:dress.beam,edge:dress.beam,rafter:[.09,.12]});b.done();yield;
  for(const q of SIDES){o.face(q,-4.1,4.1,6.5,7.2,4.1,dress.pane);for(const s of fine?[-4.05,-2.0,0,2.0]:[-4.05,0])o.put(q,s,6.85,4.13,.14,.72,.12,dress.beam,FACES[q]|o.across(q));}
  b.roof({e:5.05,ye:7.14,i:.3,yi:8.42,wall:4.1,lift:.32,sag:.13,courses:1,across:3,laps:false,pitch:2,skin:dress.roof[1],timber:dress.beam,edge:dress.beam,ceiling:false});
  b.box(0,8.42,0,.62,.14,.62,dress.beam,ALL&~NY);b.lathe([[.25,0],[.11,.1],[.19,.24],[.15,.38],[0,.54]],8.46,dress.trim,fine?8:5);b.done();
}

// ---- 回転扉 ---------------------------------------------------------------------------------------------------------------
/** A palm that nobody has watered since the last guest. */
function palm(b:Bench,x:number,z:number,y:number,fine:boolean,random:()=>number){
  const n=fine?9:6,high=y+1.5+random()*.4;b.post(x,z,y,high,.055,'hotelOak',false,6);
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2+random()*.4,c=Math.cos(a),s=Math.sin(a),l=.85+random()*.5,w=.13,p=(r:number,h:number,g:number):P3=>[x+c*r-s*g,h,z+s*r+c*g];
    const spine=[[0,high],[l*.5,high+.34],[l,high-.05-random()*.4]] as const;
    for(let k=0;k<2;k++){const [r0,h0]=spine[k],[r1,h1]=spine[k+1],w0=k?w:.02,w1=k?.01:w,q=[p(r0,h0,w0),p(r1,h1,w1),p(r1,h1,-w1),p(r0,h0,-w0)] as const;b.quad('parallelGreen',...q);b.quad('parallelGreen',q[3],q[2],q[1],q[0]);}}
}
function* lobby(kit:Kit,p:Placed,skin:Skin):Generator<void>{
  const pin=axisOf(p.plan.rows.length),at=p.point(0,pin),b=bench(kit,at.x,at.z,p.turn),o=sides(b),{fine,random}=skin,H=4.42,north=pin?-1:-2;
  // Stone floor under everything; a runner in each arm leads to the glass.
  for(let i=-2;i<=2;i++)for(let j=north;j<=2;j++){b.box(i*4,-.05,j*4,4,.1,4,'parallelTiles',PY);b.box(i*4,H+.05,j*4,4,.1,4,'parallelCeiling',NY);}
  for(let k=-2;k<=1;k++)for(let j=-2;j<=2;j++){if(j>=north)b.box(k*4+2,H-.09,j*4,.22,.18,4,'hotelOak',NX|PX|NY);if(k>=north)b.box(j*4,H-.09,k*4+2,4,.18,.22,'hotelOak',NZ|PZ|NY);}
  // An arm that found no lane is not laid out: a brass bar across the slot says so where the body stops.
  const arm=(q:number)=>floorAt(p,2+DIR[q][0],(pin?1:2)+DIR[q][1]),cells=(q:number)=>!arm(q)?[]:q===3&&pin?[4]:[4,8];
  for(const q of SIDES)if(!arm(q)){for(const [y,h] of [[.93,.07],[.52,.05]] as const)o.put(q,0,y,2.16,1.62,h,.06,'hotelBrass',ALL&~o.across(q));o.put(q,0,.30,2.16,1.5,.40,.03,'parallelVelvet',FACES[q]|o.front(q));}
  for(const q of SIDES)for(const d of cells(q)){o.put(q,0,.008,d,2.4,.016,4,'parallelVelvet',PY);for(const g of S)o.put(q,g*1.23,.01,d,.05,.02,4,'hotelBrass',PY);}
  b.done();yield;
  for(const q of SIDES)for(const g of S){for(const d of cells(q)){
      o.put(q,g*2,.93,d,.07,.06,4,'hotelBrass',ALL&~FACES[q]&~o.front(q));o.put(q,g*2,.12,d,.05,.05,4,'hotelBrass',PY|o.across(q));if(fine)o.put(q,g*2,.52,d,.035,.035,4,'hotelBrass',PY|o.across(q));
      for(const e of fine?[-2,0]:[-2])o.put(q,g*2,.48,d+e+.06,.07,.96,.07,'hotelBrass',UPRIGHT);}
    if(!arm(q))continue;const c=o.at(q,g*2,cells(q).length*4+1.94,0);b.box(c[0],.55,c[2],.16,1.1,.16,'hotelBrass',ALL&~NY);}
  b.done();yield;
  // Ceiling rose and bearing of the great door, and its curved cheeks between the four arms.
  b.lathe([[2.55,H],[2.55,4.10],[2.40,3.98],[2.36,4.10],[2.36,H]],0,'hotelBrass',fine?28:10);b.lathe([[1.99,0],[1.99,.025],[1.84,.025],[1.84,0]],0,'hotelBrass',fine?24:8);
  for(const q of SIDES){
    const n=fine?4:2,r=2.12;for(let i=0;i<n;i++){const a0=(q+.27+.46*i/n)*Math.PI/2,a1=(q+.27+.46*(i+1)/n)*Math.PI/2,u:P3=[Math.cos(a0)*r,0,Math.sin(a0)*r],v:P3=[Math.cos(a1)*r,0,Math.sin(a1)*r];b.panel(u,v,1.05,1.05,.07,'hotelOak');
      // Etched glass, lit from the ceiling: a lantern as big as a room from every arm, and no black wall for whoever stands in the slot.
      const pane=(y:number,h:number,key:MaterialKey)=>b.panel([u[0],y,u[2]],[v[0],y,v[2]],h,h,.02,key,false);
      if(!fine){pane(1.05,2.95,'washiLit');continue;}
      pane(1.12,1.90,'washiLit');pane(3.06,.94,'hotelGlass');
      for(const y of [1.085,2.07,3.04])b.beam([u[0],y,u[2]],[v[0],y,v[2]],.05,y===2.07?.035:.07,'hotelBrass',false);}
    for(const f of [.27,.73]){const a=(q+f)*Math.PI/2;b.post(Math.cos(a)*r,Math.sin(a)*r,0,4.1,.07,'hotelBrass',false,fine?10:6);}
    const l=o.at(q,0,6,3.62);b.lathe([[0,0],[.17,.06],[.25,.2],[.22,.34],[.08,.42]],3.42,'hotelBulb',fine?10:5,l[0],l[2]);b.box(l[0],4.12,l[2],.03,.6,.03,'hotelBrass',UPRIGHT);b.box(l[0],3.86,l[2],.24,.04,.24,'hotelBrass');b.fixture(l[0],3.55,l[2],'#e5bd8c',4);
    if(q===1){b.done();yield;}
  }
  b.done();yield;
  // Four pillars stand about it and carry nothing that one could name.
  for(const i of S)for(const j of S){b.lathe(fine?[[.40,0],[.40,.16],[.30,.22],[.27,.34],[.25,H-.62],[.31,H-.50],[.44,H-.30],[.44,H-.18]]:[[.40,0],[.40,.16],[.28,.28],[.25,H-.58],[.44,H-.30],[.44,H-.18]],0,'hotelPorcelain',fine?14:7,i*3.55,j*3.55);if(fine)b.lathe([[.275,0],[.285,.05],[.27,.10]],1.18,'hotelBrass',14,i*3.55,j*3.55);}
  b.done();yield;
  for(const [n,i,j] of [[0,-1,-1],[1,1,-1],[2,-1,1],[3,1,1]] as const){
    const x=i*6,z=j<0&&pin?-4:j*6;
    if(n===1){
      // The porter's desk, its keys, and one bell that no longer rings.
      b.box(x,.55,z,3.2,1.1,.8,'hotelOak',ALL&~NY);b.box(x,1.13,z,3.4,.06,1.0,'stone');b.box(x,1.5,z-1.35,3.0,3.0,.12,'hotelOak',ALL&~NY);
      for(let r=0;r<(fine?4:2);r++)for(let c=0;c<(fine?8:4);c++){const w=2.8/(fine?8:4);b.box(x-1.4+w*(c+.5),1.45+r*(fine?.36:.7),z-1.28,w-.06,fine?.3:.6,.03,'black',PZ);if(random()<.4)b.box(x-1.4+w*(c+.5),1.45+r*(fine?.36:.7),z-1.255,.03,.12,.02,'hotelBrass',PZ|PY);}
      b.lathe([[.09,0],[.085,.04],[.05,.075],[0,.085]],1.16,'hotelBrass',8,x+.9,z+.15);
    }else if(n===2){
      // A brass trolley with the trunks of somebody who was about to leave.
      b.box(x,.26,z,1.7,.08,.9,'hotelBrass');b.box(x-.3,.62,z,.95,.62,.62,'hotelLeather');b.box(x+.52,.52,z+.05,.55,.42,.5,'hotelOak');b.box(x-.22,1.05,z,.7,.24,.45,'hotelLeather');
      for(const g of S)for(const k of S)b.post(x+g*.8,z+k*.4,.3,1.75,.022,'hotelBrass',false,6);for(const k of S)b.beam([x-.8,1.75,z+k*.4],[x+.8,1.75,z+k*.4],.045,.045,'hotelBrass');for(const g of S)b.beam([x+g*.8,1.75,z-.4],[x+g*.8,1.75,z+.4],.045,.045,'hotelBrass');
    }
    // Round settees about a planter; the one by the trolley has been pushed out of its place.
    if(n===0||n===3){b.box(x,.36,z,1.5,.72,1.5,'hotelOak',ALL&~NY&~PY);b.box(x,.70,z,1.4,.04,1.4,'earth',PY);for(const [w,k] of [[1.35,0],[0,1.35],[-1.35,0],[0,-1.35]] as const){b.box(x+w,.24,z+k,k?2.6:.72,.40,k?.72:2.6,'hotelLeather',ALL&~NY);}
      palm(b,x-.2,z+.1,.7,fine,random);if(fine)palm(b,x+.3,z-.25,.7,fine,random);}
    else{const u=n===1?2.6:-2.5;b.box(x-u,.34,z+j*2.4,1.1,.68,1.1,'hotelOak',ALL&~NY&~PY);b.box(x-u,.66,z+j*2.4,1.0,.04,1.0,'earth',PY);palm(b,x-u,z+j*2.4,.66,fine,random);}
  }
  b.done();
}

const MARK=['....####....','..##.##.##..','.#...##...#.','.#...##...#.','#....##....#','#....##....#','#....##....#','#....##....#','.#...##...#.','.#...##...#.','..##.##.##..','....####....'];
/** For the list of courts: the hotel's first picture, a revolving door five times too big. */
export const revolvingDoor:Court&{plans:readonly Plan[]}={name:'回転扉',plan:courtPlan,plans:[courtPlan,shallow],top:4.5,tris:{high:5500,phone:2300,crown:0},mark:MARK,build:lobby,movers:(_,skin)=>drumParts(skin),rule:drumRule};
const kind:Kind={id:'rinzo',name:()=>'輪蔵',plans:[hall],max:1,top:9,underDeck:true,tris:{high:5500,phone:2300,crown:1500},mark:()=>MARK,build:(kit,p,skin)=>(p.plan===hall?build:lobby)(kit,p,skin),movers:(_,skin)=>drumParts(skin),rule:drumRule};
export default kind;
