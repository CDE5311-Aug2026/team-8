// Demo packaging step for the showcase pomegranate: shows what the packaging was made from
// (photo colour, the farmer's own sentence, the form rule) and lets the farmer switch form, option and layout.
// Fonts, the brand band and its colours come from the chosen brand look, so they are the same in every option.
import {useEffect,useMemo,useState} from 'react';
import {extractPalette,mainColour} from '../shared/packColour';
import {pomegranateDemoProfile,type BrandKit} from '../shared/branding';
import {surfaceFor} from '../shared/packOptions';
import {composeForm,fillSurface,type PackForm,type PackLayoutV3} from '../shared/packTemplates';
import {FORM_TEMPLATES,PATTERN_TILES,SURFACE_TEMPLATES} from '../shared/templates/index';
import {demoOptions,formChoices,formReason,LAYOUT_LABEL,opaquePixels,packBand,packBrandFor,sourceLabel,surfaceValues} from './packStepV3';
import {readPixels} from './photoPixels';
import {brandRefinedAssets as a} from './brandRefinedAssets';
import './packFonts';
import './packaging-v3.css';

type Product={name:string;category:string;quantity:string;ingredients:string;allergens:string};
const CUTOUT=`${import.meta.env.BASE_URL}demo-v3/pomegranate-cutout.png`;
export const PACK_CUTOUT=CUTOUT;
const LAYOUTS=Object.keys(LAYOUT_LABEL) as PackLayoutV3[];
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
 const [layout,setLayout]=useState<PackLayoutV3>(()=>options[Math.max(0,options.findIndex(o=>o.recommended))].layout);

 // Main colour, read live from the cut-out's opaque pixels.
 useEffect(()=>{let live=true;
  readPixels(CUTOUT).then(({pixels})=>{if(live)setMain(mainColour(extractPalette(opaquePixels(pixels))));}).catch(()=>{});
  fetch(CUTOUT).then(r=>r.blob()).then(toDataUrl).then(url=>{if(live)setPhotoData(url);}).catch(()=>{});
  return ()=>{live=false;};
 },[]);

 const kind=surfaceFor(form);
 const fill=(l:PackLayoutV3,optionIndex:number)=>main?fillSurface(SURFACE_TEMPLATES[l][kind],surfaceValues({profile,product,main,brand:look,option:options[optionIndex],band})).svg:'';
 const surface=useMemo(()=>fill(layout,pick),[main,kind,layout,pick,product,look,band]);
 const cards=useMemo(()=>options.map((o,i)=>main?cropped(composeForm(FORM_TEMPLATES[form],form,i===pick?surface:fill(o.layout,i),CUTOUT)):''),[options,main,form,pick,surface,look,band]);
 // The current choice, handed up for the screens after this one (composed only on "Use this design").
 useEffect(()=>{if(surface&&photoData)onDesign({form,kind,surface,photo:photoData});},[surface,form,kind,photoData,onDesign]);
 const choose=(i:number)=>{setPick(i);setLayout(options[i].layout);};
 const source=options[pick].why;

 return <div className="pv3">
  <section className="pv3-section" aria-labelledby="pv3-used"><h2 id="pv3-used">What we used</h2>
   <div className="pv3-used">
    <div className="pv3-used-photo"><img src={CUTOUT} alt={`${product.name} photo`}/><span className="pv3-chip" style={main?{background:main}:undefined}/><small>From your photo</small></div>
    <div className="pv3-used-story"><p>{profile.farmName}</p>{source&&<blockquote>“{source.quote}”</blockquote>}{source&&<small>{sourceLabel(source.label)}</small>}</div>
   </div>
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
      {o.why&&<span className="pv3-quote">“{o.why.quote}”</span>}{o.why&&<small>{sourceLabel(o.why.label)}</small>}</span>
    </button>)}
   </div>
  </section>

  <section className="pv3-section" aria-labelledby="pv3-layout"><h2 id="pv3-layout">Layout</h2>
   <div className="pv3-chips" role="radiogroup" aria-labelledby="pv3-layout">
    {LAYOUTS.map(l=><button type="button" role="radio" key={l} aria-checked={layout===l} onClick={()=>setLayout(l)}>{LAYOUT_LABEL[l]}</button>)}
   </div>
  </section>

  <section className="pv3-section" aria-labelledby="pv3-flat"><h2 id="pv3-flat">{kind==='band'?'Flat band':'Flat sticker'}</h2>
   {surface?<Svg className={`pv3-flat pv3-flat-${kind}`} svg={surface}/>:<div className={`pv3-flat pv3-flat-${kind}`}/>}
  </section>
 </div>;
}
