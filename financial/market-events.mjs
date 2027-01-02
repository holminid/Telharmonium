/* Historical contextual cues, not price causation or a fabricated current market calendar. */
const FED='https://www.federalreserve.gov/newsevents/pressreleases/';
const EIA='https://www.eia.gov/petroleum/supply/weekly/schedule.php';
export const EVENT_REGISTRY=[
 ...['20260729','20260916','20261028','20261209'].map(id=>({id:'fomc-'+id,kind:'FOMC statement',timestamp:Date.parse(id.slice(0,4)+'-'+id.slice(4,6)+'-'+id.slice(6)+'T14:00:00'+(id.startsWith('202612')?'-05:00':'-04:00')),source:FED+'monetary'+id+'a.htm',status:'published announcement',scope:'historical macro context'})),
 ...[['2026-09-10','-04:00'],['2026-10-15','-04:00'],['2026-11-12','-05:00']].map(([d,z])=>({id:'eia-schedule-'+d,kind:'EIA holiday release schedule',timestamp:Date.parse(d+'T12:00:00'+z),source:EIA,status:'published alternate scheduled date',scope:'energy archive'}))
];
export function contextualEvents(s){
 const f=s.frames,out=[];
 if(s.mode==='Energy archive'){
  for(const e of EVENT_REGISTRY){const i=f.findIndex(x=>x.asOf>=e.timestamp);if(i>=3)out.push({...e,index:i,at:i-3,label:e.kind+' '+new Date(e.timestamp).toISOString().slice(5,10),basis:'contextual event within interval preceding period-end observation, not an inventory release timestamp or causal claim'});}
 }else if(['Crypto live','Token markets'].includes(s.mode)){
  // Civil calendar boundary, not a crypto settlement or exchange event.
  for(let i=3;i<f.length;i++){const a=new Date(f[i-1].asOf),b=new Date(f[i].asOf);if(a.getUTCFullYear()!==b.getUTCFullYear()){const t=Date.UTC(b.getUTCFullYear(),0,1);out.push({id:'civil-year-'+b.getUTCFullYear(),kind:'UTC year boundary',timestamp:t,label:'UTC year boundary',source:null,status:'civil calendar context, not market event',scope:'recorded series',index:i,at:i-3,basis:'UTC calendar rollover within recorded window'});}}
 }
 return out;
}
