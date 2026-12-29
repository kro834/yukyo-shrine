import * as THREE from 'three';
import {chamferedBox} from '../chamfered-box.ts';
import {DIR} from '../corridor-plans.ts';
import {hotelArea,type HotelRoom} from '../hotel-layout.ts';
import {ALL,NY,PY,craft,flowing,slack,type Pose,type V} from '../rooms/craft.ts';
import {seededRandom} from '../seeded-random.ts';
import type {Kit} from '../build-kit.ts';
import type {Room} from '../shrine-layout.ts';
import type {MaterialKey} from '../world-materials.ts';
import {WIDE,rug} from './cells.ts';
import {CLOCK,NEWSPAPER,PICTURES,TAG,numberOf,type Print,SHEET} from './papers.ts';
import {DYE,PROUD,sheet,type Dye} from './pen.ts';
import {hotelPlan,placeHash,sideKey} from './plan.ts';
import {SKINS,brass,oak} from './wall.ts';

/** What makes a hall of twelve metres a room of a hotel that has closed for the winter. The furniture that decides where beads
 * lie stands on two corners across from each other, as it always did; everything here either belongs to those two corners, or
 * keeps to a strip along the walls, or stands as an island between four crossings and touches none of the ways that join them,
 * or hangs, or lies flat. So the crossings, the ways and with them the whole night stay as they were drawn. */
const linen:MaterialKey='hotelLinen',shade:MaterialKey='hotelShade',china:MaterialKey='hotelPorcelain',velvet:MaterialKey='parallelVelvet',hide:MaterialKey='hotelLeather';
/** How far a thing along a wall may stand out, from the front of the posts, and how large the ground of a corner is. */
export const STRIP=.80,PLOT=3.28,/** Half the ground of an island: from here to the line on which one walks from crossing to crossing stay 90 cm. */ISLE=1.10;
/** From the edge of a room to where things may stand: a finger before the posts. */
const FACE=PROUD+.015;

/** The hands of the house: a workbench set down before a wall. +z leads to the wall, the room lies towards −z. */
function hand(kit:Kit,x:number,z:number,turn:number){
  const c=craft(kit,x,z,turn),fine=!kit.mobile;
  /** Whatever three.js turned out, set down where the bench stands. */
  const geom=(g:THREE.BufferGeometry,key:MaterialKey)=>{const o=c.world([0,0,0]),a=c.world([1,0,0]),b=c.world([0,1,0]),d=c.world([0,0,1]);
    g.applyMatrix4(new THREE.Matrix4().set(a[0]-o[0],b[0]-o[0],d[0]-o[0],o[0],a[1]-o[1],b[1]-o[1],d[1]-o[1],o[1],a[2]-o[2],b[2]-o[2],d[2]-o[2],o[2],0,0,0,1));kit.add(g,key);};
  const flat=(key:MaterialKey,p:readonly [V,V,V,V],n:V,uv:readonly number[],tint?:readonly [number,number,number])=>{const o=c.world([0,0,0]),e=c.world(n);sheet(kit,key,p.map(v=>c.world(v)) as unknown as [V,V,V,V],[e[0]-o[0],e[1]-o[1],e[2]-o[2]],uv,tint);};
  const cut=([x,v,w,h]:Print)=>[x/SHEET,1-(v+h)/SHEET,(x+w)/SHEET,1-v/SHEET] as const;
  return Object.assign(c,{geom,flat,
    /** Padded: with edges that catch the light. A phone gets the plain box. */
    soft(x:number,y:number,z:number,w:number,h:number,d:number,key:MaterialKey,r=.04){if(fine)geom(chamferedBox(w,h,d,Math.min(r,w*.45,h*.45,d*.45)).translate(x,y,z),key);else c.box(x,y,z,w,h,d,key);},
    /** A print that looks into the room, and one that lies on something. */
    print(q:Print,x:number,y:number,z:number,w:number,h:number){const [l,b,r,t]=cut(q);flat('hotelPrint',[[x+w/2,y-h/2,z],[x-w/2,y-h/2,z],[x-w/2,y+h/2,z],[x+w/2,y+h/2,z]],[0,0,-1],[l,b,r,b,r,t,l,t],[1,1,1]);},
    lay(q:Print,x:number,y:number,z:number,w:number,h:number,ry=0,dim=.8){const [l,b,r,t]=cut(q);c.pose({x,y,z,ry},()=>flat('hotelPrint',[[w/2,0,-h/2],[-w/2,0,-h/2],[-w/2,0,h/2],[w/2,0,h/2]],[0,1,0],[l,b,r,b,r,t,l,t],[dim,dim,dim*.94]));},
    /** Damask by the metre. */
    paper(x0:number,x1:number,y0:number,y1:number,z:number,dye:Dye){flat('hotelPaper',[[x1,y0,z],[x0,y0,z],[x0,y1,z],[x1,y1,z]],[0,0,-1],[0,y0/.6,(x1-x0)/.6,y0/.6,(x1-x0)/.6,y1/.6,0,y1/.6],DYE[dye]);},
    round(x:number,y:number,z:number,outline:readonly (readonly [number,number])[],key:MaterialKey,sides=14){c.lathe(outline,fine?sides:Math.max(6,Math.floor(sides*.42)),key,{x,y,z});},
    /** Cloth in folds between two heights. */
    drape(x0:number,x1:number,y0:number,y1:number,z:number,gather:number,folds:number,key:MaterialKey){c.sheet(folds*(fine?5:2),fine?2:1,(u,v)=>{const a=u*folds*Math.PI*2,k=1.15-.35*v;return [x0+(x1-x0)*(.5+(u-.5)*(1.03-.03*v)),y0+(y1-y0)*v,z-Math.cos(a+Math.sin(u*9)*.7)*gather*.5*k];},key,true);},
    /** A dust sheet over something: `top` is what it lies on, `hem` where it ends. It stands out a little below, in folds nobody arranged. */
    shroud(x:number,z:number,w:number,d:number,top:(x:number,z:number)=>number,hem=.02,key:MaterialKey=linen,seed=0){
      const nx=fine?14:6,nz=fine?10:4,at=(i:number,n:number,l:number)=>i<=0?-l/2:i>=n?l/2:-l/2+(i-1)/(n-2)*l;
      c.sheet(nx,nz,(u,v)=>{const i=Math.round(u*nx),j=Math.round(v*nz),a=at(i,nx,w),b=at(j,nz,d),ex=i===0?-1:i===nx?1:0,ez=j===0?-1:j===nz?1:0,low=ex||ez,f=Math.sin((i*2.3+j*3.1)+seed);
        const out=low?.05+.045*f:0;return [x+a+ex*out,low?hem+(hem>.1?.03*f:0):top(a,b)-((i===1||i===nx-1||j===1||j===nz-1)?.018:0)+.006*f,z+b+ez*out];},key,true);
    }});
}
type Hand=ReturnType<typeof hand>;
type Luck=()=>number;

// ---- Things ----------------------------------------------------------------------------------------------------------------
/** A dining chair; its back is at +z. */
function chair(c:Hand,at:Pose,seat:MaterialKey=velvet){c.pose(at,()=>{
  for(const s of [-1,1]){c.box(s*.19,.22,-.18,.035,.44,.035,oak);c.box(s*.19,.47,.19,.035,.94,.035,oak);}if(c.fine)c.box(0,.43,0,.44,.03,.42,oak);c.soft(0,.465,-.01,.42,.06,.40,seat,.02);c.box(0,.88,.19,.36,.10,.028,oak);if(c.fine)c.box(0,.62,.19,.36,.045,.022,oak);if(c.fine)for(const s of [-.09,0,.09])c.box(s,.75,.19,.035,.22,.014,oak);if(c.fine)c.box(0,.925,.172,.30,.006,.006,brass);});}
/** A deep chair of a smoking room. */
function club(c:Hand,at:Pose,key:MaterialKey=velvet){c.pose(at,()=>{
  c.box(0,.07,0,.70,.06,.66,oak);c.soft(0,.24,0,.78,.26,.74,key);c.soft(0,.42,-.06,.50,.14,.58,key,.06);c.soft(0,.66,.29,.74,.62,.18,key,.07);for(const s of [-1,1])c.soft(s*.33,.45,-.03,.16,.30,.74,key,.06);c.soft(0,.62,.18,.40,.30,.08,shade,.035);});}
/** A lamp on a pole beside a group of seats. The light is cast from below its shade towards the room, where one has to see something. */
function standard(c:Hand,x:number,z:number,power=9.5){
  c.round(x,0,z,[[.17,0],[.165,.02],[.05,.045],[.018,.09],[.014,.75],[.026,.78],[.014,.81],[.011,1.52]],brass,12);c.round(x,1.40,z,[[.27,0],[.15,.30]],'hotelLampShade',18);c.round(x,1.47,z,[[0,0],[.04,.03],[.04,.07],[0,.10]],'hotelBulb',8);if(c.fine)c.limb([[x+.10,1.42,z],[x+.10,1.14,z]],.003,3,brass);
  glow(c,x-.05,1.62,z-.20,power);
}
/** The one light of the room. */
function glow(c:Hand,x:number,y:number,z:number,power:number,color='#efbd84'){const [a,b,d]=c.world([x,y,z]);c.kit.fixture(a,b,d,color,0,0,power);}
/** A travelling case, standing on its long edge or lying. */
function valise(c:Hand,x:number,y:number,z:number,w:number,h:number,d:number,at:{ry?:number;rx?:number;key?:MaterialKey;tag?:number}={}){c.pose({x,y,z,ry:at.ry??0,rx:at.rx??0},()=>{
  const key=at.key??hide;c.soft(0,h/2,0,w,h,d,key,.018);for(const s of [-1,1]){c.box(s*w*.30,h/2,0,.032,h+.008,d+.008,key===hide?oak:hide);if(c.fine)c.box(s*w*.16,h*.80,-d/2-.006,.045,.035,.012,brass);}
  if(c.fine&&w>.6)for(const s of [-1,1])for(const t of [-1,1])c.box(s*(w/2-.02),h/2+t*(h/2-.02),-d/2+.018,.05,.05,.045,brass);if(c.fine)c.limb([[-.07,h,0],[-.06,h+.035,0],[.06,h+.035,0],[.07,h,0]],.010,5,key===hide?oak:hide,false);
  if(at.tag!==undefined)c.print(numberOf(at.tag),w*.02,h*.42,-d/2-.004,.13,.065);});}
/** A glass bell of steel over something that has been waiting to be eaten. */
const dome=(c:Hand,x:number,y:number,z:number,r=.13)=>{c.round(x,y,z,[[r+.05,0],[r+.055,.012],[r,.016]],china,18);c.round(x,y+.014,z,[[r,0],[r*.96,r*.42],[r*.72,r*.80],[r*.3,r*1.02],[.012,r*1.06],[.016,r*1.2],[0,r*1.26]],'steel',16);};
const glass=(c:Hand,x:number,y:number,z:number)=>c.round(x,y,z,[[.030,0],[.005,.008],[.005,.085],[.032,.115],[.030,.18]],'hotelGlass',9);
/** A palm that nobody has watered since the guests left. */
function palm(c:Hand,x:number,z:number,luck:Luck,h=1){
  c.round(x,0,z,[[.17,0],[.23,.10],[.25,.30],[.22,.40],[.245,.43],[.20,.43],[.19,.38],[0,.38]],luck()<.5?china:brass,16);c.limb([[x,.36,z],[x+.03,.62*h,z],[x-.01,.95*h,z]],s=>.05-.018*s,6,oak);
  const n=c.fine?11:6;for(let i=0;i<n;i++){const a=i*2.4+luck()*.4,free=z<0&&Math.cos(a)>.05?(-.06-z)/Math.cos(a):9,l=Math.min(free,.42+luck()*.30),dead=luck()<.72,rise=.16+luck()*.24;
    // Every frond breaks at the same place: it rises, bends and hangs.
    c.pose({x,y:.92*h,z,ry:a},()=>c.sheet(1,c.fine?6:3,(u,v)=>[(u-.5)*(.016+.085*Math.sin(Math.min(1,v*1.02)*Math.PI)**.8)+.05*Math.sin(v*2.6+i),Math.sin(v*2.1)*rise-Math.max(0,v-.45)**1.5*(dead?1.35:.5),Math.min(.62,v*l)],dead?i%3?oak:shade:'parallelGreen'));}
  for(let i=0;i<(c.fine?4:1);i++)c.pose({x:x-.35+luck()*.7,y:.016,z:z-.30-luck()*.28,ry:luck()*6},()=>c.sheet(1,2,(u,v)=>[(u-.5)*.09*Math.sin(v*3.1),.012*Math.sin(v*3),v*.34],oak));
}
/** The table of a guest who is expected: cloth, one plate, one chair, and the soup already poured. */
function laid(c:Hand,x:number,z:number,luck:Luck,power:number){
  c.round(x,0,z,[[.64,.06],[.60,.30],[.565,.60],[.555,.735],[.54,.75],[0,.752]],linen,22);if(c.fine)for(let i=0;i<9;i++){const a=i*.698;c.pose({x:x+Math.cos(a)*.60,y:.07,z:z+Math.sin(a)*.60,ry:-a},()=>c.limb([[.02,0,0],[-.015,.40,0],[-.045,.66,0]],s=>.035*(1-s)+.004,5,linen,false));}
  c.round(x,.755,z-.24,[[.15,0],[.16,.012],[.11,.008],[0,.006]],china,20);c.round(x,.765,z-.24,[[.075,0],[.11,.03],[.105,.03],[.10,.022],[0,.022]],china,18);c.round(x,.788,z-.24,[[.098,0],[0,.001]],'earth',14);
  for(const [dx,w] of [[-.21,.018],[-.24,.012],[.21,.016]])c.box(x+dx,.757,z-.24,w,.004,.19,'steel');glass(c,x-.20,.753,z-.02);if(c.fine)glass(c,x-.28,.753,z-.08);c.lay(numberOf(Math.floor(luck()*16)),x+.27,.757,z-.06,.13,.065,.3);
  c.round(x+.10,.753,z+.16,[[.085,0],[.08,.02],[.02,.04],[.012,.20],[.010,.30]],brass,12);c.round(x+.10,.99,z+.16,[[.17,0],[.09,.20]],'hotelLampShade',18);c.round(x+.10,1.02,z+.16,[[0,0],[.03,.03],[.03,.06],[0,.08]],'hotelBulb',8);glow(c,x,1.34,z-.08,power);
  // Somebody has stood up, not long ago, and taken the napkin along as far as this.
  chair(c,{x:x+.18,z:z-.92,ry:Math.PI+.55});c.pose({x:x-.42,y:.02,z:z-.98,ry:.8},()=>c.sheet(3,3,(u,v)=>[(u-.5)*.34,.012+.045*Math.sin(u*5+v*4)**2,(v-.5)*.30],linen));
}
/** Tables pushed together, the chairs upside down on them, as on every evening; only that this evening goes on. */
function stacked(c:Hand,x:number,z:number,w:number,luck:Luck){
  c.box(x,.725,z,w,.035,.72,oak);c.box(x,.747,z,w-.03,.008,.69,linen,ALL&~NY);for(const s of [-1,1])for(const t of [-1,1])c.box(x+s*(w/2-.06),.355,z+t*.29,.05,.71,.05,oak);
  const n=Math.max(1,Math.round(w/(c.fine?.62:.9)));for(let i=0;i<n;i++)chair(c,{x:x-w/2+(i+.5)*w/n,y:1.235,z,rz:Math.PI,ry:(i%2?Math.PI:0)+(luck()-.5)*.24},i%3?velvet:hide);
}
/** The grand piano has kept its sheet, except over the keys. */
function piano(c:Hand,x:number,z:number,luck:Luck){
  // Body and lid, seen only where the sheet has slipped.
  c.box(x,.66,z-.80,1.46,.16,.36,'black');c.box(x,.80,z-.62,1.46,.14,.05,'black');c.box(x,.757,z-.89,1.24,.012,.16,china);for(const s of [-1,1])c.box(x+s*.675,.79,z-.86,.09,.10,.24,'black');
  const n=c.fine?36:12;for(let i=0;i<n;i++)if(!c.fine||[0,1,3,4,5].includes(i%7))c.box(x-.60+(i+.5)*1.2/n,.770,z-.855,c.fine?.018:.04,.014,.095,'black');
  if(c.fine)for(let i=1;i<n;i++)c.box(x-.62+i*1.24/n,.7637,z-.89,.0025,.002,.16,'black',PY);
  for(const [a,b] of [[-.62,-.62],[.62,-.62],[0,.78]]){c.round(x+a,.05,z+b,[[.045,0],[.035,.10],[.055,.42],[.06,.56]],'black',8);c.round(x+a,0,z+b,[[.03,0],[.03,.055]],brass,8);}
  c.shroud(x,z+.18,1.56,1.62,(a,b)=>.97+.012*Math.sin(a*5+b*3)-(b<-.62?.05:0),.42,linen,luck()*6);
  c.pose({x:x+.10,z:z-1.42,ry:.35},()=>{c.soft(0,.47,0,.62,.09,.34,velvet,.03);for(const s of [-1,1])for(const t of [-1,1])c.box(s*.26,.21,t*.12,.035,.42,.035,'black');});
  c.pose({x,y:.90,z:z-.66,rx:.28},()=>{c.box(0,.12,0,.52,.24,.012,oak);c.print(NEWSPAPER,-.12,.13,-.008,.17,.22);c.print(NEWSPAPER,.08,.13,-.008,.17,.22);});
}
/** Brass arches on four wheels: every guest has followed one of these to a door. */
function cart(c:Hand,x:number,z:number,luck:Luck){
  c.box(x,.20,z,1.12,.045,.58,oak);c.box(x,.226,z,1.06,.01,.52,velvet,ALL&~NY);for(const s of [-1,1]){c.box(x,.20,z+s*.30,1.16,.05,.02,brass);c.box(x+s*.57,.20,z,.02,.05,.60,brass);for(const t of [-1,1])c.pose({x:x+s*.46,y:.085,z:z+t*.24,rx:0,rz:Math.PI/2},()=>c.round(0,-.018,0,[[0,0],[.08,0],[.08,.036],[0,.036]],'black',12));
    c.limb(flowing([[x+s*.53,.22,z-.26],[x+s*.53,1.35,z-.26],[x+s*.44,1.68,z-.10],[x+s*.44,1.68,z+.10],[x+s*.53,1.35,z+.26],[x+s*.53,.22,z+.26]],c.fine?4:1),.017,c.fine?7:4,brass,false);}
  c.limb([[x-.45,1.69,z],[x+.45,1.69,z]],.017,c.fine?7:4,brass);if(c.fine)for(let i=0;i<3;i++){const a=x-.30+i*.17+luck()*.05;c.limb([[a,1.75,z],[a+.02,1.71,z],[a,1.64,z]],.005,4,'steel',false);c.limb([[a-.14,1.55,z+.10],[a,1.64,z],[a+.14,1.55,z-.10]],.010,4,oak);}
  let y=.232;for(const [w,h,d] of [[.86,.30,.46],[.70,.22,.42],[.50,.17,.32]]){valise(c,x+(luck()-.5)*.12,y,z,w,h,d,{ry:(luck()-.5)*.16,key:h<.2?shade:h<.25?oak:hide,tag:Math.floor(luck()*16)});y+=h+.002;}
}
function crate(c:Hand,x:number,y:number,z:number,w:number,h:number,d:number,ry:number){c.pose({x,y,z,ry},()=>{c.box(0,h/2,.004,w-.03,h-.03,d-.05,'black');if(!c.fine){c.box(0,h/2,0,w,h,d,'planks');for(const s of [-1,1])c.box(s*(w/2-.05),h/2,-d/2-.008,.06,h,.016,oak);return;}const n=3;for(let i=0;i<n;i++){const v=(i+.5)*h/n;for(const s of [-1,1]){c.box(0,v,s*(d/2-.012),w,h/n-.018,.018,'planks');c.box(s*(w/2-.010),v,0,.018,h/n-.018,d,'planks');}}for(const s of [-1,1])c.box(s*(w/2-.05),h/2,-d/2-.002,.06,h,.016,'planks');if(c.fine)c.box(0,h-.01,0,w,.02,d,'planks');});}
/** Flour, or what the mice left of it: a sack that has settled, tied at its neck. */
function sack(c:Hand,x:number,z:number,luck:Luck,k=1){const lean=(luck()-.5)*.16,wide=1.05+luck()*.25;c.pose({x,z,ry:luck()*3,rz:lean},()=>c.sheet(c.fine?12:6,c.fine?7:5,(u,v)=>{const a=u*Math.PI*2,q=Math.round(v*(c.fine?7:5))/(c.fine?7:5),rr=q<.05?.17:q<.75?.21+.03*Math.sin(q*4.2)+.012*Math.sin(a*3+q*7):q<.87?.055:.10;return [Math.cos(a)*rr*wide*k,(q<.75?q*.52:q<.87?.42:.50+.02*Math.sin(a*2))*k,-Math.sin(a)*rr*k];},shade,true));}
/** Everything that hangs in the middle of the ceiling has been put into a bag for the winter. */
function bagged(kit:Kit,x:number,z:number,h:number){
  const c=hand(kit,x,z,0),low=Math.max(2.36,h-1.05),top=h-.20,s=top-low,r=Math.min(.52,s*.62);
  c.box(0,h-.10,0,.045,.24,.045,brass);c.round(0,h-.03,0,[[.10,0],[.09,.03]],brass,12);c.round(0,top-.05,0,[[.034,0],[.034,.03]],brass,8);
  c.sheet(c.fine?27:10,c.fine?8:5,(u,v)=>{const a=u*Math.PI*2,k=v<.02?0:(v<.34?.55+.45*Math.sin(v/.34*Math.PI/2):Math.max(.07,Math.cos((v-.34)/.66*Math.PI/2)**1.25))*r*(1+.07*Math.cos(a*9)*(.4+v)),y=low+s*(v<.02?.03:v);return [Math.cos(a)*k,y,-Math.sin(a)*k];},shade,true);if(c.fine)c.hoop(r*.30,.012,brass,{y:low+s*.80},14,4);c.done();
}

// ---- Islands: low groups in the middle of the floor, round which one walks -----------------------------------------------------
type Isle=(c:Hand,luck:Luck)=>void;
const place=(c:Hand,x:number,z:number,ry:number,luck:Luck)=>{c.round(x,.752,z,[[.12,0],[.125,.010],[.09,.006],[0,.005]],china,16);if(luck()<.6)c.pose({x:x+.20*Math.cos(ry),y:.752,z:z-.20*Math.sin(ry)},()=>glass(c,0,0,0));};
const ISLES={
  /** The round seat of every lobby: whoever sits on it turns his back to everybody else who sits on it. */
  borne(c,luck){c.round(0,0,0,[[.74,0],[.74,.09]],oak,20);c.round(0,.09,0,[[.80,0],[.84,.28],[.78,.345],[.50,.35]],velvet,20);c.round(0,.44,0,[[.50,0],[.44,.12],[.33,.46],[.26,.55],[0,.55]],velvet,20);if(c.fine)for(let i=0;i<12;i++){const a=i*Math.PI/6;c.limb([[Math.cos(a)*.505,.46,Math.sin(a)*.505],[Math.cos(a)*.445,.58,Math.sin(a)*.445],[Math.cos(a)*.325,.93,Math.sin(a)*.325]],.010,4,brass,false);}c.hoop(.785,.012,brass,{y:.11},c.fine?26:12,4);
    c.pose({y:.985},()=>{c.round(0,0,0,[[.12,0],[.20,.10],[.17,.22],[.20,.25],[.16,.24],[0,.20]],china,14);const n=c.fine?13:6;for(let i=0;i<n;i++){const a=i*2.4,l=.35+luck()*.28;c.pose({y:.20,ry:a},()=>c.sheet(1,3,(u,v)=>[(u-.5)*(.03+.08*Math.sin(v*Math.PI)),Math.sin(v*2.0)*(.20+l*.35)-v*v*.18,v*l],i%4?oak:shade));}});
    c.soft(-.58,.475,-.28,.30,.07,.22,hide,.03);c.block(0,0,1.66,1.66,1.0);},
  /** A table for four; one place is laid, and it is not the one whose chair is drawn out. */
  dinner(c,luck){c.round(0,.06,0,[[.62,0],[.58,.24],[.545,.54],[.535,.675],[.52,.69],[0,.692]],linen,20);const turn=luck()*.5,out=Math.floor(luck()*4),laidAt=(out+2)%4;for(let i=0;i<4;i++){const a=turn+i*Math.PI/2,d=i===out?.98:.80;chair(c,{x:Math.sin(a)*d,z:Math.cos(a)*d,ry:a+(i===out?.5:0)},i%2?velvet:hide);if(i===laidAt)place(c,Math.sin(a)*.34,Math.cos(a)*.34,a,luck);}
    c.round(0,.752,0,[[.05,0],[.015,.02],[.012,.13],[.03,.15],[.03,.17]],brass,10);c.round(0,.91,0,[[.012,0],[.012,.10],[0,.11]],linen,6);c.block(0,0,1.9,1.9,.94);},
  /** Four chairs stand on a table as they did after the last supper that was served. */
  closed(c,luck){c.pose({z:-.40},()=>stacked(c,0,0,1.8,luck));c.pose({z:.42},()=>stacked(c,0,0,1.8,luck));c.block(0,.01,1.85,1.6,1.45);},
  billiard(c,luck){c.shroud(0,0,1.98,1.12,(x,z)=>.86+(Math.abs(x)>.86||Math.abs(z)>.44?.045:0),.24,linen,luck()*6);for(const s of [-1,1])for(const t of [-1,1]){c.round(s*.80,0,t*.40,[[.06,0],[.05,.05],[.075,.16],[.075,.42]],oak,10);}for(let i=0;i<3;i++){const x=-.3+i*.24+luck()*.12,z=(luck()-.5)*.5;c.round(x,.872,z,[[0,0],[.022,.006],[.030,.030],[.022,.054],[0,.060]],i===1?velvet:china,12);}c.limb([[-.62,.90,-.30],[.66,.895,.20]],s=>.013-.007*s,6,oak);c.block(0,0,2.1,1.26,.92);},
  /** Two who talked, and one who had to stand: the third hollow is in the carpet. */
  tea(c,luck){club(c,{x:-.62,z:.05,ry:-1.45},'parallelCarpet');club(c,{x:.62,z:-.10,ry:1.72},luck()<.5?hide:velvet);c.round(0,0,0,[[.18,0],[.16,.02],[.03,.05],[.026,.48],[.08,.53]],brass,12);c.round(0,.53,0,[[.34,0],[.34,.025],[0,.027]],oak,20);c.round(.02,.557,.04,[[.05,0],[.09,.06],[.085,.12],[.04,.15],[.045,.16],[0,.18]],china,14);for(const s of [-1,1]){c.round(s*.20,.557,-.10,[[.07,0],[.075,.008],[.03,.006]],china,12);c.round(s*.20,.564,-.10,[[.024,0],[.042,.045]],china,10);}
    c.block(-.62,.05,.84,.88,.96);c.block(.62,-.10,.84,.88,.96);c.block(0,0,.68,.68,.6);},
  /** Two long seats back to back, one covered already. */
  backs(c,luck){c.pose({z:.40},()=>c.shroud(0,0,1.9,.70,(_x,z)=>z<-.12?.82:.45,.03,linen,luck()*6));c.box(0,.10,-.40,1.84,.08,.62,oak);for(let i=0;i<3;i++)c.soft((i-1)*.60,.36,-.46,.59,.20,.56,hide,.05);for(let i=0;i<3;i++)c.soft((i-1)*.60,.66,-.14,.59,.44,.16,hide,.06);for(const s of [-1,1])c.soft(s*.95,.42,-.42,.14,.44,.66,hide,.05);c.lay(NEWSPAPER,.55,.468,-.46,.26,.34,.6);c.block(0,0,2.1,1.6,.86);},
  /** Cases from every room, tied under one net, for a carriage that was to come before the snow. */
  mound(c,luck){const row=([[-.45,0,-.25,.80,.42,.50],[.42,0,-.28,.74,.48,.46],[-.30,0,.36,.90,.40,.46],[.55,0,.34,.62,.36,.46],[-.32,.425,.02,.84,.30,.50],[.40,.485,-.06,.62,.24,.44],[-.10,.73,.0,.58,.18,.38]] as const);row.forEach(([x,y,z,w,h,d],i)=>valise(c,x,y,z,w,h,d,{ry:(luck()-.5)*.3,key:([hide,oak,shade,hide,hide,oak,shade] as const)[i],tag:Math.floor(luck()*16)}));for(const s of c.fine?[-.55,-.1,.4]:[0])c.limb([[s,.02,-.60],[s+.02,.52,-.52],[s,.93-Math.abs(s)*.5,-.10],[s-.02,.72-Math.abs(s)*.3,.42],[s,.02,.66]],.012,4,brass,false);c.block(0,.03,1.8,1.24,.92);},
  /** Folded, counted, and a mark after every tenth; the last pile is one short. */
  folding(c,luck){c.box(0,.80,0,1.9,.05,.95,oak);for(const s of [-1,1])for(const t of [-1,1])c.box(s*.86,.39,t*.38,.07,.78,.07,oak);c.box(0,.22,0,1.7,.03,.80,oak);for(let i=0;i<4;i++)for(const t of [-1,1]){if(i===3&&t>0)continue;const n=c.fine?2+Math.floor(luck()*3):1;for(let k=0;k<n;k++){
    const x=-.66+i*.42,y=.86+k*.062,z=t*.22,h=c.fine?.056:.2,key=(i+k)%4?linen:shade;
    if(k<n-1)c.box(x,y,z,.36,h,.34,key);else c.soft(x,y,z,.36,h,.34,key);
  }}c.pose({x:.62,y:.83,z:.20,ry:.4},()=>c.sheet(6,5,(u,v)=>[(u-.5)*.62,.02+.13*Math.sin(u*3.1)*Math.sin(v*3.1)+.03*Math.sin(u*11+v*7),(v-.5)*.46],linen));
    for(const x of [-.5,.4]){c.round(x,.235,0,[[.22,0],[.28,.30],[.29,.31],[.25,.24],[0,.22]],shade,12);}c.block(0,0,2.0,1.05,1.1);},
  /** The long table of the kitchen, scrubbed; one knife lies across. */
  scrubbed(c,luck){c.box(0,.86,0,1.96,.05,.92,'steel');for(const s of [-1,1])for(const t of [-1,1])c.box(s*.92,.42,t*.40,.05,.84,.05,'steel');c.box(0,.26,0,1.86,.025,.82,'steel');for(let i=0;i<4;i++)c.round(-.66+i*.44,.275,(i%2-.5)*.2,[[.14,0],[.17,.04],[.17,.18+luck()*.14],[.18,.20+luck()*.12]],'steel',14);c.box(-.45,.90,-.10,.62,.035,.40,oak);c.pose({x:-.38,y:.922,z:-.12,ry:.5},()=>{c.box(-.10,0,0,.24,.004,.035,'steel');c.box(.08,.004,0,.13,.018,.026,'black');});dome(c,.42,.885,0,.17);for(let i=0;i<(c.fine?8:3);i++)c.round(.78,.885+i*.02,.22,[[.08,0],[.12,.014],[.08,.008]],china,14);c.soft(.05,.91,-.32,.24,.03,.16,linen,.01);
    c.block(0,0,2.04,1.0,1.1);},
  stowed(c,luck){for(const [x,z,k] of [[-.52,-.10,0],[.42,.10,1]] as const)c.pose({x,z:z+.36,ry:(luck()-.5)*.3},()=>crate(c,0,0,-.10,.78,.54+k*.1,.70,0));c.pose({x:-.40,z:.24,ry:.2},()=>crate(c,0,.545,-.10,.58,.40,.50,0));for(const [x,z] of [[.95,-.30],[.22,-.52],[-.98,-.52]])sack(c,x,z,luck);c.block(0,.05,2.1,1.3,.96);},
  /** Somebody has read here until the lamp went out, always the same page. */
  desk(c,luck){c.box(0,.75,0,1.5,.045,.80,oak);for(const s of [-1,1])c.box(s*.52,.37,.02,.40,.72,.70,oak);for(const s of [-1,1])for(const y of [.18,.40,.60]){c.box(s*.52,y,-.336,.34,.17,.012,oak);c.box(s*.52,y,-.348,.09,.016,.018,brass);}c.box(0,.775,-.06,1.16,.006,.56,'parallelGreen');for(const s of [-1,1])c.pose({x:s*.135,y:.80,z:-.06,rz:s*-.07},()=>{c.box(0,0,0,.26,.035,.36,linen);for(let i=0;i<(c.fine?8:3);i++)c.box(0,.0185,-.13+i*.036,.19,.001,.006,'black',PY);});for(let i=0;i<4;i++)c.pose({x:-.55,y:.795+i*.045,z:.10,ry:(luck()-.5)*.4},()=>c.box(0,0,0,.22,.042,.30,i%2?hide:velvet));
    c.round(.55,.775,.16,[[.09,0],[.085,.02],[.015,.04],[.012,.30]],brass,12);c.pose({x:.55,y:1.07,z:.10,rx:.2},()=>c.round(0,0,0,[[.15,0],[.13,.06],[.05,.10]],'parallelGreen',14));chair(c,{x:-.10,z:-.86,ry:Math.PI-.5},hide);c.block(0,0,1.56,.86,1.1);c.block(-.10,-.84,.5,.5,.94);},
  /** A round bench of the baths, and on it robes that lie as if they had been stepped out of. */
  steam(c,luck){c.round(0,.40,0,[[.42,0],[.90,0],[.92,.02],[.90,.05],[.42,.05]],china,26);for(let i=0;i<8;i++){const a=i*Math.PI/4;c.box(Math.cos(a)*.66,.20,Math.sin(a)*.66,.08,.40,.08,china);}c.round(0,0,0,[[.38,0],[.36,.62],[.44,.66],[.44,.72],[.34,.71],[.30,.60],[0,.58]],'tile',18);c.round(0,.61,0,[[.33,0],[0,.001]],'hotelGlass',18);for(let i=0;i<3;i++){const a=.6+i*2+luck()*.5;c.pose({x:Math.cos(a)*.66,y:.45,z:Math.sin(a)*.66,ry:-a+Math.PI/2},()=>c.sheet(5,6,(u,v)=>{const e=Math.abs(v-.45)*2;return [(u-.5)*.40,(v<.12?-.30*(1-v/.12):.02+.05*Math.sin(u*6+v*5)**2)-(v>.9?.24*(v-.9)*10:0),(v-.45)*.62*(e>1?1:1)];},i===1?shade:linen));}c.block(0,0,1.86,1.86,.72);},
  /** Iron chairs round an iron table; a cup of rain. */
  terrace(c,luck){c.round(0,0,0,[[.26,0],[.22,.03],[.03,.08],[.025,.66],[.10,.70]],'steel',12);c.round(0,.70,0,[[.42,0],[.42,.02],[0,.022]],china,20);c.round(.12,.722,-.08,[[.07,0],[.075,.008],[.03,.006]],china,12);c.round(.12,.729,-.08,[[.024,0],[.042,.045]],china,10);for(let i=0;i<3;i++){const a=.4+i*2.09,fallen=i===1&&luck()<.6;c.pose({x:Math.sin(a)*.82,y:fallen?.20:0,z:Math.cos(a)*.82,ry:a,rx:fallen?1.45:0},()=>{for(const s of [-1,1])for(const t of [-1,1])c.limb([[s*.17,.0,t*.17],[s*.15,.43,t*.15]],.011,4,'steel',false);c.round(0,.43,0,[[.21,0],[.21,.022],[0,.024]],'steel',16);c.limb(flowing([[-.18,.44,.15],[-.20,.78,.20],[0,.94,.23],[.20,.78,.20],[.18,.44,.15]],c.fine?4:1),.012,5,'steel',false);if(c.fine)for(const s of [-.07,.07])c.limb([[s,.45,.17],[s,.90,.22]],.007,4,'steel',false);});}
    palm(c,-.72,.72,luck,1.0);c.block(0,0,1.9,1.9,.94);},
  /** A long chair by an empty cage. Its little door stands open, and on the cushion there is a hollow. */
  cage(c,luck){c.box(-.10,.14,0,1.60,.07,.58,oak);for(const s of [-1,1])for(const t of [-1,1])c.round(-.10+s*.70,0,t*.22,[[.018,0],[.032,.05],[.022,.11]],brass,8);c.soft(-.10,.28,0,1.62,.22,.64,velvet,.07);c.pose({x:-.80,y:.36,rz:.50},()=>c.soft(0,.28,0,.17,.62,.62,velvet,.07));c.soft(-.50,.45,.02,.34,.12,.46,shade,.05);c.pose({x:.28,y:.40},()=>c.sheet(6,5,(u,v)=>[(u-.5)*.70+.05*Math.sin(v*5),(Math.abs(v-.5)>.42?-.20:.018)+.022*Math.sin(u*9+v*6),(v-.5)*.74],linen));
    c.round(.86,0,.50,[[.17,0],[.16,.02],[.025,.05],[.018,.95],[.05,.99],[.19,1.0],[.19,1.03],[0,1.03]],brass,14);const n=c.fine?14:8;for(let i=0;i<n;i++){const a=i/n*Math.PI*2,x=.86+Math.cos(a)*.17,z=.50+Math.sin(a)*.17;if(i===Math.floor(n*.7)||i===Math.floor(n*.7)+1)continue;c.limb([[x,1.02,z],[x,1.30,z],[.86+Math.cos(a)*.11,1.42,.50+Math.sin(a)*.11],[.86,1.47,.50]],.0045,3,brass,false);}c.hoop(.17,.006,brass,{x:.86,y:1.28,z:.50},c.fine?16:8,3);c.pose({x:.98,y:1.05,z:.30,ry:luck()*.6+.5},()=>{for(const y of [0,.10,.20])c.box(.05,y,0,.11,.006,.006,brass);for(const x of [0,.05,.10])c.box(x,.10,0,.006,.20,.006,brass);});c.limb([[.86,1.46,.50],[.86,1.36,.50]],.003,3,brass,false);c.block(-.10,0,1.66,.70,.95);c.block(.86,.50,.36,.36,1.45);},
  /** The company has gone, the chairs still listen; the needle stands at the end of the record. */
  music(c,luck){c.box(0,.60,0,.62,.035,.52,oak);for(const s of [-1,1])for(const t of [-1,1])c.box(s*.26,.29,t*.21,.035,.58,.035,oak);c.box(0,.24,0,.54,.02,.44,oak);c.box(0,.70,0,.42,.16,.40,oak);c.box(0,.625,0,.45,.02,.43,brass);c.round(0,.782,-.02,[[.165,0],[.165,.008],[.05,.009],[.05,.011],[0,.011]],'black',22);c.round(0,.793,-.02,[[.045,0],[0,.001]],velvet,12);
    // The horn: narrow at the needle, as wide as a face at the other end.
    c.limb(flowing([[.02,.82,-.02],[.10,.90,.10],[.06,1.05,.20],[-.04,1.18,.12],[-.10,1.26,-.10],[-.13,1.30,-.30]],c.fine?3:1),q=>.012+.20*q**3.2,c.fine?16:8,brass,false);c.limb([[.21,.70,0],[.28,.70,0],[.28,.64,.04]],.008,4,'steel');for(let i=0;i<(c.fine?5:2);i++)c.pose({x:-.12+i*.055,y:.26,z:0,rz:.10+luck()*.06},()=>c.box(0,.15,0,.008,.29,.29,i%2?shade:hide));
    for(const [x,z,ry] of [[-.62,-.66,-2.42],[.66,-.60,2.36],[.02,-.88,-3.0]] as const)chair(c,{x,z,ry:ry+(luck()-.5)*.1},velvet);c.block(0,.02,.66,.60,1.3);c.block(-.62,-.66,.54,.54,.94);c.block(.66,-.60,.54,.54,.94);c.block(.02,-.86,.46,.44,.94);},
} satisfies Record<string,Isle>;
type IsleName=keyof typeof ISLES;
const FLOOR:Record<HotelRoom,readonly IsleName[]>={single:['tea','cage','mound'],twin:['cage','tea','music'],double:['tea','music','cage'],suite:['music','cage','tea'],executive:['desk','tea','cage','music'],penthouse:['billiard','cage','music','tea'],lounge:['music','billiard','backs','tea'],lobby:['borne','backs','mound'],cloak:['mound','borne','backs'],
  restaurant:['dinner','closed','dinner'],bar:['billiard','closed','music'],breakfast:['dinner','closed','cage'],spa:['steam','cage','terrace'],bath:['steam','terrace','folding'],linen:['folding','stowed','folding'],laundry:['folding','mound','stowed'],kitchen:['scrubbed','stowed','scrubbed'],pantry:['stowed','scrubbed','folding'],archive:['desk','stowed','mound'],security:['desk','mound','stowed'],atrium:['terrace','borne','terrace'],conservatory:['cage','terrace','backs']};

// ---- What stands along the walls ---------------------------------------------------------------------------------------------
/** `w` along the wall, `d` out from it; `h` is the height of its body, 0 for what one steps over or what only hangs. `tall`: hides the bay
 * behind it. `flat`: is screwed to the wall and wants an empty one. */
type Thing={w:number;d:number;h:number;tall?:true;flat?:true;make:(c:Hand,luck:Luck,area:keyof typeof SKINS)=>void};
const THINGS={
  /** Curtains across a wall that has no window. They do not quite meet, and between them is wall. */
  curtain:{w:2.7,d:.26,h:2.4,tall:true,make(c,luck){
    c.limb([[-1.32,2.46,-.12],[1.32,2.46,-.12]],.020,c.fine?8:5,brass);for(const s of [-1,1])c.round(s*1.34,2.425,-.12,[[0,0],[.045,.02],[.045,.05],[0,.07]],brass,8);const gap=.05+luck()*.08,off=(luck()-.5)*.5,key=luck()<.5?velvet:shade;
    c.drape(-1.28,off-gap,.03,2.44,-.12,.13,5,key);c.drape(off+gap,1.28,.03,2.44,-.12,.13,4,key);c.drape(-1.34,1.34,2.20,2.52,-.215,.05,9,key);c.box(0,2.515,-.13,2.74,.035,.20,oak);
    for(const s of [-1,1])c.limb(slack([s*1.30,1.25,-.02],[s*1.0,1.12,-.22],.05,4),.012,4,brass,false);}},
  /** Pictures taken from their hooks. What was on them has gone too. */
  frames:{w:1.9,d:.42,h:1.0,make(c,luck){const n=c.fine?5:3;for(let i=0;i<n;i++){const w=.62+luck()*.42,h=.74+luck()*.50,back=i===n-1&&luck()<.6;c.pose({x:-.52+i*1.05/(n-1)+(luck()-.5)*.10,y:.006,z:-.06-(n-1-i)*.055-.12,rx:.13+i*.012,ry:(luck()-.5)*.07},()=>{
    c.box(0,h/2,.012,w-.08,h-.08,.012,back?oak:i%2?shade:'parallelPaint');for(const s of [-1,1]){c.box(s*(w/2-.035),h/2,0,.07,h,.035,i%3?brass:oak);c.box(0,h/2+s*(h/2-.035),0,w-.14,.07,.035,i%3?brass:oak);}if(back)for(const s of [-1,1])c.box(s*.16,h/2,-.004,.035,h-.14,.014,shade);});}}},
  sideboard:{w:1.9,d:.54,h:.96,make(c,luck){
    c.box(0,.47,-.27,1.82,.74,.46,oak);c.box(0,.05,-.27,1.74,.10,.40,'black');c.box(0,.865,-.275,1.90,.035,.53,china);c.box(0,.835,-.275,1.86,.025,.50,brass);for(const x of [-.60,0,.60]){for(const s of [-1,1])c.box(x+s*.24,.46,-.506,.012,.58,.012,brass);for(const y of [.17,.75])c.box(x,y,-.506,.49,.012,.012,brass);c.round(x+(x<0?.18:-.18),.48,-.545,[[0,0],[.016,.010],[.016,.024],[0,.034]],brass,8);}
    dome(c,-.55,.885,-.28,.16);dome(c,-.12,.885,-.26,.12);const n=c.fine?9:4;for(let i=0;i<n;i++)c.round(.36,.885+i*.016,-.27,[[.09,0],[.135,.014],[.09,.010]],china,c.fine?16:10);for(let i=0;i<4;i++)glass(c,.62+(i%2)*.10,.885,-.36+(i>>1)*.12);if(luck()<.6)c.pose({x:.10,y:.91,z:-.40,rz:Math.PI/2,ry:.4},()=>glass(c,0,0,0));}},
  /** Cases in a row, all with their numbers to the front; the row has a gap as wide as one of them. */
  luggage:{w:2.5,d:.58,h:.62,make(c,luck){let x=-1.18;const gap=1+Math.floor(luck()*3);for(let i=0;x<1.0;i++){const w=.40+luck()*.24;if(i===gap){c.box(x+.24,.008,-.30,.44,.004,.24,shade,PY);x+=.52;continue;}if(x+w>1.24)break;const h=.40+luck()*.18,d=.18+luck()*.10,key=([hide,oak,shade,hide] as const)[i&3];
    valise(c,x+w/2,0,-.12-d/2-luck()*.06,w,h,d,{tag:i+Math.floor(luck()*5),key,rx:-.02});if(luck()<.45)valise(c,x+w/2,h+.036,-.24,w*.86,.17,.30,{key:hide,ry:(luck()-.5)*.2});x+=w+.05;}}},
  /** Its weights have run down. It stands as every other clock of the house stands. */
  clock:{w:.72,d:.42,h:2.1,tall:true,make(c){
    c.box(0,.16,-.20,.56,.32,.38,oak);c.box(0,.90,-.19,.42,1.18,.30,oak);c.box(0,.92,-.342,.27,.92,.006,'hotelGlass');for(const s of [-1,1])c.box(s*.155,.92,-.348,.03,.98,.014,brass);c.box(0,1.70,-.20,.56,.46,.38,oak);c.print(CLOCK,0,1.70,-.394,.36,.36);c.box(0,1.95,-.20,.62,.05,.42,oak);c.geom(new THREE.CylinderGeometry(.30,.30,.36,c.fine?18:10,1,false,-Math.PI/2,Math.PI).rotateX(-Math.PI/2).scale(1,.55,1).translate(0,1.97,-.20),oak);
    c.round(.03,.56,-.352,[[0,0],[.055,.03],[.055,.06],[0,.09]],brass,12);c.box(.03,.92,-.352,.012,.62,.004,brass);c.box(0,.33,-.20,.60,.03,.40,brass);}},
  /** The bells of the rooms. One of them is still moving, or was hung crooked. */
  bells:{w:1.9,d:.18,h:0,flat:true,make(c,luck){const n=c.fine?9:6,odd=Math.floor(luck()*n);c.box(0,2.02,.02,1.86,.30,.16,oak);c.box(0,2.185,-.02,1.92,.03,.14,brass);for(let i=0;i<n;i++){const x=-.82+i*1.64/(n-1);c.print(numberOf(i+3),x,1.925,-.064,.13,.065);
    c.pose({x,y:2.13,z:-.10,rz:i===odd?.75:0},()=>{c.limb([[0,.02,.04],[0,.04,-.01],[.012,.01,-.02],[-.012,-.02,-.02],[0,-.05,-.02]],.005,4,'steel',false);c.round(0,-.13,-.02,[[.048,0],[.036,.03],[.026,.065],[.008,.08]],brass,10);});}
    c.box(-.94,1.10,.03,.012,1.56,.012,brass);}},
  /** Every hook has its key, except one. */
  keys:{w:1.7,d:.16,h:0,flat:true,make(c,luck){c.box(0,1.62,.03,1.62,.98,.12,oak);c.box(0,1.62,-.034,1.50,.86,.008,shade,ALL);const nx=c.fine?7:5,ny=c.fine?4:3,odd=Math.floor(luck()*nx*ny);for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const x=-.66+i*1.32/(nx-1),y=1.99-j*.25;c.box(x,y,-.05,.014,.014,.03,brass);if(j%2===0&&c.fine)c.print(numberOf(i+j*4),x,y+.045,-.040,.09,.045);if(i+j*nx===odd)continue;c.box(x,y-.07,-.055,.012,.12,.006,'steel');c.box(x+.012,y-.115,-.055,.026,.022,.006,'steel');c.box(x-.004,y-.17,-.056,.046,.085,.016,brass);}
    c.box(0,2.13,.0,1.70,.04,.16,oak);c.box(0,1.10,-.05,1.70,.03,.24,oak);c.lay(TAG,.42,1.117,-.06,.05,.12,.6);}},
  /** Hangers with numbers, and what they belong to has been fetched. */
  hooks:{w:2.4,d:.36,h:0,flat:true,make(c,luck){c.limb([[-1.14,1.92,-.16],[1.14,1.92,-.16]],.018,c.fine?8:5,brass);for(const s of [-1,1])c.box(s*1.12,1.92,-.02,.05,.10,.30,oak);c.box(0,2.08,-.10,2.34,.03,.34,oak);const n=c.fine?13:7,odd=Math.floor(luck()*n);for(let i=0;i<n;i++){const x=-1.02+i*2.04/(n-1);c.limb([[x-.008,1.945,-.16],[x+.012,1.90,-.16],[x,1.85,-.16]],.004,3,'steel',false);c.pose({x,y:1.845,z:-.16,ry:Math.PI/2+(luck()-.5)*.5},()=>{c.bar([0,0,0],[.20,-.075,0],.016,.028,shade);c.bar([0,0,0],[-.20,-.075,0],.016,.028,shade);if(i!==odd)c.print(numberOf(i+2),0,-.10,-.012,.10,.05);});}}},
  /** The dumb waiter has come up by itself. */
  waiter:{w:1.3,d:.22,h:0,flat:true,make(c){c.box(0,1.36,.03,.92,1.02,.10,'black');for(const s of [-1,1])c.box(s*.50,1.36,-.02,.12,1.22,.18,oak);c.box(0,1.94,-.02,1.16,.12,.19,oak);c.box(0,.80,-.06,1.20,.06,.28,china);c.box(0,1.68,-.045,.86,.36,.03,'steel');for(let i=0;i<4;i++)c.box(0,1.55+i*.085,-.063,.86,.008,.008,'black');c.box(0,1.51,-.075,.22,.025,.03,brass);
    dome(c,-.10,.83,-.05,.12);c.box(.26,.835,-.06,.20,.012,.12,linen);for(const s of [-1,1])c.limb([[s*.40,.84,-.036],[s*.40,1.5,-.036]],.007,4,shade,false);c.round(.64,1.30,-.02,[[0,0],[.03,.01],[.03,.03],[0,.04]],brass,8);}},
  /** A folding screen with nobody to undress behind it. */
  screen:{w:2.5,d:.62,h:1.75,tall:true,make(c,luck){const n=4,w=.62,dye=(['sand','rose','sage','ochre'] as const)[Math.floor(luck()*4)];let x=-1.16,z=-.10;for(let i=0;i<n;i++){const a=(i%2?-1:1)*(.62-luck()*.10),dx=Math.cos(a)*w,dz=-Math.sin(a)*w;c.pose({x:x+dx/2,z:z+dz/2,ry:a},()=>{for(const s of [-1,1])c.box(s*(w/2-.02),.90,0,.04,1.72,.030,oak);for(const y of [.10,.62,1.74])c.box(0,y,0,w-.08,.05,.028,oak);
    c.box(0,.36,.004,w-.09,.46,.008,oak);c.paper(-w/2+.04,w/2-.04,.645,1.715,-.006,dye);c.box(0,1.18,.006,w-.09,1.07,.006,shade);if(c.fine)c.box(0,.645,-.012,w-.08,.008,.006,brass);});x+=dx;z=i%2?-.10:z+dz;}}},
  palm:{w:.9,d:.78,h:1.2,make(c,luck){palm(c,0,-.40,luck,1.15);}},
  /** Chairs along the wall, as for a dance, and every one turned round to it. */
  chairs:{w:2.6,d:.66,h:.94,make(c,luck){for(let i=0;i<4;i++)chair(c,{x:-.96+i*.64,z:-.36,ry:Math.PI+(luck()-.5)*.06});}},
  /** Shoes put out in the evening, on the inside of the room, with their toes to the wall. */
  shoes:{w:2.0,d:.36,h:0,make(c,luck){const n=c.fine?6:4,gap=1+Math.floor(luck()*(n-2));for(let i=0;i<n;i++){if(i===gap)continue;const x=-.86+i*1.72/(n-1),big=.86+luck()*.22,key=i%3===1?shade:hide;for(const s of [-1,1])c.pose({x:x+s*.055,z:-.20,ry:s*.10+(luck()-.5)*.08,scale:big},()=>{c.box(0,.010,0,.082,.020,.26,'black');c.soft(0,.045,.06,.078,.052,.13,key,.022);c.soft(0,.060,-.06,.074,.085,.13,key,.02);c.box(0,.103,-.065,.050,.004,.085,'black');});}}},
  /** A long seat under its dust sheet. */
  covered:{w:2.3,d:.78,h:.86,make(c,luck){const arm=luck()<.7;c.shroud(0,-.40,2.06,.66,(a,b)=>b>.10?.84:arm&&Math.abs(a)>.86?.62:.44+.02*Math.sin(a*7),.03,linen,luck()*6);}},
  /** Runners of the corridors, rolled up and tied. */
  rolls:{w:2.3,d:.62,h:.46,make(c,luck){for(const [z,y,r] of [[-.16,.15,.15],[-.46,.13,.13],[-.31,.385,.125]] as const){const l=2.0+luck()*.22,o=(luck()-.5)*.1,key=r===.15?velvet:r===.13?'parallelCarpet':shade;c.limb([[-l/2+o,y,z],[l/2+o,y,z]],r,c.fine?14:7,key);for(const s of [-1,1]){c.hoop(r+.004,.008,shade,{x:o+s*.55,y,z,rz:Math.PI/2},c.fine?12:8,3);if(c.fine)c.hoop(r*.55,.006,'black',{x:o+s*(l/2+.002),y,z,rz:Math.PI/2},10,3);}}}},
  wardrobe:{w:1.6,d:.66,h:2.1,tall:true,make(c,luck){c.box(0,1.06,-.02,1.46,2.0,.04,'black');for(const s of [-1,1])c.box(s*.735,1.06,-.31,.05,2.06,.58,oak);c.box(0,2.12,-.32,1.60,.08,.66,oak);c.box(0,.07,-.31,1.50,.14,.60,oak);
    const leaf=(s:number,a:number)=>c.pose({x:s*.71,y:1.10,z:-.60,ry:a},()=>{c.box(-s*.355,0,0,.70,1.90,.03,oak);c.box(-s*.355,.05,-.018,.50,1.50,.006,s>0?'hotelGlass':velvet);for(const t of [-1,1])c.box(-s*.355+t*.265,.05,-.020,.03,1.56,.014,brass);c.box(-s*.66,-.05,-.03,.02,.16,.03,brass);});leaf(1,0);leaf(-1,.10+luck()*.16);}},
  cart:{w:1.4,d:.74,h:1.7,tall:true,make(c,luck){cart(c,0,-.40,luck);}},
  /** Racks of the house itself: linen above, boxes below. */
  rack:{w:1.9,d:.52,h:1.95,tall:true,make(c,luck,area){const old=area==='archive'||area==='kitchen',frame:MaterialKey=old?'steel':oak;for(const s of [-1,1])for(const z of [-.05,-.47])c.box(s*.90,.98,z,.04,1.96,.04,frame);for(const y of [.16,.60,1.04,1.48,1.92])c.box(0,y,-.26,1.84,.025,.46,frame);
    for(const y of [.173,.613,1.053,1.493])for(let i=0;i<4;i++){const x=-.66+i*.44,k=luck();if(k<.16)continue;if(area==='kitchen'){if(k<.6)c.round(x,y,-.26,[[.13,0],[.15,.05],[.15,.18+k*.2]],'steel',14);else for(let j=0;j<(c.fine?5:2);j++)c.round(x,y+j*.03,-.26,[[.08,0],[.14,.022],[.08,.012]],china,12);}
      else if(area==='archive')c.box(x,y+.14,-.26,.36,.28,.38,k<.5?shade:hide);else for(let j=0,m=c.fine?2+Math.floor(k*2.4):1;j<m;j++)if(j<m-1)c.box(x+(j%2)*.01,y+.035+j*.07,-.26,.36,.062,.37,k<.3?shade:linen);else c.soft(x+(j%2)*.01,y+.035+j*.07,-.26,.37,.066,.38,k<.3?shade:linen,.02);if(area==='archive')c.box(x,y+.16,-.455,.11,.06,.004,linen);}}},
  /** Pails under a drip that has stopped, or has not. */
  pails:{w:1.5,d:.62,h:.9,make(c,luck){for(const x of [-.44,.02]){c.round(x,0,-.30,[[.12,0],[.16,.27],[.17,.28],[.155,.27],[.13,.17],[0,.17]],'steel',14);c.limb(flowing([[x-.16,.27,-.30],[x-.12,.40,-.34],[x+.12,.40,-.34],[x+.16,.27,-.30]],3),.005,3,'steel',false);}
    c.bar([.42,.03,-.44],[.50,1.42,-.05],.026,.026,oak);c.pose({x:.42,y:.02,z:-.46,ry:.2},()=>{c.box(0,.04,0,.34,.05,.08,oak);c.sheet(6,2,(u,v)=>[(u-.5)*.40,.10-v*.095+.01*Math.sin(u*14),-.05-v*.13],shade);});c.bar([.56,.02,-.30],[.60,1.30,-.05],.022,.022,oak);if(luck()<.7)c.pose({x:-.14,y:.012,z:-.52,ry:luck()},()=>c.sheet(4,3,(u,v)=>[(u-.5)*.42,.008+.03*Math.sin(u*6)**2*v,(v-.5)*.22],shade));}},
  crates:{w:2.0,d:.70,h:1.0,make(c,luck){const box=(...a:[number,number,number,number,number,number,number])=>crate(c,...a);
    box(-.58,0,-.36,.70,.50,.52,.04);box(-.50,.50,-.34,.56,.40,.46,-.12);box(.22,0,-.34,.64,.44,.48,-.05);sack(c,.74,-.34,luck,1.05);if(luck()<.5)c.round(.24,.45,-.32,[[.10,0],[.12,.05],[.12,.24],[.06,.30],[.06,.34]],china,12);}},
  /** Towels on their hooks and slippers under the bench, in pairs, wet. */
  towels:{w:2.0,d:.48,h:.46,make(c,luck){c.box(0,1.62,-.0,1.86,.09,.05,oak);const n=5,odd=Math.floor(luck()*n);for(let i=0;i<n;i++){const x=-.74+i*.37;c.box(x,1.62,-.05,.022,.022,.07,brass);if(i!==odd)c.drape(x-.11,x+.11,1.02+luck()*.14,1.60,-.075,.05,2,i%2?linen:shade);}
    for(let i=0;i<4;i++)c.box(0,.44,-.13-i*.085,1.80,.028,.07,oak);for(const s of [-1,1])for(const z of [-.13,-.38])c.box(s*.78,.215,z,.05,.43,.05,oak);for(let i=0;i<4;i++)for(const s of [-1,1])c.pose({x:-.6+i*.38+s*.05,y:.015,z:-.27,ry:s*.05},()=>{c.box(0,.004,0,.085,.018,.25,shade);c.soft(0,.035,.05,.09,.04,.10,linen,.015);});c.soft(.52,.50,-.26,.40,.08,.28,linen,.03);c.soft(.52,.58,-.26,.38,.07,.27,shade,.03);}},
  /** What the visitors of the winter garden sat on, stacked. */
  pots:{w:2.0,d:.70,h:.8,make(c,luck){for(let i=0;i<5;i++){const x=-.78+i*.39,r=.13+luck()*.06,h=.24+luck()*.16;c.round(x,0,-.32-(i%2)*.10,[[r*.72,0],[r,h],[r*1.1,h],[r*1.1,h+.03],[r*.9,h+.03],[r*.86,h-.04],[0,h-.04]],i%2?'stone':china,14);const n=c.fine?6:3;for(let k=0;k<n;k++){const a=k*2.4+i,l=.24+luck()*.34;c.limb([[x,h-.05,-.32-(i%2)*.10],[x+Math.cos(a)*l*.25,h+l*.7,-.32-(i%2)*.10+Math.sin(a)*l*.2],[x+Math.cos(a)*l*.55,h+l*.55,-.32-(i%2)*.10+Math.sin(a)*Math.min(.2,l*.4)]],s=>.006*(1-s)+.0015,3,'earth');}}}},
} satisfies Record<string,Thing>;
type Name=keyof typeof THINGS;
const DRESS:Record<HotelRoom,readonly Name[]>={
  single:['frames','shoes','curtain','luggage','wardrobe','covered'],twin:['curtain','chairs','wardrobe','shoes','luggage','screen'],double:['screen','frames','wardrobe','curtain','palm','covered'],suite:['curtain','palm','frames','clock','sideboard','screen'],
  executive:['curtain','sideboard','wardrobe','frames','palm','luggage'],penthouse:['curtain','clock','palm','covered','frames','sideboard'],lounge:['frames','curtain','covered','clock','palm','chairs'],
  lobby:['cart','keys','bells','palm','clock','covered','luggage'],cloak:['hooks','luggage','shoes','frames','clock','rolls','covered'],
  restaurant:['waiter','sideboard','chairs','curtain','screen','palm'],bar:['chairs','frames','sideboard','clock','curtain','covered'],breakfast:['sideboard','waiter','screen','chairs','palm','rolls'],
  spa:['towels','screen','palm','chairs','covered'],bath:['towels','pails','screen','shoes','chairs'],
  linen:['rack','rolls','pails','bells','luggage','crates'],laundry:['rack','pails','bells','rolls','crates'],kitchen:['waiter','rack','crates','bells','pails'],pantry:['crates','rack','waiter','pails','chairs'],
  archive:['rack','crates','frames','clock','luggage','keys'],security:['keys','bells','rack','crates','chairs'],atrium:['pots','palm','chairs','covered'],conservatory:['palm','pots','screen','covered','chairs']};

// ---- The two corners -----------------------------------------------------------------------------------------------------------
/** A corner of the room: the walls lie at x 0 and z 0, and the ground of it goes out to −PLOT both ways. */
type Corner=(c:Hand,luck:Luck,power:number)=>void;
const parlour:Corner=(c,luck,power)=>{
  c.block(-1.55,-.55,2.3,.95,.84);c.shroud(-1.55,-.52,2.10,.78,(a,b)=>b>.14?.84:Math.abs(a)>.84?.62:.45+.015*Math.sin(a*8),.03,linen,luck()*6);
  club(c,{x:-2.72,z:-1.65,ry:-1.25});club(c,{x:-.62,z:-1.90,ry:1.2},hide);c.block(-2.72,-1.65,.86,.86,.96);c.block(-.62,-1.90,.86,.86,.96);
  c.round(-1.68,0,-1.85,[[.20,0],[.18,.02],[.035,.05],[.028,.44],[.10,.50]],brass,12);c.round(-1.68,.50,-1.85,[[.42,0],[.42,.03],[0,.032]],oak,22);c.block(-1.68,-1.85,.84,.84,.55);c.lay(NEWSPAPER,-1.62,.536,-1.92,.26,.35,.5);c.round(-1.86,.533,-1.72,[[.04,0],[.075,.02],[.07,.02],[.04,.008],[0,.008]],china,12);glass(c,-1.50,.533,-1.66);
  standard(c,-2.85,-.72,power);c.block(-2.85,-.72,.34,.34,1.7);
};
const diner:Corner=(c,luck,power)=>{
  laid(c,-2.10,-1.95,luck,power);c.block(-2.10,-1.95,1.24,1.24,1.2);c.block(-1.92,-2.87,.62,.60,.94);
  stacked(c,-.95,-.52,1.5,luck);c.block(-.95,-.52,1.5,.74,1.5);c.pose({x:-.52,z:-2.05,ry:Math.PI/2},()=>stacked(c,0,0,1.2,luck));c.block(-.52,-2.05,.74,1.2,1.5);palm(c,-2.75,-.55,luck,1.1);c.block(-2.75,-.55,.5,.5,1.2);
};
const music:Corner=(c,luck,power)=>{piano(c,-1.55,-1.35,luck);c.block(-1.55,-1.20,1.6,1.95,1.0);c.block(-1.45,-2.77,.7,.5,.52);standard(c,-2.85,-2.35,power);c.block(-2.85,-2.35,.34,.34,1.7);chair(c,{x:-.40,z:-2.70,ry:1.9});c.block(-.40,-2.70,.5,.5,.94);};
const arrivals:Corner=(c,luck,power)=>{
  cart(c,-2.35,-2.20,luck);c.block(-2.35,-2.20,1.2,.66,1.75);let x=-.40;for(let i=0;i<4;i++){const w=.62+luck()*.22,h=.40+luck()*.16;valise(c,x-w/2,0,-.42,w,h,.40,{key:([oak,hide,shade,hide] as const)[i],tag:i+3,ry:(luck()-.5)*.08});if(i%2===0)valise(c,x-w/2+.03,h+.002,-.42,w*.8,.22,.36,{key:i?hide:shade,ry:(luck()-.5)*.3,tag:i+8});x-=w+.06;}c.block(-1.75,-.42,3.0,.5,.7);
  // One case lies open. It was packed by somebody who had nothing to put in.
  c.pose({x:-.72,z:-1.75,ry:-1.2},()=>{c.box(0,.02,0,.78,.03,.48,hide);for(const s of [-1,1]){c.box(0,.09,s*.23,.78,.14,.02,hide);c.box(s*.38,.09,0,.02,.14,.46,hide);}c.box(0,.038,0,.74,.006,.44,linen);c.pose({y:.16,z:.24,rx:.30},()=>{c.box(0,.23,0,.78,.46,.03,hide);c.box(0,.23,-.018,.70,.38,.006,linen);});c.soft(-.18,.07,-.03,.28,.05,.30,shade,.02);});c.block(-.72,-1.75,.75,.95,.6);
  standard(c,-1.72,-1.15,power);c.block(-1.72,-1.15,.34,.34,1.7);
};
/** Sheets on lines, long after they were dry. */
const drying=(c:Hand,x:number,z:number,luck:Luck)=>{for(const s of [-1,1]){c.box(x+s*.95,1.0,z,.04,2.0,.04,oak);c.box(x+s*.95,.03,z,.05,.06,.62,oak);}for(const y of [1.96,1.30])c.limb([[x-.95,y,z],[x+.95,y,z]],.010,4,brass,false);c.drape(x-.86,x+.02,.42+luck()*.1,1.965,z-.018,.07,3,linen);c.drape(x+.10,x+.86,.74,1.965,z-.018,.06,3,shade);c.drape(x-.7,x+.6,.30,1.31,z+.03,.05,4,shade);};

/** The tin pendant is over the first rack. A strip across the joints of four
 * ceiling panels lights the fronts of the shelves across the room. Keep
 * its pool short of the walls, even in rooms with a door right by the rack. */
function workLight(kit:Kit,x:number,h:number,z:number,warm:boolean){
  const metal=warm?brass:'steel',faces=ALL&~PY;
  kit.box(x,h-.03,z,1.52,.06,.26,metal,faces);
  kit.box(x,h-.09,z,1.38,.06,.16,warm?'hotelBulb':'coolLight',faces);
  if(!kit.mobile)for(const s of [-1,1])kit.box(x+s*.48,h-.096,z,.024,.072,.17,metal,faces);
  kit.pool(x,h-.26,z,3.85,warm?'#f1d19e':'#c6e1e0',5.5,0,'square');
}

/** Everything of the room that is not its first furniture. `own` corners already stand full: there only the light is hung. */
export function dressRoom(kit:Kit,r:Room,type:HotelRoom){
  const cx=(r.x1+r.x2)*2,cz=(r.z1+r.z2)*2,hx=(r.x2-r.x1+1)*2,hz=(r.z2-r.z1+1)*2,luck=seededRandom(placeHash(kit.seed,r.x1,r.z1,91)),area=hotelArea(kit.layout.grid.get(Math.round(cx/4)+','+Math.round(cz/4))?.kind??'hall'),plan=hotelPlan(kit).sides,bed=['single','double','twin','suite','executive','penthouse'].includes(type),seats=['suite','executive','penthouse'].includes(type);
  const corner=(sx:1|-1,make:(c:Hand)=>void)=>{const c=hand(kit,cx+sx*(hx-FACE),cz+sx*(hz-FACE),sx>0?0:2);make(c);c.done();};
  // The corner by the north-western walls, then the one across from it: one of them is near whichever door one opens, the other far.
  if(bed){
    corner(-1,c=>{const bx=-(2.1-FACE),bz=-(2-FACE),w=type==='single'||type==='twin'?1.05:1.65;
      // At the foot of the bed a trunk, strapped; on the floor beside it what fell when somebody got up.
      valise(c,bx,0,bz-1.42,Math.min(1.1,w),.40,.42,{key:oak,tag:Math.floor(luck()*16)});c.block(bx,bz-1.42,Math.min(1.1,w),.42,.44);c.lay(NEWSPAPER,bx-w/2-.42,.02,bz-.62,.40,.52,.7);
      const [x,y,z]=c.world([bx-w/2-.52,1.30,bz+.36]);kit.fixture(x,y,z,'#efbd84',0,0,13);});
    corner(1,c=>{chair(c,{x:-1.95,z:-2.18,ry:Math.PI+.7});c.block(-1.95,-2.18,.52,.52,.94);const dye=(['rose','sand','sage','ochre'] as const)[Math.floor(luck()*4)];
      // In the largest rooms the lamp by the bed does not reach as far as this: whoever comes in here would see nothing but night.
      if(hx+hz>12){c.round(-2.78,.76,-1.0,[[.085,0],[.08,.02],[.02,.04],[.013,.20],[.010,.30]],brass,12);c.round(-2.78,1.0,-1.0,[[.17,0],[.09,.20]],'hotelLampShade',18);c.round(-2.78,1.03,-1.0,[[0,0],[.03,.03],[.03,.06],[0,.08]],'hotelBulb',8);glow(c,-2.55,1.42,-1.35,7.5);}
      // A screen between the door and the desk: whoever sat here did not want to be seen from there.
      c.pose({x:-3.0,z:-.42,ry:Math.PI/2},()=>{let z=0;for(let i=0;i<3;i++){const a=i%2?-.34:.34;c.pose({x:.28+i*.56,z:z-Math.sin(a)*.29,ry:a},()=>{for(const s of [-1,1])c.box(s*.27,.88,0,.035,1.70,.028,oak);for(const y of [.08,.60,1.71])c.box(0,y,0,.50,.05,.026,oak);c.box(0,.34,0,.50,.46,.010,oak);c.paper(-.25,.25,.625,1.685,-.007,dye);c.box(0,1.155,.002,.50,1.06,.010,shade);});z-=Math.sin(a)*.58;}});c.block(-3.0,-1.26,.34,1.72,1.72);});
  }else if(type==='restaurant'||type==='breakfast'){corner(-1,c=>diner(c,luck,12));corner(1,c=>(luck()<.5?music:parlour)(c,luck,6.5));}
  else if(type==='lounge'){corner(-1,c=>music(c,luck,12));corner(1,c=>parlour(c,luck,8));}
  else if(type==='cloak'){corner(-1,c=>arrivals(c,luck,12));corner(1,c=>parlour(c,luck,6.5));}
  else if(type==='lobby'||type==='bar')corner(1,c=>(type==='lobby'?arrivals:parlour)(c,luck,9));
  else if(type==='linen'||type==='laundry')corner(1,c=>{drying(c,-1.5,-2.55,luck);c.block(-1.5,-2.55,1.96,.5,2.0);});
  if(seats){const c=hand(kit,cx+hx-2,cz-hz+2.5,0);c.shroud(0,0,2.24,.84,(a,b)=>b>.16?.86:Math.abs(a)>.90?.63:.45+.02*Math.sin(a*6),.03,linen,luck()*6);c.done();}
  if(!bed&&!['restaurant','breakfast','lounge','cloak'].includes(type)){
    // Working light of the back rooms: a pan of tin over what is done there. In the counter rooms it hangs over the counter.
    corner(-1,c=>{const over=type==='lobby'||type==='bar',x=-1.92,z=over?-2.0:-2.5,y=over?2.04:2.34,h=r.h,warm=over||area==='archive'||area==='spa';c.box(x,(h+y+.24)/2,z,.010,h-y-.24,.010,'black');c.round(x,y,z,[[.21,0],[.20,.03],[.06,.15],[.035,.25]],warm?brass:'steel',18);c.round(x,y-.03,z,[[0,0],[.05,.03],[.05,.07],[0,.10]],'hotelBulb',8);glow(c,x,y-.14,z-.12,11,warm?'#efbd84':SKINS[area].lamp);});
  }
  // Behind the counter: a board of keys, unless that bay of the wall has something of its own to show; the shelf of the bar covers it whole.
  if(type==='bar'||type==='lobby'&&plan.get(sideKey(r.x1,r.z1,3))?.role!=='special'){const c=hand(kit,cx-hx+FACE+1.9,cz-hz+FACE,2);if(type==='lobby')THINGS.keys.make(c,luck);else bottles(c,luck);c.done();}
  islands(kit,r,{cx,cz,hx,hz,luck,seats,list:FLOOR[type],bare:area==='service'||area==='kitchen'||area==='archive'||area==='spa'||area==='atrium'});
  walls(kit,{cx,cz,hx,hz,luck,area,plan,r,seats,list:DRESS[type]});
  if((area==='archive'||area==='service'||area==='kitchen')&&hx>=6&&hz>=6)
    workLight(kit,cx+hx-4,r.h,cz+hz-4,area==='archive');
  if(r.h>=2.95&&area!=='service'&&area!=='kitchen'&&area!=='archive'&&area!=='spa'&&area!=='atrium')bagged(kit,cx,cz,r.h);
  ground(kit,r,{cx,cz,hx,hz,luck,plan,soiled:['service','kitchen','archive'].includes(area),wet:area==='spa'||area==='atrium'});
}
/** What the bar still has. The gaps are where the good ones stood. */
function bottles(c:Hand,luck:Luck){
  c.box(0,1.55,.06,2.7,1.20,.04,oak);c.box(0,1.55,.034,2.5,1.06,.008,'hotelGlass');for(const s of [-1,1])c.box(s*1.36,1.53,-.06,.06,1.32,.24,oak);c.box(0,2.20,-.06,2.82,.07,.26,oak);for(const y of [1.02,1.38,1.74]){c.box(0,y,-.06,2.66,.025,.22,oak);c.box(0,y+.03,-.165,2.66,.010,.010,brass);const n=c.fine?15:7;for(let i=0;i<n;i++){const k=luck();if(k<.24)continue;const t=.8+luck()*.3;c.round(-1.22+i*2.44/(n-1),y+.013,-.05,[[.036*t,0],[.038*t,.15*t],[.013,.21*t],[.014,.27*t],[0,.27*t]],k<.5?'parallelGreen':k<.72?'hotelGlass':k<.88?oak:china,8);}}
}
/** Between four crossings lies a square on which nobody has to walk. The two beside the full corners are left out, and so is the one that holds the middle of the room. */
function islands(kit:Kit,r:Room,{cx,cz,hx,hz,luck,seats,list,bare}:{cx:number;cz:number;hx:number;hz:number;luck:Luck;seats:boolean;list:readonly IsleName[];bare:boolean}){
  const nx=r.x2-r.x1,nz=r.z2-r.z1,spots:[number,number][]=[];
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=-hx+4+i*4,z=-hz+4+j*4;if(i===0&&j===0||i===nx-1&&j===nz-1||seats&&i===nx-1&&j===0||Math.hypot(x,z)<1)continue;spots.push([x,z]);}
  const from=Math.floor(luck()*list.length),most=kit.mobile||bare?2:3;
  // In the largest rooms the ones nearest to the middle first: the rest of the floor stays the dark that such a room needs.
  spots.map(p=>({p,far:Math.hypot(...p)+luck()*.8})).sort((a,b)=>a.far-b.far).slice(0,most).forEach(({p:[x,z]},i)=>{
    if(!bare)rug(kit,cx+x-1.35,cx+x+1.35,cz+z-WIDE/2,cz+z+WIDE/2,.017,true,0,1,(['wine','night','moss','sand'] as const)[Math.floor(luck()*4)]);
    // One side towards the middle of the room: that is where one comes from.
    const c=hand(kit,cx+x,cz+z,z>0?0:2);ISLES[list[(from+i)%list.length]](c,luck);c.done();});
}
type Sides=ReturnType<typeof hotelPlan>['sides'];
/** Things in a row along every wall, from corner to corner, but never before a door and never before a bay that is worth seeing itself. */
function walls(kit:Kit,{cx,cz,hx,hz,luck,area,plan,r,seats,list}:{cx:number;cz:number;hx:number;hz:number;luck:Luck;area:keyof typeof SKINS;plan:Sides;r:Room;seats:boolean;list:readonly Name[]}){
  // A phone draws one side of what a room holds: the first things that one meets.
  let left=kit.mobile?4:11,bag:Name[]=[];const from=Math.floor(luck()*list.length),deal=()=>{if(!bag.length)bag=list.map((_,i)=>list[(i+from)%list.length]);return bag;};
  for(const d of [3,0,2,1]){
    const [dx,dz]=DIR[d],alongX=!!dz,half=alongX?hx:hz,s=dx+dz,n=half/2,free:{a:number;b:number;role:string}[]=[];
    for(let i=0;i<n;i++){const at=-half+2+i*4,side=plan.get(sideKey(alongX?r.x1+i:s>0?r.x2:r.x1,alongX?s>0?r.z2:r.z1:r.z1+i,d));free.push({a:at-2,b:at+2,role:side?.role??'end'});}
    // Two corners across from each other are full; in the free ones the wall along x goes first.
    const full=(e:-1|1)=>{const sx=alongX?e:s,sz=alongX?s:e;return sx===sz||seats&&sx>0&&sz<0;},lo=-half+(full(-1)?PLOT+.42:alongX?.26:STRIP+.32),hi=half-(full(1)?PLOT+.42:alongX?.26:STRIP+.32);
    const runs:[number,number][]=[];for(const f of free){if(f.role==='door')continue;const last=runs.at(-1);if(last&&last[1]===f.a)last[1]=f.b;else runs.push([f.a,f.b]);}
    for(const [p,q] of runs){
      let a=Math.max(lo,p>-half?p-.30:p);const b=Math.min(hi,q<half?q+.30:q);
      for(let guard=0;guard<4&&left>0;guard++){
        const fits=(name:Name)=>{const t:Thing=THINGS[name];if(a+t.w>b)return false;return free.every(f=>f.b<=a+.25||f.a>=a+t.w-.25||(t.flat?f.role==='quiet':!t.tall||f.role!=='special'&&f.role!=='end'));},pool=deal(),name=pool.find(fits);
        if(!name){a+=.7;if(a>b-.8)break;continue;}
        pool.splice(pool.indexOf(name),1);const t:Thing=THINGS[name],slackness=Math.max(0,b-a-t.w),m=a+t.w/2+(slackness<1.2?slackness/2:.12+luck()*.25),face=(alongX?hz:hx)-FACE;
        const c=hand(kit,cx+(alongX?m:s*face),cz+(alongX?s*face:m),[3,1,0,2][d]);t.make(c,luck,area);left--;if(t.h)c.block(0,-t.d/2,t.w-.08,t.d,t.h);c.done();a=m+t.w/2+.22;
      }
    }
  }
}
/** Traces on the floor: strips of sailcloth that keep the carpet for the next season and lead from door to door, and what was dropped on them. */
function ground(kit:Kit,r:Room,{cx,cz,hx,hz,luck,plan,soiled,wet}:{cx:number;cz:number;hx:number;hz:number;luck:Luck;plan:Sides;soiled:boolean;wet:boolean}){
  const c=hand(kit,cx,cz,0),doors:[number,number][]=[];
  for(let x=r.x1;x<=r.x2;x++)for(let z=r.z1;z<=r.z2;z++)for(let d=0;d<4;d++)if(plan.get(sideKey(x,z,d))?.role==='door')doors.push([x*4-cx+DIR[d][0]*1.72,z*4-cz+DIR[d][1]*1.72]);
  // Behind a door in the second of four cells the way lies beside the middle: there the strips meet.
  const kx=doors.find(([,z])=>Math.abs(z)>hz-1)?.[0]??0,kz=doors.find(([x])=>Math.abs(x)>hx-1)?.[1]??0,strip=(x0:number,z0:number,x1:number,z1:number,y:number)=>{const l=Math.hypot(x1-x0,z1-z0),ux=(x1-x0)/l,uz=(z1-z0)/l,o=luck()*6,n=Math.max(1,Math.ceil(l/(c.fine?.55:1.3))),edge=(t:number,s:number)=>s*(.44+.02*Math.sin(t*1.7+o))+.03*Math.sin(t*.9+o);
    // One plain corner of the printed sheet, dyed: sailcloth that is dirtier with every step towards the middle.
    for(let i=0;i<n;i++){const t0=i/n*l,t1=(i+1)/n*l,q=(t:number,s:number):V=>[x0+ux*t-uz*edge(t,s),y,z0+uz*t+ux*edge(t,s)],dim=.44+.028*Math.sin(i*2.1+o)-.13*(i/n);c.flat('hotelPrint',[q(t0,-1),q(t0,1),q(t1,1),q(t1,-1)],[0,1,0],[.955,.52,.965,.52,.965,.54,.955,.54],[dim*1.02,dim,dim*.90]);}};
  if(!soiled&&!wet)doors.forEach(([x,z],i)=>strip(x,z,Math.abs(x)>hx-1?kx+Math.sign(kx-x)*.45:x,Math.abs(x)>hx-1?z:kz+Math.sign(kz-z)*.45,.024+i*.004));
  // Steps that go to the furniture and do not come back.
  const [dx,dz]=doors[Math.floor(luck()*doors.length)]??[0,hz-2],tx=-hx+3.5,tz=-hz+3.4,far=Math.hypot(tx-dx,tz-dz),steps=Math.min(c.fine?16:9,Math.floor(far/.62)),ry=Math.atan2(tx-dx,tz-dz),key:MaterialKey=wet?'hotelGlass':shade;
  if(luck()<.62)for(let i=1;i<steps;i++){const t=i*.62/far,s=i%2?1:-1;c.pose({x:dx+(tx-dx)*t+Math.cos(ry)*s*.10,y:.052,z:dz+(tz-dz)*t-Math.sin(ry)*s*.10,ry:ry+s*.09},()=>{const sole=(z:number,w:number,l:number)=>c.geom(new THREE.CircleGeometry(1,c.fine?9:6).rotateX(-Math.PI/2).scale(w,1,l).translate(0,0,z),key);sole(.055,.042,.075);sole(-.085,.032,.042);});}
  else for(let i=0;i<(c.fine?9:4);i++){const q=luck()<.6?NEWSPAPER:PICTURES[3+Math.floor(luck()*3)],t=.2+luck()*.75,w=.24+luck()*.14;c.lay(q,dx+(tx-dx)*t+(luck()-.5)*1.5,.05+i*.0012,dz+(tz-dz)*t+(luck()-.5)*1.5,w,w*1.36,luck()*6.3,.55);}
  c.done();
}
