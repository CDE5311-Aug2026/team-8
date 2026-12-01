// Pure helpers for the demo packaging step (PackagingStepV3). Every value here traces back to an input:
// the product (form rule, fixed facts), the farm profile (line, origin, name) or the photo (main colour).
import {formFor,packOptions,type PackOption} from '../shared/packOptions.ts';
import {pickFarmLine} from '../shared/farmLine.ts';
import {pomegranateDemoProfile,type FarmerProfile} from '../shared/branding.ts';
import type {PackForm,PackFonts,PackLayoutV3,SurfaceValues} from '../shared/packTemplates.ts';

type Product={name:string;category:string;quantity:string;gift?:boolean};
type ProductFacts=Product&{ingredients:string;allergens:string};

// Demo brand values, as the brand step recommends them for Mei (logo font Oleo Script, Sun mark).
export const DEMO_LOGO_FONT='Oleo Script';
export const SUN_MARK='<circle cx="11" cy="11" r="3.667"/><path d="M11 1.833V3.667M11 18.333V20.167M4.519 4.519L5.812 5.812M16.188 16.188L17.481 17.481M1.833 11H3.667M18.333 11H20.167M5.812 16.188L4.519 17.481M17.481 4.519L16.188 5.812"/>';

export const FORM_LABEL:Record<PackForm,string>={cradle:'Pulp cradle',bag:'Paper bag',tray:'Tray',box:'Gift box'};
export const LAYOUT_LABEL:Record<PackLayoutV3,string>={full:'Full colour',stamp:'Stamp label',split:'Split block',type:'Big type'};
const FORMS:PackForm[]=['cradle','bag','tray','box'];
// Typical size across, for the firm fruits the cradle rule names (only the demo fruit so far).
const SIZE_CM:Record<string,number>={pomegranate:10};

const count=(quantity:string)=>Number(quantity.match(/\d+/)?.[0]??1);
// Why the rule suggested its form, in the farmer's terms.
export function formReason(p:Product):string{
 const rule=formFor(p);if(!rule)return '';
 const n=count(p.quantity);
 if(rule.recommended==='cradle'){const size=SIZE_CM[p.name.trim().toLowerCase().replace(/s$/,'')];return `${n} firm fruit${size?`, about ${size} cm`:''}`;}
 if(rule.recommended==='tray')return `${n} pieces`;
 if(rule.recommended==='box')return 'A gift';
 return 'Loose produce';
}
export function formChoices(p:Product){
 const rule=formFor(p);
 return FORMS.map(form=>{const allowed=!!rule&&rule.allowed.includes(form);
  return {form,label:FORM_LABEL[form],allowed,suggested:rule?.recommended===form,note:!allowed&&form==='tray'?'For 2 to 6 pieces':''};});
}
export const demoOptions=(profile:FarmerProfile=pomegranateDemoProfile):PackOption[]=>packOptions(profile);

// Cut-out edges are half transparent; only clearly opaque pixels belong to the fruit.
export function opaquePixels(px:Uint8ClampedArray):Uint8ClampedArray{
 const out:number[]=[];
 for(let i=0;i+3<px.length;i+=4)if(px[i+3]>200)out.push(px[i],px[i+1],px[i+2],px[i+3]);
 return new Uint8ClampedArray(out);
}

export function surfaceValues(i:{profile:FarmerProfile;product:ProductFacts;main:string;fonts:PackFonts}):SurfaceValues{
 const line=pickFarmLine(i.profile);
 return {farmName:i.profile.farmName,logoFont:DEMO_LOGO_FONT,markSvg:SUN_MARK,name:i.product.name,quantity:i.product.quantity,
  line:line?line.text:null,lineBy:line?`${i.profile.farmerName}, ${i.profile.farmName}`:null,
  fixed:{quantity:i.product.quantity,ingredients:i.product.ingredients,allergens:i.product.allergens,origin:i.profile.location},
  // Accent starts as the main colour; packColours darkens it until it reads on cream.
  colours:{main:i.main,accent:i.main},fonts:i.fonts};
}

export function fontSetLabel(f:PackFonts){
 const names=[...new Set([f.name,f.body,...(f.line?[f.line]:[])])];
 return names.length<2?names[0]:`${names.slice(0,-1).join(', ')} and ${names[names.length-1]}`;
}

// The faces an SVG's text asks for, so the exported image can carry exactly those fonts.
export function fontFacesUsed(svg:string){
 const seen=new Map<string,{family:string;weight:number;style:'normal'|'italic'}>();
 for(const m of svg.matchAll(/<text\b([^>]*)>/g)){
  const a=m[1],family=a.match(/\sfont-family="([^"]+)"/)?.[1];if(!family)continue;
  const weight=Number(a.match(/\sfont-weight="(\d+)"/)?.[1]??400),style=a.match(/\sfont-style="italic"/)?'italic' as const:'normal' as const;
  const key=`${family}|${weight}|${style}`;if(!seen.has(key))seen.set(key,{family,weight,style});
 }
 return [...seen.values()];
}

// The showcase sample's description ends with a sentence about the old pre-made box; once the farmer has made
// a design here that sentence would contradict it, so it is dropped (nothing is written in its place).
export const withoutPackagingSentence=(text:string)=>text.replace(/\s*Presented in a cream-and-green kraft box\.\s*/g,' ').trim();

// The font set's label as parts, each family name written in that family (the name font at its weight),
// so the farmer sees the fonts they pick. Separators carry no family.
export function fontSetParts(f:PackFonts):{text:string;family?:string;weight?:number;italic?:boolean}[]{
 const fams=[{family:f.name,weight:f.nameWeight,italic:false},{family:f.body,weight:400,italic:false},...(f.line?[{family:f.line,weight:400,italic:f.lineStyle==='italic'}]:[])]
  .filter((x,i,all)=>all.findIndex(y=>y.family===x.family)===i);
 return fams.flatMap((x,i)=>[...(i===0?[]:[{text:i===fams.length-1?' and ':', '}]),{text:x.family,family:x.family,weight:x.weight,italic:x.italic}]);
}
