/* CoinLore actual traded token prices, not official stock/commodity quotes.
 * Separate source adapter; existing crypto and musical engine are unchanged.
 */
import {fetchJson,features,CREDIT} from './source-adapter.mjs';
export const MARKET_MODE='Token markets';
export const BASKET=[{id:'90',slug:'bitcoin',symbol:'BTC',name:'Bitcoin'},{id:'80',slug:'ethereum',symbol:'ETH',name:'Ether'},{id:'161663',slug:'sp500-tokenized-stock-xstock',symbol:'SPYX',name:'S&P 500'},{id:'161667',slug:'nasdaq-tokenized-stock-xstock',symbol:'QQQX',name:'Nasdaq'},{id:'42227',slug:'pax-gold',symbol:'PAXG',name:'Gold'},{id:'183195',slug:'united-states-oil-tokenized-fund-ondo',symbol:'USOon',name:'Oil'}];
const base='https://api.coinlore.net/api/v2/', ids=BASKET.map(a=>a.id).join(','), positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
export const marketHistoryUrl=period=>base+'sparklines/?ids='+ids+'&period='+period;
export const MARKET_TICKER=base+'ticker/?id='+ids;
export const marketLiquidityUrl=id=>base+'coin/liquidity/?id='+id;
const MINUTE=60000,MAX_AGE=30*MINUTE;
export function parseMarketHistory(j,now,period){
 const count=period==='7d'?168:48,interval=period==='7d'?3600:1800;if(j.period!==period||j.interval_seconds!==interval||j.currency!=='usd'||!Number.isInteger(j.start_at))throw Error('Market historical grid');
 const series=BASKET.map(a=>j.data?.[a.slug]);if(!series.every((x,i)=>x?.id===BASKET[i].id&&Array.isArray(x.prices)&&x.prices.length===count))throw Error('Market historical series identity');
 const frames=Array.from({length:count},(_,i)=>({asOf:(j.start_at+i*interval)*1000,values:series.map(x=>positive(x.prices[i])?x.prices[i]:null),kind:'historical-bucket'}));
 if(frames.at(-1).asOf>now+5000||!frames.some(f=>f.values.every(positive)))throw Error('Market history timestamps or coverage');
 return {frames,base:interval,asOf:frames.at(-1).asOf,period};
}
export function parseMarketTicker(j,now){
 const t=Date.parse(j.meta?.synced_at);if(!Array.isArray(j.data)||!Number.isFinite(t)||t>now+5000||now-t>10*MINUTE)throw Error('Market snapshot timestamp');
 const values=BASKET.map(a=>{const x=j.data.find(x=>x.id===a.id&&x.nameid===a.slug&&x.symbol.toLowerCase()===a.symbol.toLowerCase());const v=Number(x?.price_usd);return positive(v)&&Number(x?.volume_24h_usd)>0?v:null});
 return {asOf:t,receivedAt:now,values,kind:'provider-snapshot'};
}
export function parseMarketQuality(j,asset,now){
 const q=j.data,asOf=Date.parse(j.meta?.data_as_of);if(q?.coin_id!==asset.id||!Number.isFinite(asOf)||asOf>now+5000||now-asOf>MAX_AGE||q.data_quality?.is_stale!==false||q.liquidity?.rating==='none'||!Number.isFinite(q.liquidity?.active_exchanges)||q.liquidity.active_exchanges<1)throw Error('Market venue data unavailable');
 return {id:asset.id,asOf,rating:q.liquidity.rating,status:q.data_quality.status};
}
export class MarketSession{
 constructor(history,series=false){this.history=history;this.series=series;this.frames=history.frames.slice();this.last=null;this.lastQuality=null;this.health=series?'historical replay':'historical-replay';this.failureAge=null;}
 accept(q,quality,now){
  if(!q||!q.values.every(positive)||q.values.length!==BASKET.length||quality?.length!==4||quality.some((x,i)=>x.id!==BASKET[i+2].id||now-x.asOf>MAX_AGE||x.asOf>now+5000)){this.health='partial';return this.health;}
  if(q.asOf<=this.frames.at(-1).asOf||this.lastQuality&&quality.every((x,i)=>x.asOf<=this.lastQuality[i].asOf)){
   if(this.last&&q.asOf===this.last.asOf&&q.values.some((v,i)=>v!==this.last.values[i])){this.health='timestamp-conflict';return this.health;}
   this.health=this.last?'held':'historical-replay';return this.health;
  }
  if(this.lastQuality&&quality.some((x,i)=>x.asOf<this.lastQuality[i].asOf)){this.health='stale';return this.health;}
  const historical=this.history.frames.filter(x=>x.asOf<=q.asOf-this.history.base*500),basis=[...historical,q];const feature=features(basis,basis.length-1,this.history.base);this.last={...q,values:q.values.slice(),marketFeature:feature};this.lastQuality=quality;this.frames.push(this.last);this.frames=this.frames.slice(-128);this.health='indicative';return this.health;
 }
 state(now){
  if(this.series)return {health:'historical replay',feature:null,ageMs:null};
  if(!this.last||!this.lastQuality||['partial','stale','missing','timestamp-conflict'].includes(this.health))return {health:this.health,feature:null,ageMs:null};
  const age=Math.max(now-this.last.asOf,...this.lastQuality.map(a=>now-a.asOf));if(age>MAX_AGE)return {health:'stale',feature:null,ageMs:age};
  // Use only completed 30-minute bins preceding the newest qualified snapshot.
  // Avoid extrapolating a minute-to-minute token quote to a 30-minute return.
  const f=this.last.marketFeature;
  return {health:this.health,feature:f,ageMs:age,quality:this.lastQuality};
 }
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
export async function pollMarket(s,{request=fetchJson,pause=wait}={}){
 try{if(Date.now()-s.history.asOf>45*MINUTE){const h=await request(marketHistoryUrl('24h'));s.history=parseMarketHistory(h.json,h.retrievedAt,'24h');await pause(1050);}const quote=await request(MARKET_TICKER),q=parseMarketTicker(quote.json,quote.retrievedAt),quality=[];for(const asset of BASKET.slice(2)){await pause(1050);const r=await request(marketLiquidityUrl(asset.id));quality.push(parseMarketQuality(r.json,asset,r.retrievedAt));}return s.accept(q,quality,Date.now());}
 catch(e){s.health='missing';return s.health;}
}
export async function openMarket({series=false,request=fetchJson,pause=wait,onHistory=()=>{}}={}){
 const period=series?'7d':'24h';let h,localReplay=false;try{h=await request(marketHistoryUrl(period));}catch(e){if(!series)throw e;h=await request(new URL('./token-market-replay.json',import.meta.url));localReplay=true;}
 const history=parseMarketHistory(h.json,h.retrievedAt,period);history.localReplay=localReplay;const s=new MarketSession(history,series);if(!series){onHistory(s);await pause(1050);await pollMarket(s,{request,pause});}return s;
}
// One-shot default live data preload, independent of the audio module. No
// background polling, persistent storage, fabricated samples or duplicate request.
let primed=null;
export function primeMarket(){
 if(!primed){const entry={startedAt:Date.now(),history:null,notify:null,ready:null};primed=entry;entry.ready=openMarket({onHistory:s=>{entry.history=s;entry.notify?.(s);}});entry.ready.catch(()=>{});}
 return primed.ready;
}
export async function takeMarketPreload(options={}){
 if(options.series||!primed)return openMarket(options);
 const entry=primed;primed=null;
 if(Date.now()-entry.startedAt>60000){await entry.ready.catch(()=>{});return openMarket(options);}
 entry.notify=options.onHistory??null;if(entry.history)entry.notify?.(entry.history);
 try{return await entry.ready;}finally{entry.notify=null;}
}
export function marketSnapshot(s,now){const state=s.state(now);return {mode:MARKET_MODE,names:BASKET.map(a=>a.name),assets:BASKET,frames:s.series?s.frames:s.frames.slice(-48),base:s.history.base,credit:CREDIT,health:state.health,ageMs:state.ageMs,feature:state.feature,last:s.last,asOf:s.last?.asOf??s.history.asOf,marketQuality:state.quality,localReplay:s.history.localReplay,maxPlotFrames:s.series?168:48};}
