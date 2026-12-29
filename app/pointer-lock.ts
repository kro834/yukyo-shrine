/** Milliseconds throughout (performance.now()). Chromium refuses a new lock for 1.25 s after Esc, so asking
 * earlier wastes one of the two tries a visitor should ever have to notice. */
export const LOCK={cooldown:1300,settle:250,skip:2,refusals:2,patience:2000} as const;
/** The life of a pointer lock without the browser in it. `dragging` is the state for every browser that will not lock:
 * the view then turns while a mouse button is held, so no refusal ever ends in a dead screen. */
export class LockFlow{
 private current:'free'|'wanted'|'held'|'dragging'='free';
 private lostAt=-Infinity;private since=0;private refused=0;private skips=0;private settled=true;private lifted=false;
 get state(){return this.current;}
 /** Call it in the press itself. Returns how long to wait before askPointerLock. */
 request(now:number){
  if(this.current==='held')return 0;
  // One quiet try per resume: a page that was refused because it lost focus gets its lock back later.
  if(this.current==='dragging')this.refused=LOCK.refusals-1;
  // A refusal from before the menu says nothing about this press.
  else if(this.current==='free')this.refused=0;
  this.current='wanted';return Math.max(0,Math.ceil(this.lostAt+LOCK.cooldown-now))||0;
 }
 /** A lock can arrive after the menu took the wish back: the state then stays `free` and the page must let go of it. */
 acquired(now:number){
  if(this.current==='free')return;
  if(this.current!=='held'){this.since=now;this.skips=LOCK.skip;this.settled=this.lifted=false;}
  this.current='held';this.refused=0;
 }
 failed(now:number):'retry'|'drag'{
  void now;
  if(this.current==='held'||this.current==='free')return 'retry';
  if(++this.refused<LOCK.refusals)return 'retry';
  this.current='dragging';return 'drag';
 }
 lost(byPage:boolean,now:number):'pause'|null{
  const held=this.current==='held';
  if(byPage){if(this.current!=='dragging')this.current='free';return null;}
  if(!held)return null;
  this.current='free';this.lostAt=now;return 'pause';
 }
 /** The click that asked for the lock must not also open a door or flash. Buttons count again once all were up and .25 s passed. */
 swallows(now:number,anyDown:boolean){
  if(this.current!=='held'||this.settled)return false;
  if(!anyDown)this.lifted=true;
  if(!this.lifted||now-this.since<LOCK.settle)return true;
  this.settled=true;return false;
 }
 /** The first two moves after a lock carry the jump of the cursor to the centre. */
 skipMove(){if(this.current!=='held'||this.skips<=0)return false;this.skips--;return true;}
}
type LockElement=HTMLElement&{requestPointerLock?:(options?:{unadjustedMovement?:boolean})=>Promise<void>|void};
/** Must run inside a press. Resolves true only when the element really holds the lock. */
export async function askPointerLock(el:HTMLElement):Promise<boolean>{
 const target=el as LockElement,doc=el.ownerDocument;
 if(typeof target.requestPointerLock!=='function')return false;
 const attempt=async(options?:{unadjustedMovement:boolean})=>{
  // Older engines answer with an event instead of a promise; listen before asking so that a fast one is not missed.
  const promise=options?target.requestPointerLock!(options):target.requestPointerLock!();
  if(promise&&typeof promise.then==='function'){await promise;return doc.pointerLockElement===el;}
  if(doc.pointerLockElement===el)return true;
  return new Promise<boolean>(resolve=>{
   const done=()=>{clearTimeout(timer);doc.removeEventListener('pointerlockchange',done);doc.removeEventListener('pointerlockerror',done);resolve(doc.pointerLockElement===el);};
   const timer=setTimeout(done,LOCK.patience);
   doc.addEventListener('pointerlockchange',done);doc.addEventListener('pointerlockerror',done);
  });
 };
 try{return await attempt({unadjustedMovement:true});}
 catch(error){
  if((error as {name?:string}|null)?.name!=='NotSupportedError')return false;
  try{return await attempt();}catch{return false;}
 }
}
/** In fullscreen Esc would leave twice, once the lock and once the screen. Holding the key lets it only open the book. */
export function keepEscape(on:boolean,nav:object=navigator){
 const keyboard=(nav as {keyboard?:{lock?:(codes:string[])=>Promise<void>;unlock?:()=>void}}).keyboard;
 try{if(on)keyboard?.lock?.(['Escape'])?.catch(()=>{});else keyboard?.unlock?.();}catch{/* a refusal costs nothing: Esc then does what the browser wants */}
}
