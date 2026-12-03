// Pure helpers for the demo packaging step (PackagingStepV3). Every value here traces back to an input:
// the product (form rule, fixed facts), the farm profile (line, origin, name) or the photo (main colour).
import {formFor,packOptions,type PackOption} from '../shared/packOptions.ts';
import {pickFarmLine} from '../shared/farmLine.ts';
import {pomegranateDemoProfile,type BrandKit,type FarmerProfile} from '../shared/branding.ts';
import {brandColours,isRefinedBrand,logoFontFaces,makeBrandLooks,type BrandSelection} from '../shared/brandRefined.ts';
import {BRAND_PALETTE_LIBRARY,paletteIndex,type BrandPaletteSet} from '../shared/brandPalettes.ts';
import {brandBandFor,isLookTheme,LOOK_THEMES,originalPatternTile,THEME_DEFAULT_SET,TYPE_SYSTEMS,type LookTheme} from '../shared/brandLook.ts';
import type {BrandBand,PackForm,PackFonts,PackLayoutV3,SurfaceValues} from '../shared/packTemplates.ts';

type Product={name:string;category:string;quantity:string;gift?:boolean};
type ProductFacts=Product&{ingredients:string;allergens:string};

// ---- The brand the packaging follows ------------------------------------------------
// Fonts, the brand band and its colours come from the farm's saved brand and are the same in every option.
// Each field follows what the brand actually holds: a theme's type system or the font picked on the Type tab, a
// theme's tile or the pattern picked on the Pattern tab (Plain draws a plain strip), the library set or the colour
// picked on the Colour tab. Only a missing brand falls back to the look the brand step recommends for Mei.
// `name` is the brand look's name as the farmer chose it ("Orchard warmth").
export type PackBrand={name:string;set:BrandPaletteSet;fonts:PackFonts;tile:LookTheme|null;pattern:number};
export function packFontsFor(theme:LookTheme):PackFonts{
 const t=TYPE_SYSTEMS[theme];
 return {name:t.name.family,nameWeight:t.name.weight,body:t.bodyFace.family,line:t.line.family,...(t.line.italic?{lineStyle:'italic' as const}:{}),faces:{logo:t.logo,name:t.name,line:t.line,body:t.bodyFace}};
}
// A font picked on the Type tab sets the farm name and the product name. The body face stays with the theme the
// brand's pattern came from; a brand with no theme left gets the recommended look's body face.
function packFontsForSelection(s:BrandSelection):PackFonts{
 if(s.typeSystem)return packFontsFor(s.typeSystem);
 const f=logoFontFaces(s.font),body=TYPE_SYSTEMS[s.tile??LOOK_THEMES[0]].bodyFace;
 return {name:f.name.family,nameWeight:f.name.weight,body:body.family,line:body.family,faces:{logo:f.logo,name:f.name,line:body,body}};
}
export function packBrandFor(brand?:BrandKit|null):PackBrand{
 const fallback=isRefinedBrand(brand)?null:makeBrandLooks(pomegranateDemoProfile)[0];
 const s:BrandSelection=isRefinedBrand(brand)?brand.refined.selection:fallback!.selection;
 const name=isRefinedBrand(brand)?brand.concept.name:fallback!.name;
 const p=brandColours(s);
 // A colour picked outside the library keeps the ink and accent of the set the tile was drawn in, for the tile's details.
 const base=BRAND_PALETTE_LIBRARY[paletteIndex(THEME_DEFAULT_SET[s.tile??LOOK_THEMES[0]])];
 const set=s.library!==undefined?BRAND_PALETTE_LIBRARY[s.library]:{...base,name:p.name,main:p.main,tint:p.light};
 return {name,set,fonts:packFontsForSelection(s),tile:s.tile??null,pattern:s.pattern};
}
// The brand for one option card. Each option is one of the farm's themes and is drawn in that theme's own look: its
// type system, its pattern tile and its palette set. If the saved brand is built on that same theme, the saved
// brand's own choices are used (so a farmer's customisation carries through). A theme without a look of its own
// (outside the three) keeps the saved brand, as before. The card is always named after its theme.
export function packBrandForTheme(theme:string,brand?:BrandKit|null):PackBrand{
 const saved=packBrandFor(brand);
 if(!isLookTheme(theme))return {...saved,name:theme};
 const s=isRefinedBrand(brand)?brand.refined.selection:null;
 if(s&&(s.typeSystem===theme||(!s.typeSystem&&s.tile===theme)))return {...saved,name:theme};
 return {name:theme,set:BRAND_PALETTE_LIBRARY[paletteIndex(THEME_DEFAULT_SET[theme])],fonts:packFontsFor(theme),tile:theme,pattern:0};
}
// The band strip for a brand: its theme tile, or its Pattern-tab pattern in cream on the main colour.
export function packBand(brand:PackBrand,rawTile:(theme:LookTheme)=>string):BrandBand{
 return brand.tile?brandBandFor(rawTile(brand.tile),brand.tile,brand.set):{tile:originalPatternTile(brand.pattern),tileHeight:66,background:brand.set.main};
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
// The "What we used" rows: where the colour, the fonts and band, and the shape came from.
export function usedRows(i:{brand:PackBrand;form:PackForm}){
 return {colour:'From your photo',brand:`From ${i.brand.name}`,shape:FORM_LABEL[i.form]};
}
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
