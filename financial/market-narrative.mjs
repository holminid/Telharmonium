/* Causal descriptive labels for the observations, not investor-intent or price forecasts.
   Whole-window retrospective marker proposals remain separately owned. */
const valid=v=>Number.isFinite(v)&&v>0;
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const pct=(a,b)=>a.map((v,j)=>valid(v)&&valid(b[j])?100*(b[j]/v-1):null);
export function observationNarrative(rows,i,names,source){
 const prior=rows[i-1],now=rows[i],earlier=rows[Math.max(0,i-3)];
 if(!now||!prior||!earlier||prior.length!==now.length||!now.every(valid)||!prior.every(valid)||!earlier.every(valid))return {headline:'Not enough observations',changes:[],description:'No trend inferred.'};
 const delta=pct(prior,now),context=pct(earlier,prior),cutoff=source==='Energy archive'?.05:.005;
 const sign=x=>x>cutoff?1:x<-cutoff?-1:0,s=delta.map(sign),priorMean=mean(context),currentMean=mean(delta);
 let headline;
 if(s.includes(1)&&s.includes(-1))headline='Moving apart';
 else if(i>=3&&priorMean<-cutoff&&currentMean>cutoff)headline='Recovering after a fall';
 else if(i>=3&&priorMean>cutoff&&currentMean<-cutoff)headline='Pullback after a rise';
 else if(s.every(x=>x===1))headline=s.length===2?'Both rising':'Broad rise';
 else if(s.every(x=>x===-1))headline=s.length===2?'Both falling':'Broad decline';
 else if(s.every(x=>x===0))headline='Little movement';
 else if(s.includes(1))headline=s.length===2?'One rising, other steady':'Rising and steady';
 else if(s.includes(-1))headline=s.length===2?'One falling, other steady':'Falling and steady';
 else headline='Mixed movement';
 const labels=source==='Energy archive'?['Crude oil','Gasoline']:names.map(n=>n.replace(/ inventories$/,''));
 const changes=delta.map((d,j)=>({name:labels[j],percent:d}));
 const description=changes.map(({name,percent})=>name+' '+(percent>=0?'+':'−')+Math.abs(percent).toFixed(source==='Energy archive'?1:2)+'%').join(' · ');
 return {headline,changes,description,basis:'change from previous observation; no inferred investor intention'};
}
export const metricLegend=[
 {name:'Pace',definition:'Speed of combined movement, after accounting for opposite directions.',music:'Tempo and rhythmic density'},
 {name:'Agreement',definition:'How many of the tracked series move together, positive or negative. Not market-wide breadth.',music:'Ensemble cohesion and chord direction'},
 {name:'Trend',definition:'Average normalized direction across the recent observations. Upper half rising; lower half falling.',music:'Harmonic trajectory and melodic treatment'},
 {name:'Divergence',definition:'How different the tracked trends are. Does not establish investor diversification.',music:'Contrasting voices and independent figures'},
 {name:'Pressure',definition:'Derived downside-pressure proxy from falling trends, divergence and volatility. Not measured financial stress.',music:'Tension, drive and darker processing'},
 {name:'Volatility',definition:'Magnitude of recent fluctuations, irrespective of direction.',music:'Rhythmic activity and timbral variation'}
];
export function musicalNarrative(p){
 if(p.held&&p.features) return 'Holding last observation · music develops';
 if(!p.features)return 'Source unavailable · sparse music';
 const map={reversal:p.features.direction>=0?'Trend turning upward · harmony shifts':'Trend turning downward · harmony shifts',divergence:'Divergence · contrasting parts','broad advance':'Broad rise · brighter harmony',decline:'Falling trend · tension and darker timbre',quiet:'Little movement · lighter arrangement',mixed:'Mixed movement · evolving figures'};
 return map[p.regime]??'Developing the current phrase';
}
