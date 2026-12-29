import {circusRoomName} from '../circus-rooms.ts';
import type {Dressing} from './frame.ts';
import {barrels,bench,bills,counter,crates,curtain,desk,drawers,drums,folded,gears,lead,leaning,lines,litter,lockers,mirrors,pegs,rail,ring,rug,sacks,shelf,stove,tally,target,toolboard,tread,trunks,wagon,worn,type Hand,type Stuff} from './pieces.ts';
import {heapOf,left,props,ringtoss,seats,table,trestles} from './isles.ts';

const STUFF:Stuff={wood:'wood',board:'planks',metal:'circusMetal',bright:'circusBrass',tint:'circusPaint',cloth:'circusRed',linen:'circusIvory',paper:'circusIvoryPaint',dark:'circusDark',glow:'circusGlow'};
/** The company has gone out into the ring and has not come back. By the names of the rooms, in the order of `circus-rooms.ts`. */
const SCENES:Record<string,(h:Hand)=>void>={
  // Everybody dressed in a hurry. The shoes stand with their toes to the wall.
  道化師の楽屋(h){const {d}=h,to=d.wall(2.9,.62,1.9,c=>rail(['cloth','linen','tint'])(h,c,2.9,.62,1.75),{want:'hero'});
    d.wall(1.7,.46,1.95,c=>shelf(['hats','masks','boxes','balls'])(h,c,1.7,.46,1.95),{want:'door'});d.isle(1.9,1.2,.62,c=>props(h,c,1.9,1.2));d.wall(1.9,.46,.5,c=>bench()(h,c,1.9,.46,.5),{want:'any'});d.wall(1.2,.62,1.3,c=>trunks(h,c,1.2,.62,1.3),{want:'corner'});
    d.wall(1.6,.03,1.0,c=>bills(h,c,1.6,.03,1.0),{lo:1.15});d.wall(1.9,.62,2.1,c=>mirrors(h,c,1.9,.62,1.95));d.wall(1.5,.10,.7,c=>pegs('hoops')(h,c,1.5,.1,.7),{lo:1.25});rug(d.middle,.0,.1,3.6,2.7,'circusRed','circusIvory',.05);litter(h,d.path(to),['circusIvoryPaint','circusRed','circusPaint'],.2);lines(h,3,'socks');d.wall(.95,.75,1.0,c=>drums(h,c,.95,.75,1.0));d.wall(2.4,.12,2.5,c=>curtain(h,c,2.4,.12,2.45));},
  // The rows look at a curtain. One chair looks at the door.
  空席の観覧室(h){const {d}=h,to=d.wall(3.4,.30,2.6,c=>{curtain(h,c,3.4,.3,2.55);c.box(0,.10,-.02,3.3,.20,.30,'planks');for(let i=0;i<(c.fine?7:4);i++)c.lathe([[.05,.20],[.06,.24],[.045,.30]],6,'circusGlow',{x:-1.4+i*(c.fine?.466:.93),z:-.10});},{want:'hero'});
    d.isle(2.1,1.5,.9,c=>seats()(h,c,2.1,1.5));d.isle(2.1,1.5,.9,c=>seats()(h,c,2.1,1.5));d.wall(1.9,.80,2.1,c=>counter('boxes')(h,c,1.9,.8,2.1),{want:'door'});d.wall(2.1,.03,1.05,c=>bills(h,c,2.1,.03,1.05),{lo:1.1});d.wall(2.2,.52,.95,c=>folded(h,c,2.2,.52,.95));d.wall(1.4,.03,1.05,c=>bills(h,c,1.4,.03,1.05),{lo:1.1});d.wall(1.2,.7,.9,c=>drums(h,c,1.2,.7,.9),{want:'corner'});d.wall(1.4,.6,1.2,c=>crates(h,c,1.4,.6,1.2));
    ring(d.middle,0,0,1.7,'circusRed','circusIvory');litter(h,d.path(to,8),['circusIvoryPaint','circusIvoryPaint','circusPaint'],.17);lines(h,3,'flags');},
  // The tailor has measured, and cut, and laid the shears down open.
  衣装の保管室(h){const {d}=h,to=d.wall(3.3,.62,1.95,c=>rail(['cloth','cloth','linen','tint'])(h,c,3.3,.62,1.8),{want:'hero'});
    d.isle(2.1,1.05,.82,c=>trestles('cloth')(h,c,2.1,1.05));d.wall(1.8,.5,2.1,c=>shelf(['rolls','folded','boxes','hats'])(h,c,1.8,.5,2.1),{want:'door'});d.wall(2.2,.62,1.95,c=>rail(['linen','tint','cloth'])(h,c,2.2,.62,1.7));d.isle(1.7,.95,.9,c=>heapOf('folded','hats')(h,c,1.7,.95));d.wall(1.2,.5,1.1,c=>drawers(3,5)(h,c,1.2,.5,1.1));d.wall(1.7,.6,2.0,c=>mirrors(h,c,1.7,.6,1.95),{want:'corner'});d.wall(1.6,.46,.5,c=>bench('boxes')(h,c,1.6,.46,.5));d.wall(1.5,.1,.7,c=>pegs('hoops')(h,c,1.5,.1,.7),{lo:1.3});
    rug(d.middle,-.2,0,3.2,2.4,'circusIvory','circusRed',-.06);const p=d.path(to,7);lead(d,p,.013,'circusRed');litter(h,p,['circusRed','circusIvory'],.16);lines(h,2,'cloth');},
  // Everything is corded for the road. The cage is on its wheels and open.
  旅一座の荷物室(h){const {d}=h,to=d.wall(3.3,.9,2.35,c=>wagon(h,c,3.3,.9,2.25),{want:'hero'});
    d.wall(1.5,.72,1.9,c=>trunks(h,c,1.5,.72,1.9),{want:'door'});d.isle(2.0,1.05,.9,c=>heapOf('boxes','cases')(h,c,2.0,1.05));d.wall(1.9,.7,1.35,c=>crates(h,c,1.9,.7,1.35));d.isle(2.0,.9,1.1,c=>trestles('canvas')(h,c,2.0,.9));d.wall(1.2,.6,.8,c=>sacks()(h,c,1.2,.6,.8),{want:'corner'});d.wall(1.5,.5,2.1,c=>leaning('poles')(h,c,1.5,.5,2.1));d.wall(1.2,.65,1.3,c=>trunks(h,c,1.2,.65,1.3));d.wall(1.4,.14,.7,c=>pegs('coils')(h,c,1.4,.14,.7),{lo:1.3});
    worn(d,d.path(to),'circusDark',.5);litter(h,d.path(to,9),['rope','rope','circusIvoryPaint'],.12);lead(d,d.path(to,4),.02,'rope');lines(h,2,'bare');},
  // Wheels that fit nowhere yet. Of one tool there is only the outline.
  歯車の工作室(h){const {d}=h,to=d.wall(3.2,.72,.95,c=>desk(['tins','reels'],true)(h,c,3.2,.72,1.15),{want:'hero'});
    if(to)d.wall(2.6,.06,1.05,c=>toolboard(h,c,2.6,.06,1.05),{want:'hero',lo:1.25});d.wall(2.6,.14,1.2,c=>gears(h,c,2.6,.14,1.2),{lo:.95});d.isle(2.1,1.05,.95,c=>trestles('gear')(h,c,2.1,1.05));d.isle(2.1,.9,.86,c=>trestles('planks')(h,c,2.1,.9));d.wall(1.8,.46,2.1,c=>shelf(['tins','boxes','reels','jars'])(h,c,1.8,.46,2.1),{want:'door'});d.wall(1.5,.5,2.3,c=>leaning('planks')(h,c,1.5,.5,2.3),{want:'corner'});d.wall(1.2,.6,.9,c=>barrels(h,c,1.2,.6,.9));d.wall(1.4,.5,1.9,c=>leaning('ladder')(h,c,1.4,.5,2.2));d.wall(1.4,.6,.8,c=>crates(h,c,1.4,.6,.8));
    worn(d,d.path(to),'circusDark',.7);litter(h,d.path(to,8),['planks','circusBrass','planks'],.09);lines(h,2,'bulbs');},
  // Nobody has ever hit the middle.
  輪投げの見世物小屋(h){const {d}=h,to=d.wall(1.9,.55,2.2,c=>target(h,c,1.9,.55,2.15),{want:'hero'});
    d.isle(2.0,1.2,.6,c=>ringtoss(h,c,2.0,1.2));d.wall(2.1,.78,2.1,c=>counter('balls')(h,c,2.1,.78,2.1),{want:'door'});d.isle(1.9,1.2,.62,c=>props(h,c,1.9,1.2));d.wall(1.9,.46,2.1,c=>shelf(['balls','masks','boxes','hats'],true)(h,c,1.9,.46,2.1));d.wall(1.5,.1,.7,c=>pegs('hoops')(h,c,1.5,.1,.7),{lo:1.3});d.wall(1.0,.8,1.1,c=>drums(h,c,1.0,.8,1.1),{want:'corner'});d.wall(2.1,.03,1.05,c=>bills(h,c,2.1,.03,1.05),{lo:1.1});d.wall(1.5,.04,.9,c=>tally(h,c,1.5,.04,.9),{lo:1.05});d.wall(1.4,.6,1.2,c=>crates(h,c,1.4,.6,1.2));
    ring(d.middle,0,0,1.9,'circusIvoryPaint','circusPaint');const p=d.path(to,5);for(const [i,[x,z]] of p.entries())if(i&&i<5)d.middle.hoop(.12,.014,i%2?'circusBrass':'rope',{x,y:.018,z},d.fine?16:9,3);lines(h,3,'flags');},
  // All glasses are under cloth but one, and in it one sees the wall behind oneself and nothing else.
  鏡面の控室(h){const {d}=h,to=d.wall(3.2,.62,2.15,c=>mirrors(h,c,3.2,.62,2.1),{want:'hero'});
    d.wall(2.4,.62,2.0,c=>mirrors(h,c,2.4,.62,1.95));d.isle(2.1,1.5,.9,c=>seats('cloth')(h,c,2.1,1.5));d.wall(1.7,.46,.5,c=>bench()(h,c,1.7,.46,.5),{want:'door'});d.wall(1.8,.62,2.2,c=>leaning('frames')(h,c,1.8,.62,2.1),{want:'corner'});d.wall(2.2,.6,1.9,c=>rail(['linen','cloth'])(h,c,2.2,.6,1.7));d.isle(1.7,.95,.9,c=>heapOf('masks','boxes')(h,c,1.7,.95));d.wall(2.6,.12,2.5,c=>curtain(h,c,2.6,.12,2.45));d.wall(1.4,.03,1.05,c=>bills(h,c,1.4,.03,1.05),{lo:1.1});
    rug(d.middle,0,0,3.8,2.6,'circusRed','circusIvory',.03);tread(h,d.path(to,7),'circusIvoryPaint');lines(h,2,'bulbs');},
  // Laid for all of them; at one place somebody has eaten, and pushed the stool over.
  休演日の食堂(h){const {d}=h,to=d.wall(2.4,.8,2.6,c=>stove(h,c,2.4,.8,2.5),{want:'hero'});
    d.isle(2.1,1.9,.85,c=>table(true)(h,c,2.1,1.9));d.isle(2.1,1.9,.85,c=>table(true)(h,c,2.1,1.9));d.wall(2.0,.5,2.1,c=>shelf(['tins','jars','bottles','boxes'],true)(h,c,2.0,.5,2.1),{want:'door'});d.wall(2.0,.75,2.1,c=>counter('jars')(h,c,2.0,.75,2.1));d.wall(1.4,.65,.8,c=>sacks()(h,c,1.4,.65,.8),{want:'corner'});d.wall(1.7,.04,.9,c=>tally(h,c,1.7,.04,.9),{lo:1.05});d.wall(1.2,.62,.9,c=>barrels(h,c,1.2,.62,.9));d.wall(1.4,.14,.6,c=>pegs('sieves')(h,c,1.4,.14,.6),{lo:1.4});d.wall(1.2,.46,1.75,c=>lockers('tint')(h,c,1.2,.46,1.75));
    rug(d.middle,0,0,3.4,2.4,'circusIvory','circusDark',0);worn(d,d.path(to),'circusDark',.6);lines(h,3,'cloth');},
};
export const dressCircusRoom=(d:Dressing)=>{
  const h:Hand={d,s:STUFF};SCENES[circusRoomName(d.room)]?.(h);d.isle(.95,.95,.9,c=>left(h)(h,c,.95,.95));d.isle(.95,.95,.9,c=>left(h,1)(h,c,.95,.95));
  // What stands about in every caravan of the company.
  d.fill([[1.3,.6,1.5,c=>crates(h,c,1.3,.6,1.5)],[1.5,.5,2.3,c=>leaning('planks')(h,c,1.5,.5,2.3)],[1.1,.62,1.2,c=>trunks(h,c,1.1,.62,1.2)],[1.6,.14,2.5,c=>curtain(h,c,1.6,.14,2.45)],[1.1,.55,.8,c=>barrels(h,c,1.1,.55,.8)],[1.4,.03,1.05,c=>bills(h,c,1.4,.03,1.05),1.1],[.9,.72,1.1,c=>drums(h,c,.9,.72,1.1)],[1.4,.55,2.1,c=>leaning('frames')(h,c,1.4,.55,2)]]);
};
