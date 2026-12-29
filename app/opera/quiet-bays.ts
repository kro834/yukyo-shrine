import {NY,PY} from '../static-batch.ts';
import type {MaterialKey} from '../world-materials.ts';
import {filled,pointed,rib,tracery,type P} from '../gothic-architecture.ts';
import type {Style} from './bays.ts';
import {frame,type Joiner} from './joiner.ts';

/** Clear width between the half pilasters of two neighbours, and the height of the rail that runs through a building. */
export const CLEAR=3.66,RAIL=1.06;
const HALF=CLEAR/2;
/** Pilasters, foot and head of a bay. They run through from one end of a building to the other, whatever stands between them. */
export function carcass(j:Joiner,style:Style,h:number,{dado=true,foot=true}={}){
  const wood:MaterialKey=style==='foyer'?'dark':style==='chapel'?'stone':'wood',rise=style==='wings'?.09:.12,{SIDES}=j;
  for(const s of [-1,1]){
    j.bar(s*(HALF+.085),h/2,rise,.17,h,wood,SIDES);
    if(style==='foyer'){j.bar(s*(HALF+.085),h-.52,rise+.02,.17,.05,'gold',NY|PY);if(j.fine)j.bar(s*(HALF+.085),(RAIL+h-.6)/2,rise+.012,.05,h-RAIL-.8,'gold',SIDES);}
    else if(style==='chapel'){j.bar(s*(HALF+.085),h-.50,.16,.17,.16,'stone',NY|SIDES);j.bar(s*(HALF+.085),.18,.16,.17,.36,'stone',PY|SIDES);}
  }
  // The head of the wall: a hollow of plaster between two mouldings, the lower one gilt where the public went.
  if(style==='foyer'){j.bar(0,h-.09,.17,4,.18,'concrete',NY);j.bar(0,h-.235,.11,4,.11,'concrete',NY);j.bar(0,h-.30,.13,4,.025,'gold',NY|PY);}
  else if(style==='chapel'){j.bar(0,h-.10,.16,4,.20,'stone',NY);j.bar(0,h-.25,.09,4,.10,'stone',NY);}
  else j.bar(0,h-.11,.14,4,.22,'wood',NY);
  if(foot)j.bar(0,.09,.10,CLEAR,.18,style==='chapel'?'stone':'dark',PY);
  if(!dado)return;
  if(style==='foyer'){
    j.bar(0,(.18+RAIL)/2,.03,CLEAR,RAIL-.18,'dark');j.bar(0,RAIL,.13,CLEAR,.07,'dark',PY|NY);j.bar(0,RAIL-.06,.09,CLEAR,.018,'gold',NY);
    const n=j.fine?4:2;for(let i=0;i<n;i++)j.bar(-HALF+(i+.5)*CLEAR/n,.60,.065,CLEAR/n-.24,.50,'dark',SIDES|PY|NY);
  }else if(style==='chapel'){
    j.bar(0,RAIL-.02,.11,CLEAR,.10,'stone',PY|NY);
  }else{j.f.boards(0,j.face-.03,CLEAR,.18,1.30,j.fine?.305:.61,j.f.cx*3+j.f.cz,'wood');j.bar(0,1.33,.07,CLEAR,.08,'wood',PY|NY);}
}
const lay=(j:Joiner,path:readonly P[],w:number,rise:number,key:MaterialKey,closed=false)=>j.put(rib(path,w/2,.012,closed,true),key,0,0,rise-.012);
/** Crimson cloth stretched over the wall, with a gilt line along its border. It has hung there for forty years. */
export function velvet(j:Joiner,h:number){
  const top=h-.34;carcass(j,'foyer',h);j.pane('circusRed',-HALF,HALF,RAIL+.03,top,.02);
  for(const [y,w] of [[RAIL+.13,.022],[top-.09,.022]] as const)j.bar(0,y,.035,CLEAR-.2,w,'gold',PY|NY);
  for(const s of [-1,1])j.bar(s*(HALF-.1),(RAIL+.13+top-.09)/2,.035,.022,top-RAIL-.22,'gold',j.SIDES);
}
/** Three fields of plaster in gilt mouldings; in the middle one the paler oval of something that was taken down. */
export function plaster(j:Joiner,h:number){
  const top=h-.34,low=RAIL+.16,high=top-.14,y=(low+high)/2;carcass(j,'foyer',h);
  j.bar(0,(RAIL+top)/2,.012,CLEAR,top-RAIL,'dark');
  for(const [t,w] of [[-1.29,.74],[0,1.44],[1.29,.74]] as const){j.bar(t,y,.03,w,high-low,'concrete',j.SIDES|PY);frame(j,t,y,w,high-low,.028,.055,'gold');}
}
/** One tall arch with two lights and an eye. `ground` stands behind the stone. */
export function arch(j:Joiner,h:number,ground:MaterialKey='black',a=1.18,sill=RAIL+.04){
  const crown=h-.46,spring=Math.max(2.2,crown-1.62),steps=j.fine?6:4,{arch,lights,eye}=tracery(a,spring,crown,steps);
  j.put(filled(arch,sill),ground,0,0,.012);
  lay(j,arch,.13,.085,'stone');lay(j,arch,.055,.13,'stone');
  for(const s of [-1,1]){j.bar(s*a,(sill+spring)/2,.085,.13,spring-sill,'stone',j.SIDES);j.bar(s*a,(sill+spring)/2,.13,.055,spring-sill,'stone',j.SIDES);}
  const foot=lights[0][0][1];j.bar(0,(sill+foot)/2,.075,.075,foot-sill,'stone',j.SIDES);
  for(const light of lights)lay(j,light,.05,.075,'stone');
  const n=j.fine?16:10,ring=(r:number)=>Array.from({length:n},(_,i):P=>[Math.cos(i/n*Math.PI*2)*r,eye.y+Math.sin(i/n*Math.PI*2)*r]);lay(j,ring(eye.r-.02),.05,.075,'stone',true);
  // Four leaves in the eye, cut from the ring inwards.
  if(j.fine)for(let q=0;q<4;q++){const m=q*Math.PI/2+Math.PI/4,r=eye.r-.045;j.quad('stone',[Math.cos(m-.3)*r,eye.y+Math.sin(m-.3)*r,.06],[Math.cos(m+.3)*r,eye.y+Math.sin(m+.3)*r,.06],[Math.cos(m)*r*.52,eye.y+Math.sin(m)*r*.52,.06],[Math.cos(m)*r*.52,eye.y+Math.sin(m)*r*.52,.06]);}
  j.bar(0,sill-.04,.16,a*2+.3,.08,'stone',PY|NY);
}
export function archBay(j:Joiner,h:number){carcass(j,'chapel',h,{dado:false});arch(j,h);j.bar(0,.58,.05,2.2,.62,'stone',PY|j.SIDES);}
/** Seats of the choir: four small arches on shafts over a bench of stone, and a plain wall above them. */
export function arcade(j:Joiner,h:number){
  const n=j.fine?4:3,w=CLEAR/n,spring=1.78,crown=2.42;carcass(j,'chapel',h,{dado:false,foot:false});
  j.bar(0,.24,.17,CLEAR,.48,'stone',PY);j.bar(0,(.48+2.62)/2,.004,CLEAR,2.14,'black');
  for(let i=0;i<=n;i++){const t=Math.max(-HALF+.05,Math.min(HALF-.05,-HALF+i*w));j.bar(t,(.48+spring)/2,.10,.075,spring-.48,'stone',j.SIDES);j.bar(t,spring-.03,.14,.15,.09,'stone',NY|j.SIDES);}
  for(let i=0;i<n;i++){
    // The wall comes down between the arches as spandrels.
    const m=-HALF+(i+.5)*w,path=pointed(w/2-.03,spring,crown,j.fine?5:3).map(([x,y]):P=>[x+m,y]);
    for(let k=1;k<path.length;k++){const [ax,ay]=path[k-1],[bx,by]=path[k];j.quad('concrete',[ax,ay,.07],[bx,by,.07],[bx,2.62,.07],[ax,2.62,.07]);}
    lay(j,path,.055,.10,'stone');
  }
  j.bar(0,2.66,.13,CLEAR,.10,'stone',PY|NY);
  if(h>4&&j.fine)for(const t of [-.92,.92])lay(j,[[t,3.02],[t+.24,3.3],[t,3.58],[t-.24,3.3]],.045,.06,'stone',true);
}
/** Scenery from behind: canvas on a frame of laths, one leaf turned a little out of line, the braces crossed. */
export function flats(j:Joiner,h:number,pick:number){
  const top=Math.min(h-.3,3.5);carcass(j,'wings',h,{dado:false});
  for(let i=0;i<3;i++){
    const w=CLEAR/3-.05,t=-HALF+(i+.5)*CLEAR/3,out=i===pick%3?.06:.03,up=top-(i===(pick>>2)%3?.34:0),y=(.18+up)/2;
    j.bar(t,y,out,w,up-.18,'linen',j.SIDES|PY);
    for(const s of [-1,1])j.bar(t+s*(w/2-.045),y,out+.045,.09,up-.18,'wood',j.SIDES);for(const v of [.27,(.18+up)/2+.1,up-.05])j.bar(t,v,out+.045,w-.18,.09,'wood',PY|NY);
    const a=w/2-.09,s=(pick>>i&1)?1:-1,y0=.32,y1=(.18+up)/2+.05,e=.045;
    if(j.fine)j.quad('wood',...(s>0?[[-a,y0,0],[-a+e*2,y0,0],[a,y1,0],[a-e*2,y1,0]]:[[a-e*2,y0,0],[a,y0,0],[-a+e*2,y1,0],[-a,y1,0]]).map(([x,v])=>[t+x,v,out+.04] as const) as [readonly [number,number,number],readonly [number,number,number],readonly [number,number,number],readonly [number,number,number]]);
  }
}
/** Bare plaster on laths, a rail with pegs, and the pale stripes where scenery leaned for years. */
export function laths(j:Joiner,h:number,pick:number){
  carcass(j,'wings',h);const n=j.fine?7:4;j.bar(0,1.94,.05,CLEAR,.12,'wood',PY|NY);
  for(let i=0;i<n;i++)j.box(-1.56+i*3.12/(n-1),1.95,.10,.03,.03,.10,'wood');
  // Forgotten on one of them: a hank of rope.
  const t=-1.56+(1+pick%(n-2))*3.12/(n-1),ring=Array.from({length:j.fine?13:7},(_,i,)=>{const a=i/(j.fine?12:6)*Math.PI*2;return [t+Math.sin(a)*.10,1.70+Math.cos(a)*.25,.09+Math.sin(a*2)*.012] as const;});j.tube(ring,.024,j.fine?5:3,'rope');
  if(h>4)j.bar(0,3.05,.06,CLEAR,.14,'wood',PY|NY);
}
/** Under a low ceiling: dado, half pilasters and one band. */
export function low(j:Joiner,h:number,style:Style){
  const wood:MaterialKey=style==='foyer'?'dark':style==='chapel'?'stone':'wood',{SIDES}=j,rail=Math.min(.94,h*.36);
  for(const s of [-1,1])j.bar(s*(HALF+.085),h/2,.12,.17,h,wood,SIDES);j.bar(0,.08,.10,CLEAR,.16,wood,PY);
  j.bar(0,(.16+rail)/2,.03,CLEAR,rail-.16,wood);j.bar(0,rail,.11,CLEAR,.07,wood,PY|NY);
  if(style==='wings')j.f.boards(0,j.face-.05,CLEAR,.16,rail-.03,.61,j.f.cx+j.f.cz,'wood');else for(const t of [-.92,.92])j.bar(t,(.16+rail)/2,.065,1.5,rail-.40,wood,SIDES|PY|NY);
  if(style==='foyer'){j.pane('circusRed',-HALF,HALF,rail+.03,h-.32,.02);j.bar(0,h-.335,.10,CLEAR,.03,'gold',PY|NY);}
  j.bar(0,h-.16,.13,4,.32,style==='chapel'?'stone':wood,NY);
}
