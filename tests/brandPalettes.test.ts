import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BRAND_CREAM,BRAND_PALETTE_LIBRARY,brandPaletteFor,contrast,oklch,photoHueGroups,textOnMain,paletteIndex} from '../shared/brandPalettes.ts';
import {LOOK_THEMES,PATTERN_FILE,TYPE_SYSTEMS,recolourTile,themePalettes,tileInner,brandBandFor} from '../shared/brandLook.ts';
import {brandColours,brandLogoFace,makeBrandLooks,makeRefinedBrand,newRefinedBrandWork,restoreRefinedBrandWork,validBrandSelection,withoutTheme,withPreset,applyFarmPalette} from '../shared/brandRefined.ts';
import {farmThemeRanking} from '../shared/brandFarmContext.ts';
import {pomegranateDemoProfile} from '../shared/branding.ts';
import {APP_FONTS} from '../shared/packOptions.ts';

// extractPalette(…, 8) on public/demo-v3/delima-orchard.jpg downsampled to 256 px, as the brand step reads it.
const ORCHARD=[{hex:'#4d5520',share:.224},{hex:'#646839',share:.198},{hex:'#81863d',share:.176},{hex:'#2d370f',share:.168},{hex:'#aea061',share:.094},{hex:'#e4e3db',share:.056},{hex:'#46170b',share:.044},{hex:'#923e39',share:.039}];
const name=(i:number)=>BRAND_PALETTE_LIBRARY[i].name;

test('the palette library has the 12 approved sets, and text on every main reads at 4.5:1 or better',()=>{
 assert.deepEqual(BRAND_PALETTE_LIBRARY.map(s=>s.name),['Pomegranate','Cocoa','Papaya','Ochre','Honey','Lime','Leaf','Herb','Lagoon','Harbour','Butterfly pea','Dragon fruit']);
 for(const set of BRAND_PALETTE_LIBRARY){
  const text=textOnMain(set);
  assert.ok(text===BRAND_CREAM||text===set.ink,set.name);
  assert.ok(contrast(text,set.main)>=4.5,`${set.name} ${contrast(text,set.main).toFixed(2)}`);
  assert.ok(contrast(set.ink,BRAND_CREAM)>=4.5,`${set.name} ink on cream`);
  for(const hex of [set.main,set.accent,set.ink,set.tint])assert.ok(!/^#(?:000000|ffffff)$/i.test(hex),`${set.name} ${hex}`);
 }
 // Cream on the bright sets would fail, so they carry their ink (palettes-lib.png).
 assert.deepEqual(BRAND_PALETTE_LIBRARY.filter(s=>textOnMain(s)!==BRAND_CREAM).map(s=>s.name),['Papaya','Ochre','Honey','Lime']);
});
test('brandPaletteFor picks the nearest set by hue; a muted colour skips the three vivid sets',()=>{
 BRAND_PALETTE_LIBRARY.forEach((set,i)=>assert.equal(brandPaletteFor(oklch(set.main).h),i,set.name));
 assert.equal(name(brandPaletteFor(oklch('#9bb52a').h,true)),'Leaf');
 assert.equal(name(brandPaletteFor(oklch('#e8b024').h,true)),'Ochre');
});
test('Mei’s orchard photo: fruit red, basket warm and leaf green are three hue groups, the red one first',()=>{
 const groups=photoHueGroups(ORCHARD);
 assert.deepEqual(groups.map(g=>g.role),['red','green','warm']);
 // Near-white and the very dark leaf shadow are ignored; the red group is represented by its most saturated swatch.
 assert.equal(groups[0].hex,'#923e39');
 assert.ok(groups.every(g=>g.hex!=='#e4e3db'&&g.hex!=='#2d370f'));
});
test('Mei’s orchard photo maps fruit red to Pomegranate, warm to Ochre and green to Leaf',()=>{
 const themes=farmThemeRanking(pomegranateDemoProfile).slice(0,3).map(t=>t.name);
 assert.deepEqual(themes,['Orchard warmth','Made with care','Fresh from the farm']);
 const p=themePalettes(themes,ORCHARD);
 assert.deepEqual(themes.map(t=>name(p[t])),['Pomegranate','Ochre','Leaf']);
 // No photo: each theme's own default set, which is the same here.
 assert.deepEqual(themes.map(t=>name(themePalettes(themes)[t])),['Pomegranate','Ochre','Leaf']);
});
test('a theme whose hue is missing from the photo takes the next unused group, in score order',()=>{
 const themes=['Orchard warmth','Made with care','Fresh from the farm'];
 // Red fruit and a blue sky only: Made with care has no warm group, so it takes blue; Fresh from the farm gets its default.
 const p=themePalettes(themes,[{hex:'#9a2b2b',share:.2},{hex:'#3a64a8',share:.5}]);
 assert.deepEqual(themes.map(t=>name(p[t])),['Pomegranate','Harbour','Leaf']);
});
test('Mei’s three looks: her top three themes, her own sentences, the approved type systems and patterns',()=>{
 const looks=makeBrandLooks(pomegranateDemoProfile,'',ORCHARD);
 assert.deepEqual(looks.map(l=>l.name),['Orchard warmth','Made with care','Fresh from the farm']);
 assert.deepEqual(looks.map(l=>l.reason),[
  'Based on your philosophy: “Let each fruit ripen on the tree, and pick it only when it is ready”',
  'Based on your story: “We still pick every fruit by hand when the skin turns deep red, and bring them to the Sunday market ourselves”',
  'Based on your growing practices: “Fresh and seasonal”']);
 const said=JSON.stringify(pomegranateDemoProfile);for(const l of looks)assert.ok(said.includes(l.source!.quote));
 assert.deepEqual(looks.map(l=>brandColours(l.selection).name),['Pomegranate','Ochre','Leaf']);
 assert.deepEqual(looks.map(l=>[l.selection.typeSystem,l.selection.tile,l.selection.wordmark]),LOOK_THEMES.map(t=>[t,t,true]));
 const faces=looks.map(l=>brandLogoFace(l.selection));
 assert.deepEqual(faces.map(f=>f.family),['Fraunces Variable','Caprasimo','Archivo Variable']);
 assert.match(faces[0].variation!,/'SOFT' 100/);assert.equal(faces[2].stretch,'72%');assert.equal(faces[2].weight,820);assert.equal(faces[2].upper,true);
 assert.deepEqual(LOOK_THEMES.map(t=>TYPE_SYSTEMS[t].bodyFace.family),['Instrument Sans','Hanken Grotesk','Archivo Variable']);
 // No script faces and no app faces anywhere in these type systems.
 for(const t of LOOK_THEMES)for(const f of Object.values(TYPE_SYSTEMS[t]).filter(v=>typeof v==='object'))
  assert.ok(!(APP_FONTS as readonly string[]).includes((f as {family:string}).family)&&!/Oleo|Courgette|Grand Hotel|Yellowtail|Kaushan|Lora/.test((f as {family:string}).family));
 for(const l of looks)assert.ok(validBrandSelection(l.selection));
});
test('the photo reaches the looks when the extraction finishes, and a request can bring a theme forward',()=>{
 const work=newRefinedBrandWork(pomegranateDemoProfile),next=applyFarmPalette(work,pomegranateDemoProfile,ORCHARD);
 assert.deepEqual(next.looks.map(l=>brandColours(l.selection).name),['Pomegranate','Ochre','Leaf']);
 assert.deepEqual(next.selection,next.looks[0].selection);
 const asked=makeBrandLooks(pomegranateDemoProfile,'Keep it fresh and botanical');
 assert.equal(asked[0].name,'Fresh from the farm');assert.equal(asked[0].reason,'Based on your request: “Keep it fresh and botanical”');
});
test('picking on a tab drops only that tab’s theme choice; kits keep theme choices and restore cleanly',()=>{
 const s=makeBrandLooks(pomegranateDemoProfile)[0].selection;
 assert.equal(withoutTheme(s,'Type').typeSystem,undefined);assert.equal(withoutTheme(s,'Type').tile,'Orchard warmth');
 assert.equal(withoutTheme(s,'Pattern').tile,undefined);assert.equal(withoutTheme(s,'Logo').wordmark,undefined);
 assert.equal(withPreset(s,2).library,undefined);assert.equal(withPreset(s,2).typeSystem,'Orchard warmth');
 assert.equal(validBrandSelection({...s,library:12}),false);assert.equal(validBrandSelection({...s,typeSystem:'Golden harvest'}),false);
 const work=newRefinedBrandWork(pomegranateDemoProfile);const kit=makeRefinedBrand(work,pomegranateDemoProfile);
 assert.deepEqual(kit.refined.selection,work.selection);assert.equal(kit.headingFont,'Fraunces Variable');
 assert.deepEqual(kit.concept.colors,['#b42a22','#fbf6ea','#3e1012']);assert.ok(!kit.concept.packaging.includes('·'));
 assert.deepEqual(restoreRefinedBrandWork(JSON.parse(JSON.stringify(work)),pomegranateDemoProfile),work);
});
test('pattern tiles: no export background, recoloured only for another set',()=>{
 for(const t of LOOK_THEMES){
  const raw=readFileSync(new URL(`../shared/templates/patterns/${PATTERN_FILE[t]}.svg`,import.meta.url),'utf8');
  assert.ok(!/#E5E5E5/i.test(raw),t);
  assert.equal(recolourTile(raw,t,BRAND_PALETTE_LIBRARY[paletteIndex(t==='Orchard warmth'?'Pomegranate':t==='Made with care'?'Ochre':'Leaf')]),raw);
  const harbour=recolourTile(raw,t,BRAND_PALETTE_LIBRARY[paletteIndex('Harbour')]);
  assert.ok(harbour.toLowerCase().includes('#2f5f9e'),t);
  const inner=tileInner(raw);assert.ok(!inner.includes('<svg')&&!inner.includes('clip-path')&&!inner.includes('fill="white"'));
  assert.equal(brandBandFor(raw,t,BRAND_PALETTE_LIBRARY[0]).background,'#b42a22');
 }
});
