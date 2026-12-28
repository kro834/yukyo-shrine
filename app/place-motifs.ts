import type {Draw,P} from './place-picture.ts';
import type {StageId} from './stage-profile.ts';
/** What a place shows: the shape of its way, its pigments, what stands at the end, what every step adds and what stands closest. */
export type Motif={/** The first frame that is drawn; the landmark stands one step behind it. */from:number;/** The far end leaves to the side and up or down, in heights. */bend:number;drop:number;s?:number;/** Half width of the floor. */floor:number;pig:string;ground:string;glow:string;
 /** The last frame that stands on a stair; what follows is level. */stairs?:number;/** Colour of what lies beside the way when it is water. */water?:string;
 /** Bands of gold dust, in shares of the picture: x, y, length, thickness. */mist:readonly (readonly [number,number,number,number])[];
 frame:(d:Draw,k:number)=>void;far:(d:Draw)=>void;near?:(d:Draw)=>void};
/** Floor level of a frame. */
export const F=.42;
const STEPS=18,BOTH=[-1,1] as const,LAMP='#F0B45A';
const box=(x0:number,y0:number,x1:number,y1:number):P[]=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
const lantern=(d:Draw,x:number,y:number,k=1,post=-.315)=>{d.light(x,y,.44*k,LAMP,.46);d.disc(x,y,.050*k,'#F2D08A',1.45);d.disc(x,y+.012*k,.030*k,'#FBE6B4',1.5);for(let i=-2;i<=2;i++){const q=.048*k*Math.sqrt(1-i*i/9.5);d.line([[x-q,y+i*.026*k],[x+q,y+i*.026*k]],.35,.5);}for(const q of BOTH)d.body(box(x-.022*k,y+q*.074*k-.007*k,x+.022*k,y+q*.074*k+.007*k),'#3A2418',1.4,.4);d.line([[x,y-.08*k],[x,post]],.4,.8);};
/** A gate: two leaning posts, the tie beam, the lintel with its curled ends. `up`: its height in units above the floor. */
const gate=(d:Draw,pig:string,wide:number,up:number,w=1)=>{const y=F-up,q=.055*wide/.6;for(const e of BOTH)d.body([[e*(wide-q),y+.14],[e*(wide+q*.8),y+.14],[e*(wide+q*2),F],[e*(wide-q*.2),F]],pig,1,w);d.body(box(-wide*1.16,y+.29*up/1.08,wide*1.16,y+.35*up/1.08),pig,1,w);d.body(box(-.05*wide/.6,y+.15,.05*wide/.6,y+.29*up/1.08),pig,.8,w*.6);d.body([[-wide*1.5,y],[-wide*.75,y+.045],[wide*.75,y+.045],[wide*1.5,y],[wide*1.4,y+.155],[-wide*1.4,y+.155]],pig,1.1,w*1.5);};
/** A tower that is not there: it hangs in the water with every window lit, and nothing stands above it. X, Y: where its foot meets the surface. */
function drowned(d:Draw,X:number,Y:number,H:number){
 const u=(a:number,b:number):P=>[X+a*H,Y+b*H],dark='#0A1220';d.glow(X,Y+H*.42,H*.62,'#E8A850',.17);
 for(let i=0;i<5;i++){const w=.150-i*.017,y=i*.158,b=y+.082,e=w*1.72;
  d.raw([u(-w,y),u(w,y),u(w,b),u(-w,b)],'#3A1A14');d.ink([u(-w,y),u(-w,b)],.8,.55);d.ink([u(w,y),u(w,b)],.8,.55);
  for(let j=-1;j<=1;j++)d.raw([u((j-.36)*w*.62,y+.016),u((j+.36)*w*.62,y+.016),u((j+.36)*w*.62,b-.012),u((j-.36)*w*.62,b-.012)],i===4?'#F6D08A':'#EDB865',.95-i*.05);
  const roof=[u(-w,b),u(-e,b+.006),u(-e*1.10,b+.030),u(-w*1.1,b+.044),u(-w*.80,y+.158),u(w*.80,y+.158),u(w*1.1,b+.044),u(e*1.10,b+.030),u(e,b+.006),u(w,b)];d.raw(roof,'#141C30');d.ink(roof,.9,.72);}
 const top=.79;d.ink([u(0,top),u(0,top+.20)],1.5,.8);for(let i=0;i<6;i++)d.ink([u(-.022+i*.002,top+.03+i*.021),u(.022-i*.002,top+.03+i*.021)],1,.7);
 // Water never keeps a picture still: it is cut into strips, wider apart where it lies deeper.
 for(let i=0;i<15;i++){const y=.035+i*.064+d.r()*.016,l=.10+d.r()*.19,x=(d.r()-.5)*.12;d.raw([u(x-l,y),u(x+l,y+.003),u(x+l*.8,y+.007+i*.0007),u(x-l*.9,y+.005)],dark,.86);}
}
/** Ripples that catch the light, thinner towards the horizon. */
const ripples=(d:Draw,y0:number,y1:number,n:number,alpha:number)=>{for(let i=0;i<n;i++){const u=d.r()**1.7,y=(y0+(y1-y0)*u)*d.h,l=(.02+.10*u)*(.5+d.r())*d.h,x=d.r()*d.w;d.ink([[x-l,y],[x-l*.2,y+(d.r()-.5)*1.6*d.unit],[x+l,y]],.4+.6*u,alpha*(.4+.6*d.r()));}};
/** A lit house along the water, seen from the side: dark roof, a row of paper doors, their light in the water. x in pixels, from the far end to the near one. */
function wing(d:Draw,x0:number,x1:number,Y:number,far:number,near:number,panes:number){
 const at=(u:number)=>x0+(x1-x0)*u,h=(u:number)=>far+(near-far)*u,q=(u:number,v:number):P=>[at(u),Y+h(u)*v];
 d.raw([q(0,-1),q(1,-1),q(1,.16),q(0,.16)],'#0B1120');
 for(let i=0;i<panes;i++){const a=(i+.08)/panes,b=(i+.92)/panes;if(d.r()<.24)continue;const lit=.62+d.r()*.38;d.raw([q(a,-.92),q(b,-.92),q(b,-.18),q(a,-.18)],'#DDA456',lit);d.ink([q((a+b)/2,-.92),q((a+b)/2,-.18)],.5,.5);d.ink([q(a,-.52),q(b,-.52)],.4,.4);d.raw([q(a,.30),q(b,.30),q(b,1.5),q(a,1.5)],'#DDA456',lit*.20,[0,Y+h(a)*.3,0,Y+h(a)*1.5,'#DDA456',0]);}
 const roof=[q(-.02,-1.02),q(1.02,-1.02),q(1,-1.92),q(0,-1.75)];d.raw(roof,'#18233A');d.ink([q(-.02,-1.02),q(1.02,-1.02)],1,.8);d.ink([q(0,-1.75),q(1,-1.92)],1.2,.85);d.ink([q(0,.16),q(1,.16)],.8,.6);
}
export const MOTIF:Record<StageId,Motif>={
 // A low bridge over black water, a gate that stands in it, and behind it the stair of a hundred red ones to a hall with its lamp still burning.
 shrine:{from:4,bend:.30,drop:-.30,floor:.34,pig:'#8A2E1E',ground:'#33241F',glow:'#E0A24E',stairs:10,water:'#070D1A',mist:[[-.03,.150,.24,.040],[.27,.115,.32,.034],[-.04,.40,.17,.030]],
  far:d=>{const Y=d.vy*d.h,X=d.vx*d.w,S=d.depth,hx=d.x;
   d.moon(X-.45*d.reach,Y-.315*S,.046*S);
   // The hill of the stair, two ridges deep.
   for(const [o,a,c] of [[0,.30,'#141E34'],[.06,.225,'#101829']] as const)d.raw([...Array.from({length:25},(_,i):P=>{const x=i/24*d.w,u=(x-hx-o*S)/S;return [x,Y-a*S*Math.exp(-u*u*3.2)-.016*S*Math.sin(u*9+o*40)-.05*S];}),[d.w,Y],[0,Y]],c);
   wing(d,X-.12*S,-.02*d.w,Y+.004*S,.026*S,.066*S,9);wing(d,X+.16*S,d.w*1.02,Y+.004*S,.026*S,.066*S,9);
   ripples(d,d.vy+.02,1,54,.30);const H=.56*Math.min(S,d.w);drowned(d,Math.max(.30*H,X-.45*d.reach),Y+.035*S,H);
   d.s=S*.085;d.light(0,.05,2.4,'#E8A850',.55);d.fill(box(-.34,-.06,.34,.42),'#F0C070',1.5);for(const x of [-.33,0,.33])d.body(box(x-.03,-.06,x+.03,.42),'#5A1E14',1.6,.5);d.body([[-.64,-.02],[-.44,-.10],[-.14,-.36],[0,-.46],[.14,-.36],[.44,-.10],[.64,-.02],[.60,.03],[0,-.01],[-.60,.03]],'#43301F',2,1.4);},
  frame:(d,k)=>{const p='#9A3220';
   if(k<=10){gate(d,p,.50,.98);if(k===6||k===8||k===10)lantern(d,k===8?.30:-.30,-.10,.9,-.23);return;}
   if(k===11){d.light(0,-.35,1.1,'#E0A24E',.16);gate(d,'#7E2417',.78,1.52,1.5);const rope:P[]=Array.from({length:13},(_,i)=>{const u=i/6-1;return [u*.72,-.60+.10*(1-u*u)];});d.line(rope,2.6,.95);d.line(rope.map(([a,b]):P=>[a,b+.018]),1.2,.7);for(const x of [-.36,0,.36]){const y=-.50-.10*(x/.72)**2;d.body([[x-.022,y],[x+.022,y],[x+.010,y+.045],[x+.036,y+.045],[x+.018,y+.105],[x-.026,y+.10],[x-.006,y+.055],[x-.030,y+.055]],'#E4D8BC',1.15,.3);}return;}
   // The bridge: boards, a red rail, posts with gilt onions on them.
   for(const u of [-.17,0,.17])d.line([[u,F-.05/d.s*d.unit],[u,F]],.4,.3);
   if(k%2===0&&k<15)for(const q of BOTH){d.body(box(q*.385-.026,.06,q*.385+.026,F+.05),p,1.2,.9);d.body([[q*.385-.030,.062],[q*.385-.036,.030],[q*.385-.012,.004],[q*.385,-.026],[q*.385+.012,.004],[q*.385+.036,.030],[q*.385+.030,.062]],'#C99A48',1.15,.8);}},
  near:d=>{for(const q of BOTH)for(const [y,w] of [[.115,.030],[.255,.016]] as const)d.beam(11,14,q*.385,y,w,'#9A3220');}},
 // A shaft that goes down past black water to the winding wheel. Under the surface somebody still has his lamp on.
 abyss:{from:6,bend:-.30,drop:.34,floor:.62,pig:'#24606A',ground:'#0F2830',glow:'#5FA9A8',mist:[[.02,.10,.26,.036],[.24,.055,.22,.030]],
  far:d=>{d.s=d.depth*.17;d.light(0,-.1,1.6,'#7FB6B0',.46);const c=.24;d.body([[-.34,.42],[-.04,-.30],[.04,-.30],[.34,.42],[.27,.42],[0,-.20],[-.27,.42]],'#24606A',1.4,.9);d.line(Array.from({length:25},(_,i)=>[Math.cos(i/24*6.283)*c,-.30+Math.sin(i/24*6.283)*c] as P),1.5);for(let i=0;i<6;i++){const a=i/6*3.1416+.2;d.line([[Math.cos(a)*c,-.30+Math.sin(a)*c],[-Math.cos(a)*c,-.30-Math.sin(a)*c]],.7,.8);}d.light(.02,.36,.34,'#F2A55C',.75);d.disc(.02,.36,.018,'#FFC27A');},
  frame:(d,k)=>{const o:P[]=[],i:P[]=[];for(let a=0;a<15;a++){const t=a/15*6.283,q=.60+d.r()*.18;o.push([Math.cos(t)*q*1.35,Math.sin(t)*q*1.05]);i.push([Math.cos(t)*q*1.0,Math.min(F,Math.sin(t)*q*.78)]);}d.body(o,'#24606A',.62,1,i);
   // The seams of the rock run over its edge into the dark.
   for(let n=0;n<5;n++){const a=(n*3+1)%15,p=i[a],q=o[a];d.line([[p[0]+(q[0]-p[0])*.12,p[1]+(q[1]-p[1])*.12],[p[0]+(q[0]-p[0])*.5+.02,p[1]+(q[1]-p[1])*.44],[p[0]+(q[0]-p[0])*.86,p[1]+(q[1]-p[1])*.9]],.45,.34);}
   for(let n=0;n<5;n++){const x=(d.r()-.5)*1.1,y=F-.02-d.r()*.05;d.line([[x,y],[x+.10+d.r()*.2,y]],.5,.45);}if(k===8||k===13)lantern(d,k===8?-.40:.42,-.06,.8,-.34);},
  near:d=>{const S=d.depth*.17,X=d.vx*d.w-.02*d.reach,Y=d.vy*d.h+.335*S/.17,u=(a:number,b:number):P=>[X+a*S,Y+b*S];d.glow(X+.1*S,Y+.16*S,1.7*S,'#E8B868',.30);d.raw([u(-.62,.02),u(.62,.02),u(.58,.44),u(-.58,.44)],'#1B3A3E',.95);d.raw([u(-.10,.10),u(.40,.10),u(.40,.38),u(-.10,.38)],'#F4CE86');for(const a of [.066,.234])d.raw([u(a-.008,.10),u(a+.008,.10),u(a+.008,.38),u(a-.008,.38)],'#1B3A3E');d.raw([u(-.10,.23),u(.40,.23),u(.40,.246),u(-.10,.246)],'#1B3A3E');const roof=[u(-.86,.06),u(-.46,-.34),u(.46,-.34),u(.86,.06),u(.70,.09),u(-.70,.09)];d.raw(roof,'#12282E');d.ink([...roof,roof[0]],1,.62);for(let i=-3;i<=3;i++)d.ink([u(i*.13,-.34),u(i*.22,.06)],.5,.34);
   for(let i=0;i<13;i++){const y=-.40+i*.075,l=.3+d.r()*.7,x=(d.r()-.5)*1.1;d.raw([u(x-l,y),u(x+l,y+.006),u(x+l*.8,y+.026),u(x-l*.9,y+.018)],'#0F2830',.80);d.ink([u(x-l*.8,y),u(x+l*.5,y)],.5,.30);}}},
 // A field path under the moon: a row of small stone figures, a fire tower with its bell, the wires of a line nobody keeps.
 outer:{from:1,bend:-.34,drop:.02,floor:.44,pig:'#2F4260',ground:'#17233A',glow:'#8FA6C4',mist:[[.02,.10,.30,.042],[.20,.155,.36,.030],[-.06,.47,.22,.026]],
  far:d=>{d.s=d.depth*.20;const [mx,my]=d.p(.62,-1.05);d.moon(mx,my,.34*d.s);d.fill([[-9,.30],[-6,.12],[-4.2,.22],[-2.6,.02],[-1.1,.24],[.8,.10],[2.4,.26],[4.2,.05],[7,.22],[9,.12],[9,.42],[-9,.42]],'#22324C',1.5);d.fill([[-9,.36],[-5,.30],[-3,.34],[-1,.28],[1.4,.35],[4,.26],[7,.34],[9,.30],[9,.44],[-9,.44]],'#2B3E5C',1.4);d.s*=.86;gate(d,'#93301F',.30,.86,.8);},
  frame:(d,k)=>{for(let n=0;n<6;n++){const q=d.r()<.5?-1:1,x=q*(.50+d.r()*.9),l=.07+d.r()*.15;d.line([[x,F],[x+q*l*.22,F-l*.7],[x+q*l*.75,F-l]],.55,.75);d.line([[x+q*.02,F],[x-q*l*.1,F-l*.8]],.45,.55);}
   if(k%3===2){d.body(box(.78,-1.02,.825,F),'#3A3226',1.3);d.body(box(.60,-.90,1.00,-.875),'#3A3226',1.3,.6);d.body(box(.65,-.78,.95,-.76),'#3A3226',1.3,.5);}
   if(k===6)tower(d,-1.55,2.35);
   if(k>5&&k<16&&k%2===0){const x=-.56,bib=k===12;d.body([[x-.080,F],[x-.078,.33],[x-.066,.255],[x-.040,.215],[x+.040,.215],[x+.066,.255],[x+.078,.33],[x+.080,F]],'#7A828C',.92,.7);d.line([[x-.030,.34],[x,.315],[x+.030,.34],[x+.022,F]],.4,.5);d.disc(x,.165,.052,d.tone('#8C949E',1),1.05);d.line(Array.from({length:13},(_,i):P=>[x+Math.cos(i/12*6.283)*.052,.165+Math.sin(i/12*6.283)*.055]),.7,.8);if(k>8)for(const q of BOTH)d.line([[x+q*.032,.168],[x+q*.021,.173],[x+q*.010,.168]],.45,.7);d.body([[x-.052,.205],[x+.052,.205],[x+.038,.285],[x,.30],[x-.038,.285]],bib?'#C23A26':'#5A3430',bib?1.25:.8,.4);}
   if(k%2===1)d.body(box(.50-.014,.20,.50+.014,F),'#3A3226',1.2,.5);},
  near:d=>{for(const u of [.61,.67,.93,.99])d.along(40,u,u<.64||u>.96?-.90:-.78,.8,.45);}},
 // The only one that stands straight: a nave has an axis. Organ pipes, a curtain that never fell, a hundred and twenty seats.
 orchestra:{from:6,bend:0,drop:-.06,floor:.60,pig:'#5A2234',ground:'#241A2C',glow:'#C08A4C',mist:[],
  far:d=>{d.s=Math.min(d.h*.165,d.s*1.46);d.light(0,-.1,1.7,'#D8A860',.50);d.fill(box(-.42,-.62,.42,.42),'#1A1420',1.6);for(let i=0;i<13;i++){const u=(i-6)/6,x=u*.36,top=-.20-.36*(1-Math.abs(Math.abs(u)-.5)*1.6);d.body([[x-.022,.12],[x-.022,top],[x,top-.03],[x+.022,top],[x+.022,.12],[x,.20]],'#C89C52',1.05,.5);}d.body(box(-.40,.20,.40,.42),'#3A2418',1.6,.8);for(const q of BOTH){d.body([[q*.62,-.70],[q*.36,-.70],[q*.40,-.20],[q*.52,.05],[q*.50,.42],[q*.62,.42]],'#A02A34',1.6,.9);for(let i=1;i<4;i++)d.line([[q*(.40+i*.055),-.70],[q*(.45+i*.045),-.10],[q*(.52+i*.025),.42]],.5,.6);}},
  frame:(d,k)=>{const arch=(w:number,b:number,top:number)=>{const o:P[]=[[-w,F]];for(let i=0;i<=10;i++){const t=i/10;o.push([-w+w*(1-Math.cos(t*1.15))/(1-Math.cos(1.15)),-b-(top-b)*Math.sin(t*1.15)/Math.sin(1.15)]);}for(let i=9;i>=0;i--){const q=o[1+i];o.push([-q[0],q[1]]);}o.push([w,F]);return o;};d.body(arch(.80,.12,1.04),'#5A2234',.62,1,arch(.64,.10,.86));d.line(arch(.72,.11,.95),.5,.6);
   for(const q of BOTH)d.body(box(q*.72-.105,-.14,q*.72+.105,-.09),'#8A5A34',.9,.7);
   // Folded seats, three to a side; one alone is down, as if somebody had just got up.
   if(k%2===0)for(const q of BOTH)for(let j=0;j<3;j++){const x=q*(.235+j*.125),down=k===12&&q<0&&j===0;d.body([[x-.052,F],[x-.052,.17],[x-.036,.125],[x,.11],[x+.036,.125],[x+.052,.17],[x+.052,F]],down?'#8E2A30':'#6A2232',down?1.3:1.02,.7);if(down){d.body([[x-.062,.30],[x+.062,.30],[x+.078,.345],[x-.078,.345]],'#B04038',1.3,.8);d.light(x,.22,.22,'#F0C878',.34);}else d.line([[x-.036,.215],[x+.036,.215]],.4,.5);}
   if(k===7||k===12)for(const q of BOTH)lantern(d,q*.50,-.30,.7,-.62);}},
 // The big top leans away to a carousel that has stopped; beside it the tower of the long slide.
 circus:{from:3,bend:.32,drop:-.02,floor:.56,pig:'#8A2E22',ground:'#2C2024',glow:'#E8B45C',mist:[],
  far:d=>{const [X,Y]=[d.x,d.y-d.h*.24];d.rays(X,Y,'#8A2E22');
   d.s=d.depth*.27;helter(d,-1.12);d.light(0,-.05,1.3,'#F0C070',.46);d.disc(0,.38,.52,d.dim('#7A4A28',.8),.13);d.body([[-.52,.36],[-.52,.42],[.52,.42],[.52,.36]],'#7A3A22',1.5,.7);for(const x of [-.42,-.24,0,.24,.42]){d.line([[x,-.16],[x,.36]],1,.95);}for(const [x,y] of [[-.33,.14],[-.12,.20],[.13,.12],[.33,.19]] as P[]){d.body([[x-.07,y],[x-.02,y-.03],[x+.03,y-.02],[x+.05,y-.10],[x+.09,y-.08],[x+.07,y+.02],[x+.05,y+.10],[x+.03,y+.05],[x-.04,y+.05],[x-.06,y+.10]],'#C9B48A',1.2,.4);}d.body([[-.58,-.16],[0,-.50],[.58,-.16]],'#A03424',1.7,1.1);for(let i=0;i<9;i+=2)d.fill([[-.58+i*.129,-.16],[Math.min(.58,-.58+(i+1)*.129),-.16],[0,-.50]],'#D8C49A',1.15);for(let i=0;i<9;i++){d.line([[-.58+i*.129,-.16],[-.515+i*.129,-.10],[-.451+i*.129,-.16]],.8,.9);}d.line([[0,-.50],[0,-.60]],1);d.body([[0,-.60],[.12,-.57],[0,-.54]],'#C23A26',1.6,.4);},
  frame:(d,k)=>{const pole=(x:number)=>{d.body(box(x-.02,-.80,x+.02,F),'#7A2C22',1.05);for(let i=0;i<7;i++){const y=-.74+i*.165;d.fill([[x-.02,y+.05],[x+.02,y],[x+.02,y+.075],[x-.02,y+.125]],'#C8B48C',.9);}};pole(-.70);if(k>9||k<4)pole(.70);const g:P[]=Array.from({length:15},(_,i)=>{const u=i/14*2-1;return [u*.70,-.44-.36*u*u];});d.line(g,.6,.8);if(k>2)for(const q of g){d.disc(q[0],q[1],.0085,'#FFE2A0');if(k%3===0)d.light(q[0],q[1],.055,'#FFD682',.26);}}},
 // 橋掛り: the bridge crosses the page. Behind its five-coloured curtain nobody waits.
 error:{from:3,bend:-.52,drop:-.05,floor:.40,pig:'#6A2A1C',ground:'#30241E',glow:'#D8B070',mist:[[.03,.085,.30,.040],[.24,.045,.26,.028],[-.05,.60,.16,.028]],
  far:d=>{d.s=d.depth*.25;d.light(0,.05,1.2,'#E0B878',.38);const hue=['#4E6A4A','#C9A048','#A03428','#D8CCB0','#4A3A66'];for(let i=0;i<5;i++)d.body(box(-.25+i*.10,-.30,-.15+i*.10,.42),hue[i],1.05,.4);d.body(box(-.31,-.36,-.25,.42),'#3A2418',1.6);d.body(box(.25,-.36,.31,.42),'#3A2418',1.6);d.body([[-.44,-.44],[.44,-.44],[.40,-.34],[-.40,-.34]],'#3A2418',1.8,1.3);},
  frame:(d,k)=>{const p='#7A422A';for(const q of BOTH)d.body(box(q*.40-.016,k%3===1?-.62:.12,q*.40+.016,F),p,1.05,.8);if(k%3===1){d.body([[-.56,-.70],[.56,-.70],[.50,-.61],[-.50,-.61]],p,1.1,1.3);d.body(box(-.46,-.56,.46,-.53),p,.9,.6);}
   if(k===5||k===9||k===13)pine(d,.62);
   if(k===7||k===10||k===13){const x=-.40,y=-.22;d.light(x,y,.22,'#F0DCB0',.18);d.disc(x,y,.040,d.tone('#E4D8BC',1.25),1.35);for(const q of BOTH)d.raw([[x+q*.008,y-.013],[x+q*.026,y-.018],[x+q*.026,y-.012],[x+q*.008,y-.007]].map(b=>d.p(b[0],b[1])),'#1A1208');d.raw(box(x-.008,y+.024,x+.008,y+.031).map(b=>d.p(b[0],b[1])),'#A8301E');}},
  near:d=>{for(const q of BOTH)for(const y of [.14,.22])d.along(40,q*.40,y,y<.2?1.6:.8,.8);}},
 // One corridor turns on itself; where its wall is missing a house hangs from the sky, its lamp burning upwards.
 parallel:{from:4,bend:-.22,drop:-.10,floor:.42,pig:'#4A4488',ground:'#1E1E3A',glow:'#B8C4E4',mist:[],
  far:d=>{d.rot=(STEPS-1-4)*.085;d.s=d.depth*.13;d.light(0,0,2.2,'#C8D4F0',.5);d.fill(box(-.20,-.34,.20,.42),'#E6ECF6',1.45);d.line(box(-.20,-.34,.20,.42),1.2,1,true);},
  frame:(d,k)=>{const turn=(i:number)=>{d.at(i/(STEPS-1));d.rot=(STEPS-1-i)*.085;return d;};
   if(k===13){const a=turn(9).p(.45,-.57),b=turn(9).p(.45,F),e=turn(13).p(.52,F),g=turn(13).p(.52,-.62);d.raw([a,g,e,b],'#8E9CCB',1,[a[0],a[1],e[0],e[1],'#1B2048',1]);
    // Its floor is above. Everything on it stands, only the reader does not.
    const X=a[0]+(g[0]-a[0])*.40,Y=(a[1]+b[1]+e[1]+g[1])/4,S=(g[0]-a[0])*.82,u=(m:number,n:number):P=>[X+m*S,Y+n*S];d.glow(...u(0,-.05),.9*S,'#F0D090',.34);d.raw([u(-.34,-.34),u(.34,-.42),u(.34,-.02),u(-.34,-.02)],'#262A56');d.raw([u(-.12,-.29),u(.18,-.32),u(.18,-.09),u(-.12,-.09)],'#F6D896');for(const m of [-.02,.08])d.raw([u(m-.007,-.32),u(m+.007,-.32),u(m+.007,-.09),u(m-.007,-.09)],'#262A56');const roof=[u(-.48,-.03),u(.48,-.03),u(.24,.26),u(-.24,.26)];d.raw(roof,'#1A1D42');d.ink([...roof,roof[0]],1.2,.9);for(let i=-2;i<=2;i++)d.ink([u(i*.09,.26),u(i*.17,-.03)],.5,.5);d.ink([u(-.44,-.35),u(.44,-.445)],1.4,.9);d.ink([u(.02,.26),u(.02,.46)],.7,.8);d.raw(Array.from({length:10},(_,i)=>u(.02+Math.cos(i*.628)*.018,.475+Math.sin(i*.628)*.018)),'#F6D896');}
   turn(k);d.body(box(-.54,-.66,.54,F),'#4A4488',.72,1,box(-.43,-.55,.43,F));if(k!==13&&k%2)for(const q of BOTH)d.line([[q*.485,-.55],[q*.485,F]],.4,.35);d.rot=0;}},
 // The mine railway on its trestle, over fog, into the mountain; a small hall clings to the cliff above it.
 mountain:{from:1,bend:.10,drop:-.07,s:.30,floor:.30,pig:'#4C4A3A',ground:'#23262C',glow:'#A8B4BE',mist:[[-.03,.12,.30,.040],[.16,.175,.34,.028]],
  far:d=>{d.s=d.depth*.22;const X=d.x,Y=d.y;d.x=d.w*.5;for(const [a,o] of [[0,.55],[1,.85]] as const){const pts:P[]=[[-9,5]];for(let i=0;i<=26;i++){const u=-6+i*.46;pts.push([u,-.75+a*.42-1.15*Math.exp(-((u-(X-d.x)/d.s-(a?0:.9))**2)*(a?.9:.35))+Math.sin(i*2.3+a*4)*.13]);}pts.push([9,5]);d.fill(pts,a?'#31404F':'#1E2A3C',o*2);d.line(pts,.7,.7);}d.x=X;d.y=Y;cliff(d,-1.02,-.62);d.light(0,.2,1.1,'#F0C070',.24);d.body([[-.26,.42],[-.26,.02],[-.18,-.16],[0,-.24],[.18,-.16],[.26,.02],[.26,.42]],'#05070C',2.2,1.4);d.line([[-.33,.42],[-.33,-.02],[-.22,-.24],[0,-.33],[.22,-.24],[.33,-.02],[.33,.42]],.8);},
  frame:(d,k)=>{const p='#6A5238';d.body(box(-.36,F-.012,.36,F+.02),p,1.1,.5);if(k%2){for(const q of BOTH)d.body([[q*.27,F],[q*.31,F],[q*.52,1.3],[q*.46,1.3]],p,.9,.6);d.line([[-.29,F+.06],[.44,1.0]],.6,.7);d.line([[.29,F+.06],[-.44,1.0]],.6,.7);}if(k===6||k===10||k===14){const q=k===10?-1:1;d.body(box(q*.44-.012,-.34,q*.44+.012,F+.02),p,1.2,.6);d.line([[q*.44,-.34],[q*.32,-.34]],.8);lantern(d,q*.32,-.22,.75,-.34);}},
  near:d=>{for(const u of [-.20,.20])for(const o of [0,.018])d.along(60,u+o,F-.012,o?.8:1.7,o?.55:1);d.raw(box(0,d.h*.68,d.w,d.h),'#98A8B8',0,[0,d.h*.68,0,d.h,'#98A8B8',.42]);}},
 // The lift stands open on a floor that is not on its panel.
 ultrareal:{from:4,bend:-.16,drop:0,floor:.56,pig:'#5A4628',ground:'#421C22',glow:'#E8C88A',mist:[],
  far:d=>{/* The end wall closes the corridor: it goes by the frame before it, not by the page. */d.s=Math.min(d.h*.115,d.s*1.55);d.light(0,0,1.8,'#E8C88A',.32);d.fill(box(-.46,-.50,.46,.42),'#2A2420',1.8);d.body(box(-.24,-.30,.24,.42),'#8A7044',1.5,.8);d.fill(box(-.17,-.24,.17,.42),'#F2DCA4',1.5);d.line([[0,-.24],[0,.42]],.5,.5);d.body(box(-.10,-.43,.10,-.35),'#0A0D14',1.6,.6);d.disc(0,-.39,.022,'#E8573C');},
  frame:(d,k)=>{d.body(box(-.68,-.54,.68,F),'#6A5230',.70,1,box(-.57,-.54,.57,F));d.line([[-.57,-.44],[.57,-.44]],.4,.35);if(k%3===1){const door=(q:number)=>{d.body([[q*.665,-.26],[q*.585,-.22],[q*.585,F],[q*.665,F]],'#8A6436',1,.7);d.line([[q*.655,-.18],[q*.597,-.15],[q*.597,.06],[q*.655,.06]],.4,.6,true);d.disc(q*.596,.13,.009,'#E8C88A');};door(-1);if(k!==13&&k!==10)door(1);}
   if(k===12){d.light(.66,-.02,.85,'#FFE0A0',.55);d.fill([[.57,-.32],[.80,-.40],[.80,.50],[.57,F]],'#F2D79C',1.18);d.line([[.57,-.32],[.80,-.40],[.80,.50],[.57,F]],1.2,1,true);d.body([[.57,-.32],[.615,-.335],[.615,.436],[.57,F]],'#8A7448',1.4,.8);d.body([[.755,-.385],[.80,-.40],[.80,.50],[.755,.485]],'#8A7448',1.4,.8);d.raw(([[.57,F],[.74,.47],[.10,.52],[-.30,.45]] as P[]).map(b=>d.p(b[0],b[1])),'#FFE0A0',.18);}
   if(k%2===0){d.disc(0,-.525,.05,'#F6DFA8',.2);if(k>4)d.light(0,-.52,.34,'#FFD890',.24);}for(const u of [-.40,-.24,-.08,.08,.24,.40]){d.line([[u-.06,F],[u,F+.022],[u+.06,F],[u,F-.022]],.5,.5,true);}}}};
/** 火の見: an open ladder of two poles, a small roof, the bell that hangs there and a lamp. */
function tower(d:Draw,x:number,H:number){
 const p='#4A3A28',top=F-H,w=(y:number)=>.13+(y-top)*.055;for(const q of BOTH)d.body([[x+q*w(top)-.018,top],[x+q*w(top)+.018,top],[x+q*w(F)+.022,F],[x+q*w(F)-.022,F]],p,1.5,.9);
 for(let i=1;i<11;i++){const y=top+i*H/11;d.line([[x-w(y),y],[x+w(y),y]],.8,.8);if(i<10&&i%3===1){const z=y+H/11*2.4;d.line([[x-w(y),y],[x+w(z),z]],.5,.55);d.line([[x+w(y),y],[x-w(z),z]],.5,.55);}}
 d.light(x,top+.13,.75,LAMP,.42);d.disc(x+.07,top+.20,.035,'#F6D898',1.3);d.body([[x-.055,top+.06],[x+.02,top+.06],[x+.035,top+.20],[x-.07,top+.20]],'#8A6A34',1.6,.8);d.body(box(x-.21,top+.30,x+.21,top+.335),p,1.7,.7);d.body([[x-.34,top+.03],[x-.10,top-.13],[x+.10,top-.13],[x+.34,top+.03],[x+.28,top+.055],[x-.28,top+.055]],'#22304A',2,1.2);
}
/** すべり塔: red and white, the slide goes round it three times. */
function helter(d:Draw,x:number){
 const top=-1.02,w=(y:number)=>.095+(y-top)*.075;d.light(x,top+.02,.55,'#F0C070',.40);d.body([[x-w(top),top],[x+w(top),top],[x+w(F),F],[x-w(F),F]],'#C8B48C',.95,.9);
 for(let i=0;i<5;i++){const a=top+.10+i*.27,b=a+.13,z=.11;d.fill([[x-w(a),a+z],[x+w(a),a-z*.3],[x+w(b),b-z*.3],[x-w(b),b+z]],'#A03424',1.5);const y=a+.17;d.body([[x-w(y)-.05,y+.12],[x+w(y)+.06,y-.03],[x+w(y)+.06,y+.015],[x-w(y)-.05,y+.165]],'#5A2A1C',1.5,.7);}
 d.fill(box(x-.045,top+.02,x+.045,top+.12),'#F6D898',1.6);d.body([[x-.17,top],[x,top-.22],[x+.17,top]],'#A03424',1.7,1);d.line([[x,top-.22],[x,top-.31]],1);d.body([[x,top-.31],[x+.10,top-.285],[x,top-.26]],'#D8C49A',1.5,.4);
}
/** 投入堂: a hall thrown into the cliff; its posts are of every length. */
function cliff(d:Draw,x:number,y:number){
 d.light(x,y,.62,LAMP,.34);const rock:P[]=[[x-.62,y+.62],[x-.40,y+.20],[x-.34,y-.34],[x-.05,y-.46],[x+.30,y-.36],[x+.30,y-.12],[x-.20,y-.08],[x-.22,y+.24],[x+.16,y+.38],[x+.42,y+.62]];d.fill(rock,'#3A4754',1.7);d.line(rock,.7,.6);
 for(const [a,l] of [[-.16,.10],[-.06,.20],[.06,.27],[.17,.31],[.26,.36]] as const)d.body(box(x+a-.012,y+.10,x+a+.012,y+.13+l),'#6A5238',1.7,.5);d.line([[x-.06,y+.20],[x+.26,y+.27]],.5,.7);
 d.body(box(x-.21,y+.075,x+.31,y+.11),'#6A5238',1.9,.7);d.fill(box(x-.13,y-.06,x+.22,y+.075),'#F0C478',1.5);for(const a of [-.13,-.01,.11,.22])d.body(box(x+a-.011,y-.07,x+a+.011,y+.075),'#5A1E14',1.8,.3);d.body([[x-.30,y-.04],[x-.13,y-.155],[x+.21,y-.155],[x+.40,y-.04],[x+.32,y-.015],[x-.22,y-.015]],'#26303E',2.1,1.1);
}
/** A pine as the stage paints it: a leaning stem and clouds of needles. */
function pine(d:Draw,x:number){
 d.body([[x-.016,F+.02],[x-.030,.24],[x+.004,.06],[x-.004,-.10],[x+.016,-.10],[x+.026,.06],[x-.006,.24],[x+.018,F+.02]],'#5A3A24',1.2,.5);for(const [a,b,q] of [[.02,.13,.14],[-.07,.01,.12],[.05,-.09,.105],[-.01,-.19,.075]] as const){d.body([[x+a-q,b],[x+a-q*.72,b-.045],[x+a-q*.3,b-.052],[x+a,b-.080],[x+a+q*.34,b-.055],[x+a+q*.74,b-.045],[x+a+q,b],[x+a+q*.4,b+.022],[x+a-q*.4,b+.022]],'#46684A',1.15,.6);for(const e of [-.5,0,.5])d.line([[x+a+e*q,b+.010],[x+a+e*q*1.15,b-.036]],.4,.55);}
}
