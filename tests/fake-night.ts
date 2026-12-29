// A visitor standing still in the shrine; tests and pictures override what they need.
import type {HudWorld} from '../app/hud-sample.ts';
export type Fake=HudWorld&{state:FakeState};
export type FakeState={mode:HudWorld['playMode'];stage:HudWorld['stage'];finale:HudWorld['finale'];crouching:boolean;running:boolean;lit:boolean;held:boolean;collection:ReturnType<HudWorld['collection']>;place:ReturnType<HudWorld['place']>;objective:ReturnType<HudWorld['objective']>;focus:ReturnType<HudWorld['focus']>;known:ReturnType<HudWorld['known']>;notice:number;night:ReturnType<HudWorld['nightStatus']>;abilities:ReturnType<HudWorld['abilities']>;stamina:ReturnType<HudWorld['staminaStatus']>;marks:ReturnType<HudWorld['marks']>;rite:ReturnType<HudWorld['riteStatus']>;pacts:ReturnType<HudWorld['pactStatus']>;enemies:ReturnType<HudWorld['enemyDirections']>};
export const calm=():FakeState=>({mode:'normal',stage:'shrine',finale:null,crouching:false,running:false,lit:true,held:false,
 collection:{blue:0,red:0,gold:0,blueOffered:0,redOffered:0,unlocked:false,areaName:'祭殿回廊',area:'blue',dropped:0},place:{kana:'わ',colour:'blue',floor:0},
 objective:{step:'collect',title:'勾玉を探せ',detail:'消えた辻行灯に火を移せ'},focus:null,known:{state:'none',remembered:0,distance:null},notice:0,
 night:{phase:0,state:'calm',left:0,warningIn:120},abilities:{burst:{left:0,total:14,struck:false},stop:{active:0,left:0,total:30},mirror:{count:0,active:0},bell:1,ward:0},
 stamina:{enabled:false,value:1,exhausted:false},marks:{torii:null,bundle:null,stairs:null,station:null,toll:null,reading:null},rite:null,pacts:[],enemies:[]});
export function fakeWorld(patch:Partial<FakeState>={}):Fake{
 const state={...calm(),...patch};
 return {state,get playMode(){return state.mode;},get stage(){return state.stage;},get finale(){return state.finale;},completed:false,get crouching(){return state.crouching;},get running(){return state.running;},get lit(){return state.lit;},get held(){return state.held;},
  collection:()=>({...state.collection}),place:()=>({...state.place}),objective:()=>({...state.objective}),focus:()=>state.focus&&{...state.focus},known:()=>state.known,noticeLevel:()=>state.notice,nightStatus:()=>({...state.night}),abilities:()=>structuredClone(state.abilities),staminaStatus:()=>({...state.stamina}),marks:()=>structuredClone(state.marks),riteStatus:()=>state.rite&&{...state.rite},pactStatus:()=>state.pacts.map(p=>({...p})),enemyDirections:()=>state.enemies};
}
