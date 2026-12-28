import {GOFUN,HOLE,KURO,SUSU} from '../palette.ts';
import {line,mound} from '../relief.ts';
import {mix,noise,smooth,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';

/** The fox mask: carved cedar under shell white, a lacquered back, two thick ears. All measures from the middle of the face,
 * x to its own left. The net does not lie square on the face: its rows run along the eye slits, the brows and the lip, so that
 * every cut has an edge as sharp as a knife leaves it without the triangles a square net would need for that. */
const WOOD:Stuff={color:'#5a4b3a',rough:.92,grain:.85,mottle:.3},LACQUER:Stuff={color:'#161110',rough:.45,grain:.4,mottle:.3},GRIME:Stuff={color:'#5f4d38',rough:.74,grain:.5,mottle:.3},WHITE:Stuff={...GOFUN,mottle:.16};
type Table=readonly (readonly [number,number])[];
/** Rounded passage through a table of heights and values. */
const along=(t:Table,x:number)=>{let i=0;while(i<t.length-2&&x>t[i+1][0])i++;const [a,p]=t[i],[b,q]=t[i+1],k=Math.max(0,Math.min(1,(x-a)/(b-a))),before=i?(q-t[i-1][1])/(b-t[i-1][0]):(q-p)/(b-a),after=i<t.length-2?(t[i+2][1]-p)/(t[i+2][0]-a):(q-p)/(b-a),h=b-a,k2=k*k,k3=k2*k;return (2*k3-3*k2+1)*p+(k3-2*k2+k)*h*before+(3*k2-2*k3)*q+(k3-k2)*h*after;};
/** Half width by height: a blunt chin, a tuft of fur at the jaw, the brow, the crown between the ears. */
const OUTLINE:Table=[[-.114,.0110],[-.109,.0180],[-.098,.0232],[-.080,.0305],[-.062,.0405],[-.046,.0525],[-.036,.0635],[-.028,.0672],[-.018,.0695],[0,.0762],[.020,.0818],[.040,.0850],[.058,.0835],[.076,.0755],[.090,.0635],[.100,.0490],[.106,.0330]];
/** Bridge, tip and underside of the snout along the middle line, and its half width at the root. */
const SNOUT:Table=[[-.114,.0040],[-.107,.0150],[-.098,.0225],[-.091,.0255],[-.084,.0320],[-.074,.0365],[-.062,.0420],[-.053,.0480],[-.046,.0545],[-.040,.0590],[-.034,.0605],[-.028,.0590],[-.020,.0525],[-.010,.0425],[0,.0315],[.010,.0200],[.020,.0100],[.032,.0035],[.050,0]];
const ROOT:Table=[[-.114,.0130],[-.100,.0180],[-.085,.0222],[-.065,.0238],[-.050,.0228],[-.034,.0208],[-.018,.0220],[0,.0238],[.014,.0238],[.030,.0196],[.050,.0160]];
const slit=(X:number)=>.0225+.325*(X-.04)-.0016*Math.sin((X-.040)*110),lid=(X:number)=>{const q=(X-.0145)/.0505;return q<=0||q>=1?.0003:.0003+.0066*Math.sin(Math.PI*q**.86)**.72;};
/** The lip falls away a little and dies before the sides of the muzzle: carried all the way round, the same line would smile when
 * seen from above, as one sees him asleep, and sulk when seen from below. */
const lip=(X:number)=>-.0802-.0072*smooth(.004,.050,X);
/** Lines the rows of the net follow, from the chin to the crown, by distance from the middle. */
const COURSE:readonly ((X:number)=>number)[]=[X=>-.114+.006*(X/.024)**2,X=>lip(X)-.0028,lip,X=>lip(X)+.0028,X=>-.049+.40*X,X=>-.031+.33*X,X=>slit(X)-lid(X),X=>slit(X)+lid(X),X=>slit(X)+.0165-.05*X,X=>.1085-.0088*(X/.03)**2];
/** Rows between two of those lines; a phone keeps those that are not marked by a minus sign. */
const ROWS:readonly (readonly number[])[]=[[0,-.12,.34,-.6,.84],[0],[0],[0,.17,-.34,.5,-.67,.84],[0,-.33,.66],[0,.14,-.27,.40,-.53,.66,-.78,.90],[0,.16,.5,.84],[0,-.3,.66],[0,-.07,.16,-.27,.40,-.54,.68,-.82,.93,1]];
const COLUMNS=[0,-.055,.11,.165,-.21,.25,-.29,.33,-.37,.42,-.47,.52,-.58,.64,-.70,.76,-.82,.88,-.945,1];

export type MaskOptions={bone:string;at:Vec;/** Which ear lost its tip: 1 its own left. */broken:1|-1;/** A hairline crack from brow to snout. */cracked:boolean;seed:number};
export function foxMask(s:Sculpt,o:MaskOptions){
 const phone=s.detail<.9,keep=(list:readonly number[])=>list.filter(x=>!phone||x>=0&&!Object.is(x,-0)).map(Math.abs),half=keep(COLUMNS),cols=[...half.slice(1).reverse().map(x=>-x),...half],rows=ROWS.flatMap((list,i)=>keep(list).map(q=>[i,q] as const)),[ax,ay,az]=o.at,seed=o.seed,f=o.broken;
 const chip=(y:number,side:number)=>-.0022*smooth(.60,.8,noise(y*110+seed,side*3.7+9))*smooth(.085,.065,y);
 const course=([i,q]:readonly [number,number],X:number)=>mix(COURSE[i](X),COURSE[i+1](X),q);
 /** Where a row meets the outline: found by walking along the row, because the row climbs towards the side. */
 const reach=new Map<string,number>(),width=(row:readonly [number,number],side:number)=>{const key=row+':'+side;let w=reach.get(key);if(w===undefined){w=.05;for(let k=0;k<14;k++)w=mix(w,along(OUTLINE,course(row,w))+chip(course(row,w),side),.6);reach.set(key,w);}return w;};
 const spot=(u:number,v:number):[number,number]=>{const row=rows[Math.round(v*(rows.length-1))],c=cols[Math.round(u*(cols.length-1))],x=c*width(row,Math.sign(c)||1);return [x,course(row,Math.abs(x))];};
 const back=(x:number,y:number)=>-.034*Math.abs(x/.085)**2.3-.017*(Math.max(0,y-.03)/.08)**2-.007*(Math.max(0,-y-.03)/.08)**2;
 const flaked=(x:number,y:number)=>{const a=(x-f*.052)/.0185,b=(y+.026)/.0145,r=Math.hypot(a,b)+.75*(noise(x*190+seed,y*190)-.5);return 1-smooth(.80,.94,r);};
 const relief=(x:number,y:number)=>{const X=Math.abs(x),q=X/along(ROOT,y),nose=along(SNOUT,y),wall=q<1?(1-q**3)**.80:0,eye=slit(X);
  return nose*wall-.0035*line(x,y,[[0,-.046],[.0004,-.078]],.0045)*wall+.0022*mound(X,y,.021,.004,.020,.040)
   // Brows: a hard fold just above the slit that rakes up and out, soft towards the forehead.
   +.0085*smooth(.012,.026,X)*smooth(.088,.060,X)*(y>eye+.013?1-smooth(.013,.046,y-eye):smooth(.004,.013,y-eye))
   -.0055*mound(X,y,.041,.0215,.036,.017,.32)
   // Cheekbone, the hollow under it, the sinew from the corner of the lip, two bosses on the forehead and the furrow between them.
   +.0070*mound(X,y,.059,-.001,.028,.024,.35)-.0085*mound(X,y,.040,-.034,.021,.030,-.55)+.0026*line(X,y,[[.034,-.050],[.043,-.062],[.050,-.060]],.011)
   +.0045*mound(X,y,.031,.070,.030,.030)-.0032*line(x,y,[[0,.105],[.001,.050],[0,.030]],.013)
   // Three strokes of the gouge at the jaw stand for fur.
   -.0014*(line(X,y,[[.050,-.012],[.069,-.023]],.0045,true)+line(X,y,[[.047,-.025],[.063,-.036]],.0045,true))
   +.0024*line(X,y,[[.004,-.0695],[.022,-.0715],[.042,-.0805]],.0075)
   -.0011*flaked(x,y)+.0010*(noise(x*85+seed,y*70,3)-.5)+.0012*(noise(x*34+3.4,y*30+1.7,seed)-.5);};
 const inside=(v:number)=>{const [i,q]=rows[Math.round(v*(rows.length-1))];return i===6&&q>.05&&q<.95?1:0;};
 const cutLip=(v:number,X:number)=>rows[Math.round(v*(rows.length-1))][0]===2?smooth(.036,.019,X):0;
 const front=(x:number,y:number)=>back(x,y)+relief(x,y);
 /** How deep a point lies between its neighbours: years of smoke and sweat collect there, and hands polish what stands out. */
 const sunk=new Map<string,number>(),recess=(x:number,y:number)=>{const key=x.toFixed(5)+y.toFixed(5);let r=sunk.get(key);if(r===undefined){const e=.0075;r=(front(x+e,y)+front(x-e,y)+front(x,y+e)+front(x,y-e))/4-front(x,y);sunk.set(key,r);}return r;};
 s.net({nu:cols.length-1,nv:rows.length-1,exact:true,flip:true,stuff:WHITE,bind:o.bone,occlusion:.75,shade:(_p,u,v)=>{const [x,y]=spot(u,v);return 1-.42*smooth(.0002,.0032,recess(x,y));},
  at:(u,v,out)=>{const [x,y]=spot(u,v),X=Math.abs(x),open=X>.0145&&X<.065?inside(v):0;out.set(ax+x,ay+y,az+front(x,y)-.018*open-.0050*cutLip(v,X));},
  blend:[
   // Smoke of the stage in every hollow, sweat of hands along the jaw, and the nose rubbed through to the lacquer below.
   [GRIME,(_p,u,v)=>{const [x,y]=spot(u,v),X=Math.abs(x),n=noise(x*60+seed,y*45,2);return Math.max(.72*mound(X,y,.038,.019,.042,.021,.32)*(.55+.5*n),.85*smooth(.0004,.0030,recess(x,y))*(.45+.7*n),.35*smooth(.45,.8,noise(x*22+seed,y*16,7)),.55*smooth(.62,1,X/along(ROOT,y))*smooth(1.55,1.02,X/along(ROOT,y))*smooth(.02,-.01,y)*smooth(-.10,-.05,y)*(.55+.6*n),.7*smooth(.006,.0015,Math.abs(y-lip(X)))*smooth(.034,.017,X),.6*line(x,y,[[0,-.046],[0,-.078]],.004),.5*line(x,y,[[0,.108],[0,.045]],.007)*n,.8*smooth(.88,1.0,X/along(OUTLINE,y))*smooth(.35,.65,n),.6*smooth(.094,.110,y)*n);}],
   [WOOD,(_p,u,v)=>{const [x,y]=spot(u,v),X=Math.abs(x),n=noise(x*150+seed,y*150,5);return Math.max(flaked(x,y),smooth(.95,.995,X/along(OUTLINE,y))*smooth(.45,.6,noise(x*40,y*55,seed)),smooth(.040,.052,X)*smooth(-.050,-.075,y)*smooth(.50,.62,n));}],
   [SUSU,(_p,u,v)=>{const [x,y]=spot(u,v),X=Math.abs(x);return smooth(.0140,.0095,Math.hypot(X,(y+.0375)*(y>-.0375?1.75:1.15)))*(.82+.18*noise(x*90,y*90,1));}],
   [HOLE,(_p,u,v)=>{const [x]=spot(u,v),X=Math.abs(x);return Math.max(X>.0145&&X<.065?inside(v):0,.92*cutLip(v,X));}]]});
 // Rim and back: one lacquered shell, a finger wider than the face, hollow towards the head.
 const edge:[number,number][]=[];for(const side of [1,-1]){const list=rows.map(r=>[side*width(r,side),course(r,width(r,side))] as [number,number]);edge.push(...(side>0?list:list.reverse()));}
 const crown=rows.at(-1)!,sill=rows[0],top=width(crown,1),low=width(sill,1);edge.splice(rows.length,0,...[.5,0,-.5].map(t=>[t*top,course(crown,Math.abs(t*top))] as [number,number]));edge.push(...[-.5,0,.5].map(t=>[t*low,course(sill,Math.abs(t*low))] as [number,number]));
 const run=[0];for(let i=1;i<=edge.length;i++)run.push(run[i-1]+Math.hypot(edge[i%edge.length][0]-edge[i-1][0],edge[i%edge.length][1]-edge[i-1][1]));
 const rimAt=(u:number):[number,number]=>{const d=(u%1)*run.at(-1)!;let i=0;while(run[i+1]<d)i++;const k=(d-run[i])/(run[i+1]-run[i]||1),a=edge[i],b=edge[(i+1)%edge.length];return [mix(a[0],b[0],k),mix(a[1],b[1],k)];};
 const SHELL=[[-.0030,-.0008],[.0100,-.0022],[.0122,-.0062],[.0106,-.0120],[-.004,-.0230],[-.030,-.0240],[-.0745,-.0190]] as const;
 s.net({nu:phone?26:40,nv:SHELL.length-1,exact:true,closed:true,stuff:LACQUER,bind:o.bone,ends:[false,true],at:(u,v,out)=>{const [x,y]=rimAt(u),[a,b]=rimAt(u+.012),[c,d]=rimAt(u+.988),l=Math.hypot(a-c,b-d)||1,[wide,deep]=SHELL[Math.round(v*(SHELL.length-1))],/* At the snout the shell is pared down, or the jaw would be a block. */w=wide*(wide>0?mix(1,.55,smooth(-.045,-.090,y)):1)+(wide>0?.0016*(noise(x*70+seed,y*70)-.5):0),nx=(b-d)/l,ny=-(a-c)/l;
   // The outward side of a loop that climbs on the left and comes back on the right.
   if(wide>-.02)out.set(ax+x+nx*w,ay+y+ny*w,az+front(x,y)+deep);else{const k=1+wide/.075;out.set(ax+x*k,ay+y*k,az+back(x*k,y*k)+deep-.006);}},
  blend:[WOOD,(p,_u,v)=>v<.5?.7*smooth(.60,.74,noise(p.x*60,p.y*60,seed)):.35*smooth(.6,.75,noise(p.x*24,p.y*24,seed))]});
 // Ears: thick, cupped, black inside; one has lost its tip and shows the wood it is carved from.
 const CUP=[[0,-.0050],[.34,-.0036],[.60,.0022],[.80,.0072],[.95,.0040],[1,-.0030],[.86,-.0105],[.46,-.0150],[0,-.0168]] as const,ring=[...CUP,...CUP.slice(1,-1).reverse().map(([x,z])=>[-x,z] as const)],tall=.134;
 for(const d of [1,-1]){const cut=d===f?1-.036/tall:1,nv=phone?5:9,lean=d*.15+.04,cx=d*.0455,cy=.0660;
  s.net({nu:ring.length,nv,exact:true,closed:true,flip:true,ends:[true,true],stuff:WHITE,bind:o.bone,
   at:(u,v,out)=>{const [x,z]=ring[Math.round(u*ring.length)%ring.length],t=v*cut,taper=Math.max(.05,(1-t)**.80*(1+.20*Math.sin(Math.PI*t)))*(v?1:.72),w=.0325*taper,torn=d===f&&v===1?-.006*noise(x*1.6+seed,z*120)+.015*x*d:0,h=t*tall+torn,bend=d*.010*t*t,px=x*w+bend;
    out.set(ax+cx+px*Math.cos(lean)+h*Math.sin(lean),ay+cy+h*Math.cos(lean)-px*Math.sin(lean),/* It grows out of the brow, so its foot lies under the white. */az-.009-.008*smooth(.22,0,t)+z*mix(1.05,.42,t)-.10*h*t);},
   blend:[[GRIME,(p,_u,v)=>.7*smooth(.25,0,v)*noise(p.x*80,p.y*50,seed)],[LACQUER,(_p,u)=>{const i=Math.round(u*ring.length)%ring.length;return i>=5&&i<=11?1:0;}],[{...KURO,color:'#1b1614'},(_p,u,v)=>{const i=Math.round(u*ring.length)%ring.length,k=Math.min(i,ring.length-i);return k<=2?smooth(1.02,.86,v)*smooth(.12,.34,v):0;}],[WOOD,(p,_u,v)=>d===f?smooth(.93,.99,v):smooth(.6,.7,noise(p.x*50,p.y*50,seed+4))*smooth(.86,.98,v)]]});}
 if(o.cracked){
  // Too fine for the net of the face, so it is laid on as a thread of shadow that follows the relief.
  const path:[number,number][]=[[-.021,.074],[-.0165,.060],[-.019,.047],[-.0115,.036],[-.0125,.024],[-.0060,.013],[-.0085,-.002],[-.0040,-.016]];
  s.net({nu:1,nv:21,exact:true,stuff:HOLE,bind:o.bone,occlusion:0,at:(u,v,out)=>{const q=v*7,i=Math.min(6,Math.floor(q)),k=q-i,x=mix(path[i][0],path[i+1][0],k)+(u-.5)*mix(.0014,.0005,v),y=mix(path[i][1],path[i+1][1],k);out.set(ax+x,ay+y,az+front(x,y)+.0009);}});}
 // The knots by which it hangs on its cord.
 for(const d of [1,-1]){const x=d*.090,y=.052;s.ball([ax+x,ay+y,az-.030],[.0052,.0062,.0052],{around:6,steps:4,stuff:KURO,bind:o.bone});s.strand([[ax+x,ay+y,az-.030],[ax+x+d*.007,ay+y-.022,az-.032],[ax+x+d*.004,ay+y-.050-.012*(d*f+1),az-.036]],.0022,.0010,{steps:4,flat:.8,stuff:KURO,bind:o.bone});}
}
