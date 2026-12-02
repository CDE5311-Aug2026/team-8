import type {Swatch} from './packColour.ts';

// The brand palette library (spec 2026-12-02, approved in palettes-lib.png): 12 tuned sets of main, accent and ink.
// The light colour is always the packaging cream, never a pale tint of main, so one hue is never stacked light on dark.
// `tint` is used only inside the pattern artwork (the Figma tiles were drawn with it) and is never a surface colour.
export const BRAND_CREAM='#FBF6EA';
export type BrandPaletteSet={name:string;main:string;accent:string;ink:string;tint:string;vivid?:true};
// `vivid` marks the three bright sets (main carries ink text and is highly saturated). A muted photo colour,
// such as leaves in shade or a woven basket, is matched only against the deeper sets, so olive leaves become Leaf, not Lime.
export const BRAND_PALETTE_LIBRARY:readonly BrandPaletteSet[]=[
 {name:'Pomegranate',main:'#b42a22',accent:'#6a9a35',ink:'#3e1012',tint:'#f7dcd3'},
 {name:'Cocoa',main:'#7a4527',accent:'#e8a33c',ink:'#2a140a',tint:'#f6e6da'},
 {name:'Papaya',main:'#ec7f33',accent:'#1f6f6b',ink:'#4d2109',tint:'#fde8d4',vivid:true},
 {name:'Ochre',main:'#c8891e',accent:'#a13a26',ink:'#3a1d0c',tint:'#f8ead0'},
 {name:'Honey',main:'#e8b024',accent:'#b8461f',ink:'#3d2a06',tint:'#fcf2d2',vivid:true},
 {name:'Lime',main:'#9bb52a',accent:'#d6402b',ink:'#26300a',tint:'#f2f6d8',vivid:true},
 {name:'Leaf',main:'#487226',accent:'#e0a929',ink:'#1f3214',tint:'#eaf1d8'},
 {name:'Herb',main:'#2f6b4a',accent:'#e8a33c',ink:'#11291c',tint:'#e1efe5'},
 {name:'Lagoon',main:'#18706b',accent:'#f08a4b',ink:'#0b2f2d',tint:'#dcf0ee'},
 {name:'Harbour',main:'#2f5f9e',accent:'#f2b33d',ink:'#0f2240',tint:'#e0e9f6'},
 {name:'Butterfly pea',main:'#5b3f9a',accent:'#e8b024',ink:'#1f1438',tint:'#ebe4f6'},
 {name:'Dragon fruit',main:'#b52d68',accent:'#7ab33a',ink:'#45102a',tint:'#fbe1ec'},
];

// ---- Colour maths ------------------------------------------------------------
const channels=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
function luminance(hex:string){const [r,g,b]=channels(hex).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return r*.2126+g*.7152+b*.0722;}
export function contrast(a:string,b:string){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
export function hsl(hex:string){const [r,g,b]=channels(hex).map(v=>v/255);const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;
 if(!d)return {h:0,s:0,l};const s=d/(1-Math.abs(2*l-1));const h=mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4;return {h:h*60,s,l};}
// OKLCH (Björn Ottosson's OKLab in polar form): a perceptual hue, so equal hue steps look equally different.
export function oklch(hex:string){
 const [r,g,b]=channels(hex).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
 const L=.2104542553*l+.793617785*m-.0040720468*s,A=1.9779984951*l-2.428592205*m+.4505937099*s,B=.0259040371*l+.7827717662*m-.808675766*s;
 return {L,C:Math.hypot(A,B),h:(Math.atan2(B,A)*180/Math.PI+360)%360};
}
const hueGap=(a:number,b:number)=>{const d=Math.abs(a-b)%360;return Math.min(d,360-d);};

// Text on main: cream when it reads (4.5:1), otherwise the set's own ink. Never black or white.
export const textOnMain=(set:BrandPaletteSet)=>contrast(BRAND_CREAM,set.main)>=4.5?BRAND_CREAM:set.ink;

// Nearest set by perceptual hue. A muted colour (OKLCH chroma under MUTED_CHROMA) skips the vivid sets.
export const MUTED_CHROMA=.13;
export function brandPaletteFor(hue:number,muted=false):number{
 let best=0,gap=Infinity;
 BRAND_PALETTE_LIBRARY.forEach((set,index)=>{if(muted&&set.vivid)return;const g=hueGap(hue,oklch(set.main).h);if(g<gap){gap=g;best=index;}});
 return best;
}
export const paletteIndex=(name:string)=>BRAND_PALETTE_LIBRARY.findIndex(set=>set.name===name);

// ---- Photo hues --------------------------------------------------------------
// Hue families on the OKLCH wheel. Fruit reds sit below 50, earth and basket warms 50–105, leaves 105–180.
export type HueRole='red'|'warm'|'green'|'cool'|'purple'|'pink';
const ROLES:[HueRole,number,number][]=[['red',0,50],['warm',50,105],['green',105,180],['cool',180,270],['purple',270,330],['pink',330,355],['red',355,360]];
const roleOf=(h:number)=>ROLES.find(([,from,to])=>h>=from&&h<to)![0];
export type HueGroup={role:HueRole;hex:string;hue:number;chroma:number;share:number};
// Groups the photo swatches by hue family and keeps up to three groups. Near-greys (HSL s<0.15) and very dark or
// very light swatches are ignored. A group is represented and ranked by its most saturated swatch, so a small but
// clearly red fruit outranks a large olive background.
export function photoHueGroups(swatches:Swatch[]):HueGroup[]{
 const groups=new Map<HueRole,HueGroup>();
 for(const w of swatches){
  const {s,l}=hsl(w.hex);if(s<.15||l<.15||l>.85)continue;
  const {C,h}=oklch(w.hex),role=roleOf(h),current=groups.get(role);
  if(!current)groups.set(role,{role,hex:w.hex,hue:h,chroma:C,share:w.share});
  else{current.share+=w.share;if(C>current.chroma)Object.assign(current,{hex:w.hex,hue:h,chroma:C});}
 }
 return [...groups.values()].sort((a,b)=>b.chroma-a.chroma||b.share-a.share).slice(0,3);
}
export const paletteForGroup=(g:HueGroup)=>brandPaletteFor(g.hue,g.chroma<MUTED_CHROMA);
