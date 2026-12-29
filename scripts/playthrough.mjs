/** A robot plays the game from the title to the result, with real key presses, mouse moves, finger touches or a virtual pad.
 *
 *   node scripts/playthrough.mjs [--view 1280x720,390x844,…] [--device kbm|pad|touch] [--switch pad,kbm]
 *        [--stage shrine] [--mode normal] [--route gold|red|blue] [--caught] [--tour] [--all] [--hud] [--text 1.5]
 *        [--quality high] [--sharp] [--seed 17] [--base http://localhost:5176] [--out folder] [--budget 330] [--pictures off] [--blind]
 *
 * It needs a development server: it reads the world through window.__yukyo, but it only ever acts through the devices.
 * --tour opens every screen and tries every tool, but does not walk the night to its end. --all plays the three main
 * windows in full and tours the other six. Behind the page the world is drawn at half size, with --sharp at full size.
 * --blind never draws the world at all: for the rules and the shell, when no shader and no picture matter. --budget counts the page's own working
 * seconds, so that a machine busy with other things does not end the run. The exit code is 1 when a promise is broken;
 * report.json holds everything. */
import {mkdirSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {loadavg} from 'node:os';
import path from 'node:path';
import {contactSheet,metricsOf,openBrowser} from './lib/browser.mjs';

// --- Everything the robot knows about the shell --------------------------------------------------------------------
/** Each entry lists ways to find one thing, today's shell and the coming one side by side; the first that exists counts. */
const UI={
 begin:[{css:'button[data-title=start]'},{css:'.cover-slips button',text:'^場所と難しさを選ぶ'}],
 archive:[{css:'button[data-title=archive]'},{css:'.cover-slips button',text:'^記録帳'}],
 archiveBack:[{css:'button[aria-label=記録帳を閉じる]'},{css:'.view.book button[aria-label=戻る]'}],
 stage:id=>[{css:'button[data-initial-stage="'+id+'"]'},{css:'.tiles [data-stage="'+id+'"]'}],
 mode:id=>[{css:'button[data-mode="'+id+'"]'},{css:'.modes [data-mode="'+id+'"]'},{css:'[data-mode="'+id+'"]'}],
 enter:[{css:'.choice-enter'}],
 gate:[{css:'.lock-resume'}],
 leaves:[{css:'.settings-tabs [role=tab]'},{css:'.pause-tabs [role=tab]'}],
 resume:[{css:'.menu-action.primary'},{css:'.pause button.leaf',text:'^探索に戻る'},{text:'^探索に戻る'}],
 decline:[{css:'.pact-decline'}],
 resultButtons:[{css:'.clear-screen button'},{css:'.result-acts button'}],
 /** Finger targets of the play screen. */
 touch:{light:[{css:'button[aria-label^=フラッシュライトを]'},{css:'[data-slot=light]'}],crouch:[{css:'button[aria-label=しゃがむ],button[aria-label=立ち上がる]'},{css:'[data-slot=crouch]'}],use:[{css:'.door-action'},{css:'[data-slot=use]:not([data-off])'}],
  burst:[{css:'button[aria-label^=バースト]'},{css:'[data-slot=burst]'}],timeStop:[{css:'button[aria-label^=時間停止]'},{css:'[data-slot=stop]'}],item:[{css:'button[aria-label=鈴を投げる],button[aria-label=御札を置く]'}],mirror:[{css:'button[aria-label=鏡を使う]'}],
  sprint:[{css:'button[aria-label^=ダッシュを]'}],stick:[{css:'.touch-pad[aria-label^=移動]'}],map:[{css:'.strip'}],menu:[{css:'button[aria-label=一時停止メニューと設定]'},{css:'[data-slot=menu]'}],kit:[{css:'[data-slot=kit]'}],petal:id=>[{css:'.petal[data-slot='+id+']'}]},
};
const KEYS={use:'KeyE',light:'KeyF',crouch:'KeyC',burst:'KeyQ',timeStop:'KeyT',mirror:'KeyV',item:'KeyR',bell:'Digit1',ward:'Digit2',turn:'Space',map:'KeyM',menu:'KeyP'};
const PAD={use:1,light:5,crouch:3,burst:7,timeStop:6,mirror:2,item:17,bell:14,ward:15,turn:0,map:8,menu:9,sprint:4,up:12,down:13,left:14,right:15,confirm:0,back:1};
/** Three windows are played in full, the other six are toured. */
const FULL=['1280x720','390x844','844x390'],TOUR=['1920x1080','320x568','568x320','360x640','820x1180','1180x820'];

// --- Options ---------------------------------------------------------------------------------------------------------
const args=process.argv.slice(2),flag=n=>args.includes('--'+n),opt=(n,d)=>{const i=args.indexOf('--'+n);return i<0||i+1>=args.length?d:args[i+1];};
if(flag('help')){console.log('See the head of scripts/playthrough.mjs.');process.exit(0);}
const o={base:opt('base',process.env.BASE??'http://localhost:5176').replace(/\/$/,''),stage:opt('stage','shrine'),mode:opt('mode','normal'),route:opt('route','gold'),device:opt('device',null),change:opt('switch','').split(',').filter(Boolean),caught:flag('caught'),tour:flag('tour'),hud:flag('hud'),text:Number(opt('text','1')),quality:opt('quality',null),seed:Number(opt('seed','17')),out:opt('out',path.join(process.cwd(),'work','playthrough')),budget:Number(opt('budget','330')),pictures:opt('pictures','on')!=='off'&&!flag('blind')};
if(flag('seed')&&(!/^\d{1,10}$/.test(opt('seed',''))||o.seed>0xffffffff)){console.error('Use an integer seed from 0 to 4294967295.');process.exit(2);}
const views=flag('all')?[...FULL,...TOUR]:opt('view','1280x720').split(',');
for(const d of [o.device,...o.change])if(d&&!['kbm','pad','touch'].includes(d)){console.error('Unknown device '+d+'.');process.exit(2);}
if(!['gold','red','blue'].includes(o.route)){console.error('Unknown route '+o.route+'.');process.exit(2);}
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),round=(v,n=0)=>Number(v.toFixed(n));
class Stop extends Error{}
/** Whoever ends the robot from outside still gets the report of what it has seen. */
let ended=null;for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{if(ended)process.exit(1);ended='ended from outside';});

// --- One night -------------------------------------------------------------------------------------------------------
async function play(view,{tour}){
 const [width,height]=view.split('x').map(Number);if(!(width>0&&height>0))throw new Error('A window is given as 1280x720, not '+view);
 const small=Math.min(width,height)<700||width===820||height===820,first=o.device??(small?'touch':'kbm'),began=Date.now(),out=path.join(o.out,view+'-'+first);mkdirSync(out,{recursive:true});
 // Pictures of an earlier run would pass for those of this one.
 for(const f of readdirSync(out))if(/^\d\d-.*\.png$|^sheet\.png$/.test(f))rmSync(path.join(out,f));
 const r={view,device:first,stage:o.stage,mode:o.mode,finished:false,reached:'start',steps:[],checks:[],screens:{},hitches:[],pictures:[]};
 // The first night draws no omen, so every run starts from the same rules; a phone always starts on its own quality.
 const prefs={revision:2,stickSensitivity:1,touchSensitivity:1,mouseSensitivity:1,textScale:o.text,...(o.quality?{quality:o.quality}:{})};
 const b=await openBrowser({width,height,touch:first==='touch',base:o.base,seed:o.seed,storage:{'yukyo-preferences-v1':prefs},blind:flag('blind')}),{page,cdp}=b;let device=null,s={},seen=0,open=[],fresh=true;
 let worked=0,last=false;const seconds=()=>round((Date.now()-began)/1000,1),say=t=>{r.steps.push({at:seconds(),t});if(!flag('quiet'))console.log(('       '+seconds()).slice(-7)+' s  '+t);},check=(name,ok,detail='')=>{r.checks.push({name,ok:!!ok,detail:String(detail)});if(!ok)say('FAIL '+name+(detail?' ('+detail+')':''));return !!ok;};
 const qa=(name,...a)=>page.evaluate(({name,a})=>window.__qa[name](...a),{name,a}),late=()=>!last&&(!!ended||worked/1000>o.budget);
 /** A frame counts as slow only if the thread was really busy that long; the rest was the machine working for others. Of
  * several slow frames in one stride the meter cannot tell which one worked, so the longest answers for all. */
 const settle=busy=>{worked+=busy;const left=busy-(s.others??0);for(const [i,f] of open.sort((a,b)=>b.ms-a.ms).entries())r.hitches.push({...f,cpu:Math.round(Math.min(left,f.ms)),stood:f.stood&&!i&&Math.min(left,f.ms)>50});open=[];};
 const step=async(n=1,render=false)=>{
  if(late())throw new Stop(ended??'still not done after '+o.budget+' s of work');
  // The meter is read on the way to the next frames and so tells about the last ones: one journey to the page instead of two.
  const [busy,now]=await Promise.all([b.cpu(),page.evaluate(({n,render,seen})=>window.__qa.advance(n,{render}).then(s=>({...s,slow:window.__qa.slow.slice(seen)})),{n,render,seen})]);
  settle(busy);seen+=now.slow.length;open=now.slow.map(f=>({...f,stood:!fresh}));s=now;return s;
 };
 const find=async list=>{for(const q of list){const hit=await qa('locate',q);if(hit)return {...hit,q};}return null;};
 // Whatever is waited for takes longer where other programs want the processor too.
 const wait=async(test,ms,what)=>{const from=Date.now();ms*=clamp(loadavg()[0]/4,1,20);for(;;){const v=await test();if(v)return v;if(ended)throw new Stop(ended);if(Date.now()-from>ms)throw new Stop('waited '+Math.round(ms/1000)+' s for '+what);await sleep(120);}};
 const idle=n=>step(n);

 /** Photographs a screen and measures what is written and pressed on it. */
 const screen=async name=>{
  const touch=device?.kind==='touch',a=await qa('audit',{touch});const seen=new Set();a.faults=a.faults.filter(f=>{const k=f.kind+f.at+f.text;return seen.has(k)?false:seen.add(k);});
  r.screens[name]={words:a.words,controls:a.controls,nodes:a.nodes,faults:a.faults};
  if(!o.pictures)return;
  const file=path.join(out,String(r.pictures.length).padStart(2,'0')+'-'+name+'.png');
  try{await qa('canvasShare',flag('sharp')?1:.5);const before=fresh;fresh=true;await step(1,true);fresh=before;const data=await page.screenshot({path:file,timeout:600000});r.pictures.push({label:name,file,data});}
  catch(e){if(e instanceof Stop)throw e;r.pictures.push({label:name,file:null});say('no picture of '+name+': '+e.message.split('\n')[0]);}
  finally{await qa('canvasShare',.12);settle(await b.cpu());}
 };

 // Devices: what a hand does, as events of the browser ---------------------------------------------------------------
 const kbm=()=>{
  let mx=width/2,my=height/2,gain=.0014,lastTurn=0;const down=new Set();
  const key=async(code,on)=>{if(on===down.has(code))return;if(on)down.add(code);else down.delete(code);await page.keyboard[on?'down':'up'](code);};
  return {kind:'kbm',
   async tap(a){await page.keyboard.down(KEYS[a]);await step(2);await page.keyboard.up(KEYS[a]);await step(2);},
   async drive({turn=0,forward=0,run=false}){
    await key('ShiftLeft',run);await key('KeyW',forward>0);await key('KeyS',forward<0);
    if(!s.locked){// Without a lock the arrow keys still turn the head.
     await key('ArrowLeft',turn>.08);await key('ArrowRight',turn<-.08);return;}
    await key('ArrowLeft',false);await key('ArrowRight',false);
    // The hand learns how far the view goes for one count, as a player does.
    const want=clamp(turn,-1.1,1.1);let left=Math.abs(want)>.012?Math.round(-want/gain):0;lastTurn=left;while(left){const d=clamp(left,-160,160);mx+=d;await page.mouse.move(mx,my);left-=d;}
   },
   learn(yaw){if(Math.abs(lastTurn)>60&&Math.abs(yaw)>.02)gain=clamp(gain*.6+Math.abs(yaw/lastTurn)*.4,.0004,.006);lastTurn=0;},
   async stop(){for(const c of [...down])await key(c,false);},
   async press(hit){mx=hit.x;my=hit.y;await page.mouse.move(mx,my);await page.mouse.down();await idle(2);await page.mouse.up();},
   async back(){await page.keyboard.press('Escape');},
   async grab(){// Today a double click on the picture takes the mouse, tomorrow the starting press has done it.
    if((await step(2)).locked)return true;await page.mouse.move(mx=width/2,my=height/2);
    for(const n of [1,2]){await page.mouse.down({clickCount:n});await page.mouse.up({clickCount:n});await sleep(250);if((await step(3)).locked)return true;}return false;},
  };
 };
 const pad=()=>{
  const buttons={},push=async(i,v)=>{buttons[i]=v;await qa('padSet',{buttons});},sticks=axes=>qa('padSet',{axes,buttons});
  const press=async i=>{await push(i,1);await step(3);await push(i,0);await step(3);};
  return {kind:'pad',
   async tap(a){await press(PAD[a]);},
   async drive({turn=0,forward=0,run=false,frames=6}){
    // The stick asks for a speed; a hand eases off as the view comes round. The curves are those of the game's own notes.
    const speed=clamp(Math.abs(turn)/(frames/60)*.8,0,2.6),deflect=Math.abs(turn)<.02?0:clamp(.14+.86*Math.pow(speed/2.7,1/1.5),0,1);buttons[PAD.sprint]=run?1:0;await sticks([0,-forward*(run?1:.95),-Math.sign(turn)*deflect,0]);
   },
   learn(){},async stop(){buttons[PAD.sprint]=0;await sticks([0,0,0,0]);},
   /** The cross walks the focus to the control; a control it cannot reach is a fault of the screen. */
   async press(hit){
    let way='down',turned=0;const trail=[],ways=[],BACK={up:'down',down:'up',left:'right',right:'left'};
    for(let i=0;i<48;i++){way=await qa('bearing',hit.q);if(!way)return;if(way==='here')break;
     // A target that lies between two rows sends the focus back and forth; whoever has to turn round steps aside instead.
     if(way===BACK[ways.at(-1)])way=(/up|down/.test(way)?['right','left']:['down','up'])[turned++%2];
     ways.push(way);await press(PAD[way]);trail.push(way+' '+await page.evaluate(()=>(document.activeElement?.getAttribute('aria-label')??document.activeElement?.textContent??'').trim().slice(0,8)));}
    if(way!=='here'){check('the pad reaches '+hit.text,false,hit.label+', last steps: '+trail.slice(-8).join(', '));await page.mouse.click(hit.x,hit.y);await idle(3);return;}
    await press(PAD.confirm);
   },
   async back(){await press(PAD.back);},
   async grab(){const gate=await find(UI.gate);if(gate){await page.mouse.click(gate.x,gate.y);await sleep(250);}return true;},
  };
 };
 const touch=()=>{
  const fingers=new Map();let gain=.0045,moved=0,home=null,sprinting=false;const points=list=>list.map(([id,p])=>({id,x:p.x,y:p.y,radiusX:8,radiusY:8,force:.5})),send=(type,list=[...fingers])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points(list)});
  const down=async(id,x,y)=>{fingers.set(id,{x,y});await send('touchStart');},to=async(id,x,y)=>{const p=fingers.get(id);if(p&&Math.hypot(p.x-x,p.y-y)<.5)return;fingers.set(id,{x,y});await send('touchMove');},up=async id=>{const p=fingers.get(id);if(!fingers.delete(id))return;await send('touchEnd',[[id,p]]);};// The end of a touch names the fingers that leave, not those that stay.
  const tapAt=async(x,y)=>{await down(9,x,y);await step(5);await up(9);await step(3);};
  const run=async on=>{const key=await find(UI.touch.sprint);if(!key||on===sprinting)return;sprinting=on;await tapAt(key.x,key.y);};
  return {kind:'touch',
   async tap(a){
    const hit=UI.touch[a]&&await find(UI.touch[a]);if(hit){await tapAt(hit.x,hit.y);return;}
    if(a==='use'){await step(4);return;}// This key is only there while something can be used.
    // Things without a key of their own lie under 道具: press, slide to the petal that opens, let go. A bag with one kind in it opens none.
    const name={mirror:'mirror',item:'bell'}[a],kit=name&&await find(UI.touch.kit);if(!kit){check('a finger finds '+a,false);return;}
    await down(9,kit.x,kit.y);await step(9);const petal=await find(UI.touch.petal(name));
    if(petal){await to(9,(kit.x+petal.x)/2,(kit.y+petal.y)/2);await step(1);await to(9,petal.x,petal.y);await step(2);}await up(9);await step(3);
   },
   async drive({turn=0,forward=0,run:fast=false}){
    if(!home){const old=await find(UI.touch.stick),wide=width>height;home=old?{x:old.x,y:old.y,old:true}:wide?{x:width*.174,y:height*.62}:{x:width*.215,y:height*.81};}
    if(home.old)await run(fast&&forward>0);
    if(forward){if(!fingers.has(1))await down(1,home.x,home.y);// Past the ring means running, so walking stays well inside it.
     await to(1,home.x,home.y-Math.sign(forward)*(home.old?46:fast?88:44));}else await up(1);
    const x0=width*.5,x1=width*.94,y=height*(width>height?.45:.33);moved=0;if(Math.abs(turn)<.012){await up(2);return;}
    let left=clamp(-turn/gain,-260,260);if(!fingers.has(2))await down(2,left>0?x0+8:x1-8,y);let p=fingers.get(2);
    if(p.x+left>x1||p.x+left<x0){await up(2);await down(2,left>0?x0+8:x1-8,y);p=fingers.get(2);left=clamp(left,x0-p.x,x1-p.x);}
    moved=left;const parts=Math.ceil(Math.abs(left)/60);for(let i=1;i<=parts;i++)await to(2,p.x+left*i/parts,y);
   },
   learn(yaw){if(Math.abs(moved)>30&&Math.abs(yaw)>.03)gain=clamp(gain*.6+Math.abs(yaw/moved)*.4,.002,.013);moved=0;},
   async stop(){for(const id of [...fingers.keys()])await up(id);if(home?.old&&sprinting)await run(false);},
   async press(hit){await tapAt(hit.x,hit.y);},
   async back(){const hit=await find([...UI.archiveBack,...UI.resume]);if(hit)await tapAt(hit.x,hit.y);},
   async grab(){return true;},
  };
 };
 const use=async kind=>{
  if(device)await device.stop();if(kind==='pad')await qa('padOn');else await qa('padOff');device={kbm,pad,touch}[kind]();
  if(first!=='touch'&&o.change.includes('touch'))await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:kind==='touch',maxTouchPoints:5});
  if(kind==='pad'&&s.phase==='play'){// The first press on a new device has to count.
   await qa('padSet',{axes:[0,0,0,0]});}
  await idle(3);
 };
 const click=async(list,what)=>{// A control may wait for something, as 探索に戻る does for the mouse.
  let hit=await find(list);for(let i=0;!hit&&i<12;i++){await idle(8);await sleep(100);hit=await find(list);}if(!hit)throw new Stop('cannot find '+what);await device.press(hit);await idle(4);return hit;};

 // Walking ---------------------------------------------------------------------------------------------------------------
 let paces=0,deaths=0,replans=0,lay=0,veiled=null;const given=new Set();const near=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const events=async()=>{
  if(s.phase==='cards'){await screen('cards');await declineCards();}
  if(s.deaths>deaths){deaths=s.deaths;say('caught, '+deaths+' so far');if(lay)for(const id of [...taken])if(!given.has(id))taken.delete(id);lay=s.dropped;await device.stop();await idle(20);if(!r.screens.caught)await screen('caught');await regain();return 'caught';}
  if(s.phase==='pause'||s.phase==='ready')await regain();
  return null;
 };
 /** Play has stopped or not begun: whatever a player of this device would do next. */
 const regain=async()=>{
  for(let i=0;i<8;i++){
   if(s.phase==='pause')await click(UI.resume,'探索に戻る');
   if(device.kind==='kbm'&&!s.locked)await device.grab();if(device.kind==='pad')await device.grab();
   if(s.phase==='ready'){await device.drive({forward:1});await step(4);await device.stop();}
   await step(2);if(s.phase==='play')return true;await sleep(200);
  }
  return s.phase==='play';
 };
 const declineCards=async()=>{const hit=await find(UI.decline);if(!hit)throw new Stop('the pact cards cannot be declined');for(let i=0;i<6&&s.phase==='cards';i++){await device.press(hit);await idle(30);}};
 const move=async(want,frames=6,render=false)=>{const from=s.yaw;await device.drive({...want,frames});await step(frames,render);device.learn(Math.atan2(Math.sin(s.yaw-from),Math.cos(s.yaw-from)));};
 const face=async(point,close=.12)=>{for(let i=0;i<24;i++){const turn=await qa('turnTo',point);if(Math.abs(turn)<close)return true;await move({turn},4);if(await events())return false;}return false;};
 const defend=async()=>{
  if(s.threat!=='chase'||paces%3)return;const foes=await qa('foes'),foe=foes.filter(f=>!f.dormant).sort((a,b)=>near(a,s)-near(b,s))[0];if(!foe||near(foe,s)>9)return;
  if(s.burst<=0&&near(foe,s)<8){if(await face(foe,.5)){await device.tap('burst');say('flash at '+round(near(foe,s),1)+' m, threat '+s.threat);}}
  else if(!(s.stopWait>0)&&!(s.stop>0)){await device.tap('timeStop');say('time stopped at '+round(near(foe,s),1)+' m');}
 };
 /** Walks to a place. until: ends early. Returns 'there', 'caught', 'done' or 'lost'. */
 const walk=async(goal,{near:close=.5,run=true,until=()=>false,open=[],fight=true}={})=>{
  let tries=0,pressed=-99;const plan=async()=>{const p=await qa('plan',goal,{near:close,open});replans++;return p;};let p=await plan();if(!p)return 'lost';
  await step(1);// What was seen a moment ago still belongs to the way before.
  for(;;){
   if(until(s)){await device.stop();return 'done';}
   const e=await events();if(e){await qa('forget');return e;}
   if(s.y>4&&s.stage!=='mountain'){check('the way stays on the ground floor',false,'y '+round(s.y,1));return 'lost';}
   const w=s.steer;if(!w){p=await plan();if(!p)return 'lost';await step(1);continue;}if(w.done){await device.stop();return 'there';}
   if(fight)await defend();
   if(w.still>2600){tries++;if(tries>5)return 'lost';await device.stop();if(w.door?.shut&&Math.abs(w.door.turn)<1)await device.tap('use');else for(let i=0;i<3;i++)await move({turn:tries%2?1:-1,forward:-1},5);p=await plan();if(!p)return 'lost';await step(1);continue;}
   // Doors that give way to the body need no key; the others are asked for it once, standing close enough that no neighbour answers.
   if(w.door?.shut&&w.door.away<2.1&&Math.abs(w.door.turn)<.5&&paces-pressed>12&&(s.focus==='door'||s.focus===null)&&w.still>60){pressed=paces;await device.tap('use');}
   const turn=w.turn,sharp=Math.abs(turn);await move({turn,forward:sharp<.75?1:0,run:run&&sharp<.45&&(w.rest>2.2||close>1)&&!(w.door?.shut)},sharp>.75?4:w.rest<2?3:sharp<.06&&w.rest>5&&!w.door?12:6,paces%24===0);paces++;
  }
 };

 // The parts of a night --------------------------------------------------------------------------------------------------
 const menus=async()=>{
  await device.tap('menu');await idle(12);await sleep(150);await idle(4);
  if(!check('the menu opens',s.phase==='pause',s.phase))return;
  const list=await page.evaluate(sels=>{for(const q of sels){const all=[...document.querySelectorAll(q.css)].filter(e=>e.getClientRects().length);if(all.length)return {css:q.css,names:all.map(e=>e.textContent.trim())};}return null;},UI.leaves);
  if(!check('the pause book has leaves',!!list))return;
  for(let i=0;i<list.names.length;i++){const hit=await find([{css:list.css,text:'^'+list.names[i].replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$'}]);if(!hit)continue;await device.press(hit);await idle(14);await screen('pause-'+(i+1)+'-'+list.names[i]);}
  // Off the leaf row again, or a pad would have nothing to go up from.
  const first=await find([{css:list.css}]);if(first)await device.press({...first,q:{css:list.css}});await idle(6);
  const t=s.elapsed;await idle(60);check('the night stands still behind the book',s.elapsed===t,s.elapsed+' after '+t);
  await click(UI.resume,'探索に戻る');await sleep(100);await idle(4);check('the book closes',await regain(),s.phase);
 };
 /** Presses a key and says whether the world has answered. */
 const effect=async(name,action,read,wait=8)=>{const before=JSON.stringify(read(s));await device.tap(action);await idle(wait);const ok=JSON.stringify(read(s))!==before;return check(device.kind+': '+name,ok,before+' stayed');};
 const tools=async()=>{
  const old=!await page.evaluate(()=>!!window.__yukyo?.store);
  await page.evaluate(()=>window.__qa.mark('tools'));
  await effect('light goes out','light',s=>s.light);await screen('dark');await effect('light comes back','light',s=>s.light);
  await effect('crouch','crouch',s=>s.crouching);await effect('stand up','crouch',s=>s.crouching);
  const at={x:s.x,z:s.z},yaw=s.yaw;for(let i=0;i<8;i++)await move({turn:.4},4);check(device.kind+': the view turns',Math.abs(Math.atan2(Math.sin(s.yaw-yaw),Math.cos(s.yaw-yaw)))>.5,round(s.yaw-yaw,2)+' rad');
  // The first turn may have ended in front of a wall.
  for(let i=0;i<12&&near(s,at)<1;i++)if(i%3===2&&near(s,at)<.3)for(let k=0;k<3;k++)await move({turn:.5},4);else await move({forward:1},10);await device.stop();check(device.kind+': the body walks',near(s,at)>.6,round(near(s,at),2)+' m');
  if(!old){
   const from=s.yaw;if(device.kind!=='touch'){await device.tap('turn');await idle(24);check(device.kind+': turning back',Math.abs(Math.atan2(Math.sin(s.yaw-from),Math.cos(s.yaw-from)))>2.6,round(s.yaw-from,2)+' rad');}
   await device.tap('map');await idle(20);await screen('map');await device.tap('map');await idle(12);
  }
  if(s.mode==='gallery')return;
  await effect('flash','burst',s=>s.burst>0,4);await effect('time stops','timeStop',s=>s.stop>0,4);await screen('time-stop');
  if(s.items.bell>0)await effect('a bell is thrown','item',s=>s.items.bell,10);
  await idle(90);
 };
 const profile=async()=>{
  // The HUD's own cost: the picture is not drawn, and only code of React and of the shell counts.
  await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:250});
  const measure=async(name,act)=>{
   await step(60);const a=await metricsOf(cdp);await cdp.send('Profiler.start');for(let i=0;i<60;i++){await act?.(i);await step(6);}const {profile:p}=await cdp.send('Profiler.stop'),z=await metricsOf(cdp);
   const by=new Map(p.nodes.map(n=>[n.id,n.callFrame]));let react=0,busy=0;p.samples.forEach((id,i)=>{const f=by.get(id),d=p.timeDeltas[i]||0;if(!f||['(idle)','(program)','(root)'].includes(f.functionName))return;busy+=d;if(/react|jsx|scheduler|base-ui|lucide/i.test(f.url))react+=d;});
   const cpu=(z.TaskDuration-a.TaskDuration)*1000;return {name,react:round(cpu*react/Math.max(1,busy),1),cpu:Math.round(cpu),layouts:z.LayoutCount-a.LayoutCount};
  };
  // React is told apart by the address of its files. A page packed into one file hides it, so the profile first has to see it at work: the map opens and closes.
  const seen=await measure('opening the map',i=>i===10||i===40?device.tap('map'):0);
  const still=await measure('standing'),thumb=await measure('moving',i=>device.drive({forward:i%20<16?1:0,turn:Math.sin(i/9)*.1}));await device.stop();await cdp.send('Profiler.disable');const nodes=(await qa('audit',{})).nodes;r.hud={seen,still,thumb,nodes};
  if(check('the profile can tell React apart',seen.react>0,seen.react+' ms while the map opens; needs a server that hands out single files')){check('React stands still for 6 s in 25 ms',still.react<=25,still.react+' ms');check('React with a moving stick in 40 ms',thumb.react<=40,thumb.react+' ms');}check('at most 30 layouts in 6 s',still.layouts<=30,still.layouts);check('at most 140 nodes in play',nodes<=140,nodes);
 };
 /** A bead in the hand vanishes from the scene with the next picture, and without pictures not at all. */
 const taken=new Set(),seek=async color=>(await qa('beads')).filter(b=>b.dropped||b.color===color&&!taken.has(b.id)).sort((a,b)=>Number(b.dropped)-Number(a.dropped)||near(a,s)-near(b,s))[0]??null;
 const total=()=>s.held.blue+s.held.red+s.held.gold;
 const fetch=async color=>{
  for(let i=0;i<10;i++){
   const bead=await seek(color);if(!bead)throw new Stop('no '+color+' bead left on the ground floor');
   // Other beads come along on the way; only the one that was wanted ends it. What was dropped may be of any colour.
   const hand=()=>bead.dropped?total():s.held[color],before=hand(),got=()=>hand()>before;say('to the '+(bead.dropped?'dropped':color)+' bead '+bead.id+', '+Math.round(near(bead,s))+' m');
   const end=await walk(bead,{near:.9,until:got});if(end==='caught')continue;
   if(!got()&&end==='there'){// Gold has to be taken by hand.
    await face(bead,.3);for(let k=0;k<4&&!got();k++){await device.tap('use');await move({forward:1},5);}await device.stop();}
   if(got()){if(!bead.dropped)taken.add(bead.id);else lay=0;say('took '+bead.id);await screen('bead-'+color);return true;}
   if(end==='lost')say('no way to '+bead.id);taken.add(bead.id);say('gave up on '+bead.id);
  }
  throw new Stop('could not take a '+color+' bead');
 };
 const altar=async()=>page.evaluate(()=>{const w=window.__qa.world,a=w.altarPosition,g=w.goalPosition;return {x:a.x,z:a.z,front:{x:a.x,z:a.z-1.75},gate:{x:g.x,z:g.z+1.5},door:{minX:g.x-3,maxX:g.x+3,minZ:g.z-.25,maxZ:g.z+.35}};});
 const offer=async()=>{
  for(let i=0;i<8;i++){
   if(!total())return false;const a=await altar(),end=await walk(a.front,{near:.6});if(end==='caught')return false;if(end==='lost')throw new Stop('no way to the altar');
   // Blue beads come along by themselves, so what the hand holds is counted here and not at the start.
   const before=total();await face(a,.25);for(let k=0;k<5&&total()===before&&s.phase==='play';k++){await device.tap('use');await idle(8);}
   if(total()<before){for(const id of taken)given.add(id);say('offered '+(before-total())+', unlocked '+s.unlocked);await screen(s.unlocked?'rite':'offered');await events();return true;}
  }
  throw new Stop('the altar takes nothing');
 };
 /** Eight seconds in the ring: always towards the side the pursuer is not on. */
 const rite=async()=>{
  const a=await altar();for(let i=0;i<2400&&s.unlocked&&s.rite;i++){
   if(await events()==='caught')return false;const foe=(await qa('foes')).filter(f=>!f.dormant).sort((p,q)=>near(p,s)-near(q,s))[0],far=foe?near(foe,s):99;
   if(foe&&far<4.5&&s.burst<=0&&await face(foe,.55)){await device.tap('burst');say('flash in the ring at '+round(far,1)+' m');continue;}
   const aim=await page.evaluate(({a,foe})=>{
    // Of the places on two circles around the altar that can be run to in a straight line, the one farthest from the pursuer.
    const w=window.__qa.world,p=w.camera.position,walls=w.obstacles.filter(o=>o.maxX>a.x-9&&o.minX<a.x+9&&o.maxZ>a.z-9&&o.minZ<a.z+9);let best=null,most=-Infinity;
    for(const q of [5.6,4])for(let k=0;k<20;k++){const x=a.x+Math.cos(k*Math.PI/10)*q,z=a.z+Math.sin(k*Math.PI/10)*q,l=Math.hypot(x-p.x,z-p.z);if(l<.8)continue;let clear=true,close=99;for(let t=.15;t<=l&&clear;t+=.15){const u=p.x+(x-p.x)*t/l,v=p.z+(z-p.z)*t/l;clear=Math.hypot(u-a.x,v-a.z)<6.5&&!walls.some(o=>u>o.minX-.46&&u<o.maxX+.46&&v>o.minZ-.46&&v<o.maxZ+.46);if(foe)close=Math.min(close,Math.hypot(u-foe.x,v-foe.z));}
     if(!clear)continue;const score=foe?Math.min(close,3)*2+Math.hypot(x-foe.x,z-foe.z):-l;if(score>most){most=score;best={x,z};}}
    return best;},{a,foe:foe??null});
   if(!aim||far>9){await device.stop();await step(6);continue;}
   const turn=await qa('turnTo',aim);await move({turn,forward:Math.abs(turn)<1?1:0,run:Math.abs(turn)<.6},4,i%40===0);
  }
  return s.unlocked&&!s.rite;
 };
 const beCaught=async()=>{
  say('looking for a mask to be caught by');const from=s.deaths;for(let i=0;i<60&&s.deaths===from;i++){
   const foe=(await qa('foes')).filter(f=>!f.dormant).sort((a,b)=>near(a,s)-near(b,s))[0];if(!foe){check('there is a mask to be caught by',false);return;}
   const end=await walk(foe,{near:1,until:s=>s.deaths>from,fight:false,run:near(foe,s)>14});if(end==='lost')await idle(120);if(s.threat==='chase'&&near(foe,s)<12){await device.stop();for(let k=0;k<40&&s.deaths===from;k++)await step(10);await events();}
  }
  await events();check('being caught wakes the visitor elsewhere',s.deaths>from&&s.phase==='play',s.phase);
 };

 // From the title to the result --------------------------------------------------------------------------------------------
 try{
  say(view+', '+first+', load '+loadavg()[0].toFixed(1));
  // The game looks for a glass once, at the start: whoever touches later must have had one all along. The browser's own emulation
  // would take the mouse away with it, as on a phone, so it only runs while the fingers do.
  if(first!=='touch'&&o.change.includes('touch'))await page.addInitScript(()=>Object.defineProperty(navigator,'maxTouchPoints',{configurable:true,get:()=>5}));
  await page.goto(b.base+'/'+(flag('seed')?'?seed='+o.seed:''),{waitUntil:'load',timeout:900000});
  // The title comes from the server and looks finished before anything on it answers; React marks what it has taken over.
  await wait(()=>page.evaluate(()=>!!window.__qa&&Object.keys(document.querySelector('button')??{}).some(k=>k.startsWith('__reactProps'))&&['title','select'].includes(window.__qa.snapshot().phase)),90000,'the title');r.reached='title';say('title');
  await page.evaluate(()=>document.fonts.ready);
  await step(2,true);await use(first);await idle(20);await screen('title');
  const book=await find(UI.archive);if(check('the archive is offered',!!book)){await device.press(book);await idle(20);await screen('archive');const back=await find(UI.archiveBack);check('the archive opens',!!back);if(device.kind==='touch'&&back)await device.press(back);else await device.back();await idle(20);check('the archive closes',!!await find(UI.begin),s.phase);}
  await click(UI.begin,'the way to the places');await idle(16);await page.evaluate(()=>window.__qa.release());await wait(()=>page.evaluate(()=>window.__qa.snapshot().phase==='select'),60000,'the places');await step(2);await screen('select');
  const world=await page.evaluate(()=>window.__qa.world?.stage??null);await click(UI.stage(o.stage),'the stage '+o.stage);
  if(world&&world!==o.stage){// Today's shell builds the place as soon as it is chosen.
   await page.evaluate(()=>window.__qa.release());await wait(()=>page.evaluate(id=>window.__qa.world?.stage===id&&window.__qa.snapshot().phase==='select',o.stage),90000,'the place to be built');await step(3);}
  // Building is measured in real time, as the visitor lives it.
  const tasks=await page.evaluate(()=>{window.__qa.mark('veil');return window.__qa.tasks.length;}),chosen=await find(UI.mode(o.mode));if(!chosen)throw new Stop('cannot find the mode '+o.mode);await device.press(chosen);await idle(3);
  const pressed=Date.now(),enter=await find(UI.enter);if(enter)await device.press(enter);await page.evaluate(()=>window.__qa.release());
  if(await page.evaluate(()=>!!window.__yukyo?.store)){
   await sleep(900);r.reached='veil';if(o.pictures)await page.screenshot({path:path.join(out,String(r.pictures.length).padStart(2,'0')+'-veil.png'),timeout:600000}).then(data=>r.pictures.push({label:'veil',data}),()=>say('no picture of the veil'));
   await wait(()=>page.evaluate(()=>['ready','play','fault'].includes(window.__qa.snapshot().phase)),150000,'the end of the veil');
   const long=await page.evaluate(i=>Math.max(0,...window.__qa.tasks.slice(i).map(t=>t.ms)),tasks);r.veil={seconds:round((Date.now()-pressed)/1000,1),longest:Math.round(long),load:round(loadavg()[0],1)};
   check('no task over 50 ms behind the veil',long<=50||loadavg()[0]>5,Math.round(long)+' ms at load '+r.veil.load);await step(2,true);await screen('ready');
   check('the lifting curtain leaves the controls and invitation clear',await page.evaluate(()=>!document.querySelector('.veil[data-lifting] :is(button,input,.veil-tale,.veil-work,.veil-place)')));
  }
  await step(2,true);if(!await regain())throw new Stop('play does not begin, the phase is '+s.phase);r.reached='play';say('play, seed '+s.seed);r.seed=s.seed;
  if(flag('seed')&&!check('the requested night is played',s.seed===o.seed,'expected '+o.seed+', got '+s.seed))throw new Stop('wrong seed');
  if(device.kind==='kbm')check('the mouse is captured',s.locked);
  await step(4,true);await step(4,true);deaths=s.deaths;const ready=await page.evaluate(()=>{window.__qa.mark('play');return window.__qa.links.length;});settle(await b.cpu());fresh=false;r.hitches=[];
  await qa('beads');await idle(30);await screen('play');await tools();if(o.hud)await profile();await menus();
  if(o.caught)await beCaught();
  if(!tour){
   const lamps=await qa('lanterns');if(lamps.length&&s.mode!=='gallery'){const lamp=lamps.filter(l=>!l.lit).sort((a,b)=>near(a,s)-near(b,s))[0];if(lamp){say('to a lantern, '+Math.round(near(lamp,s))+' m');
    // It stands in a corner of its crossing: beside it one may be behind the wall, from the middle nothing is in between.
    const middle={x:Math.round(lamp.x/4)*4,z:Math.round(lamp.z/4)*4},there=await walk(middle,{near:.6})==='there'&&await face(lamp,.2);await device.stop();await step(4);
    if(check('the crossing can be reached and the lantern faced',there)){
     // A stop within 60 cm of the middle can still leave the corner just outside the 2.4 m reach. Walk the last part, then press once.
     for(let i=0;i<3&&near(lamp,s)>2.4;i++){await move({forward:1},6);await device.stop();await step(5);}
     const aim=s.focus,away=near(lamp,s);await device.tap('use');await idle(100);
     const now=(await qa('lanterns')).sort((a,b)=>near(a,lamp)-near(b,lamp))[0];
     check('the lantern answers',now?.lit||s.told,round(away,4)+' m away, in reach: '+aim);await screen('lantern');
    }
   }}
   const changes=[...o.change],change=async()=>{const next=changes.shift();if(!next)return;say('now with '+next);const lost=device.kind==='pad';await use(next);
     if(lost){check('a pad that is gone opens the pause book',s.phase==='pause','the phase is '+s.phase);await regain();}
     // One press, nothing before it: a game that swallows the first input of a new device fails here. Only fingers have to wake
     // their keys first, since nobody can aim at what is not drawn yet.
     if(next==='touch'){await device.press({x:width*.7,y:height*.3});await regain();await idle(20);}
     const light=s.light;await device.tap('light');await idle(10);check('the first press after changing to '+next+' counts',s.light!==light,'light stayed '+light);await regain();if(s.light===light)await effect('light answers after the change','light',s=>s.light);await effect('light again after the change','light',s=>s.light);await screen('device-'+next);};
   if(s.mode!=='gallery'){
    await page.evaluate(()=>window.__qa.mark('blue'));await fetch('blue');await change();
    // An offering is safe from capture, so whoever loses the bead on the way simply fetches it again.
    for(let i=0;i<6&&!s.offered.blue&&!s.offered.red;i++){if(!total())await fetch('blue');await offer();}check('the altar takes an offering',s.offered.blue+s.offered.red>0);await change();
    const need={gold:1,red:2,blue:6}[o.route],have=()=>s.held[o.route]+(s.offered[o.route]??0);
    // Whoever is caught in the ring loses the open gate as well and begins again with the beads.
    for(let i=0;i<14&&!(s.unlocked&&!s.rite);i++){
     if(s.unlocked){await page.evaluate(()=>window.__qa.mark('rite'));if(!await rite()&&s.unlocked)await walk((await altar()).front,{near:3});continue;}
     await page.evaluate(()=>window.__qa.mark('beads'));while(have()<need&&!(s.finale&&total()))await fetch(o.route);
     if(s.finale){await page.evaluate(()=>window.__qa.mark('finale'));if(!r.screens.finale)await screen('finale');// Under a finger a hunt leaves the key to the wards.
       if(s.mirror.count>0&&!(s.mirror.remaining>0)&&!(device.kind==='touch'&&s.items.ward>0&&s.threat==='chase'))await effect('the mirror shows them','mirror',s=>s.mirror.remaining>0);}
     await offer();}
    check('the gate opens and the ring is held',s.unlocked&&!s.rite,s.unlocked?'the rite is not over':'still locked');
   }
   await page.evaluate(()=>window.__qa.mark('gate'));for(let i=0;i<10&&!s.completed;i++){await idle(20);const a=await altar();if(await walk(a.gate,{near:.3,until:s=>s.completed,open:[a.door]})==='lost')await idle(60);}
   await device.stop();await idle(30);r.finished=check('the result appears',s.completed&&s.phase==='result',s.phase);r.reached=s.phase;await screen('result');
   const buttons=await find(UI.resultButtons);check('the result offers a way on',!!buttons);if(buttons&&device.kind==='pad'){await qa('padSet',{buttons:{[PAD.down]:1}});await step(3);await qa('padSet',{buttons:{[PAD.down]:0}});await step(3);check('the pad moves on the result',await page.evaluate(()=>document.activeElement?.tagName==='BUTTON'));}
   // The next night has a veil of its own: what is built behind it does not count.
   veiled=await page.evaluate(()=>window.__qa.links.length);
   try{const old=s.seed;await idle(150);if(s.phase==='result')await step(2,true);await screen('result-late');const was=s.phase;
    if(device.kind==='pad'){await page.evaluate(()=>document.querySelector('[data-first]')?.focus());await qa('padSet',{buttons:{0:1}});await step(3);await qa('padSet',{buttons:{0:0}});await step(3);}else await click([{text:'^次の夜へ'}],'次の夜へ');
    say('second night from '+was+' -> '+s.phase);await page.evaluate(()=>window.__qa.release());await wait(()=>page.evaluate(()=>['ready','play','fault'].includes(window.__qa.snapshot().phase)),200000,'the second night');await step(3,true);await regain();await idle(20);await screen('second-night');
    const lit=s.light;await device.tap('light');await idle(8);const x=s.x,z=s.z;await device.drive({forward:1});await step(60);await device.stop();
    check('the second night is played',s.phase==='play'&&s.seed!==old&&s.deaths===0&&total()===0&&!s.completed&&s.light!==lit&&Math.hypot(s.x-x,s.z-z)>1,JSON.stringify([s.phase,old,s.seed,s.deaths,total(),lit,s.light,Math.hypot(s.x-x,s.z-z)]));say('seed '+s.seed);}catch(e){check('the second night',false,e.message);}
  }else r.finished=true;
  settle(await b.cpu());const links=await page.evaluate(([i,k])=>window.__qa.links.slice(i,k??undefined),[ready,veiled]),bad=r.hitches.filter(h=>h.stood);r.links=links;r.drawn=await page.evaluate(()=>{const d=window.__qa.lengths.filter(l=>l.drawn&&!['start','veil'].includes(l.where)).map(l=>l.ms).sort((a,b)=>a-b);return {frames:d.length,p50:d[d.length>>1],p95:d[Math.floor(d.length*.95)]};});
  check('no shader is built after the veil',!links.length,links.length+': '+[...new Set(links.map(l=>l.name))].slice(0,6).join(', '));check('no frame over 50 ms after the veil',!bad.length,bad.length+', worst '+Math.max(0,...bad.map(h=>h.cpu))+' ms, '+[...new Set(bad.map(h=>h.where))].join(', '));
 }catch(e){
  r.stopped=e.message.split('\n')[0];check('the run is not interrupted',false,r.stopped);if(!(e instanceof Stop))r.stack=e.stack;
  try{fresh=last=true;await screen('stopped');r.state=s;}catch{/* the page is gone */}
 }finally{
  // A broken shader or a lost module shows in the log even when the robot went on.
  r.rejections=await page.evaluate(()=>window.__qa.rejections).catch(()=>[]);r.troubles=b.troubles;const errors=b.troubles.filter(t=>t.kind!=='warning');check('no error in the console',!errors.length,errors.length+': '+(errors[0]?.text??''));check('no unhandled rejection',!r.rejections.length,r.rejections[0]);
  for(const kind of ['small text','small target','outside the window','cut off','overlap','page scrolls']){const all=Object.entries(r.screens).flatMap(([n,x])=>x.faults.filter(f=>f.kind===kind).map(f=>n+': '+(f.text||f.at)+' '+f.detail));check('nothing with '+kind,!all.length,all.length+', '+all[0]);}
  r.seconds=seconds();r.worked=Math.round(worked/1000);r.virtual=Math.round((s.t??0)/1000);r.replans=replans;
  // The game goes before the pictures are laid out: both together are too much for a small machine. Nothing here may hold up the report.
  const within=(ms,work)=>Promise.race([work.catch(()=>null),sleep(ms).then(()=>null)]),kept=r.pictures.filter(p=>p.data);await within(20000,page.close());
  if(kept.length)r.sheet=await within(120000,contactSheet(b.context,kept,{columns:width>height?4:6,width:width>height?480:260,file:path.join(out,'sheet.png')}))??undefined;
  for(const p of r.pictures)delete p.data;await within(20000,b.close());
  writeFileSync(path.join(out,'report.json'),JSON.stringify(r,null,1));
 }
 return r;
}

let broken=0;const results=[];
for(const [i,view] of views.entries()){if(ended)break;const tour=o.tour||flag('all')&&i>=FULL.length;let r=await play(view,{tour});
 // Where many programs share the memory, the kernel takes the browser first. That says nothing about the game.
 for(let again=0;again<2&&!ended&&r.troubles.some(t=>t.text==='the page crashed');again++){console.log('  the browser was killed, once more');r=await play(view,{tour});r.retried=again+1;}
 results.push(r);const bad=r.checks.filter(c=>!c.ok);broken+=bad.length;
 console.log('\n'+r.view+' '+r.device+': '+(r.finished?'finished':'reached '+r.reached)+' in '+r.seconds+' s ('+r.worked+' s of work, '+r.virtual+' s of play), '+r.checks.length+' checks, '+bad.length+' broken'+(r.sheet?', '+r.sheet:''));for(const c of bad)console.log('  - '+c.name+(c.detail?': '+c.detail:''));}
if(results.length>1)writeFileSync(path.join(o.out,'summary.json'),JSON.stringify(results.map(({view,device,finished,reached,seconds,checks})=>({view,device,finished,reached,seconds,broken:checks.filter(c=>!c.ok)})),null,1));
process.exit(broken?1:0);
