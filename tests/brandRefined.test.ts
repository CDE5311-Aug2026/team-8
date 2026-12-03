import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sampleProfile,signature,validConcept} from '../shared/branding.ts';
import {brandLookReason,brandReason,brandReasonParts,brandLogoFonts,brandMarks,brandPalettes,brandPatterns,contrastRatio,isRefinedBrand,makeBrandLooks,makeRefinedBrand,newRefinedBrandWork,rankedBrandOptions,readableBrandInk,refinedBrandKey,restoreRefinedBrandWork,validBrandSelection,brandSignatureOptions,brandColours,applyFarmPalette,withPreset} from '../shared/brandRefined.ts';
import {liftSaturation} from '../shared/packColour.ts';
import {workspaceKey,workspaceKeys} from '../shared/access.ts';
import {farmBrandPrompts} from '../shared/brandFarmContext.ts';

test('farm philosophy and story change visual rankings, explanations and refinement prompts',()=>{
 const heritage={...sampleProfile,products:'Oranges',story:'Our family has tended this orchard for three generations.',philosophy:'We keep traditional methods alive.'};
 const ecology={...heritage,story:'We grow with the surrounding ecosystem.',philosophy:'Biodiversity and regenerative soil guide every decision.'};
 const a=makeBrandLooks(heritage),b=makeBrandLooks(ecology);
 assert.notDeepEqual(a.map(look=>look.selection),b.map(look=>look.selection));
 // Looks are the farm's top themes, explained by the sentence that scored them; a third place with no theme keeps the original look.
 assert.deepEqual(a.map(look=>look.name),['Rooted in tradition','Orchard warmth','Clean greens']);
 assert.equal(a[0].reason,'Based on your philosophy: “We keep traditional methods alive”');
 assert.equal(a[2].reason,'You grow Oranges. A calmer, modern look.');
 const parts=brandReasonParts(heritage,'Colour',1);
 assert.ok(parts.reference.includes(heritage.philosophy));assert.ok(!parts.suggestion.includes(heritage.philosophy));
 assert.ok(brandReason(heritage,'Colour',1).startsWith(parts.suggestion));
 assert.notDeepEqual(farmBrandPrompts(heritage),farmBrandPrompts(ecology));
 assert.ok(farmBrandPrompts(ecology).some(prompt=>prompt.includes('nature')));
 for(const tab of ['Colour','Type','Logo','Pattern'] as const){
  const reasons=rankedBrandOptions(ecology,tab).slice(0,2).map(index=>brandReason(ecology,tab,index));
  assert.ok(reasons.every(reason=>!reason.includes('approved')&&!reason.includes('was picked from')));
  assert.notEqual(reasons[0],reasons[1]);
 }
 const old={...newRefinedBrandWork(heritage),looks:a.map(look=>({...look,reason:'A warm friendly look'}))};
 const restored=restoreRefinedBrandWork(old,heritage)!;
 assert.deepEqual(restored.selection,old.selection);assert.equal(restored.looks[1].reason,'Based on your story: “Our family has tended this orchard for three generations”');assert.equal(restored.looks[2].reason,'You grow Oranges. A calmer, modern look.');
});

test('refined branding uses the exact approved inventory and three profile-grounded directions',()=>{
 assert.equal(brandPalettes.length,6);assert.equal(brandLogoFonts.length,9);assert.deepEqual(brandMarks,['Leaf','Sprout','Plant','Seed','Sun','Flower']);assert.deepEqual(brandPatterns,['Leaf line','Dots','Lines','Plain']);
 const looks=makeBrandLooks(sampleProfile);assert.equal(looks.length,3);const said=JSON.stringify(sampleProfile);assert.ok(looks.every(look=>validBrandSelection(look.selection)&&look.reason.startsWith('Based on your')&&said.includes(look.source!.quote)));
 assert.notEqual(looks[0].selection.palette,looks[1].selection.palette);
 const unknownFacts=makeBrandLooks({...sampleProfile,products:'Honey',story:'Our bees live in an orchard.'});assert.ok(unknownFacts.every(look=>!look.reason.includes('2018')&&!look.reason.includes('kangkong')));
});
test('local requests re-rank only approved options and warmer matches the design',()=>{
 assert.deepEqual(rankedBrandOptions(sampleProfile,'Colour','Warmer').slice(0,2),[1,2]);assert.equal(rankedBrandOptions(sampleProfile,'Colour','Back to green')[0],0);
 assert.equal(rankedBrandOptions(sampleProfile,'Type','Easier to read')[0],5);assert.equal(rankedBrandOptions(sampleProfile,'Pattern','No pattern')[0],3);
 assert.ok(makeBrandLooks(sampleProfile,'Warmer colours').every(look=>validBrandSelection(look.selection)&&look.reason.includes('Warmer colours')));
});
test('every approved brand palette keeps readable text on main, light and white surfaces',()=>{
 for(const palette of brandPalettes){for(const [background,preferred] of [[palette.main,palette.light],[palette.light,palette.main],['#ffffff',palette.main]])assert.ok(contrastRatio(background,readableBrandInk(background,preferred))>=4.5);}
 assert.equal(readableBrandInk('#ffffff','#eeeeee'),'#1a1a18');
});
test('refined kit retains each independent choice, logo font, contrast and request without an AI claim',()=>{
 const work=newRefinedBrandWork(sampleProfile);work.selection={palette:2,font:4,mark:5,pattern:3};work.requests.Type='More classic';const kit=makeRefinedBrand(work,sampleProfile);
 assert.ok(isRefinedBrand(kit));assert.doesNotThrow(()=>validConcept(kit.concept));assert.equal(kit.origin,'sample');assert.equal(kit.imageSource,'none');assert.equal(kit.headingFont,'Archivo');assert.equal(kit.bodyFont,'Figtree');assert.deepEqual(kit.refined.selection,work.selection);assert.equal(kit.profileSignature,signature(sampleProfile));assert.match(kit.preferences,/More classic/);
 assert.equal(newRefinedBrandWork(sampleProfile,kit).stage,'kit');
});
test('refined draft resumes tabs, input and selections, while rejecting stale or malformed data',()=>{
 const work=newRefinedBrandWork(sampleProfile);work.stage='tune';work.tab='Logo';work.requests.Logo='Simpler';work.selection.mark=3;assert.deepEqual(restoreRefinedBrandWork(JSON.parse(JSON.stringify(work)),sampleProfile),work);
 assert.equal(restoreRefinedBrandWork(work,{...sampleProfile,farmName:'Different farm'}),null);
 for(const malformed of [null,{}, {...work,selection:{...work.selection,mark:6}}, {...work,requests:{Colour:1}}, {...work,selected:4}, {...work,looks:[]}])assert.equal(restoreRefinedBrandWork(malformed,sampleProfile),null);
});
test('refined work transfers with its workspace and remains isolated across accounts',()=>{
 assert.ok((workspaceKeys as readonly string[]).includes(refinedBrandKey));assert.notEqual(workspaceKey(refinedBrandKey,'demo-farmer'),workspaceKey(refinedBrandKey,null));
});

test('signature colour from farm photos is lifted, mixed to a light, and old selections are unchanged',()=>{
 const sat=(hex:string)=>{const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;return mx===mn?0:(mx-mn)/(1-Math.abs(2*l-1));};
 const work=newRefinedBrandWork(sampleProfile);work.selection={...work.selection,signature:'#7a7a7a'};
 const kit=makeRefinedBrand(work,sampleProfile);assert.ok(sat(kit.concept.colors[0])>=0.45);assert.ok(kit.concept.colors[1]!=='#ffffff'&&kit.concept.colors[1]!=='#000000');
 assert.equal(kit.refined.selection.signature,'#7a7a7a');assert.equal(brandColours(work.selection).main,kit.concept.colors[0]);
 assert.ok(contrastRatio(kit.concept.colors[1],'#fbf6ea')<1.3);
 const old=newRefinedBrandWork(sampleProfile);const oldKit=makeRefinedBrand(old,sampleProfile);
 assert.equal(oldKit.concept.colors[0],brandPalettes[old.selection.palette].main);assert.ok(!('signature' in oldKit.refined.selection));assert.ok(!('farmPalette' in oldKit.refined));
 assert.deepEqual(restoreRefinedBrandWork(JSON.parse(JSON.stringify(old)),sampleProfile)!.selection,old.selection);
 assert.equal(validBrandSelection({...old.selection,signature:'red'}),false);assert.equal(validBrandSelection({...old.selection,signature:'#3f5a3c'}),true);
});
test('logo fonts include three clean faces, ranked by positioning',()=>{
 assert.deepEqual(brandLogoFonts.slice(6),['Work Sans','Hanken Grotesk','Lora']);
 // Review I1: no script faces and no app faces anywhere in the logo fonts, so no look or Type pick can use one.
 for(const f of brandLogoFonts)assert.ok(!/Courgette|Grand Hotel|Yellowtail|Kaushan|Oleo|Script/.test(f)&&!['Bricolage Grotesque','Bree Serif','Palanquin','Figtree','Lato','Silom'].includes(f),f);
 const sel={palette:0,font:8,mark:0,pattern:0};assert.equal(validBrandSelection(sel),true);assert.equal(validBrandSelection({...sel,font:9}),false);
 assert.ok(rankedBrandOptions(sampleProfile,'Type','clean and modern')[0]>=6);
 assert.ok(rankedBrandOptions(sampleProfile,'Type','warm and handmade')[0]<6);assert.equal(rankedBrandOptions(sampleProfile,'Type').length,9);
});
test('brandSignatureOptions lifts, de-duplicates and caps at five; farmPalette is validated on restore',()=>{
 const pal=[{hex:'#7a7a7a',share:.3},{hex:'#7b7b7b',share:.2},{hex:'#3a6b2a',share:.2},{hex:'#8a3b12',share:.1},{hex:'#24456b',share:.1},{hex:'#e9b949',share:.05},{hex:'#6a2a6a',share:.05}];
 const opts=brandSignatureOptions(pal);assert.equal(opts.length,5);assert.ok(!opts.includes(liftSaturation('#7b7b7b'))||opts.filter(h=>h===liftSaturation('#7b7b7b')).length===1);assert.equal(opts[0],liftSaturation('#7a7a7a'));assert.ok(opts.includes(liftSaturation('#3a6b2a')));assert.equal(new Set(opts).size,opts.length);assert.ok(opts.every(h=>/^#[0-9a-f]{6}$/.test(h)));
 assert.deepEqual(brandSignatureOptions([]),[]);
 const work=newRefinedBrandWork(sampleProfile);
 assert.deepEqual(restoreRefinedBrandWork({...work,farmPalette:pal.slice(0,2)},sampleProfile)!.farmPalette,pal.slice(0,2));
 for(const bad of [[{hex:'red',share:.5}],[{hex:'#aabbcc',share:2}],'x',Array.from({length:9},()=>({hex:'#aabbcc',share:.1}))])assert.equal(restoreRefinedBrandWork({...work,farmPalette:bad},sampleProfile)!.farmPalette,undefined);
});
test('makeRefinedBrand stores farmPalette on the kit when the signature is picked',()=>{
 const pal=[{hex:'#3a6b2a',share:.6}];const work={...newRefinedBrandWork(sampleProfile),farmPalette:pal};work.selection={...work.selection,signature:'#3a6b2a'};
 assert.deepEqual(makeRefinedBrand(work,sampleProfile).refined.farmPalette,pal);
 const plain=makeRefinedBrand({...work,selection:{...work.selection,signature:undefined}},sampleProfile);assert.ok(!('farmPalette' in plain.refined));
});

test('looks: positioning picks script first for look 0 and clean first for look 2; photo palette gives each look a signature',()=>{
 const looks=makeBrandLooks(sampleProfile);
 assert.ok(looks[0].selection.font<6);assert.ok([6,7,8].includes(looks[2].selection.font));assert.equal(new Set(looks.map(l=>l.selection.font)).size,3);
 assert.ok(looks.every(l=>!('signature' in l.selection)));
 const pal=[{hex:'#3a6b2a',share:.4},{hex:'#8a3b12',share:.3},{hex:'#24456b',share:.2}];const opts=brandSignatureOptions(pal);
 const withPhotos=makeBrandLooks(sampleProfile,'',pal);
 withPhotos.forEach((l,i)=>assert.equal(l.selection.signature,opts[i%opts.length]));
 assert.ok([6,7,8].includes(makeBrandLooks(sampleProfile,'clean')[0].selection.font));assert.ok(makeBrandLooks(sampleProfile,'hand made')[0].selection.font<6);
 const work={...newRefinedBrandWork(sampleProfile),farmPalette:pal};work.selection={...withPhotos[1].selection};
 assert.deepEqual(makeRefinedBrand(work,sampleProfile).refined.farmPalette,pal);
});

test('applyFarmPalette: only the looks stage gets signatures; other stages and presets keep old behaviour',()=>{
 const pal=[{hex:'#3a6b2a',share:.6},{hex:'#8a3b12',share:.4}];
 const base=newRefinedBrandWork(sampleProfile);
 const looks=applyFarmPalette({...base,stage:'looks'},sampleProfile,pal);
 assert.deepEqual(looks.farmPalette,pal);assert.ok(looks.looks.every(l=>l.selection.signature));assert.equal(looks.selection.signature,looks.looks[looks.selected].selection.signature);
 for(const stage of ['tune','kit'] as const){const w={...base,stage};const out=applyFarmPalette(w,sampleProfile,pal);assert.deepEqual(out.selection,w.selection);assert.ok(!('signature' in out.selection));assert.deepEqual(out.farmPalette,pal);}
 assert.equal(applyFarmPalette(looks,sampleProfile,[{hex:'#111111',share:1}]),looks);
 const picked={palette:1,font:0,mark:0,pattern:0,signature:'#3a6b2a'};
 assert.deepEqual(withPreset(picked,3),{palette:3,font:0,mark:0,pattern:0});
 assert.ok(brandLookReason(sampleProfile,picked,0,'warmer').includes('Your colour'));
 assert.ok(makeRefinedBrand({...base,selection:picked},sampleProfile).concept.id.endsWith('-3a6b2a'));
});

test('Make it yours picks start with the current choice; More never repeats a pick; Logo options are whole logos',async()=>{
 const {pomegranateDemoProfile}=await import('../shared/branding.ts');
 const {brandTabPicks,brandCurrentName,brandOptionName}=await import('../shared/brandRefined.ts');
 const {readFileSync}=await import('node:fs');
 const look=makeBrandLooks(pomegranateDemoProfile)[0];assert.equal(look.name,'Orchard warmth');
 const s=look.selection;
 assert.equal(brandCurrentName(s,'Pattern'),'Pomegranate seeds');
 assert.equal(brandCurrentName(s,'Logo'),'Wordmark');
 assert.equal(brandCurrentName(s,'Type'),'Fraunces and Instrument Sans');
 for(const tab of ['Type','Logo','Pattern'] as const){
  // Theme choice in use: card 1 is the theme choice only; card 2 and More cover every option once.
  const t=brandTabPicks(pomegranateDemoProfile,tab,s);assert.equal(t.current,null);
  assert.ok(!t.more.includes(t.next));
  assert.deepEqual([t.next,...t.more].sort(),[...rankedBrandOptions(pomegranateDemoProfile,tab)].sort());
  // An original option in use: it is card 1, card 2 is the top other option, More has neither.
  const plain={palette:0,font:3,mark:5,pattern:2};const key=tab==='Type'?'font':tab==='Logo'?'mark':'pattern';
  const o=brandTabPicks(pomegranateDemoProfile,tab,plain,'');assert.equal(o.current,plain[key]);assert.notEqual(o.next,o.current);
  assert.ok(!o.more.includes(o.current!)&&!o.more.includes(o.next));assert.equal(o.more.length,rankedBrandOptions(pomegranateDemoProfile,tab).length-2);
 }
 assert.equal(brandOptionName('Logo',4),'Sun and name');assert.equal(brandCurrentName({palette:0,font:0,mark:4,pattern:0},'Logo'),'Sun and name');
 const tsx=readFileSync(new URL('../src/RefinedBrandFlow.tsx',import.meta.url),'utf8');
 // The current card is pressed and says it is in use; Logo pick and More samples render BrandLogo with the farm name.
 assert.match(tsx,/selected`\} aria-pressed=\{true\}/);assert.match(tsx,/In your brand now/);assert.match(tsx,/'logos'/);
 assert.match(tsx,/refined-logo-sample"[^>]*><BrandLogo selection=\{\{\.\.\.withoutTheme\(selection,'Logo'\),mark:index\}\} name=\{profile\.farmName\}/);
 assert.match(tsx,/tab==='Logo'\?<BrandLogo selection=\{\{\.\.\.withoutTheme\(selection,'Logo'\),mark:index\}\} name=\{profile\.farmName\}/);
 assert.doesNotMatch(tsx,/<BrandMark selection=\{\{\.\.\.selection,mark:index\}\}/);
 for(const [file,rule] of [['brand-refined.css','.refined-sprout-label'],['onboarding-added.css','.farm-sprout-label'],['packaging-v3.css','.pv3-sprout-label']])assert.match(readFileSync(new URL(`../src/${file}`,import.meta.url),'utf8'),new RegExp(rule.replace('.','\\.')+'\\{[^}]*gap:8px'));
});

test('Fix 7b: card 2 looks different from card 1, the look theme option stays reachable, reference lines share one format',async()=>{
 const {pomegranateDemoProfile:mei}=await import('../shared/branding.ts');
 const {brandTabPicks,brandCurrentName,withThemeOption,withoutTheme}=await import('../shared/brandRefined.ts');
 const {referenceLine,quoteExcerpt,farmBrandAnchor}=await import('../shared/brandFarmContext.ts');
 const {readFileSync}=await import('node:fs');
 const look=makeBrandLooks(mei)[0].selection;
 // Orchard warmth's logo face is Fraunces, so card 2 on Type skips Fraunces for Caprasimo; Fraunces stays in More.
 const type=brandTabPicks(mei,'Type',look,'',look);assert.equal(brandLogoFonts[type.next],'Caprasimo');assert.ok(type.more.includes(brandLogoFonts.indexOf('Fraunces')));assert.equal(type.theme,null);
 // Switching away on each tab puts the look's theme option first in More; tapping it restores the theme choice.
 for(const tab of ['Type','Logo','Pattern'] as const){
  const before=brandTabPicks(mei,tab,look,'',look);const key=tab==='Type'?'font':tab==='Logo'?'mark':'pattern';
  const switched={...withoutTheme(look,tab),[key]:before.next};
  const after=brandTabPicks(mei,tab,switched,'',look);assert.ok(after.theme,`${tab} theme option offered`);assert.equal(after.current,before.next);
  const restored=withThemeOption(switched,after.theme!);assert.equal(brandCurrentName(restored,tab),brandCurrentName(look,tab));
  assert.equal(brandTabPicks(mei,tab,restored,'',look).theme,null);
 }
 // One format: Label: “quote” with nothing after; a period is added inside when the text has none; long text is cut at a word.
 assert.equal(referenceLine('Your philosophy',mei.philosophy),'Your philosophy: “Let each fruit ripen on the tree, and pick it only when it is ready.”');
 assert.equal(referenceLine('Your story','Ripe.'),'Your story: “Ripe.”');
 const long=farmBrandAnchor(mei,0);assert.ok(long.endsWith('…”'),long);assert.ok(!/”\./.test(long));
 const cut=quoteExcerpt(mei.story).slice(0,-1);assert.ok(mei.story.startsWith(cut)&&/[\s,]/.test(mei.story[cut.length]),cut);
 for(const index of [0,1,2])assert.ok(!/”\./.test(farmBrandAnchor(mei,index)));
 assert.equal(quoteExcerpt('word '.repeat(40),20),'word word word word…');
 const tsx=readFileSync(new URL('../src/RefinedBrandFlow.tsx',import.meta.url),'utf8');assert.match(tsx,/referenceLine\(themeSource\.label,themeSource\.quote\)/);
 const board=readFileSync(new URL('../src/BrandBoard.tsx',import.meta.url),'utf8');assert.match(board,/selection\.wordmark\?<div className="refined-board-row thirds wordmark-row">/);assert.match(board,/#fcfcfa/);
});

test('Logo board shows the whole logo in every cell, never a bare mark',async()=>{
 const {readFileSync}=await import('node:fs');const board=readFileSync(new URL('../src/BrandBoard.tsx',import.meta.url),'utf8');
 const logo=board.slice(board.indexOf("focus==='Logo'"),board.indexOf("focus==='Pattern'"));
 assert.ok(!logo.includes('<BrandMark'));assert.equal((logo.match(/<BrandLogo/g)||[]).length,7);
});
