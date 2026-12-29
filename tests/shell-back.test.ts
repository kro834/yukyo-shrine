import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

/** The shell with a night that is only a name, on a phone whose history can be walked back. */
registerHooks({load(url,ctx,next){return url.endsWith('/app/raise-night.ts')?{format:'module',shortCircuit:true,source:'export const lookAhead=()=>{};export const raiseNight=async()=>globalThis.fakeNight;'}:next(url,ctx);}});
class Target extends EventTarget{}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loose=any;
const G=globalThis as Loose,win:Loose=new Target(),doc:Loose=new Target(),stack:Loose[]=[{router:1}],tick:((t:number)=>void)[]=[];let at=0,left=false;
const history={get state(){return stack[at];},pushState(s:Loose){stack.length=at+1;stack.push(s);at++;}};
const back=()=>{if(at===0){left=true;return;}at--;const e:Loose=new Event('popstate');e.state=stack[at];win.dispatchEvent(e);};
const root:Loose=new Target();root.dataset={};root.ownerDocument=doc;root.requestPointerLock=()=>Promise.resolve();
Object.assign(doc,{defaultView:win,documentElement:root,hidden:false,hasFocus:()=>true,visibilityState:'visible'});Object.assign(win,{history,setTimeout,clearTimeout});
for(const [k,v] of Object.entries({window:win,document:doc,location:{search:'',reload(){}},localStorage:{getItem:()=>null,setItem(){}} ,matchMedia:(q:string)=>Object.assign(new Target(),{matches:/coarse/.test(q)}),requestAnimationFrame:(f:any)=>{tick.push(f);return 1;},cancelAnimationFrame(){},navigator:{maxTouchPoints:5,userAgent:'iPhone',getGamepads:()=>[]}}))Object.defineProperty(G,k,{value:v,configurable:true,writable:true});

test('going back while the way out of the book waits for another quality calls it off, and the night keeps its guard',async()=>{
 let preparing:number|null=null;
 G.fakeNight={world:{get preparing(){return preparing;},crouching:false,riding:false,pact:()=>({ask:null})},loop:{guidance:{nights:1}},mapOpen:false,tune(){},resize(){},ready(){},begin(){},rest(){},idle(){},play:()=>null};
 const {createShell}=await import('../app/shell.ts'),s:Loose=createShell(),phase=()=>s.page.get().flow.phase;s.mount(root);
 let t=0;const frame=()=>{t+=16;for(const f of tick.splice(0))f(t);};
 frame();s.start({stage:'shrine',mode:'normal',replay:false});s.canvas.current=Object.assign(new Target(),{dataset:{run:String(s.page.get().run)}});
 for(let i=0;i<60&&phase()!=='ready';i++){frame();await new Promise(r=>setTimeout(r,10));}
 s.touched();frame();assert.equal(phase(),'play');
 s.press('menu');preparing=.3;frame();s.resume();frame();assert.equal(phase(),'pause');assert.ok(s.page.get().wait>0,'the way back waits');
 back();frame();assert.equal(phase(),'pause');assert.equal(s.page.get().wait,0,'the gesture calls it off');assert.equal(left,false);
 s.resume();preparing=null;frame();s.touched();frame();assert.equal(phase(),'play');
 back();frame();assert.equal(phase(),'pause','the next gesture opens the book');assert.equal(left,false,'and does not leave the page');
});
