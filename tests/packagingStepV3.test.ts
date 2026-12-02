import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {formReason,formChoices,demoOptions,opaquePixels,surfaceValues,fontFacesUsed,LAYOUT_LABEL,withoutPackagingSentence,packBrandFor,packBand,packFontsFor,sourceLabel} from '../src/packStepV3.ts';
import {pomegranateDemoProfile} from '../shared/branding.ts';
import {makeBrandLooks,makeRefinedBrand,newRefinedBrandWork} from '../shared/brandRefined.ts';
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
 assert.equal(def.theme,'Orchard warmth');assert.equal(def.set.name,'Pomegranate');assert.equal(def.tile,'Orchard warmth');
 assert.equal(def.fonts.faces!.name.family,'Fraunces Variable');assert.equal(def.fonts.body,'Instrument Sans');
 const care=packBrandFor(kitFor(1)),fresh=packBrandFor(kitFor(2));
 assert.equal(care.theme,'Made with care');assert.equal(care.fonts.faces!.logo.family,'Caprasimo');assert.equal(care.fonts.body,'Hanken Grotesk');assert.equal(care.set.name,'Ochre');
 assert.equal(fresh.theme,'Fresh from the farm');assert.equal(fresh.fonts.faces!.name.family,'Archivo Variable');assert.equal(fresh.fonts.faces!.name.upper,true);assert.equal(fresh.set.name,'Leaf');
 for(const b of [def,care,fresh]){
  const fams=Object.values(b.fonts.faces!).map(f=>f.family);
  assert.ok(fams.every(f=>!(APP_FONTS as readonly string[]).includes(f)&&!/Oleo|Courgette|Grand Hotel|Yellowtail|Kaushan/.test(f)),fams.join());
  const band=packBand(b,tile);assert.equal(band.background,b.set.main);assert.ok(band.tile.includes('<path'));assert.ok(!band.tile.includes('#E5E5E5'));
  const svgs=demoOptions().map(o=>fillSurface(readFileSync(new URL(`../shared/templates/surface-${o.layout}-band.svg`,import.meta.url),'utf8'),surfaceValues({profile:pomegranateDemoProfile,product:showcaseProductInfo,main:'#b0423f',brand:b,option:o,band})).svg);
  for(const svg of svgs){assert.ok(svg.includes('id="slot/brandband'));assert.ok(svg.includes(`font-family="${b.fonts.faces!.name.family}"`));}
 }
 // A saved brand from an original look (no type system) gets Mei's recommended look.
 const original=makeRefinedBrand({...newRefinedBrandWork(pomegranateDemoProfile),selection:{palette:0,font:4,mark:4,pattern:0}},pomegranateDemoProfile);
 assert.equal(packBrandFor(original).theme,'Orchard warmth');
 assert.equal(makeBrandLooks(pomegranateDemoProfile)[0].selection.typeSystem,'Orchard warmth');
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
