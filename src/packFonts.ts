// Fonts the demo packaging uses: the brand type systems (brandLook.ts), plus the faces older saved designs refer to.
// Imported only here, by the demo packaging step.
import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/fraunces/full-italic.css';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource/caprasimo/latin-400.css';
import '@fontsource/hanken-grotesk/latin-400.css';
import '@fontsource/hanken-grotesk/latin-600.css';
import '@fontsource/fraunces/latin-900.css';
import '@fontsource/instrument-sans/latin-400.css';
import '@fontsource/instrument-sans/latin-600.css';
import '@fontsource/young-serif/latin-400.css';
import '@fontsource/work-sans/latin-400.css';
import '@fontsource/work-sans/latin-600.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import '@fontsource/archivo/latin-400.css';
import '@fontsource/archivo/latin-600.css';
import '@fontsource/archivo/latin-900.css';
import '@fontsource/oleo-script/latin-400.css';
import '@fontsource/fraunces/latin-600.css';
import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/dm-serif-display/latin-400.css';
import '@fontsource/lora/latin-600.css';
import '@fontsource/lora/latin-700.css';
import fraunces900 from '@fontsource/fraunces/files/fraunces-latin-900-normal.woff2?url';
import instrumentSans400 from '@fontsource/instrument-sans/files/instrument-sans-latin-400-normal.woff2?url';
import instrumentSans600 from '@fontsource/instrument-sans/files/instrument-sans-latin-600-normal.woff2?url';
import youngSerif400 from '@fontsource/young-serif/files/young-serif-latin-400-normal.woff2?url';
import workSans400 from '@fontsource/work-sans/files/work-sans-latin-400-normal.woff2?url';
import workSans600 from '@fontsource/work-sans/files/work-sans-latin-600-normal.woff2?url';
import instrumentSerifItalic from '@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2?url';
import archivo400 from '@fontsource/archivo/files/archivo-latin-400-normal.woff2?url';
import archivo600 from '@fontsource/archivo/files/archivo-latin-600-normal.woff2?url';
import archivo900 from '@fontsource/archivo/files/archivo-latin-900-normal.woff2?url';
import oleoScript400 from '@fontsource/oleo-script/files/oleo-script-latin-400-normal.woff2?url';
import frauncesFull from '@fontsource-variable/fraunces/files/fraunces-latin-full-normal.woff2?url';
import frauncesFullItalic from '@fontsource-variable/fraunces/files/fraunces-latin-full-italic.woff2?url';
import archivoWdth from '@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2?url';
import caprasimo400 from '@fontsource/caprasimo/files/caprasimo-latin-400-normal.woff2?url';
import hanken400 from '@fontsource/hanken-grotesk/files/hanken-grotesk-latin-400-normal.woff2?url';
import hanken600 from '@fontsource/hanken-grotesk/files/hanken-grotesk-latin-600-normal.woff2?url';
import fraunces600 from '@fontsource/fraunces/files/fraunces-latin-600-normal.woff2?url';
import instrumentSerif400 from '@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2?url';
import dmSerif400 from '@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff2?url';
import lora600 from '@fontsource/lora/files/lora-latin-600-normal.woff2?url';
import lora700 from '@fontsource/lora/files/lora-latin-700-normal.woff2?url';
import {fontFacesUsed} from './packStepV3';

// Variable faces carry their weight (and width) range, so one file serves every weight the type system asks for.
type Face={family:string;weight:number;style:'normal'|'italic';url:string;weights?:string;stretch?:string};
const FACES:Face[]=[
 {family:'Fraunces Variable',weight:400,style:'normal',url:frauncesFull,weights:'100 900'},
 {family:'Fraunces Variable',weight:400,style:'italic',url:frauncesFullItalic,weights:'100 900'},
 {family:'Archivo Variable',weight:400,style:'normal',url:archivoWdth,weights:'100 900',stretch:'62% 125%'},
 {family:'Caprasimo',weight:400,style:'normal',url:caprasimo400},
 {family:'Hanken Grotesk',weight:400,style:'normal',url:hanken400},
 {family:'Hanken Grotesk',weight:600,style:'normal',url:hanken600},
 {family:'Fraunces',weight:900,style:'normal',url:fraunces900},
 {family:'Instrument Sans',weight:400,style:'normal',url:instrumentSans400},
 {family:'Instrument Sans',weight:600,style:'normal',url:instrumentSans600},
 {family:'Young Serif',weight:400,style:'normal',url:youngSerif400},
 {family:'Work Sans',weight:400,style:'normal',url:workSans400},
 {family:'Work Sans',weight:600,style:'normal',url:workSans600},
 {family:'Instrument Serif',weight:400,style:'italic',url:instrumentSerifItalic},
 {family:'Archivo',weight:400,style:'normal',url:archivo400},
 {family:'Archivo',weight:600,style:'normal',url:archivo600},
 {family:'Archivo',weight:900,style:'normal',url:archivo900},
 {family:'Oleo Script',weight:400,style:'normal',url:oleoScript400},
 // Logo fonts of a brand customised on the Type tab (brandLogoFonts in brandRefined.ts).
 {family:'Fraunces',weight:600,style:'normal',url:fraunces600},
 {family:'Instrument Serif',weight:400,style:'normal',url:instrumentSerif400},
 {family:'DM Serif Display',weight:400,style:'normal',url:dmSerif400},
 {family:'Lora',weight:600,style:'normal',url:lora600},
 {family:'Lora',weight:700,style:'normal',url:lora700},
];
// Closest face of the same family (style first, then weight), as the browser would pick.
function closest(want:{family:string;weight:number;style:string}){
 return FACES.filter(f=>f.family===want.family).sort((a,b)=>Number(b.style===want.style)-Number(a.style===want.style)||Math.abs(a.weight-want.weight)-Math.abs(b.weight-want.weight))[0];
}
const dataUrl=(blob:Blob)=>new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(r.error);r.readAsDataURL(blob);});

// An SVG shown as an <img> or opened outside the app cannot use the page's fonts, so the faces it uses are embedded in it.
export async function svgWithFonts(svg:string):Promise<string>{
 const faces=[...new Set(fontFacesUsed(svg).map(closest).filter((f):f is Face=>!!f))];
 const rules=await Promise.all(faces.map(async f=>`@font-face{font-family:'${f.family}';font-style:${f.style};font-weight:${f.weights??f.weight};${f.stretch?`font-stretch:${f.stretch};`:''}src:url(${await dataUrl(await (await fetch(f.url)).blob())}) format('woff2')}`));
 return svg.replace(/(<svg\b[^>]*>)/,`$1<style>${rules.join('')}</style>`);
}
export const svgImageWithFonts=async(svg:string)=>`data:image/svg+xml;charset=utf-8,${encodeURIComponent(await svgWithFonts(svg))}`;
