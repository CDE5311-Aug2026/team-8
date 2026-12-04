import type {CSSProperties} from 'react';
import {brandColours,brandFontName,brandLogoFace,brandLogoFonts,brandMainInk,brandMarks,brandPalettes,brandPatterns,isRefinedBrand,readableBrandInk,type BrandSelection,type BrandTab} from '../shared/brandRefined';
import {BRAND_CREAM,BRAND_PALETTE_LIBRARY} from '../shared/brandPalettes';
import {faceStyle,PATTERN_BOARD_SCALE,PATTERN_NAME,tileDataUrl,type LookTheme} from '../shared/brandLook';
import {PATTERN_TILES} from '../shared/templates/index';
import './brandFonts';
import type {BrandKit,FarmerProfile} from '../shared/branding';
import {brandRefinedAssets as a} from './brandRefinedAssets';

export type MarkSlot='hero'|'small'|'compact'|'seal'|'on-main'|'on-white'|'saved'|'saved-mark';
const leafAssets={hero:[a['1589:1133_imgMark'],28],small:[a['1589:1133_imgMark1'],18],compact:[a['1588:234_imgIconLeaf2'],20],seal:[a['1588:234_imgIconLeaf3'],14],'on-main':[a['1589:1133_imgMark2'],40],'on-white':[a['1589:1133_imgMark3'],40],saved:[a['1590:1853_imgMark'],20],'saved-mark':[a['1590:1853_imgMark1'],32]} as const;
const otherMarks=[[a['1589:1133_imgIconLeaf'],20],[a['1589:1133_imgMark4'],20],[a['1589:1133_imgMark5'],22],[a['1589:1133_imgMark6'],22],[a['1589:1133_imgMark7'],22],[a['1589:1133_imgMark8'],22]] as const;
export function BrandMark({selection,slot='compact',ink}:{selection:BrandSelection;slot?:MarkSlot;ink?:string}){
 const [source,size]=selection.mark===0?leafAssets[slot]:otherMarks[selection.mark];
 if(selection.palette===0&&!selection.signature&&!ink&&selection.mark===0)return <img className="refined-mark" alt="" src={source}/>;
 return <span className="refined-mark refined-mark-mask" aria-hidden="true" style={{width:size,height:size,backgroundColor:ink||brandColours(selection).light,maskImage:`url("${source}")`,WebkitMaskImage:`url("${source}")`}}/>;
}
export function BrandPattern({pattern}:{pattern:number}){
 if(pattern===3)return null;
 if(pattern!==0)return <span aria-hidden="true" className={`refined-pattern refined-pattern-${pattern===1?'dots':'lines'}`}/>;
 return <span className="refined-pattern refined-pattern-leaves" aria-hidden="true">{Array.from({length:12},(_,tile)=><span className="refined-leaf-tile" key={tile}>{[6,31,70,95,134].flatMap((top,row)=>Array.from({length:4},(_,col)=><span className={row%2?'reverse':''} style={{left:(row%2?21:1.21)+col*30,top}} key={`${row}-${col}`}><img alt="" src={a[row%2?'1589:1388_imgIconLeaf1':'1589:1388_imgIconLeaf']}/></span>))}</span>)}</span>;
}
// A theme look's pattern tile as a block, in the look's colours (a colour picked outside the library keeps the tile's own).
export function BrandTile({selection,theme,className=''}:{selection:BrandSelection;theme:LookTheme;className?:string}){
 const set=selection.library!==undefined?BRAND_PALETTE_LIBRARY[selection.library]:null,p=brandColours(selection);
 return <span aria-hidden="true" className={`look-tile ${className}`} style={{backgroundColor:p.main,backgroundImage:set?tileDataUrl(PATTERN_TILES[theme],theme,set):`url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(PATTERN_TILES[theme])}")`,backgroundSize:PATTERN_BOARD_SCALE[theme]}}/>;
}
export function BrandLogo({selection,name,slot='compact',ink}:{selection:BrandSelection;name:string;slot?:MarkSlot;ink?:string}){return <span className="refined-logo" style={{...faceStyle(brandLogoFace(selection)),color:ink}}>{!selection.wordmark&&<BrandMark selection={selection} slot={slot} ink={ink}/>}<span>{name}</span></span>;}
// The brand board of a theme look (palettes.png, type.png): the farm name large in the display font on main,
// the pattern band below, then the four colours.
export function LookBoard({selection,name}:{selection:BrandSelection;name:string}){
 const p=brandColours(selection),ink=brandMainInk(selection);
 const chips:[string,string][]=[['Main',p.main],['Accent',p.accent??p.light],['Text',p.ink??ink],['Cream',BRAND_CREAM]];
 return <div className="look-board" aria-label={`${p.name}, ${brandFontName(selection)} brand preview`}>
  <div className="look-board-mark" style={{background:p.main,color:ink}}><span style={faceStyle(brandLogoFace(selection))}>{name}</span></div>
  {selection.tile?<BrandTile selection={selection} theme={selection.tile} className="look-board-pattern"/>:<div className="look-board-pattern on-main" style={{background:p.main}}><BrandPattern pattern={selection.pattern}/></div>}
  <div className="look-board-chips">{chips.map(([label,colour])=><span key={label}><i style={{background:colour}}/><small>{label}</small></span>)}</div>
 </div>;
}
// The saved brand as the brand kit shows it: the logo on the brand colour beside the mark or the pattern,
// then what it is made of. Your brand kit (end of the brand flow) and Your brand both use it.
export function brandKitRows(selection:BrandSelection):[string,string][]{
 const palette=brandColours(selection);
 return [['Brand colour',selection.signature?'From your farm photos':selection.library!==undefined?palette.name:brandPalettes[selection.palette]?.name??palette.name],
  ['Logo font',selection.typeSystem?brandFontName(selection):brandLogoFonts[selection.font]],
  ['Mark',selection.wordmark?'Wordmark':brandMarks[selection.mark]],
  ['Pattern',selection.tile?PATTERN_NAME[selection.tile]:brandPatterns[selection.pattern]]];
}
export function BrandKitLogos({selection,name}:{selection:BrandSelection;name:string}){
 const palette=brandColours(selection);
 return <div className="refined-kit-logos"><div style={{background:palette.main,color:brandMainInk(selection)}}><BrandLogo selection={selection} name={name} slot="saved"/></div>{selection.wordmark&&selection.tile?<BrandTile selection={selection} theme={selection.tile}/>:<div style={{background:palette.light}}><BrandMark selection={selection} slot="saved-mark" ink={readableBrandInk(palette.light,palette.main)}/></div>}</div>;
}
export function BrandFarmHeader({brand,profile}:{brand:BrandKit;profile:FarmerProfile}){if(!isRefinedBrand(brand))return null;const selection=brand.refined.selection,p=brandColours(selection),ink=brandMainInk(selection);return <div className="refined-farm-heading" style={{background:p.main,color:ink}}><BrandLogo selection={selection} name={profile.farmName} slot="saved" ink={ink}/><small>{profile.location}</small></div>;}
export function BrandFarmStrip({brand,name}:{brand?:BrandKit;name:string}){if(!isRefinedBrand(brand))return null;const s=brand.refined.selection,p=brandColours(s);return <span className="refined-farm-strip" style={{...faceStyle(brandLogoFace(s)),background:p.main,color:brandMainInk(s)}}>{name}</span>;}
export default function BrandBoard({selection,name,focus='All',compact=false}:{selection:BrandSelection;name:string;focus?:BrandTab|'All';compact?:boolean}){
 const p=brandColours(selection);const mainInk=brandMainInk(selection),lightInk=readableBrandInk(p.light,p.main),whiteInk=readableBrandInk('#ffffff',p.main);const style={'--brand-main':p.main,'--brand-light':p.light,'--brand-main-ink':mainInk,'--brand-light-ink':lightInk,'--brand-white-ink':whiteInk,'--brand-logo-font':`"${brandLogoFace(selection).family}"`} as CSSProperties;
 if(focus==='All'&&selection.typeSystem)return <LookBoard selection={selection} name={name}/>;
 return <div className={`refined-board ${compact?'compact':''} focus-${focus.toLowerCase()}`} style={style} aria-label={`${p.name}, ${brandFontName(selection)} brand preview`}>
 {focus==='Colour'?<><div className="refined-board-row colour-top"><div className="on-main colour-block"><strong>{p.name}</strong><small>Main colour</small></div><div className="on-light colour-block"><strong>Light</strong><small>Backgrounds</small></div></div><div className="refined-board-row pair"><div className="on-main"><b>Aa</b><small>Easy to read</small></div><div className="on-light"><b>Aa</b><small>Easy to read</small></div></div></>:
 focus==='Type'?<><div className="refined-type-name on-white"><span style={faceStyle(brandLogoFace(selection))}>{name}</span><small>{brandFontName(selection)}</small></div><div className="refined-board-row thirds"><div className="on-main refined-specimen">Aa</div><div className="on-light refined-glyphs">Abc 123</div><div className="on-white refined-farmily-font"><b>Aa</b><small>Everything else</small></div></div></>:
 focus==='Logo'?<><div className="refined-logo-main on-main"><BrandLogo selection={selection} name={name} slot="hero"/></div>{selection.wordmark?<div className="refined-board-row thirds wordmark-row"><div className="on-light refined-small-lockup"><BrandLogo selection={selection} name={name} ink={lightInk}/></div><div className="on-main refined-small-lockup"><BrandLogo selection={selection} name={name} ink={mainInk}/></div><div className="refined-small-lockup" style={{background:'#fcfcfa'}}><BrandLogo selection={selection} name={name} ink={readableBrandInk('#fcfcfa',p.main)}/></div></div>:<div className="refined-board-row thirds"><div className="on-light refined-small-lockup"><BrandLogo selection={selection} name={name} slot="small" ink={lightInk}/></div><div className="on-main refined-small-lockup"><BrandLogo selection={selection} name={name} slot="small" ink={mainInk}/></div><div className="refined-small-lockup" style={{background:'#fcfcfa'}}><BrandLogo selection={selection} name={name} slot="small" ink={readableBrandInk('#fcfcfa',p.main)}/></div></div>}</>:
 focus==='Pattern'&&selection.tile?<BrandTile selection={selection} theme={selection.tile} className="look-tile-focus"/>:
 focus==='Pattern'?<><div className="refined-pattern-main on-main"><BrandPattern pattern={selection.pattern}/></div><div className="refined-board-row pair pattern-pair"><div className="on-light"><BrandPattern pattern={selection.pattern}/></div><div className="on-main"><BrandPattern pattern={selection.pattern}/><span className="refined-pattern-label on-light">{name}</span></div></div></>:
 <><div className="refined-board-row brand-top"><div className="on-main refined-direction-logo"><BrandLogo selection={selection} name={name}/></div><div className="on-main direction-pattern"><BrandPattern pattern={selection.pattern}/></div></div><div className="refined-board-row thirds direction-bottom"><div className="refined-direction-palette"><span className="on-main">{p.name}</span><i className="on-light"/><i className="on-base"/></div><div className="on-white refined-direction-type"><span>Aa</span><small>{brandFontName(selection)}</small></div><div className="on-light refined-direction-sticker"><span className="on-main"><BrandMark selection={selection} slot="seal"/><span>Hand-picked</span></span></div></div></>}
 </div>;
}
