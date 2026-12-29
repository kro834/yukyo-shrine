import {assetPath} from './asset-path';
/** What an address leads to where nothing was ever built. It is served as a plain file, and the rest of the game may not have come along: so the
 * picture is drawn in the page itself, cut from the same papers as the cover, and the way back is an ordinary link that needs no script. */
const LOOK=`
.lost{container-type:size;position:fixed;inset:0;overflow:hidden;background:#060a13;color:#f0e6d0;font-family:'Yukyo Mincho','Hiragino Mincho ProN','Yu Mincho',serif;font-weight:600}
.lost svg{position:absolute;inset:0;width:100%;height:100%}
.lost-shade{position:absolute;inset:0;background:linear-gradient(90deg,transparent 46%,#0c1424c0 64%,#0c1424f5 78%),linear-gradient(0deg,#060a13c0,transparent 26%)}
.lost-words{position:absolute;right:calc(5vw + env(safe-area-inset-right));top:11vh;display:flex;flex-direction:row-reverse;align-items:flex-start;gap:min(3.4vw,44px);writing-mode:horizontal-tb}
.lost-words>*{writing-mode:vertical-rl;margin:0}
.lost h1{font-size:clamp(64px,19vh,190px);line-height:1;letter-spacing:.06em;color:#e0bc72;font-weight:600}
.lost p{font-size:clamp(17px,3.1vh,30px);line-height:1.5;letter-spacing:.2em;padding-top:.5em}
.lost a{display:flex;align-items:center;justify-content:center;min-width:clamp(52px,11vh,92px);height:clamp(230px,52vh,430px);font-size:clamp(19px,3.6vh,34px);letter-spacing:.16em;color:#14100a;text-decoration:none;background:linear-gradient(#d9b56a,#c39a4e);border:1px solid #4a3513;outline:3px solid #cba35a;outline-offset:-7px;box-shadow:0 10px 40px #060a13}
.lost a:hover{background:linear-gradient(#e8c983,#cfa75a)}.lost a:focus-visible{outline:3px solid #ffe0ae;outline-offset:4px}
@media (max-aspect-ratio:1/1){
 .lost svg{inset:0 auto auto calc(50cqw - 86cqh*364/720);width:calc(86cqh*1280/720);height:86cqh}
 .lost-shade{background:linear-gradient(#060a13d0,transparent 34%),linear-gradient(0deg,#060a13 14%,#060a13d9 27%,transparent 50%)}
 .lost-words{inset:calc(5vh + env(safe-area-inset-top)) 7vw calc(6vh + env(safe-area-inset-bottom));display:block}
 .lost h1{position:absolute;right:0;top:0;font-size:clamp(56px,20vw,130px)}.lost p{position:absolute;left:0;right:0;bottom:92px;padding:0;writing-mode:horizontal-tb;text-align:center;letter-spacing:.1em;font-size:clamp(16px,4.6vw,28px)}
 .lost a{position:absolute;left:0;right:0;bottom:0;height:auto;min-height:60px;writing-mode:horizontal-tb;font-size:clamp(18px,5vw,30px)}
}
@media (max-height:420px) and (min-aspect-ratio:1/1){.lost a{height:64vh}.lost h1{font-size:26vh}.lost p{font-size:max(15px,4.4vh)}}
@media (prefers-reduced-motion:no-preference){.lost-flame{animation:lost-flame 5.3s ease-in-out infinite}@keyframes lost-flame{0%,100%{opacity:1}38%{opacity:.86}44%{opacity:.62}50%{opacity:.94}81%{opacity:.8}}}
`;
const GOLD='#c79c52',BEAM='#7d2a22',SHADE='#5c1f1c';
/** Boards of the bridge from the visitor to the gate: near ones broad, far ones narrow, and behind the gate the last of them are broken off. */
const BOARDS=[720,664,616,575,540,510,485,464,446].map((y,i,all)=>{const at=(v:number)=>(720-v)/274,left=(v:number)=>90+214*at(v),right=(v:number)=>640-218*at(v),to=all[i+1]??434;return i===all.length-1?null:`M${left(y)} ${y}H${right(y)}L${right(to)} ${to}H${left(to)}Z`;}).filter((d):d is string=>!!d);
const cloud=(x:number,y:number,w:number)=>`M${x} ${y}h${w}a15 15 0 0 1 0 30h${-w*.22}a13 13 0 0 0 0 26h${w*.3}a14 14 0 0 1 0 28h${-w*.86}a14 14 0 0 1 0-28h${w*.1}a13 13 0 0 0 0-26h${-w*.32}a15 15 0 0 1 0-30z`;
export default function NotFound(){
 return <main className="lost"><style>{LOOK}</style>
  <svg viewBox="0 0 1280 720" preserveAspectRatio="xMinYMax slice" aria-hidden="true">
   <defs>
    <linearGradient id="lost-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b1328"/><stop offset=".62" stopColor="#13203c"/><stop offset="1" stopColor="#060a13"/></linearGradient>
    <radialGradient id="lost-moon"><stop offset="0" stopColor="#8ea0b4"/><stop offset="1" stopColor="#66788f"/></radialGradient>
    <radialGradient id="lost-glow"><stop offset="0" stopColor="#f2a55c" stopOpacity=".55"/><stop offset="1" stopColor="#f2a55c" stopOpacity="0"/></radialGradient>
    <radialGradient id="lost-deep" cy=".62" r=".6"><stop offset="0" stopColor="#020308"/><stop offset=".7" stopColor="#04060d" stopOpacity=".9"/><stop offset="1" stopColor="#04060d" stopOpacity="0"/></radialGradient>
    <filter id="lost-paper" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".11 .16" numOctaves="4" seed="7"/><feColorMatrix values="0 0 0 0 .02  0 0 0 0 .03  0 0 0 0 .06  0 0 0 1.3 -.5"/></filter>
   </defs>
   <path fill="url(#lost-sky)" d="M0 0H1280V720H0Z"/>
   <circle cx="150" cy="150" r="40" fill="url(#lost-moon)"/>
   <g fill="#1a2b52" fillOpacity=".85" stroke={GOLD} strokeOpacity=".42"><path d={cloud(60,166,190)}/><path d={cloud(470,96,240)}/><path d={cloud(-40,322,150)}/></g>
   <g fill={GOLD} fillOpacity=".7">{Array.from({length:46},(_,i)=>{const a=i*2.399,r=Math.sqrt(i)*21;return <circle key={i} cx={(560+Math.cos(a)*r*1.5).toFixed(1)} cy={(140+Math.sin(a)*r*.5).toFixed(1)} r={(.7+(i*7%5)*.32).toFixed(2)}/>;})}</g>
   {/* The water under the bridge, and the far bank that nobody reaches. */}
   <path fill="#0a1123" d="M0 452H1280V720H0Z"/><path fill="none" stroke="#2a3c62" strokeWidth="1.4" d="M0 476H250M470 470H760M30 520H190M590 516H900M0 578H110M690 580H1010M720 640H980M0 640H70"/>
   <ellipse cx="364" cy="392" rx="150" ry="124" fill="url(#lost-deep)"/>
   {/* The bridge, and where it stops. */}
   <g fill="#33231f" stroke="#1c1414" strokeWidth="2">{BOARDS.map(d=><path key={d} d={d}/>)}</g>
   <path fill="#2b1d1a" stroke="#8a6638" strokeOpacity=".7" d="M303 446L306 428L318 433L323 417L338 430L346 411L352 429L371 424L376 436L392 419L398 432L415 426L424 446Z"/>
   <path fill="#201715" d="M286 400L322 392L325 399L289 408ZM408 380L436 391L433 398L405 388Z"/>
   {/* The gate of the cover. Behind it there is no second one. */}
   <g stroke={GOLD} strokeOpacity=".8" strokeWidth="1.6"><path fill={BEAM} d="M212 116H252L236 494H184Z"/><path fill={SHADE} d="M476 116H516L546 494H494Z"/><path fill="#141a2c" d="M180 478H240L243 500H177ZM490 478H550L553 500H487Z"/><path fill={BEAM} d="M176 158H552V184H176Z"/><path fill={SHADE} d="M348 84H380V158H348Z"/><path fill={BEAM} d="M116 42C250 66 478 66 612 42L598 84C470 100 258 100 130 84Z"/></g>
   {/* Rails with their caps. */}
   {([[84,726,1.5],[176,612,1.04],[272,486,.66]] as const).map(([x,y,k])=>[x,728-x*.985].map((px,side)=><g key={x+'/'+side} transform={`translate(${px} ${y}) scale(${k})`}><path fill={side?SHADE:BEAM} stroke={GOLD} strokeOpacity=".75" d="M-13 10V-118H13V10Z"/><path fill="#a98545" d="M-15-118H15L10-130H-10ZM0-172C4-158 16-154 13-140C11-133 6-130 0-130C-6-130-11-133-13-140C-16-154-4-158 0-172Z"/></g>))}
   <path fill="none" stroke={BEAM} strokeWidth="13" d="M84 582L176 508L272 418M645 582L555 508L460 418"/><path fill="none" stroke={BEAM} strokeWidth="8" d="M84 652L176 566L272 456M645 652L555 566L460 456"/>
   {/* The rope has come down on one side. */}
   <path fill="none" stroke="#b9a478" strokeWidth="7" strokeLinecap="round" d="M234 200C268 226 300 236 338 232C352 260 344 312 350 346"/><path fill="#d8d0bd" d="M276 226L290 230L283 246L294 250L282 272L286 254L275 250ZM345 300L358 302L352 318L363 322L352 344L355 327L343 323Z"/>
   {/* One lantern still burns, the other has gone out. */}
   <g className="lost-flame"><circle cx="214" cy="252" r="92" fill="url(#lost-glow)"/><path fill="#f0c27c" stroke="#8a5a26" strokeWidth="2" d="M202 228H226C236 242 236 264 226 278H202C192 264 192 242 202 228Z"/></g><path stroke="#1d1410" strokeWidth="5" d="M200 226H228M200 280H228M214 184V224"/>
   <path fill="#232c3d" stroke="#59627a" strokeWidth="1.6" d="M502 228H526C536 242 536 264 526 278H502C492 264 492 242 502 228Z"/><path stroke="#151b28" strokeWidth="5" d="M500 226H528M500 280H528M514 184V224"/>
   <path filter="url(#lost-paper)" d="M0 0H1280V720H0Z"/>
  </svg>
  <div className="lost-shade"/>
  <div className="lost-words"><h1>幽境</h1><p>この先に、回廊はありません。</p><a href={assetPath('/')}>門の前へ戻る</a></div>
 </main>;
}
