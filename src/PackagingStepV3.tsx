// Demo packaging step for the showcase pomegranate: shows what the packaging was made from
// (photo colour, the farmer's own sentence, the form rule) and lets the farmer switch form, option and layout.
// Fonts, the brand band and its colours come from the chosen brand look, so they are the same in every option.
import {useEffect,useMemo,useRef,useState} from 'react';
import {extractPalette,mainColour} from '../shared/packColour';
import {pomegranateDemoProfile,type BrandKit} from '../shared/branding';
import {surfaceFor} from '../shared/packOptions';
import {composeForm,fillSurface,uniqueIds,type PackForm,type PackLayoutV3} from '../shared/packTemplates';
import {FORM_TEMPLATES,PATTERN_TILES,SURFACE_TEMPLATES} from '../shared/templates/index';
import {demoOptions,formChoices,formReason,opaquePixels,packBand,packBrandForTheme,sourceLabel,surfaceValues,usedRows} from './packStepV3';
import {readPixels} from './photoPixels';
import {brandRefinedAssets as a} from './brandRefinedAssets';
import './packFonts';
import './packaging-v3.css';

type Product={name:string;category:string;quantity:string;ingredients:string;allergens:string};
const CUTOUT=`${import.meta.env.BASE_URL}demo-v3/pomegranate-cutout.png`;
export const PACK_CUTOUT=CUTOUT;
export const toDataUrl=(blob:Blob)=>new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(r.error);r.readAsDataURL(blob);});
// Markup comes from the app's own templates; every farm value in it is escaped by fillSurface.
const Svg=({svg,className}:{svg:string;className:string})=><div className={className} aria-hidden="true" dangerouslySetInnerHTML={{__html:svg}}/>;
// Option mockups fill the card's width and crop the empty backdrop above and below the form.
// Theme previews are landscape (370:268): the form's 800×800 art is cropped to the pack and fruit, and the
// whole crop is shown (meet), so no part of the pack is cut off.
const PREVIEW_BOX='-28 110 856 620';
const cropped=(svg:string)=>svg.replace(/^(<svg\b[^>]*?)\s(width|height)="[^"]*"/,'$1').replace(/^(<svg\b[^>]*?)\s(width|height)="[^"]*"/,'$1').replace(/^(<svg\b[^>]*?)\sviewBox="[^"]*"/,`$1 viewBox="${PREVIEW_BOX}"`).replace(/^<svg\b/,'<svg preserveAspectRatio="xMidYMid meet"');

export type ChosenDesign={form:PackForm;kind:'band'|'sticker';surface:string;photo:string};
// The chosen form with the photo embedded, composed once when the farmer confirms the design.
export const composeChosen=(d:ChosenDesign)=>composeForm(FORM_TEMPLATES[d.form],d.form,d.surface,d.photo);

export default function PackagingStepV3({product,brand,onDesign}:{product:Product;brand?:BrandKit|null;onDesign:(design:ChosenDesign)=>void}){
 const profile=pomegranateDemoProfile;
 const [options]=useState(()=>demoOptions(profile));
 // Each option card is one of the farm's themes, drawn in that theme's own look (fonts, pattern band, palette).
 const looks=useMemo(()=>options.map(o=>packBrandForTheme(o.theme,brand)),[options,brand]);
 const bands=useMemo(()=>looks.map(l=>packBand(l,theme=>PATTERN_TILES[theme])),[looks]);
 const choices=useMemo(()=>formChoices(product),[product.name,product.category,product.quantity]);
 const reason=formReason(product);
 const [main,setMain]=useState<string|null>(null);
 const [photoData,setPhotoData]=useState<string|null>(null);
 const [form,setForm]=useState<PackForm>(()=>choices.find(c=>c.suggested)?.form??'bag');
 // The option Sprout AI recommends starts selected, as the recommended look does on the brand step.
 const [pick,setPick]=useState(()=>Math.max(0,options.findIndex(o=>o.recommended)));

 // Main colour, read live from the cut-out's opaque pixels.
 useEffect(()=>{let live=true;
  readPixels(CUTOUT).then(({pixels})=>{if(live)setMain(mainColour(extractPalette(opaquePixels(pixels))));}).catch(()=>{});
  fetch(CUTOUT).then(r=>r.blob()).then(toDataUrl).then(url=>{if(live)setPhotoData(url);}).catch(()=>{});
  return ()=>{live=false;};
 },[]);

 // Each option card is one layout, so picking a card sets the layout.
 const layout:PackLayoutV3=options[pick].layout;
 const kind=surfaceFor(form);
 const used=usedRows({brand:looks[pick],form});
 // The flat surface opens full size on a tap: a band turns 90° so it runs the phone's height.
 const [zoom,setZoom]=useState(false);
 const zoomFrom=useRef<HTMLButtonElement>(null);
 const fill=(l:PackLayoutV3,optionIndex:number)=>main?fillSurface(SURFACE_TEMPLATES[l][kind],surfaceValues({profile,product,main,brand:looks[optionIndex],option:options[optionIndex],band:bands[optionIndex]})).svg:'';
 const surface=useMemo(()=>fill(layout,pick),[main,kind,layout,pick,product,looks,bands]);
 const cards=useMemo(()=>options.map((o,i)=>main?cropped(composeForm(FORM_TEMPLATES[form],form,i===pick?surface:fill(o.layout,i),CUTOUT)):''),[options,main,form,pick,surface,looks,bands]);
 // The current choice, handed up for the screens after this one (composed only on "Confirm the design").
 useEffect(()=>{if(surface&&photoData)onDesign({form,kind,surface,photo:photoData});},[surface,form,kind,photoData,onDesign]);
 const choose=(i:number)=>setPick(i);

 return <div className="pv3">
  <section className="pv3-section" aria-labelledby="pv3-used"><h2 id="pv3-used">What we used</h2>
   <dl className="pv3-used">
    <div><dt>Colour</dt><dd>{used.colour}</dd></div>
    <div><dt>Fonts and band</dt><dd>{used.brand}</dd></div>
    <div><dt>Shape</dt><dd>{used.shape}</dd></div>
   </dl>
  </section>

  <section className="pv3-section" aria-labelledby="pv3-options"><h2 id="pv3-options">Design theme</h2>
   <span className="pv3-sprout-label"><img src={a['1588:234_imgSprout']} alt=""/>Sprout AI picks for you</span>
   <div className="pv3-options" role="radiogroup" aria-labelledby="pv3-options">
    {options.map((o,i)=><button type="button" role="radio" key={o.theme} aria-checked={pick===i} onClick={()=>choose(i)}>
     {cards[i]?<Svg className="pv3-thumb" svg={cards[i]}/>:<span className="pv3-thumb"/>}
     <span className="pv3-option-name">{o.theme}{pick===i&&<svg className="pv3-option-check" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"/></svg>}</span>
     {o.why&&<span className="pv3-option-line"><span className="pv3-line-label">Line on the pack</span><span className="pv3-quote">“{o.why.quote}”</span><small>{sourceLabel(o.why.label)}</small></span>}
    </button>)}
   </div>
  </section>

  <section className="pv3-section" aria-labelledby="pv3-form"><h2 id="pv3-form">Form</h2>
   <div className="pv3-forms" role="radiogroup" aria-labelledby="pv3-form">
    {choices.map(c=><button type="button" role="radio" key={c.form} aria-checked={form===c.form} disabled={!c.allowed} onClick={()=>setForm(c.form)}>
     <span className="pv3-tile-top"><span className="pv3-tile-icon"><FormIcon form={c.form}/></span><Radio on={form===c.form}/></span>
     <span className="pv3-tile-title">{c.label}</span>{c.suggested&&reason&&<small>Suggested: {reason}</small>}{c.note&&<small>{c.note}</small>}
    </button>)}
   </div>
  </section>

  <section className="pv3-section" aria-labelledby="pv3-flat"><h2 id="pv3-flat">{kind==='band'?'Flat band':'Flat sticker'}</h2>
   <button type="button" ref={zoomFrom} className={`pv3-flat-open pv3-flat-open-${kind}`} aria-label={`See the flat ${kind==='band'?'band':'sticker'} full size`} disabled={!surface} onClick={()=>setZoom(true)}>
    {surface?<Svg className={`pv3-flat pv3-flat-${kind}`} svg={surface}/>:<span className={`pv3-flat pv3-flat-${kind}`}/>}
   </button>
   <small className="pv3-flat-hint">Tap to see it full size</small>
  </section>
  {zoom&&surface&&<FlatZoom kind={kind} svg={uniqueIds(surface)} onClose={()=>{setZoom(false);zoomFrom.current?.focus();}}/>}
 </div>;
}

// Full-size view of the flat surface. Closes with the X button or Escape; focus moves to the X while it is open.
function FlatZoom({kind,svg,onClose}:{kind:'band'|'sticker';svg:string;onClose:()=>void}){
 const close=useRef<HTMLButtonElement>(null);
 useEffect(()=>{close.current?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};document.addEventListener('keydown',key);
  const overflow=document.body.style.overflow;document.body.style.overflow='hidden';
  return ()=>{document.removeEventListener('keydown',key);document.body.style.overflow=overflow;};},[onClose]);
 return <div className="pv3-zoom" role="dialog" aria-modal="true" aria-label={kind==='band'?'Flat band, full size':'Flat sticker, full size'} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
  <button type="button" ref={close} className="pv3-zoom-close" aria-label="Close" onClick={onClose}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg></button>
  <Svg className={`pv3-zoom-surface pv3-zoom-${kind}`} svg={svg}/>
 </div>;
}

// Form icons, 20px line icons in the lucide style.
const FORM_ICON:Record<PackForm,string[]>={
 cradle:['M7 19H4.815a1.83 1.83 0 0 1-1.57-.881 1.785 1.785 0 0 1-.004-1.784L7.196 9.5','M11 19h8.203a1.83 1.83 0 0 0 1.556-.89 1.784 1.784 0 0 0 0-1.775l-1.226-2.12','m14 16-3 3 3 3','M8.293 13.596 7.196 9.5 3.1 10.598','m9.344 5.811 1.093-1.892A1.83 1.83 0 0 1 11.985 3a1.784 1.784 0 0 1 1.546.888l3.943 6.843','m13.378 9.633 4.096 1.098 1.097-4.096'],
 bag:['M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z','M3 6h18','M16 10a4 4 0 0 1-8 0'],
 tray:['M4 3h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z','M14 3h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z','M4 13h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1Z','M14 13h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1Z'],
 box:['M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z','m3.3 7 8.7 5 8.7-5','M12 22V12'],
};
const FormIcon=({form}:{form:PackForm})=><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FORM_ICON[form].map(d=><path key={d} d={d}/>)}</svg>;
// The tile's radio: an empty ring, or a filled green circle with a check when selected.
const Radio=({on}:{on:boolean})=><svg className="pv3-radio" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">{on?<><circle cx="10" cy="10" r="10" fill="#19A35A"/><path d="M6 10.2l2.6 2.6L14 7.4" fill="none" stroke="#FAFAF7" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"/></>:<circle cx="10" cy="10" r="9.25" fill="none" stroke="#C9C9C4" strokeWidth="1.5"/>}</svg>;
