/* Original musical grammar. No recordings, external data or learned tunes. */
export const fixtures={
 Markets:{names:['Gold','Oil'],values:[[3,4,5,4,6,7,5,6,8,7,6,8],[6,5,5,6,4,3,4,3,2,4,3,2]]},
 Crypto:{names:['Bitcoin','Ether'],values:[[32,35,33,38,41,39,43,42,46,44,48,50],[22,23,26,25,28,30,27,32,31,34,33,36]]},
 Rise:{names:['A','B'],values:[[100,101,102,105,107,109,110,112,113,115,117,120],[100,101,102,104,106,109,111,113,114,116,118,120]]},
 Rebound:{names:['A','B'],values:[[100,98,95,93,91,92,96,99,104,110,115,120],[100,99,97,94,92,93,97,101,105,110,116,120]]},
 Flat:{names:['A','B'],values:[Array(12).fill(100),Array(12).fill(100)]}
};
export const featureNames=['velocity','breadth','direction','dispersion','stress','volatility'];
const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x));
const average=a=>a.reduce((x,y)=>x+y,0)/a.length;
export function descriptors(data,i){
 const n=data.values[0].length; if(!data.values.every(s=> s.length===n&&s.every(Number.isFinite)))return null;
 i=Math.max(0,i);let j=Math.max(0,i-1),k=Math.max(0,i-3);const at=(s,t)=>s[Math.min(t,n-1)];
 // Synthetic units: normalize changes by the *fixed full-series fixture scale*, not by a moving peak.
 const ret=data.values.map(s=>(at(s,i)-at(s,j))/Math.max(1,Math.max(...s.map(Math.abs))));
 const mid=data.values.map(s=>(at(s,i)-at(s,k))/Math.max(1,Math.max(...s.map(Math.abs))));
 let dir=clamp(average(mid)*4,-1,1),breadth=average(mid.map(Math.sign)),vel=clamp(Math.abs(average(ret))*8),vol=clamp(average(ret.map(Math.abs))*8),dis=clamp(Math.sqrt(average(mid.map(x=>(x-average(mid))**2)))*6);
 return {velocity:vel,breadth,direction:dir,dispersion:dis,volatility:vol,stress:clamp(.4*vol+.22*Math.max(0,-breadth)+.22*Math.max(0,-dir)+.16*dis)};
}
export function displayFeatures(d){return featureNames.map(n=>n==='breadth'||n==='direction'?.5+.5*d[n]:d[n]);}
function hash(s){let x=2166136261;for(const c of s)x=Math.imul(x^c.charCodeAt(0),16777619);return x>>>0;}
function rng(seed){let x=seed||1;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967296;};}
const scales=[[0,2,3,5,7,9,10],[0,2,4,5,7,9,10],[0,2,4,6,7,9,11],[0,2,3,5,7,8,10]];
const hz=p=>440*2**((p-69)/12);
const deg=(scale,root,d)=>root+scale[((d%7)+7)%7]+12*Math.floor(d/7);
export const defaultMarkers=[{id:'demo-open',kind:'opening-auction',at:2},{id:'demo-lull',kind:'observed-liquidity-lull',at:5},{id:'demo-close',kind:'closing-auction',at:9}];
export const cryptoMarkers=[{id:'demo-funding',kind:'exchange-specific-funding',at:4},{id:'demo-settlement',kind:'exchange-specific-settlement',at:9}];
export const roles={habitat:'keys/bass ground',home:'recognizable motif',roost:'quiet evolving texture',foraging:'exploratory developed motif',display:'mallet/keys dialogue',signal:'one boundary cue',soundmark:'recurring session-specific contour'};
// Eight original motif grammars described by scale degrees and rhythmic cells.
// A new live session can choose an opening contour, not just transpose an existing one.
const sessionMotifs=[
 {id:'arched-tines',degrees:[0,3,5,2],rhythm:[.25,1.5,2.75],calm:[.5,2.75]},
 {id:'descending-answer',degrees:[4,2,0,1],rhythm:[.5,1.25,3],calm:[.25,2.5]},
 {id:'open-sixth',degrees:[0,5,3,1],rhythm:[.25,1.75,3.25],calm:[.75,2.75]},
 {id:'stepped-return',degrees:[2,3,1,0],rhythm:[.75,1.5,2.75],calm:[.5,3]},
 {id:'twin-rise',degrees:[1,4,2,5],rhythm:[.5,2,3.25],calm:[.25,2.75]},
 {id:'lower-neighbour',degrees:[3,1,2,0],rhythm:[.25,1.25,2.75],calm:[.75,2.5]},
 {id:'syncopated-turn',degrees:[0,2,1,5],rhythm:[.75,1.75,3],calm:[.5,2.25]},
 {id:'register-response',degrees:[5,3,1,4],rhythm:[.5,1.75,2.5],calm:[.25,3]}
];
export function phrase({date='2026-12-30',source='Markets',data=fixtures[source],number=0,markers,periodicity=.55,missing=false,featureOverride,previousFeatureOverride,tonalGuide,sessionSeed=null}={}){
 markers=markers??(source==='Crypto'?cryptoMarkers:defaultMarkers);const count=data.values[0].length; const index=Math.min(count-1,number); const d=missing?null:featureOverride??descriptors(data,number); const f=d??{velocity:0,breadth:0,direction:0,dispersion:0,stress:0,volatility:0};
 const sessionVariation=Number.isInteger(sessionSeed)&&sessionSeed>=0&&sessionSeed<=0xffffffff;
 const seed=hash(sessionVariation?source+'|session:'+sessionSeed:date+'|'+source), r=rng(seed);let root=48+Math.floor(r()*12),scale=scales[Math.floor(r()*scales.length)];const originalMotif=[0,2+Math.floor(r()*2),1+Math.floor(r()*2),4+Math.floor(r()*2)], donor=sessionVariation?sessionMotifs[Math.floor(r()*sessionMotifs.length)]:null;
 const motif=donor?donor.degrees:originalMotif, phase=number%8, cycle=Math.floor(number/8), local=rng(hash(seed+'|'+number));
 const previous=number>0?(previousFeatureOverride??descriptors(data,Math.max(0,number-1))):null, reversal=d&&previous&&Math.abs(f.direction-previous.direction)>.08&&Math.sign(f.direction)!==Math.sign(previous.direction);
 let regime=missing?'source unavailable':reversal?'reversal':f.dispersion>.26?'divergence':f.direction>.18&&f.breadth>.5?'broad advance':f.direction<-.18?'decline':f.volatility<.08?'quiet':'mixed';
 const approach=markers.find(m=>m.at===number+1), cue=markers.find(m=>m.at===number), recover=markers.find(m=>m.at===number-1);
 const tonal=tonalGuide?tonalGuide({number,root,scale,features:d,regime,cue:cue?.id??null}):null;if(tonal){root=tonal.root;scale=tonal.scale;}
 let role=cue?'signal':approach?'anticipation':recover?'recovery':phase===0?'home':phase===3?'roost':phase===4?'foraging':phase===6?'display':'habitat';
 if(missing)role='roost';
 const bpm=clamp(91+18*f.velocity+11*f.volatility+7*f.breadth-8*f.stress+(cycle%3-1)*2+(approach?2:cue?4:0),72,125);
 const chordPlan= regime==='broad advance'?[0,3,5,4,0,3,1,4]:regime==='reversal'?[5,1,3,4,0,6,3,4]:regime==='decline'?[0,5,3,1,0,3,6,4]:regime==='divergence'?[0,2,5,3,1,4,6,0]:[0,3,2,4,0,5,3,4];
 const chord=chordPlan[(phase+cycle%3)%8], chord2=role==='anticipation'?4:chordPlan[(phase+1+cycle%3)%8], notes=[], controls=[];
 const harmonicVoicings=[chord,chord2].map(h=>[0,2,4,6,8].map(d=>deg(scale,root,h+d)));
 function note(role,beat,pitch,len,velocity,details={}){if(pitch){const ranges={bass:[36,60],k1:[48,84],k2:[48,84],mallet:[52,93],vector:[48,83]};let [lo,hi]=ranges[role];while(pitch<lo)pitch+=12;while(pitch>hi)pitch-=12;}if(beat+len>8.001||len<=0)throw Error('gate bounds');notes.push({role,beat,pitch,len,velocity:clamp(velocity,.1,.92),...details});}
 function drum(role,beat,vel){note(role,beat,0,role==='cymbal'?.15:.06,vel);}
 const p=clamp(periodicity);
 const calm=role==='roost'||role==='recovery', open=role==='signal', hunt=role==='foraging'||regime==='divergence', dialogue=role==='display'||regime==='reversal';
 for(let bar=0;bar<2;bar++){let off=bar*4,h=bar?chord2:chord;
 const br=deg(scale,root-12,h), vo=deg(scale,root+12,h+2);
 // Bass maintains shared ground in relief; profile/phase varies placement and note choice, not global shift.
 const bp=calm?[0,2.5]:hunt?[0,1.5,2,3.25]:p<.2?[0,.75,2.5]:[0,1.5,2.5,3.5];
 bp.forEach((b,j)=>note('bass',off+b,j===0?br:deg(scale,root-12,h+(j===bp.length-1?4:j%2?2:0)),Math.min(j===bp.length-1?.34:.61,4-b-.04),.62+(j===0?.12:0)+f.velocity*.09));
 const rhythm=calm?(donor?donor.calm:[.5,2.5]):dialogue?[.25,1.75,3.25]:hunt?[.5,1.25,2.75,3.5]:p>.65?[.5,1.5,2.5,3.5]:donor?donor.rhythm:[.5,1.75,3];
 rhythm.forEach((b,j)=>{if(dialogue&&bar===1&&j%2) return;let tone=motif[(j+phase+bar)%4];if(phase===4)tone=5-tone;if(cycle%4===2&&j===rhythm.length-1)tone+=1;let pitch=deg(scale,root+12,h+tone);
 // Phrase-role duration grammar: held answers, short calls, pickups and open rests.
 let nextBeat=rhythm[j+1]??4,gap=Math.max(.08,nextBeat-b-.035),last=j===rhythm.length-1,answer=bar===1;
 const shape=(seed+phase+cycle+bar)%4;
 let fraction=calm?(last?.82:.68):dialogue?(answer?.88:.26):hunt?([.35,.76,.32,.68][(j+shape)%4]):open?(j===0?.85:.40):role==='anticipation'?(last?.25:.63):([.32,.82,.58,.90][(j+shape)%4]);
 if(!calm&&last&&answer&&role!=='anticipation')fraction=Math.max(fraction,.82);
 const len=Math.max(.11,Math.min(gap,1.66,gap*fraction)),vel=.5+f.breadth*.07+local()*.12+(last&&answer?.04:0);
 const articulation=len>.72?'held phrase tone':fraction<.42?'detached accent':'connected phrase tone';
 // A single planned scalar turn or passing figure may replace part of the held answer,
 // at the existing rhythmic location; never multiply an entire ostinato into uniform cells.
 const figured=answer&&len>.66&&j===0&&!calm&&(role==='foraging'||dialogue||f.velocity>.23||shape===2);
 if(figured){
  const step=(shape%2===0?1:-1),firstLen=Math.min(.18,len*.25),middleLen=Math.min(.21,len*.27),tail=len-firstLen-middleLen-.036;
  if(tail>.19){note('k1',off+b,deg(scale,root+12,h+tone+step),firstLen,vel*.83,{figuration:'neighbour approach',articulation:'short approach'});note('k1',off+b+firstLen+.018,pitch,middleLen,vel*.91,{figuration:'return',articulation:'connected return'});note('k1',off+b+firstLen+middleLen+.036,deg(scale,root+12,h+tone-step),tail,vel,{figuration:'extended answer',articulation:'held phrase tone'});}
  else note('k1',off+b,pitch,len,vel,{articulation});
 }else note('k1',off+b,pitch,len,vel,{articulation});
 if(!calm&&(j===0||open||phase===5))note('k2',off+b,vo-12+(j%2?7:0),Math.min(gap*.52,.52),.42+local()*.1,{articulation:'support accent'});});
 if(dialogue||hunt||open||phase===1){const bs=dialogue?[1,2.5,3.75]:open?[0,2]:[2,3.25];bs.forEach((b,j)=>note('mallet',off+b,deg(scale,root+12,h+motif[(j+bar+phase)%4]+(j===2?7:0)),Math.min(.22,4-b-.04),.48+f.dispersion*.2));}
 if(calm||approach||phase===5)note('vector',off+.08,deg(scale,root+12,h+4),calm?3.5:2.9,.27+f.stress*.17);
 drum('kick',off,.8);if(!calm||bar)drum('kick',off+(hunt?2.75:2),.62);
 if(!calm){drum('snare',off+1,.65);drum('snare',off+3,.72);if(open&&bar===0)drum('cymbal',off,.67);}
 const hats=calm?[.5,2.5]:p>.65?[.5,1.5,2.5,3.5]:[.5,1.5,2.25,3.5];hats.forEach((b,j)=>drum('hat',off+b,.38+local()*.16+(j===0?.06:0)));
 }
 // One cue only at the declared boundary; no duplicate trigger at the end.
 for(const n of notes){const next=notes.filter(x=>x.role===n.role&&x.beat>n.beat).sort((a,b)=>a.beat-b.beat)[0];if(next)n.len=Math.min(n.len,next.beat-n.beat-.015);}
 const mod={phaserWet:.12+.28*f.dispersion,phaserRate:.14+.7*f.velocity,phaserDepth:.25+.5*f.volatility,drive:.13+.5*f.stress,slap:.04+.45*f.velocity,damping:.38+.6*f.stress,vectorX:.22+.65*f.dispersion,vectorY:.22+.5*f.volatility,reverb:.14+(calm?.21:0)+.1*f.stress,snareGated:.12+.48*f.volatility};
 for(const [name,value] of Object.entries(mod))controls.push({beat:0,name,value});
 for(const n of notes){let g=['kick','snare','hat','cymbal'].includes(n.role)?n.role:n.role+'Gate';if(n.pitch)controls.push({beat:n.beat,name:n.role+'Freq',value:hz(n.pitch)});controls.push({beat:n.beat,name:n.role+'Vel',value:n.velocity},{beat:n.beat,name:g,value:1},{beat:n.beat+n.len,name:g,value:0});if(n.role==='snare')controls.push({beat:n.beat,name:'wetGate',value:1},{beat:n.beat+.42,name:'wetGate',value:0});}
 controls.sort((a,b)=>a.beat-b.beat);
 return {number,index,held:number>=count,seed,sessionVariation,motifDonor:donor?.id??null,bpm,role,regime,harmonicVoicings,tonal,tonalBasis:{root,scale:[...scale]},cue:cue?.id??null,anticipation:approach?.id??null,recovery:recover?.id??null,notes,controls,features:d,periodicity:p,duration:480/bpm};
}
