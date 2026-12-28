import type {Rgb,StageLook} from './stage-look.ts';
/** The film: three's AgX with the stage's grade between its curve and its outset. The numbers live in stage-look.ts. */
export type Development=Pick<StageLook,'exposure'|'contrast'|'satLo'|'satHi'|'shadow'|'high'>;
/** Everything has moved into the look; only the world still asks. */
export const stageGrade=(_stage:string):null=>null;
type M3=number[][];
const IN:M3=[[.856627153315983,.0951212405381588,.0482516061458583],[.137318972929847,.761241990602591,.101439036467562],[.11189821299995,.0767994186031903,.811302368396859]],TO2020:M3=[[.6274,.3293,.0433],[.0691,.9195,.0113],[.0164,.0880,.8956]];
const OUTSET:M3=[[1.1271005818144368,-.11060664309660323,-.016493938717834573],[-.1413297634984383,1.157823702216272,-.016493938717834257],[-.14132976349843826,-.11060664309660294,1.2519364065950405]],TO709:M3=[[1.6605,-.5876,-.0728],[-.1246,1.1329,-.0083],[-.0182,-.1006,1.1187]];
const mul=(a:M3,b:M3)=>a.map(r=>[0,1,2].map(j=>r[0]*b[0][j]+r[1]*b[1][j]+r[2]*b[2][j])),glsl=(m:M3)=>`mat3(${[0,1,2].flatMap(c=>[0,1,2].map(r=>m[r][c].toFixed(8))).join(',')})`;
/** three r185's AgX with inset x Rec.2020 merged into one matrix, as GLSL constants. */
export const AGX_GLSL:[string,string,string]=[glsl(mul(IN,TO2020)),glsl(OUTSET),glsl(TO709)];
const at=(m:M3,v:number[])=>m.map(r=>r[0]*v[0]+r[1]*v[1]+r[2]*v[2]),clamp=(v:number,a=0,b=1)=>Math.min(b,Math.max(a,v)),smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const sigmoid=(x:number)=>{const a=x*x,b=a*a;return 15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232;};
/** JavaScript twin of develop() in the finish pass, for tests and tuning: scene-linear in, sRGB 0..255 out. */
export function gradeColor(c:Rgb,exposure:number,s:Development|null){
 let v=at(mul(IN,TO2020),c.map(x=>x*exposure*(s?s.exposure:1))).map(x=>sigmoid(clamp((Math.log2(Math.max(x,1e-10))+12.47393)/16.5)));
 if(s){const p=.22,q=1/(1+(s.contrast-1)*.35);v=v.map(x=>x<p?p*Math.pow(Math.max(0,x)/p,s.contrast):1-(1-p)*Math.pow(Math.max(0,1-x)/(1-p),q));
  const l=.2126*v[0]+.7152*v[1]+.0722*v[2],h=smooth(.10,.55,l),sat=s.satLo+(s.satHi-s.satLo)*h,lo=1-smooth(0,.42,l),k=.25+.75*smooth(0,.10,l);v=v.map((x,i)=>Math.max(0,l+(x-l)*sat+s.shadow[i]*lo*k+s.high[i]*h));}
 return at(TO709,at(OUTSET,v).map(x=>Math.pow(Math.max(0,x),2.2))).map(x=>{const y=clamp(x);return 255*(y<=.0031308?12.92*y:1.055*Math.pow(y,1/2.4)-.055);}) as Rgb;
}
