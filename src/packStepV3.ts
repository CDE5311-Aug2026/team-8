// Pure helpers for the demo packaging step (PackagingStepV3). Every value here traces back to an input:
// the product (form rule, fixed facts), the farm profile (line, origin, name) or the photo (main colour).
import {formFor,packOptions,type PackOption} from '../shared/packOptions.ts';
import {pickFarmLine} from '../shared/farmLine.ts';
import {pomegranateDemoProfile,type BrandKit,type FarmerProfile} from '../shared/branding.ts';
import {brandColours,isRefinedBrand,makeBrandLooks,type BrandSelection} from '../shared/brandRefined.ts';
import {BRAND_PALETTE_LIBRARY,paletteIndex,type BrandPaletteSet} from '../shared/brandPalettes.ts';
import {brandBandFor,PATTERN_BAND_TILE,THEME_DEFAULT_SET,TYPE_SYSTEMS,type LookTheme} from '../shared/brandLook.ts';
import type {BrandBand,PackForm,PackFonts,PackLayoutV3,SurfaceValues} from '../shared/packTemplates.ts';

type Product={name:string;category:string;quantity:string;gift?:boolean};
type ProductFacts=Product&{ingredients:string;allergens:string};

// ---- The brand the packaging follows ------------------------------------------------
// Fonts, the brand band and its colours come from the farm's chosen brand look and are the same in every option.
// A saved brand made from a theme look is used as it is; otherwise the look the brand step recommends for Mei.
export type PackBrand={theme:LookTheme;set:BrandPaletteSet;fonts:PackFonts;tile:LookTheme|null};
export function packFontsFor(theme:LookTheme):PackFonts{
 const t=TYPE_SYSTEMS[theme];
 return {name:t.name.family,nameWeight:t.name.weight,body:t.bodyFace.family,line:t.line.family,...(t.line.italic?{lineStyle:'italic' as const}:{}),faces:{logo:t.logo,name:t.name,line:t.line,body:t.bodyFace}};
}
export function packBrandFor(brand?:BrandKit|null):PackBrand{
 const s:BrandSelection=isRefinedBrand(brand)&&brand.refined.selection.typeSystem?brand.refined.selection:makeBrandLooks(pomegranateDemoProfile)[0].selection;
 const theme=s.typeSystem!,fallback=BRAND_PALETTE_LIBRARY[paletteIndex(THEME_DEFAULT_SET[theme])];
 // A colour picked outside the library (a preset or a photo colour) keeps the theme set's ink and accent for the pattern.
 const p=brandColours(s);
 const set=s.library!==undefined?BRAND_PALETTE_LIBRARY[s.library]:{...fallback,name:p.name,main:p.main,tint:p.light};
 return {theme,set,fonts:packFontsFor(theme),tile:s.tile??null};
}
// The band strip for a brand; a brand with an original pattern instead of a tile gets a plain strip of its main colour.
export function packBand(brand:PackBrand,rawTile:(theme:LookTheme)=>string):BrandBand{
 return brand.tile?brandBandFor(rawTile(brand.tile),brand.tile,brand.set):{tile:'',tileHeight:PATTERN_BAND_TILE[brand.theme],background:brand.set.main};
}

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

// The option's own sentence, closed with a full stop if the farmer's sentence had its stop split off.
const asLine=(quote:string)=>/[.!?…]$/.test(quote.trim())?quote.trim():`${quote.trim()}.`;
// Each option quotes its own sentence of the farmer's; an option without one falls back to the farm line.
export function surfaceValues(i:{profile:FarmerProfile;product:ProductFacts;main:string;brand:PackBrand;option:PackOption;band:BrandBand|null}):SurfaceValues{
 const picked=i.option.why?asLine(i.option.why.quote):pickFarmLine(i.profile)?.text??null;
 return {farmName:i.profile.farmName,logoFont:i.brand.fonts.faces!.logo.family,markSvg:'',name:i.product.name,quantity:i.product.quantity,
  line:picked,lineBy:picked?`${i.profile.farmerName}, ${i.profile.farmName}`:null,
  fixed:{quantity:i.product.quantity,ingredients:i.product.ingredients,allergens:i.product.allergens,origin:i.profile.location},
  // Accent starts as the main colour; packColours darkens it until it reads on cream.
  colours:{main:i.main,accent:i.main},fonts:i.brand.fonts,brand:i.band};
}
// Where the option's sentence came from, in the farmer's terms: “From your philosophy”.
export const sourceLabel=(label:string)=>`From ${label.replace(/^Your\b/,'your')}`;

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
