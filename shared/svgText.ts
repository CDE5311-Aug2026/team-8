export const escapeXml=(value:string)=>value.replace(/[<>&"']/g,char=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[char]!));
// Word wrap to at most `max` characters per line; a word longer than a line is cut.
export function wrapWords(value:string,max:number):string[]{
 const lines:string[]=[];let cur='';
 for(let word of value.trim().split(/\s+/).filter(Boolean)){
  while(word.length>max){if(cur){lines.push(cur);cur='';}lines.push(word.slice(0,max));word=word.slice(max);}
  if(!word)continue;
  if(!cur)cur=word;else if(cur.length+1+word.length<=max)cur+=' '+word;else{lines.push(cur);cur=word;}
 }
 if(cur)lines.push(cur);
 return lines;
}
