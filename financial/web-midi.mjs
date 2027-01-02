/* Optional local MIDI output from the existing shaped phrase. No second planner or clock. */
import {beatSeconds} from './continuation.mjs';
export const ROLE_CHANNEL=Object.freeze({bass:1,k1:2,k2:3,vector:4,brass:5,organ:6,wind:7,dx:8,dxReply:9,guitar1:11,guitar2:12,guitar3:13,guitar4:14,lowBrass:15,mallet:16});
export const GM2_DRUM=Object.freeze({kick:36,snare:38,hat:42,cymbal:49,tom:45,clap:39,conga:64,shaker:82});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));const u7=x=>clamp(Math.round(x),0,127);
const bend=(ch,semi)=>{const v=clamp(Math.round(8192+8192*semi/2),0,16383);return[0xe0|ch,v&127,(v>>7)&127]};
// Each note is taken from the final shaped phrase; MIDI note durations use exactly the same beatSeconds.
// Legato transitions preserve pitch identity and onset and have new-note-on before old-note-off at the same timestamp.
// A receiver that supports mono legato/portamento may respond accordingly; actual Faust envelopes cannot travel through MIDI.
export function phraseMidi(p,{expression=true}={}){
 const events=[], intervals=[];const emit=(beat,priority,data)=>events.push({beat,priority,data});
 for(const n of p.notes){
  const drum=!n.pitch,ch=drum?9:(ROLE_CHANNEL[n.role]??0)-1,pitch=drum?GM2_DRUM[n.role]:n.pitch;
  if(!Number.isInteger(ch)||ch<0||ch>15||!Number.isInteger(pitch)||pitch<0||pitch>127||!Number.isFinite(n.beat)||!Number.isFinite(n.len)||n.len<=0||n.beat<0||n.beat+n.len>8.000001) throw new Error('Unmapped or invalid MIDI note: '+n.role);
  const end=n.beat+n.len,vel=clamp(Math.round(n.velocity*127),1,127);
  if(expression&&!drum){
   // CC11 is an explicit approximate translation of authored performer swell, not of intrinsic patch motion.
   const sw=n.swell??(['brass','lowBrass','wind','organ','vector'].includes(n.role)?.2:undefined); if(Number.isFinite(sw)&&sw>0){const low=u7(127*(1-clamp(sw,0,.8)*.55));emit(n.beat,1,[0xb0|ch,11,low]);emit(n.beat+n.len*.45,1,[0xb0|ch,11,127]);emit(end,0,[0xb0|ch,11,127]);}
   // Conventional receiver pitch-bend range is ±2 semitones; deliberately avoid RPN or program changes.
   if(Number.isFinite(n.bend)&&n.bend!==0){emit(n.beat,1,bend(ch,n.bend));emit(Math.min(end,n.beat+(n.bendTime??n.len*.4)),1,bend(ch,0));emit(end,0,bend(ch,0));}
  }
  emit(n.beat,2,[0x90|ch,pitch,vel]);emit(end,n.slurToNext?3:0,[0x80|ch,pitch,0]);intervals.push({ch,pitch,start:n.beat,end});
 }
 events.sort((a,b)=>a.beat-b.beat||a.priority-b.priority);return {events,intervals};
}
export function createMidiOutput({navigatorObject=globalThis.navigator,now=()=>performance.now(),onChange=()=>{}}={}){
 let access=null,port=null,armed=false,lastError='',pending=[],used=new Set(),busy=false,selectionToken=0;
 const supported=()=>typeof navigatorObject?.requestMIDIAccess==='function';
 const outputs=()=>access?[...access.outputs.values()].filter(p=>p.state==='connected').map(p=>({id:p.id,name:p.name||p.manufacturer||'MIDI output'})):[];
 const state=()=>({supported:supported(),connected:!!access,port:port?.id??'',armed,busy,outputs:outputs(),error:lastError});
 const notify=()=>onChange(state());
 function panic(){
  const target=port; if(!target){pending=[];used.clear();return;}const stamp=now();
  try{target.clear();}catch(e){lastError='MIDI queue clear failed';}
  // Cancel only this application's selected-port queue; release exact outstanding notes, not every note on a shared device.
  const notes=new Set(pending.filter(n=>n.start<=stamp+3&&n.end>=stamp-3).map(n=>n.ch+':'+n.pitch));
  try{for(const k of notes){const [ch,pitch]=k.split(':').map(Number);target.send([0x80|ch,pitch,0]);}for(const ch of used){if(ch===9)continue;target.send(bend(ch,0));target.send([0xb0|ch,11,127]);}}catch(e){lastError='MIDI output disconnected';}
  pending=[];used.clear();
 }
 async function connect(){if(busy)return false;if(!supported()){lastError='Web MIDI unavailable in this browser';notify();return false;}busy=true;notify();try{access=await navigatorObject.requestMIDIAccess({sysex:false});lastError='';access.onstatechange=()=>{if(port&&port.state!=='connected'){panic();port=null;armed=false;lastError='MIDI output disconnected';}notify();};return true;}catch(e){lastError='MIDI permission unavailable';return false;}finally{busy=false;notify();}}
 async function select(id){if(busy)return false;const token=++selectionToken;panic();armed=false;port=null;lastError='';if(!id){notify();return false;}const next=access?.outputs.get(id);if(!next||next.state!=='connected'){lastError='No connected MIDI output';notify();return false;}busy=true;notify();try{await next.open();if(token!==selectionToken||next.state!=='connected')throw Error('Disconnected');port=next;armed=true;return true;}catch(e){lastError='Could not open MIDI output';return false;}finally{busy=false;notify();}}
 function schedule(p,t,ctx){if(!armed||!port)return 0;const anchor=ctx.getOutputTimestamp?.(),n=now(),base=anchor&&anchor.performanceTime>0&&Number.isFinite(anchor.contextTime)?anchor.performanceTime+(t-anchor.contextTime)*1000:n+(t-ctx.currentTime)*1000;
  try{const x=phraseMidi(p);pending=pending.filter(y=>y.end>=n-5);for(const q of x.intervals){const start=base+beatSeconds(p,q.start)*1000,end=base+beatSeconds(p,q.end)*1000;pending.push({...q,start,end});used.add(q.ch);}for(const e of x.events){port.send(e.data,Math.max(n,base+beatSeconds(p,e.beat)*1000));}return x.events.length;}catch(e){panic();armed=false;port=null;lastError='MIDI output stopped: '+e.message;notify();return 0;}}
 function stop(){panic();notify();}
 return {state,connect,select,schedule,stop};
}
