import type {FarmerProfile} from './branding.ts';
export type FarmLine={source:'philosophy'|'story';text:string};
const split=(text:string)=>(text.match(/[^.!?]+[.!?]*/g)||[]).map(s=>s.trim()).filter(s=>s.length>=3&&s.length<=90);
// The AI never writes copy: every line the packaging can show is an existing sentence of the profile.
export const candidateLines=(profile:FarmerProfile):FarmLine[]=>[
 ...split(profile.philosophy).map(text=>({source:'philosophy' as const,text})),
 ...split(profile.story).map(text=>({source:'story' as const,text})),
];
export const validFarmLine=(profile:FarmerProfile,text:string)=>candidateLines(profile).some(c=>c.text===text);
export const pickFarmLine=(profile:FarmerProfile,choice?:number):FarmLine|null=>{
 const c=candidateLines(profile);
 if(!c.length)return null;
 return c[Number.isInteger(choice)&&choice!>=0&&choice!<c.length?choice!:0];
};
export const farmLineSchema={type:'object',additionalProperties:false,required:['index'],properties:{index:{type:'integer'}}} as const;
export const farmLineInstructions='You are given numbered sentences from a farmer\'s own profile. Pick the one sentence that best shows how the farm grows or what it cares about. Return only its index. Never rewrite, shorten or add words.';
