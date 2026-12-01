import {test} from 'node:test';
import assert from 'node:assert/strict';
import {extractPalette,liftSaturation,mainColour,DEFAULT_HUE} from '../shared/packColour.ts';
type Block=[[number,number,number,number],number];
const pixels=(...blocks:Block[])=>{const n=blocks.reduce((a,b)=>a+b[1],0),out=new Uint8ClampedArray(n*4);let i=0;for(const[c,count]of blocks)for(let k=0;k<count;k++,i+=4)out.set(c,i);return out;};
const rgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
const hsl=(hex:string)=>{const[r,g,b]=rgb(hex),mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;if(!d)return{h:0,s:0,l};const s=d/(1-Math.abs(2*l-1));const h=mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4;return{h:h*60,s,l};};
const saturation=(hex:string)=>hsl(hex).s,hue=(hex:string)=>hsl(hex).h;
test('palette groups pixels and reports share',()=>{
 const p=extractPalette(pixels([[200,30,40,255],60],[[250,250,250,255],40]),2);
 assert.equal(p.length,2);assert.ok(Math.abs(p[0].share-.6)<.05);assert.ok(Math.abs(p[0].share+p[1].share-1)<.001);
});
test('transparent pixels are ignored',()=>{
 const p=extractPalette(pixels([[0,0,255,0],90],[[200,30,40,255],10]));
 assert.equal(p.length,1);assert.ok(hue(p[0].hex)<20||hue(p[0].hex)>340);assert.ok(Math.abs(p[0].share-1)<.001);
});
test('empty input gives an empty palette and no crash',()=>{assert.deepEqual(extractPalette(new Uint8ClampedArray(0)),[]);});
test('extraction is reproducible',()=>{
 const px=pixels([[200,30,40,255],30],[[40,120,60,255],30],[[240,200,60,255],30]);
 assert.deepEqual(extractPalette(px,3),extractPalette(px,3));
});
test('grey photo still gives a coloured main colour',()=>{
 const m=mainColour(extractPalette(pixels([[128,128,130,255],100])));
 assert.ok(saturation(m)>=.45);assert.ok(Math.abs(hue(m)-DEFAULT_HUE)<4);
});
test('achromatic photo uses the fallback colour when one is given',()=>{
 const sw=extractPalette(pixels([[128,128,128,255],100])),m=mainColour(sw,'#c0392b');
 assert.ok(Math.abs(hue(m)-hue('#c0392b'))<4);assert.ok(saturation(m)>=.45);
});
test('saturation floor holds after hex rounding across an RGB grid',()=>{
 const h=(n:number)=>n.toString(16).padStart(2,'0');let n=0;
 for(let r=0;r<=255;r+=5)for(let g=0;g<=255;g+=5)for(let b=0;b<=255;b+=5){
  const out=liftSaturation('#'+h(r)+h(g)+h(b)),c=hsl(out);n++;
  assert.ok(c.s>=.45,`${out} s=${c.s}`);assert.ok(c.l>=.24&&c.l<=.76,`${out} l=${c.l}`);
 }
 assert.ok(n>100000);
});
test('white plate is skipped for the fruit colour',()=>{
 const m=mainColour(extractPalette(pixels([[248,248,246,255],70],[[190,35,50,255],30])));
 assert.ok(hue(m)<20||hue(m)>340);
});
test('lifted colours never become pure white or black',()=>{
 for(const c of ['#000000','#ffffff'])assert.ok(!['#000000','#ffffff'].includes(liftSaturation(c)));
 assert.ok(!['#000000','#ffffff'].includes(mainColour([{hex:'#ffffff',share:1}])));
});
test('lift raises low saturation to the floor and leaves vivid colours alone',()=>{
 assert.ok(saturation(liftSaturation('#8a8a90'))>=.45);
 assert.equal(liftSaturation('#be2332'),'#be2332');
});
