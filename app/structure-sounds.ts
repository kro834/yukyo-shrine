import type {StructureCue} from './structures/types.ts';
import type {HouseSound} from './world-cues.ts';
type Tone={f:number;to?:number;type?:OscillatorType;t:number;attack?:number;decay:number;gain:number;lowpass?:number};
type Hiss={t:number;attack?:number;decay:number;gain:number;type:BiquadFilterType;f:number;to?:number;q?:number};
export type Instrument={tone(o:Tone):void;hiss(o:Hiss):void;bell(f:number,t:number,gain:number,decay:number):void};
/** What the house sounds like when it moves by itself or under the visitor's hand. A mask's hand is never among it. */
export function houseSound(what:HouseSound,t:number,near:number,voice:(gain:number,wet:number)=>Instrument,random:()=>number,/** by the visitor's own shoulder: it is open before a bell's gate has begun to move */pushed=false){
  switch(what){
    // Old wood in a waxed groove, as long as the leaf runs, and the small latch where it ends.
    case 'leaf':{const s=voice(.24*near,.2),f=430*(.93+random()*.14);s.hiss({t,attack:.06,decay:.32,gain:.8,type:'bandpass',f,to:f*1.5,q:1.1});s.hiss({t:t+.02,attack:.05,decay:.3,gain:.35,type:'lowpass',f:240});s.tone({f:196,to:150,t:t+.4,attack:.002,decay:.07,gain:.55,type:'triangle'});s.hiss({t:t+.4,attack:.002,decay:.03,gain:.3,type:'bandpass',f:1700,q:2});break;}
    // Heavier, without wax, and it stops against its pocket.
    case 'gate':{const s=voice(.4*near,.45),f=210*(.94+random()*.12);
      if(pushed){s.hiss({t,attack:.05,decay:.42,gain:1.1,type:'bandpass',f:f*1.1,to:f*1.7,q:1.3});s.hiss({t:t+.08,attack:.03,decay:.16,gain:.5,type:'bandpass',f:f*2.1,q:9});s.tone({f:112,to:70,t:t+.42,attack:.003,decay:.18,gain:.8});s.hiss({t:t+.42,attack:.003,decay:.05,gain:.6,type:'bandpass',f:640,q:1.2});break;}
      // Under way for 2.2 s and heard as long as that: five draws, each taking over from the one before.
      for(let i=0;i<5;i++)s.hiss({t:t+i*.4,attack:.2,decay:.75,gain:.62+(i%2)*.14,type:'bandpass',f:f*(1+i*.05),q:1.6});for(let i=0;i<4;i++)s.hiss({t:t+.25+i*.42+random()*.09,attack:.03,decay:.13,gain:.42-i*.06,type:'bandpass',f:f*1.9-i*14,q:11});s.tone({f:104,to:66,t:t+2.2,attack:.003,decay:.2,gain:.9});s.hiss({t:t+2.2,attack:.003,decay:.06,gain:.7,type:'bandpass',f:620,q:1.1});break;}
    // The cord runs, the slats follow one after another.
    case 'blind':{const s=voice(.26*near,.3);s.hiss({t,attack:.1,decay:1.3,gain:.35,type:'bandpass',f:620,to:900,q:3});for(let i=0;i<9;i++)s.hiss({t:t+.08+i*.15+random()*.03,attack:.002,decay:.035,gain:.75-i*.05,type:'bandpass',f:2100+i*70+random()*200,q:4});break;}
    // Two beams fall into place far inside: everywhere at once, so it has no direction.
    case 'swap':{const s=voice(.5,.85);[0,.34].forEach((at,i)=>{s.tone({f:62-i*8,to:38-i*4,t:t+at,attack:.004,decay:.55,gain:1-i*.25});s.hiss({t:t+at,attack:.003,decay:.09,gain:.4-i*.12,type:'lowpass',f:420});s.hiss({t:t+at,attack:.002,decay:.07,gain:1.3-i*.4,type:'bandpass',f:880-i*180,q:1.8});s.tone({f:392-i*62,to:290-i*46,t:t+at,attack:.002,decay:.1,gain:.42-i*.12,type:'triangle'});});s.tone({f:124,to:88,t,attack:.003,decay:.2,gain:.3,type:'triangle'});break;}
  }
}
/** What a structure sounds like. `near`: 1 at arm's length, less farther off; `voice` opens an instrument at that place;
 * `height`: boards creak higher the farther up one treads on them, so that the ear counts the turns of a stair. */
export function structureSound(name:StructureCue,t:number,near:number,voice:(gain:number,wet:number)=>Instrument,random:()=>number,height=0){
  switch(name){
    // Wood on iron: a weight that starts to turn and grinds until the pawl takes it.
    case 'drum-turn':{const s=voice(.5*near,.4);s.hiss({t,attack:.25,decay:1.1,gain:.8,type:'lowpass',f:210,to:150,q:1.2});s.tone({f:41,to:36,t,attack:.2,decay:1.2,gain:.8});for(let i=0;i<4;i++){const f=352-i*19;s.hiss({t:t+.18+i*.27,attack:.04,decay:.16,gain:2.2,type:'bandpass',f,q:12});s.tone({f:f*.5,to:f*.46,t:t+.18+i*.27,attack:.05,decay:.15,gain:.3,type:'sawtooth',lowpass:1500});}break;}
    case 'drum-pawl':{const s=voice(.4*near,.3);s.tone({f:310,to:240,t,attack:.002,decay:.07,gain:.8,type:'triangle'});s.tone({f:84,to:58,t,decay:.16,gain:.9});s.hiss({t,decay:.04,gain:.5,type:'bandpass',f:1900,q:1.4});
      // Iron falls into iron and rings once more as the weight leans back.
      s.tone({f:1130,t,attack:.002,decay:.22,gain:.24});s.tone({f:2710,t,attack:.002,decay:.1,gain:.14});s.tone({f:280,to:225,t:t+.17,attack:.002,decay:.06,gain:.34,type:'triangle'});break;}
    case 'rope':{const s=voice(.34*near,.25);for(let i=0;i<6;i++)s.hiss({t:t+i*.11+random()*.03,attack:.02,decay:.09,gain:4.4-i*.5,type:'bandpass',f:520+random()*160,q:9});s.hiss({t,attack:.08,decay:.62,gain:.5,type:'bandpass',f:1900,to:1200,q:.9});break;}
    // The log meets the bronze; the bell itself belongs to the night.
    case 'log':{const s=voice(.55*Math.max(.35,near),.7);s.tone({f:84,to:54,t,attack:.004,decay:.38,gain:1});s.tone({f:187,to:150,t,attack:.004,decay:.2,gain:.4,type:'triangle'});s.hiss({t,decay:.05,gain:.4,type:'lowpass',f:900});break;}
    case 'leap':{const s=voice(.45*near,.1);s.hiss({t,attack:.05,decay:.22,gain:1.1,type:'bandpass',f:420,to:1300,q:.8});s.hiss({t:t+.02,attack:.09,decay:.16,gain:.35,type:'bandpass',f:1500,to:900,q:1.6});break;}
    case 'splash':{const s=voice(.6*Math.max(.3,near),.45);s.tone({f:72,to:34,t,attack:.004,decay:.4,gain:.6});s.hiss({t,attack:.012,decay:.75,gain:1,type:'lowpass',f:3400,to:420,q:.6});
      // The water comes back down in drops, over a second.
      for(let i=0;i<9;i++)s.tone({f:700+random()*900,to:1500+random()*900,t:t+.34+i*.085+random()*.05,attack:.004,decay:.035,gain:.2-i*.016});break;}
    // Two pitches, whichever tile the foot finds.
    case 'tile':{const s=voice(.32*near,.2),f=random()<.5?1180:930;s.tone({f,to:f*.82,t,attack:.002,decay:.06,gain:.6,type:'triangle'});s.hiss({t,decay:.05,gain:.6,type:'bandpass',f:f*2.1,q:3});break;}
    case 'hollow':{const s=voice(.3*near,.35),f=138*(.95+random()*.1);s.tone({f,to:f*.8,t,attack:.004,decay:.17,gain:.9});s.tone({f:f*2.76,t,attack:.003,decay:.075,gain:.3});s.hiss({t,decay:.03,gain:.3,type:'bandpass',f:1100,q:.8});break;}
    case 'creak':{const s=voice(.3*near,.4),f=(330+random()*120)*(1+.083*Math.max(0,Math.min(9,height)));for(let i=0;i<5;i++){s.hiss({t:t+i*.09,attack:.02,decay:.09,gain:8-i*1.2,type:'bandpass',f:f-i*20,q:14});s.tone({f:f*.5-i*9,t:t+i*.09,attack:.02,decay:.08,gain:.34-i*.05,type:'sawtooth',lowpass:1300});}break;}
    case 'cord':{const s=voice(.2*near,.15);s.tone({f:1500,to:1100,t,attack:.001,decay:.03,gain:.6,type:'triangle'});s.hiss({t:t+.07,decay:.03,gain:.6,type:'bandpass',f:2300,q:3});break;}
    case 'hoist-up':{const s=voice(.34*near,.35);for(let i=0;i<9;i++){s.hiss({t:t+i*.27,attack:.03,decay:.16,gain:3,type:'bandpass',f:380+i*34,q:8});s.tone({f:900+i*22,t:t+i*.27+.13,attack:.002,decay:.03,gain:.1,type:'triangle'});}s.hiss({t,attack:.8,decay:1.7,gain:1.1,type:'lowpass',f:300,q:.7});break;}
    case 'hoist-crash':{const s=voice(.62*Math.max(.35,near),.6);s.tone({f:66,to:30,t,attack:.003,decay:.5,gain:1});s.hiss({t,attack:.004,decay:.45,gain:.9,type:'lowpass',f:3000,to:260});[.09,.2,.36,.52].forEach((at,i)=>{s.hiss({t:t+at,decay:.06,gain:1.5-i*.3,type:'bandpass',f:760-i*120,q:3});s.tone({f:236-i*24,to:180-i*20,t:t+at,attack:.002,decay:.09,gain:.4-i*.08,type:'triangle'});});break;}
    // A bamboo that has filled and tips over.
    case 'kon':{const s=voice(.36*near,.7);s.tone({f:540,to:470,t,attack:.002,decay:.13,gain:.9});s.tone({f:1260,t,attack:.002,decay:.04,gain:.25,type:'triangle'});break;}
  }
}
