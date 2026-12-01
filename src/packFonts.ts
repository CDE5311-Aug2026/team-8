// Fonts the three demo packaging options use (and Mei's logo font). Imported only here, by the demo packaging step.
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
import {fontFacesUsed} from './packStepV3';

type Face={family:string;weight:number;style:'normal'|'italic';url:string};
const FACES:Face[]=[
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
];
// Closest face of the same family (style first, then weight), as the browser would pick.
function closest(want:{family:string;weight:number;style:string}){
 return FACES.filter(f=>f.family===want.family).sort((a,b)=>Number(b.style===want.style)-Number(a.style===want.style)||Math.abs(a.weight-want.weight)-Math.abs(b.weight-want.weight))[0];
}
const dataUrl=(blob:Blob)=>new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(r.error);r.readAsDataURL(blob);});

// An SVG shown as an <img> or opened outside the app cannot use the page's fonts, so the faces it uses are embedded in it.
export async function svgWithFonts(svg:string):Promise<string>{
 const faces=[...new Set(fontFacesUsed(svg).map(closest).filter((f):f is Face=>!!f))];
 const rules=await Promise.all(faces.map(async f=>`@font-face{font-family:'${f.family}';font-style:${f.style};font-weight:${f.weight};src:url(${await dataUrl(await (await fetch(f.url)).blob())}) format('woff2')}`));
 return svg.replace(/(<svg\b[^>]*>)/,`$1<style>${rules.join('')}</style>`);
}
export const svgImageWithFonts=async(svg:string)=>`data:image/svg+xml;charset=utf-8,${encodeURIComponent(await svgWithFonts(svg))}`;
