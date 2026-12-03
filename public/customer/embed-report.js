// Inside another page (the designer's portfolio draws its own phone and status bar around the
// app), tell that page the colour at the top, the same one status-bar.js gives Safari's bar, and
// whether the screen has scrolled, so its status bar matches and it can blur what slides under.
// Opened on its own, this does nothing.
(function(){
 if(window.parent===window)return;
 var meta=document.querySelector('meta[name="theme-color"]'),probe=document.createElement('i'),last='';
 // theme-color may be a hex or rgb(): send it as rgb() either way.
 function rgb(c){probe.style.color='';probe.style.color=c;if(!probe.isConnected)document.body.appendChild(probe);return getComputedStyle(probe).color;}
 function scrolled(){
  var el=document.elementFromPoint(window.innerWidth/2,40);
  while(el){var oy=getComputedStyle(el).overflowY;if((oy==='auto'||oy==='scroll')&&el.scrollHeight>el.clientHeight)return el.scrollTop>0;el=el.parentElement;}
  return (document.scrollingElement?document.scrollingElement.scrollTop:0)>0;
 }
 function send(){
  if(!document.body)return;
  var color=rgb(meta?meta.getAttribute('content')||'#f5f5f2':'#f5f5f2'),s=scrolled(),key=color+'|'+s;
  if(key===last)return;last=key;
  window.parent.postMessage({type:'farmily:top',color:color,scrolled:s},'*');
 }
 probe.hidden=true;
 setInterval(send,150);
 document.addEventListener('scroll',send,{capture:true,passive:true});
})();
