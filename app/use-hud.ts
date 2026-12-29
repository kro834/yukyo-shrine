import {createContext,useContext,useEffect,useSyncExternalStore,type RefObject} from 'react';
import type {Bindings} from './bindings.ts';
import type {PadFamily} from './input-glyphs.ts';
import {INITIAL_HUD,type HudState,type Store} from './hud-store.ts';
import type {MotionBus,MotionFrame} from './hud-motion.ts';
export const HudContext=createContext<{store:Store<HudState>;bus:MotionBus;bindings:Bindings;family:PadFamily;/** The touch layer is laid out for the left hand. */turned:boolean}|null>(null);
const alone=()=>()=>{};
/** `select` returns a primitive or an object that lies in the store, never a new one: identity is what decides about a render. */
export function useHud<S>(select:(s:HudState)=>S):S{
 const store=useContext(HudContext)?.store,read=()=>select(store?store.get():INITIAL_HUD);
 return useSyncExternalStore(store?store.subscribe:alone,read,read);
}
/** `bind` makes the writer of one element and must keep its identity (module level, or useCallback), otherwise it is bound again on every render. */
export function useMotion<E extends HTMLElement>(ref:RefObject<E|null>,bind:(el:E)=>(f:MotionFrame)=>void):void{
 const bus=useContext(HudContext)?.bus;
 useEffect(()=>{const el=ref.current;return el&&bus?bus.on(bind(el)):undefined;},[bus,ref,bind]);
}
