import * as THREE from 'three';
import type {Cell} from '../shrine-layout.ts';
import {RAIL} from '../layout-envelope.ts';
import {DIR,type Dir} from '../corridor-plans.ts';
import {mountainArea,mountainOutdoor} from '../mountain-plan.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../static-batch.ts';
import {bench,type Bench,type P3} from '../structures/joinery.ts';
import {circusCeiling,circusCentral} from '../circus-scenery.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';
import {BOAT,bayOf,boatCeiling,coffered,covered,lid,seam,veranda,wayOf,type Way} from './cells.ts';

/** Lacquer that still reads as red by the light of one paper lamp; the cedar red of the beams would be black there. */
const VERMILION:MaterialKey='vermilion';
const DOWN_X=NY|PX|NX,DOWN_Z=NY|PZ|NZ,SIDES=ALL&~PY&~NY;
/** What makes a hall, a low passage, a file of gates and a crossing: columns and coffers, the ceiling like the bottom of a
 * boat, torii, the raised coffer with its lamp. */
export function* raiseSections(kit:Kit):Generator<void>{
  const {layout}=kit;if(!layout.plan){yield;return;}
  const red=new Set(layout.plan.buildings.filter(b=>b.form==='ohiroma').map(b=>b.index));
  for(const c of layout.cells){
    const s=c.section;if(s!=='hall'&&s!=='torii'&&s!=='crossing'&&s!=='low')continue;
    kit.stand(c.x,c.z);
    if(s==='hall')buildHall(kit,c,red.has(c.building??-1));
    else if(s==='torii')buildGates(kit,c);
    else if(s==='crossing'){if(coffered(kit,c))buildCoffer(kit,c);}
    else if(boatCeiling(kit,c))buildBoat(kit,c);
    yield;
  }
}

/* ---- 百柱の間 and every other hall ---- */
type Column={shaft:MaterialKey;foot:MaterialKey;arms:MaterialKey|null;square?:boolean};
function columnOf(kit:Kit,c:Cell,red:boolean):Column{
  if(kit.hotel)return {shaft:'parallelTiles',foot:'hotelBrass',arms:null,square:true};
  if(kit.parallel)return {shaft:'parallelTiles',foot:'steel',arms:null,square:true};
  if(kit.mountain)return {shaft:'wood',foot:'concrete',arms:'wood',square:true};
  if(kit.circus)return {shaft:'circusIvoryPaint',foot:'circusBrass',arms:'circusPaint'};
  if(kit.gothic)return {shaft:'stone',foot:'stone',arms:null};
  if(c.kind==='cave')return {shaft:'rock',foot:'rock',arms:null};
  if(kit.stage==='abyss')return {shaft:'stone',foot:'stone',arms:'wood'};
  if(c.kind==='factory')return {shaft:'rust',foot:'steel',arms:'steel'};
  if(c.kind==='bath')return {shaft:'tile',foot:'stone',arms:'wood'};
  if(c.kind==='cistern')return {shaft:'stone',foot:'stone',arms:'concrete'};
  return {shaft:red?VERMILION:'wood',foot:'stone',arms:red?VERMILION:'wood'};
}
/** Height that the columns of a hall carry something at: the ceiling, or a bare frame under the open sky. */
const hallTop=(kit:Kit,c:Cell)=>covered(kit,c)?seam(kit,c):Math.min(c.h,5.6);
function buildHall(kit:Kit,c:Cell,red:boolean){
  const {layout}=kit,x=c.x*4,z=c.z*4,b=bench(kit,x,z),fine=!kit.mobile,hall=(dx:number,dz:number)=>layout.grid.get((c.x+dx)+','+(c.z+dz))?.section==='hall',east=hall(1,0),south=hall(0,1);
  const over=covered(kit,c),h=hallTop(kit,c),own=!kit.hotel&&!kit.parallel&&!kit.mountain,central=kit.circus&&circusCentral(x,z);
  if(east&&south&&hall(1,1)&&!central)buildColumn(kit,b,c,columnOf(kit,c,red),h);
  if(!own||central){b.done();return;}
  if(c.kind==='cave'&&!kit.gothic&&!kit.circus){if(c.lamp)hangDrum(kit,b,c,veranda(kit,c)?h:kit.site.cave.heightAt(x,z));b.done();return;}
  const works=c.kind==='factory'||c.kind==='cistern'||c.kind==='bath',beam:MaterialKey=works?'steel':columnOf(kit,c,red).arms??'wood';
  if(kit.circus)buildTent(kit,b,c,h);
  else if(kit.gothic){
    lid(kit,c,'stone',h,.18);
    // Between two columns or two walls a rib ends in stone. Over a rail or the mouth of a way it would end in the air: there a corbel takes it.
    const beyond=(dx:number,dz:number,d:Dir)=>{const n={x:c.x+dx,z:c.z+dz},on=layout.grid.get((n.x+DIR[d][0])+','+(n.z+DIR[d][1]));return on?on.section==='hall'?'column':'way':bayOf(kit,n as Cell,d)?'way':'wall';};
    const ends=(dx:number,dz:number,far:Dir,near:Dir)=>[near,far].map(d=>{const one=beyond(0,0,d),two=beyond(dx,dz,d);return one!==two||one==='way';}) as [boolean,boolean];
    if(east){archRib(b,h,1,fine);ends(1,0,2,3).forEach((bare,i)=>{if(bare)corbel(b,2,(i*2-1)*1.92,fine);});}
    if(south){archRib(b,h,0,fine);ends(0,1,0,1).forEach((bare,i)=>{if(bare)corbel(b,(i*2-1)*1.92,2,fine);});}
  }else{
    if(over)lid(kit,c,works?'concrete':kit.stage==='abyss'&&(c.kind==='yokocho'||c.kind==='field')?'rock':'dark',h);
    // Beams along x run through, those along z end at them and hang a finger higher: no two faces share a plane where they cross.
    // Under the open sky the frame shows its upper side as well, to whoever stands on a higher terrace.
    const top=over?0:PY;if(south)b.box(0,h-.16,2,4,.32,.24,beam,DOWN_Z|top);if(east)b.box(2,h-.15,0,.24,.30,3.76,beam,DOWN_X|top);
    // Its lamp has no boards to hang from: one beam goes from side to side where both sides bear it.
    if(!over&&c.lamp){const along=!(east&&hall(-1,0))&&(south&&hall(0,-1));b.box(0,h-.08,0,along?.12:3.76,.16,along?3.76:.12,beam,(along?DOWN_X:DOWN_Z)|PY);}
    if(fine&&over){b.box(0,h-.08,0,3.76,.16,.12,beam,DOWN_Z);for(const v of [-.97,.97])b.box(0,h-.07,v,.12,.14,1.82,beam,DOWN_X);}
    // Where the hall looks into a garden the last beam lies over the rail.
    DIR.forEach(([dx,dz],d)=>{const deep=dx?.31:.33;if(bayOf(kit,c,d as Dir))kit.box(x+dx*1.80,h-deep/2,z+dz*1.80,dx?.2:4,deep,dx?4:.2,beam,NY|(dx?PX|NX:PZ|NZ));});
  }
  if(c.lamp&&!kit.circus)hangDrum(kit,b,c,h);
  b.done();
}
function buildColumn(kit:Kit,b:Bench,c:Cell,o:Column,h:number){
  const fine=!kit.mobile,[x,,z]=b.at([2,0,2]);kit.block(x,z,.5,.5,c.h);
  if(kit.mountain){buildProp(kit,b,c,o,h);return;}
  if(o.square){
    b.box(2,h/2,2,.46,h,.46,o.shaft,SIDES);b.box(2,.07,2,.52,.14,.52,o.foot,ALL&~NY);b.box(2,h-.07,2,.52,.14,.52,o.foot,ALL&~PY);
    return;
  }
  const beam=kit.gothic||kit.circus||o.shaft==='rock'?0:.32,top=o.shaft==='rock'?h+.7:h-beam;
  if(o.shaft==='rock'){b.lathe([[.62,-.05],[.36,.5],[.25,1.7],[.38,h-.9],[.95,top]],0,'rock',fine?9:6,2,2);return;}
  if(kit.gothic){
    // A pier of the nave: shaft, ring and a capital from which the ribs spring.
    b.lathe([[.22,.2],[.22,3.05]],0,o.shaft,fine?12:8,2,2);b.lathe([[.22,3.05],[.34,3.3]],0,o.shaft,fine?8:6,2,2);b.box(2,3.36,2,.52,.12,.52,'dark',ALL&~PY);
    b.box(2,.1,2,.60,.2,.60,o.foot,ALL&~NY);b.box(2,(3.42+h)/2,2,.24,h-3.42,.24,o.shaft,SIDES);return;
  }
  b.box(2,.06,2,.60,.12,.60,o.foot,ALL&~NY);
  if(kit.circus){
    b.lathe([[.22,.12],[.22,top]],0,o.shaft,fine?12:8,2,2);
    for(const y of fine?[1.1,2.9]:[1.1])b.lathe([[.235,y],[.235,y+.34]],0,'circusPaint',fine?12:8,2,2);
    b.lathe([[.24,top-.5],[.5,top]],0,'circusBrass',8,2,2);return;
  }
  b.post(2,2,.12,top,.22,o.shaft,false,fine?12:8);
  if(o.arms){bracketArm(b,top,false,o.arms);bracketArm(b,top-.01,true,o.arms);}
}
/** A mine prop ends below its cap log: a shaft that ran on past it would stand on the open terraces like a grave cross. There
 * the logs of a row meet end to end, in a drift they lie in the valley between two vaults, elsewhere right under the ceiling. */
function buildProp(kit:Kit,b:Bench,c:Cell,o:Column,h:number){
  const area=mountainArea(c),open=mountainOutdoor(c),vault=area==='mine'||area==='reservoir',{grid}=kit.layout,alongX=!vault||grid.has((c.x+1)+','+c.z)&&grid.has((c.x-1)+','+c.z);
  const y=open?2.95:vault?2.44:h-.14,half=open?2:vault?.75:.95,at=(t:number,yy:number):P3=>alongX?[2+t,yy,2]:[2,yy,2+t];
  b.box(2,(y-.12)/2,2,.30,y-.12,.30,o.shaft,SIDES);b.box(2,.07,2,.36,.14,.36,o.foot,ALL&~NY);b.box(2,y,2,alongX?half*2:.24,.24,alongX?.24:half*2,o.shaft,ALL);
  if(!kit.mobile)for(const s of [-1,1])b.beam(at(s*.15,y-.68),at(s*.58,y-.12),.11,.11,o.shaft,false);
}
/** A bracket arm that is drawn in towards its underside, across the head of a column. */
function bracketArm(b:Bench,y:number,alongZ:boolean,key:MaterialKey){
  const top=.45,low=.24,a=.09,h=.18,p=(u:number,v:number,yy:number):P3=>alongZ?[2-v,yy,2+u]:[2+u,yy,2+v],g=[p(-top,0,y),p(top,0,y)] as const;
  for(const s of [1,-1])b.quad(key,p(-low*s,a*s,y-h),p(low*s,a*s,y-h),p(top*s,a*s,y),p(-top*s,a*s,y),g);
  for(const s of [1,-1])b.quad(key,p(low*s,a*s,y-h),p(low*s,-a*s,y-h),p(top*s,-a*s,y),p(top*s,a*s,y));
  b.quad(key,p(-low,-a,y-h),p(low,-a,y-h),p(low,a,y-h),p(-low,a,y-h),g);
}
/** A paper drum on a long cord; works hang an iron shade there. */
function hangDrum(kit:Kit,b:Bench,c:Cell,top:number){
  const sides=kit.mobile?8:12,[x,,z]=b.at([0,0,0]),works=!kit.gothic&&(c.kind==='factory'||c.kind==='cistern'||c.kind==='bath');
  if(works){b.lathe([[.40,3.30],[.13,3.52],[.05,3.62]],0,'steel',sides);b.lathe([[0,3.33],[.36,3.33]],0,c.kind==='factory'?'light':'coolLight',sides);b.box(0,(3.6+top)/2,0,.03,top-3.6,.03,'steel',SIDES);kit.fixture(x,3.2,z,undefined,0,0,9);return;}
  const shade=new THREE.CylinderGeometry(.30,.30,.5,sides,1,true).translate(0,3.4,0);shade.userData.surfaceUV='authored';b.geometry(shade,'light');
  // Two hoops of black lacquer close the drum; the light falls through the lower one.
  for(const [y,s] of [[3.65,1],[3.13,-1]] as const)b.lathe(s>0?[[.315,y-.03],[.315,y+.02],[.02,y+.02]]:[[.20,y+.02],[.315,y+.02],[.315,y+.07]],0,'dark',sides);
  b.box(0,(3.67+top)/2,0,.02,top-3.67,.02,'dark',SIDES);kit.fixture(x,3.4,z,undefined,0,.35,9);
}
/** A pointed rib between two bays of a stone hall. `along` 1: over the line at x 2. */
function archRib(b:Bench,h:number,along:0|1,fine:boolean){
  const steps=fine?4:2,spring=3.42,crown=h-.12,path:P2[]=[];
  for(let i=-steps;i<=steps;i++){const t=Math.abs(i)/steps;path.push([i/steps*1.88,crown-(crown-spring)*Math.pow(t,1.9)-(i?.02:0)]);}
  rib(b,path,.11,.20,'stone',(t,y,d)=>along?[2+d,y,-t]:[t,y,2+d]);
}
const corbel=(b:Bench,u:number,v:number,fine:boolean)=>b.lathe([[.03,3.08],[.20,3.34],[.20,3.52]],0,'stone',fine?8:4,u,v);
type P2=readonly [t:number,y:number];
/** A band that follows a line across the way: its underside and both its faces. `place` puts a point of the line, moved
 * `d` along the way, into the bench; it has to keep the hand of (across, up, along). */
function rib(b:Bench,path:readonly P2[],half:number,thick:number,key:MaterialKey|((i:number)=>MaterialKey),place:(t:number,y:number,d:number)=>P3){
  // The outline of the band: every point is moved outwards along the mean of its two neighbours' normals.
  const outer=path.map(([t,y],i)=>{const [ax,ay]=path[Math.max(0,i-1)],[bx,by]=path[Math.min(path.length-1,i+1)],l=Math.hypot(bx-ax,by-ay)||1;return [t-(by-ay)/l*thick,y+(bx-ax)/l*thick] as const;});
  for(let i=0;i+1<path.length;i++){
    const m=typeof key==='function'?key(i):key,[a,c]=[path[i],path[i+1]],[o,q]=[outer[i],outer[i+1]],P=(p:P2,d:number)=>place(p[0],p[1],d);
    b.quad(m,P(a,-half),P(c,-half),P(c,half),P(a,half));
    b.quad(m,P(a,half),P(c,half),P(q,half),P(o,half));b.quad(m,P(c,-half),P(a,-half),P(o,-half),P(q,-half));
  }
}
/** A hall of the circus: four panels of cloth that hang through to the middle, and a frieze above the canvas walls. */
function buildTent(kit:Kit,b:Bench,c:Cell,h:number){
  const sag=.42,k:P3=[0,h-sag,0],q:P3[]=[[-2,h,-2],[2,h,-2],[2,h,2],[-2,h,2]];
  for(let i=0;i<4;i++)b.quad((c.x+c.z+i)&1?'circusRed':'circusIvory',q[i],q[(i+1)%4],k,k,[q[i],k]);
  DIR.forEach(([dx,dz],d)=>{
    const n=kit.layout.grid.get((c.x+dx)+','+(c.z+dz));if(n||bayOf(kit,c,d)||h<4.4)return;
    kit.box(c.x*4+dx*1.95,(h+4.1)/2,c.z*4+dz*1.95,dx?.06:4,h-4.1,dx?4:.06,'circusRed',ALL&~(dx?PZ|NZ:PX|NX)&~PY);
    kit.box(c.x*4+dx*1.90,4.16,c.z*4+dz*1.90,dx?.12:4,.10,dx?4:.12,'circusBrass',ALL&~(dx?PZ|NZ:PX|NX));
  });
}

/* ---- Crossings ---- */
/** A coffer of 2.4 m that rises out of the ceiling where ways meet, with the lamp in it. */
function buildCoffer(kit:Kit,c:Cell){
  const b=bench(kit,c.x*4,c.z*4),fine=!kit.mobile,low=seam(kit,c),top=kit.circus?circusCeiling(c):c.h,half=1.2,works=!kit.gothic&&!kit.circus&&(c.kind==='factory'||c.kind==='bath'||c.kind==='cistern');
  const field:MaterialKey=kit.circus?'circusRed':kit.gothic?'stone':works?'concrete':'dark',frame:MaterialKey=kit.circus?'circusPaint':kit.gothic?'dark':works?'steel':'red',inner:MaterialKey=kit.circus?'circusIvory':kit.gothic?'stone':works?'concrete':'wood';
  // The rim, seen from below; the lid closes the coffer and, from a higher terrace, the whole cell.
  for(const s of [-1,1]){b.box(0,low+.05,s*1.6,4,.10,.8,field,NY);b.box(s*1.6,low+.05,0,.8,.10,2.4,field,NY);}
  lid(kit,c,kit.circus?'circusDark':kit.gothic||works?field:'dark',top,kit.gothic?.18:.24);
  const rise=top-low;for(const s of [-1,1]){b.box(0,low+rise/2,s*(half+.05),2.4,rise,.1,inner,s>0?NZ:PZ);b.box(s*(half+.05),low+rise/2,0,.1,rise,2.4,inner,s>0?NX:PX);}
  // The frame stands a finger before the sides of the coffer: flush with them the two would flicker.
  for(const s of [-1,1]){b.box(0,low-.01,s*1.265,2.68,.16,.15,frame,DOWN_Z);b.box(s*1.265,low,0,.15,.16,2.38,frame,DOWN_X);}
  if(fine&&!works&&!kit.gothic)for(const u of [-1,1])for(const v of [-1,1])b.lathe([[0,low-.125],[.085,low-.09]],0,kit.circus?'circusBrass':'gold',6,u*1.27,v*1.27);
  // Laths across the bottom of the coffer catch the lamp.
  if(fine&&!works&&!kit.circus)for(const s of [-.4,.4]){b.box(0,top-.03,s,2.4,.06,.05,inner,DOWN_Z);}
  b.done();
}

/* ---- Low passages ---- */
type Skin={boards:MaterialKey;ribs:MaterialKey;plate:MaterialKey};
const boatSkin=(kit:Kit,c:Cell):Skin=>kit.circus?{boards:(c.x+c.z)&1?'circusRed':'circusIvory',ribs:'circusMetal',plate:'circusDark'}:kit.gothic?{boards:'concrete',ribs:'stone',plate:'stone'}:{boards:'wood',ribs:'dark',plate:'dark'};
/** 船底天井: level over the middle, sloping down to both walls. The same recipe makes the straight piece between two linings
 * and the corner without one, whose two slopes meet in a hip. */
function buildBoat(kit:Kit,c:Cell){
  const w=wayOf(kit,c),b=bench(kit,c.x*4,c.z*4),fine=!kit.mobile,skin=boatSkin(kit,c),{flat,rib:deep}=BOAT,reach=w.lined?BOAT.reach:BOAT.corner,low=kit.circus?circusCeiling(c):c.h,top=low+deep,slope=BOAT.drop/(reach-flat),far=w.lined?reach+.10:2;
  // Ends of the level board: at a closed side the slope begins, at an open one it runs on to the next cell.
  const [e,west,s,n]=w.open.map(o=>o?2:flat) as [number,number,number,number],x0=-west,x1=e,z0=-n,z1=s,y=(u:number)=>top-Math.max(0,u-flat)*slope;
  const long=w.run===1,mid=long?(z0+z1)/2:(x0+x1)/2;
  if(long){b.quad(skin.boards,[x0,top,z0],[x1,top,z0],[x1,top,mid],[x0,top,mid]);b.quad(skin.boards,[x0,top,mid],[x1,top,mid],[x1,top,z1],[x0,top,z1]);}
  else for(const [a,d] of [[x0,mid],[mid,x1]])b.quad(skin.boards,[a,top,z0],[d,top,z0],[d,top,z1],[a,top,z1],[[a,top,z0],[a,top,z1]]);
  DIR.forEach((_,d)=>{
    if(w.open[d])return;
    // Seen from the middle: `l` and `r` are the sides to the left and right of the one that slopes.
    const at=[(t:number,u:number,yy:number):P3=>[u,yy,t],(t:number,u:number,yy:number):P3=>[-u,yy,-t],(t:number,u:number,yy:number):P3=>[-t,yy,u],(t:number,u:number,yy:number):P3=>[t,yy,-u]][d],r=[2,3,1,0][d],l=r^1;
    const ends=(u:number):[number,number]=>[w.open[l]?-2:-u,w.open[r]?2:u];
    const rows=fine?[flat,(flat+far)/2,far]:[flat,far];
    for(let i=0;i+1<rows.length;i++){const [u,v]=[rows[i],rows[i+1]],[a0,a1]=ends(u),[c0,c1]=ends(v);b.quad(skin.boards,at(c0,v,y(v)),at(c1,v,y(v)),at(a1,u,y(u)),at(a0,u,y(u)),[at(c0,v,y(v)),at(c1,v,y(v))]);}
    const ribAt=(t0:number,t1:number,u0:number,u1:number)=>b.beam(at(t0,u0,y(u0)-deep/2),at(t1,u1,y(u1)-deep/2),.05,deep,skin.ribs,false,false);
    if(w.run>=0){if(fine)for(const t of [-4/3,0,4/3])ribAt(t,t,flat,far);}
    else{const [a0,a1]=ends(flat);b.beam(at(a0,flat,top-deep/2),at(a1,flat,top-deep/2),.06,deep,skin.ribs,true,false);if(fine)ribAt(0,0,flat,far);if(!w.open[r])ribAt(flat,far,flat,far);}
  });
  if(w.run>=0)for(const t of [-4/3,0,4/3])long?b.box(t,top-deep/2,0,.05,deep,flat*2,skin.ribs,fine?DOWN_X:NY):b.box(0,top-deep/2,t,flat*2,deep,.05,skin.ribs,fine?DOWN_Z:NY);
  DIR.forEach(([dx,dz],d)=>{if(w.open[d]&&!sameBoat(kit,w,kit.layout.grid.get((c.x+dx)+','+(c.z+dz))!))endPlate(b,kit,w,d,reach,low,skin);});
  b.done();
}
const sameBoat=(kit:Kit,w:Way,n:Cell)=>w.lined&&boatCeiling(kit,n)&&wayOf(kit,n).lined;
/** The board that ends a low ceiling: cut to its profile below, and reaching up behind the ceiling of whatever comes next. */
function endPlate(b:Bench,kit:Kit,w:Way,d:number,reach:number,low:number,skin:Skin){
  const top=low+BOAT.plate,[right,left]=[[2,3],[3,2],[1,0],[0,1]][d],at=[(t:number,u:number,y:number):P3=>[u,y,t],(t:number,u:number,y:number):P3=>[-u,y,-t],(t:number,u:number,y:number):P3=>[-t,y,u],(t:number,u:number,y:number):P3=>[t,y,-u]][d];
  const foot=low-BOAT.drop,line:P2[]=[...(w.open[left]?[[-2,low]]:[[-2,foot],[-reach,foot],[-BOAT.flat,low]]) as P2[],...(w.open[right]?[[2,low]]:[[BOAT.flat,low],[reach,foot],[2,foot]]) as P2[]];
  for(let i=0;i+1<line.length;i++){
    const [p,q]=[line[i],line[i+1]];
    b.quad(skin.plate,at(q[0],1.985,q[1]),at(p[0],1.985,p[1]),at(p[0],1.985,top),at(q[0],1.985,top),[at(-2,1.985,top),at(2,1.985,top)]);
    b.quad(skin.plate,at(p[0],1.985,p[1]),at(q[0],1.985,q[1]),at(q[0],1.925,q[1]),at(p[0],1.925,p[1]));
    if(!kit.mobile)b.quad(skin.plate,at(p[0],1.925,p[1]),at(q[0],1.925,q[1]),at(q[0],1.925,q[1]+BOAT.rib+.02),at(p[0],1.925,p[1]+BOAT.rib+.02));
  }
}

/* ---- 千本鳥居 ---- */
/** Quarter turns that lay a bench with its z outwards over an edge. */
const ALONG=[3,1,0,2] as const;
const POST=1.64,STRIP={from:1.48,to:1.82,height:3.1} as const;
function buildGates(kit:Kit,c:Cell){
  const w=wayOf(kit,c),x=c.x*4,z=c.z*4,fine=!kit.mobile;
  // Before a bell gate the file leaves out its last gate, which would hang in front of the plate with the two discs.
  const signs=kit.layout.movers.gates,clear=(b:Bench,v:number)=>{const [gx,,gz]=b.at([0,0,v]);return !signs.some(g=>Math.hypot(g.x-gx,g.z-gz)<1.2);};
  if(w.run>=0){
    const b=bench(kit,x,z,w.turn&1);for(const v of fine?[-4/3,0,4/3]:[-1,1])if(clear(b,v))gate(kit,b,c,v);
    b.done();
  }else DIR.forEach((_,d)=>{if(!w.open[d])return;const b=bench(kit,x,z,ALONG[d]);if(clear(b,4/3))gate(kit,b,c,4/3,d>1?.012:0);b.done();});
  // Between the posts and the wall nobody walks. Towards a rail the strip ends with the rail: eyes pass between the gates.
  DIR.forEach(([dx,dz],d)=>{
    if(w.open[d])return;const m=(STRIP.from+STRIP.to)/2,deep=STRIP.to-STRIP.from;
    kit.block(x+dx*m,z+dz*m,dx?deep:4,dx?4:deep,bayOf(kit,c,d)==='rail'?RAIL.height:STRIP.height);
  });
  if(w.run<0)DIR.forEach(([dx,dz],d)=>{if(!w.open[d])return;for(const [sx,sz] of dx?[[0,-1],[0,1]]:[[-1,0],[1,0]]){const side=DIR.findIndex(([a,e])=>a===sx&&e===sz);if(!w.open[side])continue;const m=(STRIP.from+STRIP.to)/2,deep=STRIP.to-STRIP.from;kit.block(x+dx*1.59+sx*m,z+dz*1.59+sz*m,dx?.82:deep,dx?deep:.82,STRIP.height);}});
  if(c.lamp&&!kit.hotel&&!kit.parallel&&!kit.mountain)standAndon(kit,c,w);
}
/** `up`: in a corner two files cross. The beams of one lie a finger higher, so that no two undersides share a plane. */
function gate(kit:Kit,b:Bench,c:Cell,v:number,up=0){
  if(kit.hotel||kit.parallel){portal(kit,b,c,v,up);return;}
  if(kit.mountain){timberSet(kit,b,c,v);return;}
  if(kit.circus){hoop(kit,b,v);return;}
  if(kit.gothic){pointedFrame(kit,b,v);return;}
  torii(kit,b,v,up);
}
function torii(kit:Kit,b:Bench,v:number,up:number){
  const fine=!kit.mobile,sides=fine?8:6;
  for(const s of [-1,1]){b.post(s*POST,v,.35,3.30,.13,VERMILION,false,sides);b.post(s*POST,v,0,.36,.155,'black',false,sides);}
  // 貫, tied through both posts, and 笠木, whose two ends rise.
  b.box(0,2.90+up,v,3.7,.20,.14,VERMILION,fine?ALL&~(PX|NX):DOWN_Z);
  const y0=3.29+up,y1=3.55+up,a=.12,g=[[-1.95,y0,v],[1.95,y0,v]] as const;
  for(const [p,q,lp,lq] of fine?[[-1.95,-1.0,.10,0],[-1.0,1.0,0,0],[1.0,1.95,0,.10]]:[[-1.95,1.95,0,0]]){
    b.quad(VERMILION,[p,y0+lp,v+a],[q,y0+lq,v+a],[q,y1+lq,v+a],[p,y1+lp,v+a],g);b.quad(VERMILION,[q,y0+lq,v-a],[p,y0+lp,v-a],[p,y1+lp,v-a],[q,y1+lq,v-a],g);
    b.quad(VERMILION,[p,y0+lp,v-a],[q,y0+lq,v-a],[q,y0+lq,v+a],[p,y0+lp,v+a],g);if(fine)b.quad('black',[p,y1+lp,v+a],[q,y1+lq,v+a],[q,y1+lq,v-a],[p,y1+lp,v-a],g);
  }
  if(fine)b.box(0,3.145+up,v,.20,.29,.08,VERMILION,PZ|NZ|PX|NX);
}
/** The orchestra has no gods: its file of gates is a file of pointed frames. */
function pointedFrame(kit:Kit,b:Bench,v:number){
  const steps=kit.mobile?2:4,path:P2[]=[];for(let i=-steps;i<=steps;i++){const t=Math.abs(i)/steps;path.push([i/steps*1.54,4.02-1.16*Math.pow(t,1.6)-(i?.03:0)]);}
  rib(b,path,.11,.22,'stone',(t,y,d)=>[t,y,v+d]);
  for(const s of [-1,1]){b.box(s*1.65,1.40,v,.22,2.80,.22,'stone',SIDES);b.box(s*1.64,2.84,v,.30,.08,.30,'dark',ALL);b.box(s*1.65,.12,v,.32,.24,.32,'stone',ALL&~NY);}
}
/** Painted hoops, red and ivory by turns, as a trained animal would jump through them. */
function hoop(kit:Kit,b:Bench,v:number){
  const steps=kit.mobile?6:10,path:P2[]=[[-1.60,0],[-1.60,1.72]];for(let i=1;i<steps;i++){const a=Math.PI*(1-i/steps);path.push([Math.cos(a)*1.60,1.72+Math.sin(a)*1.72]);}path.push([1.60,1.72],[1.60,0]);
  rib(b,path,.07,.12,i=>i&1?'circusIvoryPaint':'circusPaint',(t,y,d)=>[t,y,v+d]);
  if(!kit.mobile)for(const s of [-1,1])b.box(s*1.66,.05,v,.26,.10,.30,'circusBrass',ALL&~NY);
}
function portal(kit:Kit,b:Bench,c:Cell,v:number,up:number){
  const post:MaterialKey=kit.hotel?'hotelOak':'steel',top=Math.min(covered(kit,c)?seam(kit,c)-.005:3.05,3.05),w=kit.hotel?.20:.10,deep=kit.hotel?.26:.18;
  for(const s of [-1,1])b.box(s*POST,top/2,v,w,top,deep,post,SIDES);b.box(0,(2.80+up+top)/2,v,POST*2-w,top-2.80-up,deep-.02,post,PY|DOWN_Z);
  if(kit.hotel&&!kit.mobile)b.box(0,2.86,v,POST*2-w,.018,deep+.01,'hotelBrass',PZ|NZ);
}
/** 坑木: round props with a cap log and wedges. */
function timberSet(kit:Kit,b:Bench,c:Cell,v:number){
  const sides=kit.mobile?6:8,open=mountainOutdoor(c),cap=open?1.95:1.72;
  for(const s of [-1,1])b.geometry(new THREE.CylinderGeometry(.11,.13,2.82,sides,1,true).translate(s*1.62,1.41,v),'wood');
  b.geometry(new THREE.CylinderGeometry(.12,.12,cap*2,sides,1,false).rotateZ(Math.PI/2).translate(0,2.92,v),'wood');
  if(!kit.mobile)for(const s of [-1,1])b.beam([s*1.55,2.30,v],[s*1.18,2.82,v],.09,.09,'wood',false);
}
/** 行灯 on a post among the feet of the gates: light from below, and red over it. Where four ways meet no side is closed: there it stands in a corner, behind two of the feet. */
function standAndon(kit:Kit,c:Cell,w:Way){
  const closed=[0,1,2,3].filter(d=>!w.open[d]),walls=closed.filter(d=>bayOf(kit,c,d)!=='rail'),list=walls.length?walls:closed,pick=Math.floor((c.x+c.z)/3)&1,corner=!list.length;
  const b=bench(kit,c.x*4,c.z*4,corner?pick*2:[0,2,1,3][list[pick%list.length]]),v=corner?1.72:w.run>=0?-.67:0,u=corner?1.72:1.63,metal:MaterialKey=kit.circus?'circusBrass':'dark';
  const shade:MaterialKey=kit.circus?'circusGlow':'light';
  b.box(u,.37,v,.08,.74,.08,metal,SIDES);b.box(u,.95,v,.23,.36,.23,shade,SIDES);b.box(u,.755,v,.28,.03,.28,metal,ALL);b.box(u,1.145,v,.29,.03,.29,metal,ALL);
  if(!kit.mobile)for(const s of [-1,1])for(const t of [-1,1])b.box(u+s*.115,.95,v+t*.115,.022,.36,.022,metal,SIDES);
  const [x,,z]=b.at(corner?[u-.17,0,v-.17]:[u-.24,0,v]);kit.fixture(x,.95,z,undefined,0,0,6);b.done();
}
