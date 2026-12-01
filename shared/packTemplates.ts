import {contrastRatio} from './brandRefined.ts';
import {MISSING,PACK_CREAM} from './packaging.ts';
import {escapeXml} from './svgText.ts';
import {DEFAULT_HUE,SATURATION_FLOOR} from './packColour.ts';

// Fills the Figma-exported templates in shared/templates. The templates are the design; this only puts
// the farm's values into their slots, keeps text inside the measured boxes and keeps contrast readable.
export type PackForm='cradle'|'bag'|'tray'|'box';
export type PackLayoutV3='full'|'stamp'|'split'|'type';
export type PackFonts={name:string;nameWeight:number;body:string;line?:string;lineStyle?:'italic'};
export type SurfaceValues={farmName:string;logoFont:string;markSvg:string;name:string;quantity:string;line:string|null;lineBy:string|null;
 fixed:{quantity:string;ingredients:string;allergens:string;origin:string};colours:{main:string;accent:string};fonts:PackFonts};
// markSvg is inserted as raw markup: it must come from the app's own mark library, never from user input.
export type Measure=(text:string,font:string,size:number,weight:number)=>number;

export const NAME_MIN={band:40,sticker:32} as const;
// Rough advance width per character in em at regular weight, for the body fonts the themes use (others get 0.5).
// Tuned so Figma's own wraps are reproduced (e.g. the Instrument Sans band line at 21px in 363px) while staying on the wide side.
const CHAR_EM:Record<string,number>={'Instrument Sans':.45,'Instrument Serif':.4,'Work Sans':.5,'Archivo':.48};
// Semibold runs about 17% wider; heavy display weights at least 0.6.
export const measureText:Measure=(text,font,size,weight)=>{const em=CHAR_EM[font]??.5;return text.length*size*(weight>=700?Math.max(.6,em*1.3):weight>=600?em*1.17:em);};

// Boxes measured from the SVGs. Band front segment is 427–853 (name box 426 − 2×32); sticker boxes are 400 − 2×32.
// `centre` = the x the front is centred on (null for the left-aligned type layout); `column` = label value column width.
type Box={kind:'band'|'sticker';name:number;line:number;column:number;centre:number|null;lineCentre:number|null;mark:{x:number;y:number;size:number};logoGap:number};
const BAND:Box={kind:'band',name:362,line:363,column:176,centre:640,lineCentre:null,mark:{x:543,y:30,size:23.4},logoGap:7.6};
const STICKER:Box={kind:'sticker',name:336,line:336,column:152,centre:200,lineCentre:200,mark:{x:118,y:37,size:19.8},logoGap:6.2};
export const TEMPLATE_BOXES:Record<string,Box>={
 'surface/full/band':BAND,'surface/stamp/band':BAND,'surface/split/band':BAND,
 'surface/type/band':{kind:'band',name:679,line:0,column:176,centre:null,lineCentre:null,mark:{x:32,y:25,size:19.8},logoGap:6.2}, // name runs up to the quantity at x 721
 'surface/full/sticker':STICKER,'surface/stamp/sticker':STICKER,'surface/split/sticker':STICKER,
 'surface/type/sticker':{kind:'sticker',name:336,line:0,column:152,centre:null,lineCentre:null,mark:{x:32,y:33,size:18},logoGap:6},
};
// Inset 2px inside the 427/853 dividers (1px still bleeds through antialiasing when scaled) so the divider rules do not show at the ends of a band on a form.
const BAND_FRONT={x:429,y:0,w:422,h:180};

// ---- Colour ---------------------------------------------------------------
const hex2=(n:number)=>Math.round(Math.min(255,Math.max(0,n))).toString(16).padStart(2,'0');
const rgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
function toHsl(hex:string){const [r,g,b]=rgb(hex).map(v=>v/255);const max=Math.max(r,g,b),min=Math.min(r,g,b),l=(max+min)/2,d=max-min;
 if(!d)return {h:0,s:0,l};const s=d/(1-Math.abs(2*l-1));const h=max===r?((g-b)/d)%6:max===g?(b-r)/d+2:(r-g)/d+4;return {h:(h*60+360)%360,s,l};}
function fromHsl(h:number,s:number,l:number){const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
 const [r,g,b]=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return '#'+[r,g,b].map(v=>hex2((v+m)*255)).join('');}
const mix=(a:string,b:string,t:number)=>{const x=rgb(a),y=rgb(b);return '#'+x.map((v,i)=>hex2(v+(y[i]-v)*t)).join('');};
function darkenUntil(hex:string,ok:(c:string)=>boolean){if(ok(hex))return hex;const {h,s,l}=toHsl(hex);for(let L=l;L>0;L-=.01){const c=fromHsl(h,s,L);if(ok(c))return c;}return fromHsl(h,s,.04);}
export const LIGHT_MIX=.85;
export const MAIN_MAX_L=.22,ACCENT_MAX_L=.36;
// Floor so a black input never gives pure #000000 (the contrast search below only darkens from here).
const MIN_L=.08;
// main carries cream text; accent is text on cream; light is a pale tint of main that main text reads on.
export function packColours(c:{main:string;accent:string}){
 // Spec F: the pack colour is the photo's main colour darkened, so the fruit photo stands out against it.
 // Keep the photo's hue, apply the saturation floor, cap lightness (Figma's #5A1018 is about 21%).
 const base=toHsl(c.main.toLowerCase()),hue=base.s<.02?DEFAULT_HUE:base.h,sat=Math.max(base.s,SATURATION_FLOOR);
 const main=darkenUntil(fromHsl(hue,sat,Math.max(MIN_L,Math.min(base.l,MAIN_MAX_L))),x=>contrastRatio(PACK_CREAM,x)>=4.5);
 // Accent: same hue and saturation, a little lighter than main; darkened further only if it fails on cream.
 const accent=darkenUntil(fromHsl(hue,sat,Math.max(MIN_L,Math.min(toHsl(c.accent.toLowerCase()).l,ACCENT_MAX_L))),x=>contrastRatio(x,PACK_CREAM)>=4.5);
 // Integer steps so the last step is exactly cream, which always passes because main was darkened against cream
 // (so the brief's 'darken main if cream fails' case cannot arise).
 // Start at main mixed 85% toward cream (close to Figma's #F3DCD6 for #5A1018); only ever move further toward cream.
 const start=mix(main,PACK_CREAM,LIGHT_MIX);let light=start;
 for(let i=1;i<=20&&contrastRatio(main,light)<4.5;i++)light=i===20?PACK_CREAM:mix(start,PACK_CREAM,i/20);
 return {main,accent,light};
}

// ---- SVG string helpers ----------------------------------------------------
const attr=(attrs:string,name:string)=>attrs.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const num=(attrs:string,name:string)=>Number(attr(attrs,name)??0);
function setAttr(attrs:string,name:string,value:string){const re=new RegExp(`\\s${name}="[^"]*"`);const pair=` ${name}="${escapeXml(value)}"`;return re.test(attrs)?attrs.replace(re,pair):attrs+pair;}
const removeAttr=(attrs:string,name:string)=>attrs.replace(new RegExp(`\\s${name}="[^"]*"`),'');
const r1=(n:number)=>String(Math.round(n*1000)/1000);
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
 const body=v.fonts.body,lineFont=v.fonts.line??body;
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
   let s=size;while(s>NAME_MIN[box.kind]&&!fit(v.name,s))s--;
   let shown=v.name;
   if(!fit(shown,s)){nameTruncated=true;let n=v.name.length;while(n>1&&!fit(v.name.slice(0,n).trimEnd()+'…',s))n--;shown=v.name.slice(0,n).trimEnd()+'…';}
   const a=setAttr(setAttr(setAttr(attrs,'font-family',font),'font-weight',String(w)),'font-size',String(s));
   return emit(a,[shown],box.centre??x,box.centre!==null);
  }
  if(slot==='slot/logo'){
   const width=measure(v.farmName,v.logoFont,size,weight);
   const markX=box.centre===null?box.mark.x:box.centre-(box.mark.size+box.logoGap+width)/2;
   logoAt={x:markX,width};
   return emit(setAttr(attrs,'font-family',v.logoFont),[v.farmName],box.centre===null?x:markX+box.mark.size+box.logoGap);
  }
  if(slot==='slot/line'){
   if(v.line===null)return '';
   const a=v.fonts.lineStyle?setAttr(setAttr(attrs,'font-family',lineFont),'font-style',v.fonts.lineStyle):setAttr(attrs,'font-family',lineFont);
   const quoted=/^[“"]/.test(v.line.trim())?v.line.trim():`“${v.line.trim()}”`;
   return emit(a,wrapped(a,quoted,box.line,lineFont),box.lineCentre??x,box.lineCentre!==null);
  }
  if(slot==='slot/line/by'){
   if(v.line===null||v.lineBy===null)return '';
   return emit(setAttr(attrs,'font-family',body),[v.lineBy]);
  }
  if(slot==='slot/fixed/quantity'){
   const a=setAttr(attrs,'font-family',body);
   return emit(a,[v.quantity.trim()||fixed.quantity],box.centre??x,box.centre!==null);
  }
  const value=slot==='slot/fixed/quantity_2'?fixed.quantity:slot.startsWith('slot/fixed/')?fixed[slot.slice(11) as keyof typeof fixed]:undefined;
  if(value!==undefined){const a=setAttr(attrs,'font-family',body);return emit(a,wrapped(a,value,box.column,body));}
  if(slot.startsWith('label/'))return `<text id="${slot}"${setAttr(attrs,'font-family',body)}>${inner}</text>`;
  return whole;
 });

 // Mark: the farm's 22×22 mark scaled into the template's mark box, stroked in the template's mark colour.
 out=out.replace(/<g id="brand\/mark"([^>]*)>([\s\S]*?<\/g>)\s*<\/g>/,(_m,attrs:string,inner:string)=>{
  const stroke=inner.match(/stroke="(#[0-9a-fA-F]{6})"/)?.[1]??c.main;
  const at=logoAt as {x:number}|null;
  const k=box.mark.size/22,mx=at?at.x:box.mark.x;
  return `<g id="brand/mark"${removeAttr(attrs,'clip-path')}><g transform="translate(${r1(mx)} ${r1(box.mark.y)}) scale(${r1(k)})" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${v.markSvg}</g></g>`;
 });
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
  // The band's front segment, fitted inside the curved path's box; the rest of the clip shows the band colour.
  const d=attr(a,'d')??'',b=pathBox(d),f=BAND_FRONT,k=Math.min(b.w/f.w,b.h/f.h);
  const w=f.w*k,h=f.h*k,top=b.y+(b.h-h)/2,clip=`surface-clip-${form}`;
  // Full-width rules (the stamp layout's double lines) continue across the band ends.
  const rules=[...surfaceSvg.matchAll(/<rect id="art\/rule-[^"]*"([^>]*)\/>/g)].map(m=>m[1]).filter(a=>num(a,'width')>=1000&&num(a,'height')<=2)
   .map(a=>`<rect x="${r1(b.x)}" y="${r1(top+num(a,'y')*k)}" width="${r1(b.w)}" height="${r1(num(a,'height')*k)}" fill="${attr(a,'fill')}"/>`).join('');
  return `<defs><clipPath id="${clip}"><path d="${d}"/></clipPath></defs><g id="slot/surface" clip-path="url(#${clip})"><rect x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(b.h)}" fill="${background}"/>${rules}`
   +`<svg x="${r1(b.x+(b.w-w)/2)}" y="${r1(top)}" width="${r1(w)}" height="${r1(h)}" viewBox="${f.x} ${f.y} ${f.w} ${f.h}">${inner}</svg></g>`;
 });
 return uniqueIds(out.replace(/<rect id="slot\/photo(?:-\d+)?"([^>]*)\/>/g,(_m,a:string)=>photo===null?'':
  `<image href="${escapeXml(photo)}" x="${num(a,'x')}" y="${num(a,'y')}" width="${num(a,'width')}" height="${num(a,'height')}" preserveAspectRatio="xMidYMid meet"/>`));
}
