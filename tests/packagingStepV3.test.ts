import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {packBrandForTheme,usedRows,formReason,formChoices,demoOptions,opaquePixels,surfaceValues,fontFacesUsed,LAYOUT_LABEL,withoutPackagingSentence,packBrandFor,packBand,packFontsFor,sourceLabel} from '../src/packStepV3.ts';
import {pomegranateDemoProfile} from '../shared/branding.ts';
import {makeBrandLooks,makeRefinedBrand,newRefinedBrandWork,withoutTheme,type BrandSelection} from '../shared/brandRefined.ts';
import {fillSurface} from '../shared/packTemplates.ts';
import {APP_FONTS} from '../shared/packOptions.ts';
import {PATTERN_FILE,type LookTheme} from '../shared/brandLook.ts';
import {showcaseProductInfo} from '../shared/showcaseProduct.ts';

test('the form reason for the showcase pomegranate says it is 1 firm fruit of about 10 cm',()=>{
 const reason=formReason(showcaseProductInfo);
 assert.match(reason,/\b1 firm fruit\b/);
 assert.equal(reason,'1 firm fruit, about 10 cm');
});
test('the form reason follows the rule for other quantities',()=>{
 assert.equal(formReason({name:'Pomegranate',category:'Fruit',quantity:'4 fruits'}),'4 pieces');
 assert.equal(formReason({name:'Spinach',category:'Vegetables',quantity:'1 bunch'}),'Loose produce');
 assert.equal(formReason({name:'Honey',category:'Pantry',quantity:'1 jar'}),'');
});
test('the four forms are offered; the rule suggests the cradle and tray is closed for one fruit',()=>{
 const choices=formChoices(showcaseProductInfo);
 assert.deepEqual(choices.map(c=>c.form),['cradle','bag','tray','box']);
 assert.deepEqual(choices.filter(c=>c.suggested).map(c=>c.form),['cradle']);
 const tray=choices.find(c=>c.form==='tray')!;
 assert.equal(tray.allowed,false);assert.equal(tray.note,'For 2 to 6 pieces');
 assert.ok(choices.filter(c=>c.form!=='tray').every(c=>c.allowed));
});
test('the three demo options in order are Orchard warmth, Made with care, Fresh from the farm',()=>{
 const options=demoOptions();
 assert.deepEqual(options.map(o=>o.theme),['Orchard warmth','Made with care','Fresh from the farm']);
 assert.ok(options[0].recommended);
 assert.ok(options.every(o=>o.why&&o.why.quote.length>0));
});
test('only clearly opaque pixels of the cut-out count toward the colour',()=>{
 const px=new Uint8ClampedArray([200,30,40,255, 0,0,0,0, 10,10,10,150, 190,20,30,201]);
 assert.deepEqual([...opaquePixels(px)],[200,30,40,255,190,20,30,201]);
});
const tile=(theme:LookTheme)=>readFileSync(new URL(`../shared/templates/patterns/${PATTERN_FILE[theme]}.svg`,import.meta.url),'utf8');
const kitFor=(index:number)=>{const work=newRefinedBrandWork(pomegranateDemoProfile);work.selected=index;work.selection={...work.looks[index].selection};return makeRefinedBrand(work,pomegranateDemoProfile);};

test('surface values take every value from an input: photo colour, the option’s own sentence, the profile, the product, the brand',()=>{
 const options=demoOptions(),brand=packBrandFor(null),band=packBand(brand,tile);
 const v=surfaceValues({profile:pomegranateDemoProfile,product:showcaseProductInfo,main:'#a8283a',brand,option:options[0],band});
 assert.equal(v.colours.main,'#a8283a');assert.equal(v.colours.accent,'#a8283a');
 assert.equal(v.line,pomegranateDemoProfile.philosophy);
 assert.equal(v.lineBy,'Mei, Delima Orchard');
 assert.equal(v.farmName,'Delima Orchard');
 // The logo is a wordmark in the brand's display font: no mark, no Oleo Script.
 assert.equal(v.logoFont,'Fraunces Variable');assert.equal(v.markSvg,'');
 assert.deepEqual(v.fixed,{quantity:'1 fruit',ingredients:'Pomegranate',allergens:'No allergens declared',origin:'Lim Chu Kang, Singapore'});
 assert.equal(v.name,'Pomegranate');assert.equal(v.fonts,brand.fonts);assert.equal(v.brand,band);
 // Each option quotes a different sentence of Mei's, closed with its full stop.
 const lines=options.map(o=>surfaceValues({profile:pomegranateDemoProfile,product:showcaseProductInfo,main:'#a8283a',brand,option:o,band}).line);
 assert.deepEqual(lines,['Let each fruit ripen on the tree, and pick it only when it is ready.','We still pick every fruit by hand when the skin turns deep red, and bring them to the Sunday market ourselves.','Fresh and seasonal.']);
 assert.deepEqual(options.map(o=>sourceLabel(o.why!.label)),['From your philosophy','From your story','From your growing practices']);
});
test('an option without a sentence of its own falls back to the farm line, and no line at all without one',()=>{
 const brand=packBrandFor(null),option={...demoOptions()[0],why:null};
 const v=surfaceValues({profile:{...pomegranateDemoProfile,philosophy:'',story:''},product:showcaseProductInfo,main:'#a8283a',brand,option,band:null});
 assert.equal(v.line,null);assert.equal(v.lineBy,null);
});
test('the packaging follows the chosen brand look: fonts, brand band and its colours, the same in every option',()=>{
 // No saved theme look: the look the brand step recommends for Mei (Orchard warmth, Pomegranate).
 const def=packBrandFor(null);
 assert.equal(def.set.name,'Pomegranate');assert.equal(def.tile,'Orchard warmth');
 assert.equal(def.fonts.faces!.name.family,'Fraunces Variable');assert.equal(def.fonts.body,'Instrument Sans');
 const care=packBrandFor(kitFor(1)),fresh=packBrandFor(kitFor(2));
 assert.equal(care.tile,'Made with care');assert.equal(care.fonts.faces!.logo.family,'Caprasimo');assert.equal(care.fonts.body,'Hanken Grotesk');assert.equal(care.set.name,'Ochre');
 assert.equal(fresh.tile,'Fresh from the farm');assert.equal(fresh.fonts.faces!.name.family,'Archivo Variable');assert.equal(fresh.fonts.faces!.name.upper,true);assert.equal(fresh.set.name,'Leaf');
 for(const b of [def,care,fresh]){
  const fams=Object.values(b.fonts.faces!).map(f=>f.family);
  assert.ok(fams.every(f=>!(APP_FONTS as readonly string[]).includes(f)&&!/Oleo|Courgette|Grand Hotel|Yellowtail|Kaushan/.test(f)),fams.join());
  const band=packBand(b,tile);assert.equal(band.background,b.set.main);assert.ok(band.tile.includes('<path'));assert.ok(!band.tile.includes('#E5E5E5'));
  const svgs=demoOptions().map(o=>fillSurface(readFileSync(new URL(`../shared/templates/surface-${o.layout}-band.svg`,import.meta.url),'utf8'),surfaceValues({profile:pomegranateDemoProfile,product:showcaseProductInfo,main:'#b0423f',brand:b,option:o,band})).svg);
  for(const svg of svgs){assert.ok(svg.includes('id="slot/brandband'));assert.ok(svg.includes(`font-family="${b.fonts.faces!.name.family}"`));}
 }
 assert.equal(makeBrandLooks(pomegranateDemoProfile)[0].selection.typeSystem,'Orchard warmth');
});
// Review I2: a brand customised after picking a look is followed field by field, never replaced by Mei's default look.
const customised=(index:number,tab:'Type'|'Pattern'|'Colour',change:Partial<BrandSelection>)=>{const work=newRefinedBrandWork(pomegranateDemoProfile);work.selected=index;work.selection={...withoutTheme(work.looks[index].selection,tab),...change};return makeRefinedBrand(work,pomegranateDemoProfile);};
test('a customised Type tab: the picked font sets the farm and product names, colour and pattern stay the brand’s',()=>{
 const b=packBrandFor(customised(1,'Type',{font:8}));
 assert.equal(b.fonts.faces!.logo.family,'Lora');assert.equal(b.fonts.faces!.name.family,'Lora');assert.equal(b.fonts.name,'Lora');
 // The body face stays with the look's theme (Made with care), its set stays Ochre, its band stays the basket tile.
 assert.equal(b.fonts.body,'Hanken Grotesk');assert.equal(b.set.name,'Ochre');assert.equal(b.tile,'Made with care');
 const band=packBand(b,tile);assert.equal(band.background,'#c8891e');
 const v=surfaceValues({profile:pomegranateDemoProfile,product:showcaseProductInfo,main:'#b0423f',brand:b,option:demoOptions()[0],band});
 const svg=fillSurface(readFileSync(new URL('../shared/templates/surface-full-band.svg',import.meta.url),'utf8'),v).svg;
 assert.ok(svg.includes('font-family="Lora"'));assert.ok(!svg.includes('Fraunces Variable'));
});
test('a customised Pattern tab: Dots is drawn in the band, Plain is a plain strip, both in the brand colour',()=>{
 const dots=packBrandFor(customised(1,'Pattern',{pattern:1}));
 assert.equal(dots.tile,null);assert.equal(dots.fonts.faces!.logo.family,'Caprasimo');assert.equal(dots.set.name,'Ochre');
 const band=packBand(dots,tile);assert.equal(band.background,'#c8891e');assert.ok((band.tile.match(/<circle/g)??[]).length>=32);
 const plain=packBand(packBrandFor(customised(1,'Pattern',{pattern:3})),tile);assert.equal(plain.tile,'');assert.equal(plain.background,'#c8891e');
 for(const p of [0,2])assert.ok(packBand(packBrandFor(customised(0,'Pattern',{pattern:p})),tile).tile.includes('<path'));
});
test('a customised Colour tab: the preset colour reaches the band; fonts and tile stay the look’s',()=>{
 const b=packBrandFor(customised(2,'Colour',{palette:3}));
 assert.equal(b.set.main,'#3e5566');assert.equal(b.tile,'Fresh from the farm');assert.equal(b.fonts.faces!.logo.family,'Archivo Variable');
 assert.equal(packBand(b,tile).background,'#3e5566');
});
test('a brand from an original look keeps its own font, colour and pattern, with no script font',()=>{
 const original=makeRefinedBrand({...newRefinedBrandWork(pomegranateDemoProfile),selection:{palette:0,font:4,mark:4,pattern:1}},pomegranateDemoProfile);
 const b=packBrandFor(original);
 assert.equal(b.fonts.faces!.logo.family,'Archivo');assert.equal(b.set.main,'#3f5a3c');assert.equal(b.tile,null);assert.ok(packBand(b,tile).tile.includes('<circle'));
 assert.equal(b.fonts.body,'Instrument Sans');
});
test('layout labels: four layouts; option fonts come from the brand, not the option',()=>{
 assert.deepEqual(Object.values(LAYOUT_LABEL),['Full colour','Stamp label','Split block','Big type']);
 assert.deepEqual(demoOptions().map(o=>LAYOUT_LABEL[o.layout]),['Full colour','Stamp label','Split block']);
 assert.equal(packFontsFor('Orchard warmth').lineStyle,'italic');
});
test('font faces used by an SVG are listed once each, with weight and style',()=>{
 const svg='<text font-family="Fraunces" font-weight="900">a</text><text font-family="Instrument Sans" font-size="14">b</text><text font-weight="600" font-family="Instrument Sans">c</text><text font-family="Instrument Serif" font-style="italic">d</text><text font-family="Instrument Sans">e</text>';
 assert.deepEqual(fontFacesUsed(svg),[{family:'Fraunces',weight:900,style:'normal'},{family:'Instrument Sans',weight:400,style:'normal'},{family:'Instrument Sans',weight:600,style:'normal'},{family:'Instrument Serif',weight:400,style:'italic'}]);
});
test('the old box sentence is dropped from the showcase description and nothing is added',()=>{
 assert.equal(withoutPackagingSentence(showcaseProductInfo.description),'A whole pomegranate with ruby-red seeds and a bright, sweet-tart flavour.');
 assert.equal(withoutPackagingSentence('Sweet and juicy.'),'Sweet and juicy.');
});
test('fix round 3: the step has no Layout chips; the flat surface opens full size and closes with X or Escape',()=>{
 const tsx=readFileSync(new URL('../src/PackagingStepV3.tsx',import.meta.url),'utf8'),css=readFileSync(new URL('../src/packaging-v3.css',import.meta.url),'utf8');
 // Picking an option card sets the layout; no chips row, so Big type is not offered here.
 assert.ok(!tsx.includes('pv3-layout')&&!tsx.includes('setLayout'));assert.match(tsx,/const layout:PackLayoutV3=options\[pick\]\.layout/);
 // The small preview is a labelled button with one line of hint copy under it.
 assert.match(tsx,/className=\{`pv3-flat-open[^`]*`\} aria-label=\{`See the flat /);assert.ok(tsx.includes('Tap to see it full size'));
 // The full-size view: a modal dialog, an X button labelled Close, Escape closes it.
 assert.match(tsx,/role="dialog" aria-modal="true"/);assert.match(tsx,/aria-label="Close"/);assert.match(tsx,/e\.key==='Escape'\)onClose\(\)/);
 // 44px close target, Neutral/900 backdrop (never pure black), a band turned 90°, a fade of 200ms or less, none with reduced motion.
 assert.match(css,/\.pv3-zoom-close\{[^}]*width:44px;height:44px/);assert.match(css,/\.pv3-zoom\{[^}]*background:rgba\(26,26,24,/);assert.ok(!/#000(000)?\b|rgba\(0,0,0/i.test(css));
 assert.match(css,/\.pv3-zoom-band\{[^}]*transform:translate\(-50%,-50%\) rotate\(90deg\)/);
 const fade=Number(css.match(/\.pv3-zoom\{[^}]*animation:pv3-fade \.?(\d*\.?\d+)s/)![1]);assert.ok(fade<=.2);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.pv3-zoom\{animation:none\}\}/);
});
test('fix round 4: "What we used" names the photo colour, the brand look and the shape; options label the printed line',()=>{
 const brand=packBrandFor(null),care=packBrandFor(kitFor(1));
 assert.deepEqual(usedRows({brand,form:'cradle'}),{colour:'From your photo',brand:'From Orchard warmth',shape:'Pulp cradle'});
 assert.equal(usedRows({brand:care,form:'bag'}).brand,'From Made with care');assert.equal(usedRows({brand:care,form:'bag'}).shape,'Paper bag');
 const tsx=readFileSync(new URL('../src/PackagingStepV3.tsx',import.meta.url),'utf8');
 for(const label of ['<dt>Colour</dt>','<dt>Fonts and band</dt>','<dt>Shape</dt>','Line on the pack'])assert.ok(tsx.includes(label),label);
 // The quote is no longer on the "What we used" card; it sits on each option, under "Line on the pack".
 const usedCard=tsx.slice(tsx.indexOf('<dl className="pv3-used">'),tsx.indexOf('</dl>'));assert.ok(!usedCard.includes('quote'));
 assert.ok(tsx.indexOf('Line on the pack')<tsx.indexOf('pv3-quote')&&tsx.indexOf('pv3-quote')<tsx.indexOf('{sourceLabel(o.why.label)}'));
 for(const v of Object.values(usedRows({brand,form:'cradle'})))assert.ok(!v.includes('·'));
});
test('round 6: the three options carry three different theme looks, each named after its theme',()=>{
 const options=demoOptions();assert.deepEqual(options.map(o=>o.theme),['Orchard warmth','Made with care','Fresh from the farm']);
 for(const brand of [null,kitFor(0),kitFor(1)]){
  const looks=options.map(o=>packBrandForTheme(o.theme,brand));
  assert.deepEqual(looks.map(l=>l.name),['Orchard warmth','Made with care','Fresh from the farm']);
  assert.deepEqual(looks.map(l=>l.fonts.faces!.name.family),['Fraunces Variable','Caprasimo','Archivo Variable']);
  assert.deepEqual(looks.map(l=>l.tile),['Orchard warmth','Made with care','Fresh from the farm']);
  const bands=looks.map(l=>packBand(l,tile));assert.equal(new Set(bands.map(b=>b.tile)).size,3);
  const svgs=options.map((o,i)=>fillSurface(readFileSync(new URL(`../shared/templates/surface-${o.layout}-band.svg`,import.meta.url),'utf8'),surfaceValues({profile:pomegranateDemoProfile,product:showcaseProductInfo,main:'#b0423f',brand:looks[i],option:o,band:bands[i]})).svg);
  svgs.forEach((svg,i)=>assert.ok(svg.includes(`font-family="${looks[i].fonts.faces!.name.family}"`)));
  assert.equal(usedRows({brand:looks[1],form:'cradle'}).brand,'From Made with care');
 }
 // A saved brand built on a theme carries its own customisation into that theme's card (Lora picked on the Type tab).
 const work=newRefinedBrandWork(pomegranateDemoProfile);work.selected=1;work.selection={...withoutTheme(work.looks[1].selection,'Type'),font:8};
 assert.equal(packBrandForTheme('Made with care',makeRefinedBrand(work,pomegranateDemoProfile)).fonts.faces!.name.family,'Lora');
 const tsx=readFileSync(new URL('../src/PackagingStepV3.tsx',import.meta.url),'utf8');
 assert.ok(tsx.indexOf('aria-labelledby="pv3-options"')<tsx.indexOf('aria-labelledby="pv3-form"'),'Design theme comes before Form');
 assert.ok(tsx.includes('>Design theme</h2>'));
});
