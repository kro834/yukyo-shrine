import {ALL,NY,PY,flowing,slack,type Craft,type V} from './craft.ts';
import type {Setting} from './setting.ts';
import {bowl,pad,pair,tiedBox,tray} from './things.ts';

/** エラー: the house remembers a room and gets it wrong. Both corners of one wall belong to the same sentence; what stands in one
 * is answered in the other. Here a corner is turned so that +z leads to the common wall and `out` along x to the outer one. */
type Corner=Setting['main'];
const turned=(c:Corner,make:(out:number)=>void)=>c.pose({ry:c.toWall},()=>make(c.out));
const lath=(c:Craft,x:number,y:number,z:number,h:number,w=.07)=>c.box(x,y+h/2,z,w,h,w,'dark');

/** The same parlour twice, down to the crumb on the plate. One of the two lies on its side. */
export function twice(r:Setting){
  const parlour=(c:Craft)=>{
    const w=2.6,h=2.5,dep=1.9;c.box(0,.05,0,w,.10,dep,'black');for(const s of [-1,1])c.box(s*.65,.105,0,1.26,.03,dep-.06,'tatami');c.box(0,.106,0,.05,.031,dep-.06,'tatamiTrim');
    c.box(0,h/2+.1,dep/2-.03,w,h,.06,'plaster');lath(c,-w/2+.04,.1,dep/2-.04,h,.09);lath(c,w/2-.04,.1,dep/2-.04,h,.09);lath(c,.28,.1,dep/2-.07,h,.08);c.box(0,h+.06,dep/2-.05,w,.09,.10,'dark');
    // An alcove with a scroll, a vase and one twig; a shelf on the other side.
    c.box(.82,.18,dep/2-.28,1.0,.13,.46,'dark');c.box(.82,1.55,dep/2-.075,.42,1.25,.012,'paper');c.box(.82,1.60,dep/2-.085,.30,.80,.012,'linen');c.pole([.57,.92,dep/2-.09],[1.07,.92,dep/2-.09],.02,'black',6);c.box(.82,1.62,dep/2-.095,.05,.52,.006,'black');
    c.lathe([[.05,0],[.10,.08],[.09,.19],[.035,.26],[.045,.29]],c.fine?12:7,'tile',{x:.62,y:.245,z:dep/2-.28});c.limb([[.62,.52,dep/2-.28],[.70,.78,dep/2-.30],[.60,1.02,dep/2-.26]],.008,4,'dark',false);
    for(const y of [1.05,1.45])c.box(-.52,y,dep/2-.17,1.45,.035,.26,'dark');tiedBox(c,.30,.18,.20,'red',{x:-.85,y:1.07,z:dep/2-.17},'gold');bowl(c,{x:-.35,y:1.07,z:dep/2-.17},.08,.06);tiedBox(c,.24,.16,.18,'black',{x:-.2,y:1.47,z:dep/2-.17},'red');
    // The low table: tea for two, one cup overturned.
    c.box(-.15,.42,-.10,1.05,.05,.70,'red');for(const x of [-.6,.3])for(const z of [-.38,.18])c.box(x,.27,z,.06,.29,.06,'black',ALL&~NY);pad(c,.55,.09,.52,'linen',{x:-.95,y:.12,z:-.10});pad(c,.55,.09,.52,'linen',{x:.65,y:.12,z:-.10});
    c.lathe([[.07,0],[.11,.05],[.10,.11],[.03,.14],[0,.15]],c.fine?11:7,'pottery',{x:-.15,y:.445,z:.0});bowl(c,{x:-.45,y:.445,z:-.15},.05,.06,'pottery','black');c.pose({x:.18,y:.485,z:-.2,rz:1.5},()=>bowl(c,{},.05,.06,'pottery','black'));
    // The lamp on the floor burns in both, and its flame points away from the floor in both.
    const a=.14;for(const x of [-1,1])for(const z of [-1,1])c.box(-1.02+x*a,.42,.42+z*a,.02,.60,.02,'dark',ALL&~NY);for(const y of [.17,.70])for(const s of [-1,1]){c.box(-1.02,y,.42+s*a,.28,.02,.02,'dark');c.box(-1.02+s*a,y,.42,.02,.02,.28,'dark');}for(const s of [-1,1]){c.box(-1.02,.435,.42+s*(a-.006),.25,.50,.004,'washiLit');c.box(-1.02+s*(a-.006),.435,.42,.004,.50,.25,'washiLit');}

  };
  turned(r.main,()=>{r.main.pose({z:.55},()=>{parlour(r.main);r.shine(r.main,-1.02,.75,.42,8);});});
  turned(r.second,out=>r.second.pose({x:out*1.42,y:1.36,z:.55,rz:out*Math.PI/2},()=>parlour(r.second)));
  for(const c of [r.main,r.second])c.block(0,0,3.1,3.1,2.7);
}

/** A table laid for twelve, sawn through; one half stands in each corner. Every chair has turned its back to it. */
export function twelve(r:Setting){
  const half=(c:Corner,first:boolean)=>turned(c,out=>{
    const long=2.9,x0=-out*.15;c.box(x0,.74,.05,long,.06,1.12,'red');c.box(x0,.69,.05,long-.08,.05,1.02,'black');for(const z of [-.38,.48])c.box(x0+out*1.2,.33,z,.09,.67,.09,'black',ALL&~NY);
    // The cut: pale wood, and dust below it. It stands without legs at this end.
    c.box(x0-out*(long/2+.006),.735,.05,.012,.075,1.10,'wood');c.sheet(8,1,(u,v)=>{const a=u*Math.PI*2;return [x0-out*long/2+Math.cos(a)*v*.42,.006+.03*(1-v),.05-Math.sin(a)*v*.62];},'wood',true);
    c.sheet(c.fine?10:5,2,(u,v)=>[x0+(u-.5)*(long-.1),.775,.05+(v-.5)*.36],'linen',true);
    for(let i=0;i<3;i++)for(const s of [-1,1]){const x=x0+(i-1)*.92,z=.05+s*.36;c.lathe([[.06,0],[.13,.02],[.125,.025],[0,.012]],c.fine?12:7,'paper',{x,y:.772,z});bowl(c,{x,y:.785,z},.065,.045);bowl(c,{x:x+.2,y:.772,z:z-s*.02},.04,.06,'pottery','black');for(const k of [0,.018])c.pole([x-.19+k,.779,z-.10],[x-.19+k,.779,z+.10],.004,'red',3);
      // The chair, its back against the table.
      if(first&&i===1&&s<0)continue;const q=.05+s*1.05;c.pose({x,z:q,ry:s>0?0:Math.PI},()=>{c.box(0,.44,.02,.44,.045,.42,'dark');for(const a of [-1,1])for(const b of [-1,1])c.box(a*.19,.21,b*.18+.02,.04,.42,.04,'dark',ALL&~NY);for(const a of [-1,1])c.box(a*.19,.80,-.18,.04,.70,.04,'dark');for(let k=0;k<3;k++)c.box(0,.72+k*.16,-.18,.36,.07,.022,'dark');});}
    // The twelfth one hangs from the ceiling over its place, the right way for nobody.
    if(first)c.pose({x:x0,y:r.high-.12,z:.05-1.05,rx:Math.PI},()=>{c.box(0,.44,.02,.44,.045,.42,'dark');for(const a of [-1,1])for(const b of [-1,1])c.box(a*.19,.21,b*.18+.02,.04,.42,.04,'dark');for(const a of [-1,1])c.box(a*.19,.80,-.18,.04,.70,.04,'dark');for(let k=0;k<3;k++)c.box(0,.72+k*.16,-.18,.36,.07,.022,'dark');});
    c.lathe([[.06,0],[.02,.03],[.018,.20],[.05,.23]],c.fine?9:6,'gold',{x:x0,y:.775,z:.05});c.lathe([[.018,.22],[.018,first?.34:.27],[0,first?.34:.27]],6,'paper',{x:x0,y:.775,z:.05});if(first){c.lathe([[0,.35],[.012,.375],[0,.43]],5,'light',{x:x0,y:.775,z:.05});r.shine(c,x0,1.32,.05,8);}
  });
  half(r.main,true);half(r.second,false);for(const c of [r.main,r.second])c.block(0,0,3.2,3.0,1.2);
}

/** A door in the floor, a hand's breadth open, and light under it. In the other corner stands its frame: one looks through it at the wall, where the shoes stand. */
export function trapdoor(r:Setting){
  const {main:c,second:d,fine}=r;
  turned(c,()=>{const w=3.1,h=.40;for(const s of [-1,1]){c.box(0,h/2,s*1.22,w,h,.62,'planks',ALL&~NY);c.box(s*1.12,h/2,0,.86,h,1.82,'planks',ALL&~NY);}
    c.box(0,.02,0,1.38,.02,1.82,'washiLit',PY);for(const s of [-1,1]){c.box(0,h+.03,s*.96,1.62,.08,.11,'black');c.box(s*.745,h+.03,0,.11,.08,1.84,'black');}
    // Two sliding leaves as in every wall of the house, only that this wall is the ground.
    const door=(x:number,z:number,y:number)=>c.pose({x,y,z,rx:-Math.PI/2},()=>{const a=.70,b=1.78;for(const s of [-1,1]){c.box(s*(a-.04)/2,0,0,.045,b,.035,'dark');c.box(0,s*(b-.045)/2,0,a-.09,.045,.035,'dark');}c.box(0,0,0,a-.09,b-.09,.012,'washiLit');for(let i=1;i<(fine?7:4);i++)c.box(0,-b/2+i*b/(fine?7:4),.008,a-.09,.014,.018,'dark');for(const s of [-.5,.5])c.box(s*.32,0,.008,.014,b-.09,.018,'dark');c.lathe([[.04,0],[.045,.012],[0,.008]],fine?10:7,'gold',{x:.27,z:.018,rx:Math.PI/2});});
    door(-.35,0,h+.01);door(.52,0,h+.05);r.shine(c,.05,1.0,0,9);
    // Somebody has knelt here: a cushion, its hollow, and a glass laid mouth down to listen.
    pad(c,.58,.09,.56,'red',{x:.1,y:h,z:-1.24},.6);c.lathe([[.045,0],[.04,.10],[0,.10]],fine?10:6,'glass',{x:-.42,y:h,z:-1.22});});
  c.block(0,0,3.1,3.1,.6);
  turned(d,()=>{for(const s of [-1,1])d.box(s*.98,1.12,.35,.14,2.24,.14,'black',ALL&~NY);d.box(0,2.30,.35,2.5,.13,.16,'black');d.box(0,.05,.35,2.1,.10,.18,'black',ALL&~NY);d.box(0,2.52,.35,2.1,.32,.03,'paper');d.box(0,2.72,.35,2.5,.09,.12,'black');for(const s of [-1,1])d.box(s*1.24,1.38,.35,.09,2.76,.12,'dark',ALL&~NY);
    // The shoes stand on the wall behind it.
    d.pose({y:1.05,z:1.66,rx:-Math.PI/2},()=>{for(let i=0;i<4;i++)pair(d,-.62+i*.41,0,i===2?.4:0,i%2?'red':'black',!fine);});d.box(0,1.05,1.68,1.9,.5,.02,'planks');
    d.box(0,.16,-.55,1.9,.32,.62,'stone',ALL&~NY);pair(d,.3,-.55,Math.PI,'red',!fine,.32);});
  d.block(0,0,3.0,3.0,2.8);
}

/** The same lantern in nine sizes, from a thimble to one that presses against the ceiling. Only the smallest one burns. */
export function nine(r:Setting){
  const {main:c,second:d,fine,high}=r;
  const lantern=(at:Craft,x:number,z:number,h:number,lit=false)=>at.pose({x,z,ry:h*7},()=>{const R=h*.31,n=h>.8?(fine?14:9):fine?9:6,rows=h>.8?fine?7:5:4,p=(t:number):[number,number]=>[R*(.62+.38*Math.sin(Math.PI*t)**.55),h*(.07+.86*t)];
    at.lathe(Array.from({length:rows+1},(_,i)=>p(i/rows)),n,lit?'light':'paper');if(h>.3)for(let i=1;i<rows;i+=h>.8&&fine?1:2){const [q,y]=p(i/rows);at.hoop(q+.002,Math.max(.003,h*.0045),'dark',{y},n,3);}
    for(const y of [0,h*.925])at.lathe([[0,y],[R*.66,y],[R*.70,y+h*.04],[R*.64,y+h*.075],[0,y+h*.075]],n,'black');
    // The same crest on every one, and on every one the same tear.
    if(h>.2){const [q]=p(.5);at.pose({y:h*.5,z:-q*1.003},()=>{at.plate([[-.10,0],[-.05,-.09],[.05,-.09],[.10,0],[.05,.09],[-.05,.09]].map(([a,b])=>[a*h,b*h*1.2] as const),h*.012,'red');});const [e]=p(.3);at.pose({y:h*.33,ry:.62,z:0},()=>at.box(0,0,-e*1.0,h*.018,h*.17,h*.02,'black'));}});
  const top=high-.16;turned(c,out=>{lantern(c,out*.42,.52,top);lantern(c,-out*.92,-.52,top*.60);lantern(c,out*.88,-1.12,top*.36);});c.block(0,0,3.0,3.0,3);
  turned(d,out=>{lantern(d,out*.85,.75,1.62);lantern(d,-.05*out,.35,.98);lantern(d,-out*.62,.0,.60);d.box(-out*.55,.30,-.98,1.3,.60,.55,'black',ALL&~NY);d.box(-out*.55,.615,-.98,1.36,.03,.60,'red');d.pose({y:.63,z:-.98},()=>{lantern(d,-out*.10,0,.36);lantern(d,-out*.48,0,.21);lantern(d,-out*.80,0,.115,true);});r.shine(d,-out*.80,1.02,-1.02,7);});d.block(0,0,3.0,3.0,1.6);
}

/** A stair that goes up into the ceiling. In the other corner its twin hangs from the ceiling and ends a step above the floor. */
export function stairs(r:Setting){
  const {main:c,second:d,fine,high}=r,n=11,rise=high/n,run=.265,w=1.45;
  const flight=(at:Craft,steps:number)=>{for(let i=0;i<steps;i++){const z=1.45-(n-1-i)*run;at.box(0,(i+1)*rise-.03,z,w,.06,run+.05,'wood');at.box(0,(i+.5)*rise,z-run/2+.01,w-.08,rise-.05,.022,'dark');if(i<8&&fine){const deep=1.60-z;at.box(-w/2+.05,(i+.5)*rise,z+deep/2-.1,.035,rise,deep,'dark');}}
    // Drawers under the steps, as in old shops; one is pulled out.
    for(let j=0;j<(fine?5:3);j++)for(let k=0;k<=j;k++){const y=.02+(j-k)*rise*1.9+rise*.95,z=1.45-(4-j)*run*2+.05;if(y>(j+1)*rise*2)continue;at.box(w/2-.02+(j===3&&k===1?.12:0),y,z,.05+(j===3&&k===1?.22:0),rise*1.7,run*1.85,'wood');at.box(w/2+.02+(j===3&&k===1?.24:0),y,z,.02,.03,.12,'steel');}
    for(const s of [w/2-.06])at.bar([s,rise+.80,1.45-(n-1)*run],[s,Math.min(high-.02,(steps-3)*rise+.80),1.45-(n-1)*run+(steps-4)*run],.05,.07,'dark');};
  turned(c,out=>c.pose({x:out*.25},()=>flight(c,n)));turned(d,out=>d.pose({x:out*.25,y:high,rz:Math.PI},()=>flight(d,n-1)));
  // Sandals before the first step, below; and above, before the last one of the twin.
  turned(c,out=>{pair(c,out*.25,-1.55,0,'red',!fine);r.andon(c,-out*.95,-.55,{tall:.85,wide:.34,power:8});});turned(d,out=>d.pose({x:out*.25,y:high-.01,z:-1.52,rz:Math.PI},()=>pair(d,0,0,0,'red',!fine)));
  c.block(0,0,3.0,3.2,2.4);d.block(0,0,3.0,3.2,2.4);
}

/** Boxes for masks, up to the ceiling, every one tied and sealed. One stands open on a cushion: it is empty, and the lining keeps the shape of what lay in it. */
export function boxes(r:Setting){
  const {main:c,second:d,fine}=r;
  for(const [at,first] of [[c,true],[d,false]] as const)turned(at,out=>{const cols=fine?6:5,rows=fine?9:7,w=3.1/cols,h=2.95/rows;
    at.box(0,1.5,1.50,3.2,3.0,.05,'dark',ALL&~NY);for(const s of [-1,1])at.box(s*1.6,1.5,1.12,.06,3.0,.78,'dark',ALL&~NY);
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){if(first&&j===3&&i===(out>0?1:cols-2))continue;const k=r.random(),x=-1.55+(i+.5)*w+r.between(-.012,.012),z=1.10+r.between(-.03,.05)-(k<.06?.16:0);at.box(x,(j+.5)*h,z,w-.045,h-.03,.66,k<.2?'black':'wood');at.box(x,(j+.5)*h,z-.336,.022,h-.02,.012,k<.5?'red':'rope');at.box(x,(j+.5)*h,z-.336,w-.04,.020,.012,k<.5?'red':'rope');if(fine)at.box(x+w*.24,(j+.5)*h,z-.334,.055,h*.5,.006,'paper');}
    if(first){at.box(0,.24,-.55,1.5,.48,.72,'black',ALL&~NY);pad(at,.95,.14,.60,'red',{y:.48,z:-.55});const b=.56,q=.50;at.pose({y:.60,z:-.55,ry:.12*out},()=>{for(const s of [-1,1]){at.box(s*b/2,.11,0,.022,.22,q,'wood');at.box(0,.11,s*q/2,b-.022,.22,.022,'wood');}at.box(0,.02,0,b-.03,.02,q-.03,'black',PY);
        at.sheet(fine?10:6,3,(u,v)=>{const a=u*Math.PI*2,m=1-v*.75;return [Math.cos(a)*.24*m*(v<.1?1.02:1),.19-.13*v**.6,-Math.sin(a)*.20*m];},'red');at.limb(flowing([[b/2,.2,-.1],[b/2+.12,.02,-.25],[b/2+.4,-.1,-.2],[.2,-.12,-.42]],3),.011,4,'red',false);});at.pose({x:out*.95,y:.02,z:-.62,rz:out*-1.25},()=>at.box(0,.30,0,.04,.60,.54,'wood'));}
    else{for(let i=0;i<3;i++)tiedBox(at,.52,.33,.46,i===1?'black':'wood',{x:-.72+i*.72,z:-.35-.2*(i%2),ry:r.between(-.3,.3)},'red');at.pose({x:.1,z:-1.1},()=>{at.lathe([[.02,0],[.09,.02],[.10,.05],[.03,.06]],8,'rope');});}
  });
  turned(c,out=>r.andon(c,-out*1.05,-1.0,{tall:.85,wide:.34,power:8}));c.block(0,0,3.2,3.2,3);d.block(0,0,3.2,3.2,3);
}

/** The wall has torn from the ceiling to the floor and somebody has sewn it up, with rope, from this side. The needle still hangs in the last stitch. */
export function sewn(r:Setting){
  const {main:c,second:d,fine,high}=r,h=high-.12;
  const seam=(y:number)=>.16*Math.sin(y*2.1)+.08*Math.sin(y*5.3+1),gape=(y:number,done:number)=>y>=done?.02+.02*Math.sin(y*11):.30*Math.sin(Math.PI*((done-y)/done*.9+.06))**.8;
  for(const [at,done,first] of [[c,1.35,true],[d,.0,false]] as const)turned(at,out=>{const z=.62,w=3.1,n=fine?16:9;
    at.box(0,h+.03,z,w+.1,.12,.16,'dark');for(const s of [-1,1])at.box(s*w/2,h/2,z,.12,h,.14,'dark',ALL&~NY);at.box(0,h/2,z+.62,w,h,.04,'black',ALL&~NY);
    for(const s of [-1,1]){const edge=(v:number)=>{const y=h*(1-v);return seam(y)+s*gape(y,done);};
      at.sheet(4,n,(u,v)=>{const y=h*(1-v),e=edge(v),x=e+(s*w/2-e)*u,curl=(1-u)**5*.16*Math.min(1,gape(y,done)*5);return [x,y,z-curl-.012*Math.sin(u*6+y*3)];},'paper');
      for(const y of [.62,1.24,1.86,2.48,3.05]){if(y>h-.1)continue;const e=seam(y)+s*(gape(y,done)+.18);at.bar([e,y,z+.03],[s*w/2,y,z+.03],.03,.025,'dark');}}
    // Stitches as thick as a wrist would pull through.
    const from=done+.12,m=Math.floor((h-.15-from)/.27);let last:V=[0,0,0];for(let i=0;i<=m;i++){const y=from+i*(h-.15-from)/m,x=seam(y);at.limb(flowing([[x-.24,y+.04,z+.02],[x-.17,y+.03,z-.06],[x,y,z-.085],[x+.17,y-.03,z-.06],[x+.24,y-.05,z+.02]],fine?2:1),.026,fine?6:4,'rope',false);at.limb([[x+.22,y-.05,z-.03],[seam(y-.24)-.22,y-.22,z-.02]],.022,3,'rope',false);if(!i)last=[x-.2,y,z-.05];}
    if(first){const p:V=[last[0]-.42*out,.74,z-.62];at.limb(slack(last,[p[0],p[1]+.72,p[2]],.10,fine?7:4),.024,fine?5:4,'rope',false);at.pose({x:p[0],y:p[1]+.75,z:p[2],rz:.12*out},()=>{at.limb([[0,.02,0],[0,-.35,0],[0,-1.25,0],[0,-1.45,0]],s=>.032*(1-s**3),fine?7:5,'steel');at.limb([[0,.02,0],[-.045,.10,0],[-.04,.20,0],[0,.25,0],[.04,.20,0],[.045,.10,0],[0,.02,0]],.016,4,'steel',false);});r.andon(at,-out*1.15,-.55,{tall:.95,wide:.36,power:8});at.lathe([[0,.0],[.10,.02],[.12,.10],[.05,.16]],fine?9:6,'light',{x:.12,y:.03,z:z+.34});}
    else{at.lathe([[.34,0],[.34,.06],[.16,.07],[.16,.52],[.34,.53],[.34,.59],[0,.59]],fine?16:9,'wood',{x:-out*.45,z:-.55});for(let j=0;j<4;j++)at.hoop(.20+.012*(j%2),.034,'rope',{x:-out*.45,y:.12+j*.10,z:-.55},fine?14:8,3);at.limb(flowing([[-out*.25,.3,-.6],[.2*out,.03,-.7],[.7*out,.03,-.4],[1.1*out,.03,-.8]],3),.024,4,'rope');at.pose({x:out*.45,y:.015,z:-1.05,ry:.7},()=>{for(const s of [-1,1]){at.pose({ry:s*.16},()=>{at.plate([[0,0],[.62,.02],[.62,.03],[0,.07]],.018,'steel',{rx:-Math.PI/2});at.hoop(.09,.016,'black',{x:-.16,z:s*.03},9,4);});}});}
  });
  c.block(0,.05,3.2,3.0,3);d.block(0,.05,3.2,3.0,3);
}

/** A stage; on it, where the player should stand, a smaller stage; on that one another. Across from it the smallest of all stands alone, and before it a cushion as large as a bed. */
export function stage(r:Setting){
  const {main:c,second:d,fine,high}=r;
  const noh=(at:Craft,k:number,depth:number)=>{const w=2.9,H=(high-.35)/1.0;at.pose({scale:k},()=>{at.box(0,.19,0,w,.38,w*.92,'planks');at.box(0,.36,-w*.46-.01,w+.04,.06,.04,'wood');
    for(const x of [-1,1])for(const z of [-1,1]){at.box(x*(w/2-.09),.38+(H-1.05)/2,z*(w*.46-.09),.11,H-1.05,.11,'wood',ALL&~NY);}
    at.box(0,H-.62,-w*.46+.09,w,.12,.12,'wood');at.box(0,H-.62,w*.46-.09,w,.12,.12,'wood');for(const x of [-1,1])at.box(x*(w/2-.09),H-.62,0,.12,.12,w*.92-.3,'wood');
    const roof=(u:number,v:number):V=>{const x=(u-.5)*(w+.55),z=(v-.5)*(w*.92+.6),q=1-Math.abs(2*v-1);return [x,H-.56+.52*q**1.25+.04*Math.abs(2*u-1)**3,z];};at.sheet(depth?4:fine?8:5,depth?4:fine?8:6,roof,'black');at.limb([roof(0,.5),roof(1,.5)],.055,5,'black');
    // The pine that is painted on the back of every such stage, here only the trunk is left.
    at.box(0,1.35,w*.46-.05,w-.3,1.75,.03,'gold');at.limb([[-.2,.48,w*.46-.09],[.05,.95,w*.46-.09],[-.12,1.35,w*.46-.09],[.22,1.75,w*.46-.09],[.10,2.1,w*.46-.09]],s=>.09-.05*s,depth?3:5,'dark',false);for(const [x,y,q] of [[-.62,1.62,.32],[.72,1.80,.30],[.05,2.05,.36],[-.55,1.05,.2]] as const)at.box(x,y,w*.46-.075,q*2,q*.5,.02,'tatamiTrim');});};
  turned(c,()=>{noh(c,1,0);c.pose({y:.38,z:.05},()=>{noh(c,.42,1);c.pose({y:.16,z:.02},()=>{noh(c,.175,2);c.pose({y:.068},()=>noh(c,.072,3));});});for(const s of [-1,1])for(let i=0;i<2;i++)c.lathe([[.05,0],[.02,.03],[.018,.30],[.05,.34]],fine?8:5,'black',{x:s*(1.18),y:.38,z:-1.02+i*.35});r.flame(c,1.18,.72,-1.02,8);});
  turned(d,()=>{d.box(0,.30,.72,.72,.60,.72,'black',ALL&~NY);d.pose({y:.60,z:.72},()=>noh(d,.20,1));pad(d,2.7,.34,1.5,'red',{z:-.62},.35);for(const s of [-1,1])for(const e of [-1,1])d.lathe([[0,0],[.05,.03],[.02,.08],[.06,.24]],6,'gold',{x:s*1.28,y:.08,z:-.62+e*.66,rz:s*-1.8});tray(d,{x:1.15,z:.75},.42,.18);});
  c.block(0,0,3.1,3.0,3);d.block(0,0,2.9,2.8,1.2);
}
