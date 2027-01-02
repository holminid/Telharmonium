import {makeTonalGuide} from './tonal-guide.mjs';
/* Descriptive, retrospective cue proposal. This module is used only for time-series playback; live never looks ahead. */
import {features,toPlot,SAME} from './source-adapter.mjs';
import {phrase} from './planner.mjs';
import {contextualEvents} from './market-events.mjs';
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
export function timelineMarkers(frames){
 const aggregate=frames.map(f=>f.values.every(v=>Number.isFinite(v)&&v>0)?mean(f.values.map(Math.log)):null);
 const finite=aggregate.filter(Number.isFinite); if(finite.length<7)return [];
 const span=Math.max(...finite)-Math.min(...finite); if(span<1e-8)return [];
 const candidates=[];
 for(let i=4;i<aggregate.length-2;i++){
  const a=aggregate[i-2],b=aggregate[i],c=aggregate[i+2];if(![a,b,c].every(Number.isFinite))continue;
  const left=b-a,right=c-b,weight=Math.min(Math.abs(left),Math.abs(right));
  if(left*right<0&&weight>=span*.055)candidates.push({i,kind:left<0?'recovery':'reversal',weight});
 }
 // Select sparse, prominent turns; don't present them as predictions or financial recommendations.
 const chosen=[];for(const x of candidates.sort((a,b)=>b.weight-a.weight||a.i-b.i)){if(chosen.every(y=>Math.abs(x.i-y.i)>=4))chosen.push(x);if(chosen.length>=4)break;}
 return chosen.sort((a,b)=>a.i-b.i).map(x=>({id:x.kind+' at observation '+(x.i+1),kind:x.kind,at:x.i-3,index:x.i}));
}
export function archiveMarkers(snapshot){const turns=timelineMarkers(snapshot.frames),events=contextualEvents(snapshot);const combined=new Map(turns.map(t=>[t.at,{...t,context:[]}]));
 for(const e of events){const prev=combined.get(e.at);combined.set(e.at,{id:e.label+(prev?' · '+prev.id:''),kind:e.kind,at:e.at,index:e.index,context:[...(prev?.context??[]),e]});}
 return [...combined.values()].sort((a,b)=>a.at-b.at);}
export function archivePlan(snapshot,periodicity=.55){
 const s=structuredClone(snapshot),frames=s.frames,plot=toPlot(frames,s.maxPlotFrames??48),offset=Math.max(0,frames.length-plot.timestamps.length),markers=archiveMarkers(s);let prev=SAME;const tonalGuide=makeTonalGuide();
 // Capture all archived observations at playback start, preserving their IDs and timestamps.
 const plan=number=>{const i=Math.min(frames.length-1,number+3),held=number+3>=frames.length,f=held?SAME:s.mode==='Token markets'&&frames[i].kind==='provider-snapshot'?frames[i].marketFeature:features(frames,i,s.base);
  const p=phrase({date:new Date(frames[0].asOf).toISOString().slice(0,10),source:s.mode==='Token markets'?'token-market:coinlore:usd:archive':s.mode==='Crypto live'?'crypto:coinlore:usd:archive':'eia:weekly:inventories:archive',number,data:{names:s.names,values:plot.indexed},markers,periodicity,missing:!f,featureOverride:f??SAME,previousFeatureOverride:prev,tonalGuide});prev=f??SAME;
  return {p:{...p,index:i-offset,held,contextEvents:markers.filter(m=>m.at===number).flatMap(m=>m.context??[])},source:s.mode,view:{...s,index:i-offset,plot}};};
 const firstIndex=Math.max(0,3-offset),lastIndex=plot.timestamps.length-1;
 return {plan,markers,snapshot:s,firstIndex,lastIndex,numberForIndex:index=>Math.max(0,Math.min(frames.length-4,Math.round(Number(index))+offset-3))};
}
