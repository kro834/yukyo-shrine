import type {StageId} from './stage-profile.ts';
/** The nine painted places, in the manner of a sutra's frontispiece: gold line and sunk pigment on indigo paper.
 * First a pure list of shapes, then a painter that lays them down one frame after the other, from the far landmark towards the reader. */
export type Shape={points:readonly number[];fill:string;alpha:number;
 /** 0 paper, glow and landmark; 1-18 one frame each. */step:number;
 /** A second outline cut out of the first. */hole?:readonly number[];
 /** Width of a line of gold ink instead of a filled body. */line?:number;closed?:boolean;
 /** Radius of a soft light round the only point. */glow?:number;
 /** x0, y0, x1, y1, colour and alpha at the far end of a gradient. */fade?:readonly [number,number,number,number,string,number]};
export const STEPS=18,PLACE_SEED=0x9a7e;
type C=CanvasRenderingContext2D;type P=readonly [number,number];
const dice=(seed:number)=>{let s=seed>>>0;return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^s>>>15,s|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};};
const rgb=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)) as [number,number,number];
/** Opaque mixture of two colours: pigments lie on the indigo, they never shine through each other. */
const mixInk=(a:string,b:string,t:number)=>{const p=rgb(a),q=rgb(b);return `rgb(${p.map((v,i)=>Math.round(v+(q[i]-v)*t)).join(',')})`;};
type Motif={/** The far end leaves to the side and up or down, in heights. */bend:number;drop:number;s?:number;/** Half width of the floor. */floor:number;pig:string;ground:string;glow:string;
 frame:(d:Draw,k:number)=>void;far:(d:Draw)=>void;near?:(d:Draw)=>void;stairs?:boolean;/** First frame that is drawn; the landmark stands one step behind it. */from:number};
const BASE='#0C1424',F=.42;
/** Drawing tools of one step: unit space of the frame at depth t, y down, floor at +.42. */
class Draw{
 t=0;s=1;x=0;y=0;rot=0;step=0;readonly unit:number;readonly out:Shape[]=[];
 readonly w:number;readonly h:number;/** Height by which the landmark is measured: where the frames shrink on a narrow page, it shrinks with them. */readonly depth:number;readonly m:Motif;readonly r:()=>number;private readonly vx:number;private readonly vy:number;private readonly near:number;
 constructor(w:number,h:number,m:Motif,vx:number,vy:number,near:number,r:()=>number){this.w=w;this.h=h;this.m=m;this.vx=vx;this.vy=vy;this.near=near;this.r=r;this.unit=h/720;this.depth=h*Math.min(1,near/.74);}
 at(t:number){const b=(1-t)**2,m=this.m;this.t=t;this.s=this.near*this.h*.030*Math.pow(1/.030,Math.pow(Math.max(0,t),.94));this.x=this.vx*this.w+(m.bend*b+(m.s??0)*Math.sin((1-t)*3.6)*(1-t))*this.h;this.y=this.vy*this.h+m.drop*b*this.h;return this;}
 p(a:number,b:number):P{const s=this.s,c=Math.cos(this.rot),q=Math.sin(this.rot);return [this.x+(a*c-b*q)*s,this.y+(a*q+b*c)*s];}
 private flat(pts:readonly P[]){return pts.flatMap(q=>[...this.p(q[0],q[1])]);}
 /** Pigment sinks into the indigo toward the reader, so the nearest frame is a dark silhouette. */
 tone(pig:string,a=1){const near=Math.max(0,(this.t-.70)/.30),far=.45+.55*this.t;return mixInk(BASE,pig,a*far*(1-.72*near));}
 fill(pts:readonly P[],pig:string,a=1,hole?:readonly P[]){this.out.push({points:this.flat(pts),fill:this.tone(pig,a),alpha:1,step:this.step,...hole?{hole:this.flat(hole)}:{}});}
 line(pts:readonly P[],w=1,o=1,closed=false){this.out.push({points:this.flat(pts),fill:'',alpha:o*(1-Math.max(0,(this.t-.84)/.16)*.35),line:Math.max(.6,(w*2.1*Math.pow(this.t,1.3)+.45)*this.unit),step:this.step,...closed?{closed}:{}});}
 body(pts:readonly P[],pig:string,a=1,w=1,hole?:readonly P[]){this.fill(pts,pig,a,hole);this.line(pts,w,1,true);if(hole)this.line(hole,w,1,true);}
 light(a:number,b:number,q:number,hue:string,o:number){this.out.push({points:this.p(a,b),fill:hue,alpha:o,glow:q*this.s,step:this.step});}
 disc(a:number,b:number,q:number,hue:string,flat=1){const n=q*this.s<4?8:28;this.raw(Array.from({length:n},(_,i)=>{const u=i/n*6.2832;return this.p(a+Math.cos(u)*q,b+Math.sin(u)*q*flat);}),hue);}
 /** Pixels of the picture and a colour that no depth mutes. */
 raw(pts:readonly P[],fill:string,alpha=1,fade?:Shape['fade']){this.out.push({points:pts.flatMap(q=>[q[0],q[1]]),fill,alpha,step:this.step,...fade?{fade}:{}});}
 /** One line of gold that runs the whole way at the same place of every frame. */
 along(n:number,u:number,v:number,w:number,alpha:number){this.out.push({points:Array.from({length:n+1},(_,i)=>this.at(i/n).p(u,v)).flatMap(q=>[...q]),fill:'',alpha,line:w*this.unit,step:this.step});}
}
const box=(x0:number,y0:number,x1:number,y1:number):P[]=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
const lantern=(d:Draw,x:number,y:number,k=1,post=-.315)=>{d.light(x,y,.40*k,'#F0B45A',.42);d.disc(x,y,.050*k,'#F2D08A',1.45);for(let i=-2;i<=2;i++){const q=.048*k*Math.sqrt(1-i*i/9.5);d.line([[x-q,y+i*.026*k],[x+q,y+i*.026*k]],.35,.5);}d.line([[x,y-.075*k],[x,post]],.4,.8);};
const MOTIF:Record<StageId,Motif>={
 // Stairs climb through the gates and bend away to a hall with its lamp still burning.
 shrine:{from:7,bend:.42,drop:-.30,floor:.50,pig:'#8A2E1E',ground:'#2A2430',glow:'#E0A24E',stairs:true,far:d=>{d.s=d.depth*.135;d.light(0,.05,1.9,'#E8A850',.50);d.fill(box(-.34,-.06,.34,.42),'#F0C070',1.35);d.body(box(-.36,-.06,-.30,.42),'#5A1E14',1.6);d.body(box(.30,-.06,.36,.42),'#5A1E14',1.6);d.body(box(-.05,-.06,.05,.42),'#5A1E14',1.6,.6);d.body([[-.64,-.02],[-.44,-.10],[-.14,-.36],[0,-.46],[.14,-.36],[.44,-.10],[.64,-.02],[.60,.03],[0,-.01],[-.60,.03]],'#43301F',2,1.6);},
  frame:(d,k)=>{const p='#8A2E1E';d.body([[-.60,-.50],[-.50,-.50],[-.535,.42],[-.655,.42]],p);d.body([[.50,-.50],[.60,-.50],[.655,.42],[.535,.42]],p);d.body(box(-.70,-.375,.70,-.315),p);d.body(box(-.05,-.52,.05,-.375),p,.8,.6);d.body([[-.90,-.665],[-.45,-.622],[.45,-.622],[.90,-.665],[.84,-.51],[-.84,-.51]],p,1.1,1.6);const l=[9,12,15].indexOf(k);if(l>=0)lantern(d,l<2?-.36:.37,-.16);}},
 // A shaft that goes down past black water to the winding wheel.
 abyss:{from:6,bend:-.30,drop:.34,floor:.62,pig:'#24606A',ground:'#122A34',glow:'#5FA9A8',far:d=>{d.s=d.depth*.17;d.light(0,-.1,1.6,'#7FB6B0',.42);const c=.24;d.body([[-.34,.42],[-.04,-.30],[.04,-.30],[.34,.42],[.27,.42],[0,-.20],[-.27,.42]],'#24606A',1.4,.9);d.line(Array.from({length:25},(_,i)=>[Math.cos(i/24*6.283)*c,-.30+Math.sin(i/24*6.283)*c] as P),1.5);for(let i=0;i<6;i++){const a=i/6*3.1416+.2;d.line([[Math.cos(a)*c,-.30+Math.sin(a)*c],[-Math.cos(a)*c,-.30-Math.sin(a)*c]],.7,.8);}d.light(.02,.36,.34,'#F2A55C',.75);d.disc(.02,.36,.018,'#FFC27A');},
  frame:(d,k)=>{const o:P[]=[],i:P[]=[];for(let a=0;a<15;a++){const t=a/15*6.283,q=.60+d.r()*.18;o.push([Math.cos(t)*q*1.35,Math.sin(t)*q*1.05]);i.push([Math.cos(t)*q*1.0,Math.min(F,Math.sin(t)*q*.78)]);}d.body(o,'#24606A',.62,1,i);for(let n=0;n<4;n++){const x=(d.r()-.5)*1.1,y=F-.02-d.r()*.05;d.line([[x,y],[x+.10+d.r()*.2,y]],.5,.45);}if(k===8||k===13)lantern(d,k===8?-.40:.42,-.06,.8,-.34);}},
 // A field path under the moon; the wires lead to a gate nobody keeps.
 outer:{from:1,bend:-.34,drop:.02,floor:.44,pig:'#2F4260',ground:'#17233A',glow:'#8FA6C4',far:d=>{d.s=d.depth*.20;const mx=.62,my=-1.05;d.light(mx,my,1.7,'#C4CED8',.26);d.disc(mx,my,.34,'#BFC8CF');for(let i=0;i<8;i++)d.disc(mx+(d.r()-.5)*.4,my+(d.r()-.5)*.4,.03+d.r()*.06,'#AEB8C1');d.fill([[-9,.30],[-6,.12],[-4.2,.22],[-2.6,.02],[-1.1,.24],[.8,.10],[2.4,.26],[4.2,.05],[7,.22],[9,.12],[9,.42],[-9,.42]],'#22324C',1.5);d.body(box(-.30,-.20,-.22,.42),'#7E2A1C',1.8);d.body(box(.22,-.20,.30,.42),'#7E2A1C',1.8);d.body(box(-.36,-.12,.36,-.06),'#7E2A1C',1.8,.7);d.body([[-.48,-.34],[0,-.29],[.48,-.34],[.44,-.24],[-.44,-.24]],'#7E2A1C',1.8,1.2);},
  frame:(d,k)=>{for(let n=0;n<5;n++){const q=d.r()<.5?-1:1,x=q*(.50+d.r()*.9),l=.05+d.r()*.12;d.line([[x,F],[x+q*l*.3,F-l*.7],[x+q*l*.8,F-l]],.55,.75);}if(k%3===2){d.body(box(.78,-1.02,.825,F),'#3A3226',1.3);d.body(box(.60,-.90,1.00,-.875),'#3A3226',1.3,.6);d.body(box(.65,-.78,.95,-.76),'#3A3226',1.3,.5);}if(k%2===0)for(const q of [-1,1]){d.body(box(q*.50-.014,.20,q*.50+.014,F),'#3A3226',1.2,.5);}},
  near:d=>{for(const u of [.61,.67,.93,.99])d.along(40,u,u<.64||u>.96?-.90:-.78,.8,.45);}},
 // The only one that stands straight: a nave has an axis. Organ pipes and a curtain that never fell.
 orchestra:{from:6,bend:0,drop:-.06,floor:.60,pig:'#5A2234',ground:'#241A2C',glow:'#C08A4C',far:d=>{d.s=Math.min(d.h*.165,d.s*1.46);d.light(0,-.1,1.7,'#D8A860',.46);d.fill(box(-.42,-.62,.42,.42),'#1A1420',1.6);for(let i=0;i<13;i++){const u=(i-6)/6,x=u*.36,top=-.20-.36*(1-Math.abs(Math.abs(u)-.5)*1.6);d.body([[x-.022,.12],[x-.022,top],[x,top-.03],[x+.022,top],[x+.022,.12],[x,.20]],'#B08A48',.95,.5);}d.body(box(-.40,.20,.40,.42),'#3A2418',1.6,.8);for(const q of [-1,1]){d.body([[q*.62,-.70],[q*.36,-.70],[q*.40,-.20],[q*.52,.05],[q*.50,.42],[q*.62,.42]],'#8E2430',1.6,.9);for(let i=1;i<4;i++)d.line([[q*(.40+i*.055),-.70],[q*(.45+i*.045),-.10],[q*(.52+i*.025),.42]],.5,.6);}},
  frame:(d,k)=>{const arch=(w:number,b:number,top:number)=>{const o:P[]=[[-w,F]];for(let i=0;i<=10;i++){const t=i/10;o.push([-w+w*(1-Math.cos(t*1.15))/(1-Math.cos(1.15)),-b-(top-b)*Math.sin(t*1.15)/Math.sin(1.15)]);}for(let i=9;i>=0;i--){const q=o[1+i];o.push([-q[0],q[1]]);}o.push([w,F]);return o;};d.body(arch(.80,.12,1.04),'#5A2234',.62,1,arch(.64,.10,.86));d.line(arch(.72,.11,.95),.5,.6);if(k%2===0)for(const q of [-1,1]){const x=q*.36;d.body(box(x-.13,.27,x+.13,.42),'#3A2A20',1.1,.5);d.body(box(x-.13,.13,x-.10+(q>0?.0:.0),.27),'#3A2A20',1,.4);}if(k===7||k===12)for(const q of [-1,1])lantern(d,q*.50,-.30,.7,-.62);}},
 // The big top leans away to a carousel that has stopped.
 circus:{from:3,bend:.32,drop:-.02,floor:.56,pig:'#8A2E22',ground:'#2C2024',glow:'#E8B45C',far:d=>{const [X,Y]=[d.x,d.y-d.h*.24];for(let i=0;i<26;i++){const a=-Math.PI*1.04+i/26*Math.PI*1.08,b=a+Math.PI/52,R=Math.max(d.w,d.h)*1.5;d.raw([[X,Y],[X+Math.cos(a)*R,Y+Math.sin(a)*R],[X+Math.cos(b)*R,Y+Math.sin(b)*R]],mixInk(BASE,'#8A2E22',.16+.20*Math.sin(Math.max(0,-a))));}
   d.s=d.depth*.27;d.light(0,-.05,1.3,'#F0C070',.42);d.disc(0,.38,.52,mixInk(BASE,'#7A4A28',.8),.13);d.body([[-.52,.36],[-.52,.42],[.52,.42],[.52,.36]],'#7A3A22',1.5,.7);for(const x of [-.42,-.24,0,.24,.42]){d.line([[x,-.16],[x,.36]],1,.95);}for(const [x,y] of [[-.33,.14],[-.12,.20],[.13,.12],[.33,.19]] as P[]){d.body([[x-.07,y],[x-.02,y-.03],[x+.03,y-.02],[x+.05,y-.10],[x+.09,y-.08],[x+.07,y+.02],[x+.05,y+.10],[x+.03,y+.05],[x-.04,y+.05],[x-.06,y+.10]],'#C9B48A',1.2,.4);}d.body([[-.58,-.16],[0,-.50],[.58,-.16]],'#8A2E22',1.7,1.1);for(let i=0;i<9;i++)d.line([[-.58+i*.129,-.16],[0,-.50]],.5,.7);for(let i=0;i<9;i++){d.line([[-.58+i*.129,-.16],[-.515+i*.129,-.10],[-.451+i*.129,-.16]],.8,.9);}d.line([[0,-.50],[0,-.60]],1);d.body([[0,-.60],[.12,-.57],[0,-.54]],'#C23A26',1.6,.4);},
  frame:(d,k)=>{d.body(box(-.72,-.80,-.68,F),'#5A3A28',1.1);if(k>9||k<4)d.body(box(.68,-.80,.72,F),'#5A3A28',1.1);const g:P[]=Array.from({length:15},(_,i)=>{const u=i/14*2-1;return [u*.70,-.44-.36*u*u];});d.line(g,.6,.8);if(k>2)for(const q of g){d.disc(q[0],q[1],.0085,'#FFE2A0');if(k%3===0)d.light(q[0],q[1],.055,'#FFD682',.26);}}},
 // 橋掛り: the bridge crosses the page. Behind its five-coloured curtain nobody waits.
 error:{from:3,bend:-.52,drop:-.05,floor:.40,pig:'#6A2A1C',ground:'#30241E',glow:'#D8B070',far:d=>{d.s=d.depth*.25;d.light(0,.05,1.2,'#E0B878',.34);const hue=['#4E6A4A','#C9A048','#A03428','#D8CCB0','#4A3A66'];for(let i=0;i<5;i++)d.body(box(-.25+i*.10,-.30,-.15+i*.10,.42),hue[i],.92,.4);d.body(box(-.31,-.36,-.25,.42),'#3A2418',1.6);d.body(box(.25,-.36,.31,.42),'#3A2418',1.6);d.body([[-.44,-.44],[.44,-.44],[.40,-.34],[-.40,-.34]],'#3A2418',1.8,1.3);},
  frame:(d,k)=>{const p='#6A3A24';for(const q of [-1,1])d.body(box(q*.40-.016,k%3===1?-.62:.12,q*.40+.016,F),p,1.05,.8);if(k%3===1){d.body([[-.56,-.70],[.56,-.70],[.50,-.61],[-.50,-.61]],p,1.1,1.3);}
   if(k===5||k===9||k===13){const x=.62;d.body(box(x-.014,.12,x+.014,.44),'#5A3A24',1.2,.5);for(const [a,b,q] of [[0,.10,.13],[-.05,-.02,.11],[.04,-.13,.09]] as const)d.body([[x+a-q,b],[x+a-q*.5,b-.055],[x+a,b-.075],[x+a+q*.5,b-.055],[x+a+q,b],[x+a+q*.4,b+.025],[x+a-q*.4,b+.025]],'#3E5A40',1.15,.6);}
   if(k===7||k===10||k===13){const x=-.40,y=-.22;d.light(x,y,.22,'#F0DCB0',.16);d.disc(x,y,.040,d.tone('#E4D8BC',1.25),1.35);for(const q of [-1,1])d.raw([[x+q*.008,y-.013],[x+q*.026,y-.018],[x+q*.026,y-.012],[x+q*.008,y-.007]].map(b=>d.p(b[0],b[1])),'#1A1208');d.raw(box(x-.008,y+.024,x+.008,y+.031).map(b=>d.p(b[0],b[1])),'#A8301E');}},
  near:d=>{for(const q of [-1,1])for(const y of [.14,.22])d.along(40,q*.40,y,y<.2?1.6:.8,.8);}},
 // One corridor turns on itself; through its side another one runs the wrong way.
 parallel:{from:4,bend:-.22,drop:-.10,floor:.42,pig:'#4A4488',ground:'#1E1E3A',glow:'#B8C4E4',far:d=>{d.rot=(STEPS-1-4)*.085;d.s=d.depth*.13;d.light(0,0,2.2,'#C8D4F0',.5);d.fill(box(-.20,-.34,.20,.42),'#E6ECF6',1.45);d.line(box(-.20,-.34,.20,.42),1.2,1,true);},
  frame:(d,k)=>{const turn=(i:number)=>{d.at(i/(STEPS-1));d.rot=(STEPS-1-i)*.085;return d;};
   // The wall between two frames is missing: a second corridor leaves there, colder and level.
   if(k===13){const a=turn(9).p(.45,-.57),b=turn(9).p(.45,F),e=turn(13).p(.52,F),g=turn(13).p(.52,-.62),mix=(u:number):[P,P]=>[[a[0]+(g[0]-a[0])*u,a[1]+(g[1]-a[1])*u],[b[0]+(e[0]-b[0])*u,b[1]+(e[1]-b[1])*u]];d.raw([a,g,e,b],'#B4C0DE',1,[a[0],0,g[0],0,'#2E3668',1]);const o=1.1*d.unit;for(let i=0;i<5;i++){const u=.10+i*.21,[p,q]=mix(u),h=(q[1]-p[1])*(.10+.05*i);d.raw([[p[0]-o,p[1]+h],[p[0]+o,p[1]+h],[q[0]+o,q[1]-h*.55],[q[0]-o,q[1]-h*.55]],'#1A2148');}}
   turn(k);d.body(box(-.54,-.66,.54,F),'#4A4488',.72,1,box(-.43,-.55,.43,F));d.rot=0;}},
 // The mine railway on its trestle, over fog, into the mountain.
 mountain:{from:1,bend:.10,drop:-.07,s:.30,floor:.30,pig:'#4C4A3A',ground:'#23262C',glow:'#A8B4BE',far:d=>{d.s=d.depth*.22;const X=d.x,Y=d.y;d.x=d.w*.5;for(const [a,o] of [[0,.55],[1,.85]] as const){const pts:P[]=[[-9,5]];for(let i=0;i<=26;i++){const u=-6+i*.46;pts.push([u,-.75+a*.42-1.15*Math.exp(-((u-(X-d.x)/d.s-(a?0:.9))**2)*(a?.9:.35))+Math.sin(i*2.3+a*4)*.13]);}pts.push([9,5]);d.fill(pts,a?'#2A3646':'#1E2A3C',o*2);d.line(pts,.7,.7);}d.x=X;d.y=Y;d.light(0,.2,1.1,'#F0C070',.22);d.body([[-.26,.42],[-.26,.02],[-.18,-.16],[0,-.24],[.18,-.16],[.26,.02],[.26,.42]],'#05070C',2.2,1.4);d.line([[-.33,.42],[-.33,-.02],[-.22,-.24],[0,-.33],[.22,-.24],[.33,-.02],[.33,.42]],.8);},
  frame:(d,k)=>{const p='#5A4632';d.body(box(-.36,F-.012,.36,F+.02),p,1.1,.5);if(k%2){for(const q of [-1,1])d.body([[q*.27,F],[q*.31,F],[q*.52,1.3],[q*.46,1.3]],p,.9,.6);d.line([[-.29,F+.06],[.44,1.0]],.6,.7);d.line([[.29,F+.06],[-.44,1.0]],.6,.7);}if(k===6||k===10||k===14){const q=k===10?-1:1;d.body(box(q*.44-.012,-.34,q*.44+.012,F+.02),p,1.2,.6);d.line([[q*.44,-.34],[q*.32,-.34]],.8);lantern(d,q*.32,-.22,.75,-.34);}},
  near:d=>{for(const u of [-.20,.20])for(const o of [0,.018])d.along(60,u+o,F-.012,o?.8:1.7,o?.55:1);d.raw(box(0,d.h*.72,d.w,d.h),'#98A8B8',0,[0,d.h*.72,0,d.h,'#98A8B8',.38]);}},
 // The lift stands open on a floor that is not on its panel.
 ultrareal:{from:4,bend:-.16,drop:0,floor:.56,pig:'#5A4628',ground:'#3A1E22',glow:'#E8C88A',far:d=>{/* The end wall closes the corridor: it goes by the frame before it, not by the page. */d.s=Math.min(d.h*.115,d.s*1.55);d.light(0,0,1.8,'#E8C88A',.30);d.fill(box(-.46,-.50,.46,.42),'#2A2420',1.8);d.body(box(-.20,-.36,.20,.18),'#16233A',2,.8);d.line([[0,-.36],[0,.18]],.7);d.line([[-.20,-.09],[.20,-.09]],.7);},
  frame:(d,k)=>{d.body(box(-.68,-.54,.68,F),'#5A4628',.70,1,box(-.57,-.54,.57,F));d.line([[-.57,-.44],[.57,-.44]],.4,.35);if(k%3===1){d.body([[-.665,-.26],[-.585,-.22],[-.585,F],[-.665,F]],'#7A5A30',1,.7);if(k!==13&&k!==10)d.body([[.665,-.26],[.585,-.22],[.585,F],[.665,F]],'#7A5A30',1,.7);}
   if(k===12){d.light(.66,-.02,.85,'#FFE0A0',.55);d.fill([[.57,-.32],[.80,-.40],[.80,.50],[.57,F]],'#F2D79C',1.18);d.line([[.57,-.32],[.80,-.40],[.80,.50],[.57,F]],1.2,1,true);d.body([[.57,-.32],[.615,-.335],[.615,.436],[.57,F]],'#8A7448',1.4,.8);d.body([[.755,-.385],[.80,-.40],[.80,.50],[.755,.485]],'#8A7448',1.4,.8);d.raw(([[.57,F],[.74,.47],[.10,.52],[-.30,.45]] as P[]).map(b=>d.p(b[0],b[1])),'#FFE0A0',.16);}
   if(k%2===0){d.disc(0,-.525,.05,'#F6DFA8',.2);if(k>4)d.light(0,-.52,.34,'#FFD890',.22);}for(const u of [-.24,-.08,.08,.24])d.line([[u-.05,F-.004],[u,F+.018],[u+.05,F-.004]],.5,.5);}}};
/** The one who was here before: narrow, a head that leans, the hem lost in the floor, a little off the middle. */
function figure(d:Draw){
 const H=.46,x=-.10,b=(u:number,v:number)=>d.p(x+u*H,F-v*H),out:P[]=[];let last:P=[-.105,-.02];out.push(b(...last));
 const curve=(a:P,e:P)=>{for(let i=1;i<=6;i++){const t=i/6,u=1-t;out.push(b(u*u*last[0]+2*u*t*a[0]+t*t*e[0],u*u*last[1]+2*u*t*a[1]+t*t*e[1]));}last=e;};
 curve([-.080,.28],[-.092,.52]);curve([-.104,.70],[-.074,.775]);curve([-.030,.80],[-.026,.835]);curve([-.062,.88],[-.046,.945]);curve([-.026,1.0],[.010,.995]);curve([.050,.985],[.048,.925]);curve([.050,.865],[.018,.832]);curve([.026,.795],[.070,.765]);curve([.098,.70],[.088,.50]);curve([.078,.26],[.112,-.02]);
 d.raw(out,'#05080F');
}
export type PlaceView={near:number;vx:number;vy:number;seed:number;w:number;h:number;/** Somebody stands on the way. */figure?:boolean;/** The night is over: a pale morning behind the landmark. */dawn?:boolean};
export function placeShapes(stage:StageId,o:PlaceView):readonly Shape[]{
 const m=MOTIF[stage],d=new Draw(o.w,o.h,m,o.vx,o.vy,o.near,dice(o.seed)),floor=(t:number)=>{d.at(t);return [d.p(-m.floor,F),d.p(m.floor,F)] as const;};
 const gold=(a:P,b:P,w:number,alpha:number)=>{d.out.push({points:[...a,...b],fill:'',alpha,line:w*d.unit,step:d.step});},mid=(a:P,b:P,t:number):P=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 d.at((m.from-1)/(STEPS-1));const s=d.s;d.s=o.h;
 if(o.dawn){d.light(0,-.05,1.1,'#8E9CC4',.42);d.light(0,.02,.55,'#E8B08A',.40);}
 d.light(0,-.02,.62,m.glow,.26);d.s=s;m.far(d);d.rot=0;
 for(let n=m.from;n<STEPS;n++){
  // One continuous floor: the strip between the last frame and this one, then the frame that stands on it.
  d.step=n+1;const t1=n/(STEPS-1),[a,b]=floor((n-1)/(STEPS-1)),[e,g]=floor(t1);d.raw([a,b,g,e],d.tone(m.ground,1.35));
  if(m.stairs){const c0=mid(a,e,.42),c1=mid(b,g,.42);d.raw([c0,c1,g,e],mixInk(BASE,'#05070C',.62));gold(c0,c1,.5+t1,.85-.4*t1);}
  gold(e,g,.5+.6*t1,(m.stairs?.35:.55)-.3*t1);gold(a,e,.5+.6*t1,.8-.3*t1);gold(b,g,.5+.6*t1,.8-.3*t1);
  d.at(t1);m.frame(d,n);if(o.figure&&n===11){d.at(t1);d.rot=0;figure(d);}
  if(n===STEPS-1)m.near?.(d);
 }
 return d.out;
}
type Inks={paper:string|CanvasPattern;gold:string|CanvasPattern};
/** Without a document (tests, a worker) the flat colours stand in for the two tiles. */
const inks=(x:C):Inks=>typeof document==='undefined'?{paper:BASE,gold:'#E0BC72'}:{paper:x.createPattern(tile('konshi'),'repeat')??BASE,gold:x.createPattern(tile('gold'),'repeat')??'#E0BC72'};
const trace=(x:C,p:readonly number[],close:boolean)=>{for(let i=0;i<p.length;i+=2)if(i)x.lineTo(p[i],p[i+1]);else x.moveTo(p[i],p[i+1]);if(close)x.closePath();};
const tint=(hue:string,o:number)=>{const [u,v,z]=rgb(hue);return `rgba(${u},${v},${z},${o})`;};
function lay(x:C,s:Shape,gold:Inks['gold']){
 if(s.glow){const [X,Y]=s.points,R=s.glow,g=x.createRadialGradient(X,Y,0,X,Y,R);g.addColorStop(0,tint(s.fill,s.alpha));g.addColorStop(.35,tint(s.fill,s.alpha*.28));g.addColorStop(1,tint(s.fill,0));x.fillStyle=g;x.fillRect(X-R,Y-R,R*2,R*2);return;}
 x.beginPath();trace(x,s.points,!s.line||!!s.closed);
 if(s.line){x.strokeStyle=gold;x.globalAlpha=s.alpha;x.lineWidth=s.line;x.lineJoin='round';x.stroke();x.globalAlpha=1;return;}
 if(s.hole)trace(x,s.hole,true);
 if(s.fade){const [a,b,c,d,hue,o]=s.fade,g=x.createLinearGradient(a,b,c,d);g.addColorStop(0,tint(s.fill,s.alpha));g.addColorStop(1,tint(hue,o));x.fillStyle=g;x.fill('evenodd');return;}
 x.globalAlpha=s.alpha;x.fillStyle=s.fill;x.fill('evenodd');x.globalAlpha=1;
}
/** Lays one step after the other; answers the last step laid. A step costs 1-3 ms at 1280 x 720, so the veil may paint while the world is built. */
export function placePainter(x:C,stage:StageId,o:PlaceView):(upTo:number)=>number{
 const shapes=placeShapes(stage,o),ink=inks(x);let at=-1,i=0;
 return upTo=>{while(at<Math.min(STEPS,upTo)){at++;if(at===0){x.fillStyle=ink.paper;x.fillRect(0,0,o.w,o.h);}while(i<shapes.length&&shapes[i].step===at)lay(x,shapes[i++],ink.gold);}return at;};
}
export function paintPlace(ctx:C,stage:StageId,o:PlaceView):void{placePainter(ctx,stage,o)(STEPS);}
// ------------------------------------------------------------------ paper, leaf and brush: everything painted once per page
const canvas=(w:number,h=w)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c;};
const TILES:{konshi?:HTMLCanvasElement;gold?:HTMLCanvasElement}={};
const tile=(k:'konshi'|'gold')=>TILES[k]??=k==='konshi'?konshi():goldInk(),goldTile=()=>tile('gold');
/** Seamless value noise, 0-1. */
function cloth(n:number,cell:number,r:()=>number){const g=Math.max(1,Math.round(n/cell)),grid=Float32Array.from({length:g*g},r),o=new Float32Array(n*n),e=(t:number)=>t*t*(3-2*t);
 for(let y=0;y<n;y++){const v=y/n*g,j=v|0,fy=e(v-j),j1=(j+1)%g;for(let x=0;x<n;x++){const u=x/n*g,i=u|0,fx=e(u-i),i1=(i+1)%g;o[y*n+x]=(grid[j*g+i]*(1-fx)+grid[j*g+i1]*fx)*(1-fy)+(grid[j1*g+i]*(1-fx)+grid[j1*g+i1]*fx)*fy;}}return o;}
/** Fibres that run over the edge of the tile and come back on the other side. */
function fibres(x:C,n:number,count:number,r:()=>number,ink:(v:number)=>string,long:number){for(let i=0;i<count;i++){const px=r()*n,py=r()*n,l=long*(.3+r()),a=r()*6.283,b=(r()-.5)*l*.5;x.strokeStyle=ink(r());x.lineWidth=.4+r()*.6;for(const ox of [-n,0,n])for(const oy of [-n,0,n]){if(px+ox<-60||px+ox>n+60||py+oy<-60||py+oy>n+60)continue;x.beginPath();x.moveTo(px+ox,py+oy);x.quadraticCurveTo(px+ox+Math.cos(a)*l*.5-Math.sin(a)*b,py+oy+Math.sin(a)*l*.5+Math.cos(a)*b,px+ox+Math.cos(a)*l,py+oy+Math.sin(a)*l);x.stroke();}}}
/** 紺紙 512: indigo-dyed paper, laid lines every 4 px, uneven dye of +-9 %. */
function konshi(n=512,seed=9){const r=dice(seed),c=canvas(n),x=c.getContext('2d')!,im=x.createImageData(n,n),d=im.data,a=cloth(n,170,r),b=cloth(n,26,r),k=cloth(n,5,r);
 for(let i=0,p=0;i<n*n;i++,p+=4){const v=.86+.18*a[i]+.09*b[i]+.07*k[i]+(r()-.5)*.08-((i/n|0)%4===0?.04:0);d[p]=12*v;d[p+1]=20*v;d[p+2]=36*v;d[p+3]=255;}x.putImageData(im,0,0);
 fibres(x,n,n*n/1100,r,v=>v<.6?`rgba(132,150,190,${.03+v*.07})`:`rgba(0,0,8,${.10+(v-.6)*.3})`,34);return c;}
/** 生成り 256: unbleached mulberry paper #DDD3BE, fibres kept, no stain and no darker corner. */
function washi(n=256,seed=2){const r=dice(seed),c=canvas(n),x=c.getContext('2d')!,im=x.createImageData(n,n),d=im.data,a=cloth(n,85,r),b=cloth(n,20,r),k=cloth(n,4,r);
 for(let i=0,p=0;i<n*n;i++,p+=4){const v=.955+.045*a[i]+.035*b[i]+.03*k[i]+(r()-.5)*.02;d[p]=221*v;d[p+1]=211*v;d[p+2]=190*v;d[p+3]=255;}x.putImageData(im,0,0);
 fibres(x,n,n*n/520,r,v=>v<.55?`rgba(255,251,238,${.12+v*.3})`:`rgba(112,88,54,${.05+(v-.55)*.2})`,30);return c;}
/** 金泥 256: the ink of every gold line. Pooled and thin places, no hue shift. */
function goldInk(n=256,seed=4){const r=dice(seed),c=canvas(n),x=c.getContext('2d')!,im=x.createImageData(n,n),d=im.data,a=cloth(n,64,r),b=cloth(n,3,r);for(let i=0,p=0;i<n*n;i++,p+=4){const v=.80+.26*a[i]+.08*b[i];d[p]=Math.min(255,224*v);d[p+1]=188*v;d[p+2]=114*v;d[p+3]=255*(.86+.14*b[i]);}x.putImageData(im,0,0);return c;}
/** 金箔: three leaves at most, joints 16 % lighter, tone .96-1.04, worn only outside the middle half. One per screen: the action. */
function leaf(w:number,h:number,seed=3){const r=dice(seed),c=canvas(w,h),x=c.getContext('2d')!,wide=w>h,n=3,L=wide?w:h;x.fillStyle='#C79F57';x.fillRect(0,0,w,h);let at=0;
 for(let i=0;i<n;i++){const end=i===n-1?L:L*((i+1)/n+(r()-.5)*.10),q=.97+r()*.06;x.fillStyle=`rgb(${Math.round(203*q)},${Math.round(163*q)},${Math.round(90*q)})`;if(wide)x.fillRect(at,0,end-at,h);else x.fillRect(0,at,w,end-at);if(i){x.fillStyle='rgba(255,232,170,.30)';if(wide)x.fillRect(at-1,0,3,h);else x.fillRect(0,at-1,w,3);}at=end;}
 const im=x.getImageData(0,0,c.width,c.height),d=im.data,m=256,a=cloth(m,46,r),b=cloth(m,4,r),W=c.width,H=c.height;for(let y=0;y<H;y++)for(let X=0;X<W;X++){const p=(y*W+X)*4,i=(y%m)*m+X%m,v=.965+.055*a[i]+.03*b[i];const e=Math.min(X,W-X,y,H-y)/Math.min(W,H),gap=e<.10&&b[i]*.6+a[i]*.55<.30;d[p]*=v;d[p+1]*=v;d[p+2]*=v;if(gap){d[p]=74;d[p+1]=60;d[p+2]=36;}}x.putImageData(im,0,0);return c;}
/** x, y, half width in a 100-unit box. */
type Stroke=readonly (readonly [number,number,number])[];
/** One stroke of a flat brush held at 45 degrees. Dry only in the last fifth. */
function stroke(x:C,pts:Stroke,k:number,r:()=>number,dry=.6){
 const at=(t:number)=>{const n=pts.length-1,i=Math.min(n-1,Math.floor(t*n)),f=t*n-i,p=(j:number)=>pts[Math.min(n,Math.max(0,j))],a=p(i-1),b=p(i),c=p(i+1),e=p(i+2);return [0,1,2].map(q=>{const v=.5*((2*b[q])+(c[q]-a[q])*f+(2*a[q]-5*b[q]+4*c[q]-e[q])*f*f+(3*b[q]-a[q]-3*c[q]+e[q])*f*f*f);return q===2?Math.max(.35,v):v;});};
 let len=0,last=at(0);for(let i=1;i<=24;i++){const q=at(i/24);len+=Math.hypot(q[0]-last[0],q[1]-last[1]);last=q;}const steps=Math.max(12,Math.ceil(len*k/Math.max(1,k*.22)));
 for(let i=0;i<=steps;i++){const [a,b,w]=at(i/steps);x.beginPath();x.ellipse((a+(r()-.5)*.22)*k,(b+(r()-.5)*.22)*k,w*k,w*k*.56,-.75,0,7);x.fill();}
 if(dry>0){x.save();x.globalCompositeOperation='destination-out';x.lineCap='round';const n=7;for(let j=0;j<n;j++){if(r()>dry)continue;const o=(j+.5)/n*2-1,from=.80+r()*.12;x.lineWidth=k*(.35+r()*.55);x.beginPath();for(let i=0;i<=8;i++){const t=from+(1-from)*i/8,q=at(t),s=at(Math.min(1,t+.02)),z=at(t-.02),dx=s[0]-z[0],dy=s[1]-z[1],l=Math.hypot(dx,dy)||1;const X=(q[0]-dy/l*q[2]*o*.8)*k,Y=(q[1]+dx/l*q[2]*o*.8)*k;if(i)x.lineTo(X,Y);else x.moveTo(X,Y);}x.stroke();}x.restore();}
}
/** 幽 nine strokes, 境 fourteen strokes, in writing order. */
const YU:readonly Stroke[]=[
 [[49.6,7,5.2],[50.6,16,4.6],[50.2,48,4.3],[50,79,4.6]],
 [[37.5,12.5,4.4],[33,20,3.6],[25,31.5,2.7],[27.2,34.4,2.7],[37,32.6,2.2]],[[43.5,27.5,4.6],[36,40,3.9],[22.6,57,2.9],[25,60.4,3.0],[41,55.6,2.3]],[[36.2,47.5,2.3],[40.4,55,3.6],[44,64.2,4.4]],
 [[70.5,12,4.4],[66,19.6,3.6],[58,31,2.7],[60.2,34,2.7],[70,32,2.2]],[[77.6,27,4.6],[70,39.6,3.9],[56.4,56.4,2.9],[58.8,60,3.0],[75.4,55,2.3]],[[70.2,47,2.3],[74.6,54.6,3.6],[78.4,63.6,4.4]],
 [[12.4,34,5.4],[13.6,44,4.5],[13.8,72,4.4],[14.8,82.6,4.4],[22,84.4,3.1],[52,82.8,2.9],[84,81.4,3.3]],[[87.6,30,5.6],[88.4,40,4.7],[88,72,4.6],[87.4,92,5.2]]];
const KYO:readonly Stroke[]=[
 [[4.4,38.6,3.4],[18,36.8,2.6],[34.6,34.4,3.6]],[[20,13.6,5.0],[20.8,24,4.4],[20.6,50,4.2],[20.6,73,4.2]],[[2.6,79.4,4.4],[16,74.8,3.4],[36.4,65.6,1.7]],
 [[66.4,2.6,2.8],[69.6,7,3.8],[71,12.4,4.4]],[[46.4,17.8,3.4],[66,16.2,2.6],[91.6,14.6,3.7]],[[55.4,21.2,2.6],[58.4,26,3.4],[60.2,31.6,3.8]],[[80.8,19.4,4.1],[77.6,25.4,3.2],[72.6,33.2,1.6]],[[38.6,37.8,3.8],[66,35.8,2.8],[98.6,33.8,4.2]],
 [[51,43.6,4.5],[52,54,3.8],[52.4,70.4,4.0]],[[52.6,44.8,2.8],[70,43.4,2.6],[84.4,42.4,3.8],[87,46,4.4],[86,58,3.9],[85.4,71,4.0]],[[55,56.8,2.2],[70,56,2.1],[83,55.2,2.2]],[[55,68.8,2.6],[70,68,2.4],[83,67.2,2.6]],
 [[61.8,70.4,4.4],[59.6,80,3.8],[52,89.4,3.0],[40.4,97.6,1.2]],[[74.6,69.6,4.6],[74.4,82,4.0],[75.6,91,4.0],[82,94.8,3.6],[92,94.2,3.6],[96.4,90.4,3.2],[97,81.6,1.1]]];
const write=(set:readonly Stroke[],size:number,ink:string|CanvasPattern,seed:number,dry:number)=>{const c=canvas(size*1.04,size*1.04),x=c.getContext('2d')!,r=dice(seed);x.translate(size*.02,size*.02);for(const s of set){const one=canvas(c.width,c.height),y=one.getContext('2d')!;y.translate(size*.02,size*.02);y.fillStyle=ink;stroke(y,s,size/100,r,dry);x.save();x.setTransform(1,0,0,1,0,0);x.drawImage(one,0,0);x.restore();}return c;};
/** 幽 over 境 in gold ink; the width is 1.04 of `size`, the height 2.14. */
export function brushName(size:number){const gap=size*1.10,c=canvas(size*1.04,size*1.04+gap),x=c.getContext('2d')!,g=x.createPattern(goldTile(),'repeat')!;[YU,KYO].forEach((s,i)=>x.drawImage(write(s,size,g,31+i,.55),0,i*gap));return c;}
/** 印. solid: ground inked (白文); else lines inked (朱文). One to four characters, right column first. */
export function seal(text:string,size:number,o:{solid?:boolean;round?:boolean;color?:string;seed?:number;font?:string}={}){
 const n=Math.round(size),c=canvas(n),x=c.getContext('2d')!,r=dice(o.seed??6),color=o.color??'#C23A26',font=o.font??"'Yukyo Mincho',serif",T=[...text],m=n*.04,edge=(i:number)=>{x.beginPath();if(o.round)x.arc(n/2,n/2,n/2-i,0,7);else{const j=()=>(r()-.5)*n*.012,q=n*.055;x.moveTo(i+q,i+j());x.lineTo(n-i-q,i+j());x.quadraticCurveTo(n-i,i,n-i+j(),i+q);x.lineTo(n-i+j(),n-i-q);x.quadraticCurveTo(n-i,n-i,n-i-q,n-i+j());x.lineTo(i+q,n-i+j());x.quadraticCurveTo(i,n-i,i+j(),n-i-q);x.lineTo(i+j(),i+q);x.quadraticCurveTo(i,i,i+q,i+j());}x.closePath();};
 const words=()=>{x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';const col=T.length>2?2:1,fs=T.length===1?n*(o.round?.60:.70):n*.40;x.font=`600 ${fs}px ${font}`;x.lineWidth=fs*.045;T.forEach((g,i)=>{const cx=n/2+(col===2?(i<2?1:-1)*n*.20:0),cy=T.length===1?n*.515:n*(i%2?.715:.305);x.save();x.translate(cx,cy);if(T.length===2)x.scale(1.45,1);x.fillText(g,0,0);x.strokeText(g,0,0);x.restore();});};
 x.fillStyle=x.strokeStyle=color;if(o.solid){edge(m);x.fill();x.globalCompositeOperation='destination-out';words();}else{x.lineWidth=n*.045;edge(m+n*.022);x.stroke();words();}
 x.globalCompositeOperation='source-over';const im=x.getImageData(0,0,n,n),d=im.data,t=256,a=cloth(t,Math.max(3,t*.02),r),b=cloth(t,40,r);for(let y=0;y<n;y++)for(let X=0;X<n;X++){const p=(y*n+X)*4,i=((y*t/n)|0)*t+((X*t/n)|0),q=a[i]*.62+b[i]*.45;d[p+3]*=q<.22?.12:q<.29?.65:.96;}x.putImageData(im,0,0);return c;}
let laid=false;
/** The papers of the style sheet, once per page and off the first frame. A `--tex-` name that is already set belongs to somebody else and stays. */
export function layPapers(root:HTMLElement=document.documentElement){
 if(laid)return;laid=true;
 const jobs:readonly (readonly [string,()=>HTMLCanvasElement])[]=[['konshi',()=>tile('konshi')],['leaf',()=>leaf(768,116)],['leaf-tall',()=>leaf(116,520,7)],['washi',()=>washi()]];
 for(const [name,make] of jobs)if(!root.style.getPropertyValue('--tex-'+name))make().toBlob(b=>{if(b)root.style.setProperty('--tex-'+name,`url(${URL.createObjectURL(b)})`);});
}
