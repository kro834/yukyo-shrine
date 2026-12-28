import test from 'node:test';
import assert from 'node:assert/strict';
import type {Bead} from '../app/magatama.ts';
import type {District} from '../app/districts.ts';
import {noteClue} from '../app/note-clues.ts';
const list=['ら','れ','む'].map((kana,index):District=>({index,kana,colour:'red',kind:'cave',centre:{x:index*76,z:0}})),at=(p:{x:number})=>list[Math.max(0,Math.min(2,Math.round(p.x/76)))];
const bead=(id:string,color:Bead['color'],x:number,o:Partial<Bead>={}):Bead=>({id,color,position:{x,z:0},floor:0,collected:false,offered:false,home:{x,z:0,floor:0},...o});
void test('the first note names the gold, later ones the nearest red not named before',()=>{
 const beads=[bead('gold','gold',0),bead('r1','red',76),bead('r2','red',152),bead('b','blue',3)],named=new Set<number>(),read=(order:number,x:number)=>{const c=noteClue(order,{x,z:0},beads,named,at);if(c)named.add(c.district);return c;};
 assert.deepEqual(read(0,200),{kana:'ら',colour:'gold',district:0,text:'余白に一字『ら』。金の眠る辻か'});
 assert.deepEqual(read(1,140),{kana:'む',colour:'red',district:2,text:'余白に一字『む』。赤の眠る辻か'});
 assert.equal(read(2,140)!.kana,'れ');assert.equal(read(3,140),null,'no district is named twice');
});
void test('a colour with nothing left gives way to the other, then to silence',()=>{
 const beads=[bead('gold','gold',0),bead('r1','red',76)];
 assert.equal(noteClue(0,{x:0,z:0},[{...beads[0],collected:true},beads[1]],new Set(),at)!.colour,'red');
 assert.equal(noteClue(1,{x:0,z:0},[beads[0],{...beads[1],offered:true,collected:true}],new Set(),at)!.colour,'gold');
 assert.equal(noteClue(1,{x:0,z:0},[{...beads[0],dropped:true},{...beads[1],collected:true}],new Set(),at),null);
});
void test('the second note already speaks of red, and never of what lies upstairs',()=>{
 const beads=[bead('gold','gold',0),bead('up','red',150,{floor:4.8}),bead('r','red',76)];assert.equal(noteClue(1,{x:150,z:0},beads,new Set(),at)!.colour,'red');assert.equal(noteClue(1,{x:150,z:0},beads,new Set(),at)!.kana,'れ');
});
