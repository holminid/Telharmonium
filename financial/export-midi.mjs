/* Standard MIDI File 1, offline replay of the exact archived score path. */
import {archivePlan} from './retrospective.mjs';
import {createContinuation,beatSeconds,localTimeContext} from './continuation.mjs';
import {phraseMidi,ROLE_CHANNEL} from './web-midi.mjs';
const PPQ=960;const encoder=new TextEncoder();
const u16=n=>[(n>>>8)&255,n&255],u32=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
function vlq(n){if(!Number.isInteger(n)||n<0||n>0x0fffffff)throw Error('MIDI delta out of range');let out=[n&127];while(n>>>=7)out.unshift((n&127)|128);return out;}
const textMeta=(type,s)=>{let b=[...encoder.encode(s)];return [0xff,type,...vlq(b.length),...b]};
const track=(events,end)=>{let data=[],prior=0;events.sort((a,b)=>a.tick-b.tick||a.order-b.order);for(const e of events){if(e.tick<prior)throw Error('MIDI order');data.push(...vlq(e.tick-prior),...e.data);prior=e.tick;}data.push(...vlq(Math.max(0,end-prior)),0xff,0x2f,0);return [...encoder.encode('MTrk'),...u32(data.length),...data]};
const rolesByChannel=Object.fromEntries(Object.entries(ROLE_CHANNEL).map(([k,v])=>[v-1,k]));rolesByChannel[9]='drums';
const program={bass:38,k1:4,k2:5,vector:81,brass:62,organ:16,wind:65,dx:5,dxReply:5,guitar1:30,guitar2:30,guitar3:30,guitar4:30,lowBrass:57,mallet:12,drums:0};
const dxPrograms={'original-tine':4,'original-fm-bass':38,'original-glass':14,'original-pad':89,'original-swell-brass':62,'original-reed':65,'original-pluck':81,'original-fm-lead':80};
// One displayed historical snapshot, identical initial state and silent prefix pre-roll as audio.mjs.
export function realizeArchive(snapshot,periodicity=.55){const archive=archivePlan(snapshot,periodicity),shape=createContinuation(),start=archive.numberForIndex(archive.firstIndex),end=archive.numberForIndex(archive.lastIndex),phrases=[];for(let i=0;i<=end;i++){const r=archive.plan(i),stamp=r.view?.plot?.timestamps?.[r.view.index]??null;const p=shape({...r.p,timeContext:localTimeContext(r.source,stamp),styleSelection:'auto'});if(i>=start)phrases.push({...p,observationTimestamp:stamp});}return{phrases,firstIndex:archive.firstIndex,lastIndex:archive.lastIndex};}
export function buildArchiveMidi(snapshot,periodicity=.55){
 const {phrases,firstIndex,lastIndex}=realizeArchive(snapshot,periodicity);if(!phrases.length)throw Error('No archived observations');let offset=0,previousMeter=null,totalSeconds=0,notes=0,tempoEvents=0;const conductor=[],channels=Array.from({length:16},()=>[]),used=new Set(),lastProgram=new Map();const event=(list,tick,order,data)=>list.push({tick,order,data});
 event(conductor,0,-10,textMeta(3,'Financial Musification - time series'));event(conductor,0,-9,textMeta(1,'Archived observations; original deterministic score. GM2 programs are approximations, not Faust patches.'));eventsForGm2();
 // GM2 system on exists only in this downloaded file; Web MIDI output does not send SysEx or programs.
 function eventsForGm2(){event(conductor,0,-8,[0xf0,0x05,0x7e,0x7f,0x09,0x03,0xf7]);}
 for(const [ch,rows] of channels.entries()){const role=rolesByChannel[ch];event(rows,0,-10,textMeta(3,role));event(rows,0,-9,[0xb0|ch,0,ch===9?120:121]);event(rows,0,-8,[0xb0|ch,32,0]);event(rows,0,-7,[0xc0|ch,program[role]]);lastProgram.set(ch,program[role]);}
 for(const p of phrases){const compound=p.meter!=='4/4',qPerTactus=compound?1.5:1,tactusTicks=PPQ*qPerTactus,signature=p.meter??'4/4';
  if(Number.isFinite(p.observationTimestamp))event(conductor,offset,-5,textMeta(6,`Observation ${p.index+1} | ${new Date(p.observationTimestamp).toISOString()}`));if(p.cue)event(conductor,offset,-5,textMeta(6,String(p.cue)));
  if(signature!==previousMeter){const [num,den]=signature.split('/').map(Number);event(conductor,offset,-4,[0xff,0x58,0x04,num,Math.log2(den),compound?36:24,8]);previousMeter=signature;}
  // 1/16 tactus tempo segments. Each tempo equals exact integrated clock interval / quarter-note length, not an instantaneous BPM guess.
  const step=1/16;for(let k=0;k<128;k++){const a=k*step,b=(k+1)*step,dt=beatSeconds(p,b)-beatSeconds(p,a),us=Math.round(dt*1e6/(step*qPerTactus));event(conductor,offset+Math.round(a*tactusTicks),-3,[0xff,0x51,3,(us>>16)&255,(us>>8)&255,us&255]);tempoEvents++;}
  for(const [ch,id] of [[ROLE_CHANNEL.dx-1,p.dxProgram],[ROLE_CHANNEL.dxReply-1,p.dxReplyProgram]])if(id&&dxPrograms[id]!==undefined&&lastProgram.get(ch)!==dxPrograms[id]){lastProgram.set(ch,dxPrograms[id]);event(channels[ch],offset,-2,[0xc0|ch,dxPrograms[id]]);}
  const x=phraseMidi(p);for(const e of x.events){const ch=e.data[0]&15;used.add(ch);event(channels[ch],offset+Math.round(e.beat*tactusTicks),e.priority,e.data);}
  notes+=p.notes.length;totalSeconds+=p.duration;offset+=8*tactusTicks;
 }
 const chunks=[track(conductor,offset),...channels.map(events=>track(events,offset))];let header=[...encoder.encode('MThd'),0,0,0,6,0,1,...u16(chunks.length),...u16(PPQ)];const size=header.length+chunks.reduce((a,x)=>a+x.length,0);const bytes=new Uint8Array(size);let i=0;for(const x of [header,...chunks]){bytes.set(x,i);i+=x.length;}
 return {bytes,stats:{phrases:phrases.length,notes,tracks:chunks.length,usedChannels:[...used].sort((a,b)=>a-b).map(x=>x+1),tempoEvents,firstIndex,lastIndex,totalSeconds,ppq:PPQ}};
}
export function downloadArchiveMidi(snapshot){const {bytes,stats}=buildArchiveMidi(snapshot);const url=URL.createObjectURL(new Blob([bytes],{type:'audio/midi'})),a=document.createElement('a');a.href=url;a.download='Telharmonium-financial-time-series.mid';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);return stats;}
