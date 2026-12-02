import {contrastRatio} from './brandRefined.ts';
import {MISSING,PACK_CREAM} from './packaging.ts';
import {escapeXml} from './svgText.ts';
import {DEFAULT_HUE,SATURATION_FLOOR} from './packColour.ts';
import type {Face} from './brandLook.ts';

// Fills the Figma-exported templates in shared/templates. The templates are the design; this only puts
// the farm's values into their slots, keeps text inside the measured boxes and keeps contrast readable.
export type PackForm='cradle'|'bag'|'tray'|'box';
export type PackLayoutV3='full'|'stamp'|'split'|'type';
// `faces` comes from a brand type system (brandLook.ts) and carries the variable axes, tracking and capitals;
// without it the plain family and weight fields are used, as before.
export type PackFonts={name:string;nameWeight:number;body:string;line?:string;lineStyle?:'italic';faces?:{logo:Face;name:Face;line:Face;body:Face}};
// The brand band: the brand's pattern tile (inner markup of the 800×400 tile) on the brand's main colour.
export type BrandBand={tile:string;tileHeight:number;background:string};
export type SurfaceValues={farmName:string;logoFont:string;markSvg:string;name:string;quantity:string;line:string|null;lineBy:string|null;
 fixed:{quantity:string;ingredients:string;allergens:string;origin:string};colours:{main:string;accent:string};fonts:PackFonts;brand?:BrandBand|null};
// markSvg and brand.tile are inserted as raw markup: they must come from the app's own libraries, never from user input.
// An empty markSvg means a wordmark: the mark is dropped and the farm name is centred on its own.
export type Measure=(text:string,font:string,size:number,weight:number)=>number;

export const NAME_MIN={band:40,sticker:32} as const;
// Rough advance width per character in em at regular weight, for the body fonts the themes use (others get 0.5).
// Tuned so Figma's own wraps are reproduced (e.g. the Instrument Sans band line at 21px in 363px) while staying on the wide side.
const CHAR_EM:Record<string,number>={'Instrument Sans':.45,'Instrument Serif':.4,'Work Sans':.5,'Archivo':.48,'Archivo Variable':.48,'Hanken Grotesk':.47,'Fraunces Variable':.5,'Caprasimo':.58,'Young Serif':.55,'DM Serif Display':.5,'Lora':.5,'Fraunces':.52};
// Heavy display faces measured on their own: Archivo is set 72% wide in capitals, Fraunces soft is a little narrower than most.
const HEAVY_EM:Record<string,number>={'Archivo Variable':.54,'Fraunces Variable':.58};
// Semibold runs about 17% wider; heavy display weights at least 0.6.
export const measureText:Measure=(text,font,size,weight)=>{const em=CHAR_EM[font]??.5;return text.length*size*(weight>=700?HEAVY_EM[font]??Math.max(.6,em*1.3):weight>=600?em*1.17:em);};

// Boxes measured from the SVGs. Band front segment is 427–853 (name box 426 − 2×32); sticker boxes are 400 − 2×32.
// `centre` = the x the front is centred on (null for the left-aligned type layout); `column` = label value column width.
// `lineMax` = how many lines the quote may take before its size steps down (to `lineMin`).
// Every box sits below the 22px brand band (the content moved down 10px; the type layouts 6px and 8px).
type Box={kind:'band'|'sticker';name:number;line:number;column:number;centre:number|null;lineCentre:number|null;mark:{x:number;y:number;size:number};logoGap:number;lineMax:number;lineMin:number};
const BAND:Box={kind:'band',name:362,line:363,column:176,centre:640,lineCentre:null,mark:{x:543,y:40,size:23.4},logoGap:7.6,lineMax:3,lineMin:15};
const STICKER:Box={kind:'sticker',name:336,line:336,column:152,centre:200,lineCentre:200,mark:{x:118,y:47,size:19.8},logoGap:6.2,lineMax:3,lineMin:11};
export const TEMPLATE_BOXES:Record<string,Box>={
 'surface/full/band':BAND,'surface/stamp/band':BAND,'surface/split/band':BAND,
 'surface/type/band':{kind:'band',name:679,line:0,column:176,centre:null,lineCentre:null,mark:{x:32,y:31,size:19.8},logoGap:6.2,lineMax:0,lineMin:0}, // name runs up to the quantity at x 721
 'surface/full/sticker':STICKER,'surface/stamp/sticker':STICKER,'surface/split/sticker':STICKER,
 'surface/type/sticker':{kind:'sticker',name:336,line:0,column:152,centre:null,lineCentre:null,mark:{x:32,y:41,size:18},logoGap:6,lineMax:0,lineMin:0},
};
// The band's front segment as it shows on a curved form: inset 2px inside the 427/853 dividers (1px still bleeds
// through antialiasing when scaled), and from just below the 22px brand band, which the form draws taller itself.
const BAND_FRONT={x:429,y:24,w:422,h:152};
// The brand band on a curved form, in form units, and the gap kept above the content and below it.
const FORM_BAND_H=24,FORM_BAND_GAP=2;
// The top edge of a form's surface path (M x y, then C… or H…), how far it sags below its ends, and a strip of
// height h that follows it.
function topEdge(d:string){
 const n=(d.match(/-?[\d.]+/g)??[]).map(Number);
 const c=/^\s*M[^A-Za-z]*C/.test(d);
 if(c){const [x0,y0,c1x,c1y,c2x,c2y,x1,y1]=n;const sag=Math.max(0,(y0+3*c1y+3*c2y+y1)/8-Math.min(y0,y1));
  return {y0:Math.min(y0,y1),sag,strip:(h:number)=>`M${x0} ${y0}C${c1x} ${c1y} ${c2x} ${c2y} ${x1} ${y1}L${x1} ${y1+h}C${c2x} ${c2y+h} ${c1x} ${c1y+h} ${x0} ${y0+h}Z`};}
 const [x0,y0,x1]=n;return {y0,sag:0,strip:(h:number)=>`M${x0} ${y0}H${x1}V${y0+h}H${x0}Z`};
}

// ---- Colour ---------------------------------------------------------------
const hex2=(n:number)=>Math.round(Math.min(255,Math.max(0,n))).toString(16).padStart(2,'0');
const rgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
function toHsl(hex:string){const [r,g,b]=rgb(hex).map(v=>v/255);const max=Math.max(r,g,b),min=Math.min(r,g,b),l=(max+min)/2,d=max-min;
 if(!d)return {h:0,s:0,l};const s=d/(1-Math.abs(2*l-1));const h=max===r?((g-b)/d)%6:max===g?(b-r)/d+2:(r-g)/d+4;return {h:(h*60+360)%360,s,l};}
function fromHsl(h:number,s:number,l:number){const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
 const [r,g,b]=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return '#'+[r,g,b].map(v=>hex2((v+m)*255)).join('');}
const mix=(a:string,b:string,t:number)=>{const x=rgb(a),y=rgb(b);return '#'+x.map((v,i)=>hex2(v+(y[i]-v)*t)).join('');};
function darkenUntil(hex:string,ok:(c:string)=>boolean){if(ok(hex))return hex;const {h,s,l}=toHsl(hex);for(let L=l;L>0;L-=.01){const c=fromHsl(h,s,L);if(ok(c))return c;}return fromHsl(h,s,.04);}
export const ACCENT_MAX_L=.36;
// Floor and ceiling so a black or white input never gives pure #000000 or #ffffff.
const MIN_L=.08,MAX_L=.92;
// main carries cream text; accent is text on cream; light is cream itself.
// The pack colour is lifted to at least this saturation: a photo swatch is muted by shade and skin texture, and the
// approved pomegranate (#b42a22) sits at about .68.
export const PACK_SAT_FLOOR=.68;
export function packColours(c:{main:string;accent:string}){
 // Spec 2026-12-02: the pack colour stays bright. Keep the photo's hue, lift its saturation to PACK_SAT_FLOOR,
 // then darken only until cream text reaches 4.5:1.
 const base=toHsl(c.main.toLowerCase()),hue=base.s<.02?DEFAULT_HUE:base.h,sat=Math.max(base.s,PACK_SAT_FLOOR,SATURATION_FLOOR);
 const main=darkenUntil(fromHsl(hue,sat,Math.max(MIN_L,Math.min(base.l,MAX_L))),x=>contrastRatio(PACK_CREAM,x)>=4.5);
 // Accent: same hue and saturation, a little lighter than main; darkened further only if it fails on cream.
 const accent=darkenUntil(fromHsl(hue,sat,Math.max(MIN_L,Math.min(toHsl(c.accent.toLowerCase()).l,ACCENT_MAX_L))),x=>contrastRatio(x,PACK_CREAM)>=4.5);
 // No pale tint of main: cream is the only light colour on the pack.
 return {main,accent,light:PACK_CREAM};
}

// ---- SVG string helpers ----------------------------------------------------
const attr=(attrs:string,name:string)=>attrs.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const num=(attrs:string,name:string)=>Number(attr(attrs,name)??0);
function setAttr(attrs:string,name:string,value:string){const re=new RegExp(`\\s${name}="[^"]*"`);const pair=` ${name}="${escapeXml(value)}"`;return re.test(attrs)?attrs.replace(re,pair):attrs+pair;}
const removeAttr=(attrs:string,name:string)=>attrs.replace(new RegExp(`\\s${name}="[^"]*"`),'');
// Family, weight, italic, tracking and variable axes of a face on a <text>'s attributes.
function withFace(attrs:string,f:Face,keepWeight=false){
 let a=setAttr(attrs,'font-family',f.family);
 if(!keepWeight)a=setAttr(a,'font-weight',String(f.weight));
 if(f.italic)a=setAttr(a,'font-style','italic');
 if(f.tracking)a=setAttr(a,'letter-spacing',f.tracking);
 const extra=[f.variation&&`font-variation-settings: ${f.variation}`,f.stretch&&`font-stretch: ${f.stretch}`].filter(Boolean).join('; ');
 return extra?setAttr(a,'style',`${attr(a,'style')??''}; ${extra}`.replace(/^; /,'')):a;
}
// The pattern tile repeated across the brand band, centred vertically (type.html: background-position center).
function brandBandSvg(width:number,b:BrandBand,offsetX=0){
 const k=b.tileHeight/400,tw=800*k;
 return `<svg id="slot/brandband" x="0" y="0" width="${r1(width)}" height="22" overflow="hidden"><defs><pattern id="brandband-tile" patternUnits="userSpaceOnUse" x="${r1(offsetX)}" y="${r1(-(b.tileHeight-22)/2)}" width="${r1(tw)}" height="${r1(b.tileHeight)}"><g transform="scale(${r1(k)})">${b.tile}</g></pattern></defs><rect width="${r1(width)}" height="22" fill="${b.background}"/><rect width="${r1(width)}" height="22" fill="url(#brandband-tile)"/></svg>`;
}
const r1=(n:number)=>String(Math.round(n*1000)/1000);
// The brand band on its own, as a standalone SVG strip (the packaging step's "What we used" sample).
export const brandBandStrip=(width:number,b:BrandBand)=>uniqueIds(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r1(width)} 22" preserveAspectRatio="xMidYMid slice">${brandBandSvg(width,b)}</svg>`);
// Several filled surfaces and forms share one page, so every id (and each url(#…)/href="#…" pointing at it) gets a per-call suffix.
let idCount=0;
export function uniqueIds(svg:string){
 const suffix=`__${(++idCount).toString(36)}`,ids=new Set([...svg.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]));
 return svg.replace(/(\sid=")([^"]+)"/g,(_m,pre:string,id:string)=>`${pre}${id}${suffix}"`)
  .replace(/url\(#([^)]+)\)/g,(m,id:string)=>ids.has(id)?`url(#${id}${suffix})`:m)
  .replace(/(\s(?:xlink:)?href="#)([^"]+)"/g,(m,pre:string,id:string)=>ids.has(id)?`${pre}${id}${suffix}"`:m);
}
function wrap(text:string,width:number,fits:(line:string)=>boolean){
 const lines:string[]=[];let cur='';
 for(const word of text.trim().split(/\s+/).filter(Boolean)){const next=cur?`${cur} ${word}`:word;if(!cur||fits(next))cur=next;else{lines.push(cur);cur=word;}}
 return cur?[...lines,cur]:lines;
}

export function fillSurface(svg:string,v:SurfaceValues,measure:Measure=measureText):{svg:string;nameTruncated:boolean;missing:string[]}{
 const id=svg.match(/<g id="(surface\/[a-z]+\/(?:band|sticker))"/)?.[1];
 const box=id&&TEMPLATE_BOXES[id];
 if(!box)throw new Error(`Unknown packaging template ${id}`);
 const c=packColours(v.colours);
 const remap:Record<string,string>={'#5A1018':c.main,'#8F2926':c.accent,'#F3DCD6':c.light};
 let out=svg.replace(/#(?:5A1018|8F2926|F3DCD6)\b/gi,m=>remap[m.toUpperCase()]);

 const missing:string[]=[];
 const fixed=Object.fromEntries((['quantity','ingredients','allergens','origin'] as const).map(key=>{
  const value=v.fixed[key].trim();if(!value||value===MISSING){missing.push(key);return [key,MISSING];}return [key,value];
 })) as Record<keyof SurfaceValues['fixed'],string>;
 const body=v.fonts.body,lineFont=v.fonts.line??body,faces=v.fonts.faces;
 const bodyAttrs=(a:string)=>faces?withFace(a,faces.body,true):setAttr(a,'font-family',body);
 const upper=(text:string,f?:Face)=>f?.upper?text.toUpperCase():text;
 const wordmark=!v.markSvg.trim();
 let nameTruncated=false,logoAt:{x:number;width:number}|null=null;

 out=out.replace(/<text id="([^"]+)"([^>]*)>([\s\S]*?)<\/text>/g,(whole,slot:string,attrs:string,inner:string)=>{
  const first=inner.match(/<tspan x="([^"]+)" y="([^"]+)"/);
  const x=Number(first?.[1]??0),y=Number(first?.[2]??0);
  const ys=[...inner.matchAll(/<tspan [^>]*y="([^"]+)"/g)].map(m=>Number(m[1]));
  const size=num(attrs,'font-size'),weight=num(attrs,'font-weight')||400;
  const lh=ys.length>1?ys[1]-ys[0]:Math.round(size*4/3);
  const emit=(a:string,lines:string[],at=x,anchor=false)=>`<text id="${slot}"${anchor?setAttr(a,'text-anchor','middle'):a}>${lines.map((line,k)=>`<tspan x="${r1(at)}" y="${r1(y+k*lh)}">${escapeXml(line)}</tspan>`).join('')}</text>`;
  const wrapped=(a:string,text:string,width:number,font:string)=>wrap(text,width,line=>measure(line,font,size,weight)<=width);

  if(slot==='slot/name'){
   const font=v.fonts.name,w=v.fonts.nameWeight,fit=(t:string,s:number)=>measure(t,font,s,w)<=box.name;
   const nameText=upper(v.name,faces?.name);
   let s=size;while(s>NAME_MIN[box.kind]&&!fit(nameText,s))s--;
   let shown=nameText;
   if(!fit(shown,s)){nameTruncated=true;let n=nameText.length;while(n>1&&!fit(nameText.slice(0,n).trimEnd()+'…',s))n--;shown=nameText.slice(0,n).trimEnd()+'…';}
   const a=setAttr(faces?withFace(attrs,faces.name):setAttr(setAttr(attrs,'font-family',font),'font-weight',String(w)),'font-size',String(s));
   return emit(a,[shown],box.centre??x,box.centre!==null);
  }
  if(slot==='slot/logo'){
   const farm=upper(v.farmName,faces?.logo),a=faces?withFace(attrs,faces.logo):setAttr(attrs,'font-family',v.logoFont);
   if(wordmark)return emit(a,[farm],box.centre??box.mark.x,box.centre!==null);
   const width=measure(farm,v.logoFont,size,weight);
   const markX=box.centre===null?box.mark.x:box.centre-(box.mark.size+box.logoGap+width)/2;
   logoAt={x:markX,width};
   return emit(a,[farm],box.centre===null?x:markX+box.mark.size+box.logoGap);
  }
  if(slot==='slot/line'){
   if(v.line===null)return '';
   const a0=faces?withFace(attrs,faces.line):v.fonts.lineStyle?setAttr(setAttr(attrs,'font-family',lineFont),'font-style',v.fonts.lineStyle):setAttr(attrs,'font-family',lineFont);
   const quoted=/^[“"]/.test(v.line.trim())?v.line.trim():`“${v.line.trim()}”`;
   // A long sentence steps its size down until it fits the box's lines, so it never runs into the attribution.
   let s=size,lines=wrap(quoted,box.line,line=>measure(line,lineFont,s,weight)<=box.line);
   while(box.lineMax&&lines.length>box.lineMax&&s>box.lineMin){s--;lines=wrap(quoted,box.line,line=>measure(line,lineFont,s,weight)<=box.line);}
   const a=s===size?a0:setAttr(a0,'font-size',String(s));
   const step=lh*s/size,at=box.lineCentre??x,anchor=box.lineCentre!==null;
   return `<text id="${slot}"${anchor?setAttr(a,'text-anchor','middle'):a}>${lines.map((line,k)=>`<tspan x="${r1(at)}" y="${r1(y+k*step)}">${escapeXml(line)}</tspan>`).join('')}</text>`;
  }
  if(slot==='slot/line/by'){
   if(v.line===null||v.lineBy===null)return '';
   return emit(bodyAttrs(attrs),[v.lineBy]);
  }
  if(slot==='slot/fixed/quantity'){
   const a=bodyAttrs(attrs);
   return emit(a,[v.quantity.trim()||fixed.quantity],box.centre??x,box.centre!==null);
  }
  const value=slot==='slot/fixed/quantity_2'?fixed.quantity:slot.startsWith('slot/fixed/')?fixed[slot.slice(11) as keyof typeof fixed]:undefined;
  if(value!==undefined){const a=bodyAttrs(attrs);return emit(a,wrapped(a,value,box.column,body));}
  if(slot.startsWith('label/'))return `<text id="${slot}"${bodyAttrs(attrs)}>${inner}</text>`;
  return whole;
 });

 // Mark: the farm's 22×22 mark scaled into the template's mark box, stroked in the template's mark colour.
 out=out.replace(/<g id="brand\/mark"([^>]*)>([\s\S]*?<\/g>)\s*<\/g>/,(_m,attrs:string,inner:string)=>{
  const stroke=inner.match(/stroke="(#[0-9a-fA-F]{6})"/)?.[1]??c.main;
  const at=logoAt as {x:number}|null;
  const k=box.mark.size/22,mx=at?at.x:box.mark.x;
  if(wordmark)return '';
  return `<g id="brand/mark"${removeAttr(attrs,'clip-path')}><g transform="translate(${r1(mx)} ${r1(box.mark.y)}) scale(${r1(k)})" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${v.markSvg}</g></g>`;
 });
 // Brand band: the top 22px carries the brand's pattern; with no brand it is left out.
 out=out.replace(/<rect id="slot\/brandband"([^>]*)\/>/,(_m,a:string)=>v.brand?brandBandSvg(num(a,'width'),v.brand):'');
 return {svg:uniqueIds(out),nameTruncated,missing};
}

// ---- Forms ----------------------------------------------------------------
// Bounding box of an absolute M/L/H/V/C/Z path (Figma's export), sampling curves.
function pathBox(d:string){
 const tokens=d.match(/[MLHVCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi)??[];
 const xs:number[]=[],ys:number[]=[];let i=0,cmd='',cx=0,cy=0;
 const take=()=>Number(tokens[i++]);
 const add=(x:number,y:number)=>{xs.push(x);ys.push(y);cx=x;cy=y;};
 while(i<tokens.length){
  if(/[A-Z]/i.test(tokens[i]))cmd=tokens[i++].toUpperCase();
  if(cmd==='Z')continue;
  if(cmd==='M'||cmd==='L')add(take(),take());
  else if(cmd==='H')add(take(),cy);
  else if(cmd==='V')add(cx,take());
  else if(cmd==='C'){const [x0,y0]=[cx,cy],p=[take(),take(),take(),take(),take(),take()];
   for(let t=.05;t<=1.0001;t+=.05){const u=1-t;add(u*u*u*x0+3*u*u*t*p[0]+3*u*t*t*p[2]+t*t*t*p[4],u*u*u*y0+3*u*u*t*p[1]+3*u*t*t*p[3]+t*t*t*p[5]);}}
  else i++;
 }
 const x=Math.min(...xs),y=Math.min(...ys);return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y};
}

export function composeForm(formSvg:string,form:PackForm,surfaceSvg:string,photo:string|null):string{
 const inner=surfaceSvg.replace(/^[\s\S]*?<svg[^>]*>/,'').replace(/<\/svg>\s*$/,'');
 const viewBox=surfaceSvg.match(/<svg[^>]*viewBox="([^"]+)"/)?.[1]??'0 0 400 440';
 const background=surfaceSvg.match(/<rect width="[\d.]+" height="[\d.]+" fill="(#[0-9a-fA-F]{6})"/)?.[1]??PACK_CREAM;
 let out=formSvg.replace(/<rect id="slot\/surface"([^>]*)\/>/,(_m,a:string)=>
  `<svg id="slot/surface" x="${num(a,'x')}" y="${num(a,'y')}" width="${num(a,'width')}" height="${num(a,'height')}" viewBox="${viewBox}">${inner}</svg>`);
 out=out.replace(/<path id="slot\/surface"([^>]*)\/>/,(_m,a:string)=>{
  // A curved band (the pulp cradle, the tray): the brand band follows the top edge at a readable height, and the
  // front segment of the surface (without its own 22px band) sits below it. The rest of the clip shows the band colour.
  const d=attr(a,'d')??'',b=pathBox(d),f=BAND_FRONT,clip=`surface-clip-${form}`;
  const top=topEdge(d),bandH=FORM_BAND_H,bottom=b.y+b.h-FORM_BAND_GAP;
  const contentTop=top.y0+top.sag+bandH+FORM_BAND_GAP,k=Math.min(b.w/f.w,(bottom-contentTop)/f.h);
  const w=f.w*k,h=f.h*k,x=b.x+(b.w-w)/2,y=contentTop+(bottom-contentTop-h)/2;
  const at=(sy:number)=>y+(sy-f.y)*k;
  // Full-width rules (the stamp layout's double lines) and strips (the split layout's cream strip) run on across the band.
  const rules=[...surfaceSvg.matchAll(/<rect id="(?:art\/rule-[^"]*|fill\/strip[^"]*)"([^>]*)\/>/g)].map(m=>m[1]).filter(r=>num(r,'width')>=1000&&num(r,'y')>=f.y)
   .map(r=>{const y0=at(num(r,'y')),y1=num(r,'y')+num(r,'height')>=f.y+f.h?b.y+b.h:at(num(r,'y')+num(r,'height'));
    return `<rect x="${r1(b.x)}" y="${r1(y0)}" width="${r1(b.w)}" height="${r1(y1-y0)}" fill="${attr(r,'fill')}"/>`;}).join('');
  const band=surfaceSvg.match(/<pattern id="brandband-tile[^"]*"[^>]*\swidth="([\d.]+)" height="([\d.]+)"><g transform="scale\(([\d.]+)\)">([\s\S]*?)<\/g><\/pattern><\/defs><rect [^>]*fill="(#[0-9a-fA-F]{6})"/);
  let brand='';
  if(band){
   // The tile keeps the proportion it has in the 22px band, scaled to the taller strip.
   const th=Number(band[2])*bandH/22,tk=th/400,id=`formband-${form}`;
   brand=`<defs><pattern id="${id}" patternUnits="userSpaceOnUse" x="${r1(b.x)}" y="${r1(top.y0-(th-bandH)/2)}" width="${r1(800*tk)}" height="${r1(th)}"><g transform="scale(${r1(tk)})">${band[4].replace(/(\sid="[^"]+)"/g,'$1-form"').replace(/url\(#([^)]+)\)/g,'url(#$1-form)')}</g></pattern></defs>`
    +`<path d="${top.strip(bandH)}" fill="${band[5]}"/><path d="${top.strip(bandH)}" fill="url(#${id})"/>`;
  }
  return `<defs><clipPath id="${clip}"><path d="${d}"/></clipPath></defs><g id="slot/surface" clip-path="url(#${clip})"><rect x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(b.h)}" fill="${background}"/>${rules}${brand}`
   +`<svg x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" viewBox="${f.x} ${f.y} ${f.w} ${f.h}">${inner}</svg></g>`;
 });
 return uniqueIds(out.replace(/<rect id="slot\/photo(?:-\d+)?"([^>]*)\/>/g,(_m,a:string)=>photo===null?'':
  `<image href="${escapeXml(photo)}" x="${num(a,'x')}" y="${num(a,'y')}" width="${num(a,'width')}" height="${num(a,'height')}" preserveAspectRatio="xMidYMid meet"/>`));
}
