export type PlayMode = 'gallery' | 'normal' | 'hard' | 'nightmare';
export const PLAY_MODES = [
  {id:'gallery',name:'ギャラリー',detail:'影のいない回廊を、ゆっくり歩く。',label:'静かな散策'},
  {id:'normal',name:'ノーマル',detail:'灯りと足音に気を配り、勾玉を祭壇へ。',label:'探索と逃走'},
  {id:'hard',name:'ハード',detail:'影の目と耳が鋭くなる。',label:'高い警戒'},
  {id:'nightmare',name:'悪夢',detail:'鳥居の印は、灯りを消した時だけ。息も続かない。',label:'最高難度'},
] as const;
/** What makes a nightmare is the sense of the masks and the breath of the visitor, not their feet: every step of `speed` there is one that he
 * cannot run away from. */
export const modeRules=(mode:PlayMode)=>({enemies:mode!=='gallery',sense:mode==='nightmare'?1.6:mode==='hard'?1.35:1,speed:mode==='nightmare'?1.11:mode==='hard'?1.1:1,search:mode==='nightmare'?1.46:mode==='hard'?1.45:1});
/** Nightmare shows the altar bearing only in darkness and always limits sprinting. */
export const modeAids=(mode:PlayMode)=>({darkCompass:mode==='nightmare',staminaForced:mode==='nightmare'});
/** Graded noticing per mode; gallery keeps enemies inert. */
export const noticeRules=(mode:PlayMode):{seconds:number;darkRadius:number;darkFill:number}=>mode==='gallery'?{seconds:0,darkRadius:0,darkFill:0}:mode==='nightmare'?{seconds:.6,darkRadius:3.6,darkFill:1.5}:mode==='hard'?{seconds:.85,darkRadius:3,darkFill:1.25}:{seconds:1.2,darkRadius:2.4,darkFill:1};
