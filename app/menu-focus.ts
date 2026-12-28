import {useEffect,useRef,type RefObject} from 'react';
import type {MenuNav,NavMove} from './menu-input.ts';
export type MenuDirection='up'|'down'|'left'|'right';
type Bounds={left:number;top:number;width:number;height:number};
/** Follow the rendered rows, including the two-column phone layout. */
export function menuNeighbor(rects:Bounds[],current:number,direction:MenuDirection){
 if(current<0||!rects[current])return 0;
 const horizontal=direction==='left'||direction==='right',sign=direction==='left'||direction==='up'?-1:1;
 const center=(r:Bounds)=>[r.left+r.width/2,r.top+r.height/2],origin=center(rects[current]);
 let next=current,best=Infinity;
 rects.forEach((r,i)=>{if(i===current)return;const p=center(r),along=(p[horizontal?0:1]-origin[horizontal?0:1])*sign,cross=Math.abs(p[horizontal?1:0]-origin[horizontal?1:0]);
  if(along<2)return;const score=along+cross*3;if(score<best){best=score;next=i;}
 });return next;
}
export function focusMenu(choices:HTMLButtonElement[],direction:MenuDirection){
 const current=choices.indexOf(document.activeElement as HTMLButtonElement),next=menuNeighbor(choices.map(c=>c.getBoundingClientRect()),current,direction);
 choices[next]?.focus();return next;
}
/** Nearest box in a direction. Overlap on the cross axis beats distance, so a wide row under a grid is reachable from every column. */
export function neighbour(boxes:readonly Bounds[],from:number,dir:MenuDirection):number{
 const o=boxes[from];if(!o)return 0;
 const across=dir==='left'||dir==='right',sign=dir==='left'||dir==='up'?-1:1;let best=from,least=Infinity;
 const span=(b:Bounds,along:boolean)=>along===across?[b.left,b.left+b.width]:[b.top,b.top+b.height];
 const [a0,a1]=span(o,true),[c0,c1]=span(o,false);
 boxes.forEach((b,i)=>{if(i===from)return;const [b0,b1]=span(b,true),gap=sign>0?b0-a1:a0-b1;if(gap<-2)return;
  const [d0,d1]=span(b,false),miss=Math.max(0,d0-c1,c0-d1),drift=Math.abs(d0+d1-c0-c1)/2,score=gap+miss*4+drift*.2;
  if(score<least){least=score;best=i;}});
 return best;
}
const STOPS='button:not(:disabled),input:not(:disabled),[tabindex="0"]';
/** What can be reached now. Of a radio group only the chosen one counts; left and right walk inside the group. */
export const stops=(root:HTMLElement)=>[...root.querySelectorAll<HTMLElement>(STOPS)].filter(e=>!e.closest('[inert]')&&e.getClientRects().length>0&&!(e instanceof HTMLInputElement&&e.type==='radio'&&!e.checked));
/** Applies one move to the focused control. Native inputs keep their own meaning. */
export function moveFocus(root:HTMLElement,move:NavMove):'moved'|'changed'|'pressed'|'edge'|null{
 const all=stops(root),el=document.activeElement as HTMLElement|null,at=el?all.indexOf(el):-1;
 if(move==='confirm'){
  // Nothing chosen yet: the press shows where one stands instead of pressing something unseen.
  if(at<0){(root.querySelector<HTMLElement>('[data-first]')??all[0])?.focus({preventScroll:true});return 'moved';}
  if(el instanceof HTMLInputElement&&(el.type==='range'||el.type==='radio'))return null;
  el!.click();return 'pressed';
 }
 if(move==='back'||move==='prev'||move==='next')return null;
 if(at<0){(root.querySelector<HTMLElement>('[data-first]')??all[0])?.focus({preventScroll:true});return 'moved';}
 if(el instanceof HTMLInputElement&&(move==='left'||move==='right')){const step=move==='right'?1:-1;
  if(el.type==='range'){const old=el.value;if(step>0)el.stepUp();else el.stepDown();if(el.value===old)return 'edge';el.dispatchEvent(new Event('input',{bubbles:true}));return 'changed';}
  if(el.type==='radio'){const set=[...root.querySelectorAll<HTMLInputElement>('input[type=radio]')].filter(r=>r.name===el.name&&!r.disabled),to=set[set.indexOf(el)+step];if(!to)return 'edge';to.focus({preventScroll:true});to.click();return 'changed';}
 }
 const to=neighbour(all.map(e=>e.getBoundingClientRect()),at,move);if(to===at)return 'edge';
 all[to].focus({preventScroll:true});all[to].scrollIntoView({block:'nearest',inline:'nearest'});return 'moved';
}
export type ScopeActions={back:()=>void;turn?:(step:-1|1)=>void;/** Answers true when it has dealt with the move itself. */take?:(m:NavMove)=>boolean;onMove?:()=>void};
const open:HTMLElement[]=[];
/** Whether the last word came from keys or a pad: a screen that opens under such a hand shows at once where it stands. */
let steered=false;
/** One screen, one scope: takes the moves, starts at [data-first], keeps Tab inside and gives the focus back when it goes. */
export function useScope(ref:RefObject<HTMLElement|null>,nav:MenuNav,actions:ScopeActions){
 const latest=useRef(actions);useEffect(()=>{latest.current=actions;});
 useEffect(()=>{
  const root=ref.current;if(!root)return;
  const opener=document.activeElement;open.push(root);
  // The ring belongs to those who steer by it: a pad raises no keyboard event, so :focus-visible alone would hide it, and a screen that takes the focus for a finger would show it.
  const show=()=>{steered=true;root.dataset.nav='';},pointer=()=>{steered=false;delete root.dataset.nav;};if(steered)show();
  const hear=(m:NavMove)=>{show();const a=latest.current;
   if(a.take?.(m))return;
   if(m==='back')a.back();else if(m==='prev'||m==='next')a.turn?.(m==='next'?1:-1);
   else if(moveFocus(root,m)==='moved')a.onMove?.();
   // Where nothing is left to step to, the step pulls the text, and from its end back to its head: keys alone reach every line.
   else if(m==='down'||m==='up'){const box=scrollable();if(box)box.scrollTo(0,m==='up'?box.scrollTop-90:box.scrollTop+box.clientHeight>=box.scrollHeight-2?0:box.scrollTop+90);}};
  // The text that is too long is not always the box the focus stands in: a sheet of facts holds nothing to press.
  const long=(e:Element|null|undefined):e is HTMLElement=>e instanceof HTMLElement&&e.scrollHeight>e.clientHeight+1,scrollable=()=>{const own=document.activeElement?.closest('[data-scroll]');return long(own)?own:[...root.querySelectorAll('[data-scroll]')].find(long);};
  const offMoves=nav.subscribe(hear),offScroll=nav.scroll(dy=>scrollable()?.scrollBy(0,dy));
  const tab=(e:KeyboardEvent)=>{if((e.key==='PageDown'||e.key==='PageUp')&&open.at(-1)===root&&!latest.current.turn){const box=scrollable();if(box){e.preventDefault();box.scrollBy(0,box.clientHeight*(e.key==='PageDown'?.8:-.8));}return;}if(e.key!=='Tab'||open.at(-1)!==root)return;const all=stops(root),inside=root.contains(document.activeElement);show();
   if(!inside||document.activeElement===(e.shiftKey?all[0]:all.at(-1))){e.preventDefault();(e.shiftKey?all.at(-1):all[0])?.focus();}};
  document.addEventListener('keydown',tab);root.addEventListener('pointerdown',pointer);root.addEventListener('pointermove',pointer);
  (root.querySelector<HTMLElement>('[data-first]')??stops(root)[0])?.focus({preventScroll:true});
  return()=>{offMoves();offScroll();document.removeEventListener('keydown',tab);root.removeEventListener('pointerdown',pointer);root.removeEventListener('pointermove',pointer);
   const i=open.lastIndexOf(root);if(i>=0)open.splice(i,1);if(opener instanceof HTMLElement&&opener.isConnected)opener.focus({preventScroll:true});};
 },[ref,nav]);
}
