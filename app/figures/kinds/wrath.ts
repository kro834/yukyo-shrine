import * as THREE from 'three';
import type {Beat,Design,Frame} from '../figure.ts';
import {smooth,mix,type Vec} from '../sculpt.ts';
import {gait} from '../gait.ts';
import {carry,plantFeet} from '../biped.ts';
import {FINALE_BALANCE,finalePhase} from '../../enemy-traits.ts';
import {PLATES,arms,leg,scarf,skirt,trunk} from './_wrath-body.ts';
import {hand,head} from './_wrath-head.ts';

export const wrath:Design={
 build(s){
  s.bone('hips',null,[0,1.02,0]);s.bone('spine','hips',[0,1.12,0]);s.bone('chest','spine',[0,1.36,0]);s.bone('neck','chest',[0,1.95,0]);s.bone('head','neck',[0,2.06,.02]);
  s.bone('armR','chest',[-.36,1.78,0]);s.bone('foreR','armR',[-.44,1.36,0]);s.bone('handR','foreR',[-.40,.98,0]);s.bone('fingersA','handR',[-.43,.856,.004]);s.bone('fingersB','handR',[-.37,.856,.004]);s.bone('thumb','handR',[-.446,.940,.010]);s.bone('foreR-back','foreR',[-.42,1.15,-.05]);
  s.bone('armL','chest',[.36,1.80,0]);s.bone('stump','armL',[.445,1.57,0]);
  for(const [k,d] of [['L',1],['R',-1]] as const){
   s.bone('thigh'+k,'hips',[.17*d,1.02,0]);s.bone('shin'+k,'thigh'+k,[.22*d,.56,.004]);s.bone('foot'+k,'shin'+k,[.23*d,.09,0]);s.bone('thigh'+k+'-front','thigh'+k,[.20*d,.80,.05]);s.bone('shin'+k+'-front','shin'+k,[.22*d,.32,.05]);
   s.bone('face'+k,'head',[.07*d,2.20,.12]);s.bone('chest'+k,'chest',[.18*d,1.66,0]);s.bone('belly'+k,'spine',[.16*d,1.22,0]);s.bone('pelvis'+k,'hips',[.16*d,.98,0]);
  }
  s.bone('jaw','head',[0,2.150,.030]);for(let i=0;i<4;i++)s.bone('scarf'+i,'chest',[[-.38,-.13,.11,.35][i],1.92,0]);
  for(const [name,a] of PLATES)s.bone('skirt-'+name,'hips',[Math.sin(a)*.29,1.075,Math.cos(a)*.21]);
  trunk(s);arms(s);leg(s,'L');leg(s,'R');skirt(s);scarf(s);head(s);hand(s,[-.40,.98,0]);
 },
 joints(r){for(const k of ['L','R'])r.limb('leg'+k,'thigh'+k,'shin'+k,'foot'+k,[0,0,1]);r.limb('armR','armR','foreR','handR',[-1,0,-.3]);},
 walk:gait(1.45,.083,.50,.10),feet:[{x:-.23,z:0,phase:0},{x:.23,z:0,phase:.5}],
 beat:e=>{const phase=finalePhase('wrath',e.traitTime);return phase==='pressure'?null:{beat:phase as Beat,into:0};},
 pose(f){carry(f,{});f.rig.solve();plantFeet(f,{toe:.15});},
};
