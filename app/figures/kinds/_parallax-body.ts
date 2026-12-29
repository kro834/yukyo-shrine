import type * as THREE from 'three';
import {handOver,mix,noise,smooth,type Layer,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {HOLE} from '../palette.ts';

/** One ink per half. What tells coat from skin from hair is only how it shines. */
const DARK='#1f1e1f',PALE='#a79f8e';
const print=(rough:number,more:Partial<Stuff>={})=>({dark:{color:DARK,rough,mottle:.3,...more} as Stuff,pale:{color:PALE,rough,mottle:.16,...more} as Stuff});
export type Ink=ReturnType<typeof print>;
/** The pale cloth carries less weave: in a light ink the creases of a full one are drawn like contour lines. */
export const COAT={dark:print(.95,{weave:1}).dark,pale:print(.95,{weave:.6}).pale},SKIN=print(.60,{grain:.16,mottle:.34}),HAIR=print(.45,{grain:.45,mottle:.1}),SHOE=print(.40),HORN=print(.38);
/** One half of the man: `d` 1 is his left. Only one of the two pages took the pale ink, and only on its front. */
export type Page={s:Sculpt;d:1|-1;k:'L'|'R';pale:boolean;few:boolean;/** The other print of the same man: collar up, no shoes. */bare:boolean};
/** Lines through a table of heights that never overshoot, so that a waist stays a waist. */
export const through=(keys:readonly (readonly [number,number])[])=>{
 const n=keys.length,slope=(k:number)=>(keys[k+1][1]-keys[k][1])/(keys[k+1][0]-keys[k][0]),lean=keys.map((_,k)=>{if(k===0)return slope(0);if(k===n-1)return slope(n-2);const a=slope(k-1),b=slope(k);return a*b<=0?0:2*a*b/(a+b);});
 return (x:number)=>{if(x<=keys[0][0])return keys[0][1];if(x>=keys[n-1][0])return keys[n-1][1];let i=0;while(x>keys[i+1][0])i++;const h=keys[i+1][0]-keys[i][0],t=(x-keys[i][0])/h,t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*keys[i][1]+(t3-2*t2+t)*h*lean[i]+(3*t2-2*t3)*keys[i+1][1]+(t3-t2)*h*lean[i+1];};
};
type Knot=(i:number,j:number)=>Vec;
/** A net addressed by the numbers of its lines, so that the cut can use the very edge of the surface it closes. Rows run upwards. */
export const web=(g:Page,nu:number,nv:number,at:Knot,o:{ink:Ink|Stuff;bind:string|((i:number,j:number,p:THREE.Vector3)=>string|readonly (readonly [string,number])[]);print?:(i:number,j:number)=>number;shade?:(i:number,j:number)=>number;hole?:(i:number,j:number)=>number;closed?:boolean;turn?:boolean;occlusion?:number})=>{
 const i=(u:number)=>Math.round(u*nu),j=(v:number)=>Math.round(v*nv),b=o.bind,ink='dark' in o.ink?o.ink:null,over:Layer[]=[];
 if(ink&&g.pale&&o.print)over.push([ink.pale,(_p,u,v)=>o.print!(i(u),j(v))]);if(o.hole)over.push([HOLE,(_p,u,v)=>o.hole!(i(u),j(v))]);
 g.s.net({nu,nv,exact:true,closed:o.closed,flip:(g.d>0)!==!!o.turn,stuff:ink?ink.dark:o.ink as Stuff,occlusion:o.occlusion,bind:typeof b==='string'?b:(p,u,v)=>b(i(u),j(v),p),shade:o.shade&&((_p,u,v)=>o.shade!(i(u),j(v))),
  blend:over,
  at:(u,v,out)=>{const [x,y,z]=at(i(u),j(v));out.set(x*g.d,y,z);}});
};
/** The saw cut: plane, black, moving with the cloth on either side of it, and on the page that took the ink its front edge is turned in for 35 mm. */
export const cut=(g:Page,rows:number,edge:(j:number)=>{y:number;front:number;back:number;yBack?:number},bind:(j:number,z:number)=>string|readonly (readonly [string,number])[])=>{
 const at=g.pale?[()=>0,(e:number)=>Math.min(.45,.034/e),(e:number)=>Math.min(.5,.036/e),()=>1]:[()=>0,()=>1],n=at.length-1,inked=(j:number)=>{const y=edge(j).y;return y<1.69||y>1.772;};
 web(g,n,rows-1,(i,j)=>{const e=edge(j),q=at[i](e.front-e.back);return [0,mix(e.y,e.yBack??e.y,q),mix(e.front,e.back,q)];},{ink:COAT,bind:(_i,j,p)=>bind(j,p.z),print:(i,j)=>i<2&&inked(j)?1:0,hole:(i,j)=>g.pale&&i<2&&inked(j)?0:1,turn:true,occlusion:0});
};

/** The coat: half width without the sleeve, depth in front and behind. */
const girth=through([[.45,.222],[.62,.212],[.80,.203],[.96,.188],[1.15,.166],[1.32,.169],[1.45,.174],[1.56,.178],[1.625,.176],[1.665,.158],[1.698,.118],[1.725,.074]]),
 chest=through([[.45,.129],[.80,.126],[.96,.121],[1.15,.107],[1.32,.120],[1.45,.123],[1.56,.111],[1.625,.096],[1.665,.082],[1.698,.070],[1.725,.063]]),
 rump=through([[.45,.127],[.80,.130],[.96,.127],[1.15,.101],[1.32,.113],[1.45,.122],[1.56,.119],[1.625,.108],[1.665,.096],[1.698,.085],[1.725,.077]]);
const lump=(a:number,at:number,wide:number)=>{const q=1-((a-at)/wide)**2;return q>0?q*q:0;};
/** Where the ink ends: 158 mm from the cut, which is where the arm begins. */
const EDGE=.158;
export const rim=(y:number)=>Math.asin(Math.min(.955,EDGE/girth(y))**(1/.86));
export const cloth=(y:number,a:number,off=0):Vec=>{
 const sn=Math.sin(a),cs=Math.cos(a),skirt=1-smooth(.62,1.04,y);
 // Three soft flutes where the skirt hangs from the hip, a pull from the arm to the second button, shoulder blades.
 const swell=off-skirt*(.010*lump(a,1.22,.30)+.012*lump(a,2.02,.28)+.010*lump(a,2.62,.24)+.007*lump(a+.10*(1-skirt),.50,.20))+skirt*(.005*lump(a,1.62,.3)+.006*lump(a,.80,.24))-.004*lump(y,1.21+.10*sn,.035)*lump(a,.75,.7)-.003*lump(y,1.115-.05*sn,.03)*lump(a,1.0,.8)+.006*lump(a,2.45,.45)*lump(y,1.47,.16)+.0035*(noise(a*3.1,y*9,4.2)-.5);
 return [girth(y)*sn**.86+sn*swell,y,(cs>0?chest(y)*cs**.92:-rump(y)*(-cs)**.92)+cs*swell];
};
/** Where the front of the skirt breaks over a raised knee. */
export const LAP=.665;
export const skirts=(g:Page)=>{const trunk=handOver(['hip'+g.k,'spine'+g.k,'chest'+g.k],[1.13,1.36],.09) as (p:{y:number})=>readonly (readonly [string,number])[];
 return (p:{x:number;y:number;z:number}):readonly (readonly [string,number])[]=>{const hang=1-smooth(.73,1.04,p.y),fore=smooth(-.075,.075,p.z),low=1-smooth(.57,.77,p.y);return hang>0?[['hip'+g.k,1-hang],['front'+g.k,hang*fore*(1-low)],['lap'+g.k,hang*fore*low],['back'+g.k,hang*(1-fore)]]:trunk(p);};};
/** How far behind the cut the reverse of the sheet ends, so that nobody can look in between the two. */
export const TUCK=.0015;
/** The outside of the collar where it took the ink, for the sheet that hides it: turned in at the cut, front, side, back. */
export const band=(bare:boolean):readonly (readonly Vec[])[]=>[[1.712,1.12],[bare?1.825:1.764,bare?1.42:1.16]].map(([y,q])=>[0,0,.6,1.25,1.4].map((a,i):Vec=>[i?i<2?-.009:.0755*q*Math.sin(a):TUCK,y,i?.070*q*Math.cos(a):-.025]));
const pick=<T extends readonly unknown[]>(few:boolean,list:readonly T[])=>few?list.filter(x=>x.length<2||x[1]!=='*'):list;
/** Heights that phones leave out carry a star. */
type Line=readonly [number]|readonly [number,'*'];
/** The lines of the coat from the hem to the neck. */
export const heights=(few:boolean)=>pick<Line>(few,[[.449],[.4495],[.462],[.52,'*'],[.59],[.68],[.77,'*'],[.86],[.93],[1.0,'*'],[1.07],[1.12,'*'],[1.17],[1.23,'*'],[1.29],[1.36,'*'],[1.43],[1.50,'*'],[1.555],[1.60,'*'],[1.632],[1.66,'*'],[1.682],[1.702,'*'],[1.722]]).map(r=>r[0]);

export function coat(g:Page){
 const {k}=g,bind=skirts(g),rows=heights(g.few),n=rows.length;
 // Across: the buttoning strip stands 3 mm proud, then the front to where the ink ends, then side and back.
 const across=pick<readonly [string,'*'|'',number]>(g.few,[['x','',0],['x','*',.021],['x','',.0415],['x','',.0445],['x','*',.080],['x','',.118],['e','',0],['e','',.012],['a','*',.13],['a','',.27],['a','*',.40],['a','',.53],['a','*',.65],['a','',.77],['a','*',.89],['a','',1]]),m=across.length-1;
 const bearing=(i:number,y:number)=>{const [how,,q]=across[i],e=rim(y);if(how==='e')return e+q+.030*(noise(y*17,5.5)-.5)+.012*(noise(y*71,2.1)-.5);if(how==='a')return e+(Math.PI-e)*q;const x=Math.min(q,girth(y)*.95*q/.158);return Math.asin((x/girth(y))**(1/.86));};
 const skin:Knot=(i,j)=>{const [how,,q]=across[i],y=rows[j],p=cloth(y,bearing(i,y),how==='x'&&q<.043?.003:0);if(j<1)return [p[0]*.955,.56,p[2]*.94];if(i===0||i===m)return [0,p[1],p[2]];return p;};
 const worn=(i:number,j:number)=>{const y=rows[j];return across[i][0]==='x'||across[i][0]==='e'&&!across[i][2]?1-.8*smooth(.62,.80,noise(i*1.9+2,y*31,8))*(1-smooth(.455,.53,y)):0;};
 // The ink ends a finger above the hem: what is turned in was never printed. Light alone does not show soft cloth in a pale
 // ink, so the hollows of its folds, the edge of the buttoning strip and the soil from below are in the ink itself.
 const tone=(i:number,j:number)=>{const [how,,q]=across[i],y=rows[j],a=bearing(i,y),skirt=1-smooth(.62,1.04,y);
  const hollow=lump(a+.10*(1-skirt),.50,.17)*skirt*.8+lump(a,1.22,.30)*skirt+.9*lump(y,1.21+.10*Math.sin(a),.05)*lump(a,.75,.7)+.7*lump(y,1.115-.05*Math.sin(a),.045)*lump(a,1.0,.8)+.6*lump(y,1.50-.09*Math.sin(a),.05)*lump(a,.95,.55);
  return (1-.34*Math.min(1,hollow))*(how==='x'&&q>.044&&q<.045?.62:1)*(1-.42*(1-smooth(.45,.45+.16*(.6+.8*noise(a*4.1,3.3)),y))*(.55+.45*noise(a*9,y*22,6)));};
 web(g,m,n-1,skin,{ink:COAT,bind:(_i,_j,p)=>bind(p),print:(i,j)=>j>1?worn(i,j):0,hole:(_i,j)=>j?0:1,shade:tone});
 // Nobody looks up into him: a hand's breadth inside the hem there is nothing.
 web(g,m,1,(i,j)=>{const p=skin(i,0);return j?[p[0]*.02,.56,p[2]*.1]:p;},{ink:HOLE,bind:(_i,_j,p)=>bind(p),turn:true,occlusion:0});
 cut(g,n-1,j=>{const y=rows[j+1];return {y,front:skin(0,j+1)[2],back:skin(m,j+1)[2]};},(j,z)=>bind({x:0,y:rows[j+1],z}));
 // Standing collar, two thicknesses of cloth. Turned up it stands away from the jaw.
 const up=g.bare?1:0,ring=g.few?[0,.7,1.57,2.4,Math.PI]:[0,.25,.5,.75,1.0,1.28,1.57,1.9,2.2,2.5,2.8,Math.PI],high=(a:number)=>mix(.044+.006*smooth(1.2,2.8,a),.098+.022*smooth(.4,2.2,a),up),post=(a:number,q:number,thin:number):Vec=>{const wide=1+up*.24*q-.03*q*(1-up),sn=Math.sin(a),cs=Math.cos(a),open=up*q*.030*(1-smooth(0,.9,a));return [(.0755*wide-thin)*sn+open,1.712+high(a)*q,((cs>0?.066:.080)*wide-thin)*cs-(cs>0?.004:0)+.006*q*(1-up)*cs];};
 const posts=[[0,0],[.5,0],[.96,0],[1,.0025],[.96,.0055],[.3,.0055]];
 web(g,ring.length-1,posts.length-1,(i,j)=>post(ring[i],posts[j][0],posts[j][1]),{ink:COAT,bind:'chest'+k,print:(i,j)=>j<4&&ring[i]<1.2?1:0,shade:(_i,j)=>j>3?.5:1});
 // Four horn buttons that the saw went through.
 for(const y of [1.560,1.365,1.170,.975]){const z=cloth(y,0,.003)[2],b=g.few?4:7,lift=[-.002,.0018,.0034,.0024,.0020],r=[.0135,.0135,.0112,.0085,0];
  web(g,b,4,(i,j)=>{const a=Math.PI*i/b;return [Math.sin(a)*r[j],y-Math.cos(a)*r[j],z+lift[j]];},{ink:HORN,bind:(_i,_j)=>bind({x:0,y,z}),print:()=>1,turn:false,shade:(_i,j)=>j===3?.6:1});
  // The worked buttonhole runs on beyond the button: two corded lips and a slit.
  if(!g.few)web(g,3,4,(i,j)=>{const x=.009+.0085*i,h=y-.0008+[-.0034,-.0018,0,.0018,.0034][j]*(i%3?1:.55);return cloth(h,Math.asin((x/girth(h))**(1/.86)),[.0028,.0046,.0030,.0046,.0028][j]);},{ink:HORN,bind:(_i,_j,p)=>bind(p),print:()=>1,shade:(_i,j)=>j===2?.2:1});}
 // A slanted flap over the pocket and a welt on the breast, both of doubled cloth.
 const patch=(x0:number,x1:number,y0:number,y1:number,slant:number,thick:number,print:number)=>{const c=g.few?2:4,h=[0,0,.09,1,1],t=[-.004,thick,thick,thick*.7,-.004];
  web(g,c,4,(i,j)=>{const x=mix(x0,x1,i/c),y=mix(y0,y1,h[j])-slant*i/c+(j<3?.0022*(noise(i*2.3,y0*40)-.5):0),q=cloth(y,Math.asin((x/girth(y))**(1/.86)),t[j]+(i===0||i===c?-.0008:0));return q;},{ink:COAT,bind:(_i,_j,p)=>bind(p),print:()=>print,shade:(i,j)=>j<2?.30:j===4?.55:i===0||i===c?.72:1});};
 patch(.070,.1555,.952,1.012,.010,.0075,1);patch(.062,.128,1.405,1.421,-.006,.0055,1);
 // Behind: half a belt with one button, sewn into the side seam.
 const belt=g.few?[1.95,2.5,Math.PI]:[1.95,2.1,2.4,2.75,Math.PI];web(g,belt.length-1,4,(i,j)=>{const a=belt[i],p=cloth([1.128,1.1285,1.15,1.1715,1.172][j]+(i?0:.004*(j-2)*-.5),a,[-.002,.0062,.0070,.0062,-.002][j]);return i===belt.length-1?[0,p[1],p[2]]:p;},{ink:COAT,bind:(_i,_j,p)=>bind(p),shade:(_i,j)=>j===0?.4:1});
 {const a=2.16,c=cloth(1.150,a,.0065),out=[Math.sin(a),0,Math.cos(a)],b=g.few?5:8;web(g,b,2,(i,j)=>{const t=i/b*Math.PI*2,r=[.0125,.0112,0][j],l=[0,.005,.0045][j],q=Math.sin(t)*r;return [c[0]+q*-out[2]+out[0]*l,c[1]-Math.cos(t)*r,c[2]+q*out[0]+out[2]*l];},{ink:HORN,bind:'spine'+k,closed:true,turn:true});}
}

/** Joints of one arm, pinned to the seam of the coat, and of one leg. */
export const ARM:readonly Vec[]=[[.176,1.628,-.004],[.200,1.228,-.014],[.2175,.952,.010]],LEG:readonly Vec[]=[[.10,.94,0],[.10,.50,.012],[.10,.075,0]];
export function arm(g:Page){
 const {s,d,k}=g,at=(x:number,y:number,z:number):Vec=>[d*x,y,z],joint=handOver(['chest'+k,'arm'+k,'fore'+k],[1.61,1.228],.045);
 // The sleeve head is set in high and square; the cloth breaks twice in the bend of an arm that never bends.
 s.loft([{at:at(.146,1.677,-.007),rx:.006,rz:.012},{at:at(.149,1.673,-.007),rx:.023,rz:.034},{at:at(.155,1.655,-.006),rx:.043,rz:.055},{at:at(.161,1.620,-.005),rx:.0555,rz:.067},{at:at(.167,1.575,-.005),rx:.0550,rz:.069},{at:at(.177,1.50,-.006),rx:.0500,rz:.064},{at:at(.186,1.38,-.010),rx:.0455,rz:.056},{at:at(.197,1.24,-.015),rx:.0440,rz:.052},{at:at(.207,1.12,-.006),rx:.0415,rz:.050},{at:at(.216,.968,.009),rx:.0395,rz:.0475},{at:at(.2165,.9635,.009),rx:.0375,rz:.0455},{at:at(.2160,.975,.009),rx:.0350,rz:.0430},{at:at(.215,1.03,.005),rx:.034,rz:.041}],{around:g.few?9:13,steps:g.few?15:20,level:true,ends:[true,true],stuff:COAT.dark,bind:joint,
  push:(p,u)=>{const a=u*Math.PI*2,inner=.5-.5*Math.sin(a)*d,front=Math.max(0,Math.cos(a)),dent=.007*front*(lump(p.y,1.262+.02*inner,.020)+lump(p.y,1.206-.02*inner,.018))+.0045*lump(p.y,1.545+.03*Math.cos(a),.02)*inner+.004*(noise(a*1.7+k.charCodeAt(0),p.y*13,2.2)-.4);p.x-=Math.sin(a)*dent;p.z-=Math.cos(a)*dent;},
  shade:(_p,_u,v)=>v>.955?.25:1});
 // Two small buttons at the cuff.
 for(const y of [.992,1.022])s.ball(at(.226,y,-.036),[.0075,.0075,.0045],{around:6,steps:4,turn:[0,d*2.6,0],stuff:HORN.dark,bind:'fore'+k});
 hand(g);
}
/** Four straight fingers laid against each other and a thumb beside them: a hand that was never asked to hold anything. */
function hand(g:Page){
 const {k}=g,[wx,wy,wz]=ARM[2],full=!g.few,across=full?[1,.78,.52,.27,.02,-.23,-.49,-.74,-1,-.74,-.49,-.23,.02,.27,.52,.78]:[1,.78,.52,.27,.02,-.23,-.49,-.74,-1,-.5,.02,.52],turn=across.indexOf(-1),n=across.length;
 // How far each line runs: index, gap, middle, gap, ring, gap, little finger.
 const end=through([[-1,.165],[-.74,.172],[-.49,.182],[-.23,.1985],[.02,.1995],[.27,.2045],[.52,.1975],[.78,.1945],[1,.187]]);
 const rows=full?[-.03,.012,.034,.060,.084,.098,.112,.30,.52,.72,.88,.965,.995,.99]:[-.03,.034,.084,.105,.4,.75,.96,.955],base=full?7:4,PALM=.112;
 const thick=through([[-.03,.0165],[.012,.0170],[.034,.0185],[.060,.0170],[.090,.0145],[.112,.0118]]),deep=through([[-.03,.024],[.012,.0265],[.034,.034],[.060,.0415],[.090,.0430],[.112,.0418]]);
 web(g,n,rows.length-1,(i,j)=>{const c=across[i%n],r=rows[j],finger=j>=base,t=finger?r:0,L=end(c),y=finger?mix(PALM,L,r):r,valley=c===.52||c===.02||c===-.49||c===-.5,outer=i%n<=turn&&i%n>0;
  const joint=finger?1+.13*(lump(t,.30,.13)+.8*lump(t,.68,.11)):1+.10*lump(y,.092,.016)*(valley?-1:1),tip=j===rows.length-1?0:t>.98?.42:t>.9?.86:1,wide=mix(1,.86,t),h=(finger?mix(.0112,.0082,t):thick(y))*joint*tip*(valley?finger?.42:mix(1,.62,smooth(.05,.10,y)):1),edge=Math.abs(c)===1?0:1;
  const curl=.016*Math.max(0,y-.09)/.11*Math.max(0,y-.09)/.11;return [wx+(outer?1:-1)*h*edge*(outer?1:.92)-curl,wy-y,wz+.004+c*(finger?deep(.112):deep(y))*wide+(finger?.004*t:0)];},
  {ink:SKIN,bind:'hand'+k,closed:true,turn:true,shade:(i,j)=>{const c=across[i%n];return j>=base&&(c===.52||c===.02||c===-.49||c===-.5)?.35:1;}});
 g.s.limb([[g.d*(wx-.006),wy-.024,wz+.024],[g.d*(wx-.010),wy-.058,wz+.046],[g.d*(wx-.013),wy-.090,wz+.053],[g.d*(wx-.016),wy-.118,wz+.050]],[.0125,.0112,.0098,.0060],{around:g.few?5:7,steps:g.few?4:7,flat:.9,stuff:SKIN.dark,bind:'hand'+k});
}

/** Rings that rise and lean along a shoe or a foot: heights at toe, side and heel, half width, reach forward and back. */
type Hoop=readonly [number,number,number,number,number,number];
const LACED:readonly Hoop[]=[[.003,.003,.003,.042,.198,.062],[.004,.004,.004,.0475,.212,.070],[.020,.019,.021,.0480,.214,.071],[.0215,.0205,.0225,.0455,.208,.067],[.037,.036,.046,.0465,.208,.070],[.052,.053,.070,.0430,.190,.068],[.058,.066,.090,.0395,.150,.062],[.074,.084,.104,.0370,.098,.057],[.106,.108,.112,.0350,.052,.053],[.120,.120,.120,.030,.040,.046]],
 BAREFOOT:readonly Hoop[]=[[.003,.003,.003,.036,.150,.052],[.010,.008,.010,.0445,.166,.064],[.024,.022,.030,.0440,.168,.069],[.036,.040,.055,.0400,.150,.066],[.054,.060,.078,.0360,.105,.056],[.080,.084,.098,.0330,.056,.046],[.108,.110,.115,.0320,.041,.041],[.150,.150,.150,.031,.035,.037]];
/** Whoever walks these floors barefoot has no white feet. */
const SOILED=.72;
const waist=(cs:number)=>mix(.78,1,smooth(-.7,.25,cs));
export function leg(g:Page){
 const {s,d,k}=g,x=LEG[0][0],few=g.few;
 // Trousers with a pressed edge, breaking once over the instep.
 s.loft([{at:[d*x,.80,.002],rx:.062,rz:.064},{at:[d*x,.60,.006],rx:.063,rz:.068},{at:[d*x,.47,.012],rx:.061,rz:.067},{at:[d*x,.30,.006],rx:.0525,rz:.062},{at:[d*x,.17,.004],rx:.0475,rz:.060},{at:[d*x,.100,.010],rx:.0480,rz:.066},{at:[d*x,.082,.012],rx:.0470,rz:.068},{at:[d*x,.084,.012],rx:.042,rz:.062},{at:[d*x,.13,.006],rx:.036,rz:.050}],{around:few?8:12,steps:few?9:16,level:true,ends:[true,true],stuff:{...COAT.dark,rough:.90},bind:handOver(['thigh'+k,'shin'+k,'foot'+k],[.50,.085],.05),
  push:(p,u)=>{const a=u*Math.PI*2,c=Math.cos(a);p.z+=.007*Math.abs(c)**9*Math.sign(c)-.006*lump(p.y,.155,.03)*Math.max(0,c)+.005*lump(p.y,.52,.05)*Math.max(0,-c);if(p.y<.12)p.y-=.012*Math.max(0,-c)*(p.y<.095?1:.3);},shade:(_p,_u,v)=>v>.93?.3:1});
 const hoops=g.bare?BAREFOOT:LACED,n=few?9:16,used=few?hoops.filter((_,i)=>i!==3&&i!==5):hoops;
 web(g,n,used.length-1,(i,j)=>{const a=i/n*Math.PI*2,[f,m,b,w,fore,aft]=used[j],sn=Math.sin(a),cs=Math.cos(a),q=Math.abs(cs),z=(cs>0?fore:aft)*Math.sign(cs)*q**(cs>0?.80:.9),wide=w*Math.sign(sn)*Math.abs(sn)**.82*waist(cs);
  // The big toe lies nearer to the cut, and the sole leaves the floor under the arch.
  return [x+wide-.010*smooth(.05,.2,z),(cs>0?mix(m,f,q**1.4):mix(m,b,q**1.4))+(j<2?.013*lump(z,.022,.05)*(g.bare?Math.max(0,-sn):1):0),z];},{ink:g.bare?SKIN:SHOE,bind:'foot'+k,closed:true,print:(i,j)=>g.bare&&j>1&&Math.cos(i/n*Math.PI*2)>.2?1:0,shade:(_i,j)=>g.bare?SOILED:!few&&j===3?.35:1});
 web(g,n,1,(i,j)=>{const a=i/n*Math.PI*2;return j?[x,.003,.06]:[x+(g.bare?.034:.040)*Math.sin(a)*waist(Math.cos(a)),.0035,Math.cos(a)*(Math.cos(a)<0?.062:g.bare?.146:.198)];},{ink:g.bare?SKIN:SHOE,bind:'foot'+k,closed:true,turn:true});
 if(g.bare){[[-.030,.176,.0125],[-.010,.170,.0092],[.006,.163,.0088],[.021,.153,.0084],[.034,.140,.0080]].forEach(([c,z,r])=>s.limb([[d*(x+c-.006),.017+r*.4,z-.030],[d*(x+c-.008),.016+r*.2,z],[d*(x+c-.009),.009,z+.013]],[r,r*1.04,r*.62],{around:5,steps:few?2:3,stuff:g.pale?SKIN.pale:SKIN.dark,shade:()=>SOILED,bind:'foot'+k}));return;}
 for(const [i,z] of [.070,.086,.102].entries()){const y=.098-i*.0125;s.strand([[d*x-.017,y-.006,z-.004],[d*x-.002,y+.001,z+.002],[d*x+.017,y-.006,z+.006]],.0026,.0026,{steps:3,flat:1,stuff:{...COAT.dark,rough:.8},bind:'foot'+k});}
}
