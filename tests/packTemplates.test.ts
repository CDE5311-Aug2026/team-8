import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fillSurface,composeForm,packColours,NAME_MIN,type SurfaceValues} from '../shared/packTemplates.ts';
import {THEME_STYLE} from '../shared/packOptions.ts';
import {MISSING,PACK_CREAM} from '../shared/packaging.ts';
import {contrastRatio} from '../shared/brandRefined.ts';

const read=(name:string)=>readFileSync(new URL(`../shared/templates/${name}.svg`,import.meta.url),'utf8');
const layouts=['full','stamp','split','type'] as const;
const surfaces=layouts.flatMap(l=>(['band','sticker'] as const).map(s=>({layout:l,kind:s,name:`surface-${l}-${s}`,svg:read(`surface-${l}-${s}`)})));
const sun='<circle cx="11" cy="11" r="3.667"/><path d="M11 1.833V3.667M11 18.333V20.167"/>';
const mei=(over:Partial<SurfaceValues>={}):SurfaceValues=>({farmName:'Delima Orchard',logoFont:'Oleo Script',markSvg:sun,name:'Pomegranate',quantity:'1 fruit',
 line:'Let each fruit ripen on the tree, and pick it only when it is ready.',lineBy:'Mei, Delima Orchard',
 fixed:{quantity:'1 fruit',ingredients:'Pomegranate',allergens:MISSING,origin:'Lim Chu Kang, Singapore'},
 colours:{main:'#2f5d3a',accent:'#8f2926'},fonts:THEME_STYLE['Made with care'].fonts,...over});
// Ids carry a per-call suffix (`__n`), so match the slot name followed by an optional suffix.
const element=(svg:string,id:string)=>svg.match(new RegExp(`<text id="${id}(?:__\\w+)*"([^>]*)>([\\s\\S]*?)</text>`));
const hasId=(svg:string,id:string)=>new RegExp(`id="${id}(?:__\\w+)*"`).test(svg);
const text=(svg:string,id:string)=>[...(element(svg,id)?.[2]??'').matchAll(/<tspan[^>]*>([^<]*)<\/tspan>/g)].map(m=>m[1]).join(' ');
const attr=(attrs:string,name:string)=>attrs.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

for(const s of surfaces)test(`${s.name} is filled with Mei's values`,()=>{
 const r=fillSurface(s.svg,mei());
 assert.ok(r.svg.includes('Delima Orchard'));
 assert.ok(r.svg.includes('Pomegranate'));
 assert.match(text(r.svg,'slot/fixed/origin'),/Lim Chu Kang,\s+Singapore/);
 assert.ok(!/#5A1018/i.test(r.svg),'template main colour is remapped');
 const name=element(r.svg,'slot/name')!;
 assert.equal(attr(name[1],'font-family'),'Young Serif');
 assert.equal(attr(name[1],'font-weight'),'400');
 assert.ok(!r.svg.includes('font-family="Fraunces"'));
 assert.ok(!r.svg.includes('Instrument Sans'),'body text uses the option body font');
 assert.equal(attr(element(r.svg,'slot/logo')![1],'font-family'),'Oleo Script');
 assert.equal(attr(element(r.svg,'label/quantity')![1],'font-family'),'Work Sans');
 assert.equal(text(r.svg,'slot/fixed/quantity'),'1 fruit');
 assert.equal(text(r.svg,'slot/fixed/quantity_2'),'1 fruit');
 if(s.layout!=='type'){
  const line=element(r.svg,'slot/line')!;
  assert.equal(attr(line[1],'font-family'),'Instrument Serif');
  assert.equal(attr(line[1],'font-style'),'italic');
  assert.match(text(r.svg,'slot/line'),/ripen on the tree/);
 }
 assert.ok(r.svg.includes('r="3.667"'),'mark replaced');
 assert.ok(!r.svg.includes('M558.6')&&!r.svg.includes('M131.2'),'old mark gone');
});

test('a missing allergen is shown as a gap, never as "no allergens"',()=>{
 for(const s of surfaces){
  const r=fillSurface(s.svg,mei({fixed:{quantity:'1 fruit',ingredients:'Pomegranate',allergens:'',origin:'Lim Chu Kang, Singapore'}}));
  assert.match(text(r.svg,'slot/fixed/allergens'),/Add before publishing/);
  assert.ok(r.missing.includes('allergens'));
  assert.ok(!/No allergens/i.test(r.svg),s.name);
 }
});
test('a long product name shrinks no further than NAME_MIN, then truncates',()=>{
 const long='Extra large sweet Wonderful pomegranate for the Sunday stall';
 assert.equal(long.length,60);
 for(const s of surfaces){
  const r=fillSurface(s.svg,mei({name:long}));
  const size=Number(attr(element(r.svg,'slot/name')![1],'font-size'));
  assert.ok(size>=NAME_MIN[s.kind],`${s.name} ${size}`);
  assert.ok(r.nameTruncated||text(r.svg,'slot/name')===long);
  if(r.nameTruncated)assert.match(text(r.svg,'slot/name'),/…$/);
 }
 // A short name keeps the template size.
 const short=fillSurface(read('surface-full-band'),mei({name:'Fig'}));
 assert.equal(attr(element(short.svg,'slot/name')![1],'font-size'),'59');
 assert.equal(short.nameTruncated,false);
});
test('the name shrinks to fit the measured box',()=>{
 const r=fillSurface(read('surface-full-sticker'),mei({name:'Pomegranates'}),(t,_f,size)=>t.length*size*.6);
 const size=Number(attr(element(r.svg,'slot/name')![1],'font-size'));
 assert.ok(12*size*.6<=336&&size<50,`${size}`);
});
test('the type sticker writes the name on one line',()=>{
 const r=fillSurface(read('surface-type-sticker'),mei());
 const name=element(r.svg,'slot/name')![2];
 assert.equal((name.match(/<tspan/g)||[]).length,1);
 assert.ok(!name.includes('&#10;')&&!name.includes('Pome-'));
});
test('no line removes the line and its attribution',()=>{
 for(const s of surfaces){
  const r=fillSurface(s.svg,mei({line:null,lineBy:null}));
  assert.ok(!hasId(r.svg,'slot/line'));
  assert.ok(!hasId(r.svg,'slot/line/by'));
 }
});
test('the line re-wraps inside its box',()=>{
 const r=fillSurface(read('surface-full-band'),mei({line:'Let each fruit ripen on the tree, and pick it only when it is ready.'}),(t,_f,size)=>t.length*size*.5);
 const tspans=[...element(r.svg,'slot/line')![2].matchAll(/<tspan x="([^"]+)" y="([^"]+)">([^<]*)<\/tspan>/g)];
 assert.ok(tspans.length>=2&&tspans.length<=3);
 for(const t of tspans)assert.ok(t[3].length*21*.5<=363,t[3]);
 // The band content sits 10px lower than Figma's, below the 22px brand band.
 assert.equal(tspans[0][1],'32');assert.equal(tspans[0][2],'59.56');
 assert.equal(Number(tspans[1][2])-Number(tspans[0][2]),28);
});
test('a long line steps its size down to stay within three lines, and never runs into the attribution',()=>{
 const long='We still pick every fruit by hand when the skin turns deep red, and bring them to the Sunday market ourselves.';
 for(const s of surfaces.filter(x=>x.layout!=='type')){
  const r=fillSurface(s.svg,mei({line:long}),(t,_f,size)=>t.length*size*.5);
  const line=element(r.svg,'slot/line')!,size=Number(attr(line[1],'font-size'));
  const tspans=[...line[2].matchAll(/<tspan x="[^"]+" y="([^"]+)">([^<]*)<\/tspan>/g)];
  assert.ok(tspans.length<=3,`${s.name} ${tspans.length} lines`);
  const box=s.kind==='band'?363:336;
  for(const t of tspans)assert.ok(t[2].length*size*.5<=box,`${s.name} ${t[2]}`);
  if(s.kind==='band'){const by=element(r.svg,'slot/line/by')!;const byY=Number(by[2].match(/y="([^"]+)"/)![1]);assert.ok(Number(tspans.at(-1)![1])<=byY-13-4,`${s.name} clears the attribution`);}
 }
});
test('label values wrap within their column',()=>{
 const r=fillSurface(read('surface-full-sticker'),mei({fixed:{quantity:'1 fruit',ingredients:'Pomegranate seeds, juice and a little peel',allergens:'None',origin:'Lim Chu Kang'}}),(t,_f,size)=>t.length*size*.55);
 const tspans=[...element(r.svg,'slot/fixed/ingredients')![2].matchAll(/<tspan x="40" y="[^"]+">([^<]*)<\/tspan>/g)];
 assert.ok(tspans.length>=2);
 for(const t of tspans)assert.ok(t[1].length*15*.55<=152,t[1]);
});
test('text is XML-escaped',()=>{
 const r=fillSurface(read('surface-full-band'),mei({name:'<script>alert(1)</script>',farmName:'Tom & Jerry'}));
 assert.ok(!r.svg.includes('<script>'));
 assert.ok(r.svg.includes('&lt;script&gt;'));
 assert.ok(r.svg.includes('Tom &amp; Jerry'));
});
// Every text element against the last filled rect (in document order) that contains its first baseline point.
function textPairs(svg:string){
 const rects:{x:number;y:number;w:number;h:number;fill:string}[]=[];const pairs:{id:string;fg:string;bg:string}[]=[];
 for(const m of svg.matchAll(/<rect([^>]*)\/>|<text id="([^"]+)"([^>]*)>([\s\S]*?)<\/text>/g)){
  if(m[1]!==undefined){const a=m[1],fill=attr(a,'fill'),w=Number(attr(a,'width')),h=Number(attr(a,'height'));
   if(fill&&fill!=='none'&&!attr(a,'fill-opacity')&&w>5&&h>5)rects.push({x:Number(attr(a,'x')??0),y:Number(attr(a,'y')??0),w,h,fill});continue;}
  const t=m[4].match(/<tspan x="([^"]+)" y="([^"]+)"/)!;const x=Number(t[1]),y=Number(t[2]);
  const bg=[...rects].reverse().find(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)!;
  pairs.push({id:m[2],fg:attr(m[3],'fill')!,bg:bg.fill});
 }
 return pairs;
}
test('every text and background pair passes 4.5 on all 8 surfaces, grey main included',()=>{
 for(const main of ['#808080','#f4e04d','#9ad1d4','#5a1018','#2f5d3a','#c8c8c8']){
  for(const s of surfaces){
   const pairs=textPairs(fillSurface(s.svg,mei({colours:{main,accent:main}})).svg);
   assert.ok(pairs.length>=10);
   for(const p of pairs)assert.ok(contrastRatio(p.fg,p.bg)>=4.5,`${main} ${s.name} ${p.id} ${p.fg} on ${p.bg}: ${contrastRatio(p.fg,p.bg).toFixed(2)}`);
  }
 }
});
test('cream is the only light colour: no info panel and no pale tint of main on any surface',()=>{
 for(const main of ['#808080','#f4e04d','#9ad1d4','#5a1018','#2f5d3a']){
  const c=packColours({main,accent:main});
  assert.equal(c.light,PACK_CREAM);
  assert.ok(contrastRatio(PACK_CREAM,c.main)>=4.5&&contrastRatio(c.accent,PACK_CREAM)>=4.5,main);
 }
 for(const s of surfaces){
  assert.ok(!/label\/panel/.test(s.svg),`${s.name} has no info panel`);
  assert.ok(!/#F3DCD6|#8F2926|#1D2B1F/i.test(s.svg),`${s.name} uses only main and cream`);
  const out=fillSurface(s.svg,mei()).svg;
  const fills=new Set([...out.matchAll(/<(?:rect|text)\b[^>]*\sfill="(#[0-9a-fA-F]{6})"/g)].map(m=>m[1].toLowerCase()));
  const main=packColours(mei().colours).main;
  for(const f of fills)assert.ok(f===main||f===PACK_CREAM,`${s.name} ${f}`);
 }
});
test('the fixed info sits on the surface in its text colour: label above value',()=>{
 for(const s of surfaces){
  const out=fillSurface(s.svg,mei()).svg;
  for(const key of ['origin','ingredients','allergens']){
   const label=element(out,`label/${key}`)!,value=element(out,`slot/fixed/${key}`)!;
   assert.equal(attr(label[1],'fill'),attr(value[1],'fill'),`${s.name} ${key}`);
   const y=(m:RegExpMatchArray)=>Number(m[2].match(/y="([^"]+)"/)![1]);
   assert.ok(y(label)<y(value),`${s.name} ${key} label above value`);
  }
 }
});
test('the default measure wraps the Mei band line as Figma does',()=>{
 const r=fillSurface(read('surface-full-band'),mei({fonts:THEME_STYLE['Orchard warmth'].fonts}));
 const lines=[...element(r.svg,'slot/line')![2].matchAll(/<tspan[^>]*>([^<]*)<\/tspan>/g)].map(m=>m[1]);
 assert.deepEqual(lines,['“Let each fruit ripen on the tree, and','pick it only when it is ready.”']);
 // Figma's own label wraps are kept too.
 assert.equal(text(r.svg,'slot/fixed/origin'),'Lim Chu Kang, Singapore');
 assert.equal((element(r.svg,'slot/fixed/origin')![2].match(/<tspan/g)||[]).length,2);
});
test('ids are unique per call so several packs can share one page',()=>{
 const ids=(svg:string)=>[...svg.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
 const a=composeForm(read('form-cradle'),'cradle',fillSurface(read('surface-full-band'),mei()).svg,'p.png');
 const b=composeForm(read('form-cradle'),'cradle',fillSurface(read('surface-full-band'),mei()).svg,'p.png');
 const all=[...ids(a),...ids(b)];
 assert.equal(new Set(all).size,all.length);
 for(const svg of [a,b])for(const m of svg.matchAll(/url\(#([^)]+)\)/g))assert.ok(ids(svg).includes(m[1]),`dangling ${m[1]}`);
 const sticker=fillSurface(read('surface-full-sticker'),mei()).svg;
 for(const m of sticker.matchAll(/url\(#([^)]+)\)/g))assert.ok(ids(sticker).includes(m[1]));
});

const forms=['cradle','bag','tray','box'] as const;
for(const form of forms)for(const layout of layouts)test(`composeForm puts the ${layout} surface on the ${form}`,()=>{
 const kind=form==='cradle'||form==='tray'?'band':'sticker';
 const surface=fillSurface(read(`surface-${layout}-${kind}`),mei()).svg;
 const withPhoto=composeForm(read(`form-${form}`),form,surface,'cutout.png');
 assert.ok(withPhoto.includes('Delima Orchard'));
 assert.ok(!withPhoto.includes('fill="#808080"'),'no grey placeholder left');
 if(form==='box')assert.ok(!withPhoto.includes('<image'));
 else assert.ok(withPhoto.includes('<image href="cutout.png"')&&withPhoto.includes('preserveAspectRatio="xMidYMid meet"'));
 if(form==='tray')assert.equal((withPhoto.match(/<image /g)||[]).length,3);
 if(kind==='band')assert.ok(withPhoto.includes('<clipPath')&&withPhoto.includes('viewBox="429 24 422 152"'));
 if(kind==='band'&&layout==='stamp'){
  // the four double-line rules continue across the band ends (drawn across the clip box before the front)
  const before=withPhoto.slice(withPhoto.indexOf('<g id="slot/surface'),withPhoto.indexOf('viewBox="429'));
  assert.equal((before.match(/<rect /g)||[]).length,5);
 }
 const noPhoto=composeForm(read(`form-${form}`),form,surface,null);
 assert.ok(noPhoto.includes('Delima Orchard'));
 assert.ok(!noPhoto.includes('<image'));
 assert.ok(!noPhoto.includes('slot/photo'));
 assert.ok(!hasId(noPhoto,'slot/line')||layout!=='type');
});

test('the pack colour keeps the photo hue and saturation, darkened only until cream text reaches 4.5',()=>{
 const hsl=(hex:string)=>{const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;
  if(!d)return {h:0,s:0,l};const s=d/(1-Math.abs(2*l-1));const h=mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4;return {h:h*60,s,l};};
 for(const photo of ['#b0423f','#2f8f4e','#e0b040','#c8c8c8','#5a1018','#b42a22']){
  const c=packColours({main:photo,accent:photo}),m=hsl(c.main),p=hsl(photo);
  assert.ok(contrastRatio(PACK_CREAM,c.main)>=4.5,photo);
  assert.ok(m.l<=p.l+.005,`${photo} is never lightened`);
  // Bright: a muted photo colour is lifted to the pack floor (.68, the approved pomegranate); a brighter one is kept.
  if(p.s>=.68)assert.ok(Math.abs(m.s-p.s)<=.03,`${photo} saturation kept: ${c.main}`);else assert.ok(m.s>=.66,`${photo} saturation lifted: ${c.main}`);
  if(p.s>=.02){const dh=Math.min(Math.abs(m.h-p.h),360-Math.abs(m.h-p.h));assert.ok(dh<=4,`${photo} hue kept: ${c.main}`);}
  // Only as dark as needed: one step lighter would fail on cream (or it is the photo colour itself).
  if(m.l<p.l-.012)assert.ok(contrastRatio(PACK_CREAM,c.main)<4.8,`${photo} darkened no further than needed: ${c.main}`);
 }
 // Review C3: the demo pomegranate swatch (#b0423f, saturation .47) is lifted to a clear red; it already reads on
 // cream, so it is not darkened. The approved pomegranate red is kept as it is.
 assert.equal(packColours({main:'#b0423f',accent:'#b0423f'}).main,'#c92b26');
 assert.equal(packColours({main:'#b42a22',accent:'#b42a22'}).main,'#b42a22');
});

test('packColours never returns pure black or pure white, whatever the input',()=>{
 for(const main of ['#000000','#ffffff','#010101','#fefefe','#808080']){
  const c=packColours({main,accent:main});
  for(const v of [c.main,c.accent,c.light])assert.ok(v!=='#000000'&&v!=='#ffffff',`${main} gave ${v}`);
 }
});

// ---- Brand band, wordmark and type-system faces (spec 2026-12-02) ----
import {TYPE_SYSTEMS,PATTERN_FILE,brandBandFor,type LookTheme} from '../shared/brandLook.ts';
import {BRAND_PALETTE_LIBRARY} from '../shared/brandPalettes.ts';
const tileOf=(t:LookTheme)=>readFileSync(new URL(`../shared/templates/patterns/${PATTERN_FILE[t]}.svg`,import.meta.url),'utf8');
const facesOf=(t:LookTheme)=>{const s=TYPE_SYSTEMS[t];return {name:s.name.family,nameWeight:s.name.weight,body:s.bodyFace.family,line:s.line.family,faces:{logo:s.logo,name:s.name,line:s.line,body:s.bodyFace}};};
const branded=(t:LookTheme,over:Partial<SurfaceValues>={})=>mei({logoFont:TYPE_SYSTEMS[t].logo.family,markSvg:'',fonts:facesOf(t),brand:brandBandFor(tileOf(t),t,BRAND_PALETTE_LIBRARY[0]),...over});

test('every band and sticker has a 22px brand band slot, filled with the look’s pattern on its main colour',()=>{
 for(const s of surfaces){
  assert.match(s.svg,/<rect id="slot\/brandband" width="(1280|400)" height="22"/,s.name);
  const out=fillSurface(s.svg,branded('Orchard warmth')).svg;
  const band=out.match(/<svg id="slot\/brandband[^"]*" x="0" y="0" width="([\d.]+)" height="22"[\s\S]*?<\/svg>/);
  assert.ok(band,s.name);assert.equal(band![1],s.kind==='band'?'1280':'400');
  assert.ok(band![0].includes('fill="#b42a22"')&&band![0].includes('<pattern'),s.name);
  // Without a brand the slot is simply left out.
  assert.ok(!/slot\/brandband/.test(fillSurface(s.svg,mei()).svg),s.name);
 }
});
test('a wordmark drops the mark and centres the farm name; the display face sets logo and name, the body face the rest',()=>{
 for(const s of surfaces){
  const out=fillSurface(s.svg,branded('Fresh from the farm')).svg;
  assert.ok(!/id="brand\/mark/.test(out),s.name);
  const logo=element(out,'slot/logo')!,name=element(out,'slot/name')!;
  assert.equal(attr(logo[1],'font-family'),'Archivo Variable');assert.equal(attr(name[1],'font-weight'),'850');
  assert.match(attr(name[1],'style')!,/font-stretch: 72%/);
  assert.equal(text(out,'slot/name'),'POMEGRANATE');assert.equal(text(out,'slot/logo'),'DELIMA ORCHARD');
  if(s.layout!=='type')assert.equal(attr(logo[1],'text-anchor'),'middle');
  assert.equal(attr(element(out,'label/origin')![1],'font-family'),'Archivo Variable');
 }
 const orchard=fillSurface(read('surface-full-band'),branded('Orchard warmth')).svg;
 assert.match(attr(element(orchard,'slot/name')![1],'style')!,/(?:'|&apos;)SOFT(?:'|&apos;) 100/);
 assert.equal(attr(element(orchard,'slot/line')![1],'font-style'),'italic');
 assert.equal(attr(element(orchard,'slot/fixed/origin')![1],'font-family'),'Instrument Sans');
 const care=fillSurface(read('surface-stamp-band'),branded('Made with care')).svg;
 assert.equal(attr(element(care,'slot/logo')![1],'font-family'),'Caprasimo');assert.equal(attr(element(care,'slot/line')![1],'font-family'),'Hanken Grotesk');
});
test('on a curved form the brand band follows the top edge at a readable height, with its own ids',()=>{
 const ids=(svg:string)=>[...svg.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
 const out=composeForm(read('form-cradle'),'cradle',fillSurface(read('surface-full-band'),branded('Orchard warmth')).svg,'p.png');
 // Review C2: a 24-unit strip that follows the cradle's curved top (was 22×0.66 ≈ 14 units, half hidden by the curve).
 const strip=out.match(/<path d="(M222 540C[^"]+)" fill="url\(#formband-cradle[^)]*\)"\/>/);assert.ok(strip,'curved band strip');
 assert.match(strip![1],/L578 564C/);
 const tileH=Number(out.match(/<pattern id="formband-cradle[^"]*"[^>]*\sheight="([\d.]+)"/)![1]);assert.ok(Math.abs(tileH-66*24/22)<.01);
 const all=ids(out);assert.equal(new Set(all).size,all.length);
 for(const m of out.matchAll(/url\(#([^)]+)\)/g))assert.ok(all.includes(m[1]),`dangling ${m[1]}`);
});

test('review I3: on the cradle the three options read as three different packs',()=>{
 const pack=(layout:string)=>composeForm(read('form-cradle'),'cradle',fillSurface(read(`surface-${layout}-band`),branded('Orchard warmth')).svg,'p.png');
 const ground=(svg:string)=>svg.match(/<g id="slot\/surface[^"]*" clip-path="[^"]+"><rect [^>]*fill="(#[0-9a-fA-F]{6})"/)![1].toLowerCase();
 // The front segment's own colour: the name column of the band (x 427–853), which is what faces the shopper.
 const front=(layout:string)=>{const svg=read(`surface-${layout}-band`);const light=svg.match(/<rect id="fill\/light" x="427"[^>]*fill="(#[0-9A-F]{6})"/);return light?light[1].toLowerCase():svg.match(/<rect width="1280" height="180" fill="(#[0-9A-F]{6})"/)![1].toLowerCase();};
 // Full colour: the whole sleeve in the pack colour. Stamp label: a cream sleeve with double rules.
 // Split block: a cream panel on the front between the pack colour on both sides.
 const full=pack('full'),stamp=pack('stamp'),split=pack('split');
 assert.notEqual(ground(full),'#fbf6ea');assert.equal(front('full'),'#5a1018');
 assert.equal(ground(stamp),'#fbf6ea');assert.match(stamp,/fill="#[0-9a-f]{6}"\/><rect x="222"/i);
 assert.notEqual(ground(split),'#fbf6ea');assert.equal(front('split'),'#fbf6ea');
 // On the cream panel the farm name, product name and quantity are in the pack colour.
 const flat=fillSurface(read('surface-split-band'),branded('Orchard warmth')).svg;
 for(const id of ['slot/logo','slot/name','slot/fixed/quantity'])assert.notEqual(attr(element(flat,id)![1],'fill')!.toLowerCase(),'#fbf6ea',id);
});

test('fix round 2: every rule and hairline is solid, main on cream or cream on main, never a see-through main',()=>{
 for(const layout of layouts)for(const kind of ['band','sticker']){
  const raw=read(`surface-${layout}-${kind}`);
  for(const m of raw.matchAll(/<rect id="art\/rule[^"]*"([^>]*)\/>/g))assert.ok(!/opacity/.test(m[1]),`${layout}-${kind}: ${m[0]}`);
  const svg=fillSurface(raw,branded('Orchard warmth')).svg;
  for(const m of svg.matchAll(/<rect id="art\/rule[^"]*"([^>]*)\/>/g))assert.ok(!/opacity/.test(m[1]),`${layout}-${kind} filled`);
  const form=composeForm(read(kind==='band'?'form-cradle':'form-bag'),kind==='band'?'cradle':'bag',svg,'p.png');
  assert.ok(!/<rect x="[\d.]+" y="[\d.]+" width="[\d.]+" height="[\d.]+" fill="#[0-9a-fA-F]{6}" fill-opacity/.test(form),`${layout}-${kind} on its form`);
 }
});
