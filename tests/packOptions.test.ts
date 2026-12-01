import {test} from 'node:test';
import assert from 'node:assert/strict';
import {formFor,surfaceFor,packOptions,THEME_STYLE,APP_FONTS} from '../shared/packOptions.ts';
import {farmThemeRanking,farmThemeNames} from '../shared/brandFarmContext.ts';
import {pomegranateDemoProfile,blankProfile} from '../shared/branding.ts';

test('a single firm large fruit gets the cradle; tray is not offered for one',()=>{
 const f=formFor({name:'Pomegranate',category:'Fruit',quantity:'1 fruit'})!;
 assert.equal(f.recommended,'cradle');
 assert.ok(!f.allowed.includes('tray'));
 assert.deepEqual([...f.allowed].sort(),['bag','box','cradle']);
});
test('two to six pieces get the tray',()=>{
 const f=formFor({name:'Pomegranate',category:'Fruit',quantity:'4 fruits'})!;
 assert.equal(f.recommended,'tray');
 assert.ok(f.allowed.includes('tray'));
});
test('a gift always gets the box',()=>{
 assert.equal(formFor({name:'Pomegranate',category:'Fruit',quantity:'4 fruits',gift:true})!.recommended,'box');
});
test('loose produce gets the bag; no quantity counts as one',()=>{
 assert.equal(formFor({name:'Spinach',category:'Vegetables',quantity:'1 bunch'})!.recommended,'bag');
 assert.equal(formFor({name:'Basil',category:'Herbs',quantity:''})!.recommended,'bag');
});
test('categories outside fresh produce keep the existing renderer',()=>{
 assert.equal(formFor({name:'Honey',category:'Pantry',quantity:'1 jar'}),null);
});
test('bands go on cradle and tray, stickers on bag and box',()=>{
 assert.deepEqual((['cradle','tray','bag','box'] as const).map(surfaceFor),['band','band','sticker','sticker']);
});

test('Mei gets Orchard warmth, Made with care, Fresh from the farm, in that order',()=>{
 const o=packOptions(pomegranateDemoProfile);
 assert.equal(o.length,3);
 assert.deepEqual(o.map(x=>x.theme),['Orchard warmth','Made with care','Fresh from the farm']);
 assert.deepEqual(o.map(x=>x.layout),['full','stamp','split']);
 assert.deepEqual(o.map(x=>x.recommended),[true,false,false]);
 assert.equal(o[0].fonts.name,'Fraunces');
 assert.equal(o[1].fonts.line,'Instrument Serif');
 const source=JSON.stringify(pomegranateDemoProfile);
 for(const x of o){assert.ok(x.why,`${x.theme} has a reason`);assert.ok(source.includes(x.why!.quote),`${x.why!.quote} is verbatim`);}
 assert.equal(o[0].why!.label,'Your philosophy');
});
test('ranking evidence is the highest-weight source and its own sentence',()=>{
 const r=farmThemeRanking(pomegranateDemoProfile);
 assert.equal(r[0].name,'Orchard warmth');assert.equal(r[0].score,5);
 assert.equal(r[0].evidence.text,'Let each fruit ripen on the tree, and pick it only when it is ready');
 assert.equal(r[1].evidence.text,'We still pick every fruit by hand when the skin turns deep red, and bring them to the Sunday market ourselves');
 assert.equal(r[2].evidence.text,'Fresh and seasonal');
});
test('ties prefer the theme that matches what the farmer grows, then list order',()=>{
 // Rooted in tradition (first in the list) scores 3 from the philosophy; Orchard warmth scores 3 from story + products.
 const p={...blankProfile,farmerName:'A',farmName:'B',philosophy:'We keep to tradition.',story:'Our orchard is small.',products:'Mango'};
 assert.deepEqual(farmThemeRanking(p).map(t=>[t.name,t.score]),[['Orchard warmth',3],['Rooted in tradition',3]]);
 const q={...p,products:'Rice'};
 assert.deepEqual(farmThemeRanking(q).map(t=>[t.name,t.score]),[['Rooted in tradition',3],['Orchard warmth',2]]);
});
test('an empty profile still gets three options, none claiming a reason',()=>{
 const p={...pomegranateDemoProfile,story:'',philosophy:'',products:'',growingPractices:[]};
 const o=packOptions(p);
 assert.equal(o.length,3);
 assert.deepEqual(o.map(x=>x.theme),['Fresh from the farm','Made with care','Quiet simplicity']);
 assert.ok(o.every(x=>x.why===null));
 assert.equal(o[0].recommended,true);
});
test('a profile with one theme is topped up without repeating it',()=>{
 const p={...blankProfile,farmerName:'A',farmName:'B',products:'',philosophy:'Keep it simple.'};
 const o=packOptions(p);
 assert.deepEqual(o.map(x=>x.theme),['Quiet simplicity','Fresh from the farm','Made with care']);
 assert.deepEqual(o.map(x=>x.why===null),[false,true,true]);
});
test('packaging fonts never reuse the Farmily app fonts',()=>{
 for(const [theme,s] of Object.entries(THEME_STYLE))for(const font of [s.fonts.name,s.fonts.body,s.fonts.line].filter(Boolean))
  assert.ok(!APP_FONTS.includes(font as never),`${theme} uses app font ${font}`);
 assert.deepEqual(Object.keys(THEME_STYLE).sort(),[...farmThemeNames].sort(),'every farm theme has a packaging style');
});
