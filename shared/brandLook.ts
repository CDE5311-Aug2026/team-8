import {BRAND_CREAM,BRAND_PALETTE_LIBRARY,paletteForGroup,paletteIndex,photoHueGroups,type BrandPaletteSet,type HueRole} from './brandPalettes.ts';
import type {Swatch} from './packColour.ts';

// Brand looks for the three themes that have their own type system and pattern (spec 2026-12-02, type.png, type.html).
// Every other theme keeps its current fonts and patterns.
export const LOOK_THEMES=['Orchard warmth','Made with care','Fresh from the farm'] as const;
export type LookTheme=typeof LOOK_THEMES[number];
export const isLookTheme=(name:unknown):name is LookTheme=>LOOK_THEMES.includes(name as LookTheme);

// One face as CSS would set it. `variation` and `stretch` reach the variable axes (Fraunces SOFT/opsz, Archivo wdth).
export type Face={family:string;weight:number;italic?:boolean;variation?:string;stretch?:string;tracking?:string;upper?:boolean};
export type TypeSystem={display:string;body:string;logo:Face;name:Face;line:Face;bodyFace:Face};
const FRAUNCES='Fraunces Variable',ARCHIVO='Archivo Variable';
// Values from type.html. The display font sets the farm name (logo) and the product name; the body font sets everything else.
// Orchard warmth sets the quote in Fraunces italic at a text optical size, as the approved band in type.png does.
export const TYPE_SYSTEMS:Record<LookTheme,TypeSystem>={
 'Orchard warmth':{display:'Fraunces',body:'Instrument Sans',
  logo:{family:FRAUNCES,weight:620,variation:"'opsz' 144, 'SOFT' 100",tracking:'-0.02em'},
  name:{family:FRAUNCES,weight:800,variation:"'opsz' 144, 'SOFT' 100",tracking:'-0.02em'},
  line:{family:FRAUNCES,weight:400,italic:true,variation:"'opsz' 14, 'SOFT' 100"},
  bodyFace:{family:'Instrument Sans',weight:400}},
 'Made with care':{display:'Caprasimo',body:'Hanken Grotesk',
  logo:{family:'Caprasimo',weight:400},name:{family:'Caprasimo',weight:400},
  line:{family:'Hanken Grotesk',weight:400},bodyFace:{family:'Hanken Grotesk',weight:400}},
 'Fresh from the farm':{display:'Archivo',body:'Archivo',
  logo:{family:ARCHIVO,weight:820,stretch:'72%',variation:"'wdth' 72",tracking:'0.04em',upper:true},
  name:{family:ARCHIVO,weight:850,stretch:'72%',variation:"'wdth' 72",upper:true},
  line:{family:ARCHIVO,weight:400},bodyFace:{family:ARCHIVO,weight:400}},
};
export const typeSystemLabel=(t:LookTheme)=>{const s=TYPE_SYSTEMS[t];return s.display===s.body?s.display:`${s.display} and ${s.body}`;};
// CSS for a face, for React style props.
export function faceStyle(f:Face){
 return {fontFamily:`'${f.family}'`,fontWeight:f.weight,fontStyle:f.italic?'italic':undefined,fontVariationSettings:f.variation,fontStretch:f.stretch,letterSpacing:f.tracking,textTransform:f.upper?'uppercase' as const:undefined};
}

// ---- Patterns ----------------------------------------------------------------
// Vector tiles drawn in Figma (nodes 26:44, 26:130, 26:204), 800×400, in the colours of each theme's default set.
export const PATTERN_FILE:Record<LookTheme,string>={'Orchard warmth':'pattern-orchard-warmth','Made with care':'pattern-made-with-care','Fresh from the farm':'pattern-fresh-from-the-farm'};
export const PATTERN_NAME:Record<LookTheme,string>={'Orchard warmth':'Pomegranate seeds','Made with care':'Market basket','Fresh from the farm':'Orchard rows'};
// Tile height in the 22px brand band and in the brand board (type.html: auto 300%/160% for seeds and weave, 200%/100% for sprigs).
export const PATTERN_BAND_TILE:Record<LookTheme,number>={'Orchard warmth':66,'Made with care':66,'Fresh from the farm':44};
export const PATTERN_BOARD_SCALE:Record<LookTheme,string>={'Orchard warmth':'auto 160%','Made with care':'auto 160%','Fresh from the farm':'auto 100%'};

// ---- Theme colours -------------------------------------------------------------
// Orchard warmth takes the fruit colour, Made with care the earth and basket warm, Fresh from the farm the leaf green.
export const THEME_ROLE:Record<LookTheme,HueRole>={'Orchard warmth':'red','Made with care':'warm','Fresh from the farm':'green'};
export const THEME_DEFAULT_SET:Record<LookTheme,string>={'Orchard warmth':'Pomegranate','Made with care':'Ochre','Fresh from the farm':'Leaf'};
// The palette for each look theme in `themes` (in score order). With photo groups: the group of the theme's role,
// or else the next group not yet used, in group score order. Without a usable group: the theme's default set.
export function themePalettes(themes:string[],swatches:Swatch[]=[]):Record<string,number>{
 const groups=photoHueGroups(swatches),used=new Set<number>(),out:Record<string,number>={};
 const looks=themes.filter(isLookTheme);
 for(const theme of looks){const g=groups.findIndex(group=>group.role===THEME_ROLE[theme]);if(g>=0&&!used.has(g)){used.add(g);out[theme]=paletteForGroup(groups[g]);}}
 for(const theme of looks){if(theme in out)continue;const g=groups.findIndex((_g,i)=>!used.has(i));
  if(g>=0){used.add(g);out[theme]=paletteForGroup(groups[g]);}else out[theme]=paletteIndex(THEME_DEFAULT_SET[theme]);}
 return out;
}

// The tile in another set's colours: the default set's main, tint, ink and accent map to the new set's; the basket's
// in-between creams are main mixed toward cream, so they are re-mixed from the new main at the same ratio.
const rgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const toHex=(c:number[])=>'#'+c.map(v=>Math.round(Math.min(255,Math.max(0,v))).toString(16).padStart(2,'0')).join('');
export function recolourTile(svg:string,theme:LookTheme,to:BrandPaletteSet):string{
 const from=BRAND_PALETTE_LIBRARY[paletteIndex(THEME_DEFAULT_SET[theme])];
 if(from.name===to.name)return svg;
 const direct:Record<string,string>={[from.main]:to.main,[from.tint]:to.tint,[from.ink]:to.ink,[from.accent]:to.accent};
 const m=rgb(from.main),c=rgb(BRAND_CREAM),n=rgb(to.main);
 return svg.replace(/#[0-9a-fA-F]{6}\b/g,hex=>{
  const key=hex.toLowerCase();if(direct[key])return direct[key];
  const v=rgb(key),t=[0,1,2].reduce((sum,i)=>sum+(c[i]===m[i]?0:(v[i]-m[i])/(c[i]-m[i])),0)/3;
  return toHex(n.map((x,i)=>x+(c[i]-x)*Math.min(1,Math.max(0,t))));
 });
}
// The tile's drawing without its outer <svg> element and its 800×400 clip (a pattern tile clips to its own box),
// for use inside another SVG.
export const tileInner=(svg:string)=>svg.replace(/^[\s\S]*?<svg[^>]*>/,'').replace(/<\/svg>\s*$/,'').replace(/<defs>[\s\S]*?<\/defs>/g,'').replace(/\sclip-path="[^"]*"/g,'').trim();
// The brand band for a surface: the theme's tile in the look's set, on the set's main colour.
export const brandBandFor=(rawTile:string,theme:LookTheme,set:BrandPaletteSet)=>({tile:tileInner(recolourTile(rawTile,theme,set)),tileHeight:PATTERN_BAND_TILE[theme],background:set.main});
// The tile as a CSS background image, for the brand board.
export const tileDataUrl=(rawTile:string,theme:LookTheme,set:BrandPaletteSet)=>`url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(recolourTile(rawTile,theme,set))}")`;

// ---- Original patterns ---------------------------------------------------------
// The Pattern tab's own four patterns (brandPatterns: Leaf line, Dots, Lines, Plain) as 800×400 tiles for the brand
// band, drawn in cream over the main colour like the brand board draws them. Plain has no tile.
const leaf=(x:number,y:number,turn:number)=>`<path transform="translate(${x} ${y}) rotate(${turn})" d="M0 -34C20 -18 20 18 0 34C-20 18 -20 -18 0 -34Z M0 -26V30" fill="${BRAND_CREAM}" fill-opacity="0.34" stroke="${BRAND_CREAM}" stroke-opacity="0.5" stroke-width="3"/>`;
export function originalPatternTile(pattern:number):string{
 // Odd rows sit half a step over; their first leaf is drawn at both edges so the tile repeats without a seam.
 if(pattern===0)return Array.from({length:4},(_,row)=>Array.from({length:row%2?9:8},(_,col)=>leaf(row%2?col*100:50+col*100,50+row*100,row%2?-35:35))).flat().join('');
 if(pattern===1)return Array.from({length:4},(_,row)=>Array.from({length:8},(_,col)=>`<circle cx="${50+col*100}" cy="${50+row*100}" r="13" fill="${BRAND_CREAM}" fill-opacity="0.32"/>`)).flat().join('');
 if(pattern===2)return Array.from({length:11},(_,i)=>`<path d="M${(i-2)*100} 400L${(i-2)*100+200} 0" stroke="${BRAND_CREAM}" stroke-opacity="0.24" stroke-width="16"/>`).join('');
 return '';
}
