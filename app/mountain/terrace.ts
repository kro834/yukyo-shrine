import {DIR,type Dir} from '../corridor-plans.ts';
import {siteOf,chance,HOUSE,OTHER,UNDER,type Area,type Site} from './site.ts';
import {B,F,L,R,SHOWN,T,U,letters,shell,type P,type Shell} from './shell.ts';
import {board,wheel} from './bays.ts';
import {rough} from './mine.ts';
import {between,fitting,pierAt} from './inside.ts';
import type {Kit} from '../build-kit.ts';
import type {PlanCell} from '../corridor-plans.ts';
import type {MaterialKey} from '../world-materials.ts';

/** The three kinds of open ground: the ridge with its earth and logs, the guideway of concrete, the decks before the observatory. */
const GROUND=(site:Site,x:number,z:number):MaterialKey=>{
  const c=site.cell(x,z) as PlanCell|undefined,a=site.area(x,z);if(!c||c.section==='rail')return 'earth';if(site.at(x,z)===UNDER||site.at(x,z)===HOUSE)return 'concrete';
  return c.section==='bridge'||a==='summit'?'planks':a==='guide'?'concrete':'earth';
};
const SKY:Readonly<Record<string,string>>={ridge:'#d3b88c',guide:'#a7bdc2',summit:'#b2c3d4'};
const RAIL=2;
export function raiseGround(kit:Kit,x:number,z:number,lit:boolean){
  const site=siteOf(kit),a=site.area(x,z),m=GROUND(site,x,z),way=between(site,x,z),c=site.cell(x,z) as PlanCell,s=shell(kit,x,z,0),v=chance(kit.seed,x,z,1),low=kit.mobile;
  s.quad(m,[-2,0,-2],[2,0,-2],[2,0,2],[-2,0,2]);
  // Where one ground ends and another begins lies a sill: puddles stop at it, and not at a line drawn through them.
  for(const d of [0,2] as const){const [dx,dz]=DIR[d];if(!site.joined(x,z,d)||GROUND(site,x+dx,z+dz)===m||site.at(x+dx,z+dz)===OTHER)continue;const f=d?shell(kit,x,z,d):s;f.box(m==='planks'||GROUND(site,x+dx,z+dz)==='planks'?'wood':'concreteWall',0,.004,2,4,.05,.34,F|B|T);if(f!==s)f.done();}
  if(m==='planks')for(const t of low?[0]:[-1,1])s.box('black',t,.003,0,.018,.004,4,T);
  if(m==='concrete'){s.box('black',-1.99,.003,0,.022,.004,4,T);if(way>=0&&site.beat(x,z,way)%4===1)grating(shell(kit,x,z,way as Dir),low);}
  if(m==='earth'&&c.section!=='rail'){
    // On the climbs somebody has laid logs across the path; elsewhere a few stones show.
    if(s.climbs)for(const t of low?[-1,1]:[-1.5,-.5,.5,1.5])s.box('wood',t,.018,0,.17,.05,2.9+((v>>3)&3)*.12,L|R|T);
    else if(!low)for(let i=0;i<2;i++){const t=-1.2+((v>>i*4)&7)*.33,u=-1.1+((v>>i*4+3)&7)*.3,r=.24+((v>>i)&3)*.06;s.sheet('rock',3,1,(i2,j)=>{const g=(j?1:-1)*(1-i2/3)*1.6;return [t+(i2-1.5)*r*.9,.016,u+Math.sin(g)*r];},undefined,(_,w)=>[w[0]/2.7,w[2]/2.7]);}
  }
  if(lit)post(kit,site,s,x,z,a);
  s.done();
}
function grating(s:Shell,low:boolean){s.quad('black',[-.22,.004,-1.7],[.22,.004,-1.7],[.22,.004,1.7],[-.22,.004,1.7]);const n=low?4:10;for(let i=0;i<n;i++)s.box('steel',0,.012,-1.62+i*3.24/(n-1),.44,.012,low?.08:.05,T|F|B);for(const t of [-.23,.23])s.box('steel',t,.014,0,.03,.016,3.4,T|L|R);s.done();}
/** A lamp of the terraces stands outside the rail and leans over the way; at a house it hangs on the wall. */
function post(kit:Kit,site:Site,ground:Shell,x:number,z:number,a:Area){
  const free=([0,1,2,3] as const).filter(d=>!site.busy(x,z,d)&&site.side(x,z,d)&&site.side(x,z,d)!=='door'),pick=free.find(d=>site.side(x,z,d)==='rail'&&site.letter(x,z,d)!=='special')??free[0],color=SKY[a]??SKY.guide,style=a==='ridge'?'hut':a==='guide'?'ore':'dam';
  if(pick===undefined){ground.box('steel',1.72,.62,1.72,.11,1.24,.11,F|B|L|R);fitting(ground,'hut',1.72,1.40,1.72);ground.lamp(1.62,1.38,1.62,color);return;}
  const s=shell(kit,x,z,pick),lined=site.lined(x,z);
  if(site.side(x,z,pick)==='wall'&&!lined){s.box('steel',0,3.12,1.78,.035,.035,.36,L|R|U);fitting(s,style,0,2.99,1.62);s.lamp(0,2.80,1.50,color);s.done();return;}
  const u=lined?1.78:2.14,m:MaterialKey=a==='ridge'?'wood':'steel',tip=lined?1.20:1.52;
  if(m==='wood')s.bar(m,[.35,-.5,u],[.33,3.30,u],.075,s.mobile?5:7,.06,2);else s.box(m,.35,1.40,u,.09,3.8,.09,F|B|L|R|T);
  s.box(m,.34,3.22,(u+tip)/2,.06,.07,u-tip+.16,L|R|U|T|F);if(m==='wood'&&!s.mobile)s.bar(m,[.34,2.86,u],[.34,3.18,u-.32],.03,4);s.bar('black',[.34,3.10,tip],[.34,3.19,tip],.012,4);
  fitting(s,style,.34,2.98,tip);s.lamp(.34,2.78,tip-.06,color);s.done();
}
type Fence={s:Shell;v:number;low:boolean;t0:number;t1:number;climbs:boolean};
/** The foot of every rail: the edge of the terrace, down to the slope below. */
const kerb=({s,t0,t1,low}:Fence,m:MaterialKey,h:number,w:number)=>{s.box(m,(t0+t1)/2,h/2-.30,RAIL+.02,t1-t0,h+.60,w,low?F|T:F|T|B);};
const poles=(f:Fence,m:MaterialKey,h:number,r:number)=>{for(const t of [-1,1])f.s.box(m,t,h/2,RAIL,r*2,h,r*2,f.low?F|L|R:F|L|R|T);};
/** One bay of the edge. Rails run on from bay to bay; what stands at them, stands outside. */
export function raiseEdge(kit:Kit,x:number,z:number,d:Dir){
  const site=siteOf(kit),a=site.area(x,z);if(site.lined(x,z))return;
  const s=shell(kit,x,z,d),v=chance(kit.seed,x,z,d+5),f:Fence={s,v,low:kit.mobile,t0:-2,t1:2,climbs:s.climbs},letter=site.letter(x,z,d),[dx,dz]=DIR[d],free=site.at(x+dx,z+dz)!==OTHER&&site.side(x,z,d)==='rail';
  const k=(site.pick(x,z,d)%4+4)%4,make=letter==='special'&&free?EDGES[a==='guide'?'guide':a==='summit'?'summit':'ridge'][k]:undefined;
  if(a==='guide')pipes(f,letter==='frame');else if(a==='summit')ropes(f,letter==='frame');else trunks(f,letter==='frame',make?.id==='gap');
  make?.make(f);
  for(const e of [-1,1] as const)if(site.turn(x,z,d,e)!=='on')pierAt(kit,x,z,d,e,1.22,a==='guide'?'steel':a==='summit'?'concreteWall':'wood',a==='guide'?.10:.17);
  s.done();
}
function trunks(f:Fence,pier:boolean,gap=false){
  const {s,v,low}=f,n=low?3:4;kerb(f,'rock',.15,.36);if(pier)stones(f);else for(const t of [-1,1])s.bar('wood',[t,-.1,RAIL],[t+((v>>2)&3)*.012-.018,1.16,RAIL+.02],.075,low?4:5,.065,2);
  for(const [y,k] of [[.52,.045],[1.00,.055]] as const){if(gap&&y>.9){s.bar('wood',[-2,y,RAIL],[-1,y-.01,RAIL],k,n);s.bar('wood',[1,y,RAIL],[2,y,RAIL],k,n);continue;}
    if(f.climbs){s.bar('wood',[-2,y,RAIL],[0,y,RAIL],k,n);s.bar('wood',[0,y,RAIL],[2,y,RAIL],k,n);}else s.bar('wood',[-2,y,RAIL],[2,y,RAIL],k,n);}
}
/** A pier of stones without mortar. */
function stones({s,low}:Fence){
  if(low){s.box('rock',0,.55,RAIL+.03,.62,1.3,.36,F|L|R|T);return;}
  for(const [i,[w,h,o]] of ([[.74,.34,.0],[.66,.30,.03],[.68,.26,-.02],[.58,.30,.02]] as const).entries()){const y=-.05+[0,.34,.64,.90][i];s.box('rock',o,y+h/2,RAIL+.04,w,h-.012,.42-(i&1)*.05,F|B|L|R|T);}
}
function pipes(f:Fence,pier:boolean){
  const {s,low}=f;kerb(f,'concreteWall',.18,.30);if(pier)s.box('concreteWall',0,.52,RAIL+.02,.34,1.3,.32,F|B|L|R|T);poles(f,'steel',1.18,.032);
  for(const y of [.60,1.12])s.box('rust',0,y,RAIL,4,.055,.055,low?F|T:F|T|U|B);if(!low)s.box('steel',0,.10,1.852,4,.10,.03,F|T);
}
function ropes(f:Fence,pier:boolean){
  const {s,low}=f;kerb(f,'concreteWall',.10,.32);poles(f,'concreteWall',1.12,pier?.09:.055);
  for(const y of low?[.55,1.0]:[.35,.68,1.01]){for(const [t0,y0,t1,y1] of [[-2,y-.03,-1,y],[-1,y,0,y-.03],[0,y-.03,1,y],[1,y,2,y-.03]] as const)s.bar('steel',[t0,y0,RAIL],[t1,y1,RAIL],.013,3);}
}
type Edge={id:string;make:(f:Fence)=>void};
const OUT=2.62;
/** What stands on the edge of a terrace, one kind for every place. */
const EDGES:Readonly<Record<'ridge'|'guide'|'summit',readonly Edge[]>>={
  ridge:[
    // 道標: a post with two arms. One of them points into the void.
    {id:'signpost',make({s,v,low}){s.bar('wood',[0,-.5,2.30],[.03,2.75,2.30],.085,low?5:7,.07,2);for(const [y,e] of [[2.35,1],[1.92,-1]] as const){s.box('planks',e*.36,y,2.20,1.0,.27,.045,SHOWN|B);s.quad('planks',...((e>0?[[.86,y-.135,2.177],[1.05,y,2.177],[1.05,y,2.177],[.86,y+.135,2.177]]:[[-1.05,y,2.177],[-.86,y-.135,2.177],[-.86,y+.135,2.177],[-1.05,y,2.177]]) as [P,P,P,P]));}letters(s,'山',.20,2.35,2.172,.23);letters(s,v&1?'上':'下',.62,2.35,2.172,.23);letters(s,'水',-.36,1.92,2.172,.23);}},
    // ケルン: stones that everybody who passed has laid one upon the other.
    {id:'cairn',make({s,v,low}){const n=low?3:5;for(let i=0;i<n;i++){const r=.62*(1-i/(n+.6)),y=-.35+i*(1.9/n),h=1.9/n,g=(v>>i*2)%7*.9;s.bar('rock',[.1+Math.sin(g)*.06,y,OUT+Math.cos(g)*.05],[.1+Math.sin(g)*.06,y+h,OUT+Math.cos(g)*.05],r,low?5:7,r*.86,2);}s.bar('wood',[.1,1.4,OUT],[.16,2.3,OUT],.03,4);}},
    // The rail has gone, and a rope with rags on it shows where the edge is.
    {id:'gap',make({s}){s.bar('linen',[-1,1.02,RAIL],[0,.80,RAIL],.018,4);s.bar('linen',[0,.80,RAIL],[1,1.02,RAIL],.018,4);for(const [t,y] of [[-.55,.90],[0,.79],[.5,.89]] as const)s.quad('linen',[t-.05,y-.22,RAIL-.012],[t+.05,y-.19,RAIL-.012],[t+.045,y,RAIL-.012],[t-.045,y,RAIL-.012]);s.bar('wood',[-.9,.05,2.36],[.75,-.12,2.75],.055,5,.055,3);}},
    // 雪棹: poles that tell how deep the winter was.
    {id:'poles',make({s,low}){for(const [t,h,k] of [[-.55,3.1,.05],[.45,2.7,-.07]] as const){s.bar('wood',[t,-.5,2.32],[t+k,h,2.32],.042,low?4:6,.036,2);for(let i=0;i<(low?2:4);i++)s.box(i&1?'linen':'rust',t+k*(1.2+i*.42)/h,1.3+i*.42,2.32,.10,.20,.10,F|B|L|R);}}}],
  guide:[
    // 変圧器: a grey box behind the rail, its door shut, a plate on it.
    {id:'cabinet',make({s,low}){s.box('concreteWall',0,-.16,OUT,1.25,.7,.72,F|B|L|R|T);s.box('steel',0,.96,OUT,1.05,1.54,.56,F|B|L|R|T);s.box('steel',0,1.77,OUT,1.20,.07,.72,SHOWN|B);s.box('black',0,.95,2.335,.014,1.36,.01,F);if(!low)for(let i=0;i<5;i++)s.box('black',-.27,.40+i*.075,2.336,.32,.022,.006,F);s.box('linen',.27,1.36,2.334,.24,.24,.006,F);letters(s,'止',.27,1.36,2.328,.20);for(const t of [-.3,.3])s.bar('rust',[t,1.8,OUT],[t,3.0,OUT],.035,low?4:6);}},
    // ドラム: the cable of the guideway on its reel.
    {id:'reel',make({s,low}){const n=low?8:14,c=.52,r=.66;for(const u of [2.30,2.86]){s.bar('wood',[0,c,u],[0,c,u+.07],r,n,r,3);}s.bar('black',[0,c,2.36],[0,c,2.86],r*.72,n);for(const g of [0,1,2]){const a=g*Math.PI/3+.2;s.quad('steel',[Math.cos(a)*-.55+Math.sin(a)*.025,c-Math.sin(a)*.55-Math.cos(a)*.025,2.292],[Math.cos(a)*.55+Math.sin(a)*.025,c+Math.sin(a)*.55-Math.cos(a)*.025,2.292],[Math.cos(a)*.55-Math.sin(a)*.025,c+Math.sin(a)*.55+Math.cos(a)*.025,2.292],[Math.cos(a)*-.55-Math.sin(a)*.025,c-Math.sin(a)*.55+Math.cos(a)*.025,2.292]);}for(const t of [-.7,.7])s.box('wood',t,-.10,2.60,.2,.32,.8,F|L|R|T);}},
    // 信号機: a signal of the line. Neither of its lenses burns.
    {id:'signal',make({s,low}){s.box('steel',0,1.4,2.34,.11,3.8,.11,F|B|L|R);s.box('steel',0,2.72,2.27,.46,1.02,.10,SHOWN|B);for(const y of [2.95,2.50]){s.disc('black',0,y,2.214,.135,low?8:12);s.disc('steel',0,y,2.216,.18,low?8:12,.14);if(!low)s.quad('steel',[-.17,y+.13,2.216],[.17,y+.13,2.216],[.12,y+.18,2.02],[-.12,y+.18,2.02]);}s.box('linen',0,1.62,2.27,.26,.38,.02,F);letters(s,'二',0,1.62,2.255,.24);if(!low)for(let i=0;i<5;i++)s.box('rust',.17,.35+i*.36,2.34,.24,.03,.03,F|T|U);}},
    // 消火栓: a red box for a hose, and the pipe that feeds it.
    {id:'hydrant',make({s,v}){s.box('rust',-.15,.92,2.36,.86,.80,.26,F|B|L|R|T);for(const t of [-.45,.15])s.box('steel',t,.10,2.36,.06,.9,.06,F|L|R);letters(s,'火',-.32,1.02,2.226,.26);letters(s,'水',.02,1.02,2.226,.26);s.bar('steel',[.55,-.5,2.34],[.55,1.10,2.34],.07,6,.07,2);wheel(s,.55,.86,2.24,.15,v&1?'rust':'steel');s.bar('steel',[.55,.86,2.36],[.55,.86,2.25],.03,5);}}],
  summit:[
    // 百葉箱: the white box for the thermometers.
    {id:'shelter',make({s,low}){for(const t of [-.34,.34])for(const u of [2.36,2.90])s.box('linen',t,.45,u,.06,1.5,.06,F|L|R|(u>2.5?B:0));s.box('linen',0,1.50,2.63,.82,.72,.68,F|B|L|R|U);for(let i=0;i<(low?3:6);i++)s.box('black',0,1.24+i*(low?.22:.105),2.286,.68,.022,.006,F);s.quad('roofMetal',[-.52,1.86,2.18],[.52,1.86,2.18],[.52,2.10,2.63],[-.52,2.10,2.63]);s.quad('roofMetal',[.52,1.86,3.08],[-.52,1.86,3.08],[-.52,2.10,2.63],[.52,2.10,2.63]);for(const e of [-1,1])s.quad('linen',...((e<0?[[-.41,1.86,2.97],[-.41,1.86,2.29],[-.41,2.08,2.63],[-.41,2.08,2.63]]:[[.41,1.86,2.29],[.41,1.86,2.97],[.41,2.08,2.63],[.41,2.08,2.63]]) as [P,P,P,P]));}},
    // 風速計: a mast with cups that stand still, whatever the wind does.
    {id:'mast',make({s,low}){s.bar('steel',[0,-.5,2.55],[0,4.1,2.55],.055,low?5:7,.035);s.bar('steel',[-.42,3.72,2.55],[.42,3.72,2.55],.018,4);for(const g of [0,1,2]){const a=g*2.094+.4,t=Math.cos(a)*.30,u=2.55+Math.sin(a)*.30;s.bar('steel',[0,4.08,2.55],[t,4.08,u],.012,4);s.bar('rust',[t,4.02,u],[t,4.15,u],.075,low?5:7,.05,3);}s.quad('steel',[.18,3.60,2.55],[.52,3.60,2.55],[.52,3.86,2.55],[.18,3.76,2.55]);s.quad('steel',[.52,3.60,2.552],[.18,3.60,2.552],[.18,3.76,2.552],[.52,3.86,2.552]);s.box('steel',0,1.35,2.46,.34,.44,.20,SHOWN|B);s.box('linen',0,1.40,2.356,.18,.12,.006,F);if(!low)for(const [t,u] of [[-1.1,2.9],[1.1,2.9]] as const)s.bar('steel',[0,3.0,2.55],[t,-.3,u],.010,4);}},
    // 望遠鏡: for a coin one may look at the valley. It is turned towards the house.
    {id:'telescope',make({s,low}){s.bar('steel',[0,-.4,2.42],[0,1.12,2.42],.075,low?6:9,.06);s.box('steel',0,1.17,2.42,.20,.14,.24,SHOWN|B);s.bar('steel',[0,1.36,2.66],[0,1.30,2.08],.085,low?6:10,.115,1);s.disc('black',0,1.30,2.078,.095,low?6:10);s.box('gold',.11,1.18,2.40,.02,.07,.05,R|T);s.box('concrete',0,.0,2.42,.5,.3,.5,F|L|R|T);}},
    // 積雪計: a white board with marks, higher than anybody.
    {id:'gauge',make({s,low}){s.box('linen',0,1.35,2.36,.24,3.5,.06,F|B|L|R|T);for(let i=0;i<(low?6:12);i++)s.box(i%4?'black':'rust',i&1?.05:0,.25+i*(low?.44:.22),2.326,i&1?.12:.22,.025,.006,F);for(const e of [-1,1])s.bar('steel',[e*.10,2.1,2.40],[e*.75,-.3,2.85],.014,4);}}],
};
/** A narrow lane under the sky is a cutting: revetted earth on the ridge, a trough of concrete on the guideway, a fence against the snow at the top. */
export function raiseBank(kit:Kit,x:number,z:number,way:0|2){
  const site=siteOf(kit),a=site.area(x,z);
  for(const d of [way,way+1] as Dir[]){
    const s=shell(kit,x,z,d),v=chance(kit.seed,x,z,d+5),letter=site.letter(x,z,d),low=kit.mobile,along=(d<2?z:x)*4,sense=d===0||d===3?1:-1,rx=-DIR[d][1]||0,rz=DIR[d][0],wall=site.side(x,z,d)==='wall',top=a==='summit'?1.95:1.52,back=wall?1.94:2.35;
    if(a==='ridge'){
      const u=(t:number,y:number)=>Math.max(1.375,1.47+.08*rough((along+t*sense)*1.7,y*1.6,x*.7+z*.3+d)+(y<.05?-.07:0)),n=low?2:4;
      s.sheet('rock',n,low?1:2,(i,j)=>{const t=-2+i*4/n,y=j*top/(low?1:2);return [t,y,y>top-.01?1.52:u(t,y)];});s.sheet('earth',n,1,(i,j)=>[-2+i*4/n,top+(j?.16+.10*rough(along+(-2+i*4/n)*sense,1,d):0),j?back:1.52],undefined,(_,w)=>[w[0],w[2]]);
      if(letter!=='quiet')for(const t of letter==='frame'?[-1.1,1.1]:[0])s.bar('wood',[t,0,1.46],[t+.02,top+.12,1.50],.082,low?5:7,.07,2);
      if(letter==='frame')for(let i=0;i<(low?2:4);i++)board(s,'planks',[-1.75,.26+i*.34,1.525-.06],[1.75,.24+i*.34+((v>>i)&1)*.03,1.525-.06],.25);
      if(letter==='special'){s.box('planks',0,1.16,1.40,.66,.34,.03,F|T|U|L|R);letters(s,v&1?'山':'止',0,1.16,1.382,.28);}
    }else if(a==='summit'){
      s.box('concreteWall',0,.14,1.72,4,.28,.66,F|T);for(const t of [-1.9,-.63,.63])s.box('wood',t,top/2,1.50,.10,top+.1,.10,F|L|R|T);const n=low?3:5;for(let i=0;i<n;i++){const y=.46+i*(1.5/n)*1.12;if(letter==='special'&&i===1&&!low){board(s,'planks',[-2,y,1.44],[-.6,y,1.44],.20);continue;}s.box('planks',0,y,1.435,4,1.35/n,.03,F|T|U|B);}
      if(letter==='frame')for(const e of [-1,1])s.bar('wood',[e*.63,1.5,1.56],[e*.63,.0,2.0],.05,4);
    }else{
      s.box('concreteWall',0,top/2,1.62,4,top,.46,F|T|B);s.box('concreteWall',0,top+.04,1.60,4,.10,.44,F|U|T|B);s.box('black',0,.72,1.388,4,.02,.004,F);
      if(letter==='frame')s.box('steel',0,.80,1.383,.16,1.44,.02,F|L|R);
      if(letter==='special'){s.disc('black',0,.34,1.386,.17,low?7:12);s.disc('rust',0,.34,1.384,.22,low?7:12,.165);s.quad('rust',[-.12,0,1.385],[.14,0,1.385],[.07,.2,1.385],[-.06,.2,1.385]);letters(s,['一','二','三'][v%3],.7,1.06,1.386,.26);}
      if(!low)for(const [y,m] of [[1.24,'black'],[1.30,'rust']] as const)s.bar(m,[-2,y,1.385+.03],[2,y,1.385+.03],.022,5);
    }
    // The end of the cutting: whoever comes to it sees how thick it is.
    for(const e of [-1,1] as const)if(!site.lined(x+e*rx,z+e*rz))s.box(a==='ridge'?'rock':'concreteWall',e*1.93,(top+.12)/2,(1.375+back)/2,.15,top+.12,back-1.375,F|L|R|T);
    if(!wall&&a==='ridge')s.outside('rock',-2,2,-.6,top+.2,back);s.done();
  }
}
