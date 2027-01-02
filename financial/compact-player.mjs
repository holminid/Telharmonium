import {MARKET_MODE,BASKET,takeMarketPreload} from './market-basket.mjs';
import {observationNarrative,metricLegend,musicalNarrative} from './market-narrative.mjs';
import {makeActualController,graphData} from './actual.mjs';
import {play,stop,readback} from './audio.mjs';
import {archivePlan,archiveMarkers} from './retrospective.mjs';
import {createMidiOutput,ROLE_CHANNEL} from './web-midi.mjs';
import {downloadArchiveMidi} from './export-midi.mjs';
const $=s=>document.querySelector(s),ns='http://www.w3.org/2000/svg';
let parentData=null;try{if(window.parent!==window&&new URLSearchParams(location.search).has('embed')&&window.parent.location.origin===location.origin&&typeof window.parent.telhFinancialPreload==='function')parentData=window.parent.telhFinancialPreload;}catch{}
const actual=makeActualController({openBasket:options=>!options.series&&parentData?parentData(options):takeMarketPreload(options)});
function demoMetric(id){try{if(window.parent!==window&&parent.location.origin===location.origin)parent.telhFinancialAnalytics?.(window,id);}catch{}}
const marketColors=['#C9A44A','#F5F0E6','#73D0E7','#C1D9C2','#E67C2E','#FA8EA8'];const colors=['#73D0E7','#C9A44A','#F5F0E6','#FA8EA8','#E67C2E','#FEF61B'],names=metricLegend.map(m=>m.name);
let source=MARKET_MODE,mode='realtime',snap=null,view=null,playing=false,starting=false,loadError='',token=0,followLatest=true,currentPhrase=null,sessionSeed=null,lastSessionSeed=null,previewIndex=null,seriesSnapshot=null,scrubbing=false;
const midi=createMidiOutput({onChange:renderMidi});
function renderMidi(st=midi.state()){
 $('#midiDevice').hidden=!st.supported;$('#midiToggle').dataset.armed=String(st.armed);const select=$('#midiPort'),key=JSON.stringify(st.outputs);if(select.dataset.ports!==key){select.replaceChildren(new Option('Off',''),...st.outputs.map(x=>new Option(x.name,x.id)));select.dataset.ports=key;}select.value=st.port;
 const wasOnly=$('#midiOnly').checked,busy=playing||starting||st.busy;$('#midiConnect').disabled=busy||st.connected;select.disabled=busy||!st.connected;$('#midiOnly').disabled=busy||!st.armed;if(!st.armed)$('#midiOnly').checked=false;$('#midiIosHelp').hidden=st.supported;$('#midiStatusText').textContent=!st.supported?'Web MIDI unavailable here. Use Chrome on Mac.':st.error||(st.armed?'Selected · Play sends notes':st.connected?'Choose an output':'Connect while stopped.');
 if((playing||starting)&&!st.armed&&wasOnly)void halt();
}
$('#midiConnect').onclick=()=>midi.connect();$('#midiPort').onchange=()=>midi.select($('#midiPort').value);renderMidi();
const partNames={bass:'Bass',k1:'Keys 1',k2:'Keys 2',vector:'Synth lead',brass:'Brass',organ:'Organ',wind:'Wind',dx:'FM voice',dxReply:'FM reply',guitar1:'Guitar 1',guitar2:'Guitar 2',guitar3:'Guitar 3',guitar4:'Guitar 4',lowBrass:'Low brass',mallet:'Mallets'};
for(const [part,ch] of [...Object.entries(ROLE_CHANNEL),['drums',10]].sort((a,b)=>a[1]-b[1])){const el=document.createElement('span'),number=document.createElement('b');el.className='midi-channel';number.textContent=String(ch).padStart(2,'0');el.append(number,document.createTextNode(part==='drums'?'Drums':partNames[part]??part));$('#midiChannels').append(el);}
$('#infoToggle').onclick=()=>{const show=$('#infoToggle').getAttribute('aria-expanded')!=='true';$('#infoToggle').setAttribute('aria-expanded',String(show));$('#playerControls').setAttribute('aria-hidden',String(show));$('#playerControls').inert=show;$('#cardInfo').setAttribute('aria-hidden',String(!show));$('#cardInfo').inert=!show;};
$('#interpretInfoToggle').onclick=()=>{const show=$('#interpretInfoToggle').getAttribute('aria-expanded')!=='true';$('#interpretInfoToggle').setAttribute('aria-expanded',String(show));$('#graphPanel').dataset.interpretHelp=String(show);$('#sourcePlot').setAttribute('aria-hidden',String(show));$('#sourcePlot').inert=show;$('#interpretContent').setAttribute('aria-hidden',String(show));$('#interpretContent').inert=show;$('#interpretHelp').setAttribute('aria-hidden',String(!show));$('#interpretHelp').inert=!show;};
$('#midiToggle').onclick=()=>{const show=$('#midiToggle').getAttribute('aria-expanded')!=='true';$('#midiToggle').setAttribute('aria-expanded',String(show));$('#graphPanel').setAttribute('aria-hidden',String(show));$('#graphPanel').inert=show;$('#midiPanel').setAttribute('aria-hidden',String(!show));$('#midiPanel').inert=!show;};
function svgEl(tag,attrs){const el=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,v));return el}
function legend(el,labels,cs,details){el.replaceChildren();labels.forEach((v,i)=>{const t=document.createElement('span'),dot=document.createElement('i');dot.style.setProperty('--c',cs[i]);if(details)t.title=details[i].definition+' Music: '+details[i].music;t.append(dot,document.createTextNode(v));el.append(t)})}
function empty(svg,msg){svg.replaceChildren(svgEl('text',{x:300,y:53,class:'empty'}));svg.firstChild.textContent=msg;delete svg.dataset.key;}
function plot(svg,values,stamps,cs,index,{fixed=false,marks=[]}={}){
 const key=JSON.stringify([values,stamps,cs,fixed,marks.map(x=>[x.index,x.kind])]);const lo=fixed?0:Math.min(...values.flat().filter(Number.isFinite)),hi=fixed?1:Math.max(...values.flat().filter(Number.isFinite)),span=hi-lo||1;
 const x=i=>600*(stamps[i]-stamps[0])/(stamps.at(-1)-stamps[0]||1), y=v=>90-80*(v-lo)/span;
 if(svg.dataset.key!==key){svg.replaceChildren();svg.dataset.key=key;[25,50,75].forEach(y=>svg.append(svgEl('line',{x1:0,x2:600,y1:y,y2:y,class:'grid'})));
 if(Number.isFinite(lo))values.forEach((v,j)=>{let path='',open=false;v.forEach((v,i)=>{if(!Number.isFinite(v)){open=false;return;}path+=(open?'L':'M')+x(i).toFixed(2)+','+y(v).toFixed(2)+' ';open=true;if(stamps.length<=48)svg.append(svgEl('circle',{cx:x(i),cy:y(v),r:'.8',fill:cs[j],class:'point'}));});svg.append(svgEl('path',{d:path,stroke:cs[j],'stroke-width':1.05,class:'trace'}));});
 for(const m of marks){if(m.index>=0&&m.index<stamps.length){const cx=x(m.index),el=svgEl('circle',{cx,cy:8,r:2.4,fill:'#C1D9C2'}),title=svgEl('title',{});title.textContent=m.kind;el.append(title);svg.append(el);}}
 svg.append(svgEl('line',{y1:0,y2:100,class:'cursor'}));}
 const c=svg.querySelector('.cursor');c.setAttribute('x1',x(index));c.setAttribute('x2',x(index));
}
function textStatus(s){
 if(loadError)return 'Source unavailable';
 if(!s)return 'Connecting…';
 if(s.initializing)return 'Updating market observations…';
 if(s.mode===MARKET_MODE&&s.localReplay)return 'Recorded replay';
 if(['Crypto live',MARKET_MODE].includes(s.mode)&&['missing','partial','stale','timestamp-conflict','historical-replay'].includes(s.health))return 'Source '+s.health.replace('historical-replay','pending fresh observation');
 return '';
}
function setAudioStatus(msg){const el=$('#audioStatus');el.textContent=msg;updateStatusLine();}
function updateStatusLine(){document.querySelector('.statusline').hidden=!$('#dataStatus').textContent&&!$('#audioStatus').textContent;}
function render(){
 const latest=actual.snapshot();snap=latest?.mode===source?latest:null;const s=mode==='series'&&seriesSnapshot?seriesSnapshot:playing&&view?view:snap;$('#midiExport').disabled=mode!=='series'||!s||starting;
 $('#markets').setAttribute('aria-pressed',String(source===MARKET_MODE));$('#crypto').setAttribute('aria-pressed',String(source==='Crypto live'));
 $('#realtime').setAttribute('aria-pressed',String(mode==='realtime'));$('#series').setAttribute('aria-pressed',String(mode==='series'));$('#realtime').disabled=source==='Energy archive'||starting;
 $('#play').disabled=!playing&&!starting&&(!s||s.initializing);$('#play').textContent=playing||starting?'Stop':'Play';$('#restart').disabled=!s||starting;$('#cursor').disabled=!s||starting;
 $('#dataStatus').textContent=textStatus(snap);updateStatusLine();$('#sourceCredit').innerHTML=source!=='Energy archive'?'<a href="https://www.coinlore.com/" target="_blank" rel="noopener">Data provided by CoinLore</a>':'<a href="https://www.eia.gov/petroleum/supply/weekly/index.php" target="_blank" rel="noopener">Source: U.S. Energy Information Administration</a>';
 legend($('#featureLegend'),names,colors,metricLegend);$('#sourceLabel').textContent=source===MARKET_MODE?'Token prices':source==='Crypto live'?'Prices':'Inventories';$('#sourceLabel').title=source===MARKET_MODE?'Traded token-market prices, not official exchange or spot commodity quotes':'';legend($('#sourceLegend'),source===MARKET_MODE?BASKET.map(a=>a.name):source==='Crypto live'?['Bitcoin','Ether']:['Crude oil inventories','Gasoline inventories'],source===MARKET_MODE?marketColors:['#C9A44A','#F5F0E6']);if(source===MARKET_MODE)[...$('#sourceLegend').children].forEach((el,j)=>el.title=BASKET[j].symbol+' · '+BASKET[j].name);
 if(!s){empty($('#source'),'Waiting for observations');empty($('#interpret'),'No source');$('#cue').textContent='';$('#observationStory').textContent='';$('#arc').hidden=true;return;}
 const g=graphData(s);const first=mode==='series'?Math.max(0,3-Math.max(0,s.frames.length-g.timestamps.length)):0;let i=previewIndex!==null?previewIndex:playing&&view?view.index:followLatest&&mode==='realtime'?g.timestamps.length-1:Math.min(g.timestamps.length-1,Number($('#cursor').value));i=Math.max(first,Math.min(g.timestamps.length-1,i));$('#cursor').min=first;$('#cursor').max=g.timestamps.length-1;$('#cursor').value=i;$('#cursor').style.setProperty('--progress',100*i/Math.max(1,g.timestamps.length-1)+'%');
 const marks=mode==='series'?archiveMarkers(s):[];plot($('#source'),g.indexed,g.timestamps,source===MARKET_MODE?marketColors:['#C9A44A','#F5F0E6'],i,{marks});plot($('#interpret'),g.curves,g.timestamps,colors,i,{fixed:true,marks});
 $('#arc').hidden=mode!=='series';$('#arc').textContent=marks.length?'Historical cues · '+marks.length+' marked turns/events':'No prominent recorded turn';
 const stamp=new Date(g.timestamps[i]);$('#cue').textContent=(source!=='Energy archive'?stamp.toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'}):stamp.toISOString().slice(0,10))+' · '+g.raw[i].map((v,j)=>(source==='Energy archive'?['Crude oil','Gasoline'][j]:s.names[j])+' '+(v==null?'—':v.toLocaleString('en-US',{maximumFractionDigits:2}))).join(' · ')+(source!=='Energy archive'?' USD':' thousand barrels');
 if(source===MARKET_MODE&&mode==='realtime'&&snap?.ageMs!=null){const t=$('#cue').textContent,split=t.indexOf(' · ');$('#cue').textContent=t.slice(0,split)+' · indicative '+Math.ceil(snap.ageMs/60000)+' min old'+t.slice(split);}$('#cue').title=$('#cue').textContent+' · '+(source==='Energy archive'?'Physical stocks, not prices.':source===MARKET_MODE?'USD token-market prices. Not official underlying quotes.':'USD reference quotes');
 const story=observationNarrative(g.raw,i,s.names,source);$('#observationStory').textContent=story.headline+(story.changes.length?' · '+(source===MARKET_MODE?story.changes.slice().sort((a,b)=>Math.abs(b.percent)-Math.abs(a.percent)).slice(0,3).map(x=>x.name+' '+(x.percent>=0?'+':'−')+Math.abs(x.percent).toFixed(2)+'%').join(' · '):story.description):'');$('#observationStory').title=$('#observationStory').textContent+' · '+(story.basis??story.description);
}
function drawMusic(p){const svg=$('#music');svg.replaceChildren();const roles=['bass','k1','k2','mallet','dx','dxReply','vector','brass','lowBrass','organ','wind','guitar1','guitar2','guitar3','guitar4','kick','snare','hat','cymbal','tom','clap','conga','shaker'];const cs=['#C9A44A','#73D0E7','#F5F0E6','#FA8EA8','#CECE85','#C1D9C2','#4D6F73','#99DBE5','#8DB3CB','#B3C9C0','#9BCBE6','#498483','#C1D9C2','#73D0E7','#C9A44A','#FEF61B','#E67C2E','#D4D3CB','#F5F0E6','#EFAD72','#A4BCCF','#CEA67D','#A7BBB4'];for(const n of p.notes){const j=roles.indexOf(n.role);svg.append(svgEl('rect',{x:n.beat*75,y:j*(113/roles.length)+1,width:Math.max(1,n.len*75),height:Math.min(4.5,108/roles.length),fill:cs[j],opacity:n.velocity}));}
 // Expose market narrative, not compositional palette machinery.
 const details=(p.contextEvents??[]).map(e=>e.label+' | '+e.status+' | '+(e.source??e.basis)).join('\n');
 const event=p.cue?p.cue:p.anticipation?'Foreshadowing: '+p.anticipation:p.recovery?'After '+p.recovery:p.crossPollination?.reason==='observed-shift'?'Observed shift':null;
 $('#musical').textContent=[event,musicalNarrative(p)].filter(Boolean).join(' · ');$('#musical').title=[$('#musical').textContent,details].filter(Boolean).join('\n');
}
async function halt(){++token;playing=false;starting=false;view=null;await stop();renderMidi();setAudioStatus('');render();}
async function choose(next,nextMode){const t=++token;playing=false;starting=false;view=null;await stop();renderMidi();if(t!==token)return;actual.reset();source=next;mode=next==='Energy archive'?'series':nextMode;sessionSeed=null;loadError='';currentPhrase=null;seriesSnapshot=null;previewIndex=null;followLatest=mode==='realtime';$('#cursor').value=0;empty($('#music'),'');$('#musical').textContent='';setAudioStatus('');render();try{await actual.select(source,()=>{if(token===t||source===actual.mode())render()},{series:mode==='series'});}catch(e){if(token===t)loadError=e.message;}if(token===t)render();}
async function start(reuseSeed=false,seekIndex=null,seekSnapshot=null){if(!snap||snap.initializing||starting||playing||midi.state().busy)return;document.querySelectorAll('audio,video').forEach(m=>{if(!m.paused)m.pause()});const id=++token,chosenMode=mode,chosenSource=source,archive=chosenMode==='series'?archivePlan(seekSnapshot??seriesSnapshot??snap,.55):null;
 if(archive){seriesSnapshot=archive.snapshot;seekIndex=Math.max(archive.firstIndex,Math.min(archive.lastIndex,seekIndex??Number($('#cursor').value)));}else{seriesSnapshot=null;seekIndex=null;}
 // Fresh realtime Play receives a new composition identity; Restart deliberately
 // replays the same identity and current observation. Archive runs retain their
 // deterministic date/source-derived identity. No random market observations.
 if(chosenSource!=='Energy archive'&&chosenMode==='realtime'){
  if(!reuseSeed||sessionSeed===null){const buf=new Uint32Array(1);crypto.getRandomValues(buf);sessionSeed=buf[0];if(sessionSeed===lastSessionSeed)sessionSeed=(sessionSeed+1)>>>0;lastSessionSeed=sessionSeed;}
 }else sessionSeed=null;
 let firstPlaybackTime=null,tracked30=false;starting=true;renderMidi();view=null;currentPhrase=null;empty($('#music'),'');$('#musical').textContent='';$('#cursor').value=seekIndex??($('#cursor').max||0);previewIndex=seekIndex;setAudioStatus('Starting…');render();
 try{await play({date:new Date().toISOString().slice(0,10),mode:'Markets',periodicity:.55,retrospective:!!archive,midiOutput:midi,midiOnly:$('#midiOnly').checked&&midi.state().armed,startNumber:archive?archive.numberForIndex(seekIndex):0,styleSelection:()=> 'auto',plan:archive?archive.plan:actual.planner(.55,{sessionSeed})},(p,_source,v)=>{if(id!==token)return;const rb=readback();if(rb.playing&&Number.isFinite(rb.contextTime)){if(firstPlaybackTime===null){firstPlaybackTime=rb.contextTime;demoMetric(chosenMode==='series'?'demo-play-series':'demo-play-realtime');}else if(!tracked30&&rb.contextTime-firstPlaybackTime>=30){tracked30=true;demoMetric('demo-active-30s');}}currentPhrase=p;view=v;if(!scrubbing)previewIndex=null;drawMusic(p);render()},msg=>{if(id!==token)return;if(msg.includes('paused')){playing=false;starting=false;view=null;renderMidi();setAudioStatus('Paused');render();}else setAudioStatus(msg.startsWith('Playing')?'':msg.startsWith('Loading')?'Loading audio…':msg);});if(id!==token)return;starting=false;playing=readback().playing;renderMidi();render();}catch(e){if(id===token){starting=false;playing=false;renderMidi();setAudioStatus('Audio unavailable');render();}}}
$('#markets').onclick=()=>choose(MARKET_MODE,'realtime');$('#crypto').onclick=()=>choose('Crypto live','realtime');
$('#realtime').onclick=()=>{if(source!=='Energy archive'&&mode!=='realtime')choose(source,'realtime')};$('#series').onclick=()=>{if(mode!=='series')choose(source,'series')};
$('#play').onclick=()=>playing||starting?halt():start();
$('#restart').onclick=async()=>{const was=playing;await halt();currentPhrase=null;previewIndex=null;followLatest=mode==='realtime';$('#cursor').value=mode==='series'?Number($('#cursor').min):0;empty($('#music'),'');$('#musical').textContent='';render();if(was)await start(true);};
$('#cursor').oninput=()=>{scrubbing=true;followLatest=false;previewIndex=Number($('#cursor').value);render()};
$('#cursor').onchange=async()=>{
 scrubbing=false;const selected=Number($('#cursor').value),was=playing,held=seriesSnapshot??view??snap;
 if(!held)return;
 // Historical scrubbing of realtime explicitly enters Time series. The same
 // historical observations are frozen, never invented as live data.
 if(mode==='realtime'&&selected<Number($('#cursor').max)){mode='series';seriesSnapshot=structuredClone(held);}
 if(mode==='series'){await halt();previewIndex=selected;$('#cursor').value=selected;render();if(was)await start(true,selected,seriesSnapshot??held);}
 else{previewIndex=null;followLatest=true;render();}
};
$('#midiExport').onclick=e=>{const s=seriesSnapshot??snap;if(mode!=='series'||!s)return;try{downloadArchiveMidi(structuredClone(s));if(e.isTrusted)demoMetric('demo-midi-export');}catch(e){setAudioStatus('MIDI export unavailable');}};
document.addEventListener('play',e=>{if((e.target instanceof HTMLMediaElement)&&!e.target.paused&&(playing||starting))void halt();},true);
window.addEventListener('pagehide',()=>{actual.reset();void stop()});window.demoAudio={readback,stop:halt,dispose:async()=>{actual.reset();await halt();},phrase:()=>currentPhrase,source:()=>actual.snapshot(),mode:()=>mode,sessionSeed:()=>sessionSeed,style:()=> 'auto'};
for(const m of metricLegend){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=m.name+': ';dd.textContent=m.definition+' Music: '+m.music+'.';$('#metricHelp').append(dt,dd)}
empty($('#music'),'');void choose(MARKET_MODE,'realtime');
