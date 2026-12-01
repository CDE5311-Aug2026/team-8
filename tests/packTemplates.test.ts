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
 const r=fillSurface(read('surface-full-band'),mei({line:'Let each fruit ripen on the tree, and pick it only when it is ready, then carry it to the market by hand.'}),(t,_f,size)=>t.length*size*.5);
 const tspans=[...element(r.svg,'slot/line')![2].matchAll(/<tspan x="([^"]+)" y="([^"]+)">([^<]*)<\/tspan>/g)];
 assert.ok(tspans.length>=3);
 for(const t of tspans)assert.ok(t[3].length*21*.5<=363,t[3]);
 assert.equal(tspans[0][1],'32');assert.equal(tspans[0][2],'49.56');
 assert.equal(Number(tspans[1][2])-Number(tspans[0][2]),28);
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
test('light is derived from main: a pale tint of the same colour, only ever lightened toward cream',()=>{
 const cream='#fbf6ea';
 for(const main of ['#808080','#f4e04d','#9ad1d4','#5a1018','#2f5d3a']){
  const c=packColours({main,accent:main});
  assert.ok(contrastRatio(c.main,c.light)>=4.5,`${main}`);
  assert.ok(contrastRatio(cream,c.main)>=4.5&&contrastRatio(c.accent,cream)>=4.5);
  assert.notEqual(c.light,c.main);
  // Main mixed toward cream: each channel lies between main and cream.
  const ch=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  ch(c.light).forEach((v,i)=>{const lo=Math.min(ch(c.main)[i],ch(cream)[i]),hi=Math.max(ch(c.main)[i],ch(cream)[i]);assert.ok(v>=lo-1&&v<=hi+1,`${main} channel ${i}`);});
 }
 // Starts 85% toward cream: for the template main this lands near Figma's #F3DCD6.
 const maroon=packColours({main:'#5a1018',accent:'#8f2926'}).light;
 const ch2=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
 ch2(maroon).forEach((v,i)=>assert.ok(Math.abs(v-ch2('#f3dcd6')[i])<=16,`${maroon} channel ${i}`));
 assert.ok(contrastRatio('#5a1018',maroon)>=4.5);
 // Never darker than the 85% start: every light is at least as close to cream as main mixed 85%.
 for(const main of ['#808080','#f4e04d','#9ad1d4','#5a1018','#2f5d3a']){const c=packColours({main,accent:main});
  const lum=(h:string)=>ch2(h).reduce((a,b)=>a+b,0);const start=ch2(c.main).map((v,i)=>v+(ch2('#fbf6ea')[i]-v)*.85);
  assert.ok(lum(c.light)>=start.reduce((a,b)=>a+b,0)-3,`${main} ${c.light}`);}
 // A grey main darkened only just past 4.5 on cream still gets a passing light (cream itself if need be).
 const grey=packColours({main:'#808080',accent:'#808080'});
 assert.ok(contrastRatio(grey.main,grey.light)>=4.5,grey.light);
 // A colour that already passes is kept, and green no longer gets the template's pink.
 assert.equal(packColours({main:'#5a1018',accent:'#8f2926'}).main,'#5a1018');
 const split=fillSurface(read('surface-split-band'),mei()).svg.toLowerCase();
 assert.ok(!split.includes('#f3dcd6'));
 assert.ok(split.includes(`fill="${packColours({main:'#2f5d3a',accent:'#8f2926'}).light}"`));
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
 if(kind==='band')assert.ok(withPhoto.includes('<clipPath')&&withPhoto.includes('viewBox="429 0 422 180"'));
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

test('spec F: the pack colour is the photo colour darkened to a design target, keeping its hue',()=>{
 const hsl=(hex:string)=>{const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;
  if(!d)return {h:0,s:0,l};const s=d/(1-Math.abs(2*l-1));const h=mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4;return {h:h*60,s,l};};
 for(const photo of ['#b0423f','#2f8f4e','#e0b040','#c8c8c8','#5a1018']){
  const c=packColours({main:photo,accent:photo}),m=hsl(c.main),a=hsl(c.accent),p=hsl(photo);
  assert.ok(m.l<=.225,`${photo} main ${c.main} L ${m.l}`);
  assert.ok(a.l<=.365,`${photo} accent ${c.accent} L ${a.l}`);
  assert.ok(m.s>=.44&&a.s>=.44,`${photo} saturation floor`);
  if(p.s>=.02){const dh=Math.min(Math.abs(m.h-p.h),360-Math.abs(m.h-p.h));assert.ok(dh<=4,`${photo} hue kept: ${c.main}`);}
  assert.ok(contrastRatio(PACK_CREAM,c.main)>=4.5&&contrastRatio(c.accent,PACK_CREAM)>=4.5&&contrastRatio(c.main,c.light)>=4.5,photo);
 }
 // The live photo colour of the demo pomegranate is far darker on the pack than in the photo.
 assert.ok(contrastRatio(PACK_CREAM,packColours({main:'#b0423f',accent:'#b0423f'}).main)>=10);
});

test('packColours never returns pure black or pure white, whatever the input',()=>{
 for(const main of ['#000000','#ffffff','#010101','#fefefe','#808080']){
  const c=packColours({main,accent:main});
  for(const v of [c.main,c.accent,c.light])assert.ok(v!=='#000000'&&v!=='#ffffff',`${main} gave ${v}`);
 }
});
