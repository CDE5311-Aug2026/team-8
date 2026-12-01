import {liftSaturation,mainColour,type Swatch} from './packColour.ts';
import {validFarmLine} from './farmLine.ts';
import {contrastRatio,brandPalettes} from './brandRefined.ts';
import {growingPractices,type GrowingPractice} from './farmCredentials.ts';
import {escapeXml,wrapWords} from './svgText.ts';
import type {ProductDraft} from './productFlow.ts';
import type {FarmerProfile} from './branding.ts';

export type PackLayout='land'|'product';
export type PackImage='photo'|'plain';
export type PackDesign={layout:PackLayout;image:PackImage;line:string|null};
export type PackShape='carton'|'jar';
export type PackInputs={product:ProductDraft;profile:FarmerProfile;brandColour:string;logoFont:string;farmPalette:Swatch[];productPalette:Swatch[];cutout:string|null;design:PackDesign};
export type PackSpec={shape:PackShape;layout:PackLayout;colours:{main:string;signature:string;ink:string;bands:string[]};fixed:{label:string;value:string;missing:boolean}[];farm:{name:string;logoFont:string;line:string|null;practices:string[];image:string|null}};

export const PACK_CREAM='#fbf6ea',PACK_DARK='#1d2b1f';
export const MIN_TEXT=22; // smallest font-size in SVG units at 960 wide
export const WRAP_WIDTH={land:620,product:840} as const; // fixed-zone text box per layout
export const MISSING='Add before publishing',NOT_APPLICABLE='Not applicable';
const MIN_CONTRAST=4.5,CHAR=.58,SANS='Bricolage Grotesque, sans-serif';

export const packShapeFor=(category:string):PackShape=>['fruit','vegetables'].includes(category.trim().toLowerCase())?'carton':'jar';

// Colour helpers (local, so no pure #ffffff/#000000 can leak in).
type Rgb=[number,number,number];
const isHex=(v:string)=>/^#[0-9a-f]{6}$/i.test(v);
const rgb=(hex:string):Rgb=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)) as Rgb;
const hex=(c:Rgb)=>'#'+c.map(v=>Math.round(Math.min(255,Math.max(0,v))).toString(16).padStart(2,'0')).join('');
const mix=(a:string,b:string,t:number)=>{const x=rgb(a),y=rgb(b);return hex([0,1,2].map(i=>x[i]+(y[i]-x[i])*t) as Rgb);};
const avoidPure=(c:string)=>{const v=c.toLowerCase();return v==='#ffffff'?PACK_CREAM:v==='#000000'?PACK_DARK:v;};
const hsl=(c:string)=>{
 const [r,g,b]=rgb(c).map(v=>v/255),mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;
 if(!d)return{h:0,s:0,l};
 return{h:(mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4)*60,s:d/(1-Math.abs(2*l-1)),l};
};
const fromHsl=(h0:number,s:number,l:number)=>{
 const h=(h0%360+360)%360,k=(1-Math.abs(2*l-1))*s,x=k*(1-Math.abs((h/60)%2-1)),m=l-k/2;
 const [p,q,u]=[[k,x,0],[x,k,0],[0,k,x],[0,x,k],[x,0,k],[k,0,x]][Math.floor(h/60)%6];
 return hex([(p+m)*255,(q+m)*255,(u+m)*255]);
};
const rotateHue=(c:string,deg:number)=>{const {h,s,l}=hsl(c);return s?fromHsl(h+deg,s,l):c;};
export const BAND_HUE_GAP=20; // bands never repeat a hue as a lighter/darker copy
const hueGap=(a:string,b:string)=>{const d=Math.abs(hsl(a).h-hsl(b).h)%360;return Math.min(d,360-d);};

// Ink for text on `bg`: the preferred colour if it already reads, else off-black or off-white.
// If neither reaches 4.5:1, the background itself is nudged lighter or darker until one does.
export function readableOn(bg:string,preferred?:string):{bg:string;ink:string}{
 let b=avoidPure(bg);
 for(let i=0;i<=40;i++){
  if(preferred&&contrastRatio(preferred,b)>=MIN_CONTRAST)return{bg:b,ink:preferred};
  const dark=contrastRatio(PACK_DARK,b),light=contrastRatio(PACK_CREAM,b);
  if(dark>=MIN_CONTRAST||light>=MIN_CONTRAST)return{bg:b,ink:dark>=light?PACK_DARK:PACK_CREAM};
  b=mix(b,dark>=light?PACK_CREAM:PACK_DARK,.06);
 }
 return{bg:PACK_DARK,ink:PACK_CREAM};
}
// Brand colour at the saturation floor, with only its lightness lowered (same hue and saturation) until it reads on cream.
function signatureOf(brand:string){
 const {h,s:sat,l}=hsl(liftSaturation(isHex(brand)?brand:brandPalettes[0].main));
 let ll=l,out=fromHsl(h,sat,ll);
 for(let k=0;k<80&&contrastRatio(out,PACK_CREAM)<MIN_CONTRAST&&ll>.06;k++){ll-=.01;out=fromHsl(h,sat,ll);}
 return out;
}
function bandColours(source:Swatch[],main:string,signature:string){
 const out:string[]=[],add=(c:string)=>{if(out.every(o=>hueGap(o,c)>=BAND_HUE_GAP))out.push(c);};
 [...source].sort((a,b)=>b.share-a.share).filter(w=>isHex(w.hex)).forEach(w=>add(liftSaturation(w.hex)));
 if(out.length<4)add(main);
 if(out.length<4)add(liftSaturation(signature));
 // Still short: analogous hue steps of the colours already there (no light/dark copies of one hue).
 for(let k=0;out.length<4&&k<24;k++)add(rotateHue(out[k%out.length],37*(k+1)));
 return out.slice(0,5);
}
const safeImage=(src:string)=>/^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(src)||/^\/(?!.*\.\.)[\w./-]+\.(png|webp|jpe?g)$/.test(src);

export function resolvePackaging(i:PackInputs):PackSpec{
 const signature=signatureOf(i.brandColour);
 const {bg:main,ink}=readableOn(mainColour(i.productPalette,isHex(i.brandColour)?i.brandColour:signature));
 const rows:[string,string][]=[['Product',i.product.name],['Quantity',i.product.quantity],['Ingredients',i.product.ingredientsNotApplicable===true?NOT_APPLICABLE:i.product.ingredients],['Allergens',i.product.allergens],['Origin',i.profile.location]];
 const line=i.design.line!==null&&validFarmLine(i.profile,i.design.line)?i.design.line:null;
 const practices=(i.profile.growingPractices??[]).filter((p:GrowingPractice)=>growingPractices.includes(p)).slice(0,3);
 return{
  shape:packShapeFor(i.product.category),layout:i.design.layout,
  colours:{main,signature,ink,bands:bandColours(i.farmPalette.length?i.farmPalette:i.productPalette,main,signature)},
  fixed:rows.map(([label,v])=>{const value=(v??'').trim();return value?{label,value,missing:false}:{label,value:MISSING,missing:true};}),
  farm:{name:i.profile.farmName,logoFont:i.logoFont,line,practices,image:i.design.image==='photo'&&i.cutout&&safeImage(i.cutout)?i.cutout:null},
 };
}

// ---- Renderer -------------------------------------------------------------
// One width estimate for wrapping, pill sizing and the tests: CHAR em per character.
export const textWidth=(value:string,size:number)=>value.length*size*CHAR;
const chars=(width:number,size:number)=>Math.max(4,Math.floor(width/(size*CHAR)));
const n=(v:number)=>Math.round(v*10)/10;
type TextOpts={x:number;y:number;size:number;lh:number;fill:string;bg:string;lines:string[];family?:string;weight?:number;anchor?:'start'|'middle';extra?:string};
function text(o:TextOpts){
 const family=o.family??SANS;
 return `<text font-family="${escapeXml(family)}" font-size="${o.size}"${o.weight?` font-weight="${o.weight}"`:''} fill="${o.fill}" data-bg="${o.bg}"${o.anchor==='middle'?' text-anchor="middle"':''}${o.extra??''}>${o.lines.map((l,k)=>`<tspan x="${n(o.x)}" y="${n(o.y+k*o.lh)}">${escapeXml(l)}</tspan>`).join('')}</text>`;
}
// Block height for `count` lines whose first baseline sits `size*.9` below the block top.
const blockH=(count:number,size:number,lh:number)=>size*.9+(count-1)*lh+size*.3;
type Pill={w:number;h:number;draw:(x:number,y:number)=>string};
function pill(label:string,size:number,maxW:number,fill:string,ink:string):Pill{
 const pad=size*.9,lh=size*1.3,lines=wrapWords(label,chars(maxW-2*pad,size)),w=Math.min(maxW,Math.max(...lines.map(l=>textWidth(l,size)))+2*pad),h=blockH(lines.length,size,lh)+size*.8;
 return{w,h,draw:(x,y)=>`<g data-pill="1"><rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(Math.min(h/2,size*1.2))}" fill="${fill}"/>`+text({x:x+pad,y:y+size*.4+size*.9,size,lh,fill:ink,bg:fill,lines,weight:600})+'</g>'};
}
// Flow pills into rows inside [x0, x0+width]; returns svg and the height used.
function flow(pills:Pill[],x0:number,width:number,y0:number,align:'start'|'middle',gap=14){
 const rows:Pill[][]=[];let row:Pill[]=[],used=0;
 for(const p of pills){if(row.length&&used+gap+p.w>width){rows.push(row);row=[];used=0;}used+=(row.length?gap:0)+p.w;row.push(p);}
 if(row.length)rows.push(row);
 let y=y0,svg='';
 for(const r of rows){
  const total=r.reduce((a,p)=>a+p.w,0)+gap*(r.length-1),h=Math.max(...r.map(p=>p.h));
  let x=align==='middle'?x0+(width-total)/2:x0;
  for(const p of r){svg+=p.draw(x,y);x+=p.w+gap;}
  y+=h+gap;
 }
 return{svg,h:rows.length?y-y0-gap:0};
}
// Deterministic PRNG seeded from the product name, so a product always draws the same bands.
function seeded(seed:string){
 let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);
 return()=>{h=Math.imul(h^(h>>>15),h|1);h^=h+Math.imul(h^(h>>>7),h|61);return((h^(h>>>14))>>>0)/4294967296;};
}
function bandPaths(colours:string[],height:number,seed:string){
 const r=seeded(seed||'farmily'),count=colours.length,step=960/count;
 return colours.map((c,k)=>{
  if(!k)return `<path data-band="0" d="M0 0H960V${height}H0Z" fill="${c}"/>`;
  const amp=step*.32,pts=[0,1,2,3].map(j=>[k*step+(r()*2-1)*amp,height*j/3]);
  let d=`M${n(pts[0][0])} 0`;
  for(let j=0;j<3;j++){const a=pts[j],b=pts[j+1],t=height/6;d+=`C${n(a[0])} ${n(a[1]+t)} ${n(b[0])} ${n(b[1]-t)} ${n(b[0])} ${n(b[1])}`;}
  return `<path data-band="${k}" d="${d}H960V0Z" fill="${c}"/>`;
 }).join('');
}
const baseHeight=(shape:PackShape)=>shape==='carton'?1200:1040;
const rowLines=(spec:PackSpec,width:number,size:number)=>spec.fixed.map(r=>({r,lines:wrapWords(`${r.label}: ${r.value}`,chars(width,size))}));
const svgOpen=(spec:PackSpec,h:number)=>`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="${n(h)}" viewBox="0 0 960 ${n(h)}" data-layout="${spec.layout}" data-shape="${spec.shape}">`;

function renderLand(spec:PackSpec){
 const {signature,bands}=spec.colours,cream=PACK_CREAM,dark=readableOn(cream).ink;
 const bx=130,bw=700,tw=WRAP_WIDTH.land,tx=480-tw/2,tip=70,pad=24,rowSize=24,rowLh=32;
 const farmSize=40,farm=wrapWords(spec.farm.name,chars(tw,farmSize));
 let nameSize=52,name=wrapWords(spec.fixed[0].value,chars(tw,nameSize));
 if(name.length>3){nameSize=36;name=wrapWords(spec.fixed[0].value,chars(tw,nameSize));}
 const rows=rowLines(spec,tw,rowSize);
 const farmH=blockH(farm.length,farmSize,farmSize*1.15),nameH=blockH(name.length,nameSize,nameSize*1.05);
 const rowsH=rows.reduce((a,{lines})=>a+blockH(lines.length,rowSize,rowLh)+6,0);
 const contentH=farmH+18+nameH+26+rowsH,badgeH=2*tip+2*pad+contentH;
 const pills=[...(spec.farm.line?[pill(spec.farm.line,24,840,cream,signature)]:[])];
 const marks=spec.farm.practices.map(p=>pill(p,MIN_TEXT,840,cream,signature));
 const lineFlow=flow(pills,60,840,0,'middle'),markFlow=flow(marks,60,840,0,'middle');
 const zoneH=(lineFlow.h?lineFlow.h+20:0)+markFlow.h;
 const height=Math.max(baseHeight(spec.shape),100+badgeH+(zoneH?48+zoneH:0)+100);
 const top=(height-(badgeH+(zoneH?48+zoneH:0)))/2,bot=top+badgeH;
 let y=top+tip+pad,body='';
 body+=text({x:480,y:y+farmSize*.9,size:farmSize,lh:farmSize*1.15,fill:signature,bg:cream,lines:farm,family:`${spec.farm.logoFont}, serif`,anchor:'middle'});y+=farmH+18;
 body+=text({x:480,y:y+nameSize*.9,size:nameSize,lh:nameSize*1.05,fill:dark,bg:cream,lines:name,weight:800,anchor:'middle',extra:spec.fixed[0].missing?' font-style="italic" data-missing="true"':''});y+=nameH+26;
 for(const {r,lines} of rows){body+=text({x:480,y:y+rowSize*.9,size:rowSize,lh:rowLh,fill:dark,bg:cream,lines,anchor:'middle',extra:r.missing?' font-style="italic" data-missing="true"':''});y+=blockH(lines.length,rowSize,rowLh)+6;}
 const hex=`M480 ${n(top)}L${bx+bw} ${n(top+tip)}V${n(bot-tip)}L480 ${n(bot)}L${bx} ${n(bot-tip)}V${n(top+tip)}Z`;
 const below=bot+48,farmZone=lineFlow.h?`<g transform="translate(0 ${n(below)})">${lineFlow.svg}</g>`:'';
 const marksSvg=markFlow.h?`<g transform="translate(0 ${n(below+(lineFlow.h?lineFlow.h+20:0))})">${markFlow.svg}</g>`:'';
 return svgOpen(spec,height)+bandPaths(bands,height,spec.fixed[0].value)+`<g id="badge" data-x="${tx}" data-w="${tw}"><path d="${hex}" fill="${cream}"/>${body}</g>`+farmZone+marksSvg+'</svg>';
}

function renderProduct(spec:PackSpec){
 const {main,ink,signature}=spec.colours,cream=PACK_CREAM,dark=readableOn(cream).ink,tw=WRAP_WIDTH.product,tx=60,img=spec.farm.image;
 const farmSize=44,farm=wrapWords(spec.farm.name,chars(img?440:tw,farmSize));
 let y=60,body='';
 body+=text({x:tx,y:y+farmSize*.9,size:farmSize,lh:farmSize*1.15,fill:ink,bg:main,lines:farm,family:`${spec.farm.logoFont}, serif`});
 y+=blockH(farm.length,farmSize,farmSize*1.15);
 y=Math.max(y+40,img?470:260);
 let nameSize=112,name=wrapWords(spec.fixed[0].value,chars(tw,nameSize));
 if(name.length>3){nameSize=64;name=wrapWords(spec.fixed[0].value,chars(tw,nameSize));}
 body+=text({x:tx,y:y+nameSize*.9,size:nameSize,lh:nameSize*.98,fill:ink,bg:main,lines:name,weight:800,extra:spec.fixed[0].missing?' font-style="italic" data-missing="true"':''});
 y+=blockH(name.length,nameSize,nameSize*.98)+32;
 if(spec.farm.line){const f=flow([pill(spec.farm.line,24,tw,cream,signature)],tx,tw,y,'start');body+=f.svg;y+=f.h+20;}
 if(spec.farm.practices.length){const f=flow(spec.farm.practices.map(p=>pill(p,MIN_TEXT,tw,cream,signature)),tx,tw,y,'start');body+=f.svg;y+=f.h;}
 const rowSize=24,rowLh=32,rows=rowLines(spec,tw,rowSize);
 const stripH=40+rows.reduce((a,{lines})=>a+blockH(lines.length,rowSize,rowLh)+8,0)+32;
 const fieldH=Math.max(y+60,baseHeight(spec.shape)-stripH),height=fieldH+stripH;
 let sy=fieldH+40,strip='';
 for(const {r,lines} of rows){strip+=text({x:tx,y:sy+rowSize*.9,size:rowSize,lh:rowLh,fill:dark,bg:cream,lines,weight:r.label==='Product'?700:undefined,extra:r.missing?' font-style="italic" data-missing="true"':''});sy+=blockH(lines.length,rowSize,rowLh)+8;}
 const photo=img?`<image href="${escapeXml(img)}" x="520" y="40" width="400" height="400" preserveAspectRatio="xMidYMid meet"/>`:'';
 return svgOpen(spec,height)+`<rect width="960" height="${n(fieldH)}" fill="${main}"/>`+photo+body+`<g id="strip" data-x="${tx}" data-w="${tw}"><rect y="${n(fieldH)}" width="960" height="${n(stripH)}" fill="${cream}"/>${strip}</g></svg>`;
}

export const renderPackagingSvg=(spec:PackSpec)=>spec.layout==='land'?renderLand(spec):renderProduct(spec);
