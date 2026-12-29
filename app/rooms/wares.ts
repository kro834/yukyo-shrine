import type {MaterialKey} from '../world-materials.ts';
import {ALL,NY,NZ,PX,NX,PY,PZ,flowing,slack,type Craft,type V} from './craft.ts';
import {bowl,clog,coil,pad,tiedBox} from './things.ts';

/** What stands and hangs along the walls of a room, piece by piece. Each is made with the wall at z 0 behind it, the room towards −z,
 * its middle at x 0. `d` is what it takes of the floor; a piece of depth 0 hangs, and nobody can run into it. In every one of them a
 * single thing is not as it should be, and no more than one: two would be a joke. */
export type Hand={random:()=>number;between:(a:number,b:number)=>number;chance:(p:number)=>boolean;/** Free height of the room. */high:number};
export type Ware={w:number;d:number;h:number;/** Large and pale enough to be what one sees first from the door across. */focal?:true;make:(c:Craft,k:Hand)=>void};
const FRONT=NZ|PY,SIDES=ALL&~NY&~PZ;
const pick=<T,>(k:Hand,all:readonly T[])=>all[Math.floor(k.random()*all.length)];
/** Two cheeks, a back and boards: the skeleton of everything that holds rows. */
function shelves(c:Craft,w:number,h:number,d:number,boards:readonly number[],key:MaterialKey='wood',back:MaterialKey|null='dark'){
  for(const s of [-1,1])c.box(s*(w/2-.03),h/2,-d/2,.06,h,d,key,ALL&~NY);if(back)c.box(0,h/2,-.03,w-.12,h-.04,.03,back,NZ);
  for(const y of boards)c.box(0,y,-d/2,w-.12,.035,d-.02,key,ALL&~PX&~NX);c.box(0,h+.02,-d/2,w+.08,.045,d+.05,key);
}
/** A wide cloth over a rod: it falls in folds, and further on one side. */
const drape=(c:Craft,x:number,w:number,top:number,low:number,z:number,key:MaterialKey,seed:number)=>c.sheet(c.fine?9:4,c.fine?4:2,(u,v)=>[x+(u-.5)*w*(1-.05*v),top-(top-low)*v-.02*Math.sin(u*9+seed)*v,z-.012-.030*Math.sin(u*Math.PI*(5+seed%3)+seed)*(.35+v)],key);

export const WARES={
  /* ---- the old house ---- */
  goldscreen:{w:3.4,d:.46,h:1.75,focal:true,make(c,k){
    // Reeds under a moon on six leaves; the last leaf was put in with its back to the front.
    const n=6,w=.60,f=.36,run=w*Math.cos(f),h=1.68,wrong=k.chance(.5)?0:5,moon=1+Math.floor(k.random()*3);
    for(let i=0;i<n;i++)c.pose({x:(i-(n-1)/2)*run,z:-.24,ry:i%2?f:-f},()=>{c.box(0,h/2+.01,0,w-.05,h-.06,.02,i===wrong?'paper':'gold',NZ|PZ);for(const s of [-1,1]){c.box(s*(w/2-.014),h/2,0,.028,h,.032,'black',ALL&~NY);c.box(0,s>0?h-.014:.016,0,w-.05,.028,.032,'black');}
      if(i===wrong){for(const y of [.6,1.1])c.box(0,y,-.013,w-.06,.022,.012,'wood',FRONT);return;}
      for(let j=0;j<(c.fine?5:2);j++){const x=k.between(-.22,.22),y=k.between(.45,1.05),b=k.between(-.16,.16);c.sheet(1,c.fine?3:2,(u,v)=>[Math.max(-.27,Math.min(.27,x+b*v*v+(u-.5)*.022*(1-v*.8))),.05+y*v,-.0125],'dark',true);}
      if(i===moon)c.sheet(c.fine?16:9,1,(u,v)=>[Math.cos(u*6.2832)*.17*v,1.26-Math.sin(u*6.2832)*.17*v,-.0125],'paper',true);});
  }},
  alcove:{w:2.5,d:.5,h:2.5,focal:true,make(c,k){
    const h=2.42;c.box(0,.09,-.25,2.4,.18,.5,'dark',SIDES);c.box(0,.185,-.25,2.4,.014,.5,'black',FRONT);c.box(0,h/2+.09,-.02,2.4,h-.18,.03,'plaster',NZ);for(const s of [-1,1])c.box(s*1.2,h/2,-.24,.10,h,.12,'wood',ALL&~NY);c.box(0,h,-.24,2.6,.10,.13,'wood');c.box(0,h-.17,-.22,2.3,.2,.03,'paper',NZ);
    // Beside the scroll a pale field of the same size: another one has hung there for a long time.
    const x=k.chance(.5)?-.48:.48;c.box(x,1.42,-.045,.62,1.5,.008,'linen',NZ);c.box(x,1.42,-.053,.44,1.12,.006,'paper',NZ);for(const y of [.67,2.17])c.pole([x-.35,y,-.06],[x+.35,y,-.06],.019,'black',6);
    c.sheet(c.fine?18:10,1,(u,v)=>{const a=.7-u*5.6,r=.135+(v-.5)*(.045-.032*u);return [x+Math.cos(a)*r,1.50+Math.sin(a)*r,-.058];},'black',true);c.box(x+.13,1.08,-.058,.05,.05,.003,'red',NZ);
    c.box(-x,1.42,-.045,.62,1.5,.004,'linen',NZ);c.box(-x,2.2,-.05,.02,.02,.04,'steel');
    c.lathe([[.06,0],[.12,.10],[.11,.22],[.04,.31],[.055,.35]],c.fine?12:7,'pottery',{x:-x*.9,y:.19,z:-.27});c.limb([[-x*.9,.5,-.27],[-x*.9+.10,.78,-.30],[-x*.9-.05,1.02,-.24],[-x*.9+.08,1.22,-.28]],s=>.010-.007*s,4,'dark',false);
    if(c.fine)for(const [a,b] of [[.62,.16],[.8,-.2],[.95,.14]] as const)c.limb([[-x*.9+.03,a,-.28],[-x*.9+b,a+.14,-.32]],.005,3,'dark',false);
    bowl(c,{x:x,y:.19,z:-.30},.07,.05,'black','plaster');for(let i=0;i<3;i++)c.pose({x:-x*.9+k.between(-.25,.25),y:.197,z:-.30+k.between(-.12,.1),ry:k.random()*6},()=>c.box(0,0,0,.035,.004,.02,'red',PY));
  }},
  clothrack:{w:2.8,d:.42,h:1.8,focal:true,make(c,k){
    const h=1.72,w=2.4;for(const s of [-1,1]){c.box(s*w/2,h/2,-.21,.055,h,.055,'black',ALL&~NY);c.box(s*w/2,.035,-.21,.08,.07,.42,'black',ALL&~NY);}for(const y of [h,.62])c.box(0,y,-.21,w+(y>1?.34:0),.05,.045,'black');
    // Four lengths of cloth, cut to the same measure. One has gone on growing.
    const keys=(['red','linen','gold','paper','black','tatamiTrim'] as const),from=Math.floor(k.random()*6),long=Math.floor(k.random()*4);
    for(let i=0;i<4;i++){const x=-.87+i*.58,key=keys[(from+i*(i%2?1:2))%6];drape(c,x,.50,h+.03,i===long?.03:.52+k.between(-.03,.03),-.235,key,i+from);drape(c,x,.50,h+.03,.95,-.175,key,i+3);
      if(i===long)c.sheet(c.fine?6:3,c.fine?4:2,(u,v)=>[x+(u-.5)*.5+.12*v*v,.012+.03*Math.abs(Math.sin(v*7+u*3))*(1-v),-.25-v*.62],key);}
  }},
  stairchest:{w:2.3,d:.46,h:2,make(c,k){
    const flip=k.chance(.5)?1:-1,open=Math.floor(k.random()*4);c.pose({},()=>{for(let i=0;i<4;i++){const x=flip*(-.84+i*.56),h=.48*(i+1);c.box(x,h/2,-.23,.55,h,.46,'wood',SIDES);c.box(x,h+.012,-.235,.575,.024,.49,'dark');
      for(let j=0;j<=i;j++){const y=.48*j+.24,out=j===0&&i===open?.16:0;c.box(x,y,-.465-out/2,.49,.41,.018+out,'dark',ALL&~PZ);if(j%2){c.box(x,y,-.476-out,.012,.41,.012,'black',NZ);for(const s of [-1,1])c.box(x+s*.05,y,-.482,.03,.05,.014,'steel');}else c.box(x,y+.02,-.484-out,.15,.022,.016,'steel');}}
    const step=(i:number)=>({x:flip*(-.84+i*.56),y:.48*(i+1)+.024,z:-.23});tiedBox(c,.36,.22,.28,'red',{...step(1),ry:.1},'gold');bowl(c,step(0),.10,.07);c.lathe([[.07,0],[.11,.09],[.10,.20],[.035,.28],[.045,.32]],c.fine?10:6,'pottery',step(2));if(c.fine)pad(c,.42,.10,.32,'linen',step(3));});
  }},
  bowlshelf:{w:2.6,d:.4,h:1.85,make(c,k){
    shelves(c,2.5,1.8,.38,[.10,.55,1.0,1.42]);const n=c.fine?9:5,gap=Math.floor(k.random()*n);
    // Every bowl has its place, and one place is empty. The bowl stands on the floor before it, the right way up, wiped.
    for(let j=0;j<4;j++)for(let i=0;i<n;i++){if(j===2&&i===gap)continue;const x=-1.08+i*2.16/(n-1),y=[.10,.55,1.0,1.42][j]+.018;if(j===0)c.lathe([[.06,0],[.10,.10],[.09,.24],[.035,.30],[.04,.34]],c.fine?7:5,'pottery',{x,y,z:-.2});else c.lathe([[.035,0],[.085,.05],[.095,.10],[0,.05]],c.fine?8:5,(['black','paper','red'] as const)[j-1],{x,y,z:-.2});}
    bowl(c,{x:-1.08+gap*2.16/(n-1),z:-.62},.095,.09,'paper','paper');
  }},
  fans:{w:2.7,d:0,h:0,make(c,k){
    const n=5,shut=Math.floor(k.random()*n);for(let i=0;i<n;i++)c.pose({x:-1.08+i*.54,y:1.72+(i%2)*.36,z:-.035,rz:(i-2)*.10},()=>{if(i===shut){c.box(0,.12,0,.035,.40,.02,'black');return;}const key=(['gold','red','paper','gold','linen'] as const)[(i+shut)%5],m=c.fine?12:6;
      c.sheet(m,1,(u,v)=>{const a=.35+u*(Math.PI-.7),r=.10+.25*v;return [-Math.cos(a)*r,Math.sin(a)*r-.06,-.010*(Math.round(u*m)%2)];},key,true);for(const u of [0,.25,.5,.75,1]){const a=.35+u*(Math.PI-.7);c.bar([0,-.06,-.004],[-Math.cos(a)*.13,Math.sin(a)*.13-.06,-.004],.008,.006,'black');}});
  }},
  ema:{w:3,d:0,h:0,make(c,k){
    // Votive tablets: the wishes are on the side that one sees. One of them has been turned to the wall.
    for(const y of [1.28,1.80])c.box(0,y+.14,-.05,2.7,.045,.05,'wood');const n=c.fine?9:5,wrong=Math.floor(k.random()*n);
    for(let j=0;j<2;j++)for(let i=0;i<n;i++)c.pose({x:-1.15+i*2.3/(n-1),y:1.28+j*.52,z:-.085,rz:k.between(-.09,.09)},()=>{const back=j===1&&i===wrong;c.plate([[-.105,-.15],[.105,-.15],[.105,.02],[0,.075],[-.105,.02]],.014,back?'black':'wood');if(!back){c.box(0,-.06,-.009,.13,.10,.003,'paper',NZ);if(c.fine)for(let q=0;q<3;q++)c.box(-.04+q*.035,-.06,-.012,.008,.075-.02*(q%2),.002,'black',NZ);}c.box(0,.10,0,.010,.09,.008,'red',NZ|PX|NX);});
    const line=slack([-1.45,2.32,-.08],[1.45,2.32,-.08],.10,c.fine?10:6);c.limb(line,s=>.02+.03*Math.sin(Math.PI*s),c.fine?6:4,'rope',false);for(let i=0;i<4;i++)c.sheet(1,3,(u,v)=>[-1.05+i*.7+(u-.5)*.09+(Math.round(v*3)%2)*.05,2.24-v*.26,-.10],'paper');
  }},
  portraits:{w:2.9,d:0,h:0,focal:true,make(c,k){
    // The forebears under the lintel, each in a black frame. The pictures have faded to white, all but the one that hangs with its face to the wall.
    const n=5,wrong=Math.floor(k.random()*n);for(let i=0;i<n;i++)c.pose({x:-1.16+i*.58,y:2.02,z:-.07,rx:-.13},()=>{const w=.44,h=.56;for(const s of [-1,1]){c.box(s*(w/2-.02),0,0,.04,h,.03,'black');c.box(0,s*(h/2-.02),0,w-.08,.04,.03,'black');}if(i===wrong){c.box(0,0,-.008,w-.08,h-.08,.01,'wood',NZ);for(const s of [-1,1])c.bar([s*.1,.18,-.016],[-s*.1,-.18,-.016],.03,.006,'paper');return;}
      c.box(0,0,.004,w-.08,h-.08,.006,'paper',NZ);c.sheet(c.fine?14:8,1,(u,v)=>[Math.cos(u*6.2832)*.125*v,-Math.sin(u*6.2832)*.17*v,-.001],'linen',true);c.box(0,h/2+.06,.02,.012,.14,.006,'red',NZ);});
    c.box(0,1.70,-.05,2.8,.05,.07,'dark');
  }},
  medicine:{w:1.9,d:.58,h:1.7,make(c,k){
    c.box(0,.80,-.21,1.8,1.6,.42,'wood',SIDES);c.box(0,1.62,-.22,1.88,.04,.47,'dark');const nx=c.fine?9:6,ny=c.fine?7:5,w=1.7/nx,h=1.42/ny,open=Math.floor(k.random()*nx*ny*.6);
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const x=-.85+(i+.5)*w,y=.12+(j+.5)*h,out=j*nx+i===open?.17:.012;c.box(x,y,-.42-out/2,w-.022,h-.022,out,'dark',out>.1?ALL&~PZ&~PY:NZ);c.box(x,y+h*.14,-.427-out+.004,w*.44,h*.26,.004,'paper',NZ);c.box(x,y-h*.22,-.428-out,.032,.014,.018,'steel',FRONT);}
    c.lathe([[.08,0],[.09,.04],[.02,.07],[.02,.18],[.09,.20]],c.fine?9:6,'gold',{x:-.5,y:1.64,z:-.22});c.box(.35,1.70,-.22,.42,.12,.28,'black');if(c.fine)for(let i=0;i<4;i++)c.pose({x:.33+i*.012,y:1.775+i*.012,z:-.22,ry:.1*i},()=>c.box(0,0,0,.26,.010,.20,'paper'));
  }},
  paperlamps:{w:2.3,d:.4,h:1.95,focal:true,make(c,k){
    const h=1.86;for(const s of [-1,1]){c.box(s*1.05,h/2,-.2,.06,h,.06,'dark',ALL&~NY);c.box(s*1.05,.04,-.2,.10,.08,.4,'dark',ALL&~NY);}for(const y of [h,1.0])c.box(0,y,-.2,2.3,.05,.05,'dark');const n=c.fine?10:6,gone=Math.floor(k.random()*8);
    for(let j=0;j<2;j++)for(let i=0;i<4;i++){const x=-.76+i*.505,y=[.28,1.12][j];c.box(x,y+.69-(j?.0:.0),-.2,.008,.06,.008,'black');if(j*4+i===gone){c.lathe([[.10,.62],[.11,.64],[.11,.67],[0,.67]],n,'black',{x,y,z:-.2});continue;}c.lathe([[.10,.04],[.165,.16],[.175,.33],[.165,.50],[.10,.62]],n,j*4+i===(gone+3)%8?'red':'paper',{x,y,z:-.2});c.lathe([[0,.0],[.10,.0],[.105,.05]],n,'black',{x,y,z:-.2});c.lathe([[.105,.60],[.11,.66],[0,.66]],n,'black',{x,y,z:-.2});}
  }},
  trays:{w:1.8,d:.5,h:1.5,make(c,k){
    for(const [x,n] of [[-.6,9],[0,6],[.6,4]] as const)for(let i=0;i<n;i++)c.pose({x:x+k.between(-.012,.012),y:.015+i*.145,z:-.25,ry:k.between(-.05,.05)},()=>{c.box(0,.105,0,.42,.025,.42,'black',ALL&~NY);c.box(0,.128,0,.44,.03,.44,'red',SIDES|PZ);c.box(0,.045,0,.30,.09,.30,'black',NZ|PX|NX);});
    c.pose({x:.6,y:.015+4*.145,z:-.25},()=>{bowl(c,{x:-.09,y:0,z:-.06},.06,.05);bowl(c,{x:.09,y:0,z:-.06},.05,.04);c.pole([-.13,.006,-.15],[.13,.006,-.15],.004,'red',3);});
  }},
  kotos:{w:1.9,d:.4,h:2,make(c,k){
    const n=3,bare=Math.floor(k.random()*n);for(let i=0;i<n;i++)c.pose({x:-.60+i*.60,z:-.33,rx:.155,rz:k.between(-.03,.03)},()=>{const h=1.82;c.sheet(c.fine?6:3,1,(u,v)=>[(u-.5)*.25,h*v+.02,-.045*Math.sin(Math.PI*u)-.03],'wood',true);for(const s of [-1,1])c.box(s*.125,h/2+.02,-.012,.012,h,.05,'black',ALL&~NY);c.box(0,.05,-.05,.26,.06,.06,'black');c.box(0,h-.04,-.05,.26,.06,.06,'black');c.box(0,.02+h/2,.004,.25,h,.006,'dark');
      if(i===bare)return;for(let j=0;j<(c.fine?7:4);j++){const x=-.09+j*.18/(c.fine?6:3);c.bar([x,.08,-.088],[x,h-.06,-.088],.004,.003,'gold');if(c.fine)c.box(x,.55+j*.13,-.078,.016,.05,.03,'paper',NZ|PY|NX);}});
    // The strings that are missing lie before it, wound round a stick.
    c.pose({x:-.60+bare*.60,y:.02,z:-.66,ry:.4},()=>{c.pole([-.14,0,0],[.14,0,0],.012,'wood',4);c.pole([-.06,0,0],[.06,0,0],.026,'gold',c.fine?8:5);});
  }},
  braziers:{w:2.5,d:.5,h:.6,make(c,k){
    const n=5,warm=Math.floor(k.random()*n);for(let i=0;i<n;i++)c.pose({x:-.96+i*.48,z:-.25},()=>{const m=c.fine?14:8,key=(i%2?'tile':'pottery') as MaterialKey;c.lathe([[.13,0],[.20,.06],[.215,.22],[.20,.32],[.175,.32],[.17,.24]],m,key);c.lathe([[.172,.23],[.10,.27],[0,i===warm?.25:.29]],m,'plaster');if(i===warm)return;c.pole([.05,.26,.03],[.13,.52,.06],.006,'steel',3);c.pole([.07,.26,.0],[.14,.52,.03],.006,'steel',3);});
    // In one of them the ash keeps the print of a hand's edge, and the tongs lie on the floor.
    c.pose({x:-.96+warm*.48,y:.008,z:-.66,ry:1.1},()=>{for(const q of [-.02,.02])c.box(0,0,q,.28,.010,.010,'steel');});c.box(0,.02,-.25,2.45,.03,.48,'dark',FRONT|PX|NX);
  }},
  candlesticks:{w:2.3,d:.36,h:1.5,focal:true,make(c,k){
    const n=7,none=Math.floor(k.random()*n);for(let i=0;i<n;i++){const x=-.96+i*.32,h=.62+.11*(3-Math.abs(i-3))+.0,m=c.fine?9:5;c.lathe([[.0,.05],[.11,.04],[.12,0]].reverse() as [number,number][],m,'black',{x,z:-.19});c.pole([x,.04,-.19],[x,h,-.19],.013,'black',5);c.lathe([[.015,h-.02],[.075,h],[.07,h+.012],[0,h+.012]],m,'black',{x,z:-.19});if(i===none)continue;c.lathe([[.026,h+.01],[.034,h+.26],[.02,h+.27],[0,h+.262]],m,i%2?'red':'paper',{x,z:-.19});c.box(x,h+.285,-.19,.005,.035,.005,'black');}
  }},
  scrollcase:{w:2.2,d:.48,h:1.8,make(c,k){
    const nx=c.fine?8:6,ny=c.fine?5:4,w=2.0/nx,h=1.6/ny;c.box(0,.90,-.03,2.06,1.7,.03,'black',NZ);for(let i=0;i<=nx;i++)c.box(-1.0+i*w,.90,-.2,.022,1.66,.38,'dark',NZ|PX|NX);for(let j=0;j<=ny;j++)c.box(0,.10+j*h,-.2,2.06,.022,.40,'dark',FRONT|NY);c.box(0,1.74,-.21,2.16,.05,.44,'wood');c.box(0,.05,-.2,2.06,.10,.36,'dark',NZ);
    const out=Math.floor(k.random()*nx);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){if(k.chance(.16)||j===2&&i===out)continue;const x=-1.0+(i+.5)*w,y=.112+j*h,m=5,e=k.between(-.04,.03);for(const [a,b] of c.fine?[[-.045,.042],[.045,.042],[0,.115]] as const:[[0,.05]] as const)c.pose({x:x+a,y:y+b,z:-.40+e,rx:-Math.PI/2},()=>{c.lathe([[.044,-.10],[.044,.0],[0,.0]],m,'paper');if(b>.05)c.lathe([[.012,0],[.014,.03],[0,.03]],4,(i+j)%4?'black':'red');});}
    // One scroll has been drawn out over the floor as far as it goes. There is nothing on it.
    const x=-1.0+(out+.5)*w,l=1.05;c.sheet(1,c.fine?8:4,(u,v)=>[x+(u-.5)*.26+.10*v*v,.006+.05*(1-v)**8+.008*Math.sin(v*9),-.42-l*v*.55],'paper');c.pole([x-.04,.03,-1.0],[x+.24,.03,-1.0],.024,'paper',c.fine?7:5);
  }},
  bales:{w:2.1,d:.62,h:1.4,make(c,k){
    const at=(x:number,y:number)=>c.pose({x,y,z:-.32,rx:Math.PI/2,ry:0},()=>{const m=c.fine?11:7;c.lathe([[0,-.30],[.19,-.30],[.235,-.2],[.235,.2],[.19,.30],[0,.30]],m,'tatami');for(const z of c.fine?[-.16,0,.16]:[0])c.hoop(.238,.016,'rope',{y:z},m,3);});
    for(let i=0;i<4;i++)at(-.75+i*.5,.24);for(let i=0;i<3;i++)at(-.5+i*.5,.66);if(k.chance(.6))at(-.25,1.08);else for(let i=0;i<2;i++)at(-.25+i*.5,1.08);
    c.sheet(c.fine?9:6,1,(u,v)=>[.72+Math.cos(u*6.2832)*.26*v,.004+.05*(1-v),-.72+Math.sin(u*-6.2832)*.17*v],'paper',true);
  }},
  /* ---- the small town ---- */
  shoelockers:{w:2.5,d:.42,h:1.5,make(c,k){
    const nx=c.fine?8:6,ny=5,w=2.3/nx,h=1.36/ny;c.box(0,.74,-.02,2.36,1.4,.03,'black',NZ);for(let i=0;i<=nx;i++)c.box(-1.15+i*w,.74,-.20,.028,1.42,.38,'wood',NZ|PX|NX);for(let j=0;j<=ny;j++)c.box(0,.05+j*h,-.20,2.36,.028,.40,'wood',FRONT|NY);c.box(0,1.47,-.21,2.46,.04,.44,'wood');
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const q=k.random();if(q<.22)continue;const x=-1.15+(i+.5)*w,y=.064+j*h,key=(['paper','black','red','paper','linen'] as const)[Math.floor(q*19)%5];for(const s of [-1,1]){c.box(x+s*w*.2,y+.035,-.23,w*.28,.05,.22,key,FRONT|PX|NX);c.box(x+s*w*.2,y+.075,-.17,w*.27,.06,.10,key,NZ|PY);}}
    // One pair waits outside, for feet that would come out of the wall.
    for(const s of [-1,1])c.pose({x:.3+s*.075,z:-.72},()=>{c.box(0,.03,0,.085,.055,.24,'paper',ALL&~NY);c.box(0,.075,-.06,.082,.05,.11,'paper',ALL&~NY);});
  }},
  bicycle:{w:1.9,d:.62,h:1.1,make(c,k){
    c.pose({z:-.42,rx:.12,x:k.between(-.05,.05)},()=>{const n=c.fine?20:11,wheel=(x:number,ry:number)=>c.pose({x,y:.33,ry},()=>{c.hoop(.31,.020,'black',{rx:Math.PI/2},n,c.fine?5:3);c.hoop(.285,.008,'steel',{rx:Math.PI/2},n,3);for(let i=0;i<(c.fine?7:4);i++){const a=i/(c.fine?7:4)*Math.PI;c.bar([Math.cos(a)*.28,Math.sin(a)*.28,0],[-Math.cos(a)*.28,-Math.sin(a)*.28,0],.005,.005,'steel');}});
      // The front wheel is turned: it looks at whoever comes in.
      const s=c.fine?5:3,t=(p:V,q:V,r=.015,key:MaterialKey='dark')=>c.pole(p,q,r,key,s);wheel(-.55,0);wheel(.55,.75);t([-.55,.33,0],[-.10,.30,0]);t([-.10,.30,0],[-.22,.82,0]);t([-.55,.33,0],[-.21,.74,0],.010);t([-.10,.30,0],[.40,.66,0]);t([-.18,.62,0],[.40,.80,0]);t([.55,.33,0],[.37,.96,0]);
      c.limb([[.46,.98,-.27],[.36,1.02,-.20],[.37,.98,0],[.30,1.02,.18],[.40,.98,.27]],.012,s,'steel');c.box(-.23,.87,0,.25,.055,.15,'black');c.box(-.58,.70,0,.34,.02,.15,'steel');c.box(-.10,.30,-.05,.20,.02,.02,'steel');c.hoop(.08,.010,'steel',{x:-.10,y:.30,z:-.03,rx:Math.PI/2},c.fine?12:7,3);
      c.pose({x:.62,y:.72,z:-.02,ry:.3},()=>{for(const q of [-1,1]){c.box(q*.13,.11,0,.012,.22,.24,'rope');c.box(0,.11,q*.12,.26,.22,.012,'rope');}c.box(0,.01,0,.26,.012,.24,'rope');c.box(.02,.18,0,.16,.10,.12,'paper');});});
  }},
  notices:{w:2.6,d:0,h:0,focal:true,make(c,k){
    // Search notices, one above the other for years. The picture is cut out of every one.
    c.box(0,1.55,-.03,2.4,1.15,.04,'dark',NZ);for(const s of [-1,1]){c.box(s*1.2,1.55,-.045,.07,1.25,.07,'wood');c.box(0,1.55+s*.6,-.045,2.4,.07,.07,'wood');}c.box(0,2.24,-.10,2.62,.035,.22,'wood');
    const n=c.fine?22:11;for(let i=0;i<n;i++){const x=-1.0+(i%11)*.2+k.between(-.03,.03),y=1.30+(i>10||!c.fine&&i%2?.52:0)+k.between(-.06,.06);c.pose({x,y,z:-.056-i*.0012,rz:k.between(-.10,.10)},()=>{const w=k.between(.17,.24),h=w*1.4,key=i%7===3?'linen':'paper';c.box(0,0,0,w,h,.002,key,NZ);c.box(0,h*.16,-.0012,w*.52,h*.34,.001,'black',NZ);if(c.fine)for(const q of [-.14,-.24,-.34])c.box(0,h*q,-.0012,w*.7,.008,.001,'dark',NZ);});}
    c.sheet(2,3,(u,v)=>[.62+(u-.5)*.21,1.18-v*.27,-.075-.13*v*v],'paper');
  }},
  shop:{w:2.8,d:.46,h:2,make(c,k){
    const top=1.92;shelves(c,2.7,top,.42,[.12,.60,1.05,1.50]);const n=c.fine?12:7;
    // The labels of a whole row look at the wall.
    const wrong=1+Math.floor(k.random()*3);for(let j=0;j<4;j++)for(let i=0;i<n;i++){const q=k.random();if(q<.12)continue;const x=-1.2+i*2.4/(n-1),y=[.12,.60,1.05,1.50][j]+.018,z=-.22+k.between(-.03,.03);if(j===0){if(i%2)c.box(x,y+.14,z,.30,.28,.28,q<.5?'wood':'paper',FRONT|PX|NX);continue;}
      if(j===wrong){c.box(x,y+.11,z,.145,.22,.15,'steel',FRONT|PX|NX);continue;}if((i+j)%3===0){c.lathe([[.065,0],[.075,.03],[.075,.17],[.05,.20]],c.fine?8:5,'glass',{x,y,z});c.lathe([[.055,.20],[.055,.235],[0,.24]],c.fine?8:5,'red',{x,y,z});}else{const h=.16+.10*k.random();c.box(x,y+h/2,z,.14,h,.12,q<.45?'red':q<.8?'paper':'gold',FRONT|PX|NX);c.box(x,y+h*.55,z-.062,.09,h*.4,.003,q<.45?'paper':'red',NZ);}}
    c.box(0,top+.20,-.36,2.2,.32,.035,'paper');for(const s of [-1,1])c.box(0,top+.20+s*.17,-.36,2.26,.03,.05,'dark');c.box(-.55,top+.20,-.382,.5,.05,.004,'black',NZ);c.box(.45,top+.20,-.382,.6,.05,.004,'black',NZ);
  }},
  farmtools:{w:2.8,d:0,h:0,make(c,k){
    c.box(0,2.02,-.04,2.7,.09,.05,'wood');const s=c.fine?6:4,pole=(x:number,y1:number,y2:number)=>c.pole([x,y1,-.09],[x+k.between(-.02,.02),y2,-.09],.016,'wood',s);for(let i=0;i<8;i++)c.box(-1.2+i*.343,2.02,-.09,.02,.02,.08,'dark');
    // Rake, hoe, fork; and where the sickle hung only its shape is left, paler than the board.
    pole(-1.2,.62,2.05);c.box(-1.2,.62,-.09,.42,.035,.03,'wood');for(let i=0;i<7;i++)c.box(-1.38+i*.06,.57,-.12,.014,.10,.014,'dark');pole(-.72,.55,2.05);c.pose({x:-.72,y:.60,z:-.12,rx:.5},()=>c.box(0,-.08,0,.17,.26,.014,'steel'));pole(-.40,.70,2.05);for(const q of [-1,0,1])c.bar([-.40+q*.07,.70,-.09],[-.40+q*.08,.38,-.10],.014,.014,'steel');
    c.box(.05,1.62,-.075,.10,.62,.012,'paper',NZ);c.box(.13,1.92,-.075,.20,.07,.012,'paper',NZ);
    for(const [x,y,r] of [[.62,1.66,.27],[1.10,1.36,.25]] as const)c.lathe([[r,0],[r*.55,.10],[.03,.19],[0,.19]],c.fine?14:8,'rope',{x,y,z:-.05,rx:-Math.PI/2});
    c.pose({x:.62,y:.88,z:-.09,rx:Math.PI/2},()=>{for(let i=0;i<3;i++)c.hoop(.20+.02*i,.022,'rope',{y:.02*i},c.fine?14:8,3);});
  }},
  desks:{w:2.2,d:.62,h:1.95,focal:true,make(c,k){
    const desk=(x:number,y:number,z:number,flip=false)=>c.pose(flip?{x,y:y+.70,z,rz:Math.PI}:{x,y,z},()=>{c.box(0,.69,0,.62,.03,.42,'wood');c.box(0,.60,.01,.52,.10,.34,'dark',ALL&~PY);for(const a of [-1,1]){for(const b of [-1,1])c.box(a*.27,.34,b*.17,.024,.68,.024,'steel',ALL&~NY&~PY);c.box(a*.27,.02,0,.024,.024,.40,'steel');}});
    for(let i=0;i<3;i++)desk(-.72+i*.72,0,-.30);desk(-.72,.72,-.30,true);desk(0,.72,-.30,true);const y=.705;
    // On the one that was left standing alone: a vase, white flowers, as on the desk of a child that will not come back.
    c.lathe([[.035,0],[.05,.05],[.045,.13],[.025,.17],[.03,.19]],c.fine?9:6,'glass',{x:.72,y,z:-.30});for(let i=0;i<(c.fine?5:3);i++){const a=i*1.3,p:V=[.72+Math.cos(a)*.07,y+.36+.05*Math.sin(i*2),-.30+Math.sin(a)*.07];c.limb([[.72,y+.16,-.30],p],.004,3,'tatamiTrim',false);c.lathe([[0,-.02],[.035,0],[.045,.022],[0,.012]],c.fine?7:5,'paper',{x:p[0],y:p[1],z:p[2],rz:Math.cos(a)*-.5,rx:Math.sin(a)*.5});}
    c.pose({x:.60,y:y+.004,z:-.40,ry:.2},()=>c.box(0,0,0,.15,.006,.21,'paper',PY|NZ));c.pose({y:1.44,x:-.4,z:-.3,ry:.15},()=>{c.box(0,.02,0,.40,.03,.38,'wood');for(const a of [-1,1])for(const b of [-1,1])c.box(a*.17,.22,b*.16,.022,.40,.022,'steel');});void k;
  }},
  washing:{w:3,d:.4,h:1.9,focal:true,make(c,k){
    for(const s of [-1,1]){c.pole([s*1.38,0,-.2],[s*1.34,1.88,-.2],.022,'wood');for(const b of [-1,1])c.bar([s*1.36,.5,-.2],[s*1.36,.02,-.2+b*.19],.022,.022,'wood');}c.pole([-1.48,1.84,-.2],[1.48,1.84,-.2],.018,'tatamiTrim');
    // Seven towels of one size, wrung and hung; the last one is no larger than a hand.
    const red=Math.floor(k.random()*6);for(let i=0;i<7;i++){const small=i===6,w=small?.11:.30;drape(c,-1.16+i*.375+(small?-.05:0),w,1.86,small?1.66:1.02+k.between(-.05,.05),-.215,i===red?'red':i%3===1?'linen':'paper',i);if(c.fine)for(const s of [-1,1])c.box(-1.16+i*.375+(small?-.05:0)+s*w*.36,1.855,-.235,.014,.07,.02,'wood');}
  }},
  television:{w:1.6,d:.5,h:1.3,make(c,k){
    // The set was turned to the wall, and its cord leads nowhere. On its back lies a doily, for the vase.
    c.box(0,.24,-.26,1.3,.48,.42,'wood',SIDES);c.box(0,.495,-.26,1.36,.03,.46,'dark');for(const x of [-.32,.32]){c.box(x,.26,-.474,.58,.34,.012,'dark',NZ);c.box(x,.26,-.484,.10,.02,.012,'steel');}c.pose({y:.51,z:-.26,x:.1,ry:k.between(-.08,.08)},()=>{c.box(0,.27,.04,.74,.52,.30,'black',ALL&~NY);c.box(0,.27,-.13,.44,.34,.06,'dark');for(let i=0;i<5;i++)c.box(0,.15+i*.055,-.163,.34,.014,.006,'black',NZ);c.box(.26,.40,-.114,.10,.07,.006,'paper',NZ);
      c.sheet(c.fine?10:6,1,(u,v)=>[Math.cos(u*6.2832)*.17*v,.535,.02-Math.sin(u*6.2832)*.12*v],'paper',true);c.lathe([[.03,.535],[.05,.60],[.02,.66],[.03,.69]],c.fine?8:5,'glass',{z:.02});});
    c.limb(flowing([[.2,.62,-.42],[.45,.3,-.52],[.6,.02,-.60],[.35,.012,-.80],[.7,.012,-.86]],3),.009,3,'black');
  }},
  clocks:{w:2.7,d:0,h:0,focal:true,make(c,k){
    // Every clock of the town. They stopped at the same minute; one has only the minute.
    const n=7,odd=Math.floor(k.random()*n);for(let i=0;i<n;i++)c.pose({x:-1.14+i*.38,y:1.62+.30*((i*3)%4)/3+.08*(i%2),z:-.03,rx:-Math.PI/2},()=>{const r=.12+.045*((i*5)%3)/2,m=c.fine?14:8;c.lathe([[r+.03,0],[r+.03,.05],[r,.06]],m,i%3?'dark':'black');c.lathe([[r,.045],[0,.045]],m,'paper');const hand=(a:number,l:number,w:number)=>c.pose({y:.052,ry:a},()=>c.box(0,0,-l/2,w,.004,l,'black',PY));hand(-.62,r*.85,.010);if(i!==odd)hand(1.9,r*.55,.014);});
    if(c.fine)for(let i=0;i<n;i+=3)c.pose({x:-1.14+i*.38,y:1.62+.30*((i*3)%4)/3+.08*(i%2)-.30,z:-.045},()=>{c.box(0,0,0,.17,.30,.07,'dark');c.box(0,0,-.037,.12,.24,.004,'black',NZ);c.lathe([[0,-.012],[.03,-.008],[.03,.008],[0,.012]],8,'gold',{y:-.04,z:-.045,rx:Math.PI/2});});
  }},
  crates:{w:1.9,d:.52,h:1.15,make(c,k){
    const crate=(x:number,y:number,ry:number,full:boolean)=>c.pose({x,y,z:-.27,ry},()=>{for(const b of [-1,1])for(const q of [.05,.15,.25])c.box(0,q,b*.19,.54,.075,.014,'wood');for(const a of [-1,1])c.box(a*.265,.15,0,.014,.30,.37,'wood');c.box(0,.02,0,.52,.02,.36,'dark',PY);if(full)for(let i=0;i<(c.fine?6:3);i++)c.lathe([[.045,.03],[.048,.24],[.018,.33],[.020,.38]],c.fine?7:5,i===4?'paper':'glass',{x:-.18+(i%3)*.18,z:i<3?-.09:.09});});
    crate(-.62,0,.03,false);crate(-.03,0,-.04,true);crate(.60,0,.06,true);crate(-.58,.31,-.06,true);crate(.02,.42,.09,false);c.box(-.62,.66,-.27,.001,.001,.001,'wood');void k;
  }},
  /* ---- below ground ---- */
  pipes:{w:3.3,d:.34,h:1.75,make(c,k){
    const n=c.fine?10:6,r=(y:number,q:number)=>{c.pole([-1.65,y,-.17],[1.65,y,-.17],q,'rust',n);for(const x of [-1.2,0,1.2])c.pole([x-.035,y,-.17],[x+.035,y,-.17],q*1.45,'steel',n);};r(.42,.12);r(1.42,.085);c.pole([-.62,.42,-.17],[-.62,1.42,-.17],.06,'rust',n);c.pole([.72,1.42,-.17],[.72,2.35,-.17],.06,'rust',n);
    for(const x of [-1.45,.35,1.45])c.box(x,.70,-.06,.07,1.4,.06,'steel',SIDES);
    // Three wheels are shut. The fourth has been turned until its spindle came out.
    for(const [x,y] of [[-.62,.95],[.72,1.85],[.30,.42]] as const){c.pole([x,y,-.17],[x,y,-.36],.018,'steel',5);c.hoop(.115,.016,'red',{x,y,z:-.36,rx:Math.PI/2},c.fine?14:8,4);for(const a of [0,1])c.pose({x,y,z:-.36,rz:a*Math.PI/2+k.random()},()=>c.box(0,0,0,.22,.018,.014,'red'));}
    c.pose({x:-1.05,y:.012,z:-.62,ry:1},()=>{c.hoop(.115,.016,'red',{},c.fine?14:8,4);c.box(0,0,0,.22,.014,.018,'red');});for(const x of [-1.05,1.02])c.pose({x,y:1.66,z:-.20,rx:-Math.PI/2},()=>{c.lathe([[0,-.03],[.10,-.03],[.105,.03],[.09,.035]],n,'steel');c.lathe([[.09,.03],[0,.03]],n,'paper');c.box(.02,.033,.02,.075,.003,.008,'black');});
  }},
  barrels:{w:2.4,d:.56,h:1.5,make(c,k){
    const one=(x:number,y:number,lid=true)=>c.pose({x,y,z:-.28,ry:k.random()*6},()=>{const n=c.fine?12:7;c.lathe([[.20,0],[.255,.20],[.265,.36],[.255,.52],[.205,.72],[.185,.72],[.185,.68],[0,.68]].slice(0,lid?8:6) as [number,number][],n,'wood');if(!lid)c.lathe([[.185,.72],[.22,.45],[0,.44]],n,'black');for(const [r,q] of [[.232,.12],[.268,.30],[.262,.46],[.228,.62]].slice(0,c.fine?4:2))c.hoop(r,.010,'steel',{y:q},n,3);});
    for(let i=0;i<4;i++)one(-.86+i*.575,0,i!==2);one(-.57,.73);c.pose({x:.30,y:.35,z:-.62,rx:.28},()=>c.lathe([[0,0],[.20,0],[.20,.025],[0,.025]],c.fine?12:7,'wood',{rx:Math.PI/2}));
  }},
  oars:{w:1.9,d:.42,h:2.4,make(c,k){
    const n=6,wrong=Math.floor(k.random()*n);for(let i=0;i<n;i++)c.pose({x:-.75+i*.30,z:-.34,rx:.135,rz:k.between(-.03,.03)},()=>{const up=i===wrong;c.pose(up?{y:2.32,rz:Math.PI}:{},()=>{c.pole([0,0,0],[0,1.55,0],.027,'dark',c.fine?6:4);c.plate([[-.03,1.5],[.03,1.5],[.085,1.75],[.08,2.25],[0,2.32],[-.08,2.25],[-.085,1.75]],.022,'linen');c.box(0,2.0,0,.168,.09,.026,'black');});});
    c.box(0,1.72,-.10,1.85,.07,.06,'dark');coil(c,{x:.72,z:-.62},.22,3,.02);
  }},
  ropes:{w:2.7,d:0,h:0,make(c,k){
    c.box(0,1.98,-.04,2.6,.14,.05,'wood');const n=5,long=Math.floor(k.random()*n);for(let i=0;i<n;i++){const x=-1.06+i*.53;c.pole([x,1.98,-.05],[x,2.02,-.19],.018,'dark',4);if(i===long){c.limb(flowing([[x-.03,2.0,-.13],[x+.04,1.2,-.11],[x-.05,.4,-.12],[x+.02,.03,-.22],[x-.25,.02,-.55],[x+.1,.02,-.85]],c.fine?4:2),.017,c.fine?5:3,'rope');continue;}
      for(let j=0;j<(c.fine?3:2);j++)c.limb(Array.from({length:c.fine?15:9},(_,q)=>{const a=q/(c.fine?14:8)*6.2832,l=.30+.03*j+.04*(i%3);return [x+Math.sin(a)*(.115+.012*j),2.0-l+Math.cos(a)*l,-.10-.026*j] as V;}),.016,c.fine?4:3,i%3===1?'steel':'rope',false);c.box(x,1.62,-.13,.27,.05,.11,i%3===1?'steel':'rope');}
  }},
  tapers:{w:2.5,d:.44,h:1.35,focal:true,make(c,k){
    // A ledge of burnt down candles. Nobody has counted them but the one that stands in front has never been lit.
    c.box(0,.21,-.22,2.4,.42,.44,'stone',SIDES);c.box(0,.55,-.13,2.4,.26,.26,'stone',SIDES);const n=c.fine?34:12;for(let i=0;i<n;i++){const up=i%2,x=k.between(-1.12,1.12),z=up?-.13+k.between(-.08,.08):-.35+k.between(-.05,.05),y=up?.68:.42,h=k.between(.04,.26)*(k.chance(.2)?1.7:1),r=k.between(.022,.045);c.lathe([[r*2.1,0],[r*1.1,.018],[r,h],[0,h-.012]],c.fine?6:4,'paper',{x,y,z});if(c.fine)c.box(x,y+h+.008,z,.004,.028,.004,'black');}
    for(let i=0;i<(c.fine?7:3);i++){const x=k.between(-1.1,1.1),l=k.between(.12,.36);c.limb([[x,.425,-.425],[x+.01,.41,-.447],[x,.42-l,-.449]],s=>.022*(1.1-s*.6),c.fine?5:3,'paper',false);}c.lathe([[.03,0],[.03,.42],[.004,.43],[.004,.46]],c.fine?8:5,'red',{x:k.between(-.7,.7),z:-.62});
  }},
  cairns:{w:2.45,d:.5,h:.9,make(c,k){
    const n=5,low=Math.floor(k.random()*n);for(let i=0;i<n;i++){const m=i===low?2:c.fine?7:4;let y=0;for(let j=0;j<m;j++){const r=.20-.021*j*(c.fine?1:1.7),h=.105-.008*j;c.lathe([[r*.55,0],[r,h*.35],[r*.92,h*.75],[r*.3,h],[0,h]],c.fine?8:5,'stone',{x:-.9+i*.45+k.between(-.018,.018),y,z:-.25+k.between(-.018,.018),ry:j*1.3,rx:k.between(-.05,.05)});y+=h*.92;}if(i===low)for(let j=0;j<(c.fine?4:2);j++)c.lathe([[.05,0],[.11,.03],[.09,.06],[0,.08]],c.fine?7:5,'stone',{x:-.9+i*.45+k.between(-.25,.25),z:-.62+k.between(-.12,.06),ry:j});}
  }},
  tally:{w:2.4,d:0,h:0,focal:true,make(c,k){
    // Days, by fives, on a board that was limed over whenever it was full.
    c.box(0,1.50,-.03,2.2,1.15,.035,'plaster',NZ);for(const s of [-1,1]){c.box(s*1.1,1.50,-.045,.06,1.2,.06,'wood');c.box(0,1.50+s*.59,-.045,2.2,.06,.06,'wood');}const nx=c.fine?7:5,ny=c.fine?4:3,last=nx*ny-1-Math.floor(k.random()*3);
    for(let i=0;i<=last;i++){const x=-.96+(i%nx)*1.95/nx,y=1.92-Math.floor(i/nx)*.86/(ny-1);for(let j=0;j<(i===last?3:4);j++)c.pose({x:x+j*.045,y:y+k.between(-.008,.008),z:-.05,rz:k.between(-.10,.10)},()=>c.box(0,0,0,.011,.17,.003,'black',NZ));if(i<last)c.pose({x:x+.068,y,z:-.053,rz:1.05},()=>c.box(0,0,0,.011,.25,.003,'red',NZ));}
    c.box(.7,.89,-.10,.14,.03,.07,'wood');c.box(.70,.915,-.10,.06,.02,.02,'black');
  }},
  boots:{w:2.1,d:.46,h:.45,make(c,k){
    const n=6,wrong=Math.floor(k.random()*n);c.box(0,.03,-.23,2.05,.06,.44,'dark',SIDES);for(let i=0;i<n;i++)c.pose({x:-.85+i*.34,y:.06,z:-.22,ry:i===wrong?0:Math.PI},()=>{for(const s of [-1,1]){const x=s*.065;c.lathe([[.045,.04],[.05,.14],[.058,.36],[.05,.36],[.045,.2]],c.fine?8:5,'black',{x,z:.03});c.box(x,.035,-.02,.09,.07,.24,'black',ALL&~NY);c.box(x,.012,-.02,.096,.022,.25,'red',NZ|PX|NX|PZ);}});
    c.box(0,1.55,-.04,2.05,.10,.04,'wood');for(let i=0;i<n;i++)if(i!==wrong){c.box(-.85+i*.34,1.55,-.09,.018,.018,.08,'steel');c.lathe([[.0,.12],[.09,.10],[.125,.02],[.155,-.02],[.15,-.03]].reverse() as [number,number][],c.fine?9:6,'steel',{x:-.85+i*.34,y:1.42,z:-.14,rx:-1.2});}
  }},
  hungnet:{w:3.1,d:0,h:0,make(c,k){
    const at=(u:number,v:number):V=>[-1.45+u*2.9,2.35-.22*Math.sin(Math.PI*u*2)**2-v*(1.2+.35*Math.sin(u*7)),-.06-.12*v*Math.abs(Math.sin(u*9+1))],a=c.fine?17:8,b=c.fine?9:4;c.limb(Array.from({length:c.fine?13:7},(_,i)=>at(i/(c.fine?12:6),0)),.018,4,'rope',false);
    for(let i=0;i<=a;i++)for(const s of [-1,1]){const line=Array.from({length:b+1},(_,j)=>at(Math.max(0,Math.min(1,i/a+s*j/b*.32)),j/b));c.sheet(1,b,(u,v)=>{const p=line[Math.round(v*b)];return [p[0]-(u-.5)*.013,p[1],p[2]];},'rope',true);}
    for(let i=0;i<4;i++){const p=at(.12+i*.25,0),r=i===2?.15:.10;c.lathe([[0,-r],[r*.8,-r*.6],[r,0],[r*.8,r*.6],[0,r]],c.fine?10:6,'glass',{x:p[0],y:p[1]-.12,z:p[2]-.10});}void k;
  }},
  sacks:{w:2.5,d:.5,h:1.1,make(c,k){
    const sack=(x:number,y:number)=>c.pose({x,y,z:-.25+k.between(-.02,.02),ry:k.between(-.08,.08)},()=>{const m=c.fine?10:6;c.lathe([[0,-.30],[.10,-.29],[.17,-.18],[.18,.10],[.12,.25],[.05,.31]],m,'linen',{y:.115,rz:Math.PI/2});c.box(.30,.13,0,.03,.10,.09,'rope');});
    for(let j=0;j<4;j++)for(let i=0;i<(j===3?2:j?3:4);i++)sack(-.87+(j%2?.28:0)+i*.57,j*.235);
    // Somebody has begun to carry the wall away again. The sand has run out where the first one lay.
    c.sheet(c.fine?12:7,2,(u,v)=>[.78+Math.cos(u*6.2832)*.34*v*(1+.12*Math.sin(u*19)),.004+.07*(1-v)**1.4,-.62-Math.sin(u*6.2832)*.20*v],'plaster',true);
  }},
  charts:{w:2.6,d:0,h:0,focal:true,make(c,k){
    // Four sections of the same shaft. In every one the water stands higher; the last sheet is wet up to its nail.
    const n=4;for(let i=0;i<n;i++)c.pose({x:-.95+i*.633,y:1.62,z:-.03-.004*i,rz:k.between(-.03,.03)},()=>{const w=.56,h=.86,low=[.10,.24,.46,.86][i];c.box(0,0,0,w,h,.003,'paper',NZ);if(low<h)c.box(0,-h/2+low/2,-.003,w-.05,low-.03,.002,'linen',NZ);c.box(0,-h/2+low,-.004,w-.05,.010,.002,i===3?'red':'black',NZ);for(const s of [-1,1])c.box(s*.12,0,-.005,.008,h-.10,.002,'black',NZ);for(let j=0;j<(c.fine?7:4);j++)c.box(0,-.34+j*.68/(c.fine?6:3),-.005,.24,.006,.002,'black',NZ);if(c.fine)for(let j=0;j<4;j++)c.box(.21,-.28+j*.17,-.005,.07,.012,.002,'dark',NZ);c.box(0,h/2-.03,-.008,.02,.02,.012,'steel');});
    c.box(0,2.09,-.035,2.6,.05,.05,'wood');
  }},
  lockers:{w:2.3,d:.62,h:1.9,make(c,k){
    const n=5,w=.44,open=Math.floor(k.random()*n);c.box(0,.94,-.24,2.24,1.8,.46,'steel',SIDES);c.box(0,.03,-.24,2.2,.06,.42,'black',NZ);for(let i=0;i<n;i++){const x=-.88+i*w,door=()=>{c.box(0,.94,0,w-.03,1.72,.018,'steel');for(const y of [1.52,1.58,1.64])c.box(0,y,-.011,.20,.014,.006,'black',NZ);c.box(0,1.36,-.011,.12,.06,.004,'paper',NZ);c.box(w*.34,.98,-.02,.025,.10,.022,'black');};
      if(i===open){c.box(x,.94,-.475,w-.05,1.70,.006,'black',NZ);c.box(x+.02,1.58,-.482,.17,.23,.003,'paper',NZ);c.pose({x:x-w/2+.015,z:-.48,ry:.4},()=>c.pose({x:w/2-.015},door));}else c.pose({x,z:-.482},door);}
  }},
  /* ---- the house that remembers wrongly: number and size, never dirt ---- */
  doors:{w:3.45,d:0,h:0,focal:true,make(c,k){
    // The same door, five times, each half as high as the one before. The smallest stands open.
    let x=-1.6;const f=k.chance(.5)?1:-1;for(let i=0,h=2.1;i<5;i++,h/=2){const w=h*.68,m=f*(x+w/2);x+=w+.09;const t=Math.max(.012,h*.045);c.box(m,h/2,-.012,w,h,.012,i===4?'black':'paper',NZ);for(const s of [-1,1])c.box(m+s*w/2,h/2,-.03,t,h+t,.05,'red',ALL&~PZ);c.box(m,h,-.03,w+t*3,t,.06,'red',ALL&~PZ);if(i===4)continue;c.box(m,h/2,-.03,t*.8,h,.03,'dark',ALL&~PZ);for(const s of [-1,1]){c.box(m+s*w*.05,h*.45,-.05,t*.5,t*1.4,.01,'gold',NZ);for(const y of [.25,.5,.75])if(i<3)c.box(m+s*w/4,h*y,-.022,w/2-t,t*.3,.01,'dark',NZ);}c.box(m,t*.4,-.03,w,t*.8,.05,'dark',NZ|PY);}
  }},
  frames:{w:2.3,d:0,h:0,focal:true,make(c,k){
    // A window that holds a window that holds a window, each a hand's breadth nearer than its wall allows.
    const n=c.fine?7:5,turn=k.between(-.05,.05);for(let i=0;i<n;i++){const q=.74**i,w=2.1*q,h=1.95*q,t=.075*q+.006;c.pose({y:1.32,z:-.03-.028*i,rz:turn*i},()=>{c.box(0,0,.008,w,h,.004,i%2?'plaster':'paper',NZ);for(const s of [-1,1]){c.box(s*(w-t)/2,0,0,t,h,.035,i%3===2?'red':'dark');c.box(0,s*(h-t)/2,0,w-2*t,t,.035,i%3===2?'red':'dark');}});}
  }},
  counted:{w:3.3,d:0,h:0,focal:true,make(c,k){
    // Scrolls that count from one to seven. There are two of one number, and none of the next.
    const twice=2+Math.floor(k.random()*4),n=7;for(let i=0;i<n;i++){const x=-1.38+i*.46,dots=i===twice?twice:i+1;c.box(x,1.52,-.022,.34,1.28,.006,'linen',NZ);c.box(x,1.52,-.028,.25,1.02,.004,'paper',NZ);for(const y of [.87,2.17])c.pole([x-.2,y,-.035],[x+.2,y,-.035],.014,'black',c.fine?6:4);for(let j=0;j<dots;j++)c.sheet(c.fine?9:6,1,(u,v)=>[x+Math.cos(u*6.2832)*.042*v,1.92-j*.135-Math.sin(u*6.2832)*.042*v,-.032],i===twice?'red':'black',true);}
  }},
  thousand:{w:2.6,d:.62,h:2.2,make(c,k){
    const nx=c.fine?16:10,ny=c.fine?14:9,w=2.42/nx,h=1.98/ny,wrong=Math.floor(k.random()*nx*ny);c.box(0,1.06,-.24,2.5,2.06,.46,'black',SIDES);c.box(0,2.11,-.25,2.6,.05,.5,'black');c.box(0,.03,-.24,2.56,.06,.49,'black',SIDES);
    // Drawers no hand fits into. One has a knob for a hand twice as large as mine.
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const x=-1.21+(i+.5)*w,y=.08+(j+.5)*h;c.box(x,y,-.473,w-.018,h-.018,.012,(i*5+j*3)%7?'wood':'paper',NZ);c.box(x,y,-.485,.020,.012,.012,'gold',NZ);}
    const x=-1.21+(wrong%nx+.5)*w,y=.08+(Math.floor(wrong/nx)*.5+ny*.25+.5)*h;c.lathe([[.03,0],[.035,.05],[.10,.09],[.10,.13],[0,.16]],c.fine?14:8,'gold',{x,y,z:-.48,rx:-Math.PI/2});
  }},
  cushions:{w:3.4,d:0,h:0,make(c,k){
    const f=k.chance(.5)?1:-1;let x=-1.66;for(let i=0,s=.80;i<9;i++,s*=.74){const m=f*(x+s/2);x+=s+.045;pad(c,s,.16*s+.01,s,i===5?'black':'red',{x:m,z:-.02-s/2},.3);}
  }},
  tower:{w:1.5,d:.44,h:2.9,make(c,k){
    // Bowls in one another up to the beams. In the lowest there is still rice.
    const n=c.fine?8:6,top=k.high-.12;for(const [x,share] of [[-.48,1],[0,.985],[.48,.62]] as const){const m=Math.floor(top*share/(c.fine?.13:.26)),h=top*share/m,line:[number,number][]=[];for(let i=0;i<m;i++)line.push([.10,i*h+.004],[.165,i*h+h*.86],[.165,(i+1)*h]);line.push([.12,m*h-.02],[0,m*h-.05]);c.lathe(line,n,x?'red':'black',{x,z:-.22});}
    c.lathe([[.05,0],[.08,.05],[.165,.12],[.10,.13],[0,.16]],n,'paper',{x:.48,z:-.62});
  }},
  vases:{w:3.2,d:.34,h:1.5,focal:true,make(c,k){
    c.box(0,.92,-.17,3.1,.05,.32,'black');for(const x of [-1.45,0,1.45])c.box(x,.45,-.17,.07,.90,.28,'black',ALL&~NY);const n=9,wrong=1+Math.floor(k.random()*7);
    // Nine times the same vase with the same twig. In one the twig grows down.
    for(let i=0;i<n;i++){const x=-1.36+i*.34;c.lathe([[.045,0],[.09,.08],[.08,.18],[.03,.25],[.042,.29]],c.fine?9:5,'paper',{x,y:.945,z:-.17});const g=i===wrong?-1:1,q=(y:number)=>g>0?1.22+y:1.20-y*.9,z=g>0?-.17:-.37;const twig=(p:readonly V[],r:number)=>c.limb(p,r,3,i===wrong?'red':'dark',false);twig([[x,1.2,-.17],[x+.03,q(.02),z],[x+.05,q(.22),z],[x-.03,q(.42),z-.0]],.006);if(c.fine){twig([[x+.04,q(.16),z],[x-.07,q(.28),z]],.004);twig([[x+.02,q(.30),z],[x+.10,q(.40),z]],.004);}}
  }},
  greatclog:{w:1.3,d:.92,h:1.6,focal:true,make(c,k){
    // One clog as long as a bed is leant against the wall. The other of the pair has the size of a foot.
    c.pose({x:-.18,z:-.20,rx:-1.47,ry:k.between(-.05,.05)},()=>c.pose({scale:7,z:.80},()=>clog(c,{ry:Math.PI},'red')));clog(c,{x:.48,z:-.46,ry:.1},'red',!c.fine);
  }},
  narrowing:{w:3.3,d:.4,h:1.9,focal:true,make(c,k){
    // A folding screen of eleven leaves, each narrower than the last: the end is as thin as a rule.
    const f=k.chance(.5)?1:-1,h=1.82;let x=-1.62;for(let i=0,w=.80;i<11;i++,w*=.76){const fold=.40,run=w*Math.cos(fold),m=f*(x+run/2);x+=run;c.pose({x:m,z:-.20,ry:(i%2?fold:-fold)*f},()=>{c.box(0,h/2,0,w-.01,h-.05,.018,i%2?'paper':'gold',NZ|PZ);for(const s of [-1,1])c.box(s*(w/2-.010),h/2,0,.020,h,.028,'black',ALL&~NY);for(const y of [.012,h-.012])c.box(0,y,0,w-.03,.024,.028,'black');if(i<6)c.sheet(c.fine?14:8,1,(u,v)=>[Math.cos(u*6.2832)*w*.27*v,1.22-Math.sin(u*6.2832)*w*.27*v,-.0115],'red',true);});}
  }},
} satisfies Record<string,Ware>;
export type WareName=keyof typeof WARES;

/** Free-standing pieces near a door, seen first and against the light: as thin as a screen, because ways pass on either side. */
export type Divider=(c:Craft,k:Hand)=>void;
const foot=(c:Craft,x:number,key:MaterialKey='black')=>c.box(x,.04,0,.07,.08,.30,key,ALL&~NY);
export const DIVIDERS={
  standing(c,k){const w=1.16,h=1.18;for(const s of [-1,1]){foot(c,s*(w/2-.10));c.box(s*(w/2-.02),h/2+.04,0,.045,h,.045,'black');}c.box(0,h/2+.09,0,w-.08,h-.16,.018,'paper');for(const y of [.12,h+.03])c.box(0,y,0,w,.05,.05,'black');c.box(0,.30,0,w-.08,.36,.026,'dark');for(const s of [-1,1])for(let i=0;i<4;i++)c.sheet(1,2,(u,v)=>[-.42+i*.09+(u-.5)*.02*(1-v)+.10*v*v,.49+v*(.34+.07*(i%3)),s*.0135],'dark');},
  hangings(c,k){const w=1.18,h=1.62;for(const s of [-1,1]){foot(c,s*(w/2-.05));c.box(s*(w/2-.05),h/2,0,.045,h,.045,'black',ALL&~NY);}c.box(0,h,0,w,.05,.05,'black');c.box(0,.30,0,w-.12,.035,.035,'black');const a=pick(k,['red','linen','gold'] as const),b=pick(k,['paper','black','tatamiTrim'] as const);drape(c,-.24,.42,h+.03,.42,-.02,a,1);drape(c,-.24,.42,h+.03,.8,.045,a,2);drape(c,.24,.40,h+.03,.62,-.02,b,3);drape(c,.24,.40,h+.03,.5,.045,b,4);},
  reeds(c){const w=1.18,h=1.7;for(const s of [-1,1]){foot(c,s*(w/2-.04),'wood');c.box(s*(w/2-.03),h/2,0,.05,h,.05,'wood',ALL&~NY);}for(const y of [.16,.92,h-.04])c.box(0,y,0,w-.1,.05,.035,'wood');const n=c.fine?26:13;for(let i=0;i<n;i++){if(i===Math.floor(n*.7)||i===Math.floor(n*.7)+1)continue;c.box(-w/2+.09+i*(w-.18)/(n-1),h/2+.05,0,c.fine?.018:.026,h-.22,.010,'tatami',NZ|PZ);}},
  signboard(c,k){const w=1.10,h=1.36;for(const s of [-1,1]){foot(c,s*(w/2-.08),'wood');c.box(s*(w/2-.03),h/2,0,.055,h,.055,'wood',ALL&~NY);}c.box(0,h/2+.18,0,w-.1,h-.50,.03,'paper');for(const y of [.40,h])c.box(0,y,0,w+.08,.06,.06,'wood');for(const s of [-1,1]){c.box(0,1.12,s*.018,.62,.09,.004,'red');for(let i=0;i<4;i++)c.box((k.random()-.5)*.02-.06*(i%2),.94-i*.12,s*.018,.66-.13*(i%2),.03,.004,'black');}},
  railing(c){const w=1.16;for(const s of [-1,1]){c.pole([s*w*.46,0,0],[s*w*.46,1.05,0],.026,'rust');c.box(s*w*.46,.02,0,.18,.04,.18,'steel',ALL&~NY);}for(const y of [.55,1.02])c.pole([-w/2,y,0],[w/2,y,0],.022,'rust');c.limb(slack([-.35,1.03,-.03],[.35,1.03,-.03],.42,c.fine?9:5),.016,4,'rope',false);for(const x of [-.35,.35])c.hoop(.045,.016,'rope',{x,y:1.02,rz:Math.PI/2},8,3);if(c.fine)for(let i=0;i<4;i++){const p=slack([-.35,1.03,-.03],[.35,1.03,-.03],.42,8)[i*2+1]??[0,.6,0];c.sheet(1,2,(u,v)=>[p[0]+(u-.5)*.07,p[1]-v*.2,p[2]-.004],'paper');}},
  stretched(c,k){const w=1.16,h=1.62;for(const s of [-1,1]){foot(c,s*(w/2-.03),'dark');c.pole([s*(w/2-.03),0,0],[s*(w/2-.03),h,0],.024,'wood');}c.pole([-w/2-.06,h-.03,0],[w/2+.06,h-.03,0],.02,'wood');c.pole([-w/2,.24,0],[w/2,.24,0],.016,'wood');const hole=k.between(-.2,.2);c.sheet(c.fine?8:4,c.fine?6:3,(u,v)=>[(u-.5)*(w-.16)*(1-.12*Math.sin(Math.PI*v)),h-.06-(h-.34)*v,.02*Math.sin(u*8+v*5+hole*9)],'linen');for(const s of [-1,1])for(let i=0;i<4;i++){const y=.36+i*.36;c.limb([[s*(w/2-.03),y+.03,0],[s*(w/2-.13),y,0]],.007,3,'rope',false);}},
  planks(c,k){const w=1.16,h=1.5;for(const s of [-1,1]){foot(c,s*.40,'dark');c.box(s*.40,h/2,.03,.06,h,.05,'dark',ALL&~NY);}for(let i=0;i<6;i++)if(i!==3)c.pose({x:-.485+i*.194,y:.10+k.between(-.02,.03),z:-.012},()=>c.box(0,.66+k.between(-.06,.06),0,.182,1.32,.022,'wood'));for(const y of [.35,1.15])c.box(0,y,.012,w,.08,.022,'dark');},
  threefold(c){const h=1.7;let x=-.58;for(const w of [.62,.36,.18]){const m=x+w/2;x+=w;c.box(m,h*w/.62/2+.02,0,w-.04,h*w/.62-.06,.016,'paper');for(const s of [-1,1])c.box(m+s*(w/2-.014),h*w/.62/2,0,.028,h*w/.62,.045,'red',ALL&~NY);for(const y of [.02,.45,1])c.box(m,Math.max(.02,h*w/.62*y-.015),0,w-.04,.03,.04,'red');c.box(m,h*w/.62*.225,0,w-.04,h*w/.62*.42,.024,'dark');}foot(c,-.50);foot(c,.50);},
} satisfies Record<string,Divider>;
export type DividerName=keyof typeof DIVIDERS;
