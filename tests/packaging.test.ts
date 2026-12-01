import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolvePackaging,renderPackagingSvg,packShapeFor,MIN_TEXT,PACK_CREAM,type PackInputs,type PackLayout} from '../shared/packaging.ts';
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
test('every text sits on a background it reads against at 4.5:1 or more',()=>{
 const productColours=['#8d263c','#2f8f6f','#7f7f7f','#d9a93a','#3a7bd5','#e05a8a'];
 for(const p of brandPalettes)for(const pc of productColours)for(const l of layouts){
  const s=resolvePackaging(base(l,{brandColour:p.main,productPalette:[{hex:pc,share:1}]}));
  assert.ok(contrastRatio(s.colours.ink,s.colours.main)>=4.5,`ink ${p.id} ${pc} ${l}`);
  assert.ok(contrastRatio(s.colours.signature,PACK_CREAM)>=4.5,`signature ${p.id}`);
  const svg=renderPackagingSvg(s),all=texts(svg);
  assert.ok(all.length>=6);
  for(const t of all){
   const fill=attr(t.attrs,'fill'),bg=attr(t.attrs,'data-bg');
   assert.ok(fill&&bg,`text without fill/data-bg: ${t.attrs}`);
   assert.ok(contrastRatio(fill!,bg!)>=4.5,`${p.id} ${pc} ${l}: ${fill} on ${bg}`);
  }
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
    const x=Number(attr(sp.attrs,'x')),w=sp.text.replace(/&\w+;/g,'_').length*size*.5;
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
