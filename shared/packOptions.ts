import {farmThemeRanking} from './brandFarmContext.ts';
import type {FarmerProfile} from './branding.ts';
import type {PackForm,PackLayoutV3,PackFonts} from './packTemplates.ts';

// ---- Form rule ------------------------------------------------------------
// One piece of firm fruit about 8 cm across or larger sits in a pulp cradle with a band.
const LARGE_FIRM=/\b(?:pomegranates?|mangos?|mangoes|papayas?|pineapples?|melons?|watermelons?|pomelos?|grapefruits?|durians?|coconuts?|jackfruits?|dragon ?fruits?|avocados?)\b/i;
const FRESH=['fruit','vegetables','herbs'];
const FORMS:PackForm[]=['cradle','bag','tray','box'];

export function formFor(p:{name:string;category:string;quantity:string;gift?:boolean}):{recommended:PackForm;allowed:PackForm[]}|null{
 if(!FRESH.includes(p.category.trim().toLowerCase()))return null;
 const count=Number(p.quantity.match(/\d+/)?.[0]??1);
 const recommended:PackForm=p.gift?'box':count>=2&&count<=6?'tray':count===1&&LARGE_FIRM.test(p.name)?'cradle':'bag';
 return {recommended,allowed:FORMS.filter(form=>form!=='tray'||count>=2)};
}
export const surfaceFor=(form:PackForm):'band'|'sticker'=>form==='cradle'||form==='tray'?'band':'sticker';

// ---- Theme → layout and fonts -----------------------------------------------
// Package fonts never reuse the Farmily app's own fonts, or every farm would look like the app.
export const APP_FONTS=['Bricolage Grotesque','Bree Serif','Palanquin','Figtree','Lato','Silom'] as const;
export type ThemeName='Orchard warmth'|'Golden harvest'|'Made with care'|'Rooted in tradition'|'A neighbourly welcome'|'Fresh from the farm'|'Close to nature'|'Botanical colour'|'Quiet simplicity'|'Coastal calm';
const style=(layout:PackLayoutV3,name:string,nameWeight:number,body:string,line?:string)=>({layout,fonts:{name,nameWeight,body,...(line?{line,lineStyle:'italic' as const}:{})}});
export const THEME_STYLE:Record<ThemeName,{layout:PackLayoutV3;fonts:PackFonts}>={
 'Orchard warmth':style('full','Fraunces',900,'Instrument Sans'),
 'Golden harvest':style('full','Corben',700,'Work Sans'),
 'Made with care':style('stamp','Young Serif',400,'Work Sans','Instrument Serif'),
 'Rooted in tradition':style('stamp','Gloock',400,'Libre Franklin'),
 'A neighbourly welcome':style('stamp','Shrikhand',400,'Hanken Grotesk'),
 'Fresh from the farm':style('split','Archivo',900,'Archivo'),
 'Close to nature':style('split','Epilogue',800,'Epilogue'),
 'Botanical colour':style('split','Petrona',900,'DM Sans'),
 'Quiet simplicity':style('type','Manrope',800,'Manrope'),
 'Coastal calm':style('type','Sora',700,'Sora'),
};
const FALLBACK:ThemeName[]=['Fresh from the farm','Made with care','Quiet simplicity'];

export type PackOption={theme:string;layout:PackLayoutV3;fonts:PackFonts;why:{label:string;quote:string}|null;recommended:boolean};
// Three options: the farm's top three themes, each with the sentence it came from; topped up with defaults that claim no reason.
export function packOptions(profile:FarmerProfile):PackOption[]{
 const ranked=farmThemeRanking(profile).slice(0,3).map(t=>({theme:t.name as ThemeName,why:{label:t.evidence.label,quote:t.evidence.text}}));
 const filled=[...ranked,...FALLBACK.filter(theme=>!ranked.some(r=>r.theme===theme)).map(theme=>({theme,why:null}))].slice(0,3);
 return filled.map((o,index)=>({theme:o.theme,...THEME_STYLE[o.theme],why:o.why,recommended:index===0}));
}
