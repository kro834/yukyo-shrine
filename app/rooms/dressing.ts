import type {Kit} from '../build-kit.ts';
import type {Obstacle} from '../movement.ts';
import type {Room} from '../shrine-layout.ts';
import type {StageId} from '../stage-profile.ts';
import type {MaterialKey} from '../world-materials.ts';
import {seededRandom} from '../seeded-random.ts';
import {ALL,NY,NZ,PY,PZ,craft,flowing,slack,type Craft,type V} from './craft.ts';
import {WALL,answers,type Deal} from './plan.ts';
import {fittedWalls,type Setting} from './setting.ts';
import {GROUND,ISLES,OPEN_FLOOR,type Isle} from './islands.ts';
import {TRIFLES,liking,bowl,pad,sacred,trail,type TrifleName} from './things.ts';
import {DIVIDERS,WARES,type DividerName,type Hand,type Ware,type WareName} from './wares.ts';

/** What makes a room out of a hall with one thing in it. The sentence of the room stands in its two corners; this lays everything else
 * round it so that the view from a door has a near side, a middle and a far wall, and the floor says where somebody went.
 *
 * Every night is dealt from the crossings of the house, the views and the ways between them. So a piece with a body is only set down where
 * `answers` stays the same to the letter: a place that would change it is not taken, and the same seed goes on being the same night. */
type Voice={walls:readonly WareName[];dividers:readonly DividerName[];floor:readonly FloorName[];above:readonly Above[]};
type Above=(c:Craft,k:Hand,from:V,to:V)=>void;
const VOICES:Partial<Record<StageId,Voice>>={
  shrine:{walls:['goldscreen','alcove','clothrack','stairchest','bowlshelf','fans','ema','portraits','medicine','paperlamps','trays','bales','kotos','braziers','candlesticks','scrollcase'],dividers:['standing','hangings','reeds'],floor:['runner','felt','supper','slips'],above:[mourning,lengths,holy]},
  outer:{walls:['shoelockers','bicycle','notices','shop','farmtools','desks','washing','crates','portraits','medicine','bales','stairchest','television','clocks'],dividers:['signboard','reeds','hangings'],floor:['chalk','runner','slips','supper'],above:[wishes,lengths,fair]},
  abyss:{walls:['pipes','barrels','oars','ropes','tapers','cairns','tally','boots','hungnet','lockers','crates','sacks','charts'],dividers:['railing','planks','stretched','reeds'],floor:['prints','duckboards','slips'],above:[conduits,canvas]},
  error:{walls:['doors','frames','counted','thousand','cushions','tower','vases','greatclog','narrowing','portraits'],dividers:['threefold','standing'],floor:['rugs','cups'],above:[lintels,cords]},
};
/** What belongs to a sentence comes before anything else of the place. */
const TASTE:Readonly<Record<string,readonly WareName[]>>={
  litter:['goldscreen','portraits'],clogs:['shoelockers','candlesticks'],hearth:['bowlshelf','bales'],loom:['clothrack','stairchest'],dolls:['trays','goldscreen'],drum:['kotos','fans'],bedding:['stairchest','scrollcase'],sleeve:['fans','stairchest'],rope:['ema','bales'],well:['ema','braziers'],trap:['paperlamps','kotos'],hut:['alcove','candlesticks'],bells:['ema','tally'],cranes:['scrollcase','portraits'],
  silk:['farmtools','shop'],float:['paperlamps','washing'],tickets:['clocks','notices'],mill:['shop','crates'],barber:['washing','shop'],phone:['television','portraits'],post:['notices','shoelockers'],umbrellas:['shoelockers','bicycle'],
  boat:['oars','hungnet'],pails:['ropes','barrels'],beds:['boots','lockers'],windlass:['ropes','pipes'],spine:['cairns','tally'],sluice:['charts','sacks'],ribs:['hungnet','oars'],wax:['tapers','cairns'],drop:['tally','cairns'],anchor:['ropes','barrels'],nets:['oars','barrels'],
  twice:['doors','vases'],twelve:['counted','tower'],trapdoor:['doors','greatclog'],nine:['narrowing','cushions'],stairs:['frames','thousand'],boxes:['counted','greatclog'],sewn:['frames','vases'],stage:['narrowing','doors'],
};
/** Sentences that fill the air themselves. */
const AIR:ReadonlySet<string>=new Set(['bells','cranes','umbrellas','nets','ribs','boat','drop','rope','hearth']);
/** Breadth, depth and height of the small things that the sentences ask for by name. */
const SMALL:Record<TrifleName,readonly [w:number,d:number,h:number]>={chest:[1.06,.48,1],leaves:[1.5,.36,1.9],cushions:[.6,.62,.7],mats:[1.3,.38,1.9],umbrellas:[.7,.42,1],buckets:[.9,.44,.6],boxes:[1.1,.52,1],jars:[1.15,.48,.9]};
/** Triangles that a room may have, and what a square metre of mats takes of them. */
const MOST=[13300,3500] as const,MATS=[17,5.6] as const;
/** Half the breadth and thickness of a divider, and how far it stands from the line between two crossings: a body passes on that line, and on both diagonals. */
const THIN=[.59,.05,.485] as const;
/** What share of the triangles that are left may go to the islands, and how many of them a room gets. */
const ISLANDS=[.52,.60] as const,MANY=[3,2] as const;

type Rect={x1:number;x2:number;z1:number;z2:number};
const meet=(a:Rect,b:Rect,gap:number)=>a.x1<b.x2+gap&&a.x2>b.x1-gap&&a.z1<b.z2+gap&&a.z2>b.z1-gap;
const shuffled=<T,>(list:readonly T[],random:()=>number)=>{const out=[...list];for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;};

/** Dresses one room. `own`: the boxes that its sentence has put down, in metres of the world. */
export function dress(kit:Kit,r:Setting,room:Room,deal:Deal,floor:string,own:readonly Obstacle[]){
  const voice=VOICES[kit.stage];if(!voice)return;
  const random=seededRandom(deal.seed^0x5d2e55),cx=(room.x1+room.x2)*2,cz=(room.z1+room.z2)*2,{hw,hd,fine,cave}=r,high=r.high,y=r.floor;
  const hand:Hand={random,between:(a,b)=>a+(b-a)*random(),chance:p=>random()<p,high},rim=WALL+(cave?.42:0),deep=.95-(cave?.42:0);
  const boxes:Obstacle[]=own.map(o=>({...o,minX:o.minX-cx,maxX:o.maxX-cx,minZ:o.minZ-cz,maxZ:o.maxZ-cz})),before=answers(room,boxes),laid:Rect[]=boxes.map(o=>({x1:o.minX,x2:o.maxX,z1:o.minZ,z2:o.maxZ}));
  const made:Craft[]=[],bench=(x:number,z:number,turn:number)=>{const c=craft(kit,cx+x,cz+z,turn,y);made.push(c);return c;},spent=()=>r.triangles()+made.reduce((n,c)=>n+c.triangles,0),kind=fine?0:1,most=MOST[kind]-(floor==='tatami'?hw*hd*4*MATS[kind]:0),room4=(share:number)=>spent()<most*share;
  /** Sets a body down if nobody would notice it who deals the night. */
  const settle=(a:Rect,h:number,gap:number)=>{
    if(laid.some(b=>meet(a,b,gap)))return false;
    if(h>0){const box:Obstacle={minX:a.x1,maxX:a.x2,minZ:a.z1,maxZ:a.z2,maxY:h};boxes.push(box);if(answers(room,boxes)!==before){boxes.pop();return false;}kit.block(cx+(a.x1+a.x2)/2,cz+(a.z1+a.z2)/2,a.x2-a.x1,a.z2-a.z1,h);}
    laid.push(a);return true;
  };
  // Every side has its door in the second cell; where the house has none, the wall may hold something in the middle of the view.
  const doorX=hw%4?0:-2,doorZ=hd%4?0:-2,doors=kit.layout.doors as readonly {x:number;z:number}[]|undefined,shut=(t:number)=>{const x=cx+(t===1?-hw:t===3?hw:doorX),z=cz+(t===0?hd:t===2?-hd:doorZ);return !!doors&&!doors.some(d=>Math.abs(d.x-x)<1&&Math.abs(d.z-z)<1);};
  const fitted=fittedWalls(kit,room);
  type Side={c:Craft;t:number;spans:[number,number][];/** From the line of the wall to the room, and along it. */rect:(x:number,w:number,d:number)=>Rect};
  const sides:Side[]=[0,1,2,3].map(t=>{
    const along=t&1?hd:hw,across=(t&1?hw:hd)-rim,c=bench(t===1?-across:t===3?across:0,t===0?across:t===2?-across:0,t),sign=t<2?1:-1,door=(t&1?doorZ:doorX)*sign,end=along-rim-.02;
    const spans:[number,number][]=shut(t)?[[-end,door-1.75],[door-1.75,door+1.75],[door+1.75,end]]:[[-end,door-1.75],[door+1.75,end]];
    const rect=(x:number,w:number,d:number):Rect=>{const a=(x-w/2)*sign,b=(x+w/2)*sign,p=Math.min(a,b),q=Math.max(a,b);return t===0?{x1:p,x2:q,z1:across-d,z2:across}:t===2?{x1:p,x2:q,z1:-across,z2:-across+d}:t===1?{x1:-across,x2:-across+d,z1:p,z2:q}:{x1:across-d,x2:across,z1:p,z2:q};};
    // A stretch that is as long as two has room for two; what the wall brings along is left alone.
    return {c,t,rect,spans:spans.flatMap(([a,b])=>b-a>5?[[a,(a+b)/2],[(a+b)/2,b]] as [number,number][]:[[a,b]] as [number,number][]).filter(([a,b])=>!fitted.some(f=>f.alongX===!(t&1)&&Math.abs((f.alongX?f.z-cz:f.x-cx)-(t===0||t===3?1:-1)*(f.alongX?hd:hw))<.4&&Math.abs(((f.alongX?f.x-cx:f.z-cz)*sign)-(a+b)/2)<(b-a)/2+1.2))};
  });
  const used=new Set<string>(),taste=TASTE[deal.scene]??[],names=[...taste,...shuffled(voice.walls.filter(n=>!taste.includes(n)),random)],small=[...liking.get(r)??[],...shuffled(Object.keys(SMALL) as TrifleName[],random)];
  const tries=(a:number,b:number,w:number,set:(x:number)=>boolean)=>{for(let i=0;i<5;i++){const x=b-a<=w?(a+b)/2:a+w/2+(b-a-w)*random();if(b-a>=w-.25&&set(x))return x;}return null;};
  const large=(s:Side,[a,b]:[number,number],focal:boolean)=>{
    for(const name of [...names].sort((p,q)=>focal?Number(!!(WARES[q] as Ware).focal)-Number(!!(WARES[p] as Ware).focal):0)){const ware=WARES[name] as Ware;if(used.has(name)||ware.d>deep||ware.h>high-.05)continue;
      const x=tries(a,b,ware.w,q=>settle(s.rect(q,ware.w,ware.d||.34),ware.d?ware.h:0,.12));if(x===null)continue;used.add(name);s.c.pose({x},()=>ware.make(s.c,hand));return true;}
    return false;
  };
  const little=(s:Side,[a,b]:[number,number])=>{for(const name of small){const [w,d,h]=SMALL[name];if(used.has(name)||d>deep||h>high-.05)continue;const x=tries(a,b,w,q=>settle(s.rect(q,w,d),h,.12));if(x===null)continue;used.add(name);const body=s.c.block;s.c.block=()=>{};s.c.pose({x},()=>TRIFLES[name](r,Object.assign(s.c,{deep,x:true,z:true}),0));s.c.block=body;return true;}return false;};
  // A thin thing two steps inside a door, beside the way: the near side of the picture.
  const free=[[1,-1],[-1,1]] as const,corners=kit.stage==='error'?([-1,1] as const).map(s=>[s,own.length&&(own[0].minZ+own[0].maxZ)/2>cz?-1:1] as const):free;
  let stood='';
  for(const [sx,sz] of corners){
    if(!room4(.90)||!hand.chance(.85))continue;const flip=hand.chance(.5),spots:[number,number,boolean][]=[[hw-4,hd-2-THIN[2],false],[hw-2-THIN[2],hd-4,true]];if(flip)spots.reverse();
    for(const [px,pz,upright] of spots){const x=px*sx,z=pz*sz,a=upright?THIN[1]:THIN[0],b=upright?THIN[0]:THIN[1];if(Math.abs(x-doorX)-a<.72||Math.abs(z-doorZ)-b<.72||!settle({x1:x-a,x2:x+a,z1:z-b,z2:z+b},1.7,.95))continue;const kinds=voice.dividers.filter(n=>n!==stood),name=kinds[Math.floor(random()*kinds.length)],c=bench(x,z,upright?1:0);stood=name;c.pose({},()=>DIVIDERS[name](c,hand));break;}
  }

  // Islands where four cells meet, between the ways: without them everything stands along the walls and the middle is a dance floor.
  const isles:Rect[]=[];
  {const own=seededRandom(deal.seed^0x31a7c9),mats=MOST[kind]-most,end=Math.max(spent()+Math.max(0,most-spent())*ISLANDS[kind],Math.min(spent()+(fine?2400:750),(fine?14200:4050)-mats)),luck:Hand={random:own,between:(a,b)=>a+(b-a)*own(),chance:p=>own()<p,high},list=shuffled(OPEN_FLOOR[kit.stage]??[],own),spots:[number,number][]=[];
    for(let x=4-hw;x<hw-3;x+=4)for(let z=4-hd;z<hd-3;z+=4)if(x||z)spots.push([x,z]);
    // In a room whose sentence is dear two cheap groups say more than one dear one.
    const share=(end-spent())/2;if(share<(fine?1500:500))list.sort((p,q)=>Number(ISLES[p].cost[kind]>share)-Number(ISLES[q].cost[kind]>share));
    const seat=(isle:Isle,x:number,z:number,t:number)=>{
      const rects=isle.bodies.map(([a,b,w,d]):Rect=>{const [p,q]=t===0?[a,b]:t===1?[-b,a]:t===2?[-a,-b]:[b,-a],[u,v]=t&1?[d,w]:[w,d];return {x1:x+p-u/2,x2:x+p+u/2,z1:z+q-v/2,z2:z+q+v/2};});
      if(rects.some(a=>laid.some(b=>meet(a,b,.95))))return null;const n=boxes.length;rects.forEach((a,i)=>boxes.push({minX:a.x1,maxX:a.x2,minZ:a.z1,maxZ:a.z2,maxY:isle.bodies[i][4]}));if(rects.length&&answers(room,boxes)!==before){boxes.length=n;return null;}return rects;
    };
    // Those beside the way in come first: they are what one sees from the door.
    for(const [x,z] of shuffled(spots,own).sort((p,q)=>Math.hypot(...p)-Math.hypot(...q))){
      if(isles.length>=MANY[kind])break;const area:Rect={x1:x-GROUND,x2:x+GROUND,z1:z-GROUND,z2:z+GROUND};if(laid.some(b=>meet(area,b,0)&&!(b.x2-b.x1<.11||b.z2-b.z1<.11)))continue;
      const from=Math.floor(own()*4);let done=false;
      for(const name of list.filter(n=>!used.has(n))){for(let i=0;i<4&&!done;i++){const t=(from+i)%4,isle:Isle=ISLES[name];if(spent()+isle.cost[kind]>end)break;const rects=seat(isle,x,z,t);if(!rects)continue;
          for(const [j,a] of rects.entries())kit.block(cx+(a.x1+a.x2)/2,cz+(a.z1+a.z2)/2,a.x2-a.x1,a.z2-a.z1,isle.bodies[j][4]);const c=bench(x,z,t);c.pose({},()=>isle.make(c,luck,floor==='tatami'));laid.push(area,...rects);isles.push(area);used.add(name);done=true;}
        if(done)break;}
    }
  }

  // One large thing on every wall, the first of them pale: whatever door one comes in by, something answers from the other side.
  const rest:[Side,[number,number]][]=[];let walls=0;
  for(const s of shuffled(sides,random)){const pale=walls++<1,spans=shuffled(s.spans,random).sort((p,q)=>Number(Math.abs(q[0]+q[1])<.1)-Number(Math.abs(p[0]+p[1])<.1));let done=false;for(const span of spans){if(!done&&room4(fine?.80:.68))done=large(s,span,pale);else rest.push([s,span]);}}

  // Something on the floor leads from a door to the large piece.
  const m=bench(0,0,0),{main}=r,[wx,,wz]=main.world([0,0,0]),gx=wx-cx,gz=wz-cz,near=main.half+.35,way=Math.sign(gz)||1,start:V=[doorX+hand.between(-.1,.1),0,-way*(hd-1.1)],turnAt:V=[doorX*.6+gx*.12,0,gz*.25],goal:V=[gx-Math.sign(gx)*near,0,gz-Math.sign(gz)*Math.min(near,1.1)];
  const path=flowing([start,turnAt,goal],8),clear=(x:number,z:number,g:number)=>Math.abs(x)<hw-.5&&Math.abs(z)<hd-.5&&!laid.some(b=>x>b.x1-g&&x<b.x2+g&&z>b.z1-g&&z<b.z2+g);
  const soft=floor==='tatami',list=voice.floor.filter(n=>!(soft&&(n==='chalk'||n==='duckboards'))&&!(isles.length&&(n==='felt'||n==='rugs'||n==='supper'))),first=list[Math.floor(random()*list.length)];
  if(fine||room4(.93))FLOORS[first](m,hand,path,clear,soft);if(fine&&room4(.95)&&first!=='slips'&&kit.stage!=='error'&&hand.chance(.3))FLOORS.slips(m,hand,path,clear);

  // Under the ceiling something goes across the way in, never lower than a raised arm reaches.
  if(r.roofed&&high>2.72&&!AIR.has(deal.scene)&&room4(.9)){const [sx,sz]=corners[Math.floor(random()*corners.length)],z=sz*(hd-4+.02);voice.above[Math.floor(random()*voice.above.length)](m,hand,[sx*(hw-rim-.05),high,z],[sx>0?doorX-1.2:doorX+1.2,high,z]);}
  for(const [s,span] of shuffled(rest,random)){if(!room4(.90))break;const wide=span[1]-span[0]>2.4;if(wide&&hand.chance(.55)&&large(s,span,false))continue;if(hand.chance(.9))little(s,span);}
  for(const c of made)c.done();
}

type Clear=(x:number,z:number,gap:number)=>boolean;
type Floor=(c:Craft,k:Hand,path:readonly V[],clear:Clear,soft:boolean)=>void;
/** Which way a path goes at one of its points: the angle that turns −z along it. */
const heading=(path:readonly V[],i:number)=>{const p=path[Math.max(0,i-1)],q=path[Math.min(path.length-1,i+1)];return Math.atan2(-(q[0]-p[0]),-(q[2]-p[2]));};
const FLOORS={
  /** Mats laid end to end in a hurry; on a floor of mats a length of cloth that was too short to reach the middle. */
  runner(c,k,path,clear,soft){
    if(soft){const end=path.findIndex(p=>Math.hypot(p[0],p[2])<1.35),line=path.filter((p,i)=>clear(p[0],p[2],.1)&&i%2===0&&(end<0||i<end));if(line.length>4)trail(c,line.map(([x,,z])=>[x+k.between(-.12,.12),.004,z] as V),.78,k.chance(.7)?'linen':'red',.012,k.random()*6);return;}
    let run=0,last=path[0];for(let i=1;i<path.length-1;i++){run+=Math.hypot(path[i][0]-last[0],path[i][2]-last[2]);last=path[i];if(run<1.72)continue;run=0;const [x,,z]=last;if(!clear(x,z,.75))continue;c.pose({x:x+k.between(-.07,.07),z,ry:heading(path,i)+k.between(-.09,.09)},()=>{c.box(0,.008,0,.88,.012,1.70,'tatami',ALL&~NY);for(const s of [-1,1])c.box(s*.425,.0095,0,.045,.013,1.70,'black',PY);});}
  },
  /** One large mat between the door and the middle, a little askew; over mats a white cloth, as it is laid under what must not touch the floor. */
  felt(c,k,path,_clear,soft){const p=path[0];c.pose({x:p[0]*.8+k.between(-.2,.2),z:Math.sign(p[2])*Math.min(Math.abs(p[2])-1.6,2.75),ry:k.between(-.12,.12)},()=>{const w=3.1,d=2.3,key:MaterialKey=soft?'linen':'tatami',n=soft?1:4;for(let i=0;i<n;i++)c.box(-w/2+w*(i+.5)/n,.006,0,w/n-.012,.008,d,key,ALL&~NY);
    for(const s of [-1,1]){c.box(0,.0078,s*(d/2-.05),w,.009,.055,soft?'black':'tatamiTrim',PY);c.box(s*(w/2-.03),.0078,0,.055,.009,d-.15,soft?'black':'tatamiTrim',PY);}
    // One corner has been folded back, to look at what lies under it.
    c.sheet(c.fine?6:3,c.fine?4:2,(u,v)=>{const r=.62*(1-v);return [w/2-r*u-.02,.014+.07*Math.sin(Math.PI*(u*.5+.5*v)),d/2-r*(1-u)-.02];},'paper');});},
  /** Cushions round a tray for four; the fifth stands behind the others and faces away. */
  supper(c,k,path,clear){
    const spots=[...Array(8)].map((_,i)=>path[4+i]).filter(p=>p&&clear(p[0],p[2],1.2)&&Math.hypot(p[0],p[2])>2.1);const p=spots[Math.floor(k.random()*spots.length)]??path[3];c.pose({x:p[0]+k.between(-.3,.3),z:p[2],ry:k.between(-.4,.4)},()=>{c.box(0,.008,0,.62,.014,.62,'black',ALL&~NY);c.box(0,.017,0,.56,.006,.56,'red',PY);
      for(let i=0;i<4;i++){const a=i*Math.PI/2+.02*i;pad(c,.52,.08,.50,i===2?'tatamiTrim':'linen',{x:Math.cos(a)*.86,z:Math.sin(a)*.86,ry:-a+k.between(-.12,.12)},.5);bowl(c,{x:Math.cos(a)*.20,y:.02,z:Math.sin(a)*.20},.055,.05,'black',i===1?'paper':'red');}
      pad(c,.52,.08,.50,'black',{x:1.55,z:1.15,ry:.7},.6);c.pose({x:1.55,z:.62,rx:Math.PI/2*0,y:.0},()=>c.lathe([[.055,.0],[.05,.045],[.02,.05],[0,.05]],c.fine?10:6,'black'));});
  },
  /** Slips of paper: thinly at the door, thicker towards the thing they fell from. The middle belongs to the bead that may lie there. */
  slips(c,k,path,clear){const n=c.fine?26:9;for(let i=0;i<n;i++){const t=Math.sqrt(k.random()),p=path[Math.min(path.length-1,Math.floor(t*path.length))],x=p[0]+k.between(-.7,.7)*(1.4-t),z=p[2]+k.between(-.5,.5);if(!clear(x,z,.12)||Math.hypot(x,z)<.95)continue;c.pose({x,y:.004+i*.0004,z,ry:k.random()*6.28,rx:k.between(-.02,.02)},()=>c.sheet(1,2,(u,v)=>[(u-.5)*.085,.002+(i%4?0:.035*Math.sin(v*Math.PI)),(v-.5)*.25],i%9===4?'red':'paper',true));}},
  /** Hopping squares in chalk, from the door on. The last ring is drawn where nobody could land. */
  chalk(c,k,path,clear){const ring=(x:number,z:number)=>{if(clear(x,z,.05))c.sheet(c.fine?20:10,1,(u,v)=>{const a=u*Math.PI*2,r=.235+(v-.5)*.022+.006*Math.sin(a*5+x);return [x+Math.cos(a)*r,.0035,z-Math.sin(a)*r];},'paper',true);};let at=3;const [x0,,z0]=path[2],a=heading(path,3),s=Math.sin(a),q=Math.cos(a);
    for(let i=0;i<9;i++){const l=i*.52,two=i%3===2;for(const o of two?[-.27,.27]:[0])ring(x0-s*l+q*o,z0-q*l-s*o);at=l;}ring(x0-s*(at+2.1)+q*.2,z0-q*(at+2.1)-s*.2);const [px,,pz]=[x0+q*.6,0,z0-s*.6];c.box(px,.012,pz,.05,.022,.022,'paper',ALL&~NY);void k;},
  /** Wet prints of bare feet. They are all of the left one. */
  prints(c,k,path,clear){const oval=(x:number,z:number,a:number,b:number)=>c.sheet(c.fine?10:6,1,(u,v)=>[x+Math.cos(u*6.2832)*a*v,.0035,z-Math.sin(u*6.2832)*b*v],'black',true);let run=.4,last=path[0];const line=flowing(path.filter((_,i)=>i%4===0),14);for(let i=1;i<line.length;i++){run+=Math.hypot(line[i][0]-last[0],line[i][2]-last[2]);last=line[i];if(run<.58)continue;run=0;if(!clear(last[0],last[2],.15))continue;c.pose({x:last[0]+k.between(-.03,.03),z:last[2],ry:heading(line,i)+k.between(-.08,.08)},()=>{oval(0,-.055,.046,.062);oval(.012,.055,.022,.075);oval(.004,.105,.032,.036);if(c.fine)for(let j=0;j<4;j++)oval(-.036+j*.024,-.135+.008*j*j*.6,.010,.013);});}},
  /** Boards on battens, as they are laid over a floor that stands under water. */
  duckboards(c,k,path,clear){let run=.6,last=path[0];for(let i=1;i<path.length;i++){run+=Math.hypot(path[i][0]-last[0],path[i][2]-last[2]);last=path[i];if(run<1.5||!clear(last[0],last[2],.7))continue;run=0;c.pose({x:last[0]+k.between(-.05,.05),z:last[2],ry:heading(path,i)+k.between(-.10,.10)},()=>{const n=c.fine?9:5;for(let j=0;j<n;j++)if(j!==n-3||!k.chance(.6))c.box(k.between(-.02,.02),.030,-.66+j*1.32/(n-1),.74,.016,1.02/n,'wood',ALL&~NY);for(const s of [-1,1])c.box(s*.27,.012,0,.06,.022,1.42,'dark',ALL&~NY);});}},
  /** A rug on a rug on a rug. Whoever counts them from the edge and from the middle finds two numbers. */
  rugs(c){const w=3.5,keys:MaterialKey[]=['black','red','paper','red','black','gold','red','black'],n=c.fine?8:6;c.pose({},()=>{for(let i=0;i<n;i++){const s=w*.78**i;c.box(0,.005+i*.0016,0,s,.006,s,keys[i],PY);}});},
  /** The same cup at the same distance, from the door to the thing at the end; only the cups grow smaller. */
  cups(c,_k,path,clear){let run=.3,last=path[0],i=0;const line=flowing(path.filter((_,j)=>j%4===0),12);for(const p of line){run+=Math.hypot(p[0]-last[0],p[2]-last[2]);last=p;if(run<.42)continue;run=0;const s=.93**i++;if(clear(p[0],p[2],.15))c.lathe([[.05*s,0],[.075*s,.10*s],[.066*s,.10*s],[0,.03*s]],c.fine?9:5,i%2?'paper':'red',{x:p[0],z:p[2]});}},
} satisfies Record<string,Floor>;
type FloorName=keyof typeof FLOORS;

/** Black and white, as it hangs round a house in which somebody has died. */
function mourning(c:Craft,k:Hand,p:V,q:V){
  const low=2.42,n=Math.round(Math.abs(q[0]-p[0])/.46),red=k.chance(.35);c.pose({},()=>{c.pole([p[0],p[1]-.03,p[2]],[q[0],p[1]-.03,p[2]],.022,'dark',5);
    for(let i=0;i<n;i++){const a=p[0]+(q[0]-p[0])*i/n,b=p[0]+(q[0]-p[0])*(i+1)/n;c.sheet(c.fine?3:1,c.fine?2:1,(u,v)=>{const t=(i+u)/n;return [a+(b-a)*u,p[1]-.03-(p[1]-.03-low-.10*Math.sin(Math.PI*((t*3)%1)))*v,p[2]+.035*Math.sin(t*n*2.2)*(.3+v)];},i%2?'paper':red?'red':'black');}
    for(let j=1;j<3;j++){const x=p[0]+(q[0]-p[0])*j/3;c.limb([[x,p[1]-.05,p[2]-.05],[x,low+.12,p[2]-.06]],.012,3,'red',false);c.lathe([[0,-.10],[.04,-.10],[.03,0],[0,.03]],6,'red',{x,y:low+.11,z:p[2]-.06});}});
}
/** Lengths of cloth over poles, as a dyer hangs them to dry. */
function lengths(c:Craft,k:Hand,p:V,q:V){
  const keys=(['linen','paper','red','linen','gold','black'] as const),n=Math.round(Math.abs(q[0]-p[0])/.9),from=Math.floor(k.random()*6);c.pose({},()=>{for(let l=0;l<2;l++){const z=p[2]+(l-.5)*.75,y=p[1]-.10;c.pole([p[0],y,z],[q[0],y,z],.02,'wood',5);for(let i=0;i<n;i++){if((i*3+l+from)%5===0)continue;const x=p[0]+(q[0]-p[0])*(i+.5+k.between(-.1,.1))/n,w=k.between(.40,.62),key=keys[(i*(l+1)+from)%6];for(const s of [-1,1]){const low=Math.max(2.42,y-k.between(.45,.95));c.sheet(c.fine?6:3,c.fine?3:1,(u,v)=>[x+(u-.5)*w*s,y+.024-(y-low)*v,z+s*(.024+.05*v)+.028*Math.sin(u*11+i)*v],key,!c.fine);}}}});
}
/** A new rope of straw between the walls, thick in the middle, with its paper lightnings: whoever hung it stood on the inner side. */
function holy(c:Craft,k:Hand,p:V,q:V){c.pose({},()=>{sacred(c,[p[0],p[1]-.06,p[2]],[q[0],p[1]-.06,p[2]+k.between(-.6,.6)],Math.min(.30,(p[1]-2.85)*.6+.05),c.fine?7:5,.055);const y=p[1]-.08;for(let i=0;i<(c.fine?6:3);i++){const x=p[0]+(q[0]-p[0])*(i+1)/((c.fine?6:3)+1);c.limb([[x,y-.12,p[2]],[x+.02,y-.30,p[2]+.02],[x+k.between(-.05,.05),Math.max(2.42,y-.55),p[2]]],s=>.03*(1-s*.8),4,'rope',false);}});}
/** The lanterns of a fair, red and white by turns, none of them lit. The last one is folded flat. */
function fair(c:Craft,k:Hand,p:V,q:V){
  c.pose({},()=>{for(let l=0;l<2;l++){const z=p[2]+(l-.5)*.9,y=p[1]-.05,n=c.fine?9:5,line=slack([p[0],y,z],[q[0],y,z+k.between(-.4,.4)],.10,c.fine?12:6);c.limb(line,.008,3,'black',false);for(let i=0;i<n;i++){const o=slack(line[0],line[line.length-1],.10,40)[Math.round((i+.5)/n*40)],flat=i===n-1&&l===1,h=flat?.05:Math.min(.32,o[1]-.06-2.40),m=c.fine?8:6;if(h<=0)continue;const top=o[1]-.06;c.lathe([[.06,top-h],[.125,top-h*.75],[.135,top-h*.5],[.125,top-h*.25],[.06,top]],m,(i+l)%2?'red':'paper',{x:o[0],z:o[2]});for(const y1 of [top-h,top])c.lathe([[0,y1-.012],[.066,y1-.012],[.066,y1+.016],[0,y1+.016]],m,'black',{x:o[0],z:o[2]});}}});
}
/** A sheet of canvas tied under a leak. It has filled. */
function canvas(c:Craft,k:Hand,p:V,q:V){
  const w=Math.min(3.4,Math.abs(q[0]-p[0])),x=(p[0]+q[0])/2+k.between(-.5,.5),y=p[1]-.10,z=p[2],d=2.2,sag=Math.max(.04,y-2.46);c.pose({},()=>{const at=(u:number,v:number):V=>[x+(u-.5)*w*(1-.10*Math.sin(Math.PI*v)),y-sag*Math.max(0,Math.sin(Math.PI*u)*Math.sin(Math.PI*v))**.7-.03*Math.sin(u*19)*Math.sin(v*5),z+(v-.5)*d*(1-.12*Math.sin(Math.PI*u))];c.sheet(c.fine?12:6,c.fine?8:4,at,'linen');
    for(const u of [0,1])for(const v of [0,1]){const o=at(u,v);c.limb([o,[o[0]+(u-.5)*.7,p[1]-.01,o[2]+(v-.5)*.5]],.010,4,'rope',false);}c.pole([x-w/2-.3,p[1]-.05,z-d/2],[x+w/2+.3,p[1]-.05,z-d/2],.035,'rust',c.fine?8:5);});
}
/** Cords for lamps at the same distance, each longer than the last by the same measure. No lamp hangs on any of them. */
function cords(c:Craft,_k:Hand,p:V,q:V){
  const nx=c.fine?13:7,nz=c.fine?4:2,s=Math.sign(p[2])||1;c.pose({},()=>{for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=p[0]+(q[0]-p[0])*(i+.5)/nx,z=p[2]-s*j*.42,low=2.42+(p[1]-2.5)*(1-(i+j*nx)/(nx*nz));c.box(x,(p[1]+low)/2,z,.012,p[1]-low,.012,'black',ALL&~PY);c.box(x,low,z,.045,.07,.045,i===nx-1&&j===nz-1?'gold':'black');c.box(x,p[1]-.012,z,.10,.02,.10,'paper',ALL&~PY);}});
}
/** Lines from wall to wall with strips of paper, a wish on each. They were written and hung on the same day, in one hand. */
function wishes(c:Craft,k:Hand,p:V,q:V){
  c.pose({},()=>{for(let l=0;l<(c.fine?3:2);l++){const z=p[2]+(l-1)*.62,y=p[1]-.05-.03*l,line=slack([p[0],y,z],[q[0],y,z+k.between(-.8,.8)],.10,c.fine?14:7);c.limb(line,.006,3,'rope',false);const n=c.fine?19:8;for(let i=0;i<n;i++){const t=(i+.5)/n,o=slack(line[0],line[line.length-1],.10,40)[Math.round(t*40)],h=Math.min(.34,o[1]-2.38),w=k.between(-.3,.3);if(h<.12)continue;c.sheet(1,2,(u,v)=>[o[0]+(u-.5)*.075*Math.cos(w),o[1]-h*v,o[2]+(u-.5)*.075*Math.sin(w)+.03*v*v*Math.sin(i)],(['paper','red','paper','gold','linen','paper'] as const)[(i+l)%6]);}}});
}
/** Pipes in straps, and hooks on chains that hang from them. */
function conduits(c:Craft,k:Hand,p:V,q:V){
  const n=c.fine?8:5,y=p[1]-.13;c.pose({},()=>{c.pole([p[0],y,p[2]],[q[0],y,p[2]],.075,'rust',n);c.pole([p[0],y+.03,p[2]+.26],[q[0],y+.03,p[2]+.26],.04,'steel',n);const m=5;for(let i=0;i<m;i++){const x=p[0]+(q[0]-p[0])*(i+.4)/m;c.box(x,y+.02,p[2]+.13,.04,.03,.46,'steel');for(const s of [-.08,.34])c.box(x,y+.09,p[2]+s,.018,.16,.018,'steel');
      if(i%2)continue;const low=2.44+.10*(i%4),z=p[2]-.02;const links=c.fine?Math.floor((y-.1-low)/.055):0;if(links>0)for(let j=0;j<links;j++)c.pose({x:x+.2,y:y-.10-j*.055,z,ry:j%2?Math.PI/2:0},()=>{for(const s of [-1,1])c.box(s*.014,0,0,.007,.06,.007,'steel');});else c.box(x+.2,(y+low)/2,z,.016,Math.max(.02,y-low),.016,'steel');c.limb([[x+.2,low+.03,z],[x+.2,low-.02,z],[x+.17,low-.06,z],[x+.13,low-.03,z]],.010,4,'steel');}
    void k;});
}
/** The rail and the lattice over a pair of doors, without the doors; again after half the way, and after half of that. */
function lintels(c:Craft,k:Hand,p:V,q:V){
  const s=Math.sign(p[2])||1,n=c.fine?22:9,w=Math.abs(q[0]-p[0]),mid=(p[0]+q[0])/2;c.pose({},()=>{let z=p[2],gap=1.28;for(let i=0;i<(c.fine?4:3);i++){const low=2.40,up=p[1]-.01;c.box(mid,low+.05,z,w,.10,.10,'red');c.box(mid,up-.03,z,w,.06,.07,'red');c.box(mid,(low+up)/2+.03,z,w,.016,.024,'dark');for(let j=0;j<=n;j++)c.box(mid-w/2+w*j/n,(low+.10+up)/2,z,j%6?.016:.06,up-low-.12,j%6?.022:.07,j%6?'dark':'red',NZ|PZ);z-=s*gap;gap/=2;}});void k;
}
