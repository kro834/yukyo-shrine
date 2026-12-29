import type {MaterialKey} from '../world-materials.ts';
import type {StageId} from '../stage-profile.ts';
import {ALL,NY,PY,type Craft,type V} from './craft.ts';
import {bowl as fineBowl,coil,leaf,pad as finePad,pail,pair,screen,tiedBox,trail,tray} from './things.ts';
import type {Hand} from './wares.ts';

/** What stands in the open, where four cells meet: small groups that somebody has left, one thing in each not as it should be.
 *
 * The slanting views between the crossings run right through these places, and the night is dealt from them. So the middle of an
 * island is low enough to step over and has no body; what has one stands on a side, between two of those views: its near edge at
 * least 84 cm further out than half its breadth, its far edge no further than 1.57 m. Bodies: x, z, breadth, depth, height. */
export type Body=readonly [x:number,z:number,w:number,d:number,h:number];
export type Isle={/** Triangles on a desktop and on a phone, at most. */cost:readonly [number,number];bodies:readonly Body[];make:(c:Craft,k:Hand,/** The floor is already of mats. */soft:boolean)=>void};
/** Half of the ground of an island: what is laid there keeps 85 cm from every line between two crossings. */
export const GROUND=1.15;
const TOP=ALL&~NY;
/** Cushions and bowls come by the dozen here: a phone gets the outline of them, which is all that one sees from standing height. */
const pad:typeof finePad=(c,w,h,d,key,at={},sag=.18)=>{
  if(c.fine){finePad(c,w,h,d,key,at,sag);return;}
  const rows=[[.95,0],[1,h*.55],[.86,h*.95],[.02,h*(1-sag)]] as const;c.pose(at,()=>c.sheet(8,3,(u,v)=>{const [k,y]=rows[Math.round(v*3)],a=(Math.round(u*8)+.5)/8*Math.PI*2,x=Math.cos(a),z=Math.sin(a);return [Math.sign(x)*Math.abs(x)**.34*w/2*k,y,Math.sign(z)*Math.abs(z)**.34*d/2*k];},key,true));
};
const bowl=(c:Craft,at:{x?:number;y?:number;z?:number},r=.065,h=.055,key:MaterialKey='black',inside:MaterialKey='red')=>{if(c.fine){fineBowl(c,at,r,h,key,inside);return;}c.lathe([[r*.5,0],[r,h]],6,key,at);c.lathe([[r,h],[0,h*.3]],6,inside,at);};

/** What is spread under a group. On planks rush mats with black hems, on mats a cloth. */
function ground(c:Craft,soft:boolean,w=2.24,d=2.1,cloth:MaterialKey='linen',ry=0){
  c.pose({ry},()=>{const key:MaterialKey=soft?cloth:'tatami',n=soft?1:2,trim:MaterialKey=soft?(cloth==='red'?'black':'red'):'black';
    for(let i=0;i<n;i++){const z=-d/2+d*(i+.5)/n;c.box(0,.009,z,w,.012,d/n-.014,key,TOP);for(const s of [-1,1])c.box(0,.0102,z+s*(d/n/2-.032),w,.012,.046,trim,PY);}});
}
const cushion=(c:Craft,x:number,z:number,ry:number,key:MaterialKey,y=.012)=>pad(c,.54,.085,.52,key,{x,y,z,ry},.5);
/** A low writing desk with turned-up ends; its long front towards −z. */
function desk(c:Craft,w:number,d:number,h:number,key:MaterialKey='black'){
  c.box(0,h-.013,0,w,.026,d,key);for(const s of [-1,1]){c.box(s*(w/2-.05),(h-.026)/2,0,.03,h-.026,d-.05,key,TOP);c.box(s*(w/2-.012),h+.012,0,.024,.024,d,'red');}
}
/** A wooden brazier with ash, and an iron kettle over it. */
function brazier(c:Craft,kettle=true){
  c.lathe([[.17,0],[.215,.05],[.225,.27],[.19,.27],[.18,.21],[0,.23]],c.fine?16:8,'dark');for(const y of c.fine?[.06,.24]:[.24])c.hoop(.222,.010,'gold',{y},c.fine?14:8,3);
  if(kettle){c.lathe([[.06,.24],[.125,.29],[.13,.36],[.07,.42],[.045,.43],[0,.45]],c.fine?14:8,'steel');c.limb([[-.10,.39,0],[-.07,.53,0],[.07,.53,0],[.10,.39,0]],.009,4,'steel',false);}
}
/** Boards that were taken up, stacked with laths between them. */
function stack(c:Craft,k:Hand,w:number,d:number,rows:number){
  for(let j=0;j<rows;j++){const y=.03+j*.052,n=2;for(let i=0;i<n;i++)c.pose({x:k.between(-.03,.03),y,z:(i-.5)*d/n,ry:k.between(-.03,.03)},()=>c.box(0,0,0,w-.06,.030,d/n-.02,'wood'));if(j)for(const s of [-1,1])c.box(s*w*.33,y-.026,0,.04,.022,d-.02,'dark');}
}
/** A round basket of split bamboo, open above. */
const basket=(c:Craft,at:{x?:number;y?:number;z?:number;rz?:number;ry?:number;rx?:number},r=.2,h=.3)=>c.pose(at,()=>{const n=c.fine?14:8;c.lathe([[r*.7,0],[r,h*.55],[r*.86,h],[r*.78,h],[r*.6,.04],[0,.04]],n,'tatami');for(const y of c.fine?[.56,.98]:[.98])c.hoop(r*(y<.2?.76:y<.8?1:.86),.012,'wood',{y:h*y},c.fine?12:7,3);});
/** A fan of points on a circle, for what stands in a ring. */
const round=(n:number,r:number,make:(x:number,z:number,ry:number,i:number)=>void)=>{for(let i=0;i<n;i++){const a=(i+.5)/n*Math.PI*2;make(Math.cos(a)*r,Math.sin(a)*r,-a+Math.PI/2,i);}};
/** A frame of two posts and rails, thin enough for the side of an island. */
function frame(c:Craft,h:number,rails:readonly number[],key:MaterialKey){for(const s of [-1,1]){c.box(s*.55,h/2,0,.045,h,.045,key,TOP);c.box(s*.55,.025,0,.06,.05,.30,key,TOP);}for(const y of rails)c.box(0,y,0,1.16,.035,.032,key);}

export const ISLES={
  /** Laid for four, behind a low screen. One of the trays has been turned over, and nothing was spilt. */
  guests:{cost:[2050,660],bodies:[[0,1.515,1.18,.10,1.1]],make(c,k,soft){
    ground(c,soft);c.pose({z:1.515},()=>screen(c,{},3,.395,1.08,k.chance(.5)?'gold':'paper',.22));const over=Math.floor(k.random()*4);
    for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4,x=Math.cos(a),z=Math.sin(a);cushion(c,x*.98,z*.86,-a+Math.PI/2+k.between(-.1,.1),i%2?'linen':'tatamiTrim');
      if(i===over){c.pose({x:x*.42,y:.19,z:z*.38,ry:k.between(-.3,.3),rx:Math.PI},()=>tray(c,{},.32,.16));continue;}
      c.pose({x:x*.42,y:.014,z:z*.38,ry:k.between(-.06,.06)},()=>{if(c.fine)tray(c,{},.32,.16);else{c.box(0,.08,0,.32,.16,.32,'black',TOP);c.box(0,.161,0,.29,.004,.29,'red',PY);}bowl(c,{x:-.07,y:.162,z:.06});bowl(c,{x:.07,y:.162,z:.06},.055,.045);if(c.fine){c.lathe([[.05,.166],[.075,.182],[0,.172]],9,'paper',{x:0,z:-.07});c.box(.0,.168,.125,.21,.006,.008,'red',PY);}});}
  }},
  /** A letter that somebody went on writing when the desk was full: over its edge, across the mat, and back under the cushion. */
  letter:{cost:[1420,420],bodies:[[0,1.41,.80,.32,.32]],make(c,k,soft){
    ground(c,soft);c.pose({z:1.41},()=>{desk(c,.80,.32,.29);c.box(.27,.305,.03,.11,.028,.17,'dark');c.box(.27,.32,.05,.07,.004,.08,'black',PY);c.pose({x:-.27,y:.30,z:.03,ry:.5},()=>c.pole([-.09,.004,0],[.10,.012,0],.008,'wood',5,.004));c.lathe([[.03,.29],[.036,.36],[.028,.36],[0,.30]],c.fine?9:6,'pottery',{x:-.33,z:.10});});
    cushion(c,.02,.86,k.between(-.15,.15),'linen');const s=k.chance(.5)?1:-1,line:V[]=[[0,.295,1.44],[0,.296,1.27],[s*.10,.05,1.16],[s*.52,.012,.98],[s*.86,.012,.35],[s*.30,.012,-.18],[-s*.62,.012,-.50],[-s*.92,.012,.12],[-s*.40,.012,.62],[0,.012,.86]];
    trail(c,c.fine?line:line.filter((_,i)=>i%2===0||i===1||i===9),.19,'paper',.012,k.random()*6);
    // Lines of writing, seen from far off.
    if(c.fine)for(const [x,z,a] of [[.80,.55,.3],[.62,.08,.9],[.05,-.32,1.2],[-.30,-.42,1.3],[-.80,-.22,-.5],[-.84,.30,.2]] as const)c.pose({x:s*x,y:.034,z,ry:s*a},()=>{for(let i=0;i<3;i++)c.box((i-1)*.045,0,(i%2)*.02,.012,.003,.16+.03*i,'black',PY);});
    for(let i=0;i<(c.fine?4:2);i++)c.lathe([[0,0],[.035,.02],[.045,.05],[.02,.08],[0,.085]],c.fine?6:5,'paper',{x:k.between(-.9,.9),y:.014,z:k.between(-.95,-.65)});
  }},
  /** A game in its middle. Both bowls hold black stones, and so does the board. */
  go:{cost:[1960,560],bodies:[[0,1.33,.46,.46,.46]],make(c,k,soft){
    ground(c,soft,1.9,2.1);c.pose({z:1.33},()=>brazier(c));c.pose({y:.014,ry:k.between(-.08,.08)},()=>{if(c.fine)for(const a of [-1,1])for(const b of [-1,1])c.lathe([[.025,0],[.045,.04],[.03,.09]],c.fine?7:4,'wood',{x:a*.15,z:b*.16});c.box(0,c.fine?.155:.115,0,.44,c.fine?.15:.23,.47,'wood');c.box(0,.2315,0,.41,.002,.44,'tatami',PY);
        const n=c.fine?9:5;for(let i=0;i<n;i++){const o=-.19+.38*i/(n-1);c.box(o,.2335,0,.004,.001,.41,'black',PY);c.box(0,.2335,o*1.05,.385,.001,.004,'black',PY);}
        for(let i=0;i<(c.fine?26:9);i++){const x=Math.round(k.between(-4,4)*(i%3?.7:1))*.0475,z=Math.round(k.between(-4,4))*.05;c.lathe(c.fine?[[.021,.234],[.019,.243],[0,.246]]:[[.024,.234],[0,.246]],c.fine?7:4,i===7?'paper':'black',{x,z});}});
    for(const s of [-1,1]){cushion(c,0,s*.74,k.between(-.12,.12),s>0?'red':'linen');c.lathe(c.fine?[[.045,.014],[.075,.05],[.07,.10],[.058,.10],[.055,.08],[0,.085]]:[[.055,.014],[.07,.10]],c.fine?12:6,'dark',{x:s*.36,z:s*.12});c.lathe([[.055,.086],[.03,.098],[0,.10]],c.fine?9:5,'black',{x:s*.36,z:s*.12});c.lathe([[.07,.014],[.072,.024],[.02,.035],[0,.036]],c.fine?12:7,'dark',{x:s*.44,z:s*.33});}
  }},
  /** Things for tea, half out of their boxes. The cups stand with their mouths down; the one that does not is full. */
  tea:{cost:[1760,700],bodies:[[0,1.33,.46,.46,.46],[1.38,0,.32,.62,.52]],make(c,k,soft){
    ground(c,soft,2.0,1.9);c.pose({z:1.33},()=>brazier(c));c.pose({x:1.38,ry:Math.PI/2},()=>{tiedBox(c,.42,.30,.30,'wood',{ry:.05});tiedBox(c,.30,.20,.26,'black',{y:.31,ry:-.12},'red');});
    cushion(c,.0,.62,k.between(-.2,.2),'linen');c.pose({x:-.62,y:.014,z:.42,ry:.35},()=>{for(const s of [-1,1]){c.box(0,.09,s*.15,.40,.18,.016,'wood',TOP);c.box(s*.192,.09,0,.016,.18,.29,'wood',TOP);}c.box(0,.05,0,.37,.01,.28,'paper',PY);c.lathe([[.05,.055],[.07,.11],[.06,.15],[.03,.16],[0,.165]],c.fine?10:6,'pottery',{x:.06});});
    c.pose({x:-.70,y:.014,z:.02,ry:-.5},()=>c.box(0,.012,0,.42,.020,.32,'wood',TOP));c.box(.05,.022,-.16,.86,.016,.44,'black',TOP);
    const n=c.fine?8:4,full=Math.floor(k.random()*n);for(let i=0;i<n;i++){const x=-.27+(i%(n/2))*(.64/(n/2-1)),z=-.26+Math.floor(i/(n/2))*.20;if(i===full){bowl(c,{x,y:.03,z},.055,.075,'pottery','red');continue;}c.lathe([[.055,.03],[.05,.06],[.028,.10],[.025,.105],[0,.103]],c.fine?11:6,'pottery',{x,z});}
    trail(c,[[.45,.014,-.45],[.10,.014,-.72],[-.45,.014,-.62]],.34,'red',.03,k.random()*5);
  }},
  /** Two racks for cloth. One has fallen, and its length of cloth has run on over the floor, under the foot of the other. */
  racks:{cost:[1200,330],bodies:[[0,1.515,1.18,.10,1.5]],make(c,k,soft){
    c.pose({z:1.515},()=>{frame(c,1.46,[1.44,.42],'black');const key:MaterialKey=k.chance(.5)?'gold':'red';for(const s of [-1,1])c.sheet(c.fine?9:4,c.fine?5:2,(u,v)=>[(u-.5)*.92*(1-.04*v),1.468-(s>0?.70:1.22)*v,s*(.022+.020*v)+.014*Math.sin(u*17)*(.3+v)],key);});
    c.pose({x:-.10,z:-.12,ry:k.between(.25,.5)},()=>{for(const s of [-1,1]){c.box(s*.70,.035,0,.05,.05,1.42,'black',TOP);c.box(s*.70,.15,.70,.055,.30,.05,'black',TOP);}for(const z of [-.66,.30])c.box(0,.045,z,1.52,.035,.05,'black',TOP);});
    trail(c,[[-.62,.07,-.92],[-.40,.075,-.45],[-.05,.07,.02],[.22,.03,.45],[.10,.012,.95],[.16,.012,1.62]],s=>.92-.24*s,'linen',.055,k.random()*6);if(!soft&&c.fine)trail(c,[[-.95,.012,.55],[-.60,.012,.80],[-.42,.012,1.12]],.30,'red',.03,2);
  }},
  /** Beds in a row for three. One is turned back; the pillow of another lies at its foot. */
  futons:{cost:[2080,700],bodies:[[0,1.515,1.18,.10,1.0]],make(c,k){
    const back=Math.floor(k.random()*3),foot=(back+1+Math.floor(k.random()*2))%3;c.pose({z:1.515},()=>screen(c,{},3,.395,.98,'paper',.22));
    for(let i=0;i<3;i++)c.pose({x:(i-1)*.78,z:.06+k.between(-.04,.04),ry:k.between(-.03,.03)},()=>{pad(c,.70,.10,1.92,'linen',{},.2);const key=(['red','gold','red'] as const)[i];
      c.sheet(c.fine?8:4,c.fine?9:4,(u,v)=>{const x=(u-.5)*.80,over=Math.max(0,Math.abs(x)-.33),z=.46-1.42*v;if(i===back&&v<.45){const t=v/.45;return [x*.94+.12*(1-t),.165+.05*Math.sin(Math.PI*t)-over*.5,-.46+.28*(1-t)];}return [x,.142-over*1.5+.014*Math.sin(v*11+u*4+i),z];},key);
      if(i===back)c.sheet(3,2,(u,v)=>[(u-.5)*.80*.94+.12*(1-v),.180+.03*v,-.20-.34*v],'paper');pad(c,.36,.10,.20,'paper',{y:.10,z:i===foot?-1.04:.74,ry:k.between(-.2,.2)},.4);});
  }},
  /** Cushions in a ring, everyone's hollow still in them; what they sat round has left a clean square on the floor. One is black. */
  ring:{cost:[2100,400],bodies:[],make(c,k,soft){
    const n=c.fine?8:6,odd=Math.floor(k.random()*n);c.box(0,.006,0,.60,.006,.60,soft?'linen':'tatami',PY);for(const s of [-1,1]){c.box(0,.0065,s*.31,.66,.007,.03,'black',PY);c.box(s*.31,.0065,0,.03,.007,.60,'black',PY);}
    round(n,.90,(x,z,ry,i)=>{pad(c,.48,.09,.46,i===odd?'black':'linen',{x,y:.004,z,ry:ry+k.between(-.1,.1)},.75);if(i!==odd)bowl(c,{x:x*.60,y:.006,z:z*.60},.05,.055,'black','red');});
  }},
  /** A piece of the floor has been taken up and the boards laid aside in order. Somebody has set down a meal on the ground below. */
  hole:{cost:[760,430],bodies:[[0,1.40,.82,.26,.30]],make(c,k,soft){
    const w=1.50,d=1.30;c.pose({z:1.40},()=>stack(c,k,.84,.28,c.fine?5:3));c.box(0,.005,-.12,w,.006,d,'black',PY);
    for(const s of [-1,1]){c.box(0,.012,-.12+s*d/2,w+.12,.022,.07,soft?'tatamiTrim':'dark',TOP);c.box(s*w/2,.012,-.12,.07,.022,d,soft?'tatamiTrim':'dark',TOP);}
    for(let i=0;i<3;i++)c.box(0,.013,-.12-d/2+d*(i+.5)/3,w,.010,.075,'dark',TOP);for(const s of [-.36,.36])c.box(s,.011,-.12,.05,.008,d,'wood',PY);
    // One board still lies across the opening: on it a covered bowl, and chopsticks beside it.
    c.pose({x:.12,y:.040,z:-.12,ry:.24+k.between(-.1,.1)},()=>c.box(0,0,0,.20,.03,1.66,'wood'));c.pose({x:-.44,y:.018,z:-.33},()=>{tray(c,{},.30,.10);bowl(c,{x:-.03,y:.105,z:0},.06,.055,'red','paper');c.box(.09,.108,0,.008,.006,.2,'red',PY);});
    pair(c,.92,.42,-1.9+k.between(-.2,.2),'red',!c.fine);for(let i=0;i<(c.fine?7:3);i++)c.pose({x:k.between(-.9,.9),y:.012,z:-.12+(i%2?1:-1)*(d/2+k.between(.08,.24)),ry:k.random()*6},()=>c.box(0,0,0,.09,.010,.03,'wood',TOP));
    c.pose({x:-.90,y:.02,z:.34,ry:.7},()=>{c.box(0,.012,0,.03,.024,.34,'wood',TOP);c.box(0,.018,-.19,.13,.034,.04,'steel',TOP);});
  }},
  /** Sheets of new paper hung up to dry, more of them spread on the floor. The marks of the rack go through one that lies far from it. */
  drying:{cost:[1150,600],bodies:[[0,1.515,1.18,.10,1.55]],make(c,k){
    c.pose({z:1.515},()=>{frame(c,1.52,[1.50,.78],'wood');for(const [y,n] of [[1.50,3],[.78,3]] as const)for(let i=0;i<n;i++){if(i===2&&y<1)continue;const b=k.between(0,6);c.sheet(c.fine?4:2,c.fine?4:2,(u,v)=>[(i-1)*.35+(u-.5)*.30,y-.01-.54*v,.022+.028*Math.sin(v*3+b)*v],'paper');}});
    for(let i=0;i<9;i++){const x=(i%3-1)*.60,z=(Math.floor(i/3)-1)*.66-.08;if(i===5)continue;c.pose({x:x+k.between(-.05,.05),y:.006,z:z+k.between(-.04,.04),ry:k.between(-.14,.14)},()=>{const up=k.between(.01,.07);c.sheet(c.fine?4:1,c.fine?3:2,(u,v)=>[(u-.5)*.42,.004+up*u*u*v*v,(v-.5)*.54],i===4?'linen':'paper',true);for(const s of [-1,1])c.lathe([[.030,.004],[.034,.022],[0,.034]],5,'stone',{x:-.17,z:s*.22});});}
    pail(c,{x:.92,z:.06},{r:.14,h:.22,water:true,bail:false});
  }},
  /** Baskets for fish, a net spread between them to be mended. In the one that was tipped over lie clogs. */
  baskets:{cost:[2520,900],bodies:[[0,1.33,.46,.46,.6]],make(c,k,soft){
    if(!soft)ground(c,soft,2.1,1.9);c.pose({z:1.33},()=>{basket(c,{},.225,.32);basket(c,{y:.28,ry:.6,rx:.04},.20,.28);});basket(c,{x:-.78,z:.52,y:.012},.20,.24);basket(c,{x:.74,y:.20,z:.42,rz:1.45,ry:.5},.20,.30);pair(c,.40,.24,1.2,'red',!c.fine,.014);
    const n=c.fine?8:4,at=(u:number,v:number):V=>[(u-.5)*1.7+.05*Math.sin(v*7),.030+.03*Math.abs(Math.sin(u*9)*Math.sin(v*6)),-.40+(v-.5)*.98+.06*Math.sin(u*6)];for(let i=0;i<=n;i++){c.limb(Array.from({length:n},(_,j)=>at(i/n,j/(n-1))),.0055,3,'rope',false);if(i<=n*.7)c.limb(Array.from({length:n},(_,j)=>at(j/(n-1),i/(n*.7))),.0055,3,'rope',false);}
    for(let i=0;i<(c.fine?8:4);i++){const [x,y,z]=at(i/(c.fine?7:3),1);c.lathe([[0,-.04],[.035,-.02],[.035,.02],[0,.04]],6,i===2?'red':'wood',{x,y:y+.02,z});}coil(c,{x:-.55,y:.014,z:-.02},.17,c.fine?3:2,.016);
  }},
  /** Washing day: tubs, a board, a wet length of cloth. Nobody has wrung it out, and the floor beside it is dry. */
  washing:{cost:[1660,710],bodies:[[0,1.33,.50,.46,.56],[1.40,0,.28,.56,.4]],make(c,k){
    c.pose({z:1.33},()=>{c.lathe([[.18,0],[.23,.30],[.21,.30],[.17,.24],[0,.24]],c.fine?16:8,'wood');for(const y of c.fine?[.06,.24]:[.24])c.hoop(.19+.045*y/.27,.010,'steel',{y},c.fine?14:8,3);c.pose({x:.02,y:.10,z:-.03,rx:.28},()=>{c.box(0,.22,0,.24,.46,.022,'wood');for(let i=0;i<(c.fine?6:0);i++)c.box(0,.10+i*.05,-.014,.20,.016,.012,'dark');});});
    c.pose({x:1.40},()=>{pail(c,{z:-.15},{r:.13,h:.24,water:true});pail(c,{z:.16,ry:.6},{r:.12,h:.22});});c.box(0,.012,0,1.7,.018,1.2,'tatami',TOP);for(const s of [-1,1])c.box(0,.0135,s*.57,1.7,.018,.05,'black',PY);
    trail(c,[[.10,.17,1.10],[.02,.035,.72],[-.35,.024,.30],[.30,.024,-.05],[-.25,.024,-.42],[.55,.024,-.78]],s=>.36+.22*s,'linen',.05,k.random()*6);
    for(let i=0;i<3;i++)c.pose({x:-.62,y:.024+i*.036,z:.22,ry:k.between(-.1,.1)},()=>c.box(0,.018,0,.36,.032,.28,(['linen','red','paper'] as const)[i],TOP));pair(c,.72,.40,.4,'red',!c.fine,.022);
  }},
  /** What the water brought, laid in a ring as for a fire. In its middle there is no ash; the wood is wet. */
  driftwood:{cost:[950,400],bodies:[[0,1.38,.66,.34,.44]],make(c,k){
    c.pose({z:1.38},()=>{for(let i=0;i<(c.fine?6:4);i++){const j=i%3,y=.07+Math.floor(i/3)*.13;c.limb([[-.31,y,(j-1)*.11],[-.05,y+.03,(j-1)*.10+.02],[.30,y+k.between(-.01,.03),(j-1)*.11]],s=>.058-.018*s,c.fine?6:4,i%2?'wood':'dark');}});
    const n=c.fine?9:6;round(n,.66,(x,z,_ry,i)=>{const a=Math.atan2(z,x)+k.between(-.12,.12),r1=.24,r2=k.between(.78,1.02),b=k.between(-.10,.10);c.limb([[Math.cos(a)*r1,.09,Math.sin(a)*r1],[Math.cos(a+b)*(r1+r2)/2,.075,Math.sin(a+b)*(r1+r2)/2],[Math.cos(a)*r2,.045,Math.sin(a)*r2]],s=>.030+.018*s,c.fine?6:4,i%3?'wood':'dark');});
    c.lathe([[.34,.004],[.10,.006],[0,.006]],c.fine?16:9,'water');for(let i=0;i<(c.fine?11:6);i++){const a=i/(c.fine?11:6)*6.283,r=1.06;c.lathe([[.06,0],[.085,.04],[.05,.085],[0,.095]],c.fine?7:5,'stone',{x:Math.cos(a)*r*.98,z:Math.sin(a)*r*.98,ry:i});}
  }},
  /** A bell brought up from below and tied on a sledge. The rope lies stretched as if somebody were still pulling; the drag marks lead towards the bell. */
  bell:{cost:[1400,650],bodies:[[0,1.33,.46,.46,.86]],make(c,k){
    c.pose({z:1.32},()=>{const n=c.fine?18:9;c.lathe([[.20,.14],[.235,.15],[.225,.22],[.195,.42],[.175,.60],[.12,.70],[0,.72]],n,'rust');for(const y of c.fine?[.24,.46,.58]:[.24])c.hoop(.222-.10*(y-.22),.010,'steel',{y},n,3);c.hoop(.05,.016,'rust',{y:.76,rx:Math.PI/2},c.fine?10:6,4);for(const a of [0,Math.PI/2])c.pose({ry:a+.4},()=>c.limb([[-.24,.12,0],[-.19,.52,0],[-.10,.725,0],[.10,.725,0],[.19,.52,0],[.24,.12,0]],.013,4,'rope',false));});
    for(const s of [-1,1])c.limb([[s*.27,.06,1.54],[s*.27,.045,.70],[s*.25,.06,.34],[s*.22,.17,.12]],.035,c.fine?6:4,'wood');for(const z of [.50,.80,1.10,1.44])c.box(0,.10,z,.62,.035,.09,'dark');
    c.limb([[-.20,.13,.2],[-.06,.05,-.05],[0,.022,-.45],[.03,.02,-1.12]],.016,4,'rope');c.limb([[.20,.13,.2],[.06,.05,-.05],[0,.022,-.45]],.016,4,'rope');for(let i=0;i<3;i++)c.pose({y:.03,z:-.62-i*.22,ry:.3*(i%2?1:-1)},()=>c.pole([-.17,0,0],[.17,0,0],.014,'wood',5));
    for(const s of [-1,1])for(let i=0;i<(c.fine?5:2);i++)c.box(s*(.34+.05*i)+k.between(-.02,.02),.004,.25-i*.26,.035,.004,.22,'black',PY);coil(c,{x:-.72,z:.35},.20,c.fine?3:2,.02);
  }},
  /** Crates that have been under water, a sheet of canvas half drawn off them. The one that stands open is packed with sand. */
  crates:{cost:[1200,650],bodies:[[0,1.36,.64,.37,.80],[-1.39,0,.32,.60,.42]],make(c,k){
    const crate=(w:number,h:number,d:number)=>{c.box(0,h/2,0,w-.03,h-.02,d-.03,'dark',TOP);for(const y of [.05,h-.05])for(const s of [-1,1]){c.box(0,y,s*(d/2-.006),w,.08,.014,'wood');c.box(s*(w/2-.006),y,0,.014,.08,d,'wood');}for(const s of [-1,1])c.box(s*(w/2-.05),h/2,-d/2-.002,.07,h,.014,'wood',TOP);};
    c.pose({z:1.36},()=>{crate(.62,.40,.36);c.pose({y:.40,ry:.09},()=>crate(.48,.32,.32));});c.pose({x:-1.39,ry:Math.PI/2},()=>crate(.56,.36,.28));
    trail(c,[[-.06,.745,1.42],[-.06,.735,1.19],[-.06,.40,1.13],[-.06,.05,1.05],[-.02,.02,.72],[.12,.02,.32],[.36,.02,-.10]],s=>.40+.64*s*s,'linen',.06,k.random()*6);
    c.pose({x:-.40,z:-.55,ry:.35},()=>{for(const s of [-1,1]){c.box(0,.10,s*.24,.70,.20,.022,'wood',TOP);c.box(s*.34,.10,0,.022,.20,.46,'wood',TOP);}c.sheet(c.fine?8:3,c.fine?6:3,(u,v)=>[(u-.5)*.66,.13+.07*Math.sin(u*Math.PI)*Math.sin(v*Math.PI)+.01*Math.sin(u*21),(v-.5)*.45],'plaster',true);c.box(.10,.215,.04,.12,.02,.09,'gold',TOP);});
    c.pose({x:.52,z:-.72,ry:-.25},()=>{for(let i=0;i<4;i++)c.box(-.18+i*.12,.03,0,.10,.022,.60,'wood',TOP);for(const s of [-1,1])c.box(0,.010,s*.20,.50,.018,.07,'dark',TOP);});
  }},
  /** Duckboards round a pit of black water; a lamp-boat of paper is moored in it by a rope as thick as an arm. */
  pool:{cost:[1120,540],bodies:[[0,1.36,.50,.40,.34]],make(c,k){
    const n=c.fine?24:12,wave=(a:number)=>.70+.05*Math.sin(a*3+1)+.03*Math.sin(a*7);c.sheet(n,1,(u,v)=>{const a=u*6.2832,r=wave(a)*v;return [Math.cos(a)*r,.006,-Math.sin(a)*r];},'water',true);c.sheet(n,1,(u,v)=>{const a=u*6.2832,r=wave(a)+.10*v-.04;return [Math.cos(a)*r,.007-.004*v,-Math.sin(a)*r];},'black',true);
    for(let i=0;i<n/2;i++){const a=i/(n/2)*6.2832,r=wave(a)+.06;c.lathe([[.07,0],[.09,.04],[.05,.08],[0,.085]],c.fine?7:4,'stone',{x:Math.cos(a)*r,z:Math.sin(a)*r,ry:i*2});}
    c.pose({x:.10,y:.012,z:-.08,ry:.7+k.between(-.4,.4)},()=>{c.sheet(4,4,(u,v)=>{const w=.085*Math.sin(Math.PI*Math.min(1,.12+v*.88)),x=(u-.5)*2*w;return [x,.02+.075*Math.abs(u-.5)*2+.05*(2*v-1)**2,(v-.5)*.40];},'paper');});
    c.limb([[.12,.05,.10],[.20,.03,.42],[.05,.05,.82],[0,.17,1.20]],.034,c.fine?7:4,'rope');c.pose({z:1.36},()=>{c.lathe([[.13,0],[.10,.10],[.10,.25],[.15,.27],[.15,.32],[0,.33]],c.fine?14:8,'rust');c.hoop(.125,.034,'rope',{y:.14},c.fine?14:8,c.fine?6:4);});
    for(const s of [-1,1])c.pose({x:s*1.0,z:-.1+s*.1,ry:s*.06},()=>{for(let i=0;i<(c.fine?6:4);i++)c.box(0,.034,-.60+i*1.2/(c.fine?5:3),.30,.018,.14,'wood',TOP);for(const e of [-.1,.1])c.box(e,.013,0,.04,.024,1.36,'dark',TOP);});
  }},
  /** One table, and again the same, and again: laid the same way, each smaller than the last, and each cup as full as the first. */
  tables:{cost:[1200,650],bodies:[[0,1.41,.80,.32,.34]],make(c){
    let z=1.40,s=1;for(let i=0;i<5;i++){c.pose({x:.30*(1-s)*(i%2?1:-1),z,y:.004,scale:s},()=>{c.box(0,.285,0,.78,.03,.31,'red');for(const a of [-1,1])for(const b of [-1,1])c.box(a*.34,.135,b*.12,.036,.27,.036,'black',TOP);c.box(0,.302,0,.34,.006,.24,'paper',PY);c.lathe([[.032,.303],[.05,.375],[.043,.375],[0,.36]],c.fine?10:6,'pottery',{x:.04});c.box(-.22,.306,0,.012,.01,.20,'black',PY);if(i)pad(c,.42,.08,.34,'black',{x:0,z:-.44},.5);});z-=.62*s+.06;s*=.74;}
  }},
  /** The leaves of a door, laid on the floor and shut. Sandals wait on either side of it. */
  floordoor:{cost:[720,370],bodies:[],make(c,k){
    c.box(0,.004,0,2.04,.004,2.02,'black',PY);for(const s of [-1,1]){c.pose({x:s*.50,y:.022+(s>0?.022:0),z:.98,rx:-Math.PI/2},()=>leaf(c,{},1.02,1.96,'paper'));c.lathe([[.045,0],[.045,.012],[.030,.012],[.03,.004],[0,.004]],c.fine?12:7,'gold',{x:s*.09,y:.046+(s>0?.02:0),z:.02});}
    for(const s of [-1,1])c.box(s*1.04,.03,0,.07,.055,2.12,'red',TOP);for(const s of [-1,1])c.box(0,.03,s*1.03,2.02,.055,.07,'red',TOP);pair(c,-.30,1.02,Math.PI,'red',!c.fine,.058);pair(c,.32,-1.02,0,'black',!c.fine,.058);void k;
  }},
  /** Nine beds for the same head: pillows in a square, every one pressed in on the same side, and one mat for all of them. */
  pillows:{cost:[1760,730],bodies:[[0,1.515,1.18,.10,1.0]],make(c,k,soft){
    ground(c,soft,2.2,1.9);c.pose({z:1.515},()=>screen(c,{},3,.395,.98,'paper',.22));const odd=Math.floor(k.random()*9);for(let i=0;i<9;i++){const x=(i%3-1)*.62,z=(Math.floor(i/3)-1)*.56;pad(c,.42,.12,.24,i===odd?'black':'linen',{x,y:.014,z},.7);if(i!==odd)c.box(x,.018,z-.20,.36,.010,.12,'paper',TOP);}
  }},
} satisfies Record<string,Isle>;
export type IsleName=keyof typeof ISLES;
/** What stands on the open floor of a place. */
export const OPEN_FLOOR:Partial<Record<StageId,readonly IsleName[]>>={
  shrine:['guests','letter','go','tea','racks','futons','ring','hole'],
  outer:['washing','baskets','drying','go','futons','letter','hole','guests'],
  abyss:['driftwood','bell','crates','pool','baskets','hole'],
  error:['tables','floordoor','ring','pillows','letter'],
};
