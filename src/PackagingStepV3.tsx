// Demo packaging step for the showcase pomegranate: shows what the packaging was made from
// (photo colour, the farmer's own sentence, the form rule) and lets the farmer switch form, option and layout.
// Fonts, the brand band and its colours come from the chosen brand look, so they are the same in every option.
import {useEffect,useMemo,useRef,useState} from 'react';
import {extractPalette,mainColour} from '../shared/packColour';
import {pomegranateDemoProfile,type BrandKit} from '../shared/branding';
import {surfaceFor} from '../shared/packOptions';
import {brandBandStrip,composeForm,fillSurface,uniqueIds,type PackForm,type PackLayoutV3} from '../shared/packTemplates';
import {FORM_TEMPLATES,PATTERN_TILES,SURFACE_TEMPLATES} from '../shared/templates/index';
import {demoOptions,formChoices,formReason,LAYOUT_LABEL,opaquePixels,packBand,packBrandFor,sourceLabel,surfaceValues,usedRows} from './packStepV3';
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
const cropped=(svg:string)=>svg.replace(/^(<svg\b[^>]*?)\s(width|height)="[^"]*"/,'$1').replace(/^(<svg\b[^>]*?)\s(width|height)="[^"]*"/,'$1').replace(/^<svg\b/,'<svg preserveAspectRatio="xMidYMid slice"');

export type ChosenDesign={form:PackForm;kind:'band'|'sticker';surface:string;photo:string};
// The chosen form with the photo embedded, composed once when the farmer confirms the design.
export const composeChosen=(d:ChosenDesign)=>composeForm(FORM_TEMPLATES[d.form],d.form,d.surface,d.photo);

export default function PackagingStepV3({product,brand,onDesign}:{product:Product;brand?:BrandKit|null;onDesign:(design:ChosenDesign)=>void}){
 const profile=pomegranateDemoProfile;
 const [options]=useState(()=>demoOptions(profile));
 const look=useMemo(()=>packBrandFor(brand),[brand]);
 const band=useMemo(()=>packBand(look,theme=>PATTERN_TILES[theme]),[look]);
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
 const used=usedRows({brand:look,form,reason:choices.find(c=>c.form===form)?.suggested?reason:''});
 const bandSample=useMemo(()=>brandBandStrip(320,band),[band]);
 // The flat surface opens full size on a tap: a band turns 90° so it runs the phone's height.
 const [zoom,setZoom]=useState(false);
 const zoomFrom=useRef<HTMLButtonElement>(null);
 const fill=(l:PackLayoutV3,optionIndex:number)=>main?fillSurface(SURFACE_TEMPLATES[l][kind],surfaceValues({profile,product,main,brand:look,option:options[optionIndex],band})).svg:'';
 const surface=useMemo(()=>fill(layout,pick),[main,kind,layout,pick,product,look,band]);
 const cards=useMemo(()=>options.map((o,i)=>main?cropped(composeForm(FORM_TEMPLATES[form],form,i===pick?surface:fill(o.layout,i),CUTOUT)):''),[options,main,form,pick,surface,look,band]);
 // The current choice, handed up for the screens after this one (composed only on "Use this design").
 useEffect(()=>{if(surface&&photoData)onDesign({form,kind,surface,photo:photoData});},[surface,form,kind,photoData,onDesign]);
 const choose=(i:number)=>setPick(i);

 return <div className="pv3">
  <section className="pv3-section" aria-labelledby="pv3-used"><h2 id="pv3-used">What we used</h2>
   <dl className="pv3-used">
    <div className="pv3-used-row"><dt>Colour</dt><dd><span className="pv3-used-photo"><img src={CUTOUT} alt={`${product.name} photo`}/><span className="pv3-chip" style={main?{background:main}:undefined}/></span><span>{used.colour}</span></dd></div>
    <div className="pv3-used-row"><dt>Fonts and band</dt><dd className="pv3-used-stack"><Svg className="pv3-used-band" svg={bandSample}/><span>{used.brand}</span></dd></div>
    <div className="pv3-used-row"><dt>Shape</dt><dd><span>{used.shape}</span></dd></div>
   </dl>
  </section>

  <section className="pv3-section" aria-labelledby="pv3-form"><h2 id="pv3-form">Form</h2>
   <div className="pv3-forms" role="radiogroup" aria-labelledby="pv3-form">
    {choices.map(c=><button type="button" role="radio" key={c.form} aria-checked={form===c.form} disabled={!c.allowed} onClick={()=>setForm(c.form)}>
     <span>{c.label}</span>{c.suggested&&reason&&<small>Suggested: {reason}</small>}{c.note&&<small>{c.note}</small>}
    </button>)}
   </div>
  </section>

  <section className="pv3-section" aria-labelledby="pv3-options"><h2 id="pv3-options">Options</h2>
   <span className="pv3-sprout-label"><img src={a['1588:234_imgSprout']} alt=""/>Sprout AI picks for you</span>
   <div className="pv3-options" role="radiogroup" aria-labelledby="pv3-options">
    {options.map((o,i)=><button type="button" role="radio" key={o.theme} aria-checked={pick===i} onClick={()=>choose(i)}>
     {cards[i]?<Svg className="pv3-thumb" svg={cards[i]}/>:<span className="pv3-thumb"/>}
     <span className="pv3-option-text"><span className="pv3-option-name">{LAYOUT_LABEL[o.layout]}</span>
      {o.why&&<><span className="pv3-line-label">Line on the pack</span><span className="pv3-quote">“{o.why.quote}”</span><small>{sourceLabel(o.why.label)}</small></>}</span>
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
