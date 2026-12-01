import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fillSurface,composeForm,packColours,NAME_MIN,type SurfaceValues} from '../shared/packTemplates.ts';
import {THEME_STYLE} from '../shared/packOptions.ts';
import {MISSING} from '../shared/packaging.ts';
import {contrastRatio} from '../shared/brandRefined.ts';

const read=(name:string)=>readFileSync(new URL(`../shared/templates/${name}.svg`,import.meta.url),'utf8');
const layouts=['full','stamp','split','type'] as const;
const surfaces=layouts.flatMap(l=>(['band','sticker'] as const).map(s=>({layout:l,kind:s,name:`surface-${l}-${s}`,svg:read(`surface-${l}-${s}`)})));
const sun='<circle cx="11" cy="11" r="3.667"/><path d="M11 1.833V3.667M11 18.333V20.167"/>';
const mei=(over:Partial<SurfaceValues>={}):SurfaceValues=>({farmName:'Delima Orchard',logoFont:'Oleo Script',markSvg:sun,name:'Pomegranate',quantity:'1 fruit',
 line:'Let each fruit ripen on the tree, and pick it only when it is ready.',lineBy:'Mei, Delima Orchard',
 fixed:{quantity:'1 fruit',ingredients:'Pomegranate',allergens:MISSING,origin:'Lim Chu Kang, Singapore'},
 colours:{main:'#2f5d3a',accent:'#8f2926',light:'#f3dcd6'},fonts:THEME_STYLE['Made with care'].fonts,...over});
const element=(svg:string,id:string)=>svg.match(new RegExp(`<text id="${id}"([^>]*)>([\\s\\S]*?)</text>`));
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
  assert.ok(!r.svg.includes('id="slot/line"'));
  assert.ok(!r.svg.includes('id="slot/line/by"'));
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
test('every text and background pair passes 4.5 for any main colour',()=>{
 const cream='#fbf6ea',ink='#1d2b1f';
 for(const main of ['#f4e04d','#9ad1d4','#5a1018','#2f5d3a']){
  const c=packColours({main,accent:main,light:'#fafafa'});
  const pairs:[string,string,string][]=[['cream on main',cream,c.main],['accent on cream',c.accent,cream],['main on light',c.main,c.light],['ink on cream',ink,cream]];
  for(const [label,a,b] of pairs)assert.ok(contrastRatio(a,b)>=4.5,`${main} ${label} ${contrastRatio(a,b).toFixed(2)}`);
  for(const s of surfaces){
   const r=fillSurface(s.svg,mei({colours:{main,accent:main,light:'#fafafa'}}));
   assert.ok(r.svg.toLowerCase().includes(`fill="${c.main}"`),`${s.name} uses resolved main`);
  }
 }
 // A colour that already passes is kept.
 assert.equal(packColours({main:'#5a1018',accent:'#8f2926',light:'#f3dcd6'}).main,'#5a1018');
});

const forms=['cradle','bag','tray','box'] as const;
for(const form of forms)test(`composeForm puts the surface on the ${form}`,()=>{
 const kind=form==='cradle'||form==='tray'?'band':'sticker';
 const surface=fillSurface(read(`surface-full-${kind}`),mei()).svg;
 const withPhoto=composeForm(read(`form-${form}`),form,surface,'cutout.png');
 assert.ok(withPhoto.includes('Delima Orchard'));
 assert.ok(!withPhoto.includes('fill="#808080"'),'no grey placeholder left');
 if(form==='box')assert.ok(!withPhoto.includes('<image'));
 else assert.ok(withPhoto.includes('<image href="cutout.png"')&&withPhoto.includes('preserveAspectRatio="xMidYMid meet"'));
 if(form==='tray')assert.equal((withPhoto.match(/<image /g)||[]).length,3);
 if(kind==='band')assert.ok(withPhoto.includes('<clipPath')&&withPhoto.includes('viewBox="427 0 426 180"'));
 const noPhoto=composeForm(read(`form-${form}`),form,surface,null);
 assert.ok(noPhoto.includes('Delima Orchard'));
 assert.ok(!noPhoto.includes('<image'));
 assert.ok(!noPhoto.includes('slot/photo'));
});
