export type Swatch={hex:string;share:number};
export const SATURATION_FLOOR=0.45;
type Rgb=[number,number,number];
const toHex=(c:Rgb)=>'#'+c.map(v=>Math.round(Math.min(255,Math.max(0,v))).toString(16).padStart(2,'0')).join('');
const fromHex=(hex:string):Rgb=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)) as Rgb;
const toHsl=([r,g,b]:Rgb)=>{
 r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;
 if(!d)return{h:0,s:0,l};
 const s=d/(1-Math.abs(2*l-1)),h=mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4;
 return{h:h*60,s,l};
};
const fromHsl=(h:number,s:number,l:number):Rgb=>{
 const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2,i=Math.floor(h/60)%6;
 const [r,g,b]=[[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][i];
 return[(r+m)*255,(g+m)*255,(b+m)*255];
};
const dist=(a:Rgb,b:Rgb)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;

// Deterministic k-means: seeds are evenly spaced picks from the pixels sorted by brightness, 8 passes.
export function extractPalette(pixels:Uint8ClampedArray,count=5):Swatch[]{
 const pts:Rgb[]=[];
 for(let i=0;i+3<pixels.length;i+=4)if(pixels[i+3]>=128)pts.push([pixels[i],pixels[i+1],pixels[i+2]]);
 if(!pts.length||count<1)return[];
 const sorted=[...pts].sort((a,b)=>a[0]+a[1]+a[2]-b[0]-b[1]-b[2]||a[0]-b[0]||a[1]-b[1]);
 const k=Math.min(count,pts.length);
 let cents:Rgb[]=Array.from({length:k},(_,i)=>[...sorted[Math.floor((i+.5)*sorted.length/k)]] as Rgb);
 let owner=new Array<number>(pts.length).fill(0);
 const assign=()=>{owner=pts.map(p=>{let best=0,bd=Infinity;cents.forEach((c,j)=>{const d=dist(p,c);if(d<bd){bd=d;best=j;}});return best;});};
 for(let it=0;it<8;it++){
  assign();
  const sum=cents.map(()=>[0,0,0,0]);
  pts.forEach((p,i)=>{const s=sum[owner[i]];s[0]+=p[0];s[1]+=p[1];s[2]+=p[2];s[3]++;});
  cents=cents.map((c,j)=>sum[j][3]?[sum[j][0]/sum[j][3],sum[j][1]/sum[j][3],sum[j][2]/sum[j][3]]:c);
 }
 assign();
 const sizes=cents.map(()=>0);owner.forEach(o=>sizes[o]++);
 return cents.map((c,j)=>({hex:toHex(c),share:sizes[j]/pts.length})).filter(s=>s.share>0).sort((a,b)=>b.share-a.share);
}

export const DEFAULT_HUE=145; // leaf green, used when a colour has no hue of its own (pure grey)
const ACHROMATIC=0.02;
// Raises washed-out colours to the saturation floor and keeps lightness off pure white/black.
// S is re-measured after the 8-bit hex round trip and nudged up until it really is at the floor.
export function liftSaturation(hex:string,floor=SATURATION_FLOOR):string{
 const{h,s,l}=toHsl(fromHex(hex)),hh=s<ACHROMATIC?DEFAULT_HUE:h,ll=Math.min(.75,Math.max(.25,l));
 let t=Math.max(s,floor),out=toHex(fromHsl(hh,t,ll));
 for(let i=0;i<40&&toHsl(fromHex(out)).s<floor;i++){t=Math.min(1,t+.004);out=toHex(fromHsl(hh,t,ll));}
 return out;
}

export function mainColour(swatches:Swatch[],fallback?:string):string{
 const by=[...swatches].sort((a,b)=>b.share-a.share),sat=(w:Swatch)=>toHsl(fromHex(w.hex));
 if(fallback&&by.every(w=>sat(w).s<ACHROMATIC))return liftSaturation(fallback);
 const pick=by.find(w=>{const{s,l}=sat(w);return s>=.12&&l<=.92;})??by[0];
 return liftSaturation(pick?pick.hex:'#808080');
}
