import {limb,mix,strip,type Paint,type V3} from './court-shapes.ts';
import {EAVES,HANGS,floor,type Court} from './court-ground.ts';
/** 枯桜: a dead weeping cherry in white sand. The paper that people tie to it is all that still hangs there. */
export const PAPERS=40;
/** Bleached above, darker below, green at the foot. */
const bark:Paint=(y,up)=>{const v=(.40+.20*up)*(.55+.45*Math.min(1,Math.max(0,y+.05)/1.3)),damp=Math.max(0,1-y/.7)*.35;return [v*(1-damp),v*.97,v*.90*(1-damp)];};
export function* cherry(court:Court):Generator<void>{
  const {kit,random,clear,reach,fine}=court,{x,z}=court.heart(),wave=(k:number)=>(random()-.5)*k,turn=random()*Math.PI*2;
  floor(court,'gravel');yield;kit.air='garden';
  const add=(line:readonly V3[],r0:number,r1:number,sides:number,close=false)=>kit.add(limb(line,i=>r0+(r1-r0)*Math.pow(i/(line.length-1),.8),sides,{paint:bark,plank:random()},close),'outdoorTimber');
  // The trunk leans one way and catches itself, three winters thick at the root.
  const lean=(h:number,o:number):V3=>[x+Math.cos(turn)*o,h,z+Math.sin(turn)*o],trunk=[lean(-.2,-.12),lean(.28,-.06),lean(.85,.10),lean(1.45,.06),lean(2.05,-.10)];
  const girth=[.60,.40,.33,.31,.33];kit.add(limb(trunk,i=>girth[i],fine?9:6,{paint:bark,plank:.3},true),'outdoorTimber');
  const roots=fine?6:3;for(let i=0;i<roots;i++){const a=turn+i/roots*Math.PI*2+wave(.5),l=.8+random()*.5;add([[x+Math.cos(a)*.25,.30,z+Math.sin(a)*.25],[x+Math.cos(a+.2)*.55,.07,z+Math.sin(a+.2)*.55],[x+Math.cos(a)*l,-.06,z+Math.sin(a)*l]],.17,.04,fine?5:3);}
  yield;
  // Three limbs, each with two boughs: every one looks for room of its own, so the crown takes the shape of its court.
  const boughs:V3[][]=[],fork=trunk[4];
  for(let i=0;i<3;i++){
    const a=turn+.4+i*2.09+wave(.5),far=Math.min(4.4,reach(x,z,a,EAVES,4.6)),top=5.1+random()*.9,out=(d:number,h:number,side:number):V3=>[fork[0]+Math.cos(a)*d-Math.sin(a)*side,h,fork[2]+Math.sin(a)*d+Math.cos(a)*side];
    const main=[[fork[0],fork[1]-.15,fork[2]] as V3,out(far*.16,2.7,wave(.2)),out(far*.30,3.6,wave(.6)),out(far*.52,4.5,wave(.5)),out(far*.70,top,wave(.7)),out(far*.98,top-.5,wave(.4))];
    add(main,.24,.035,fine?6:4);boughs.push(main.slice(2));
    for(const [from,off] of [[1,1],[3,-1]] as const){
      const s=main[from],b=a+off*(.85+random()*.4),r=Math.min(3.6,reach(s[0],s[2],b,EAVES,3.8)),p=(d:number,h:number,side:number):V3=>[s[0]+Math.cos(b)*d-Math.sin(b)*side,h,s[2]+Math.sin(b)*d+Math.cos(b)*side],rise=s[1]+.8+random()*.7;
      const bough=[s,p(r*.28,s[1]+.55,wave(.3)),p(r*.55,rise,wave(.45)),p(r*.8,rise+.1,wave(.4)),p(r,rise-.55,wave(.3))];add(bough,from===1?.125:.09,.025,fine?5:3);boughs.push(bough);
    }
    yield;
  }
  // Whips that hang from the boughs, and the paper on them.
  const papers=fine?PAPERS:28,whips=fine?3:2,hung:V3[][]=[];
  for(const bough of boughs)for(let i=0;i<whips;i++){
    const t=(.45+.55*(i+.6*random())/whips)*(bough.length-1),k=Math.min(bough.length-2,Math.floor(t)),s=mix(bough[k],bough[k+1],t-k),a=random()*Math.PI*2,o=Math.min(.5,reach(s[0],s[2],a,.9,.6)),low=HANGS+.12+random()*Math.max(.1,Math.min(1.5,s[1]-HANGS-.6));
    const whip=[s,[s[0]+Math.cos(a)*o*.7,s[1]-.05,s[2]+Math.sin(a)*o*.7] as V3,[s[0]+Math.cos(a)*o,(s[1]+low)/2,s[2]+Math.sin(a)*o] as V3,[s[0]+Math.cos(a)*o*.9,low,s[2]+Math.sin(a)*o*.9] as V3];
    if(low<s[1]-.3){add(fine?whip:[whip[0],whip[1],whip[3]],.020,.006,3);hung.push(whip);}
  }
  yield;
  for(let i=0;i<papers;i++){
    const whip=hung[i%hung.length],t=1+((i*.618)%1)*1.9,k=Math.min(2,Math.floor(t)),s=mix(whip[k],whip[k+1],t-k),l=Math.min(.55,.26+random()*.3),y=Math.max(HANGS+l,s[1]),a=random()*Math.PI,c=Math.cos(a)*.032,d=Math.sin(a)*.032,o=wave(.10);
    kit.add(strip([[s[0],y,s[2]],[s[0]+d+o,y-l*.5,s[2]-c],[s[0]+o*.4,y-l,s[2]]],[c,0,d]),'paper');
  }
  kit.air=null;yield;if(clear(x,z)<=0)throw new Error('a tree outside its court');
}
