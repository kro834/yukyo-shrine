/** What a browser on a phone does to a game: the back gesture leaves it, the screen dims, the bars eat a fifth of the picture. */
const MARK='yukyoGuard';
const marked=(state:unknown)=>!!state&&typeof state==='object'&&MARK in state;
/** Puts one entry of our own on top of the history, so that the back gesture is a pause and not an exit.
 * Arm it inside the press that starts or resumes: browsers skip entries that no gesture asked for.
 * Disarming leaves the entry where it is. Taking it back would be a navigation of its own, and the next run uses it again. */
export function guardBack(win:Window,onBack:()=>void):{arm():void;disarm():void;dispose():void}{
 let armed=false;
 const popped=(e:PopStateEvent)=>{if(marked(e.state)||!armed)return;armed=false;onBack();};
 win.addEventListener('popstate',popped);
 return {
  arm(){
   armed=true;if(marked(win.history.state))return;
   try{win.history.pushState({...win.history.state as object|null,[MARK]:true},'');}catch{armed=false;}
  },
  disarm(){armed=false;},
  dispose(){armed=false;win.removeEventListener('popstate',popped);},
 };
}
/** Keeps the screen awake while a run is played. The system drops the lock whenever the page is hidden, so it is asked for again on return. */
export class WakeHold{
 private readonly nav:Navigator;private readonly page:Document|undefined;private on=false;private asking=false;private lock:WakeLockSentinel|null=null;
 constructor(nav:Navigator,page:Document|undefined=globalThis.document){this.nav=nav;this.page=page;}
 set(on:boolean){
  if(on===this.on)return;
  this.on=on;
  if(on){this.page?.addEventListener('visibilitychange',this.back);void this.ask();return;}
  this.page?.removeEventListener('visibilitychange',this.back);const held=this.lock;this.lock=null;held?.release().catch(()=>{});
 }
 private back=()=>{if(this.page?.visibilityState==='visible')void this.ask();};
 private async ask(){
  if(this.asking||this.lock&&!this.lock.released||!this.nav.wakeLock||this.page&&this.page.visibilityState!=='visible')return;
  this.asking=true;
  // Refused on a low battery or without a gesture: the night goes on, the screen may dim.
  try{const got=await this.nav.wakeLock.request('screen');if(this.on)this.lock=got;else void got.release().catch(()=>{});}catch{/* see above */}finally{this.asking=false;}
 }
}
type OldElement=HTMLElement&{webkitRequestFullscreen?:()=>void|Promise<void>};
/** Only from inside a press. False where a phone has no fullscreen for pages; the game is laid out for its bars as well. */
export async function enterFullscreen(el:HTMLElement):Promise<boolean>{
 const page=el.ownerDocument as Document&{webkitFullscreenElement?:Element|null};
 if(page.fullscreenElement||page.webkitFullscreenElement)return true;
 try{
  if(el.requestFullscreen){await el.requestFullscreen({navigationUI:'hide'});return true;}
  const old=(el as OldElement).webkitRequestFullscreen;if(!old)return false;
  await old.call(el);return true;
 }catch{return false;}
}
