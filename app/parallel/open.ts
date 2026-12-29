import * as THREE from 'three';
import {DIR,type Dir} from '../corridor-plans.ts';
import {ALL,NY,PY} from '../static-batch.ts';
import {edgeFrame} from '../house/frame.ts';
import type {Kit} from '../build-kit.ts';
import type {Cell} from '../shrine-layout.ts';
import type {MaterialKey} from '../world-materials.ts';
import {faultOf,hollow,minuteOf,numberOf,runsOn,type Bay} from './bays.ts';
import {figures} from './face.ts';

/** 渡り場 and 庭園: walks without walls or roof, over black water. Whatever stands beside them stands outside the rail, on a
 * slab of its own that nobody can step on; so the way stays as wide as it is. */
const STREET='#dcd9c2',DUSK='#e8cfa4';
/** Everything outside the rail, drawn round: seen from both sides and from the walks across the water. */
type Out={f:ReturnType<typeof edgeFrame>;box(t:number,y:number,u:number,w:number,h:number,d:number,key:MaterialKey,faces?:number):void;put(g:THREE.BufferGeometry,t:number,y:number,u:number,key:MaterialKey):void;lamp(t:number,y:number,u:number,color:string,power?:number):void;fine:boolean;chance:number;kit:Kit;c:Cell};
/** The rail of a walk. `bay` may take a piece of it for something that stands beyond. */
export function rail(kit:Kit,c:Cell,dir:Dir,bay:Bay){
  const f=edgeFrame(kit,c.x,c.z,dir),fine=!kit.mobile,both=f.IN|f.OUT,garden=bay.area==='garden';
  f.box(0,.09,2.0,4,.30,.30,'concrete',both|PY);
  const post=garden?.07:.05,posts=fine?[-1.33,0,1.33]:[-1,1];
  for(const t of posts)f.box(t,.68,2.0,post,.92,post,'steel',both|f.LEFT|f.RIGHT);
  f.box(0,1.12,2.0,4,.06,.09,garden?'hotelOak':'steel',both|PY|(fine?NY:0));
  for(const y of fine?[.42,.66,.90]:[.55,.84])f.box(0,y,2.0,4,.022,.022,'steel',both);
  // Where the rail stops, a post of concrete ends it.
  for(const s of [-1,1] as const)if(!runsOn(kit.layout,c.x,c.z,dir,s))f.box(s*1.93,.62,2.0,.14,1.24,.26,'concreteWall',ALL&~NY);
  const [dx,dz]=DIR[dir];if(bay.front!==dir)return;
  const o:Out={f,fine,kit,c,chance:bay.chance,box:(t,y,u,w,h,d,key,faces=ALL&~NY)=>f.box(t,y,u,w,h,d,key,faces),put(g,t,y,u,key){f.put(g.translate(t,y,-u),key);},lamp(t,y,u,color,power=6){if(bay.lit)f.fixture(t,y,u,color,.05,power);}};
  if(bay.special<0||bay.sloping||bay.ends[dir]||!hollow(kit.layout,c.x+dx,c.z+dz)){post0(o,garden);return;}
  (garden?GARDEN:BRIDGE)[bay.special](o);
}
/** A street lamp at the kerb. Its arm reaches in over the rail, high enough for every mask. */
function post0(o:Out,garden=false,t=1.33){
  const n=o.fine?8:5;o.put(new THREE.CylinderGeometry(.035,.055,garden?2.80:3.06,n,1,true),t,garden?1.40:1.53,2.02,'steel');
  if(garden){o.put(new THREE.SphereGeometry(.17,o.fine?14:8,o.fine?10:6),t,2.99,2.02,'light');o.box(t,2.80,2.02,.14,.06,.14,'steel',ALL);o.lamp(t,2.99,1.84,DUSK);return;}
  o.box(t,3.03,1.70,.05,.05,.66,'steel',ALL);o.box(t,2.96,1.42,.16,.08,.40,'steel',ALL);o.box(t,2.915,1.42,.12,.015,.34,'coolLight',NY|o.f.LEFT|o.f.RIGHT|o.f.IN);o.lamp(t,2.86,1.42,STREET);
}
/** A slab out there, carried by a strut from the edge of the walk. */
const slab=(o:Out,t:number,w:number,d=1.1)=>{o.box(t,-.02,2.15+d/2,w,.16,d,'concrete',ALL);if(o.fine)o.box(t,-.35,2.15+d*.4,w*.6,.5,.10,'concreteWall',ALL&~PY);};
/** A telephone box over the water. It is lit, the receiver is on its hook, and the door is on the far side. */
function phone(o:Out){
  const t=-.2,u=2.72;slab(o,t,1.3,1.2);for(const a of [-1,1])for(const b of [-1,1])o.box(t+a*.44,1.18,u+b*.44,.07,2.24,.07,'steel');
  o.box(t,2.36,u,1.02,.16,1.02,'civicEnamel',ALL);o.box(t,2.27,u,.80,.02,.80,'coolLight',NY);for(const s of [-1,1]){o.box(t,2.36,u+s*.515,.70,.11,.012,'coolLight',s<0?o.f.IN:o.f.OUT);}
  o.box(t,.16,u,.92,.20,.92,'civicEnamel',ALL&~PY&~NY);for(const y of [.95,1.6])for(const b of [-1,1])o.box(t,y,u+b*.44,.84,.03,.03,'steel');
  o.box(t+.24,1.28,u+.28,.30,.42,.22,'candyYellow');o.box(t+.18,1.30,u+.15,.06,.30,.06,'black');if(o.fine)figures({strip(a:number,y:number,_r:number,w:number,h:number,key:MaterialKey){o.box(a,y,u+.162,w,h,.004,key,o.f.IN);}},t+.30,1.40,0,.05,String(numberOf(o.kit.seed,0,0)),'coolLight');o.box(t,.98,u+.32,.86,.03,.22,'steel',ALL);
  // Milky panes at the back and the sides: from afar the box is a piece of light standing on the water.
  o.box(t,1.28,u+.445,.80,1.92,.012,'washiLit',o.f.IN|o.f.OUT);for(const s of [-1,1])o.box(t+s*.445,1.28,u,.012,1.92,.80,'parallelWindow',o.f.LEFT|o.f.RIGHT);
  o.lamp(t,2.2,1.72,'#d5e4de');
}
/** Traffic lights where nothing drives. Neither red nor green: only the glass in the middle is lit. */
function signal(o:Out){
  const t=.9,n=o.fine?8:5;o.put(new THREE.CylinderGeometry(.05,.07,3.4,n,1,true),t,1.7,2.05,'steel');o.box(t-.75,3.32,2.05,1.6,.07,.07,'steel',ALL);o.box(t-1.2,3.22,2.03,1.16,.40,.20,'civicEnamel',ALL);
  for(let i=0;i<3;i++){o.put(new THREE.CircleGeometry(.135,o.fine?16:9),t-1.56+i*.36,3.22,1.925,i===1?'light':'black');if(o.fine)o.box(t-1.56+i*.36,3.37,1.86,.30,.02,.13,'steel',ALL);}
  o.box(t,1.25,2.0,.20,.32,.14,'candyYellow',ALL);o.box(t,1.28,1.925,.09,.09,.01,'black',o.f.IN);o.lamp(t-1.2,3.05,1.62,'#ecd2a0');
}
/** A bus stop: a bench, a roof, and a timetable with nothing in it. */
function stop(o:Out){
  slab(o,0,3.2,1.25);const u=2.75;for(const t of [-1.45,1.45])o.box(t,1.2,u+.4,.07,2.3,.07,'steel');o.box(0,2.40,u,3.2,.09,1.2,'roofMetal',ALL);o.box(0,2.335,u-.2,2.4,.03,.10,'coolLight',NY|o.f.IN);
  o.box(0,1.45,u+.44,2.8,1.5,.04,'parallelWindow',ALL);o.box(-.35,.50,u+.12,1.9,.06,.38,'candyBlue',ALL);for(const t of [-1.1,.4])o.box(t,.28,u+.12,.06,.42,.30,'steel');if(faultOf(o.kit.seed)==='turned')o.box(-.35,.80,u-.08,1.9,.34,.04,'candyBlue',ALL);else o.box(-.35,.80,u+.32,1.9,.34,.04,'candyBlue',ALL);
  o.box(1.05,1.55,u+.38,.62,.92,.04,'steel');o.box(1.05,1.55,u+.355,.54,.84,.01,'coolLight',o.f.IN);if(o.fine)for(let i=0;i<5;i++)o.box(1.05,1.85-i*.15,u+.348,.44,.012,.004,'black',o.f.IN);
  o.lamp(0,2.3,1.75,STREET);
}
const BRIDGE:readonly ((o:Out)=>void)[]=[phone,o=>post0(o),stop,signal];

/** A swing beyond the rail. It hangs straight. */
function swing(o:Out){
  slab(o,0,2.9,1.5);const u=2.95;for(const t of [-1.3,1.3])for(const s of [-1,1])o.put(new THREE.CylinderGeometry(.035,.035,2.5,o.fine?7:5,1,true).rotateX(s*.24),t,1.26,u+s*.29,'candyBlue');
  o.put(new THREE.CylinderGeometry(.04,.04,2.75,o.fine?7:5,1,true).rotateZ(Math.PI/2),0,2.45,u,'candyBlue');for(const t of [-.62,.62]){for(const s of [-1,1])o.box(t+s*.19,1.48,u,.018,1.92,.018,'steel',ALL&~PY&~NY);o.box(t,.52,u,.44,.04,.20,'candyRed',ALL);}
  post0(o,true,1.72);
}
/** The clock of a park, on its pole, both faces lit. It shows the minute that all of them show. */
function clocktower(o:Out){
  const t=.4,u=2.55,n=o.fine?22:12,m=minuteOf(o.kit.seed);slab(o,t,1.1,.8);o.put(new THREE.CylinderGeometry(.06,.10,2.9,o.fine?8:5,1,true),t,1.5,u,'steel');o.put(new THREE.CylinderGeometry(.44,.44,.18,n).rotateX(Math.PI/2),t,3.32,u,'steel');
  for(const s of [-1,1]){const lay=(g:THREE.BufferGeometry,r:number,key:MaterialKey)=>o.put(s>0?g:g.rotateY(Math.PI),t,3.32,u-s*(.095+r),key);lay(new THREE.CircleGeometry(.38,n),0,'light');for(const [turn,long,wide] of [[m/720,.21,.045],[m%60/60,.31,.03]])lay(new THREE.PlaneGeometry(wide,long).translate(0,long*.4,0).rotateZ(-turn*Math.PI*2),.006,'black');}
  o.lamp(t,3.1,1.9,DUSK);
}
/** A tree in a concrete box, clipped to a ball that is a little too round. */
function tree(o:Out){
  slab(o,-.2,1.9,1.5);const u=2.85,n=o.fine?7:5;o.box(-.2,.30,u,1.5,.52,1.2,'concreteWall');o.box(-.2,.565,u,1.36,.01,1.16,'earth',PY);o.put(new THREE.CylinderGeometry(.05,.09,1.9,n,1,true),-.2,1.45,u,'hotelOak');
  o.put(new THREE.SphereGeometry(.68,o.fine?20:12,o.fine?14:8),-.2,2.55,u,'parallelGreen');o.put(new THREE.SphereGeometry(.27,o.fine?12:8,o.fine?8:5),.28,.74,u+.2,'parallelGreen');
  post0(o,true,1.45);
}
/** A drinking fountain and a slide that ends over the water. */
function slide(o:Out){
  slab(o,-.3,2.6,1.3);const u=2.85;for(const s of [-1,1]){o.box(-1.2,.95,u+s*.26,.05,1.9,.05,'candyRed');o.box(-1.55,1.2,u+s*.26,.05,2.4,.05,'candyRed');}for(let i=0;i<5;i++)o.box(-1.55,.30+i*.32,u,.05,.04,.50,'steel',ALL);o.box(-1.35,1.86,u,.5,.05,.56,'steel',ALL);
  const g=new THREE.BoxGeometry(2.6,.04,.50).rotateZ(-.72);o.put(g,-.18,1.0,u,'steel');for(const s of [-1,1])o.put(new THREE.BoxGeometry(2.6,.16,.03).rotateZ(-.72),-.16,1.07,u+s*.26,'candyYellow');
  post0(o,true,1.45);
}
const GARDEN:readonly ((o:Out)=>void)[]=[swing,clocktower,tree,slide];
/** A wall between two open walks: concrete with holes in it, and one bay in three with a lamp in the middle hole. */
export function gardenWall(kit:Kit,c:Cell,dir:Dir,bay:Bay){
  const f=edgeFrame(kit,c.x,c.z,dir),h=c.h>=8?3.6:Math.max(1.4,c.h),fine=!kit.mobile;f.box(0,h/2,1.93,4,h,.14,'concreteWall',f.IN|f.LEFT|f.RIGHT);f.box(0,h+.05,1.95,4,.10,.20,'concrete',f.IN|PY|NY);f.box(0,.12,1.84,4,.24,.04,'concrete',f.IN|PY);
  const own=bay.front===dir;for(const t of fine?[-1.2,-.4,.4,1.2]:[-.8,.8]){f.box(t,1.62,1.857,.34,.34,.006,'black',f.IN);if(fine)for(const v of [-.09,.09])f.box(t+v,1.62,1.852,.03,.34,.01,'concrete',f.IN);}
  if(own&&bay.lit){f.box(0,2.32,1.845,.52,.13,.03,'steel',f.IN|NY|f.LEFT|f.RIGHT);f.box(0,2.32,1.828,.46,.08,.004,'light',f.IN);f.fixture(0,2.34,1.6,DUSK,.05,6);}
}

