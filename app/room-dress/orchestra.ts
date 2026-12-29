import {ALL,NY,NZ,PX,NX} from '../rooms/craft.ts';
import type {Dressing} from './frame.ts';
import {bench,bills,counter,crates,curtain,desk,drawers,drums,folded,gears,leaning,litter,lockers,mirrors,pegs,rail,ring,rug,shelf,shoe,toolboard,tread,trunks,worn,tally,type Hand,type Piece,type Stuff} from './pieces.ts';
import {chart,fiddle,heapOf,left,seats,stands,trestles,waiting} from './isles.ts';

const STUFF:Stuff={wood:'wood',board:'wood',metal:'steel',bright:'gold',tint:'red',cloth:'circusRed',linen:'linen',paper:'paper',dark:'black',glow:'light'};
const SHOWN=ALL&~NY,SIDES=PX|NX;
/** Cases of basses and cellos, upright against the wall, their lids strapped. One stands open, and lined with red. */
const cases:Piece=({d,s},c,w,dp,tall)=>{
  const k=Math.max(2,Math.round(w/.62)),open=Math.floor(d.random()*k);for(let i=0;i<k;i++){const h=tall*(.72+.27*d.random()),r=Math.min(.27,w/k*.46),x=-w/2+(i+.5)*w/k,q=h,out:[number,number][]=[[-r*.55,0],[r*.55,0],[r,q*.13],[r*.98,q*.28],[r*.62,q*.42],[r*.76,q*.58],[r*.52,q*.72],[r*.20,q*.80],[r*.18,q*.98],[-r*.18,q*.98],[-r*.20,q*.80],[-r*.52,q*.72],[-r*.76,q*.58],[-r*.62,q*.42],[-r*.98,q*.28],[-r,q*.13]];
    // The waist makes the outline hollow: a case is four convex pieces, one upon the other.
    const part=(ids:readonly number[],z:number,t:number,key:Stuff[keyof Stuff],g=1)=>c.plate(ids.map(j=>[out[j][0]*g,h*.5+(out[j][1]-h*.5)*g] as [number,number]),t,key,{z});
    c.pose({x,z:.04,rx:.06,rz:(d.random()-.5)*.05},()=>{const all=(z:number,t:number,key:Stuff[keyof Stuff],g=1)=>{for(const ids of [[0,1,2,3,4,13,14,15],[4,5,6,11,12,13],[6,7,10,11],[7,8,9,10]])part(ids,z,t,key,g);};
      all(0,dp*.52,i%3===1?s.tint:s.dark);if(i===open)all(-dp*.265,.006,s.cloth,.86);else{for(const y of [.30,.62])c.box(0,h*y,-dp*.27,r*1.5,.03,.016,s.wood,NZ);for(const y of [.2,.5])c.box(r*.55,h*y,-dp*.275,.05,.06,.02,s.bright,NZ|SIDES);}});}
};
/** An upright whose lid is up: hammers and strings, and keys of which one stays down. */
const piano:Piece=({d,s},c,w,dp,tall)=>{
  const h=Math.min(1.32,tall),keys=c.fine?30:12,down=Math.floor(d.random()*keys);c.box(0,h/2,.14,w,h,dp-.30,s.dark,SHOWN);c.box(0,.34,-.02,w-.10,.60,.02,s.tint,NZ);c.box(0,.70,-dp/2+.20,w,.07,.40,s.dark);for(const e of [-1,1]){c.box(e*(w/2-.05),.34,-dp/2+.06,.07,.68,.07,s.dark,SHOWN);c.box(e*(w/2-.04),.78,-dp/2+.18,.08,.11,.36,s.dark);}
  for(let i=0;i<keys;i++){const a=(w-.18)/keys,x=-(w-.18)/2+(i+.5)*a;c.pose({x,y:.748-(i===down?.014:0),z:-dp/2+.12},()=>c.box(0,0,0,a-.004,.018,.17,s.paper,SHOWN));if(i%7!==2&&i%7!==6)c.box(x+a/2,.768,-dp/2+.16,a*.5,.018,.10,s.dark,SHOWN);}
  c.box(0,1.02,-.035,w-.08,.42,.01,s.wood,NZ);for(let i=0;i<(c.fine?26:9);i++){const x=-(w-.2)/2+(w-.2)*i/(c.fine?25:8);c.box(x,.98,-.052,.012,.30,.022,s.linen,NZ|SIDES);c.box(x,1.14,-.066,.026,.04,.045,i===down?s.cloth:s.paper);}c.pose({y:h+.02,z:.30,rx:-1.15},()=>c.box(0,0,-.16,w,.025,.36,s.dark));
  for(let i=0;i<3;i++)c.box(-.10+i*.10,.09,-.06,.04,.015,.12,s.bright);c.box(w*.18,h+.03,.24,.22,.03,.16,s.paper);
};
/** Fiddles hung by their necks on a rail. */
const hung:Piece=({d,s},c,w,_dp,tall)=>{c.box(0,tall-.05,-.02,w,.10,.05,s.wood,ALL);const k=Math.max(2,Math.round(w/(c.fine?.34:.6))),gone=Math.floor(d.random()*k);for(let i=0;i<k;i++){const x=-w/2+(i+.5)*w/k;c.pole([x,tall-.07,-.03],[x,tall-.07,-.10],.008,s.bright,4);if(i!==gone)c.pose({x,y:tall-.10-.42*1.15,z:-.05,rx:-Math.PI/2,ry:0},()=>c.pose({ry:Math.PI,rz:0},()=>fiddle(c,s,1.15)));}};

type Scene=(h:Hand)=>void;
const SCENES:Record<string,Scene>={
  // 楽器庫
  store(h){const {d}=h,to=d.wall(3.2,.55,1.95,c=>cases(h,c,3.2,.55,1.95),{want:'hero'});
    d.wall(2.2,.48,2.2,c=>shelf(['cases','cases','rolls','boxes'],true)(h,c,2.2,.48,2.2),{want:'door'});d.wall(1.9,.14,1.0,c=>hung(h,c,1.9,.14,1.0),{lo:1.1});d.isle(2.0,1.0,.95,c=>trestles('instrument')(h,c,2.0,1.0));d.wall(1.2,.85,1.1,c=>drums(h,c,1.2,.85,1.1),{want:'corner'});d.wall(1.6,.7,1.3,c=>crates(h,c,1.6,.7,1.3));d.isle(1.8,1.0,.9,c=>heapOf('cases','cases')(h,c,1.8,1.0));d.wall(1.5,.52,1.3,c=>drawers(4,7)(h,c,1.5,.52,1.3));
    worn(d,d.path(to),'black',.5);litter(h,d.path(to,7),['paper','linen'],.22);},
  // 調律の部屋: he struck one note, and it is still down.
  tuner(h){const {d}=h,to=d.wall(1.6,.80,1.9,c=>piano(h,c,1.5,.80,1.32),{want:'hero'});
    d.wall(2.4,.06,1.0,c=>toolboard(h,c,2.4,.06,1.0),{lo:1.15});d.wall(1.6,.80,1.9,c=>piano(h,c,1.5,.80,1.32));d.isle(2.0,1.0,.95,c=>trestles('instrument')(h,c,2.0,1.0));d.wall(2.2,.72,.95,c=>desk(['bottles','tins'],true)(h,c,2.2,.72,1.15),{want:'door'});d.wall(2.2,.14,1.1,c=>gears(h,c,2.2,.14,1.1),{lo:1.0});d.wall(1.7,.46,2.1,c=>shelf(['tins','reels','bottles','boxes'])(h,c,1.7,.46,2.1),{want:'door'});d.isle(1.8,1.0,.95,c=>trestles('planks')(h,c,1.8,1.0));d.wall(1.6,.5,2.2,c=>leaning('planks')(h,c,1.6,.5,2.2),{want:'corner'});
    rug(d.middle,0,0,3.2,2.2,'circusRed','linen',.05);litter(h,d.path(to,8),['wood','linen','wood'],.08);},
  // 外套預り: every number is called for but one, and its coat hangs alone.
  cloak(h){const {d}=h,to=d.wall(2.8,.8,2.3,c=>counter('hats')(h,c,2.8,.8,2.3),{want:'hero'});
    d.wall(2.8,.62,1.95,c=>rail(['dark','dark','tint','linen'])(h,c,2.8,.62,1.8));d.wall(1.8,.1,.62,c=>pegs('tags')(h,c,1.8,.1,.62),{want:'door',lo:1.3});d.wall(2.0,.46,.5,c=>bench()(h,c,2.0,.46,.5),{want:'door'});d.wall(2.4,.62,1.95,c=>rail(['dark','linen','dark'])(h,c,2.4,.62,1.7));d.isle(2.1,1.15,.95,c=>waiting()(h,c,2.1,1.15));d.wall(1.8,.46,2.1,c=>shelf(['hats','boxes','hats','hats'],true)(h,c,1.8,.46,2.1));d.wall(1.7,.6,2.0,c=>mirrors(h,c,1.7,.6,1.95));
    rug(d.middle,0,0,3.8,2.4,'circusRed','gold',0);tread(h,d.path(to,9),'black');},
  // 稽古場: the last page is open on all stands.
  rehearsal(h){const {d}=h,to=d.wall(3.0,.14,2.6,c=>curtain(h,c,3.0,.14,2.55),{want:'hero'});d.isle(2.1,1.9,1.0,c=>stands(h,c,2.1,1.9));
    d.isle(2.1,1.5,.9,c=>seats()(h,c,2.1,1.5));d.wall(1.6,.8,1.9,c=>piano(h,c,1.5,.8,1.32),{want:'door'});d.wall(2.2,.55,1.9,c=>cases(h,c,2.2,.55,1.9));d.wall(2.2,.52,.95,c=>folded(h,c,2.2,.52,.95));d.wall(1.7,.04,1.0,c=>tally(h,c,1.7,.04,1.0),{lo:1.05});d.wall(1.1,.85,1.0,c=>drums(h,c,1.1,.85,1.0),{want:'corner'});d.wall(1.8,.03,1.05,c=>bills(h,c,1.8,.03,1.05),{lo:1.1});
    ring(d.middle,0,0,1.9,'circusRed','gold');litter(h,d.path(to,9),['paper'],.28);},
  // 譜面庫: one folder has been taken out, and the ladder leans where it was.
  scores(h){const {d}=h,to=d.wall(3.4,.46,2.3,c=>shelf(['books','books','rolls','books','books'],true,1)(h,c,3.4,.46,2.3),{want:'hero'});
    d.wall(1.1,.55,2.3,c=>leaning('ladder')(h,c,1.1,.55,2.4),{want:'hero'});d.isle(2.1,1.35,.95,c=>chart(true)(h,c,2.1,1.35));d.wall(1.8,.52,1.3,c=>drawers(5,7)(h,c,1.8,.52,1.3),{want:'door'});d.wall(2.4,.46,2.3,c=>shelf(['books','boxes','books','rolls'],true)(h,c,2.4,.46,2.3));d.isle(1.8,1.0,.9,c=>heapOf('books','rolls')(h,c,1.8,1.0));d.wall(1.7,.7,1.2,c=>crates(h,c,1.7,.7,1.2),{want:'corner'});d.wall(1.6,.72,.95,c=>desk(['books'],true)(h,c,1.6,.72,1.15));
    litter(h,d.path(to,10),['paper','paper','linen'],.27);},
  // 楽屋: shoes for a whole company, and their owners are on.
  green(h){const {d}=h,to=d.wall(2.8,.62,2.1,c=>mirrors(h,c,2.8,.62,2.05),{want:'hero'});
    d.wall(2.4,.62,1.95,c=>rail(['cloth','linen','tint','dark'])(h,c,2.4,.62,1.8),{want:'door'});d.wall(2.2,.46,.5,c=>bench()(h,c,2.2,.46,.5));d.wall(1.9,.48,1.95,c=>lockers('tint')(h,c,1.9,.48,1.95));d.isle(2.0,1.2,.95,c=>{chart()(h,c,2.0,1.2);});d.wall(1.4,.7,1.3,c=>trunks(h,c,1.4,.7,1.3),{want:'corner'});d.wall(1.8,.03,1.05,c=>bills(h,c,1.8,.03,1.05),{lo:1.1});d.isle(1.8,1.0,.9,c=>heapOf('hats','folded')(h,c,1.8,1.0));d.wall(1.8,.46,2.1,c=>shelf(['hats','boxes','masks','folded'])(h,c,1.8,.46,2.1));
    rug(d.middle,0,0,3.4,2.4,'circusRed','linen',.07);const p=d.path(to,7);for(let i=1;i<p.length-1;i++)d.middle.pose({x:p[i][0],z:p[i][1],ry:i*1.3},()=>shoe(d.middle,'linen','black'));},
};
/** By what a wing is made of, two trades to a wing: neighbours differ. */
const TRADES:Readonly<Record<string,readonly string[]>>={shop:['store','tuner'],factory:['tuner','store'],yokocho:['green','cloak'],passage:['cloak','rehearsal'],hall:['scores','rehearsal','cloak'],stone:['store','green','scores'],cave:['store','green'],cistern:['green','tuner'],bath:['rehearsal','green'],field:['rehearsal','store']};
export function dressOrchestraRoom(d:Dressing){
  const {room,kit}=d,kind=kit.layout.grid.get(Math.floor((room.x1+room.x2)/2)+','+Math.floor((room.z1+room.z2)/2))?.kind??'hall',list=TRADES[kind]??TRADES.hall,h:Hand={d,s:STUFF};SCENES[list[Math.abs(Math.round((room.x1+room.z1*3)/4))%list.length]](h);d.isle(.95,.95,.9,c=>left(h)(h,c,.95,.95));
  d.fill([[1.8,.55,1.9,c=>cases(h,c,1.8,.55,1.9)],[1.4,.66,1.3,c=>crates(h,c,1.4,.66,1.3)],[1.5,.55,2.1,c=>leaning('frames')(h,c,1.5,.55,2.0)],[1.6,.5,.95,c=>folded(h,c,1.6,.5,.95)],[1.7,.12,2.6,c=>curtain(h,c,1.7,.12,2.55)],[1.1,.62,1.2,c=>trunks(h,c,1.1,.62,1.2)]]);
}
