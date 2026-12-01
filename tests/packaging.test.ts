import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolvePackaging,renderPackagingSvg,packShapeFor,MIN_TEXT,PACK_CREAM,textWidth,type PackInputs,type PackLayout} from '../shared/packaging.ts';
import {contrastRatio,brandPalettes} from '../shared/brandRefined.ts';
import {sampleProfile} from '../shared/branding.ts';
import {showcaseProductInfo} from '../shared/showcaseProduct.ts';
import type {ProductDraft} from '../shared/productFlow.ts';
const product:ProductDraft={...showcaseProductInfo,photo:'',price:'5.00',story:'',live:false};
const line='Care for the soil, grow with the seasons, and keep good food close to home.';
const cutout='data:image/png;base64,iVBORw0KGgo=';
const base=(layout:PackLayout,over:Partial<PackInputs>={}):PackInputs=>({product,profile:{...sampleProfile,growingPractices:['Natural methods','Fresh and seasonal','Low waste','Organic']},brandColour:'#3f5a3c',logoFont:'Courgette',
 farmPalette:[{hex:'#c9a227',share:.4},{hex:'#3f5a3c',share:.3},{hex:'#d0643a',share:.2},{hex:'#6a8f3a',share:.1}],
 productPalette:[{hex:'#8d263c',share:.6},{hex:'#f2e6d8',share:.4}],cutout,design:{layout,image:'photo',line},...over});
const svgFor=(layout:PackLayout,over:Partial<PackInputs>={})=>renderPackagingSvg(resolvePackaging(base(layout,over)));
const attr=(attrs:string,name:string)=>attrs.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
const texts=(svg:string)=>[...svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)].map(m=>({attrs:m[1],inner:m[2]}));
const tspans=(inner:string)=>[...inner.matchAll(/<tspan\b([^>]*)>([^<]*)<\/tspan>/g)].map(m=>({attrs:m[1],text:m[2]}));
const plain=(svg:string)=>svg.replace(/<\/tspan>/g,' ').replace(/<[^>]+>/g,'').replace(/\s+/g,' ');
const zone=(svg:string,id:string)=>{const m=svg.match(new RegExp(`<g id="${id}"([^>]*)>([\\s\\S]*?)</g>`));assert.ok(m,`no ${id} group`);return{x:Number(attr(m[1],'data-x')),w:Number(attr(m[1],'data-w')),body:m[2]};};
const layouts:PackLayout[]=['land','product'];

test('shape follows category',()=>{
 assert.equal(packShapeFor('Fruit'),'carton');assert.equal(packShapeFor('Vegetables'),'carton');
 assert.equal(packShapeFor('Honey'),'jar');assert.equal(packShapeFor('Sauces'),'jar');
});
test('fixed rows in order with origin from the profile',()=>{
 const s=resolvePackaging(base('land'));
 assert.deepEqual(s.fixed.map(r=>r.label),['Product','Quantity','Ingredients','Allergens','Origin']);
 assert.equal(s.fixed[4].value,'Singapore');assert.equal(s.fixed[4].missing,false);
 assert.equal(s.fixed[0].value,'Pomegranate');
});
test('every fixed row label appears in both layouts',()=>{
 for(const l of layouts){const t=plain(svgFor(l));for(const label of ['Product','Quantity','Ingredients','Allergens','Origin'])assert.ok(t.includes(`${label}: `),`${l} ${label}`);}
});
test('missing allergens ask the farmer, never claim none',()=>{
 for(const l of layouts){
  const s=resolvePackaging(base(l,{product:{...product,allergens:''}}));
  assert.deepEqual(s.fixed[3],{label:'Allergens',value:'Add before publishing',missing:true});
  const t=plain(renderPackagingSvg(s));
  assert.ok(t.includes('Allergens: Add before publishing'));assert.ok(!/no allergens/i.test(t));
 }
});
// Background of each text, read from the shape it is drawn inside (not from data-bg).
const placed=(svg:string)=>{
 const out:{fill:string;bg:string;where:string;y:number}[]=[];
 const add=(body:string,bg:string,where:string)=>{for(const t of texts(body))out.push({fill:attr(t.attrs,'fill')!,bg,where,y:Math.max(...tspans(t.inner).map(sp=>Number(attr(sp.attrs,'y'))))});};
 let rest=svg.replace(/<g data-pill="1">(<rect[^>]*>)([\s\S]*?)<\/g>/g,(_,rect,body)=>{add(body,attr(rect,'fill')!,'pill');return'';});
 rest=rest.replace(/<g id="badge"[^>]*>(<path[^>]*>)([\s\S]*?)<\/g>/,(_,shape,body)=>{add(body,attr(shape,'fill')!,'badge');return'';});
 rest=rest.replace(/<g id="strip"[^>]*>(<rect[^>]*>)([\s\S]*?)<\/g>/,(_,rect,body)=>{add(body,attr(rect,'fill')!,'strip');return'';});
 const field=rest.match(/<rect width="960" height="([\d.]+)" fill="([^"]+)"\/>/);
 for(const t of texts(rest)){assert.ok(field,'free text outside any shape');add(`<text${t.attrs}>${t.inner}</text>`,field![2],'field');}
 for(const o of out)if(o.where==='field')assert.ok(o.y<Number(field![1]),'field text below the field');
 return out;
};
test('every text reads at 4.5:1 or more against the shape it sits on',()=>{
 const productColours=['#8d263c','#2f8f6f','#7f7f7f','#d9a93a','#3a7bd5','#e05a8a'];
 for(const p of brandPalettes)for(const pc of productColours)for(const l of layouts){
  const s=resolvePackaging(base(l,{brandColour:p.main,productPalette:[{hex:pc,share:1}]}));
  assert.ok(contrastRatio(s.colours.ink,s.colours.main)>=4.5,`ink ${p.id} ${pc} ${l}`);
  assert.ok(contrastRatio(s.colours.signature,PACK_CREAM)>=4.5,`signature ${p.id}`);
  const svg=renderPackagingSvg(s),all=placed(svg);
  assert.equal(all.length,texts(svg).length);assert.ok(all.length>=6);
  if(l==='land')assert.ok(all.every(t=>t.where!=='field'));
  for(const t of all)assert.ok(contrastRatio(t.fill,t.bg)>=4.5,`${p.id} ${pc} ${l} ${t.where}: ${t.fill} on ${t.bg}`);
 }
});
const hsl=(c:string)=>{const [r,g,b]=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255),mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;return d?{h:(mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4)*60,s:d/(1-Math.abs(2*l-1))}:{h:0,s:0};};
test('signature keeps the brand hue and the saturation floor',()=>{
 for(const brand of ['#c8243a','#f7d24a','#3d3a36','#3f5a3c']){
  const sig=resolvePackaging(base('land',{brandColour:brand})).colours.signature,d=Math.abs(hsl(sig).h-hsl(brand).h)%360;
  assert.ok(Math.min(d,360-d)<=10,`${brand} -> ${sig}`);assert.ok(hsl(sig).s>=.45,`${brand} -> ${sig} s=${hsl(sig).s}`);
  assert.ok(contrastRatio(sig,PACK_CREAM)>=4.5);
 }
});
test('every pill holds its text',()=>{
 const p={...sampleProfile,growingPractices:['Biodiversity friendly','Community focused','Fresh and seasonal'] as PackInputs['profile']['growingPractices']};
 for(const l of layouts){
  const pills=[...svgFor(l,{profile:p}).matchAll(/<g data-pill="1">(<rect[^>]*>)([\s\S]*?)<\/g>/g)];
  assert.equal(pills.length,4);
  for(const [,rect,body] of pills){
   const x=Number(attr(rect,'x')),w=Number(attr(rect,'width'));
   for(const t of texts(body)){const size=Number(attr(t.attrs,'font-size'));for(const sp of tspans(t.inner)){
    const sx=Number(attr(sp.attrs,'x'));assert.ok(sx>=x&&sx+textWidth(sp.text,size)<=x+w+.5,`${l}: "${sp.text}" outside pill`);
   }}
  }
 }
});
test('ingredients not applicable reads as such, not as missing',()=>{
 const s=resolvePackaging(base('product',{product:{...product,ingredients:'',ingredientsNotApplicable:true}}));
 assert.deepEqual(s.fixed[2],{label:'Ingredients',value:'Not applicable',missing:false});
 for(const l of layouts)assert.ok(plain(svgFor(l,{product:{...product,ingredients:'',ingredientsNotApplicable:true}})).includes('Ingredients: Not applicable'));
 assert.equal(resolvePackaging(base('land',{product:{...product,ingredients:''}})).fixed[2].missing,true);
});
test('a missing product name is marked in the hero too',()=>{
 for(const l of layouts){
  const svg=svgFor(l,{product:{...product,name:''}});
  const hero=texts(svg).filter(t=>attr(t.attrs,'font-weight')==='800');
  assert.ok(hero.length===1&&hero[0].attrs.includes('data-missing="true"')&&hero[0].attrs.includes('font-style="italic"'));
  assert.ok(!svg.includes('font-stretch'));
 }
});
test('no pure white or black anywhere',()=>{
 for(const l of layouts)for(const c of ['#000000','#ffffff']){
  const svg=svgFor(l,{brandColour:c,productPalette:[{hex:c,share:1}],farmPalette:[{hex:c,share:1}]}).toLowerCase();
  assert.ok(!/#000000|#ffffff|#000\b|#fff\b|"white"|"black"/.test(svg),l+c);
 }
});
test('no font-size below MIN_TEXT',()=>{
 const long={...product,name:'Heirloom '.repeat(14).trim(),ingredients:'pomegranate seeds, '.repeat(16)};
 for(const l of layouts)for(const p of [product,long]){
  const sizes=[...svgFor(l,{product:p}).matchAll(/font-size="([\d.]+)"/g)].map(m=>Number(m[1]));
  assert.ok(sizes.length>0);assert.ok(sizes.every(n=>n>=MIN_TEXT),`${l}: ${sizes}`);
 }
});
test('long name and ingredients wrap into more lines, all inside the fixed zone',()=>{
 const long={...product,name:'Sun-ripened heirloom pomegranates from the hill rows behind the packing shed, picked by hand at first light today',ingredients:('Pomegranate arils, pomegranate juice, lemon juice, cane sugar, water, sea salt, pectin, '.repeat(4)).slice(0,300)};
 assert.ok(long.name.length>=110&&long.ingredients.length===300);
 for(const [l,id] of [['land','badge'],['product','strip']] as const){
  const short=zone(svgFor(l),id),wide=zone(svgFor(l,{product:long}),id);
  const count=(body:string)=>texts(body).reduce((n,t)=>n+tspans(t.inner).length,0);
  assert.ok(count(wide.body)>count(short.body)+4,`${l} ${count(short.body)} -> ${count(wide.body)}`);
  for(const t of texts(wide.body)){
   const size=Number(attr(t.attrs,'font-size')),anchor=attr(t.attrs,'text-anchor')??'start';
   for(const sp of tspans(t.inner)){
    const x=Number(attr(sp.attrs,'x')),w=textWidth(sp.text.replace(/&\w+;/g,'_'),size);
    const left=anchor==='middle'?x-w/2:x,right=anchor==='middle'?x+w/2:x+w;
    assert.ok(left>=wide.x&&right<=wide.x+wide.w,`${l}: "${sp.text}" ${left}-${right} outside ${wide.x}-${wide.x+wide.w}`);
   }
  }
 }
});
test('empty farm palette still gives 4+ bands',()=>{
 const s=resolvePackaging(base('land',{farmPalette:[]}));
 assert.ok(s.colours.bands.length>=4&&s.colours.bands.length<=5);
 assert.ok(new Set(s.colours.bands).size===s.colours.bands.length);
 assert.ok((svgFor('land',{farmPalette:[]}).match(/data-band=/g)??[]).length>=4);
 const none=resolvePackaging(base('land',{farmPalette:[],productPalette:[]}));
 assert.ok(none.colours.bands.length>=4);
});
test('bands never repeat a hue as a light and dark copy',()=>{
 const hue=(c:string)=>{const [r,g,b]=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255),mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;return d?(mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4)*60:0;};
 for(const farmPalette of [[],[{hex:'#2f8f6f',share:.5},{hex:'#3a9f7a',share:.3},{hex:'#1e6b50',share:.2}]]){
  const b=resolvePackaging(base('land',{farmPalette,productPalette:[{hex:'#2f8f6f',share:1}]})).colours.bands;
  assert.ok(b.length>=4);
  for(let i=0;i<b.length;i++)for(let j=i+1;j<b.length;j++){const d=Math.abs(hue(b[i])-hue(b[j]))%360;assert.ok(Math.min(d,360-d)>=20,`${b[i]} ${b[j]}`);}
 }
});
test('bands are the same every time for the same product',()=>{
 assert.equal(svgFor('land'),svgFor('land'));
 const other=svgFor('land',{product:{...product,name:'Dragon fruit'}});
 const paths=(svg:string)=>[...svg.matchAll(/data-band="\d+" d="([^"]+)"/g)].map(m=>m[1]).join();
 assert.notEqual(paths(svgFor('land')),paths(other));
});
test('photo choice without a cut-out has no image',()=>{
 const s=resolvePackaging(base('product',{cutout:null}));
 assert.equal(s.farm.image,null);assert.ok(!renderPackagingSvg(s).includes('<image'));
 assert.ok(svgFor('product').includes('<image'));
 assert.equal(resolvePackaging(base('product',{design:{layout:'product',image:'plain',line}})).farm.image,null);
});
test('a line not in the profile is dropped, a verbatim one kept',()=>{
 assert.equal(resolvePackaging(base('product')).farm.line,line);
 const s=resolvePackaging(base('product',{design:{layout:'product',image:'photo',line:'We care deeply about soil.'}}));
 assert.equal(s.farm.line,null);assert.ok(!plain(renderPackagingSvg(s)).includes('We care deeply'));
 assert.ok(plain(svgFor('product')).includes(line));
});
test('practices are the farmer own tags, at most three',()=>{
 const s=resolvePackaging(base('land'));
 assert.deepEqual(s.farm.practices,['Natural methods','Fresh and seasonal','Low waste']);
 assert.deepEqual(resolvePackaging(base('land',{profile:sampleProfile})).farm.practices,[]);
 for(const l of layouts){const t=plain(svgFor(l));assert.ok(t.includes('Low waste'));assert.ok(!t.includes('Organic'));}
});
test('user text is escaped',()=>{
 for(const l of layouts){
  const svg=svgFor(l,{product:{...product,name:'<script>alert(1)</script>'},logoFont:'Courgette"><script>'});
  assert.ok(!svg.includes('<script'));assert.ok(svg.includes('&lt;script&gt;'));
 }
});
test('farm name uses the logo font, the rest the clean sans',()=>{
 const svg=svgFor('product');
 assert.ok(texts(svg).some(t=>attr(t.attrs,'font-family')?.startsWith('Courgette')&&t.inner.includes('Green Valley Farm')));
 assert.ok(texts(svg).filter(t=>t.inner.includes('Pomegranate')).every(t=>attr(t.attrs,'font-family')?.startsWith('Bricolage Grotesque')));
});
