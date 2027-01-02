const toggle=document.querySelector('#financialDemoToggle'),slot=document.querySelector('#financialDemoSlot');
let frame=null,observer=null,preloadPromise=null,closing=false;
// Initial request only: no audio, no polling and no iframe until the visitor opens the card.
function dataOnly(){
 if(!preloadPromise)preloadPromise=import('../../financial/market-basket.mjs').then(m=>{m.primeMarket();return m;});
 return preloadPromise;
}
window.telhFinancialPreload=async options=>(await dataOnly()).takeMarketPreload(options);
// Narrow same-origin event bridge. No prices, notes, identifiers or MIDI device information.
const demoEvents=new Set(['demo-play-realtime','demo-play-series','demo-active-30s','demo-midi-export']);
window.telhFinancialAnalytics=(sender,id)=>{if(!closing&&frame&&sender===frame.contentWindow&&demoEvents.has(id))document.dispatchEvent(new CustomEvent('telh-financial-activity',{detail:id}));};
function prewarm(){if(!document.hidden&&!frame)void dataOnly().catch(()=>{});}
if('requestIdleCallback' in window)window.requestIdleCallback(prewarm,{timeout:1500});else window.setTimeout(prewarm,700);
function open(){
 void dataOnly().catch(()=>{});
 frame=document.createElement('iframe');const active=frame;frame.title='Financial Musification';frame.allow='midi';
 // The player is hosted on this same origin. The query enables compact embedding; never starts audio.
 frame.src=new URL('../../financial/index.html?embed=1',import.meta.url).href;
 frame.addEventListener('load',()=>{if(frame!==active)return;try{const card=active.contentDocument.querySelector('#financial-demo');if(!card)return;const measure=()=>{if(frame===active)active.style.height=Math.ceil(card.getBoundingClientRect().height+1)+'px';};measure();if('ResizeObserver' in window){observer=new ResizeObserver(measure);observer.observe(card);} }catch{}});
 document.body.dataset.demoOpen='true';document.querySelector('.diagram-section')?.getAnimations?.({subtree:true}).forEach(a=>a.cancel());
 slot.hidden=false;toggle.setAttribute('aria-expanded','true');slot.append(frame);
}
async function close(){
 if(!frame||closing)return;closing=true;toggle.disabled=true;const active=frame;
 // Explicit stop: hide/remove only after owned audio and Web MIDI cleanup.
 try{await active.contentWindow?.demoAudio?.dispose?.();}finally{observer?.disconnect();observer=null;active.remove();frame=null;slot.hidden=true;toggle.setAttribute('aria-expanded','false');delete document.body.dataset.demoOpen;toggle.disabled=false;closing=false;toggle.focus();}
}
toggle.addEventListener('click',()=>{if(frame)void close();else open();});
