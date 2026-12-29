'use client';
import {useEffect,useMemo,useRef,useState,useSyncExternalStore,type CSSProperties} from 'react';
import {usePadFamily} from './bindings-panel';
import {Front} from './front';
import {Hud} from './hud';
import type {Store} from './hud-store';
import {LORE} from './lore';
import {MapSheet} from './map-sheet';
import {PactCards} from './pact-cards';
import {PauseBook} from './pause-book';
import {DEV} from './report';
import {Fault,Result} from './result';
import {createShell,NOT_HERE,type Shell} from './shell';
import {STAGES} from './stage-profile';
import {TouchLayer} from './touch-layer';
import {HudContext} from './use-hud';
import {Veil} from './veil';
/** Seconds a press is held on a card of the altar. */
const HOLD=.45;
const useStored=<T,>(store:Store<T>)=>useSyncExternalStore(store.subscribe,store.get,store.get);
/** Development only: robots and measurements read the night here. */
function useHandle(shell:Shell){
 useEffect(()=>{
  if(!DEV)return;
  Object.assign(window,{__yukyo:{store:shell.store,get world(){return shell.world;},get flow(){return shell.page.get().flow;}}});
  return()=>{delete (window as {__yukyo?:unknown}).__yukyo;};
 },[shell]);
}
/** The whole page: one screen after the other over one picture. What they mean is decided in shell.ts, how they look in their own files. */
export default function Shrine(){
 const root=useRef<HTMLElement>(null),[shell]=useState(createShell),{flow,run,device,devices,glass,grab,wait,map,ask,outcome,word,halt,easy}=useStored(shell.page),{prefs,bindings,records,archive,guidance,last,newcomer}=useStored(shell.memory.store);
 const {phase,session}=flow,{menu,store,bus}=shell,still=prefs.lessMotion,night=phase==='ready'||phase==='play'||phase==='cards'||phase==='pause';
 const family=usePadFamily(prefs.padGlyphs),hud=useMemo(()=>({store,bus,bindings,family,turned:prefs.touchMirror}),[store,bus,bindings,family,prefs.touchMirror]),hands=useMemo(()=>new Set(devices),[devices]),thumbs=useMemo(()=>({mirror:prefs.touchMirror,scale:prefs.touchScale,runMode:prefs.touchRun,text:prefs.textScale}),[prefs.touchMirror,prefs.touchScale,prefs.touchRun,prefs.textScale]);
 useEffect(()=>shell.mount(root.current!),[shell]);useHandle(shell);
 return <div ref={root as React.RefObject<HTMLDivElement>} className="stage" data-device={device} data-phase={phase} data-grab={grab||undefined} data-still={still||undefined} style={{'--ts':prefs.textScale} as CSSProperties}>
  {(phase==='title'||phase==='select')&&<Front phase={phase} last={last} newcomer={newcomer} records={records} found={archive} nav={menu} still={still} sound={shell.ui} onStart={shell.start} onPhase={p=>p==='title'?shell.title():shell.choose()}/>}
  {(phase==='veil'||night)&&<canvas key={'canvas'+run} ref={shell.canvas} data-run={run} tabIndex={-1} aria-label={STAGES[session.stage].name+'の一人称回廊'}/>}
  {night&&<HudContext value={hud}>
   <Hud press={shell.press}/>
   {map&&<MapSheet source={shell.map} view="carried" bus={bus}/>}
   {glass&&<TouchLayer handle={shell.fingers} root={root} store={store} bus={bus} prefs={thumbs} onTouchStart={shell.touched} carried={shell.carried}/>}
  </HudContext>}
  {(phase==='veil'||phase==='ready')&&<Veil key={'veil'+run} session={session} share={flow.share} label={flow.label} prologue={LORE[session.stage].prologue} ready={phase==='ready'} needsClick={grab} firstNight={easy} device={device} prefs={prefs} onPrefs={shell.prefer} onCancel={shell.cancel} nav={menu}/>}
  {phase==='pause'&&<PauseBook session={session} halt={halt} status={shell.status()} map={shell.map} notes={shell.notes()} prefs={prefs} onPrefs={shell.prefer} bindings={bindings} onBindings={shell.bind} devices={hands} device={device} guidance={guidance} onHintsReset={shell.teachAgain} tuning={shell.tuning}
   resumeWait={wait} onResume={shell.resume} onRestart={()=>shell.start({...session,seed:session.replay?session.seed:undefined})} onTitle={shell.title} nav={menu}/>}
  {phase==='cards'&&ask&&<PactCards key={ask.colour} ask={ask} hold={HOLD} nav={menu} still={still} onAnswer={shell.answer}/>}
  {phase==='result'&&outcome&&<Result session={session} result={outcome.score} facts={outcome.facts} best={outcome.best} next={outcome.next} still={still} nav={menu}
   onSame={()=>shell.start({...session,replay:true})} onNext={()=>shell.start({stage:session.stage,mode:session.mode,replay:false})} onElsewhere={shell.choose} onTitle={shell.title}/>}
  {phase==='fault'&&(flow.fault===NOT_HERE?<Fault text={NOT_HERE} act="開き直す" nav={menu} onBack={shell.reopen}/>:<Fault text={flow.fault??''} nav={menu} onBack={shell.choose}/>)}
  {phase==='play'&&grab?<p className="page-word" role="status">クリックしてカーソルを固定</p>:(phase==='ready'||phase==='play')&&word&&<p className="page-word" role="status">{word}</p>}
 </div>;
}
