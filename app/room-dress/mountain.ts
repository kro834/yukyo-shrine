import {siteOf,HOUSE} from '../mountain/site.ts';
import type {Dressing} from './frame.ts';
import {barrels,bench,counter,crates,desk,dials,drawers,lead,leaning,lines,litter,lockers,pegs,rug,sacks,shelf,stove,tally,toolboard,tread,trunks,worn,bunks,gears,type Hand,type Stuff} from './pieces.ts';
import {chart,cot,heapOf,left,sorting,table,trestles,waiting} from './isles.ts';

/** Iron, boards and sacking. Paper turns grey here, as everything does. */
const STUFF:Stuff={wood:'wood',board:'planks',metal:'steel',bright:'rust',tint:'rust',cloth:'linen',linen:'linen',paper:'concreteWall',dark:'black',glow:'light'};
/** By the works to which a room belongs; the houses on the summit have their own. */
const SCENES:Record<string,(h:Hand)=>void>={
  // 坑夫の部屋: the shift has gone in. One lamp of the rack still burns, and one tag is missing on the board.
  mine(h){const {d}=h,to=d.wall(3.0,.46,2.1,c=>shelf(['lamps','lamps','boxes','lamps'],true,1)(h,c,3.0,.46,2.1),{want:'hero'});
    d.wall(1.9,.55,2.1,c=>leaning('poles')(h,c,1.9,.55,2.0),{want:'door'});d.isle(2.1,1.1,.85,c=>sorting(h,c,2.1,1.1));d.wall(2.4,.06,1.0,c=>toolboard(h,c,2.4,.06,1.0),{lo:1.15});d.wall(2.0,.46,.5,c=>bench()(h,c,2.0,.46,.5));d.wall(1.7,.7,1.3,c=>crates(h,c,1.7,.7,1.3));d.wall(1.5,.1,.62,c=>pegs('tags')(h,c,1.5,.1,.62),{lo:1.35});d.wall(1.6,.62,.8,c=>sacks()(h,c,1.6,.62,.8),{want:'corner'});d.wall(1.6,.04,.9,c=>tally(h,c,1.6,.04,.9),{lo:1.05});d.isle(1.9,1.0,.9,c=>heapOf('lamps','tins')(h,c,1.9,1.0));d.wall(1.6,.14,.62,c=>pegs('coils')(h,c,1.6,.14,.62),{lo:1.4});
    worn(d,d.path(to),'black',.5,.02);tread(h,d.path(to,8),'concreteWall');lines(h,2,'bare');},
  // 水番の部屋: the gauges agree, all but one.
  dam(h){const {d}=h,to=d.wall(3.1,.12,1.25,c=>dials(h,c,3.1,.12,1.25),{want:'hero',lo:1.0});
    d.wall(3.0,.72,.9,c=>desk([])(h,c,3.0,.72,.9),{want:'hero'});d.wall(1.9,.48,1.95,c=>lockers('linen')(h,c,1.9,.48,1.95),{want:'door'});d.isle(2.0,1.2,.95,c=>chart()(h,c,2.0,1.2));d.wall(1.8,.16,.62,c=>pegs('coils')(h,c,1.8,.16,.62),{lo:1.4});d.wall(1.8,.46,2.1,c=>shelf(['jars','books','tins','boxes'])(h,c,1.8,.46,2.1));d.isle(1.9,1.0,.86,c=>trestles('gear')(h,c,1.9,1.0));d.wall(1.6,.5,2.1,c=>leaning('poles')(h,c,1.6,.5,2.1));d.wall(1.7,.62,.95,c=>barrels(h,c,1.7,.62,.95),{want:'corner'});d.wall(1.6,.04,.95,c=>tally(h,c,1.6,.04,.95),{lo:1.05});
    lead(d,d.path(to,6),.035,'black');lines(h,2,'bare');},
  // 試金室: every stone of the mountain in a jar, with its weight, and the scale is empty.
  ore(h){const {d}=h,to=d.wall(3.1,.46,2.2,c=>shelf(['jars','stones','jars','stones'],true,1)(h,c,3.1,.46,2.2),{want:'hero'});
    d.wall(2.2,.72,1.0,c=>desk(['bottles','jars'],true)(h,c,2.2,.72,1.15),{want:'door'});d.isle(2.1,1.15,.85,c=>sorting(h,c,2.1,1.15));d.wall(1.8,.62,.8,c=>sacks()(h,c,1.8,.62,1.0),{want:'corner'});d.wall(1.6,.14,.6,c=>pegs('sieves')(h,c,1.6,.14,.6),{lo:1.4});d.wall(2.2,.8,2.7,c=>stove(h,c,2.2,.8,2.6));d.isle(2.1,1.1,.85,c=>sorting(h,c,2.1,1.1));d.wall(1.4,.52,1.5,c=>drawers(4,8)(h,c,1.4,.52,1.5));d.wall(1.7,.7,1.2,c=>crates(h,c,1.7,.7,1.2));d.wall(1.7,.04,.95,c=>tally(h,c,1.7,.04,.95),{lo:1.05});
    worn(d,d.path(to),'black',.6);litter(h,d.path(to,8),['black','rust','steel'],.09);lines(h,2,'papers');},
  // 飯場: in one of the bunks somebody has been lying until just now.
  hut(h){const {d}=h,to=d.wall(3.6,.9,1.95,c=>bunks(h,c,3.6,.9,1.95),{want:'hero'});
    d.wall(2.4,.8,2.7,c=>stove(h,c,2.4,.8,2.6));d.isle(2.1,1.8,.85,c=>table(false)(h,c,2.1,1.8));d.wall(1.9,.22,.75,c=>pegs('packs')(h,c,1.9,.22,.75),{want:'door',lo:1.2});d.wall(1.9,.46,.5,c=>bench()(h,c,1.9,.46,.5),{want:'door'});d.wall(2.1,.9,1.95,c=>bunks(h,c,2.1,.9,1.95));d.wall(1.7,.46,2.0,c=>shelf(['tins','folded','jars','boxes'])(h,c,1.7,.46,2.0));d.isle(1.9,1.2,.92,c=>cot(h,c,1.9,1.2));d.wall(1.4,.62,.8,c=>sacks()(h,c,1.4,.62,.8),{want:'corner'});d.wall(1.5,.04,.9,c=>tally(h,c,1.5,.04,.9),{lo:1.1});
    rug(d.middle,0,0,2.9,2.0,'rope','black',.06);tread(h,d.path(to,7),'black');lines(h,3,'socks');},
  // 峠の家: wood for ten winters.
  ridge(h){const {d}=h,to=d.wall(3.2,.8,2.7,c=>stove(h,c,3.2,.8,2.6),{want:'hero'});
    d.wall(1.7,.5,2.1,c=>leaning('planks')(h,c,1.7,.5,2.1),{want:'corner'});d.wall(2.0,.22,.75,c=>pegs('packs')(h,c,2.0,.22,.75),{want:'door',lo:1.2});d.wall(2.0,.46,.5,c=>bench()(h,c,2.0,.46,.5),{want:'door'});d.isle(2.1,1.8,.85,c=>table(false)(h,c,2.1,1.8));d.wall(2.1,.9,1.95,c=>bunks(h,c,2.1,.9,1.95));d.wall(1.8,.46,2.0,c=>shelf(['jars','tins','folded','jars'])(h,c,1.8,.46,2.0));d.isle(2.0,1.0,.9,c=>trestles('planks')(h,c,2.0,1.0));d.wall(1.4,.6,1.0,c=>barrels(h,c,1.4,.6,1.0));d.wall(1.4,.5,.95,c=>drawers(3,3)(h,c,1.4,.5,.95));d.wall(1.5,.16,.62,c=>pegs('coils')(h,c,1.5,.16,.62),{lo:1.4});
    rug(d.middle,0,0,3.0,2.2,'rope','black',-.05);worn(d,d.path(to),'black',.5);lines(h,3,'cloth');},
  // 索道の駅: one waits here for a car that comes up empty.
  guide(h){const {d}=h,to=d.wall(2.8,.85,2.3,c=>counter('boxes')(h,c,2.8,.85,2.3),{want:'hero'});
    d.isle(2.1,1.15,.95,c=>waiting()(h,c,2.1,1.15));d.isle(2.1,1.15,.95,c=>waiting()(h,c,2.1,1.15));d.wall(1.9,.48,1.95,c=>lockers('metal')(h,c,1.9,.48,1.95),{want:'door'});d.wall(2.4,.14,1.2,c=>gears(h,c,2.4,.14,1.2),{lo:.95});d.wall(1.8,.16,.62,c=>pegs('coils')(h,c,1.8,.16,.62),{lo:1.4});d.wall(1.5,.7,1.5,c=>trunks(h,c,1.5,.7,1.5));d.wall(1.8,.04,.95,c=>tally(h,c,1.8,.04,.95),{lo:1.05});d.wall(2.0,.46,.5,c=>bench('boxes')(h,c,2.0,.46,.5));d.wall(1.5,.65,1.2,c=>crates(h,c,1.5,.65,1.2),{want:'corner'});
    tread(h,d.path(to,8),'concreteWall');litter(h,d.path(to,7),['concreteWall','rust'],.12);lines(h,2,'bare');},
  // 測候所: wind and cold have been written down to the last hour, and one hour further.
  summit(h){const {d}=h,to=d.wall(3.2,.72,.9,c=>desk(['books','bottles'],true)(h,c,3.2,.72,1.1),{want:'hero'});
    d.wall(2.8,.12,1.0,c=>dials(h,c,2.8,.12,1.0),{want:'hero',lo:1.25});d.isle(2.1,1.35,.95,c=>chart(true)(h,c,2.1,1.35));d.wall(1.9,.44,2.2,c=>shelf(['books','rolls','books','books'],true,1)(h,c,1.9,.44,2.2),{want:'door'});d.wall(2.1,.9,1.95,c=>bunks(h,c,2.1,.9,1.95));d.wall(1.4,.52,1.4,c=>drawers(3,7)(h,c,1.4,.52,1.4));d.isle(1.9,1.2,.92,c=>cot(h,c,1.9,1.2));d.wall(2.0,.8,2.7,c=>stove(h,c,2.0,.8,2.6));d.wall(1.8,.04,.95,c=>tally(h,c,1.8,.04,.95),{lo:1.05});d.wall(1.5,.22,.75,c=>pegs('packs')(h,c,1.5,.22,.75),{want:'door',lo:1.2});
    litter(h,d.path(to,8),['concreteWall','concreteWall','linen'],.24);lines(h,3,'papers');},
};
export function dressMountainRoom(d:Dressing){
  const site=siteOf(d.kit),{x1,z1}=d.room,h:Hand={d,s:STUFF},area=site.area(x1,z1),key=site.at(x1,z1)===HOUSE?area:site.style(x1,z1);SCENES[key]?.(h);d.isle(.95,.95,.9,c=>left(h)(h,c,.95,.95));
  d.fill([[1.4,.66,1.4,c=>crates(h,c,1.4,.66,1.4)],[1.5,.5,2.2,c=>leaning('planks')(h,c,1.5,.5,2.2)],[1.2,.6,.8,c=>sacks()(h,c,1.2,.6,.8)],[1.2,.58,.95,c=>barrels(h,c,1.2,.58,.95)],[1.1,.5,1.9,c=>leaning('ladder')(h,c,1.1,.5,2.2)],[1.4,.46,1.9,c=>shelf(['boxes','tins','boxes'])(h,c,1.4,.46,1.9)]]);
}
