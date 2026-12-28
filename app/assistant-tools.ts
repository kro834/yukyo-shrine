import {DEFAULTS,sanitizePreferences,type Preferences} from './preferences.ts';
type ModelTool={name:string;description:string;inputSchema:object;annotations:{readOnlyHint:boolean};execute:(input:unknown)=>unknown};
type ModelContext={registerTool?:(tool:ModelTool,options:{signal:AbortSignal})=>void|Promise<void>};
const span=(minimum:number,maximum:number)=>({type:'number',minimum,maximum}),flag={type:'boolean'},volume=span(0,1);
const SETTINGS={stickSensitivity:span(.1,3),touchSensitivity:span(.25,3),mouseSensitivity:span(.1,3),fov:span(55,95),brightness:span(.7,1.8),quality:{enum:['low','medium','high','ultra']},invertY:flag,motion:flag,stamina:flag,masterVolume:volume,ambienceVolume:volume,effectsVolume:volume,grain:flag} satisfies Partial<Record<keyof Preferences,object>>;
/** Two things a helper beside the visitor may do. It gets the visitor's own functions and no way into the night. */
export const assistantTools=(host:{prefs():Preferences;prefer(p:Preferences):Preferences;light(on:boolean):void}):ModelTool[]=>[
 {name:'configure_shrine_view',description:'Change device-local view sensitivity, field of view, brightness, graphics, film grain and sound volume settings. Does not move the visitor.',
  inputSchema:{type:'object',properties:SETTINGS,additionalProperties:false},annotations:{readOnlyHint:false},
  execute(input){
   if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Settings object required');
   const checked=sanitizePreferences({...host.prefs(),...input});
   for(const [k,v] of Object.entries(input))if(!(k in DEFAULTS)||checked[k as keyof Preferences]!==v)throw new Error('Invalid setting: '+k);
   return host.prefer(checked);
  }},
 {name:'set_shrine_flashlight',description:'Turn the visitor flashlight on or off, the same action as the R1 button.',
  inputSchema:{type:'object',properties:{enabled:flag},required:['enabled'],additionalProperties:false},annotations:{readOnlyHint:false},
  execute(input){
   if(!input||typeof input!=='object'||Object.keys(input).length!==1||typeof (input as {enabled?:unknown}).enabled!=='boolean')throw new Error('enabled must be boolean');
   const {enabled}=input as {enabled:boolean};host.light(enabled);return {enabled};
  }},
];
/** Only some browsers offer the place to register; a refusal costs the page nothing. */
export function registerTools(page:Document,tools:readonly ModelTool[],signal:AbortSignal){
 const context=(page as Document&{modelContext?:ModelContext}).modelContext;if(!context?.registerTool)return;
 for(const tool of tools)try{void Promise.resolve(context.registerTool(tool,{signal})).catch(()=>{});}catch{/* see above */}
}
