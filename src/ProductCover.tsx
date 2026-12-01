import {isShowcaseProduct,showcasePackaging,validShowcaseDesign} from '../shared/showcaseProduct';
import {useShowcaseCover} from './packCover';
// A product's cover image. Preset themes have finished photos; a product with its own design
// (changes made in Your brand) is drawn from the brand instead, so every screen shows the same design.
import ProductPackaging from './ProductPackaging';
import './product-cover.css';
import {coverPhoto,presetDesignPhotos} from '../shared/presetProduct';
import {hasDesignTweaks,validDesignTweaks} from '../shared/labelTemplates';
import type {BrandKit,FarmerProfile} from '../shared/branding';
import type {ProductDraft} from '../shared/productFlow';
import type {CSSProperties} from 'react';
export function hasOwnDesign(product:{designTweaks?:unknown;brandIdentity?:unknown}){return !!product.brandIdentity&&validDesignTweaks(product.designTweaks)&&hasDesignTweaks(product.designTweaks);}
export default function ProductCover({product,profile,brand,alt='',scale=.5,className}:{product:ProductDraft;profile:FarmerProfile;brand?:BrandKit|null;alt?:string;scale?:number;className?:string}){
 const kit=product.brandIdentity||brand;
 // The chosen design is composed from the saved surface; until it is ready (or if it cannot be), no other box is shown in its place.
 const design=isShowcaseProduct(product)&&validShowcaseDesign(product.showcaseDesign)?product.showcaseDesign:null;
 const made=useShowcaseCover(design);
 if(design)return made?<img className={className} src={made} alt={alt}/>:<div className={className} role="img" aria-label={alt}/>;
 if(isShowcaseProduct(product))return <img className={className} src={showcasePackaging.image} alt={alt}/>;
 if(kit&&hasOwnDesign({...product,brandIdentity:kit})&&!presetDesignPhotos(product))return <div className={`product-cover-art ${className||''}`} role="img" aria-label={alt} style={{'--cover-scale':scale} as CSSProperties}><ProductPackaging product={product} profile={profile} brand={kit} mode="3d" initialAngle={-18}/></div>;
 const src=coverPhoto(product);return src?<img className={className} src={src} alt={alt}/>:null;
}
