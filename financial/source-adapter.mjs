/* Private data-contract candidate. Observations and derived musical features are separate.
   Official CoinLore API documentation: https://www.coinlore.com/cryptocurrency-data-api
   EIA weekly stocks: https://www.eia.gov/petroleum/supply/weekly/index.php
*/
export const COINS=['bitcoin','ethereum'];
export const CRYPTO_HISTORY='https://api.coinlore.net/api/v2/sparklines/?ids=bitcoin,ethereum&period=24h';
export const CRYPTO_QUOTE='https://api.coinlore.net/api/v2/price/?ids=bitcoin,ethereum&vs=usd&include=change_24h,volume_24h';
export const CREDIT='Data provided by CoinLore — https://www.coinlore.com/';
export const EIA_CREDIT='Source: U.S. Energy Information Administration — Weekly Petroleum Status Report';
export const SAME=Object.freeze({velocity:0,breadth:0,direction:0,dispersion:0,stress:0,volatility:0});
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x));
const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
const valid=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
const decimal=x=>typeof x==='string'&&/^[0-9]+(?:\.[0-9]+)?$/.test(x)?Number(x):NaN;
const quantile=(a,q)=>{let b=[...a].sort((a,b)=>a-b);return b.length?b[Math.floor(q*(b.length-1))]:0;};
export function parseSparkline(obj, retrievedAt){
 if(obj.period!=='24h'||obj.interval_seconds!==1800||obj.currency!=='usd'||!Number.isInteger(obj.start_at))throw Error('history schema');
 const xs=COINS.map(n=>obj.data?.[n]?.prices), n=xs[0]?.length;
 if(n!==48||xs.some(v=>!Array.isArray(v)||v.length!==n))throw Error('history alignment');
 const frames=[];for(let i=0;i<n;i++){const t=(obj.start_at+i*obj.interval_seconds)*1000;if(t>retrievedAt+5000)throw Error('future bucket');frames.push({asOf:t,values:xs.map(v=>valid(v[i])?v[i]:null),kind:'historical-bucket'});}
 return {id:'coinlore.crypto.usd',kind:'crypto-price',provider:'CoinLore',unit:'USD',credit:CREDIT,observations:frames,retrievedAt,asOf:frames.at(-1).asOf,status:'historical-replay',intervalSeconds:1800};
}
export function parseQuote(obj,retrievedAt){
 const t=Date.parse(obj.meta?.synced_at),values=COINS.map(n=>decimal(obj.data?.[n]?.prices?.USD));
 if(!Number.isFinite(t)||t>retrievedAt+5000)throw Error('snapshot timestamp');
 if(!obj.meta?.vs?.includes('USD')||!Array.isArray(obj.meta?.not_found))throw Error('snapshot currency/schema');
 return {asOf:t,receivedAt:retrievedAt,values:values.map((v,i)=>valid(v)&&!obj.meta.not_found.includes(COINS[i])?v:null),kind:'provider-snapshot'};
}
export class SourceSession {
 constructor(history,{maxFrames=128,staleMs=10*60e3}={}){
  this.history=history;this.frames=history.observations.slice(-maxFrames);this.maxFrames=maxFrames;this.staleMs=staleMs;this.last=null;this.lastAttempt=null;this.health='historical-replay';this.status='historical-replay';
 }
 accept(q,now){
  this.lastAttempt=now;
  if(!q||!Number.isFinite(q.asOf)||!Array.isArray(q.values)||q.values.length!==COINS.length||q.asOf>now+5000){this.health='missing';this.status='missing';return this.status;}
  if(q.asOf<=(this.last?.asOf??this.frames.at(-1).asOf)){if(this.last&&q.asOf===this.last.asOf&&q.values.some((v,i)=>v!==this.last.values[i])){this.health='missing';this.status='timestamp-conflict';return this.status;}this.health='healthy';this.status=this.state(now).status==='stale'?'stale':'duplicate';return this.status;}
  if(q.values.some(v=>!valid(v))){this.health='partial';this.status='partial';return this.status;}
  if(now-q.asOf>this.staleMs){this.health='stale';this.status='stale';return this.status;}
  this.frames.push({...q,values:[...q.values]});if(this.frames.length>this.maxFrames)this.frames.shift();this.last=q;this.health='healthy';this.status='fresh';return 'fresh';
 }
 failure(now){this.lastAttempt=now;this.health='missing';this.status='missing';}
 state(now){
  if(this.health==='partial'||this.health==='missing')return {status:this.health,last:this.last,ageMs:this.last?now-this.last.asOf:null,feature:null};
  if(this.health==='stale'||(this.last&&now-this.last.asOf>this.staleMs))return {status:'stale',last:this.last,ageMs:this.last?now-this.last.asOf:null,feature:null};
  if(!this.last)return {status:'historical-replay',last:null,feature:null};
  const feature=features(this.frames,this.frames.length-1,1800),ageMs=now-this.last.asOf;const weight=clamp(1-Math.max(0,ageMs-120000)/480000);return {status:this.status==='duplicate'?'held':'fresh',last:this.last,ageMs,feature,heldWeight:weight,musicalFeature:feature?Object.fromEntries(Object.entries(feature).map(([k,v])=>[k,v*weight])):null};
 }
}
function returns(a,b,base){if(!a||!b||a.values.length!==b.values.length||a.values.some(v=>!valid(v))||b.values.some(v=>!valid(v)))return null;const t=(b.asOf-a.asOf)/1000;if(t<60||t>base*3)return null;return b.values.map((v,i)=>Math.log(v/a.values[i])*base/t);}
export function features(frames,i,baseSeconds=1800){
 // All calibration and observations end at i. No use of future samples.
 if(i<3||i>=frames.length)return null;
 const adjacent=returns(frames[i-1],frames[i],baseSeconds);if(!adjacent)return null;
 const scalar=[];for(let j=Math.max(1,i-24);j<i;j++){const row=returns(frames[j-1],frames[j],baseSeconds);if(row)scalar.push(...row.map(Math.abs));}
 const scale=Math.max(baseSeconds===1800?.0008:.0015, Math.min(.025,quantile(scalar,.75)));
 const window=[];for(let j=i-2;j<=i;j++){const row=returns(frames[j-1],frames[j],baseSeconds);if(!row)return null;window.push(row);}
 const mids=adjacent.map((_,j)=>avg(window.map(row=>row[j]))/scale);
 const short=adjacent.map(x=>x/scale),direction=clamp(avg(mids)/2,-1,1);
 const breadth=avg(mids.map(x=>Math.abs(x)<.04?0:Math.sign(x)));
 const velocity=clamp(Math.abs(avg(short))/2.5),volatility=clamp(avg(window.flat().map(x=>Math.abs(x)/scale))/2.5);
 const dispersion=clamp(Math.sqrt(avg(mids.map(x=>(x-avg(mids))**2)))/2);
 const stress=clamp(.4*volatility+.22*Math.max(0,-breadth)+.22*Math.max(0,-direction)+.16*dispersion);
 return {velocity,breadth,direction,dispersion,stress,volatility};
}
export function toPlot(frames, max=48){
 const xs=frames.slice(-max);const baseline=xs.find(x=>x.values.every(valid));if(!baseline)throw Error('no valid base');
 return {timestamps:xs.map(x=>x.asOf),raw:xs.map(x=>[...x.values]),indexed:baseline.values.map((b,j)=>xs.map(x=>valid(x.values[j])?100*(x.values[j]/b):null)),baseAsOf:baseline.asOf};
}
export async function fetchJson(url,timeoutMs=10000){const c=new AbortController();const timeout=setTimeout(()=>c.abort(),timeoutMs);try{const r=await fetch(url,{signal:c.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error('HTTP '+r.status);return {json:await r.json(),retrievedAt:Date.now()};}finally{clearTimeout(timeout);}}
export async function openCrypto(){let h=await fetchJson(CRYPTO_HISTORY);let session=new SourceSession(parseSparkline(h.json,h.retrievedAt));await pollCrypto(session);return session;}
export async function pollCrypto(session){try{let q=await fetchJson(CRYPTO_QUOTE);return session.accept(parseQuote(q.json,q.retrievedAt),q.retrievedAt);}catch(e){session.failure(Date.now());return 'missing';}}
