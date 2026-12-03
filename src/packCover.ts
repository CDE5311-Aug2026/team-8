import {useEffect,useState} from 'react';
import {composeChosen,PACK_CUTOUT,toDataUrl} from './PackagingStepV3';
import {svgImageWithFonts} from './packFonts';
import type {ShowcaseDesign} from '../shared/showcaseProduct';

// The saved design is only its small SVG surface; the cover image (photo and fonts embedded) is composed from it on demand and kept for the session.
const made=new Map<string,Promise<string>>();
export function showcaseCoverImage(design:ShowcaseDesign):Promise<string>{
 const key=`${design.form}|${design.kind}|${design.surface}`;
 let cover=made.get(key);
 if(!cover){cover=fetch(PACK_CUTOUT).then(r=>r.blob()).then(toDataUrl).then(photo=>svgImageWithFonts(composeChosen({...design,photo})));cover.catch(()=>made.delete(key));made.set(key,cover);}
 return cover;
}
export function useShowcaseCover(design:ShowcaseDesign|null|undefined):string|null{
 const [cover,setCover]=useState<string|null>(null);
 useEffect(()=>{setCover(null);if(!design)return;let live=true;showcaseCoverImage(design).then(url=>{if(live)setCover(url);},()=>{});return ()=>{live=false;};},[design?.form,design?.kind,design?.surface]);
 return cover;
}
