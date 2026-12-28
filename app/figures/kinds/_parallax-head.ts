import {mix,noise,smooth,type Vec} from '../sculpt.ts';
import {line,mound} from '../relief.ts';
import {cut,HAIR,SKIN,through,TUCK,web,type Page} from './_parallax-body.ts';

/** The head of an unremarkable man of forty, in centimetres from the middle of his face. Everything on it is given along
 * its own lines (jaw, lips, lids), so that an edge is an edge of the net and not a step in it. */
export const FACE=1.90;
/** Rings from the collar to the crown: height in front, half width, depth forward and back, and how far the ring rises to the ear and to the nape. */
const RINGS=[[-20,5.4,4.9,6.6,0,0],[-15.6,5.4,4.7,6.5,.3,.4],[-14.1,5.35,4.5,6.4,1.8,1.3],[-13.5,5.5,5.8,6.5,3.1,2.0],[-13.05,5.5,8.4,6.7,4.2,2.5],[-12.3,5.75,9.75,7.0,4.5,2.8],[-10.9,6.2,10.2,7.4,4.2,3.0],[-9.3,6.7,9.65,8.0,3.4,3.1],[-7.0,7.05,10.15,9.0,2.2,2.6],[-4.8,7.35,10.2,10.0,1.1,1.7],[-2.0,7.65,10.0,10.8,.3,.7],[.5,7.6,9.8,11.0,0,.2],[2.8,7.55,10.75,11.1,0,0],[5.5,7.85,10.95,10.8,0,0],[8.4,7.8,9.9,9.9,0,0],[10.8,6.35,7.3,7.8,0,0],[12.25,3.95,4.3,4.8,0,0],[13,.05,.05,.05,0,0]] as const;
const ring=(n:1|2|3|4|5)=>through(RINGS.map(r=>[r[0],r[n]] as const)),wide=ring(1),fore=ring(2),aft=ring(3),toEar=ring(4),toNape=ring(5);
/** A point of the skull at a height and a bearing; the face itself is level, only jaw and neck climb. */
const skull=(h:number,a:number,out=0):[number,number,number]=>{
 const sn=Math.sin(a),cs=Math.cos(a),y=h+(a<1.5?toEar(h)*smooth(.30,1.45,a):mix(toEar(h),toNape(h),smooth(1.5,Math.PI,a)));
 return [(wide(h)+out)*sn,y,((cs>0?fore(h):aft(h))+out)*cs];
};
/** The ridge of the nose from the brow to the lip, and how wide it stands. */
const ridge=through([[-5.05,0],[-4.75,.25],[-4.45,1.15],[-4.1,1.95],[-3.7,2.25],[-3.2,2.12],[-1.9,1.42],[-.6,.85],[.7,.35],[1.6,.22],[2.8,0]]),spread=through([[-4.9,1.4],[-4.3,1.75],[-3.5,1.72],[-2.2,1.35],[-.6,1.10],[1.0,.95],[2.8,1.2]]);
/** Both prints have the same eye. The lid rests on the ring of it, as in anybody who is not startled; on the black one it
 * hangs three millimetres lower. */
const EYE={x:3.65,y:.45,from:1.95,to:5.35,z:6.62};
const along=(x:number)=>Math.max(0,Math.min(1,(x-EYE.from)/(EYE.to-EYE.from))),arc=(t:number,p:number,q:number)=>Math.max(0,Math.sin(Math.PI*t**p))**q;
const corner=(x:number)=>EYE.y-.06+.16*along(x),upper=(x:number,low:number)=>corner(x)+(.74-low)*arc(along(x),.80,.72),lower=(x:number)=>corner(x)-.50*arc(along(x),1.15,.8),crease=(x:number)=>corner(x)+.34+.86*arc(along(x),.86,.6)*(x>EYE.from&&x<EYE.to?1:0);
const lidded=(x:number)=>smooth(EYE.from-.30,EYE.from+.12,x)*(1-smooth(EYE.to-.22,EYE.to+.16,x)),globe=(x:number,y:number,r:number)=>EYE.z+r*Math.sqrt(Math.max(.04,1-((x-EYE.x)/(r*1.52))**2-((y-EYE.y)/(r*1.24))**2));
const relief=(x:number,y:number)=>{
 const q=Math.min(1,x/spread(y)),nose=ridge(y)*(1-smooth(.10,1,q));
 return nose+.50*mound(x,y,1.55,-3.80,.68,.95)-.20*line(x,y,[[1.55,-2.6],[2.15,-3.3],[2.2,-4.1],[1.75,-4.6]],.42)-.35*mound(x,y,.85,-4.55,.55,.40)
  +.55*mound(x,y,2.9,2.55,3.6,1.25)+.18*mound(x,y,0,3.0,1.6,1.4)-1.02*mound(x,y,3.3,.75,3.0,2.1)-.42*mound(x,y,1.45,1.1,1.0,1.5)+.42*mound(x,y,5.1,-2.0,2.6,2.0,-.3)-.42*mound(x,y,4.7,-6.4,2.2,3.0,.3)-.38*mound(x,y,7.1,3.4,1.9,2.8)
  -.16*line(x,y,[[1.95,-3.4],[2.75,-5.0],[3.25,-6.6],[3.15,-8.0]],.65,true)+.14*mound(x,y,3.6,-4.4,1.3,2.0,-.4)-.13*line(x,y,[[1.75,.0],[2.7,-1.05],[4.1,-1.55]],.55,true)+.10*mound(x,y,3.4,-.62,1.9,.45)
  +.22*mound(x,y,0,-6.6,3.6,2.4)+.26*mound(x,y,0,-6.25,2.6,.62)+.34*mound(x,y,0,-7.72,2.2,.70)-.10*line(x,y,[[.12,-4.9],[.16,-6.0]],.32)-.14*mound(x,y,0,-8.9,1.8,.75)+.28*mound(x,y,0,-10.9,2.3,1.6)
  +.15*line(x,y,[[1.35,2.42],[3.1,3.05],[5.4,2.55]],.55,true)-.035*(line(x,y,[[0,5.1],[2.4,5.3],[4.6,4.9]],.22,true)+line(x,y,[[0,6.3],[2.2,6.5],[4.2,6.2]],.2,true)+line(x,y,[[.55,2.2],[.5,3.4]],.18));
};
/** Bearing of the last point the light of the plate could reach; beyond it even the pale page is black. */
const REACH=.90;
/** No edge of a print is quite straight. */
const waver=(a:number,h:number)=>Math.abs(a-REACH)<.05?.055*(noise(h*.55,7.7)-.5)+.018*(noise(h*2.1,1.2)-.5):0;
type Row={h:(x:number)=>number;lid?:number;deep?:number;tie?:number};
const at=(h:number,more:Omit<Row,'h'>={}):Row=>({h:()=>h,...more});

export function head(g:Page){
 const {k,few}=g,low=g.pale?.18:.48,plain=few||!g.pale;
 const rows:readonly Row[]=[at(-18.5),...(few?[]:[at(-16.5)]),at(-15),at(-14.1),at(-13.5),at(-13.1),at(-12.7),...(few?[]:[at(-12.1)]),at(-11.3),...(plain?[]:[at(-10.5)]),at(-9.8),at(-9.0),...(few?[]:[at(-8.5)]),at(-8.0),...(plain?[]:[at(-7.6)]),at(-7.32),
  {h:x=>-7.02-.06*Math.min(1,x/2.4),deep:.10},{h:x=>-6.92+.03*Math.cos(x*2.2)-.06*Math.min(1,x/2.4),deep:.42},{h:x=>-6.84-.03*Math.min(1,x/2.4),deep:.08},
  at(-6.5),at(-6.1),...(plain?[]:[at(-5.6)]),at(-5.1),...(few?[]:[at(-4.8)]),at(-4.55),...(few?[]:[at(-4.25)]),at(-3.95),...(plain?[]:[at(-3.6)]),at(-3.2),...(plain?[]:[at(-2.65)]),at(-2.1),...(few?[]:[at(-1.5)]),at(-.95),
  {h:x=>lower(x)-.34,lid:1.50,tie:.55},{h:x=>lower(x)-.03,lid:1.56},{h:lower,lid:.70},{h:x=>upper(x,low),lid:.70},{h:x=>upper(x,low)+.035,lid:1.62},...(few?[]:[{h:(x:number)=>mix(upper(x,low)+.035,crease(x),.55),lid:1.60}]),{h:crease,lid:1.50,tie:.8},{h:x=>crease(x)+.17,tie:.0},
  at(2.05),at(2.42),...(few?[]:[at(2.75)]),at(3.1),...(plain?[]:[at(3.5)]),at(4.2),...(plain?[]:[at(5.0)]),at(5.9),...(plain?[]:[at(6.9)]),at(8.3),at(10.8),at(12.3),at(13)];
 const degrees=few?[0,3.4,8.2,13.2,17.5,22.6,27.8,33,38.5,45,51.5,54,75,100,140,180]:g.pale?[0,1.5,3.2,5.2,7.8,10.4,12.8,14.9,17.4,20,22.6,25.2,27.8,30.4,33,35.8,38.8,42,45.4,48.6,51.5,53,65,83,108,142,180]:[0,2.2,5.2,8.6,12,14.9,18,21.5,25,28.5,32,35.8,40,45.4,51.5,62,82,108,142,180];
 const m=degrees.length-1,n=rows.length-1,turn=degrees.map(x=>x*Math.PI/180);
 const skin=(i:number,j:number):Vec=>{
  const r=rows[j],a=turn[i]+waver(turn[i],r.h(0)),x0=wide(EYE.y)*Math.sin(a),h=r.h(a<1.6?x0:9),[x,y,z]=skull(h,a),face=1-smooth(.95,1.35,a),up=face?relief(x,y)*face:0;
  const mouth=face*(r.deep??0)*(1-smooth(2.35,3.1,x)),sn=Math.sin(a)*.5,cs=Math.cos(a),len=Math.hypot(sn,cs)||1;let deep=z+(up-mouth)*cs/len;const side=x+(up-mouth)*sn/len;
  if(r.lid&&a<1.2)deep=mix(deep,globe(x,y,r.lid),lidded(x)*(r.tie??1));
  return [side/100,FACE+y/100,deep/100];
 };
 const tie=(h:number):readonly (readonly [string,number])[]=>{const up=smooth(-15.6,-13.4,h),root=1-smooth(-19,-16,h);return [['chest'+k,root*.6],['neck'+k,(1-up)*(1-root*.6)],['head'+k,up*(1-root*.6)]];};
 // Skin that looks at the floor was in shadow when he was printed.
 const lit=(i:number,j:number)=>{const h=rows[j].h(0);return turn[i]>REACH||h<-12.6?0:1;};
 const shade=(i:number,j:number)=>{if(turn[i]>1.35)return 1;const [x,y]=skin(i,j),cx=x*100,cy=(y-FACE)*100;return (1-.55*line(cx,cy,[[1.35,2.42],[3.1,3.05],[5.4,2.55]],.5,true))*(1-.92*mound(cx,cy,.88,-4.50,.62,.42))*(rows[j].deep===.42?1-.75*(1-smooth(2.3,2.9,cx)):1);};
 web(g,m,n,skin,{ink:SKIN,bind:(_i,j)=>tie(rows[j].h(0)),print:lit,shade});
 eye(g,few);ear(g);
 const crown=hair(g);
 cut(g,n+1,j=>{const h=rows[j].h(0),f=skin(0,j),b=skin(m,j),over=h>7?crown(h):null;return {y:over?over[0]:f[1],front:over?over[1]:f[2],back:over?over[2]:b[2],yBack:over?over[0]:b[1]};},j=>tie(rows[j].h(0)));
}
/** Lines across a face without features, a finger's breadth before the real one: turned in at the cut, the profile, the
 * cheek, and back behind the end of the ink. In metres, from the throat to the crown. */
export const profile=(few:boolean):readonly (readonly Vec[])[]=>(few?[-14.8,-13,-9,-3.6,1,6,10.5,13.6]:[-14.8,-13.2,-12,-9.6,-7,-5,-3.6,-1.5,1,4,7,10,12.4,13.8]).map(h=>[0,0,.45,.98,1.02].map((a,i):Vec=>{
 const [x,y,z]=skull(h,a,h>6?2:1.6),nose=i<3?ridge(h)*(i<2?1:.25)+(i<2?1.6:.6):.3;return [i?i<2?-.009:x/100:TUCK,FACE+(y+1.9*smooth(5,10,h)-1.1*(1-smooth(-13.4,-11.5,h)))/100,(z+nose-(i===0?9.4:i===4?2.2:0))/100];}));
/** An eye as on a bust: a ring cut round the iris and the pupil drilled. It never gleams and it never closes. */
function eye(g:Page,few:boolean){
 const n=few?8:14,r=few?[0,.30,.42,.66,1.9]:[0,.20,.31,.33,.58,.67,.76,1.15,1.9],look=.02;
 web(g,n,r.length-1,(i,j)=>{const a=i/n*Math.PI*2,q=r[j],x=EYE.x+Math.sin(a)*Math.min(q,1.9),down=Math.cos(a),y=EYE.y+look-down*Math.min(q,down>0?.50:1.0),pit=q<.32?.42:q===.67?.13:0;return [x/100,FACE+y/100,(globe(x,y,1.36)-pit-1.5*smooth(1.0,1.55,x-EYE.x))/100];},{ink:{dark:{...SKIN.dark,rough:.42},pale:{...SKIN.pale,rough:.46,mottle:.05}},bind:'head'+g.k,closed:true,turn:true,print:()=>1,hole:(_i,j)=>r[j]<.32?1:r[j]===.67||few&&r[j]===.42?.6:0,occlusion:.25});
}
function ear(g:Page){
 const n=g.few?8:12,rings=g.few?[[1,-.5],[1.05,.3],[.8,.2],[.45,-.1],[0,-.3]]:[[.96,-.55],[1.05,.05],[1.0,.34],[.86,.30],[.74,.02],[.60,.16],[.40,-.12],[0,-.38]],c=skull(.7,1.72,.1),b=[.50,-.87],o=[.87,.50];
 web(g,n,rings.length-1,(i,j)=>{const a=i/n*Math.PI*2,[q,l]=rings[j],sn=Math.sin(a),cs=Math.cos(a),ry=3.15,rx=(1.72-.42*smooth(0,1,cs))*(sn<0?.62:1),u=sn*rx*q,v=-cs*ry*q-u*.16;return [(c[0]+b[0]*(u+.75)+o[0]*l)/100,FACE+(c[1]+v)/100,(c[2]+b[1]*u+o[1]*l)/100];},{ink:SKIN,bind:'head'+g.k,closed:true,turn:false,shade:(_i,j)=>rings[j][0]<.5?.45:1});
}
/** Short hair, parted where he is parted, combed down flat with water. Returns its outline in the cut. */
function hair(g:Page){
 const edge=through([[0,7.7],[18,8.1],[34,8.5],[45,7.5],[53,5.9],[61,4.4],[66,2.6],[70,-.9],[77,-1.7],[83,-1.5],[86,1.2],[91,3.6],[99,4.4],[110,3.2],[122,-.6],[136,-3.0],[160,-4.6],[180,-5.0]]),few=g.few,
  degrees=few?[-1,0,22,45,51.5,54,75,90,120,150,180,181]:[-1,0,4,8,12,17,22,27,32,37,42,47,51.5,53,59,65,70,77,83,91,101,113,126,142,161,180,181],rows=few?[0,.05,.25,.6,.88,1]:[0,.07,.17,.30,.46,.63,.79,.91,1],m=degrees.length-1,n=rows.length-1;
 // It lies flat where it starts and is fullest a hand behind the brow; every comb stroke leaves a ridge that runs with it.
 const top=(v:number,a:number)=>{const q=a*180/Math.PI,comb=noise(q*.42-v*2.6,v*.9,5)-.5;return (.10+.90*smooth(0,.34,v))*(.88+.34*mound(q,v,27,.30,32,.30))*smooth(0,.05,v)-.34*(1-smooth(2,8,q))*smooth(.05,.2,v)*(1-v*.6)+.30*comb*smooth(.02,.16,v)*(1-smooth(.80,1,v));};
 const lock=(i:number,j:number):Vec=>{const inner=i===0||i===m,q=Math.max(0,Math.min(180,degrees[i])),v=rows[j],a=q*Math.PI/180+waver(q*Math.PI/180,mix(7,13,v)),from=edge(q)+(j===0?1.1*(noise(q*.63,2.6)-.5)+(i%2?.16:-.16):0),h=mix(from,13,v),t=top(v,a),over=smooth(8.5,12.8,h),p=skull(h,a,inner?-.15:j===0?-.12:t*(1-over)),lift=inner||j===0?0:t*over;return [p[0]/100,FACE+(p[1]+lift)/100,p[2]/100];};
 web(g,m,n,lock,{ink:HAIR,bind:'head'+g.k,print:i=>degrees[i]*Math.PI/180<=REACH?1:0,shade:(i,j)=>(.50+.26*noise(degrees[i]*.42-rows[j]*2.6,rows[j]*.9,5)+(i%2?.24:0))*(j?1:.62)});
 const outline=(i:number)=>through(rows.map((_,j)=>{const p=lock(i,j);return [p[1],p[2]] as const;})),front=outline(1),back=outline(m-1),peak=lock(1,n)[1];
 return (h:number):[number,number,number]=>{const y=FACE+h/100+(peak-FACE-.13)*smooth(8,13,h);return [y,front(y),back(y)];};
}
