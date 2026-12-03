import {farmBrandRanking,farmBrandAnchor,farmThemeRanking} from './brandFarmContext.ts';
import {BRAND_CREAM,BRAND_PALETTE_LIBRARY,textOnMain} from './brandPalettes.ts';
import {isLookTheme,themePalettes,typeSystemLabel,TYPE_SYSTEMS,PATTERN_NAME,type Face,type LookTheme} from './brandLook.ts';
import {liftSaturation,type Swatch} from './packColour.ts';
import {PACK_CREAM} from './packaging.ts';
import {signature,validProfile,type BrandKit,type FarmerProfile} from './branding.ts';

export const refinedBrandKey='farmily-brand-refined-work';
// Values and order come from Figma 1588:233. The two unnamed swatches keep their hex labels.
export const brandPalettes=[
 {id:'moss',name:'Moss',main:'#3f5a3c',light:'#e3e8d5'},
 {id:'wheat',name:'Wheat',main:'#76602e',light:'#f1e9d2'},
 {id:'clay',name:'Clay',main:'#8a5a3e',light:'#f0e2d3'},
 {id:'harbour',name:'Harbour',main:'#3e5566',light:'#dce4ea'},
 {id:'purple',name:'#5E4258',main:'#5e4258',light:'#ede2ea'},
 {id:'neutral',name:'#3D3A36',main:'#3d3a36',light:'#eae6df'},
] as const;
// Logo fonts on the Type tab. No script faces and none of the app's own faces (Bricolage Grotesque, Bree Serif,
// Palanquin, Figtree, Lato, Silom): display faces first, then three quieter text faces from cleanLogoFontStart.
export const brandLogoFonts=['Young Serif','Caprasimo','Fraunces','Instrument Serif','Archivo','DM Serif Display','Work Sans','Hanken Grotesk','Lora'] as const;
export const cleanLogoFontStart=6;
// The weight each logo font is set in for the farm name, and for a product name on the pack.
const logoWeights:readonly (readonly [number,number])[]=[[400,400],[400,400],[600,900],[400,400],[600,900],[400,400],[600,600],[600,600],[600,700]];
export const logoFontFaces=(font:number):{logo:Face;name:Face}=>({logo:{family:brandLogoFonts[font],weight:logoWeights[font][0]},name:{family:brandLogoFonts[font],weight:logoWeights[font][1]}});
export const brandMarks=['Leaf','Sprout','Plant','Seed','Sun','Flower'] as const;
export const brandPatterns=['Leaf line','Dots','Lines','Plain'] as const;
export const brandTabs=['Colour','Type','Logo','Pattern'] as const;
export type BrandTab=typeof brandTabs[number];
// A theme look (spec 2026-12-02) adds four optional choices on top of the original four: a set from the palette
// library, the theme's type system, the theme's pattern tile, and a wordmark without a mark. Changing a tab drops
// only that tab's theme choice, so the other choices stay.
export type BrandSelection={palette:number;font:number;mark:number;pattern:number;signature?:string;library?:number;typeSystem?:LookTheme;tile?:LookTheme;wordmark?:true};
export type BrandLook={name:string;selection:BrandSelection;reason:string;theme?:string;source?:{label:string;quote:string}};
export type RefinedBrandWork={version:1;sourceSignature:string;stage:'looks'|'tune'|'kit';tab:BrandTab;looks:BrandLook[];selected:number;selection:BrandSelection;directionRequest:string;requests:Record<BrandTab,string>;farmPalette?:Swatch[]};
export type RefinedBrandKit=BrandKit&{headingFont:string;bodyFont:'Figtree';preferences:string;refined:{version:1;selection:BrandSelection;contrast:Record<string,string>;farmPalette?:Swatch[]}};
export function validBrandSelection(value:unknown):value is BrandSelection{if(!value||typeof value!=='object')return false;const s=value as BrandSelection;if(s.signature!==undefined&&(typeof s.signature!=='string'||!/^#[0-9a-f]{6}$/i.test(s.signature)))return false;
 if(s.library!==undefined&&!(Number.isInteger(s.library)&&s.library>=0&&s.library<BRAND_PALETTE_LIBRARY.length))return false;
 if((s.typeSystem!==undefined&&!isLookTheme(s.typeSystem))||(s.tile!==undefined&&!isLookTheme(s.tile))||(s.wordmark!==undefined&&s.wordmark!==true))return false;return ([['palette',brandPalettes.length],['font',brandLogoFonts.length],['mark',6],['pattern',4]] as const).every(([key,max])=>Number.isInteger(s[key])&&s[key]>=0&&s[key]<max);}
const mixHex=(a:string,b:string,t:number)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
export function brandColours(selection:BrandSelection):{name:string;main:string;light:string;ink?:string;accent?:string;text?:string}{
 if(selection.signature){const main=liftSaturation(selection.signature);return {name:'Your colour',main,light:mixHex(main,PACK_CREAM,.85)};}
 if(selection.library!==undefined){const set=BRAND_PALETTE_LIBRARY[selection.library];return {name:set.name,main:set.main,light:BRAND_CREAM.toLowerCase(),ink:set.ink,accent:set.accent,text:textOnMain(set)};}
 const p=brandPalettes[selection.palette];return {name:p.name,main:p.main,light:p.light};
}
const hueOf=(hex:string)=>{const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));return {r,g,b};};
export function brandSignatureOptions(farmPalette:Swatch[]):string[]{
 const out:string[]=[];
 for(const swatch of [...farmPalette].sort((a,b)=>b.share-a.share)){
  const hex=liftSaturation(swatch.hex),c=hueOf(hex);
  if(out.some(other=>{const o=hueOf(other);return (o.r-c.r)**2+(o.g-c.g)**2+(o.b-c.b)**2<40**2;}))continue;
  out.push(hex);if(out.length===5)break;
 }
 return out;
}
export function validFarmPalette(value:unknown):value is Swatch[]{return Array.isArray(value)&&value.length<=8&&value.every(w=>!!w&&typeof w==='object'&&typeof (w as Swatch).hex==='string'&&/^#[0-9a-f]{6}$/i.test((w as Swatch).hex)&&typeof (w as Swatch).share==='number'&&(w as Swatch).share>=0&&(w as Swatch).share<=1);}
export function withPreset(selection:BrandSelection,palette:number):BrandSelection{const {signature:_drop,library:_set,...rest}=selection;return {...rest,palette};}
// Text colour on the brand's main colour: the library set's own choice, else the readable one of light and dark.
export function brandMainInk(selection:BrandSelection){const p=brandColours(selection);return p.text??readableBrandInk(p.main,p.light);}
// The face the farm name is set in, and its name as the farmer sees it.
export function brandLogoFace(selection:BrandSelection):Face{return selection.typeSystem?TYPE_SYSTEMS[selection.typeSystem].logo:logoFontFaces(selection.font).logo;}
export function brandFontName(selection:BrandSelection){return selection.typeSystem?typeSystemLabel(selection.typeSystem):brandLogoFonts[selection.font];}
// Drops the theme choice that a tab's own pick replaces.
export function withoutTheme(selection:BrandSelection,tab:BrandTab):BrandSelection{
 const key=tab==='Colour'?'library':tab==='Type'?'typeSystem':tab==='Logo'?'wordmark':'tile';
 const {[key]:_drop,...rest}=selection;return rest as BrandSelection;
}
// Applies a finished photo-palette extraction. Only the 'looks' stage gets photo signatures; later stages keep their selection so saved work restores unchanged.
export function applyFarmPalette(work:RefinedBrandWork,profile:FarmerProfile,swatches:Swatch[]):RefinedBrandWork{
 if(work.farmPalette||!swatches.length)return work;
 const looks=makeBrandLooks(profile,work.directionRequest,swatches);
 return {...work,farmPalette:swatches,looks,selection:work.stage==='looks'?{...looks[work.selected].selection}:work.selection};
}
export function isRefinedBrand(brand:BrandKit|null|undefined):brand is RefinedBrandKit{const candidate=brand as RefinedBrandKit|undefined;return candidate?.refined?.version===1&&validBrandSelection(candidate.refined.selection);}
export function contrastRatio(a:string,b:string){function luminance(hex:string){const channels=[1,3,5].map(index=>parseInt(hex.slice(index,index+2),16)/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4);return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;}const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
export function readableBrandInk(background:string,preferred:string){if(contrastRatio(background,preferred)>=4.5)return preferred;return contrastRatio(background,'#1a1a18')>=contrastRatio(background,'#ffffff')?'#1a1a18':'#ffffff';}
const optionReasons:Record<BrandTab,string[]>={
 Colour:['Moss pairs leafy green with pale cream to give the story a botanical setting.','Wheat uses golden brown and warm cream for a harvest-inspired label.','Clay brings soil-brown warmth to the farm name and packaging.','Harbour uses blue-grey and cool cream for a quieter farm identity.','The plum palette adds a floral accent with a soft pink background.','Charcoal and warm grey let the farm name and product take the lead.'],
 Type:['Young Serif gives the farm name a warm, friendly serif with soft round strokes.','Caprasimo gives the farm name bold, rounded letters that stand out on a market table.','Fraunces gives the farm name a soft, old-style serif with an orchard warmth.','Instrument Serif gives the farm name a fine, elegant serif for a quieter label.','Archivo gives the farm name a strong, upright sans that reads from a distance.','DM Serif Display gives the farm name a clear, classic presence on small labels.','Work Sans keeps the farm name clean and modern, easy to read at any size.','Hanken Grotesk gives the farm name a friendly, even sans with a little warmth.','Lora gives the farm name a calm, bookish serif that reads well on small labels.'],
 Logo:['A single leaf offers a simple botanical symbol for the farm.','A sprout brings the idea of a new growing season into the farm mark.','The plant mark gives the identity a fuller botanical shape.','The seed mark suggests beginnings and care carried forward.','The sun mark adds a bright, open shape to the farm identity.','The flower mark adds a blossom motif to the farm identity.'],
 Pattern:['Leaf lines carry a botanical detail around the edges of the product label.','Small dots add a gentle rhythm without crowding the product name.','Fine lines give the label an orderly structure around the farm name.','A plain background gives the farm story and product information more space.'],
};
export function brandReasonParts(profile:FarmerProfile,tab:BrandTab,index:number,request=''){
 const asked=request.trim()?` You asked for “${request.trim().slice(0,90)}”.`:'';
 return {suggestion:optionReasons[tab][index]+asked,reference:farmBrandAnchor(profile,index%3)};
}
export function brandReason(profile:FarmerProfile,tab:BrandTab,index:number,request=''){
 const {suggestion,reference}=brandReasonParts(profile,tab,index,request);return suggestion+' '+reference;
}
const lookNames=['Hand-picked','Market fresh','Clean greens'];
export function brandLookReason(profile:FarmerProfile,selection:BrandSelection,index:number,request=''){
 return request?`For ${profile.products}. You asked for “${request.trim().slice(0,100)}”; this combines ${brandColours(selection).name}, ${brandLogoFonts[selection.font]} and ${brandPatterns[selection.pattern]}.`:`You grow ${profile.products}. ${index===0?'A warm, friendly display look':index===1?'A warm, friendly market look':'A calmer, modern look'}.`;
}
export function rankedBrandOptions(profile:FarmerProfile,tab:BrandTab,request=''):number[]{
 const q=request.toLowerCase();let order=farmBrandRanking(profile,tab,request);
 const prefer=(index:number)=>{order=[index,...order.filter(value=>value!==index)];};
 if(tab==='Colour'){if(/honey|sun|gold|warm|market/.test(q))order=[1,2,0,3,4,5];if(/even warmer|soil|earth|clay/.test(q))prefer(2);if(/blue|sea|harbour|cool/.test(q))prefer(3);if(/purple|pink/.test(q))prefer(4);if(/contrast|black|neutral/.test(q))prefer(5);if(/green|moss|back to green/.test(q))prefer(0);}
 if(tab==='Type'){const clean=[6,7,8];if(/clean|modern|simple/.test(q))order=[...clean,...order.filter(v=>!clean.includes(v))];else if(/hand|warm|family|craft/.test(q))order=[...order.filter(v=>v<6),...order.filter(v=>v>=6)];if(/classic|serif|read/.test(q))prefer(5);if(/playful|round|caprasimo/.test(q))prefer(1);if(/soft|orchard|fraunces/.test(q))prefer(2);if(/elegant|fine|quiet/.test(q))prefer(3);if(/bold|strong|archivo/.test(q))prefer(4);if(/friendly|hand.drawn|hand.painted|young/.test(q))prefer(0);}
 if(tab==='Logo'){if(/start|sprout/.test(q))prefer(1);if(/plant|herb/.test(q))prefer(2);if(/seed/.test(q))prefer(3);if(/sun|brighter/.test(q))prefer(4);if(/flower|honey/.test(q))prefer(5);if(/leaf|simple|greens|kangkong|bayam/.test(q))prefer(0);}
 if(tab==='Pattern'){if(/dot|simple/.test(q))prefer(1);if(/line|bold/.test(q))prefer(2);if(/no pattern|plain|none/.test(q))prefer(3);if(/hand.drawn|leaf/.test(q))prefer(0);}
 return order;
}
// Make it yours (Type, Logo, Pattern): card 1 is the tab's current choice, card 2 is Sprout's top ranked option that
// differs from it, and More holds the rest. A theme choice (type system, wordmark, tile) is current only, so it
// shows in card 1 and nowhere else. current is null when the theme choice is in use.
const optionKey={Type:'font',Logo:'mark',Pattern:'pattern'} as const;
export function brandThemeChoice(selection:BrandSelection,tab:Exclude<BrandTab,'Colour'>):LookTheme|undefined{return tab==='Type'?selection.typeSystem:tab==='Logo'?(selection.wordmark?selection.typeSystem??selection.tile:undefined):selection.tile;}
// What the farmer sees for an option: the face, the mark (none for the wordmark) or the pattern. Card 2 skips a ranked
// option that looks the same as card 1, e.g. Fraunces when the current type system's logo face is Fraunces.
function lookOf(selection:BrandSelection,tab:Exclude<BrandTab,'Colour'>){return tab==='Type'?(selection.typeSystem?TYPE_SYSTEMS[selection.typeSystem].display:brandLogoFonts[selection.font]):tab==='Logo'?(selection.wordmark?'wordmark':brandMarks[selection.mark]):(selection.tile?PATTERN_NAME[selection.tile]:brandPatterns[selection.pattern]);}
const themedOn=(selection:BrandSelection,tab:Exclude<BrandTab,'Colour'>)=>tab==='Type'?!!selection.typeSystem:tab==='Logo'?!!selection.wordmark:!!selection.tile;
// The chosen look's own theme option for a tab (type system, wordmark, tile), when the look has one.
export function lookThemeOption(look:BrandSelection|undefined,tab:Exclude<BrandTab,'Colour'>):Partial<BrandSelection>|null{
 if(!look)return null;
 if(tab==='Type')return look.typeSystem?{typeSystem:look.typeSystem}:null;
 if(tab==='Logo')return look.wordmark?{wordmark:true}:null;
 return look.tile?{tile:look.tile}:null;
}
// Tapping the look's theme option in More puts it back on top of the current selection.
export const withThemeOption=(selection:BrandSelection,option:Partial<BrandSelection>):BrandSelection=>({...selection,...option});
export function brandTabPicks(profile:FarmerProfile,tab:Exclude<BrandTab,'Colour'>,selection:BrandSelection,request='',look?:BrandSelection):{current:number|null;next:number;more:number[];theme:Partial<BrandSelection>|null}{
 const current=themedOn(selection,tab)?null:selection[optionKey[tab]];
 const ranked=rankedBrandOptions(profile,tab,request).filter(index=>index!==current);
 const seen=lookOf(selection,tab);
 const next=ranked.find(index=>lookOf({...withoutTheme(selection,tab),[optionKey[tab]]:index},tab)!==seen)??ranked[0];
 // The look's theme option, when it is not the current choice, leads More so it stays reachable.
 const option=lookThemeOption(look,tab);
 const theme=option&&!themedOn(selection,tab)?option:null;
 return {current,next,more:ranked.filter(index=>index!==next),theme};
}
// The name a tab's option goes by on Make it yours. Logo options are whole logos: a mark with the farm name.
export function brandOptionName(tab:Exclude<BrandTab,'Colour'>,index:number){return tab==='Type'?brandLogoFonts[index]:tab==='Logo'?`${brandMarks[index]} and name`:brandPatterns[index];}
export function brandCurrentName(selection:BrandSelection,tab:Exclude<BrandTab,'Colour'>){
 if(tab==='Type')return brandFontName(selection);
 if(tab==='Logo')return selection.wordmark?'Wordmark':brandOptionName('Logo',selection.mark);
 return selection.tile?PATTERN_NAME[selection.tile]:brandPatterns[selection.pattern];
}
// Based on your philosophy: “…”. The quote is the farmer's own sentence, unchanged.
export const lookReason=(source:{label:string;quote:string})=>`Based on ${source.label.replace(/^Your\b/,'your')}: “${source.quote}”`;
// The three looks are the farm's three highest-scoring themes, named after the theme and explained by the sentence
// that scored it. The three themes with a type system get a palette-library set from the photo hues, their type
// system, their pattern tile and a wordmark. Other themes keep the original font, mark and pattern ranking.
// A farm with fewer than three themes keeps the original look in the remaining places.
export function makeBrandLooks(profile:FarmerProfile,request='',farmPalette:Swatch[]=[]):BrandLook[]{
 const base=originalLooks(profile,request,farmPalette);
 const themes=farmThemeRanking(profile,request).slice(0,3);
 const palettes=themePalettes(themes.map(t=>t.name),farmPalette);
 return base.map((look,index)=>{
  const t=themes[index];if(!t)return look;
  const source={label:t.evidence.label,quote:t.evidence.text},named={name:t.name,theme:t.name,source,reason:lookReason(source)};
  // Here the request re-ranks the original options, so the reason says so.
  if(!isLookTheme(t.name))return {...look,...named,reason:named.reason+(request.trim()&&source.label!=='Your request'?`. You asked for “${request.trim().slice(0,100)}”.`:'')};
  const {signature:_photo,...rest}=look.selection;
  return {...named,selection:{...rest,library:palettes[t.name],typeSystem:t.name,tile:t.name,wordmark:true}};
 });
}
function originalLooks(profile:FarmerProfile,request='',farmPalette:Swatch[]=[]):BrandLook[]{
 validProfile(profile);const colours=rankedBrandOptions(profile,'Colour',request);let fonts=rankedBrandOptions(profile,'Type',request);
 if(!/clean|modern|simple|hand|warm|family|craft/.test(request.toLowerCase())){const display=fonts.find(v=>v<cleanLogoFontStart)!,clean=fonts.find(v=>v>=cleanLogoFontStart)!,mid=fonts.find(v=>v!==display&&v!==clean)!;fonts=[display,mid,clean,...fonts.filter(v=>![display,mid,clean].includes(v))];}
 const signatures=brandSignatureOptions(farmPalette);const marks=rankedBrandOptions(profile,'Logo',request);const patterns=rankedBrandOptions(profile,'Pattern',request);
 return [0,1,2].map(index=>{const selection:BrandSelection={palette:colours[index],font:fonts[index],mark:marks[index],pattern:patterns[index],...(signatures.length?{signature:signatures[index%signatures.length]}:{})};return {name:lookNames[index],selection,reason:brandLookReason(profile,selection,index,request)};});
}
export function newRefinedBrandWork(profile:FarmerProfile,brand:BrandKit|null=null):RefinedBrandWork{const looks=makeBrandLooks(profile);return {version:1,sourceSignature:signature(profile),stage:isRefinedBrand(brand)?'kit':'looks',tab:'Colour',looks,selected:0,selection:isRefinedBrand(brand)?{...brand.refined.selection}:looks[0].selection,directionRequest:'',requests:{Colour:'',Type:'',Logo:'',Pattern:''}};}
export function restoreRefinedBrandWork(value:unknown,profile:FarmerProfile):RefinedBrandWork|null{try{const work=value as RefinedBrandWork;if(!work||work.version!==1||work.sourceSignature!==signature(profile)||!['looks','tune','kit'].includes(work.stage)||!brandTabs.includes(work.tab)||!validBrandSelection(work.selection)||!Number.isInteger(work.selected)||work.selected<0||work.selected>2||!Array.isArray(work.looks)||work.looks.length!==3||work.looks.some(look=>!look||!validBrandSelection(look.selection)||typeof look.name!=='string'||look.name.length>120||typeof look.reason!=='string'||look.reason.length>2000)||typeof work.directionRequest!=='string'||work.directionRequest.length>2500||!work.requests||brandTabs.some(tab=>typeof work.requests[tab]!=='string'||work.requests[tab].length>2500))return null;const {farmPalette,...rest}=work;const palette=validFarmPalette(farmPalette)?farmPalette:undefined;
 // Names and reasons are always re-derived from the profile; a theme look saved before its theme had a type system takes the current selection.
 const fresh=makeBrandLooks(profile,work.directionRequest,palette);
 return {...rest,...(palette?{farmPalette:palette}:{}),looks:work.looks.map((look,index)=>{const f=fresh[index];
  if(!f.theme)return {name:lookNames[index],selection:look.selection,reason:brandLookReason(profile,look.selection,index,work.directionRequest)};
  return {name:f.name,theme:f.theme,source:f.source,reason:f.reason,selection:isLookTheme(f.theme)&&look.selection.typeSystem!==f.theme?f.selection:look.selection};
 })};}catch{return null;}}
export function makeRefinedBrand(work:RefinedBrandWork,profile:FarmerProfile):RefinedBrandKit{
 validProfile(profile);if(!validBrandSelection(work.selection))throw new Error('Choose an approved brand option.');const s=work.selection,p=brandColours(s);
 const contrast={main:brandMainInk(s),light:readableBrandInk(p.light,p.main),white:readableBrandInk('#ffffff',p.main)};
 // Only the choices that are set are kept, so an original selection is stored exactly as before.
 const kept=Object.fromEntries(Object.entries(s).filter(([,value])=>value!==undefined)) as BrandSelection;
 const id='refined-'+[s.palette,s.font,s.mark,s.pattern].join('-')+(s.signature?'-'+s.signature.slice(1):'')+(s.library!==undefined?'-l'+s.library:'')+(s.typeSystem?'-t'+s.typeSystem.replace(/\W+/g,'').toLowerCase():'')+(s.tile?'-p'+s.tile.replace(/\W+/g,'').toLowerCase():'')+(s.wordmark?'-w':'');
 const typography=s.typeSystem?(s.typeSystem==='Fresh from the farm'?'sans':'serif'):[5,7,8].includes(s.font)?'serif':'sans';
 const packaging=s.typeSystem||s.tile||s.wordmark?`${s.wordmark?'Wordmark':brandMarks[s.mark]+' mark'} with ${s.tile?PATTERN_NAME[s.tile].toLowerCase():brandPatterns[s.pattern].toLowerCase()} pattern`:`${brandMarks[s.mark]} mark · ${brandPatterns[s.pattern]} pattern`;
 return {origin:'sample',image:null,imageSource:'none',profileSignature:signature(profile),concept:{id,name:work.looks[work.selected].name,tagline:profile.farmName,rationale:work.looks[work.selected].reason,colors:[p.main,p.light,p.ink??'#1a1a18'],typography,packaging,imagePrompt:'Local brand board using approved colours, logo font, mark and pattern. No generated artwork.'},headingFont:brandLogoFace(s).family,bodyFont:'Figtree',preferences:[work.directionRequest,...Object.values(work.requests)].filter(Boolean).join('\n'),refined:{version:1,selection:kept,contrast,...(s.signature&&work.farmPalette&&validFarmPalette(work.farmPalette)?{farmPalette:work.farmPalette}:{})}};
}
