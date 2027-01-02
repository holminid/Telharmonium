import {FaustMonoDspGenerator} from './faust.js';
import {phrase,fixtures} from './planner.mjs';
import {createContinuation,beatSeconds,localTimeContext} from './continuation.mjs';
let engine=null, generation=0;
export function isPlaying(){return Boolean(engine);}
export async function play(options,onPhrase,onState=()=>{}){
 if(engine)await stop(); const token=++generation, Context=window.AudioContext||window.webkitAudioContext;
 // A 32 kHz production profile retains the synthetic spectrum through 16 kHz,
 // with fallback where the browser cannot select a sample rate. Playback mode
 // requests a larger hardware buffer rather than interactive low latency.
 let ctx;try{ctx=new Context({sampleRate:32000,latencyHint:'playback'});}catch{ctx=new Context({latencyHint:'playback'});}
 // Invoke resume within the user gesture before downloading.
 await ctx.resume(); onState('Loading compiled Faust instruments…');
 try{
  const [meta,bytes]=await Promise.all([fetch(new URL('./ensemble.json', import.meta.url)).then(r=>r.text()),fetch(new URL('./ensemble.wasm', import.meta.url)).then(r=>r.arrayBuffer())]);
  const module=await WebAssembly.compile(bytes); if(token!==generation){await ctx.close();return;}
  const gen=new FaustMonoDspGenerator();
  const node=await gen.createNode(ctx,'ensemble',{module,json:meta,soundfiles:{}});
  if(!node||!node.parameters)throw Error('Faust AudioWorklet unavailable');
  if(token!==generation){await ctx.close();return;}
  const master=ctx.createGain(), analyser=ctx.createAnalyser();analyser.fftSize=1024;master.gain.value=.65; node.connect(master);master.connect(analyser);const sink=ctx.createGain();sink.gain.value=new URLSearchParams(location.search).has("silent-test")||options.midiOnly?0:1;analyser.connect(sink);sink.connect(ctx.destination);
  let number=Math.max(0,Math.floor(options.startNumber??0)), next=ctx.currentTime+.42, timers=[], latest=null;const scheduleAhead=options.retrospective?.95:.45;const shape=createContinuation();
  // Rebuild the archive's analysis/continuation state silently. Do not schedule
  // skipped notes, guards or old audio. The requested observation is first heard.
  if(options.retrospective&&options.plan&&number>0){
   for(let i=0;i<number;i++){const r=options.plan(i),stamp=r.view?.plot?.timestamps?.[r.view.index]??null;shape({...r.p,timeContext:localTimeContext(r.source,stamp),styleSelection:options.styleSelection?.()??'auto'});}
   next=ctx.currentTime+.42;
  }
  const e={ctx,node,master,analyser,sink,get latest(){return latest;},timer:null,timers,token,submitted:0,skipped:0,midiOutput:options.midiOutput};engine=e;
  const path=n=>'/ensemble/'+n;
  const params=new Set(node.getParams()), lastScheduled=new Map();
  // The generic Faust setter sends both an AudioParam event and a port message.
  // All our controls have actual AudioParams. Schedule through them exactly once,
  // retaining timestamped note gates, and suppress only bit-identical repeats.
  const schedule=(p,t)=>{const eventList=[];for(const c of p.controls){const k=path(c.name);if(!params.has(k))throw Error('missing DSP control '+k);const param=node.parameters.get(k);if(!param)throw Error('missing AudioParam '+k);if(lastScheduled.has(k)&&lastScheduled.get(k)===c.value){e.skipped++;continue;}lastScheduled.set(k,c.value);eventList.push([param,c.value,t+beatSeconds(p,c.beat)]);}for(const [param,value,time] of eventList){param.setValueAtTime(value,time);e.submitted++;}};
  const tick=()=>{if(engine!==e)return;while(next<ctx.currentTime+scheduleAhead){if(next<ctx.currentTime-.05){onState('Audio clock gap · paused');void stop();return;}
   const source=options.mode==='Auto'?(number<10?'Markets':'Crypto'):options.mode, data=fixtures[source], seq=options.mode==='Auto'&&number>=10?number-10:number;
   const resolved=options.plan?options.plan(number):{p:phrase({date:options.date,source,data,number:seq,periodicity:Number(options.periodicity),markers:options.markers?undefined:[]}),source}; const view=resolved.view,stamp=view?.plot?.timestamps?.[view.index]??null;const p=shape({...resolved.p,timeContext:localTimeContext(resolved.source,stamp),styleSelection:options.styleSelection?.()??'auto'});
   schedule(p,next);options.midiOutput?.schedule(p,next,ctx);const timer=setTimeout(()=>{if(engine!==e)return;latest=p;onPhrase(p,resolved.source,resolved.view);timers.splice(timers.indexOf(timer),1);},Math.max(0,(next-ctx.currentTime)*1000));timers.push(timer);
   next+=p.duration;number++;
  }}; e.timer=setInterval(tick,55); tick(); onState('Playing · genuine Faust WASM / AudioWorklet'); return e;
 }catch(err){options.midiOutput?.stop();await ctx.close().catch(()=>{});onState('Audio unavailable: '+err.message);throw err;}
}
export async function stop(){generation++;const e=engine;engine=null;if(!e)return;clearInterval(e.timer);e.midiOutput?.stop();for(const t of e.timers)clearTimeout(t);e.master.gain.cancelScheduledValues(e.ctx.currentTime);e.master.gain.setTargetAtTime(0,e.ctx.currentTime,.015);await new Promise(r=>setTimeout(r,60));e.node.disconnect();e.master.disconnect();e.analyser.disconnect();e.sink.disconnect();await e.ctx.close();}
export function volume(v){if(engine)engine.master.gain.setTargetAtTime(Math.max(0,Math.min(.8,Number(v))),engine.ctx.currentTime,.02);}
export function readback(){if(!engine)return{playing:false,peak:0};const x=new Float32Array(engine.analyser.fftSize);engine.analyser.getFloatTimeDomainData(x);return {playing:true,peak:Math.max(...x.map(Math.abs)),sampleRate:engine.ctx.sampleRate,contextTime:engine.ctx.currentTime,phrase:engine.latest?.number??null,submitted:engine.submitted,skipped:engine.skipped};}
