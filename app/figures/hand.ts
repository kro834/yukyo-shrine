import type {Sculpt,Stuff,Vec} from './sculpt.ts';

export type HandOptions={
 /** Name of the wrist bone it hangs from and the wrist's place. */parent:string;at:Vec;/** -1 right, 1 left. */side:number;
 /** Overall size, and the length of the fingers relative to the palm. */size?:number;reach?:number;
 stuff:Stuff;nail?:Stuff;/** Resting curl, 0 straight. */curl?:number;/** Spread between fingers. */spread?:number;/** Fingers that are missing, 0 index … 3 little. */missing?:readonly number[];
};
/** A jointed hand that hangs down with the thumb forward and the palm towards the body. Adds the bones `<parent>-fingers`,
 * `<parent>-tips` and `<parent>-thumb`; turning them about z by a positive `side*angle` closes the hand. */
export function hand(s:Sculpt,o:HandOptions){
 const k=o.size??1,f=o.reach??1,[x,y,z]=o.at,side=o.side,curl=o.curl??.12,spread=o.spread??1,at=(a:number,b:number,c:number):Vec=>[x+side*a*k,y+b*k,z+c*k],bones={fingers:o.parent+'-fingers',tips:o.parent+'-tips',thumb:o.parent+'-thumb'};
 const knuckle=-.088,mid=knuckle-.046*f;
 s.bone(bones.fingers,o.parent,at(0,knuckle,.004));s.bone(bones.tips,bones.fingers,at(-curl*.03*f,mid,.004));s.bone(bones.thumb,o.parent,at(-.004,-.030,.030));
 // Palm: thicker at the heel and thumb side, hollow on the inside.
 s.loft([{at:at(0,.012,0),rx:.019*k,rz:.026*k},{at:at(-.002,-.022,.004),rx:.0215*k,rz:.034*k},{at:at(-.003,-.060,.004),rx:.0170*k,rz:.040*k},{at:at(-.001,knuckle-.006,.003),rx:.0125*k,rz:.040*k}],{around:14,steps:7,level:true,ends:[true,true],stuff:o.stuff,bind:p=>{const t=Math.max(0,Math.min(1,(y+(knuckle+.022)*k-p.y)/(.028*k)));return [[o.parent,1-t],[bones.fingers,t]];}});
 for(let i=0;i<4;i++){
  if(o.missing?.includes(i))continue;const w=[.0092,.0098,.0091,.0077][i]*k,l=[.92,1,.94,.74][i]*f,c=(1.5-i)*.0205,out=(1.5-i)*.0042*spread,a=at(.001,knuckle+.004,c),b=at(-curl*.030*f,knuckle-.046*l,c+out),d=at(-curl*.030*f-curl*.045*l,knuckle-.078*l,c+out*1.7),e=at(-curl*.030*f-curl*.115*l,knuckle-.104*l,c+out*2.1),cutA=y+mid*k;
  s.limb([a,b,d,e],[w*1.06,w,w*.86,w*.52],{around:7,steps:8,stuff:o.stuff,bind:p=>{const t=Math.max(0,Math.min(1,(cutA+.010*k-p.y)/(.020*k)));return [[bones.fingers,1-t],[bones.tips,t]];}});
  if(o.nail)s.limb([[(d[0]*.35+e[0]*.65)+side*w*.32,d[1]*.35+e[1]*.65,d[2]*.35+e[2]*.65],[e[0]+side*w*.18,e[1]-.014*k,e[2]]],[w*.60,w*.18],{around:5,steps:2,flat:.45,stuff:o.nail,bind:bones.tips});
 }
 s.limb([at(-.003,-.022,.022),at(-.010,-.050,.050),at(-.016,-.078*Math.min(1.3,f),.062),at(-.020,-.098*Math.min(1.3,f),.066)],[.0135*k,.0115*k,.0095*k,.0055*k],{around:7,steps:6,stuff:o.stuff,bind:p=>{const t=Math.max(0,Math.min(1,(p.z-z-.024*k)/(.016*k)));return [[o.parent,1-t],[bones.thumb,t]];}});
 return bones;
}
