export type PhotoCheck={ok:true}|{ok:false;reason:'dark'|'blurry'|'cutout'};
export const MIN_BRIGHTNESS=0.22;
export const MIN_SHARPNESS=60;
export const CUTOUT_RANGE:readonly [number,number]=[0.08,0.9];
/**
 * pixels: RGBA, length width*height*4 (canvas ImageData.data, downsampled to <=256px wide).
 * mask (optional): ONE ALPHA BYTE PER PIXEL, length width*height, row-major, same size as pixels;
 * a byte >=128 counts as "kept" by the cut-out. Not RGBA: extract the alpha channel first.
 * Checks run in order dark, blurry, cutout. Pure, no DOM.
 */
export function assessPhoto(input:{pixels:Uint8ClampedArray;width:number;height:number;mask?:Uint8ClampedArray}):PhotoCheck{
 const{pixels,width:w,height:h,mask}=input;
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<0||h<0)throw new RangeError('width and height must be non-negative integers');
 const n=w*h;
 if(pixels.length!==n*4)throw new RangeError('pixels length must be width*height*4');
 if(mask&&mask.length!==n)throw new RangeError('mask length must be width*height (one alpha byte per pixel)');
 const grey=new Float64Array(n);
 let sum=0;
 for(let i=0;i<n;i++){const g=.2126*pixels[i*4]+.7152*pixels[i*4+1]+.0722*pixels[i*4+2];grey[i]=g;sum+=g;}
 if(!n||sum/n/255<MIN_BRIGHTNESS)return{ok:false,reason:'dark'};
 // variance of the 4-neighbour Laplacian over interior pixels, on 0-255 greyscale
 let ls=0,lq=0,c=0;
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x,l=grey[i-1]+grey[i+1]+grey[i-w]+grey[i+w]-4*grey[i];ls+=l;lq+=l*l;c++;}
 const variance=c?lq/c-(ls/c)**2:0;
 if(variance<MIN_SHARPNESS)return{ok:false,reason:'blurry'};
 if(mask){let kept=0;for(let i=0;i<n;i++)if(mask[i]>=128)kept++;const s=kept/n;if(s<CUTOUT_RANGE[0]||s>CUTOUT_RANGE[1])return{ok:false,reason:'cutout'};}
 return{ok:true};
}
