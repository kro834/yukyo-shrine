/** Development only: what robots and measurements may see. */
export const DEV=!!(import.meta as unknown as {env?:{DEV?:boolean}}).env?.DEV;
const EVERY=500;
/** `?fps=1` for reports about load: pictures a second and the longest of them, in a corner, twice a second. */
export function paceLine(){
 if(new URLSearchParams(location.search).get('fps')!=='1')return null;
 const line=document.body.appendChild(document.createElement('output'));line.className='page-pace';let pictures=0,sum=0,worst=0;
 return {
  frame(ms:number){pictures++;sum+=ms;worst=Math.max(worst,ms);if(sum<EVERY)return;line.textContent=Math.round(pictures*1000/sum)+' fps · '+Math.round(worst)+' ms';pictures=sum=worst=0;},
  remove(){line.remove();},
 };
}
