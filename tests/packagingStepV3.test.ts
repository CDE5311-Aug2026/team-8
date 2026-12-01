import {test} from 'node:test';
import assert from 'node:assert/strict';
import {formReason,formChoices,demoOptions,opaquePixels,surfaceValues,fontSetLabel,fontFacesUsed,LAYOUT_LABEL,SUN_MARK,DEMO_LOGO_FONT,withoutPackagingSentence,fontSetParts} from '../src/packStepV3.ts';
import {pomegranateDemoProfile} from '../shared/branding.ts';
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
test('surface values take every value from an input: photo colour, the farmer’s own sentence, the profile, the product',()=>{
 const option=demoOptions()[0];
 const v=surfaceValues({profile:pomegranateDemoProfile,product:showcaseProductInfo,main:'#a8283a',fonts:option.fonts});
 assert.equal(v.colours.main,'#a8283a');assert.equal(v.colours.accent,'#a8283a');
 assert.equal(v.line,pomegranateDemoProfile.philosophy);
 assert.equal(v.lineBy,'Mei, Delima Orchard');
 assert.equal(v.farmName,'Delima Orchard');assert.equal(v.logoFont,DEMO_LOGO_FONT);assert.equal(v.markSvg,SUN_MARK);
 assert.deepEqual(v.fixed,{quantity:'1 fruit',ingredients:'Pomegranate',allergens:'No allergens declared',origin:'Lim Chu Kang, Singapore'});
 assert.equal(v.name,'Pomegranate');assert.equal(v.fonts,option.fonts);
});
test('a profile with no philosophy or story gets no line',()=>{
 const v=surfaceValues({profile:{...pomegranateDemoProfile,philosophy:'',story:''},product:showcaseProductInfo,main:'#a8283a',fonts:demoOptions()[0].fonts});
 assert.equal(v.line,null);assert.equal(v.lineBy,null);
});
test('switch labels: four layouts and readable font sets',()=>{
 assert.deepEqual(Object.values(LAYOUT_LABEL),['Full colour','Stamp label','Split block','Big type']);
 assert.deepEqual(demoOptions().map(o=>fontSetLabel(o.fonts)),['Fraunces and Instrument Sans','Young Serif, Work Sans and Instrument Serif','Archivo']);
});
test('font faces used by an SVG are listed once each, with weight and style',()=>{
 const svg='<text font-family="Fraunces" font-weight="900">a</text><text font-family="Instrument Sans" font-size="14">b</text><text font-weight="600" font-family="Instrument Sans">c</text><text font-family="Instrument Serif" font-style="italic">d</text><text font-family="Instrument Sans">e</text>';
 assert.deepEqual(fontFacesUsed(svg),[{family:'Fraunces',weight:900,style:'normal'},{family:'Instrument Sans',weight:400,style:'normal'},{family:'Instrument Sans',weight:600,style:'normal'},{family:'Instrument Serif',weight:400,style:'italic'}]);
});
test('the old box sentence is dropped from the showcase description and nothing is added',()=>{
 assert.equal(withoutPackagingSentence(showcaseProductInfo.description),'A whole pomegranate with ruby-red seeds and a bright, sweet-tart flavour.');
 assert.equal(withoutPackagingSentence('Sweet and juicy.'),'Sweet and juicy.');
});
test('font set parts write each family in itself: the name font at its weight, the line font in italic',()=>{
 const [a,b,c]=demoOptions().map(o=>fontSetParts(o.fonts));
 assert.deepEqual(a,[{text:'Fraunces',family:'Fraunces',weight:900,italic:false},{text:' and '},{text:'Instrument Sans',family:'Instrument Sans',weight:400,italic:false}]);
 assert.equal(b.map(p=>p.text).join(''),'Young Serif, Work Sans and Instrument Serif');
 assert.equal(b[4].italic,true);
 assert.deepEqual(c,[{text:'Archivo',family:'Archivo',weight:900,italic:false}]);
});
