import {DIR,type Dir} from '../corridor-plans.ts';
import {siteOf,chance,HOUSE,OPEN} from './site.ts';
import {F,L,R,SHOWN,T,U,letters,shell,type P} from './shell.ts';
import {dial,glazed,hollow,pane,surround,wheel,type Bay,type Hole} from './bays.ts';
import {CEILING,fitting,pierAt} from './inside.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';

/** What a house on a terrace is made of: a hut of boards on field stones, an engine house of concrete and iron, the poured walls of the observatory. */
export type Front='ridge'|'guide'|'summit';
export const frontOf=(area:string):Front=>area==='guide'?'guide':area==='summit'?'summit':'ridge';
export const CORNER:Readonly<Record<Front,MaterialKey>>={ridge:'wood',guide:'steel',summit:'concreteWall'};
const FOOT:Readonly<Record<Front,number>>={ridge:.52,guide:.86,summit:.36};
/** Under this height the wall of a house is covered by its eaves. */
const TOP=CEILING;
type Face={id:string;make:(b:Bay)=>void};
function foot(b:Bay,k:Front){const {s}=b,h=FOOT[k],d=b.u-b.near;s.box(k==='ridge'?'rock':'concreteWall',0,h/2,b.near+d/2,4,h,d,F|T);if(k==='guide')s.box('steel',0,h+.02,b.near+d/2,4,.04,d,F|T);}
/** The plain wall over the plinth, with a hole for whatever is set into it. */
function skin(b:Bay,k:Front,hole?:Hole){
  const {s,low}=b,y=FOOT[k];
  if(k==='summit'){pane(b,'concreteWall',y,TOP,hole);s.box('black',0,2.94,b.u-.004,4,.022,.008,F);return;}
  if(k==='guide'){
    if(low){pane(b,'rust',y,TOP,hole);return;}const piece=(t0:number,t1:number,y0:number,y1:number)=>{if(t1-t0<.05||y1-y0<.05)return;const n=Math.max(2,Math.round((t1-t0)/.24)&~1);s.sheet('rust',n,1,(i,j)=>[t0+(t1-t0)*i/n,j?y1:y0,b.u+(i&1?.025:-.025)]);};
    if(!hole)piece(-2,2,y,TOP);else{piece(-2,hole[0],y,TOP);piece(hole[1],2,y,TOP);piece(hole[0],hole[1],y,hole[2]);piece(hole[0],hole[1],hole[3],TOP);}return;
  }
  pane(b,'planks',y,TOP,hole);const inHole=(t:number)=>hole&&t>hole[0]-.03&&t<hole[1]+.03;
  for(let i=0;i<(low?4:8);i++){const t=-1.75+i*(low?1.167:.5);if(!inHole(t)){s.box('wood',t,(y+TOP)/2,b.u-.018,.055,TOP-y,.036,F|L|R);continue;}if(hole![2]-y>.1)s.box('wood',t,(y+hole![2])/2,b.u-.018,.055,hole![2]-y,.036,F|L|R);s.box('wood',t,(hole![3]+TOP)/2,b.u-.018,.055,TOP-hole![3],.036,F|L|R);}
}
function studs(b:Bay,k:Front){
  const {s}=b,m=CORNER[k],y=FOOT[k];skin(b,k);
  if(k==='summit'){for(const t of [-1.1,1.1])s.box(m,t,(y+TOP)/2,b.near+.05,.34,TOP-y,.10,F|L|R);return;}
  s.box(m,0,(y+TOP)/2,b.near+.05,.16,TOP-y,.09,F|L|R);s.box(m,0,2.86,b.near+.05,4,.14,.08,F|T|U);
  // The rain comes down from the eaves in an iron pipe.
  if(k==='guide'){s.bar('rust',[1.55,.10,b.near+.05],[1.55,TOP-.2,b.near+.05],.05,s.mobile?5:7);for(const v of [1.0,2.4])s.box('steel',1.55,v,b.near+.05,.15,.05,.09,F|T|U);}
  else if(!s.mobile)for(const e of [-1,1])s.quad('wood',...((e<0?[[-.08,2.18,b.near+.012],[-.08,2.33,b.near+.012],[-.72,2.79,b.near+.012],[-.86,2.79,b.near+.012]]:[[.08,2.18,b.near+.012],[.86,2.79,b.near+.012],[.72,2.79,b.near+.012],[.08,2.33,b.near+.012]]) as [P,P,P,P]));
}
/** 雨戸: the shutters are closed, and a bar lies across them. */
const shutters:Face={id:'shutters',make(b){const {s,low}=b,h:Hole=[-.80,.80,1.10,2.25];skin(b,'ridge',h);surround(s,'wood',h,b.near+.06,.10,.10);for(const e of [-1,1]){s.box('planks',e*.40,1.675,b.u-.01,.76,1.10,.05,F|L|R);if(!low)for(const y of [1.32,2.03])s.box('wood',e*.40,y,b.u-.045,.72,.09,.025,F|T|U);}s.box('wood',0,1.66,b.near+.045,1.30,.09,.06,F|T|U);}};
/** A small light behind bars. Whoever knocks gets no answer. */
const window=(k:Front,lit:boolean):Face=>({id:k+(lit?'-lit':'-window'),make(b){const {s}=b,h:Hole=lit?[-.42,.42,1.45,2.15]:[-.72,.72,1.22,2.22],m:MaterialKey=k==='ridge'?'wood':'steel';skin(b,k,h);hollow(s,h,b.u,b.u+.05,m,null);glazed(s,h,b.u+.045,lit?2:3,2,m,b.v,lit?'light':null);surround(s,m,h,b.near+.055,.09,.09);if(k!=='ridge')for(let i=0;i<(s.mobile?2:4);i++){const t=h[0]+(i+1)*(h[1]-h[0])/(s.mobile?3:5);s.bar('rust',[t,h[2],b.near+.03],[t,h[3],b.near+.03],.014,4);}if(k==='ridge')s.box('linen',0,h[2]+.02,b.near+.05,h[1]-h[0],.05,.09,F|T);}});
/** 薪: the wood for a winter, sawn and stacked under the eaves up to the sill. */
const stack:Face={id:'stack',make(b){const {s,v,low}=b;skin(b,'ridge');const n=low?5:9,m=low?3:6,step=2.7/n,r=step*.47;s.face('black',-1.42,1.42,.52,.54+m*step*.88,b.u-.02);for(let j=0;j<m;j++)for(let i=0;i<n;i++){if(j===m-1&&(v>>(i%13))&1)continue;const t=-1.28+i*step+(j&1?step*.42:0),y=.54+r+j*step*.87,k=((v>>(i+j)%19)&3)*.004;s.disc('wood',t,y,b.near+.012+k,r*(.92+k*4),low?5:7);}for(const t of [-1.48,1.52])s.box('wood',t,1.10,b.near+.05,.08,1.25,.09,F|L|R|T);}};
/** 掲示: the board of the engine house. */
const notice:Face={id:'notice',make(b){const {s,v}=b;skin(b,'guide');s.box('linen',-.15,1.86,b.near+.045,.62,1.00,.04,SHOWN);letters(s,v&1?'出口':'三工',-.15,1.86,b.near+.022,.44);s.box('steel',.72,1.52,b.near+.06,.42,.60,.10,SHOWN);s.box('rust',.72,1.62,b.near+.005,.08,.20,.03,SHOWN);s.bar('steel',[.72,1.82,b.near+.06],[.72,TOP-.1,b.near+.06],.026,5);}};
/** A louvre through which the engine once breathed. */
const louvre:Face={id:'louvre',make(b){const {s,low}=b,h:Hole=[-.62,.62,1.30,2.40];skin(b,'guide',h);s.face('black',...h,b.u+.02);const n=low?4:8;for(let i=0;i<n;i++){const y=1.30+i*1.10/n;s.quad('steel',[-.62,y,b.near+.03],[.62,y,b.near+.03],[.62,y+1.10/n*.9,b.u],[-.62,y+1.10/n*.9,b.u]);}surround(s,'steel',h,b.near+.06,.08,.10);}};
/** 丸窓: a round window, for an instrument that is no longer there. */
const porthole:Face={id:'porthole',make(b){const {s,low}=b;skin(b,'summit');const n=low?10:18;s.disc('black',0,1.82,b.u-.012,.50,n);s.disc('steel',0,1.82,b.near+.02,.62,n,.48);for(const [w,h] of [[.95,.035],[.035,.95]] as const)s.box('steel',0,1.82,b.u-.03,w,h,.03,F);if(!low)for(let i=0;i<8;i++){const g=i*Math.PI/4+.39;s.disc('black',Math.cos(g)*.55,1.82+Math.sin(g)*.55,b.near+.014,.022,5);}}};
/** The instruments that hang on the outer wall, read every hour until a certain night. */
const meters:Face={id:'meters',make(b){const {s,v}=b;skin(b,'summit');dial(s,-.55,1.80,b.near+.03,.22,1.2+(v&3)*.8);s.box('linen',.18,1.78,b.near+.05,.17,.86,.05,SHOWN);s.box('rust',.18,1.62,b.near+.020,.022,.46,.006,F);wheel(s,.80,1.40,b.near+.02,.14);s.bar('steel',[.80,.36,b.near+.05],[.80,1.40,b.near+.05],.03,5);s.box('steel',-.55,2.30,b.near+.05,.70,.05,.09,F|T|U|L|R);}};
const FACES:Readonly<Record<Front,readonly Face[]>>={ridge:[shutters,stack,window('ridge',true)],guide:[window('guide',false),louvre,notice,window('guide',true)],summit:[porthole,window('summit',false),meters]};
/** The outside of a house, as somebody on the terrace sees it. */
export function raiseFront(kit:Kit,x:number,z:number,d:Dir){
  const site=siteOf(kit),[dx,dz]=DIR[d],k=frontOf(site.at(x+dx,z+dz)===HOUSE?site.area(x+dx,z+dz):site.area(x,z)),s=shell(kit,x,z,d);
  const b:Bay={s,v:chance(kit.seed,x,z,d+5),u:1.955,near:1.835,deep:0,top:TOP,vault:false,l:'on',r:'on',along:d<2?z*4:x*4,line:0,low:kit.mobile},letter=site.letter(x,z,d);
  foot(b,k);if(letter==='special')FACES[k][site.pick(x,z,d)%FACES[k].length].make(b);else if(letter==='frame')studs(b,k);else skin(b,k);
  for(const e of [-1,1] as const)if(site.turn(x,z,d,e)!=='on')pierAt(kit,x,z,d,e,CEILING,CORNER[k]);s.done();
}
/** The wall of a house over its own door. */
export function raiseOverDoor(kit:Kit,x:number,z:number,d:Dir,from:number){
  const site=siteOf(kit),[dx,dz]=DIR[d];if(site.at(x,z)!==OPEN||site.at(x+dx,z+dz)!==HOUSE)return;const k=frontOf(site.area(x+dx,z+dz)),s=shell(kit,x,z,d);
  skin({s,v:chance(kit.seed,x,z,d+5),u:1.955,near:1.835,deep:0,top:TOP,vault:false,l:'on',r:'on',along:d<2?z*4:x*4,line:0,low:kit.mobile},k,[-2,2,FOOT[k],from]);s.done();
}
/** 庇: a small roof over a door that leads out of the weather, and the board that says whose door it is. */
export function raiseCanopy(kit:Kit,x:number,z:number,d:Dir){
  const site=siteOf(kit),[dx,dz]=DIR[d],k=frontOf(site.area(x+dx,z+dz)),s=shell(kit,x,z,d),m=CORNER[k],w=1.72,low=kit.mobile,cover:MaterialKey=k==='ridge'?'planks':k==='guide'?'roofMetal':'concreteWall',reach=site.lined(x,z)?1.40:.95;
  if(k==='summit'){s.box('concreteWall',0,3.20,(reach+1.86)/2,w*2,.16,1.86-reach,SHOWN);s.box('black',0,3.11,(reach+.09),w*2-.2,.02,.02,U);}
  else{s.quad(cover,[-w,3.08,reach],[w,3.08,reach],[w,3.52,1.86],[-w,3.52,1.86]);s.quad(cover,[-w,3.47,1.86],[w,3.47,1.86],[w,3.03,reach],[-w,3.03,reach]);s.box(m,0,3.055,reach,w*2,.07,.04,F|U|L|R);
    for(const t of [-w+.12,w-.12]){s.quad(m,[t-.03,2.90,1.84],[t+.03,2.90,1.84],[t+.03,3.08,reach+.18],[t-.03,3.08,reach+.18]);if(!low)for(const e of [-1,1])s.quad(cover,...((e<0?[[t,3.47,1.86],[t,2.98,1.86],[t,3.04,reach+.1],[t,3.08,reach]]:[[t,2.98,1.86],[t,3.47,1.86],[t,3.08,reach],[t,3.04,reach+.1]]) as [P,P,P,P]));}}
  s.box(k==='summit'?'linen':'planks',0,3.70,1.80,.96,.34,.05,F|T|U|L|R);const text=k==='ridge'?'山中':k==='guide'?'入口':'山上';for(let i=0;i<2;i++)letters(s,text[i],-.21+i*.42,3.70,1.772,.30);
  if(site.porch(x,z,d)){const u=reach+.34;s.bar('black',[1.12,3.06,u],[1.12,3.22,u],.012,4);fitting(s,k==='ridge'?'hut':k==='guide'?'ore':'dam',1.12,2.98,u);s.lamp(1.12,2.80,u-.06,k==='ridge'?'#dfae72':k==='guide'?'#d6c29a':'#bccbd2',8);}s.done();
}
