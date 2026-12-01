// Reads a photo into RGBA pixels, downsampled so palette extraction stays fast.
export function readPixels(dataUrl:string,max=256):Promise<{pixels:Uint8ClampedArray;width:number;height:number}>{
 return new Promise((resolve,reject)=>{
  const image=new Image();
  image.onload=()=>{
   const scale=Math.min(1,max/Math.max(1,image.naturalWidth)),width=Math.max(1,Math.round(image.naturalWidth*scale)),height=Math.max(1,Math.round(image.naturalHeight*scale));
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
   const context=canvas.getContext('2d',{willReadFrequently:true});
   if(!context){reject(new Error('Canvas is not available.'));return;}
   context.drawImage(image,0,0,width,height);
   try{resolve({pixels:context.getImageData(0,0,width,height).data,width,height});}catch(error){reject(error);}
  };
  image.onerror=()=>reject(new Error('The photo could not be read.'));
  image.src=dataUrl;
 });
}
