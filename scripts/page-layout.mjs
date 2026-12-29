/** Every screen of the page in ten windows and two sizes of type: nothing small, nothing cut off, nothing outside, nothing on top of something else.
 *
 *   node scripts/page-layout.mjs [--views 390x844,…] [--scales 1,1.5] [--only title,archive,select,ready,play,full,busy,line,note,caught,map,pause,cards,result]
 *        [--device touch|kbm] [--left] [--shots] [--base http://localhost:5176] [--out folder]
 *
 * It needs a development server. One night is built once and shown in all windows, so a run takes minutes and not an hour.
 * Exit code 1 = something is out of place; faults.json and, with --shots, the pictures lie in the folder. */
import {mkdirSync,writeFileSync} from 'node:fs';
import {openBrowser} from './lib/browser.mjs';
const args=process.argv.slice(2),opt=(n,d)=>{const i=args.indexOf('--'+n);return i<0||i+1>=args.length?d:args[i+1];};
const base=opt('base',process.env.BASE??'http://localhost:5176').replace(/\/$/,''),device=opt('device',''),views=opt('views','320x568,360x640,390x844,568x320,844x390,820x1180,1024x768,1280x720,1920x1080,2560x1440').split(','),scales=opt('scales','1,1.5').split(',').map(Number);
/** Shown as they are held: with thumbs. */
const TABLETS=['820x1180','1024x768'];
const only=opt('only','').split(',').filter(Boolean),shots=args.includes('--shots'),out=opt('out','work/page-layout');mkdirSync(out,{recursive:true});
/** The cut-outs of a phone held up, of the same phone on its side, and of a tablet. */
const SAFE={'390x844':{top:47,bottom:34},'844x390':{left:47,right:47,bottom:21},'820x1180':{top:24,bottom:20}},HOME={width:1280,height:720};
const browser=await openBrowser({...HOME,base,scale:.1,storage:{'yukyo-preferences-v1':{revision:2,quality:'low',touchMirror:args.includes('--left')}}}),{page,cdp}=browser;
// A window can be shown as a desktop and as a phone in one visit only if the machine could be both.
await page.addInitScript(()=>{Object.defineProperty(navigator,'maxTouchPoints',{get:()=>1});window.__tools={};document.modelContext={registerTool(t){window.__tools[t.name]=t;}};});
const began=Date.now(),say=(...a)=>console.log(((Date.now()-began)/1000).toFixed(1).padStart(6),...a),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const qa=(n,...a)=>page.evaluate(({n,a})=>window.__qa[n](...a),{n,a}),step=n=>page.evaluate(n=>window.__qa.advance(n,{render:false}),n),phase=()=>page.evaluate(()=>window.__yukyo.flow.phase);
const click=async(text,css='button')=>{const at=await qa('locate',{css,text});if(!at)throw new Error('no button '+text);await page.mouse.click(at.x,at.y);await step(6);};
const letters=scale=>page.evaluate(textScale=>window.__tools.configure_shrine_view.execute({textScale}),scale),insets=v=>cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:v}).catch(()=>{});
/** Everything at once: a chase with the whole display switched on, a bell, a refusal and a lift in reach. */
const SEAL={ready:false,busy:28,active:0,count:null,struck:false},BUSY={view:0xf5b,threat:'chase',full:true,
 notice:{key:'1',rank:3,text:'憎悪が目を覚ます。｜祭壇へ走れ'},hand:{kind:'reply',parts:[{text:'捧げる勾玉がない'}],done:false},focus:{kind:'mechanism',id:'mechanism',verb:'呼ぶ',detail:'昇降機をここへ呼ぶ',progress:0},
 goal:{step:'explore',title:'勾玉を探せ',detail:'青は青い辻の襖の奥、赤は赤い辻、金は横丁'},place:{kana:'ゐ',colour:'blue',area:'浴場跡の回廊',floor:1,tone:'red'},stamina:{shown:true,empty:false},
 seals:{burst:{...SEAL,busy:14},stop:SEAL,item:{...SEAL,ready:true,busy:0,count:3,kind:'ward'},mirror:{...SEAL,ready:true,busy:0,count:3}},marks:{torii:330,bundle:3,stairs:'up',station:'東の駅',reading:{colour:'gold',count:1,lean:2},toll:true},night:{state:'warning',phase:1,incense:2}};
/** Nothing happens, and still everything is asked for: goal and name of the place stand side by side. */
const FULL={...BUSY,threat:'none',notice:null,hand:null,focus:null};
/** Until every movement that ends has ended. */
const rest=async()=>{await sleep(80);for(let i=0;i<60&&await page.evaluate(()=>document.getAnimations().some(a=>a.playState!=='finished'&&a.effect?.getComputedTiming().iterations!==Infinity));i++)await sleep(80);};
const faults={};let count=0;
/** `said`: what the picture says at that moment. The next frame would say something else, so none comes before the picture has been judged. */
const measure=async(name,said)=>{
 if(only.length&&!only.includes(name.split('-')[0]))return;
 const seen=new Set();
 for(const view of views){
  const [width,height]=view.split('x').map(Number),touch=device?device==='touch':Math.min(width,height)<700||TABLETS.includes(view);await page.setViewportSize({width,height});await insets(SAFE[view]??{});
  // The print behind the menus is made anew a moment after a window has changed, and the lines of a result come one by one: both need a clock that runs.
  await qa('release');await sleep(name==='result'?1200:260);
  for(const scale of scales){
   await letters(scale);await step(8);if(said){await page.evaluate(p=>{window.__yukyo.store.set(p);},{device:touch?'touch':'kbm',...said});await rest();}
   for(const f of (await qa('audit',{touch})).faults){
    // The strip of bearings is cut by its own window long before it meets a key.
    if(f.at.startsWith('div.strip-band'))continue;const what=[f.kind,name,f.at,f.text].join(' | ');if(!seen.has(what)){seen.add(what);count++;}(faults[what]??=[]).push(`${view}@${scale} ${f.detail}`);
   }
   if(shots)await page.screenshot({path:`${out}/${name}-${view}${scale===1?'':'-'+scale*100}.png`}).catch(()=>{});
  }
 }
 await page.setViewportSize(HOME);await insets({});await letters(1);if(said)await page.evaluate(()=>window.__yukyo.store.set({notice:null,hand:null,note:null,caught:null}));await step(3);say(name,'measured, faults so far',count);
};
/** From wherever the hands have to be shown again into play. */
const enter=async()=>{for(let i=0;i<30&&await phase()!=='play';i++){if(await phase()==='ready'){await page.mouse.click(640,360);await sleep(200);await step(3);await page.keyboard.press('KeyW');}else await sleep(150);await step(6);}};
let stopped=null;
try{
 await page.goto(base+'/',{timeout:90000});for(let i=0;i<150&&!await page.evaluate(()=>!!window.__yukyo&&!!document.querySelector('button'));i++)await sleep(200);await page.evaluate(()=>document.fonts.ready);await step(4);
 await measure('title');await click('^記録帳');await measure('archive');await page.keyboard.press('Escape');await step(4);await click('場所と難しさを選ぶ');await measure('select');
 if(!only.length||only.some(n=>!['title','archive','select'].includes(n))){
  const at=await qa('locate',{css:'button',text:'踏み入れる'});await qa('release');await page.mouse.click(at.x,at.y);for(let i=0;i<3000&&!['ready','fault'].includes(await phase());i++)await sleep(200);
  await step(4);await measure('ready',{});await enter();await step(320);await measure('play',{});
  await measure('full',FULL);await measure('busy',BUSY);await measure('line',{notice:{key:'2',rank:1,text:'ゑの辻。青い勾玉が二つ、｜襖の奥に'},hand:{kind:'hint',parts:[{glyph:'map'},{text:'絵図。歩いた道は墨になる'}],done:false}});await measure('note',{note:{id:'shrine-3',clue:'金の辻は、鐘の三つ先'},hand:{kind:'reply',parts:[{text:'遠い。引きつけてから放て'}],done:false}});
  await measure('caught',{caught:['勾玉は、捕まった場所に落ちている','前に落とした分は、元の部屋へ戻った']});
  await page.keyboard.press('KeyM');await step(20);await measure('map',FULL);await page.keyboard.press('KeyM');await step(10);
  await page.keyboard.press('KeyP');await step(8);await measure('pause-絵図');for(const leaf of ['心得','手記','設定']){await click('^'+leaf,'.pause-tabs button');await measure('pause-'+leaf);}
  await click('^絵図','.pause-tabs button');await sleep(1500);await step(60);await click('探索に戻る');await enter();
  // An altar with two questions, whatever the night would have asked.
  await page.evaluate(async()=>{const {PACTS}=await import('/app/pacts.ts'),w=window.__yukyo.world,pact=v=>Object.defineProperty(w,'pact',{configurable:true,value:()=>v});pact({ask:{colour:'blue',cards:[PACTS.bolt,PACTS.doll]},answer:()=>pact({ask:null,answer(){}})});});
  await step(3);await measure('cards');const no=await qa('locate',{css:'button',text:'契らずに祈る'});await page.mouse.move(no.x,no.y);await step(2);await page.mouse.down();await step(45);await page.mouse.up();await enter();
  await page.evaluate(()=>Object.defineProperty(window.__yukyo.world,'completed',{configurable:true,value:true}));await step(4);await measure('result');
 }
}catch(e){stopped=String(e.stack??e).slice(0,600);say('stopped',stopped);}
finally{
 for(const [what,where] of Object.entries(faults).sort())console.log(what+'\n     '+where.slice(0,6).join(' ; ')+(where.length>6?' … '+where.length:''));
 const errors=browser.troubles.filter(t=>t.kind!=='warning').slice(0,5);console.log(count,'faults;',errors.length?JSON.stringify(errors):'no error in the console');writeFileSync(out+'/faults.json',JSON.stringify(faults,null,1));
 await browser.close();process.exitCode=count||stopped||errors.length?1:0;
}
