# Packaging mechanism (packaging-v3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the faked "photo → finished box" step with a real pipeline: colours and a cut-out are taken from the farmer's own photos, a line is picked verbatim from the farm profile, and the packaging is composed by rules into a fixed zone (what shoppers check) and a farm zone (what the farmer can change).

**Architecture:** Pure, tested modules in `shared/` do the deciding (colour extraction, saturation floor, photo quality, line choice, packaging spec, SVG render). Thin browser code in `src/` reads pixels, runs the background cut-out and shows the editor. AI is used only where it already is (photo reading, `api/analyze.ts`) plus one new call that picks a sentence from the profile; it never writes copy or draws.

**Tech Stack:** React 19 + Vite + TypeScript, `node --test` for tests (TS run directly), OpenAI Responses API through `api/*.ts`, one new dependency for in-browser background removal.

**Spec:** `docs/superpowers/specs/2026-12-01-packaging-mechanism-design.md`

## Global Constraints

- Work on branch `packaging-v3` only. Never touch `main`, `dev` or other team branches. Commit locally; do not push until Ziwen says so.
- Fixed zone = product name, quantity, ingredients, allergens, origin. Always present, never removable, contrast ≥ 4.5:1 (reuse `contrastRatio` / `readableBrandInk` from `shared/brandRefined.ts`).
- Missing fixed-zone facts are never guessed and never default to "no allergens"; they show as a visible gap for the farmer to fill.
- Origin comes from the farmer's own `profile.location` (editable). Never from the photo.
- The farm line is a verbatim sentence from `profile.philosophy` or `profile.story`, shown as said by the farmer. Growing-practice marks come only from `profile.growingPractices`.
- No AI-drawn artwork. Image = farmer's photo cut out; if quality fails, fall back to colour blocks and type. Farmer can switch manually.
- Colours: brand signature colour from the farm photo; product main colour from the product photo. Saturation floor applies to both.
- Package text (product name, fixed zone) uses a clean sans. Logo font is the farmer's choice, recommended by brand positioning, script and clean both offered.
- Two layouts: `land` (E: colour bands from the farm palette, info in a fixed badge) and `product` (F: product colour field, info in a fixed bottom strip).
- No pure `#ffffff` / `#000000` in new design values.

## Review Focus

1. A product photo with no usable colour (white plate, grey background): the extracted main colour must still pass the saturation floor and contrast, not produce grey-on-grey. → test in Task 1.
2. A farm with no farm photo: brand colour falls back to the product photo palette; `land` layout still renders. → test in Task 4.
3. Long product names and long ingredient lists: text must wrap inside the badge/strip, not overflow or shrink below the minimum size. → test in Task 4.
4. Profile with empty philosophy and story: no line is shown, nothing is invented. → test in Task 3.
5. Products saved before v3 (with `labelTemplate` / `designTweaks`) must open and render in the new system. → test in Task 6.

---

### Task 1: Colour extraction and saturation floor

**Files:**
- Create: `shared/packColour.ts`
- Test: `tests/packColour.test.ts`

**Interfaces:**
- Produces:
  - `type Swatch={hex:string;share:number}` (share 0–1, sums to ~1)
  - `extractPalette(pixels:Uint8ClampedArray,count?:number):Swatch[]` — RGBA input, default `count=5`, sorted by share, skips pixels with alpha < 128.
  - `liftSaturation(hex:string,floor?:number):string` — HSL; if S < floor raise S to floor; default `SATURATION_FLOOR=0.45`; also clamp L to 0.25–0.75.
  - `mainColour(swatches:Swatch[]):string` — the largest swatch that is not near-white/near-grey (S<0.12 or L>0.92), passed through `liftSaturation`; if none, lift the largest.

- [ ] **Step 1: Write the failing tests**

```ts
test('palette groups pixels and reports share',()=>{
 const px=pixels([[200,30,40,255],60],[[250,250,250,255],40]);
 const p=extractPalette(px,2);
 assert.equal(p.length,2);assert.ok(Math.abs(p[0].share-.6)<.05);
});
test('transparent pixels are ignored',()=>{ /* all alpha 0 except one red block → single red swatch */ });
test('grey photo still gives a coloured main colour',()=>{
 const m=mainColour(extractPalette(pixels([[128,128,130,255],100])));
 assert.ok(saturation(m)>=.45);
});
test('white plate is skipped for the fruit colour',()=>{
 const m=mainColour(extractPalette(pixels([[248,248,246,255],70],[[190,35,50,255],30])));
 assert.ok(hue(m)<20||hue(m)>340);
});
test('lifted colours never become pure white or black',()=>{ /* liftSaturation('#000000'), ('#ffffff') not in [#000000,#ffffff] */ });
```
(`pixels`, `saturation`, `hue` are small helpers at the top of the test file.)

- [ ] **Step 2: Run** `node --test tests/packColour.test.ts` — Expected: FAIL, module not found.
- [ ] **Step 3: Implement** with k-means on RGB (fixed seed: initial centroids from evenly spaced sorted pixels, 8 iterations) so results are reproducible.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Packaging v3: colour palette, main colour and saturation floor"`

---

### Task 2: Photo quality check

**Files:**
- Create: `shared/photoQuality.ts`
- Test: `tests/photoQuality.test.ts`

**Interfaces:**
- Produces:
  - `type PhotoCheck={ok:true}|{ok:false;reason:'dark'|'blurry'|'cutout'}`
  - `assessPhoto(input:{pixels:Uint8ClampedArray;width:number;height:number;mask?:Uint8ClampedArray}):PhotoCheck`
  - Constants: `MIN_BRIGHTNESS=0.22` (mean luminance 0–1), `MIN_SHARPNESS=60` (variance of Laplacian on greyscale), `CUTOUT_RANGE=[0.08,0.9]` (share of mask pixels kept; outside → `'cutout'`).

- [ ] **Step 1: Write failing tests:** `'dark photo falls back'` (all pixels 20,20,20 → reason `'dark'`); `'flat photo is blurry'` (uniform mid colour → `'blurry'`); `'checkerboard with good mask passes'` → `{ok:true}`; `'mask that keeps almost nothing fails'` (mask share 0.02 → `'cutout'`).
- [ ] **Step 2: Run** `node --test tests/photoQuality.test.ts` — FAIL.
- [ ] **Step 3: Implement** checks in order dark → blurry → cutout.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `"Packaging v3: photo quality check with fallback reasons"`

---

### Task 3: Farm line, picked verbatim

**Files:**
- Create: `shared/farmLine.ts`, `api/farmLine.ts`
- Modify: `server/dev.ts` (route `/api/farm-line` like the existing ones)
- Test: `tests/farmLine.test.ts`

**Interfaces:**
- Produces:
  - `candidateLines(profile:FarmerProfile):{source:'philosophy'|'story';text:string}[]` — split on sentence ends, trim, keep 3–90 characters, philosophy first.
  - `validFarmLine(profile:FarmerProfile,text:string):boolean` — true only if `text` equals one candidate exactly.
  - `pickFarmLine(profile:FarmerProfile,choice?:number):{source:'philosophy'|'story';text:string}|null` — uses `choice` if valid index, else 0; `null` when no candidates.
  - `farmLineSchema` (JSON schema `{index:integer}`) and `farmLineInstructions` (pick the sentence that best shows how the farm grows or what it cares about; return only the index; never rewrite).
  - `POST /api/farm-line` body `{profile}` → `{index:number}`; on any failure the client uses `pickFarmLine(profile)`.

- [ ] **Step 1: Write failing tests:** sample profile (`shared/branding.ts` `sampleProfile`) gives first candidate `"Care for the soil, grow with the seasons, and keep good food close to home."` with source `'philosophy'`; `validFarmLine` rejects a reworded line (`"We care for the soil."`); empty philosophy and story → `pickFarmLine` returns `null`; out-of-range `choice` falls back to 0.
- [ ] **Step 2: Run** `node --test tests/farmLine.test.ts` — FAIL.
- [ ] **Step 3: Implement** `shared/farmLine.ts`; `api/farmLine.ts` follows `api/analyze.ts` (same model env var, `store:false`, strict schema), and validates the returned index with `pickFarmLine` before replying.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `"Packaging v3: farm line chosen verbatim from the profile"`

---

### Task 4: Packaging spec and SVG render (E and F)

**Files:**
- Create: `shared/packaging.ts`
- Test: `tests/packaging.test.ts`

**Interfaces:**
- Consumes: `Swatch`, `mainColour`, `liftSaturation` (Task 1); `pickFarmLine` result type (Task 3); `contrastRatio`, `readableBrandInk` (`shared/brandRefined.ts`).
- Produces:
  - `type PackLayout='land'|'product'`; `type PackImage='photo'|'plain'`
  - `type PackDesign={layout:PackLayout;image:PackImage;line:string|null}` (line = verbatim text or null)
  - `type PackShape='carton'|'jar'`; `packShapeFor(category:string):PackShape` — Fruit, Vegetables → carton; everything else → jar.
  - `type PackInputs={product:ProductDraft;profile:FarmerProfile;brandColour:string;logoFont:string;farmPalette:Swatch[];productPalette:Swatch[];cutout:string|null;design:PackDesign}`
  - `type PackSpec={shape:PackShape;layout:PackLayout;colours:{main:string;signature:string;ink:string;bands:string[]};fixed:{label:string;value:string;missing:boolean}[];farm:{name:string;logoFont:string;line:string|null;practices:string[];image:string|null}}`
  - `resolvePackaging(i:PackInputs):PackSpec` — fixed rows in order Product, Quantity, Ingredients, Allergens, Origin; empty value → `missing:true` and value `"Add before publishing"`; origin = `profile.location`; `farmPalette` empty → use `productPalette` for bands; `design.image==='photo'` but `cutout===null` → `image:null`; line kept only if `validFarmLine`.
  - `renderPackagingSvg(spec:PackSpec):string` — 960-wide front panel; `land` = 4–5 organic vertical bands from `colours.bands` + centred hexagon badge in `#fbf6ea` holding farm name, product name, fixed rows; `product` = `colours.main` field, cut-out (if any) top-right, product name large, farm line pill, bottom strip in `#fbf6ea` with fixed rows. Both layouts show up to 3 `farm.practices` as small marks in the farm zone (farmer's own tags only). Text in the brand's clean sans (`Bricolage Grotesque`); farm name in `logoFont`. All user text escaped (reuse the escape in `renderLabelSvg.ts`, move it to a shared helper).
  - Constants: `MIN_TEXT=22` (SVG units at 960 width), wrap widths per layout.

- [ ] **Step 1: Write failing tests:**
  - every fixed row label appears in both layouts' SVG;
  - missing allergens render `"Allergens: Add before publishing"` and never `"No allergens"`;
  - origin equals `"Singapore"` for `sampleProfile`;
  - for 6 brand colours × 2 layouts, every text/background pair in the spec has `contrastRatio ≥ 4.5`;
  - no `font-size` in the SVG below `MIN_TEXT`;
  - a 120-character product name and a 300-character ingredient list produce more `<tspan>` lines, all with `x` inside the badge/strip bounds;
  - `farmPalette:[]` still yields 4+ bands;
  - `image:'photo'` with `cutout:null` has no `<image`;
  - a line not in the profile is dropped;
  - `<script>` in the product name is escaped.
- [ ] **Step 2: Run** `node --test tests/packaging.test.ts` — FAIL.
- [ ] **Step 3: Implement** `resolvePackaging` then `renderPackagingSvg`. Band paths: deterministic wavy verticals (seed from product name) so the same product always draws the same bands.
- [ ] **Step 4: Run** — PASS. Also `npm test` — all existing tests still pass.
- [ ] **Step 5: Commit** `"Packaging v3: packaging spec and E/F renderer"`

---

### Task 5: Brand step — signature colour from the farm photo, logo fonts by positioning

**Files:**
- Modify: `shared/brandRefined.ts` (fonts list, selection, `makeRefinedBrand`, ranking), `shared/brandFarmContext.ts` (Type ranking), `src/RefinedBrandFlow.tsx` (Colour tab), `src/fonts` imports where Courgette etc. are imported
- Create: `src/photoPixels.ts`
- Test: `tests/brandRefined.test.ts` (extend)

**Interfaces:**
- Consumes: `extractPalette`, `liftSaturation` (Task 1).
- Produces:
  - `brandLogoFonts` becomes the 6 scripts plus `'Bricolage Grotesque'`, `'Bree Serif'`, `'Lora'` (already installed via `@fontsource`); `validBrandSelection` uses `brandLogoFonts.length`.
  - `BrandSelection` gains optional `signature?:string` (hex). `makeRefinedBrand` uses `liftSaturation(signature)` as `colors[0]` when present, light = signature mixed 85% toward `#fbf6ea`; else the old palette (back-compat).
  - `brandSignatureOptions(farmPalette:Swatch[]):string[]` — up to 5 lifted swatches, near-duplicates removed.
  - Type ranking: `designStyle==='Minimal'` or request matching `/clean|modern|simple/` puts the three clean fonts first; `/hand|warm|family|craft/` puts scripts first.
  - `src/photoPixels.ts`: `readPixels(dataUrl:string,max?:number):Promise<{pixels:Uint8ClampedArray;width:number;height:number}>` — draws to a canvas at most `max=256` px wide.
- UI: Colour tab shows "From your farm photos" swatches from `brandSignatureOptions` (farm photos, else product photos); the six presets stay only as a fallback row when there are no photos.

- [ ] **Step 1: Write failing tests:** a selection with `signature:'#7a7a7a'` gives `colors[0]` with saturation ≥ 0.45; old saved selection without `signature` restores unchanged; font index 8 (`Lora`) is valid, 9 is not; Minimal profile ranks a clean font first in `rankedBrandOptions(profile,'Type')`.
- [ ] **Step 2: Run** `node --test tests/brandRefined.test.ts` — FAIL.
- [ ] **Step 3: Implement** shared changes, then the Colour tab.
- [ ] **Step 4: Run** `npm test` — PASS. Manual: `npm run dev`, go through brand step with a farm photo, swatches appear and the brand board uses the picked colour.
- [ ] **Step 5: Commit** `"Packaging v3: brand colour from farm photos, clean logo fonts"`

---

### Task 6: Photo pipeline, packaging editor and flow wiring

**Files:**
- Create: `src/photoPipeline.ts`, `src/PackagingEditorV3.tsx`, `src/packaging-v3.css`
- Modify: `package.json` (add `@imgly/background-removal`), `shared/productFlow.ts` (`ProductDraft.pack`, `restoreProductWork`, `labelSvg`), `src/ProductFlowV2.tsx` (packaging and "Make it yours" screens), `src/shopCovers.ts`
- Test: `tests/productFlow.test.ts` (extend)

**Interfaces:**
- Consumes: Tasks 1–5.
- Produces:
  - `runPhotoPipeline(dataUrl:string):Promise<{palette:Swatch[];cutout:string|null;check:PhotoCheck}>` — pixels → palette; background removal → mask → `assessPhoto`; cutout only when `check.ok`.
  - `ProductDraft.pack?:PackDesign`.
  - `restoreProductWork` migrates: old `labelTemplate`/`designTweaks` without `pack` → `pack={layout:'product',image:'photo',line:null}`; invalid `pack` dropped.
  - `labelSvg(product,profile,brand)` renders through `resolvePackaging` + `renderPackagingSvg` (so print files, shop covers and the brand page preview all use v3).
  - `PackagingEditorV3` props `{spec:PackSpec;design:PackDesign;lines:{source:string;text:string}[];photoNote:string|null;onChange:(d:PackDesign)=>void}` — controls: layout (The land / The product), image (Photo / Colour only, with the fallback reason shown when photo was turned off automatically), line (pick from `lines` or none). Shows "From your brand" for colours and fonts, not editable here.
- The old three templates and `DesignEditor` theme picker are no longer reachable from the product flow.

- [ ] **Step 1: Write failing tests:** a saved v2 draft with `labelTemplate:'minimal'` restores with `pack.layout==='product'`; `labelSvg` output for a demo product contains `"Origin"` and no `botanical` motif path.
- [ ] **Step 2: Run** `node --test tests/productFlow.test.ts` — FAIL.
- [ ] **Step 3: Implement** shared changes, then pipeline, editor and wiring. Run the farm-line request once per product when the packaging screen opens.
- [ ] **Step 4: Run** `npm test` and `npm run build` — PASS. Manual in `npm run dev`: add a product with a real photo; check both layouts, photo/colour toggle, a blurry photo falls back with its reason, line choice, missing allergens show the gap.
- [ ] **Step 5: Commit** `"Packaging v3: photo pipeline, editor and product flow"`

---

### Task 7: Demo mode on fixed real photos

**Blocked until Ziwen confirms the photo source** (candidate: `fix/mobile-voice-drawer` 44c24ea pomegranate harvest and orchard photos; confirm who took them and that they can be used).

**Files:**
- Create: `public/demo-v3/product.jpg`, `public/demo-v3/farm.jpg`, `public/demo-v3/analysis.json`, `scripts/recordDemoAnalysis.ts`
- Modify: `src/ProductScanner.tsx` (showcase path), `shared/showcaseProduct.ts` (remove the generated box image and `showcasePackaging`), `tests/showcaseProduct.test.ts`

**Interfaces:**
- `scripts/recordDemoAnalysis.ts` calls `/api/analyze` once on `product.jpg` and saves the real response to `analysis.json` (recorded AI output, so the demo repeats exactly).
- Demo mode: the scanner uses `product.jpg` + `analysis.json`; colours, cut-out, quality and render run live on the fixed photos; the farm palette comes from `farm.jpg`.

- [ ] **Step 1: Update** `tests/showcaseProduct.test.ts`: showcase no longer exposes a packaging image; demo analysis JSON passes `validateAnalysis`.
- [ ] **Step 2: Run** `node --test tests/showcaseProduct.test.ts` — FAIL.
- [ ] **Step 3: Implement**; run the record script once with the API key from the user's `.env.local` (the user runs it if a key is needed).
- [ ] **Step 4: Run** `npm test`, `npm run build` — PASS. Manual: demo add-product twice gives the identical packaging.
- [ ] **Step 5: Commit** `"Packaging v3: demo runs the real pipeline on fixed photos"`

---

### Task 8: Whole-flow check and hand-off

- [ ] **Step 1:** `npm test` and `npm run build` — all pass.
- [ ] **Step 2:** Walk onboarding → brand → add product → packaging → preview → live in `npm run dev`; screenshot each packaging state for Ziwen.
- [ ] **Step 3:** Show Ziwen the screenshots; collect visual changes (fonts, badge shape) before anything is pushed.
- [ ] **Step 4:** Note for the portfolio follow-up: which parts are real (list per module) so the page text claims only those.

---

## Amendment (2026-12-01): Figma templates, base forms × base layouts × theme fonts

Spec sections “模板改由 Figma 设计”, “示范石榴农民与包装形状”, “包装字体跟农场调性走”, “两层基础：形状 × 版式” supersede Task 4's renderer layouts (`land`/`product`) and Task 6's `PackagingEditorV3`. Task 4's `resolvePackaging` fixed-row logic and Tasks 1–3, 5 stay. Task 6 is replaced by Tasks 9 and 10. Task 7 (demo) still blocked on the photo source; it will also switch the add-product demo to the demo pomegranate farmer.

Templates (exported from Figma file Xcn9gKZSL7In0cC561xYMM, page “Code templates (export)”) live in `shared/templates/`:
- Surfaces, layer names as SVG ids: `surface-{full|stamp|split|type}-{band|sticker}.svg` (band 1280×180 = 320×45 mm; sticker 400×440). Slots: `slot/logo`, `brand/mark`, `slot/name`, `slot/fixed/quantity` (front), `slot/line`, `slot/line/by`, `label/{quantity,origin,ingredients,allergens}`, `slot/fixed/{quantity,origin,ingredients,allergens}` (label), `label/panel`, `fill/light`, `art/rule-N`. The `type` layout has no `slot/line`.
- Template colours to remap: `#5A1018` → product main, `#8F2926` → accent, `#F3DCD6` → light tint. `#FBF6EA` cream and `#1D2B1F` ink are fixed. Template fonts: name `Fraunces` 900, body `Instrument Sans`, logo `Oleo Script`.
- Forms 800×800: `form-{cradle|bag|tray|box}.svg` with `slot/surface` (cradle and tray: a curved path; bag and box: a rect) and `slot/photo` (tray: `slot/photo-1..3`), grey `#808080` placeholders.

### Task 9: Template engine, form rule and recommended options

**Files:**
- Create: `shared/packTemplates.ts`, `shared/packOptions.ts`, `shared/templates/index.ts` (imports the SVGs as strings via Vite `?raw`; tests read them with `fs`)
- Modify: `shared/brandFarmContext.ts` (export a ranking with evidence), `shared/branding.ts` (add `pomegranateDemoProfile`)
- Test: `tests/packTemplates.test.ts`, `tests/packOptions.test.ts`

**Interfaces:**
- `type PackForm='cradle'|'bag'|'tray'|'box'`; `type PackLayoutV3='full'|'stamp'|'split'|'type'`; `type PackFonts={name:string;nameWeight:number;body:string;line?:string;lineStyle?:'italic'}`.
- `formFor(p:{name:string;category:string;quantity:string;gift?:boolean}):{recommended:PackForm;allowed:PackForm[]}` — count = first integer in `quantity` (default 1). Rule order: `gift` → box; count 2–6 → tray; count 1 and name matches `LARGE_FIRM` (pomegranate, mango, papaya, pineapple, melon, watermelon, pomelo, grapefruit, durian, coconut, jackfruit, dragon fruit, avocado) → cradle; else bag. `allowed` = all four minus `tray` when count < 2. Only for categories Fruit, Vegetables, Herbs; other categories return `null` (keep the existing renderer for now).
- `surfaceFor(form):'band'|'sticker'` — cradle, tray → band; bag, box → sticker.
- `brandFarmContext.ts`: `farmThemeRanking(profile):{name:string;score:number;evidence:{label:string;text:string}}[]` — same scoring as `farmBrandPrompts`; ties: theme matching “What you grow” first, then theme list order; evidence = highest-weight matching source and its matching sentence (verbatim).
- `THEME_STYLE: Record<ThemeName,{layout:PackLayoutV3;fonts:PackFonts}>` — exact table:
  Orchard warmth full Fraunces 900 / Instrument Sans; Golden harvest full Corben 700 / Work Sans; Made with care stamp Young Serif 400 / Work Sans, line Instrument Serif italic; Rooted in tradition stamp Gloock 400 / Libre Franklin; A neighbourly welcome stamp Shrikhand 400 / Hanken Grotesk; Fresh from the farm split Archivo 900 / Archivo; Close to nature split Epilogue 800 / Epilogue; Botanical colour split Petrona 900 / DM Sans; Quiet simplicity type Manrope 800 / Manrope; Coastal calm type Sora 700 / Sora.
  `APP_FONTS=['Bricolage Grotesque','Bree Serif','Palanquin','Figtree','Lato','Silom']` — no `THEME_STYLE` font may be in it (test).
- `packOptions(profile):{theme:string;layout:PackLayoutV3;fonts:PackFonts;why:{label:string;quote:string}|null;recommended:boolean}[]` — exactly 3: top 3 ranked themes; fewer than 3 → fill from `['Fresh from the farm','Made with care','Quiet simplicity']` not already used, `why:null`. First is `recommended`.
- `type SurfaceValues={farmName:string;logoFont:string;markSvg:string;name:string;quantity:string;line:string|null;lineBy:string|null;fixed:{quantity:string;ingredients:string;allergens:string;origin:string};colours:{main:string;accent:string;light:string};fonts:PackFonts}` (fixed values already resolved; empty → `MISSING` from `shared/packaging.ts`).
- `fillSurface(svg:string,v:SurfaceValues,measure?:(text:string,font:string,size:number,weight:number)=>number):{svg:string;nameTruncated:boolean;missing:string[]}` — string-based (no DOM): remap colours; set `font-family`/`font-weight` on `slot/name` (fonts.name), on `slot/logo` (logoFont), on `slot/line` (fonts.line ?? fonts.body, italic if set), on every `label/*`, `slot/fixed/*`, `slot/line/by` (fonts.body); replace text in each slot, keeping the first `<tspan>`'s x/y; `slot/line` re-wraps into tspans at the template's line height within its box width; label values re-wrap within the column width; `slot/name` shrinks from template size down to `NAME_MIN` (band 40, sticker 32) until it fits the template's box width, then truncates with “…” and sets `nameTruncated`; `line===null` removes `slot/line` and `slot/line/by`; `brand/mark` group contents replaced by `markSvg` scaled into the same box; all text XML-escaped. Box widths come from a per-template constant table measured from the SVGs (name box = surface segment width minus 2×32 for band front, 336 for sticker).
- Contrast: `fillSurface` darkens `main` (keep hue) until cream on main ≥ 4.5, and `accent` until accent on cream ≥ 4.5; `light` is main mixed toward cream until main on light ≥ 4.5. Reuse `contrastRatio` from `shared/brandRefined.ts`.
- `composeForm(formSvg:string,form:PackForm,surfaceSvg:string,photo:string|null):string` — rect `slot/surface` → nested `<svg>` with the surface at the rect's bounds; path `slot/surface` → `<clipPath>` from the path, surface front segment (band viewBox `427 0 426 180`) fitted to the path's bounding box; `slot/photo*` → `<image href=photo preserveAspectRatio="xMidYMid meet">` at the rect, or removed when `photo===null`.
- `pomegranateDemoProfile` in `shared/branding.ts` with the exact Mei / Delima Orchard values from the spec (comment: made-up demo data).

- [ ] **Step 1: Write failing tests:**
  - `formFor` — Pomegranate/Fruit/“1 fruit” → cradle, allowed excludes tray; “4 fruits” → tray; gift → box; Spinach/Vegetables/“1 bunch” → bag; Honey/Pantry → null.
  - `packOptions(pomegranateDemoProfile)` themes = Orchard warmth, Made with care, Fresh from the farm; layouts full, stamp, split; first recommended; why quotes are substrings of the profile.
  - a profile with empty story/philosophy/products/practices still gets 3 options, all `why:null`.
  - no `THEME_STYLE` font is in `APP_FONTS`.
  - each of the 8 surfaces filled with Mei's values: contains `Delima Orchard`, `Pomegranate`, `Lim Chu Kang, Singapore`; no `#5A1018` left when main is `#2f5d3a`; `font-family="Fraunces"` replaced by the option font on `slot/name`.
  - missing allergens → `Add before publishing` appears and `missing` includes `allergens`; never `No allergens`.
  - 60-character product name → `nameTruncated` true or name font-size ≥ `NAME_MIN`; never below.
  - `line:null` → no `id="slot/line"`.
  - `<script>` in the name is escaped.
  - for main colours `#f4e04d`, `#9ad1d4`, `#5a1018`, `#2f5d3a`, all text/background pairs pass 4.5.
  - `composeForm` for each form contains the surface's `Delima Orchard`, and has no `<image` when `photo===null`.
- [ ] **Step 2: Run** `node --test tests/packTemplates.test.ts tests/packOptions.test.ts` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` and `npx tsc --noEmit` — PASS.
- [ ] **Step 5: Commit** `"Packaging v3: Figma template engine, form rule, recommended options"`

### Task 10: Packaging step in the product flow (portfolio demo scope)

Ziwen (2026-12-01): “这个只是为了作品集的示范，所以可以不用都改变，只要把包装的 mechanism 那里展现出来就好了。” So this task only replaces the “Your packaging” screen for the showcase pomegranate and makes the mechanism visible. Out of scope: background-removal dependency and live photo pipeline, saved-draft migration, `labelSvg` / print files / shop covers, other categories, other products. Task 7 is folded in here as far as the demo needs (no new photos).

**Files:**
- Create: `src/PackagingStepV3.tsx`, `src/packaging-v3.css`, `src/packFonts.ts`, `public/demo-v3/pomegranate-cutout.png` (the existing cut-out of the portfolio stand-in photo)
- Modify: `package.json` (`@fontsource/*` for the fonts the three demo options and the Layout/Fonts switches use), `src/ProductFlowV2.tsx` (“Your packaging” screen: when the product is the showcase pomegranate, render `PackagingStepV3`; everything else unchanged)
- Test: `tests/packagingStepV3.test.ts` (pure helpers only)

**Interfaces:**
- Consumes: Task 9 (`formFor`, `surfaceFor`, `packOptions`, `fillSurface`, `composeForm`, `pomegranateDemoProfile`, templates); `extractPalette`, `mainColour` (Task 1) run live on the cut-out image in the browser (canvas pixels) to get the main colour; `contrastRatio`.
- Demo inputs: profile = `pomegranateDemoProfile` (logo font Oleo Script, Sun mark, accent = darkened main), product = showcase pomegranate (“1 fruit”, ingredients Pomegranate, allergens as already in `showcaseProductInfo`), origin = profile location.
- `PackagingStepV3` shows, top to bottom:
  1. “What we used” row: the photo thumbnail with its extracted colour chip (“From your photo”), the farm name and the quoted source sentence of the recommended option (“From your story”).
  2. Form: the four base forms as choices, the suggested one marked “Suggested: 1 firm fruit, about 10 cm” (reason string from the rule); tray disabled with “For 2 to 6 pieces”.
  3. Three option cards (mockup thumbnail from `composeForm`, theme name, quoted source), first marked “Recommended”.
  4. Layout (4) and Fonts (the 3 option font sets) switches applied to the chosen option.
  5. The flat print surface (band or sticker) below.
- Selection lives in component state (and is passed to the next screen only as the image for the preview, if the next screen needs one); nothing is persisted.
- Helper exported for tests: `formReason(product):string`.

- [ ] **Step 1: Write failing tests:** `formReason` for the showcase pomegranate mentions 1 fruit; the three demo options in order are Orchard warmth, Made with care, Fresh from the farm.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`, `npx tsc --noEmit`, `npm run build` — PASS. Manual in `npm run dev`: demo add-product reaches the new screen; switch form, option, layout, fonts; screenshots for Ziwen.
- [ ] **Step 5: Commit** `"Packaging v3: demo packaging step shows the mechanism"`

---

## Amendment (2026-12-02): brand and packaging joined

Spec section “品牌和包装连起来（2026-12-02，Ziwen 定）” is the authority. Approved visual references (match these): `.superpowers/sdd/2026-12-01-packaging-mechanism/type.png` and `typecrop.png` (brand boards and bands, info set on the band with hairline columns), `palettes.png` (patterns in boards), `palettes-lib.png` and `palette-library.json` (the 12 palettes). Scope stays the portfolio demo: Mei's brand step and the showcase pomegranate packaging step.

### Task 11: Brand v2 and packaging that follows the brand

**Files:** `shared/brandPalettes.ts` (new), `shared/brandRefined.ts`, `shared/packOptions.ts`, `shared/packTemplates.ts`, `shared/templates/surface-*-band.svg` and `surface-*-sticker.svg`, `shared/templates/patterns/*.svg` (already added, strip the root `#E5E5E5` export rect), `src/packStepV3.ts`, `src/PackagingStepV3.tsx`, `src/packFonts.ts`, the brand step screen that renders the 3 looks, demo profile (`shared/branding.ts`: Mei gets `public/demo-v3/delima-orchard.jpg` as a `farm` photo), tests.

- [ ] Palette library: the 12 sets from `palette-library.json` (name, main, accent, ink; light is always cream `#FBF6EA`). `brandPaletteFor(hue)` = nearest by hue. Text colour on main = cream if contrast ≥4.5 else ink. Tests: every set passes 4.5; Mei's orchard photo maps fruit red → Pomegranate, warm → Ochre, green → Leaf.
- [ ] Photo hues: from `extractPalette` swatches, group by hue (ignore s<0.15 and very dark/light), keep up to 3 distinct hue groups, prefer saturated over large. Theme → hue: Orchard warmth = the fruit/red group, Made with care = the warm/earth group, Fresh from the farm = the green group; missing group → next unused in score order.
- [ ] Looks = top 3 `farmThemeRanking` themes; name = theme name; reason = `Based on your <label>` + verbatim sentence. Type systems per theme exactly as the spec (Fraunces SOFT 100 + Instrument Sans; Caprasimo + Hanken Grotesk; Archivo wdth 72 wght 820 uppercase + Archivo). Other themes keep current fonts. Pattern per theme = the SVG tile. No script fonts, no app fonts.
- [ ] Brand board on the looks screen matches `palettes.png`/`type.png`: wordmark large in the display font on main, pattern band below, palette chips main/accent/ink/cream.
- [ ] Pack main colour: keep hue and saturation; darken only until cream contrast ≥4.5 (pomegranate → about `#b42a22`). Never #000000/#FFFFFF.
- [ ] Templates: every band and sticker gets `slot/brandband` (top 22px of the band) filled with the chosen look's pattern; logo and name use the look's display font, everything else the body font; fixed info set directly on the surface in the surface's text colour, label above value, hairline column rules; no tinted info panel and no same-hue light tint anywhere (cream is the only light). Keep all existing slot ids that code reads.
- [ ] Packaging options: 3 options = 3 layouts, each citing a different sentence of Mei's (philosophy, story, practices) with its source; fonts, brand band and brand colour come from the selected brand look and are the same in all 3. Remove the Fonts switch from the packaging step (fonts belong to the brand); keep Layout and Form.
- [ ] Tests updated; `npm test`, `npx tsc --noEmit`, `npm run build` pass. Screenshots of the brand step and packaging step at 430px into `.superpowers/sdd/2026-12-01-packaging-mechanism/task-11-shots/`.
