import {siteOf,chance,HOUSE,type Style} from './site.ts';
import {B,F,L,R,SHOWN,T,shell,type P,type Shell} from './shell.ts';
import {board,dial,heap,wheel} from './bays.ts';
import {CEILING,GLOW,fitting} from './inside.ts';
import type {Kit} from '../build-kit.ts';
import type {Room} from '../shrine-layout.ts';

type Thing={/** What stands there, by its floor. */w:number;d:number;h:number;make:(s:Shell,v:number)=>void};
const wheels=(s:Shell,t:number,u:number,r:number)=>{for(const e of [-1,1])s.bar('steel',[t+e*.48,r,u-.44],[t+e*.48,r,u+.44],r,s.mobile?7:10,r,3);};
/** One thing in every room by which it is remembered. */
const THINGS:Readonly<Record<string,readonly Thing[]>>={
  mine:[
    // 鉱車: a tub on its bit of rail, still full.
    {w:1.9,d:1.1,h:1,make(s,v){for(const u of [-.31,.31])s.box('steel',0,.03,u,2.3,.06,.05,F|B|T);for(const t of [-.7,0,.7])s.box('wood',t,.012,0,.16,.024,1.1,F|B|L|R|T);wheels(s,0,0,.17);const a:P[]=[[-.62,.30,-.34],[.62,.30,-.34],[.62,.30,.34],[-.62,.30,.34]],b:P[]=[[-.84,.98,-.48],[.84,.98,-.48],[.84,.98,.48],[-.84,.98,.48]];for(const [i,j] of [[0,1],[1,2],[2,3],[3,0]] as const)s.quad('rust',a[i],a[j],b[j],b[i]);s.quad('steel',a[0],a[3],a[2],a[1]);for(const u of [-.49,.49])s.box('steel',0,.96,u,1.74,.07,.05,F|B|T);for(const t of [-.85,.85])s.box('steel',t,.96,0,.05,.07,1.0,L|R|T);heap(s,0,.86,0,1.60,.34,.90,v);}},
    // 巻上機: the winch of the shaft, with its brake.
    {w:1.9,d:1.1,h:1.2,make(s){for(const u of [-.46,.46])s.box('wood',0,.12,u,1.9,.24,.18,F|B|L|R|T);for(const u of [-.42,.42])s.quad('steel',...((u<0?[[-.45,.24,u],[.45,.24,u],[.12,.86,u],[-.12,.86,u]]:[[.45,.24,u],[-.45,.24,u],[-.12,.86,u],[.12,.86,u]]) as [P,P,P,P]));s.bar('steel',[0,.74,-.36],[0,.74,.36],.27,s.mobile?8:14);for(const u of [-.36,.36])s.bar('rust',[0,.74,u-.03],[0,.74,u+.03],.46,s.mobile?8:16,.46,3);s.bar('steel',[.7,.24,-.2],[.95,1.18,-.2],.025,4);}}],
  dam:[
    // 揚水機: a pump and its motor under one pipe that leaves through the ceiling.
    {w:1.9,d:1.1,h:1.1,make(s){const n=s.mobile?8:14;s.box('concrete',0,.10,0,1.9,.20,1.0,F|B|L|R|T);s.bar('steel',[-.78,.56,0],[-.10,.56,0],.32,n,.32,3);for(let i=0;i<(s.mobile?2:4);i++)s.bar('steel',[-.70+i*.16,.56,0],[-.66+i*.16,.56,0],.35,n,.35);s.bar('steel',[-.10,.56,0],[.24,.56,0],.05,6);s.bar('rust',[.24,.56,0],[.62,.56,0],.38,n,.30,3);s.bar('rust',[.44,.70,0],[.44,3.78,0],.13,n);for(const y of [1.35,2.55])s.bar('rust',[.44,y,0],[.44,y+.07,0],.20,n,.20,3);wheel(s,.44,1.75,-.20,.20,'steel');}},
    // 弁: three spindles in a row, and the plate with their numbers.
    {w:1.9,d:.9,h:1.1,make(s){s.box('concrete',0,.14,0,1.9,.28,.8,F|B|L|R|T);for(const [i,t] of [-.62,0,.62].entries()){s.bar('rust',[t,.28,0],[t,.74,0],.17,s.mobile?6:10,.11);s.bar('steel',[t,.74,0],[t,1.02+i*.07,0],.03,5);const y=1.02+i*.07,r=.24,n=s.mobile?8:12;s.bar('steel',[t,y-.02,0],[t,y+.02,0],r,n,r);s.sheet('steel',n,1,(a,j)=>{const g=a/n*Math.PI*2,q=j?r*.76:r;return [t+Math.cos(g)*q,y+.02,Math.sin(g)*q];});for(const g of [.4,1.97])s.box('steel',t,y,0,g<1?r*1.8:.04,.03,g<1?.04:r*1.8,F|B|L|R|T);}}}],
  ore:[
    // 破砕機: the crusher. Between its jaws there is still a stone.
    {w:1.9,d:1.1,h:1.4,make(s,v){s.box('concrete',0,.12,0,1.8,.24,1.0,F|B|L|R|T);for(const u of [-.36,.36])s.box('steel',-.20,.74,u,1.10,1.0,.10,F|B|L|R|T);s.quad('rust',[-.75,1.45,.31],[-.75,1.45,-.31],[-.40,.40,-.31],[-.40,.40,.31]);s.quad('rust',[.35,1.24,-.31],[.35,1.24,.31],[-.18,.40,.31],[-.18,.40,-.31]);s.box('rust',-.76,1.0,0,.06,.90,.62,L|R|T);heap(s,-.24,.95,0,.62,.30,.52,v);const n=s.mobile?10:18;s.bar('steel',[.42,.92,-.50],[.42,.92,.50],.05,6);for(const u of [-.52,.44]){s.bar('rust',[.42,.92,u],[.42,.92,u+.08],.52,n,.52,3);}}},
    // 秤: the scale on which every tub was weighed, and its beam.
    {w:1.9,d:1.1,h:1.3,make(s){s.box('steel',-.15,.09,0,1.5,.18,1.0,F|B|L|R|T);s.box('rust',-.15,.19,0,1.36,.02,.86,T);s.box('steel',.72,.70,0,.16,1.24,.22,F|B|L|R|T);s.box('steel',.35,1.22,-.02,1.1,.05,.05,SHOWN|B);dial(s,.72,1.42,-.06,.22,1.4);s.box('steel',.72,1.42,.02,.50,.50,.12,L|R|T|B);s.bar('gold',[-.02,1.10,-.02],[-.02,1.20,-.02],.055,6,.055,3);}}],
  hut:[
    // 食卓: two cups on the table, and only one stool.
    {w:2.3,d:1.1,h:.8,make(s){s.box('planks',0,.72,0,1.9,.06,.86,SHOWN|B);for(const t of [-.82,.82])for(const u of [-.34,.34])s.box('wood',t,.345,u,.08,.69,.08,F|B|L|R);s.box('wood',0,.60,-.34,1.6,.10,.04,F|B);s.bar('steel',[-.45,.75,-.10],[-.45,.84,-.10],.045,6,.045);s.bar('steel',[.38,.75,.12],[.38,.84,.12],.045,6,.045);s.quad('linen',[-.20,.756,-.26],[.24,.756,-.22],[.20,.756,.20],[-.23,.756,.15]);s.bar('linen',[.66,.75,-.18],[.66,.86,-.18],.028,5,.028,2);s.box('planks',.55,.42,-.72,.40,.05,.32,SHOWN|B);for(const t of [.40,.70])s.box('wood',t,.20,-.72,.05,.40,.24,F|B|L|R);}},
    // 担架: a sledge for the injured, its straps undone.
    {w:2.3,d:1.0,h:.6,make(s){for(const u of [-.30,.30]){s.box('wood',0,.05,u,2.0,.10,.06,F|B|L|T);s.quad('wood',[1.0,0,u-.03],[1.28,.34,u-.03],[1.22,.38,u-.03],[.94,.10,u-.03]);s.quad('wood',[1.28,.34,u+.03],[1.0,0,u+.03],[.94,.10,u+.03],[1.22,.38,u+.03]);for(const t of [-.8,0,.8])s.box('wood',t,.20,u,.06,.22,.05,F|B|L|R);}s.box('linen',0,.33,0,1.94,.05,.62,SHOWN|B);for(const t of [-.5,.4]){s.quad('black',[t-.04,.358,-.34],[t+.04,.358,-.34],[t+.10,.358,.10],[t+.02,.358,.10]);s.quad('black',[t-.04,.05,-.335],[t+.04,.05,-.335],[t+.04,.36,-.335],[t-.04,.36,-.335]);}s.bar('linen',[-.88,.42,-.26],[-.88,.42,.26],.09,s.mobile?5:8,.09,3);}}],
  ridge:[
    // 囲炉裏: a hearth in the floor, the hook over it, and no kettle.
    {w:1.7,d:1.4,h:.4,make(s){for(const u of [-.62,.62])s.box('wood',0,.09,u,1.64,.18,.14,F|B|L|R|T);for(const t of [-.75,.75])s.box('wood',t,.09,0,.14,.18,1.10,L|R|T);s.quad('rock',[-.68,.07,-.55],[.68,.07,-.55],[.68,.07,.55],[-.68,.07,.55]);for(const [a,b] of [[-.34,.10],[.30,.22],[.02,-.32]] as const)s.bar('wood',[a,.10,b],[a*.12,.16,b*.12],.045,5,.03,1);s.bar('wood',[0,1.55,0],[0,3.75,0],.035,5);s.bar('steel',[0,.95,0],[0,1.9,0],.013,4);board(s,'wood',[-.26,1.62,-.03],[.24,1.70,-.03],.12,.06);}}],
  guide:[
    // 巻上機: the engine that pulled the cars up the slope.
    {w:1.9,d:1.2,h:1.5,make(s){const n=s.mobile?10:18;s.box('concrete',0,.14,0,1.9,.28,1.1,F|B|L|R|T);s.bar('steel',[.22,.98,-.30],[.22,.98,.30],.46,n);for(const u of [-.36,.30])s.bar('rust',[.22,.98,u],[.22,.98,u+.06],.66,n,.66,3);for(const u of [-.46,.44])s.box('steel',.22,.60,u,.26,.68,.10,F|B|L|R|T);for(let i=0;i<(s.mobile?2:5);i++)s.bar('black',[.22,.98,-.24+i*.12],[.22,.98,-.19+i*.12],.475,n);s.box('steel',-.62,.58,0,.52,.60,.60,F|B|L|R|T);dial(s,-.62,.70,-.305,.13,.9);}}],
  summit:[
    // 経緯儀: a theodolite on its three legs, levelled for the last time.
    {w:1.2,d:1.2,h:1.6,make(s){for(const g of [.5,2.6,4.7])s.bar('wood',[Math.cos(g)*.52,0,Math.sin(g)*.52],[Math.cos(g)*.08,1.18,Math.sin(g)*.08],.028,5);const n=s.mobile?7:12;s.bar('steel',[0,1.16,0],[0,1.24,0],.13,n,.13,3);for(const t of [-.12,.12])s.box('steel',t,1.38,0,.035,.30,.08,F|B|L|R|T);s.bar('steel',[0,1.36,-.22],[0,1.46,.20],.05,n,.036,3);s.disc('black',0,1.36,-.222,.038,6);s.bar('gold',[-.16,1.42,0],[-.14,1.42,0],.10,n,.10,3);}}],
};
/** What runs across the floor of a room to the thing that it is known by. All of it lies flush. */
const TRAILS:Readonly<Record<string,(s:Shell,length:number)=>void>>={
  // The rails of the tubs.
  mine(s,l){for(const u of [-.31,.31])s.box('steel',l/2,.025,u,l,.05,.05,F|B|T);if(!s.mobile)for(let t=1.8;t<l;t+=1.2)s.box('wood',t,.010,0,.16,.02,1.1,L|R|T);},
  // A drain under a grating.
  dam(s,l){s.quad('black',[.9,.004,-.2],[l,.004,-.2],[l,.004,.2],[.9,.004,.2]);for(const u of [-.21,.21])s.box('steel',(l+.9)/2,.012,u,l-.9,.024,.04,F|B|T);const n=Math.round(l*(s.mobile?1:3));for(let i=1;i<n;i++)s.box('steel',.9+(l-.9)*i/n,.012,0,.03,.018,.40,L|R|T);},
  // The rope that hauled the cars leaves through a slot.
  guide(s,l){s.quad('black',[.9,.004,-.09],[l,.004,-.09],[l,.004,.09],[.9,.004,.09]);for(const u of [-.11,.11])s.box('steel',(l+.9)/2,.012,u,l-.9,.024,.04,F|B|T);s.bar('rust',[.6,.75,0],[1.5,.02,0],.018,4);s.bar('rust',[1.5,.02,0],[l,.02,0],.018,4);},
  // The meridian, laid in brass.
  summit(s,l){s.box('gold',l/2,.006,0,l,.012,.045,F|B|T);for(let i=1;i*1.0<l;i++)s.quad('gold',[i-.012,.008,-.10],[i+.012,.008,-.10],[i+.012,.008,.10],[i-.012,.008,.10]);},
};
const KEY=(style:Style,area:string,house:boolean)=>house?area:style;
/** The thing of a room and the lamp over it. It stands where one passes it, not where one walks. */
export function raiseRoom(kit:Kit,r:Room){
  const site=siteOf(kit),house=site.at(r.x1,r.z1)===HOUSE,style=site.style(r.x1,r.z1),key=KEY(style,site.area(r.x1,r.z1),house),list=THINGS[key]??[],v=chance(kit.seed,r.x1,r.z1,11);if(!list.length)return;
  // Its front looks into the room: from there one sees it with the corner behind it.
  const x=r.x2*4+.4,z=r.z2*4+.4,thing=list[v%list.length],s=shell(kit,x/4,z/4,2);thing.make(s,v);s.block(0,0,thing.w,thing.d,thing.h);
  (TRAILS[house?key:style==='ore'?'mine':key])?.(s,x-r.x1*4+1.8);
  // The lamp hangs a little into the room: the corner glows, and the shadows of whatever stands there go to the walls.
  s.bar('black',[1.2,3.10,-1.3],[1.2,CEILING-.05,-1.3],.010,4);fitting(s,style,1.2,2.99,-1.3);s.lamp(1.2,2.79,-1.35,GLOW[style],11);s.done();
}
