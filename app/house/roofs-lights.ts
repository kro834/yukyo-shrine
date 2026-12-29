import {NX,NY,NZ,PX,PY,PZ} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';
import {sheets,type Point} from './bridges.ts';
import {chance} from './ground-plan.ts';
import type {RoofSkin} from './roofs.ts';
import type {Eye} from './roofs-eyes.ts';
/** 煙出し: here and there a kitchen of the house has a little roof of its own on the ridge, open at its sides, and light comes out of it. From below
 * nobody knows of them. From a tower they are what the dark roofs lead to, one in every direction, and each says that there is a room down there. */
const NEAR=13,FAR=38,/** Metres between two of them. */APART=17,EACH=5;
export function* raiseVents(kit:Kit,eyes:readonly Eye[],skin:RoofSkin,deep:(x:number,z:number)=>boolean,top:(x:number,z:number)=>number):Generator<()=>void>{
  const taken:[number,number][]=[],towers:Eye[]=[];for(const e of eyes)if(towers.every(o=>Math.hypot(o.x-e.x,o.z-e.z)>14))towers.push(e);
  for(const e of towers){
    const n=Math.ceil(FAR/4),cx=Math.round(e.x/4),cz=Math.round(e.z/4),sites:[number,number,number][]=[];
    for(let x=cx-n;x<=cx+n;x++)for(let z=cz-n;z<=cz+n;z++){const d=Math.hypot(x*4-e.x,z*4-e.z);if(d>NEAR&&d<FAR&&deep(x,z))sites.push([x,z,chance(x,z,91)+d/FAR*.6]);}
    // One in every quarter of the view first: whichever way he turns, there is one.
    const quarters=new Map<number,number>();let made=0;
    for(const [x,z] of sites.sort((a,b)=>a[2]-b[2])){
      if(made>=EACH)break;const q=(x*4>e.x?1:0)+(z*4>e.z?2:0);if((quarters.get(q)??0)>1||taken.some(([a,b])=>Math.hypot(a-x,b-z)*4<APART))continue;
      taken.push([x,z]);quarters.set(q,(quarters.get(q)??0)+1);made++;const y=top(x,z);yield ()=>vent(kit,skin,x*4,z*4,y,chance(z,x,92)<.5);
    }
  }
}
function vent(kit:Kit,skin:RoofSkin,x:number,z:number,y:number,turned:boolean){
  const L=1.25,W=.55,H=.62,glow:MaterialKey=kit.stage==='circus'?'circusGlow':kit.parallel?'coolLight':'light',post=skin.post,side=PX|NX|PZ|NZ;kit.level(0);
  /** `l` along the ridge, `w` across it. */
  const box=(l:number,h:number,w:number,a:number,b:number,c:number,key:MaterialKey,faces:number)=>turned?kit.box(x+w,y+h,z+l,c,b,a,key,faces):kit.box(x+l,y+h,z+w,a,b,c,key,faces);
  box(0,-.05,0,2*L+.2,.5,2*W+.2,skin.wall,side|PY);box(0,.42,0,2*L-.06,H-.14,2*W-.06,glow,side);
  for(const w of [-W,W]){const n=kit.mobile?4:9;for(let i=0;i<=n;i++)box(-L+2*L*i/n,.42,w,i%n?.07:.13,H,.07,post,side);for(const h of [.14,.72])box(0,h,w,2*L+.1,.1,.11,post,side|PY|NY);}
  for(const l of [-L,L])for(const h of [.14,.42,.72])box(l,h,0,.08,.07,2*W,post,side|PY|NY);
  const out=sheets(kit),P=(l:number,h:number,w:number):Point=>turned?[x+w,y+h,z+l]:[x+l,y+h,z+w],l=L+.42,w=W+.45,low=.7,high=1.28;
  for(const s of [-1,1]){
    out.face(skin.pan,[P(-l,low,s*w),P(l,low,s*w),P(l,high,0),P(-l,high,0)],[0,1,0]);out.face(post,[P(-l,low-.1,s*w),P(l,low-.1,s*w),P(l,low,s*w),P(-l,low,s*w)],turned?[s,0,0]:[0,0,s]);
    out.face(skin.wall,[P(s*L,.7,-W),P(s*L,.7,W),P(s*L,high-.06,0)],turned?[0,0,s]:[s,0,0]);out.face(post,[P(s*l,low-.1,-w),P(s*l,high-.1,0),P(s*l,high,0),P(s*l,low,-w)],turned?[0,0,s]:[s,0,0]);out.face(post,[P(s*l,low-.1,w),P(s*l,high-.1,0),P(s*l,high,0),P(s*l,low,w)],turned?[0,0,s]:[s,0,0]);
    out.face(post,[P(-l,low-.1,s*w),P(l,low-.1,s*w),P(l,high-.1,0),P(-l,high-.1,0)],[0,-1,0]);
  }
  out.done();box(0,high+.03,0,2*l+.06,.16,.2,skin.roof,side|PY);
}
