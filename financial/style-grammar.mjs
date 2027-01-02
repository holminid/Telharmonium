/* Original style-specific compositional grammars for the financial demonstration.
 * These are independent authored musical structures, not transcriptions, presets
 * masquerading as forms, or representations of artist songs. The market state,
 * source clock, tonal guide and all supplied affect/periodicity remain intact. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mod=(x,n)=>((x%n)+n)%n;
const d=(scale,root,k)=>root+scale[mod(k,scale.length)]+12*Math.floor(k/scale.length);
const fold=(pitch,lo,hi)=>{while(pitch<lo)pitch+=12;while(pitch>hi)pitch-=12;return pitch};
const ID=['runout','yacht','aor','glam','pop','newwave'];
// Each section two bars; every pair is an independent harmonic route. Longer
// form cycle defines what returns, what rests, and which arrival is prepared.
const FORMS=[
 {id:'arcade-fusion',sections:['riff','answer','lift','release','return','bridge','drive','arrival'],
  harmony:[[0,0],[3,4],[5,1],[4,0],[0,0],[2,5],[3,4],[4,0]],cadences:['pedal','turn','open','tonic','pedal','open','dominant','tonic']},
 {id:'fusion-song',sections:['statement','response','extension','resolution','variation','sequence','preparation','arrival'],
  harmony:[[0,5],[1,4],[2,5],[1,0],[0,3],[6,2],[1,4],[4,0]],cadences:['open','ii–V','secondary-motion','tonic','plagal-motion','sequence','ii–V','tonic']},
 {id:'melodic-rock',sections:['verse','verse-answer','prechorus','refrain','refrain-answer','bridge','build','return'],
  harmony:[[0,3],[0,4],[5,3],[0,4],[5,3],[1,5],[3,4],[4,0]],cadences:['plagal','open','preparation','open','open','bridge','dominant','tonic']},
 {id:'riff-rock',sections:['riff','riff-repeat','answer','break','return','variation','build','riff-arrival'],
  harmony:[[0,0],[0,0],[6,3],[0,0],[0,0],[3,6],[0,4],[6,0]],cadences:['pedal','pedal','modal','rest','pedal','modal','open','modal-return']},
 {id:'dance-pop',sections:['hook','hook-answer','verse','prechorus','chorus','chorus-answer','break','hook-return'],
  harmony:[[0,5],[3,4],[0,5],[1,4],[0,5],[3,4],[5,3],[4,0]],cadences:['loop','dominant','loop','preparation','loop','dominant','break','tonic']},
 {id:'angular-wave',sections:['signal','counter','repeat','cut','return','contrast','call','reset'],
  harmony:[[0,6],[3,0],[0,6],[2,2],[0,6],[5,3],[1,6],[6,0]],cadences:['modal','tonic','modal','suspension','modal','contrast','open','modal-return']}
];
export function formPhrase(p,chapter,phaseNumber,variant,waveVariant,popVariant){
 if(chapter<0||!p.features||!p.tonalBasis)return p;
 const {root,scale}=p.tonalBasis,n=p.number,phase=mod(phaseNumber,8),cycle=Math.floor(phaseNumber/8),form=FORMS[chapter],section=form.sections[phase];
 const f=p.features,e=.52*f.volatility+.48*f.velocity,quiet=e<.13||p.role==='recovery',gravity=f.stress,seed=(p.seed>>>0),v=mod(seed+cycle,3),role=p.cue?'signal':p.anticipation?'anticipation':p.recovery?'recovery':({riff:'home','riff-repeat':'home','return':'home','hook':'home','statement':'home','verse':'habitat','signal':'home','break':'roost','cut':'roost','bridge':'foraging','contrast':'foraging','extension':'foraging','lift':'foraging','drive':'display','build':'display','preparation':'anticipation','prechorus':'anticipation','arrival':'recovery','resolution':'recovery','riff-arrival':'recovery','hook-return':'home','reset':'recovery'}[section]??'habitat');
 let chords=form.harmony[phase].slice(),cadence=form.cadences[phase];
 // Observed regime can bias a particular existing structural hinge; no forced
 // genre selection or fictional source observation. Rock riff pedal survives.
 if(p.anticipation&&chapter!==3){chords[1]=4;cadence='prepared arrival';}
 if(p.cue&&[1,2,4].includes(chapter)){chords[1]=0;cadence='marked tonic arrival';}
 if(p.regime==='reversal'&&[0,1,2,4,5].includes(chapter)&&phase%2===0){chords[0]=[0,1,5,0,5,6][chapter];}
 if(f.direction<-.25&&phase===5&&chapter!==3)chords[0]=5;
 if(chapter===5&&waveVariant==='pop'){const alternate=[[0,3],[1,4],[5,3],[4,0],[0,3],[2,5],[1,4],[4,0]];chords=alternate[phase].slice();cadence=phase===3||phase===7?'tonic':'lyrical continuation';}
 if(chapter===5&&waveVariant==='electronic'&&phase%2===0){chords=[0,0];cadence='pedal';}
 if(chapter===4&&popVariant==='italo'&&phase%4===0){chords=[0,0];cadence='ostinato';}
 const harmonicVoicings=chords.map(h=>[0,2,4,6,8].map(x=>d(scale,root,h+x)));
 const notes=[];
 const put=(r,b,pitch,len,velocity,extra={})=>{
  if(pitch) pitch=fold(pitch,r==='bass'?36:r==='mallet'?52:48,r==='bass'?58:r==='mallet'?90:r==='vector'?83:84);
  const x={role:r,beat:b,pitch,len:Math.min(len,8-b-.012),velocity:clamp(velocity,.09,.91),...extra};
  if(x.beat>=0&&x.len>.025&&!notes.some(z=>z.role===r&&z.beat<x.beat+x.len+.015&&z.beat+z.len+.015>x.beat))notes.push(x);
 };
 const variants=[
 [[0,2,4,1,3],[2,5,4,2,0],[0,4,2,5,3]], // broken arcade cells
 [[4,3,2,1,0],[2,1,0,2,4],[5,4,2,3,1]], // lyrical stepwise resolutions
 [[0,4,5,2],[2,4,2,0],[0,3,4,0]],       // long anthemic spans
 [[0,0,2,0,4],[0,0,3,2,0],[0,4,0,2,0]], // repeated riff and stop/answer
 [[0,2,4,2],[4,2,1,2],[0,3,2,0]],       // hook
 [[0,5,1,4],[2,6,1,3],[0,4,1,5]]        // angular interval response
 ];
 const motif=variants[chapter][v];
 for(let bar=0;bar<2;bar++){
  const off=4*bar,h=chords[bar],br=d(scale,root-12,h),energy=clamp(e,0,1);
  let attacks=[],gates=[],degrees=[],bass=[],hats=[],snare=[1,3],kick=[0,2],foreground='k1';
  if(chapter===0){ // linked short arcade cells, longer answering end
    attacks=quiet?[.5,2.4]:phase===3||phase===7&&bar===1?[.25,1.25,2.25]:[0,.62,1.25,2.12,3.0];gates=[.23,.28,.19,.54,.75];degrees=motif.map((x,j)=>h+x+(phase===2?2:0));bass=quiet?[0,2]:[0,.75,1.5,2.25,3];hats=quiet?[.5,2.5]:[.5,1.5,2.5,3.5];foreground='vector';
  } else if(chapter===1){ // melody breathes over second- and third-degree voice-leading
    attacks=quiet?[.4]:bar===0?[.5,1.55,2.72]:[.12,1.9,3.22];gates=bar===0?[.82,.85,1.02]:[1.46,1.10,.63];degrees=motif.map((x,j)=>h+x-(phase===2?1:0));bass=quiet?[0,2.5]:[0,1.55,2.65,3.43];hats=quiet?[.66,2.66]:[.66,1.66,2.66,3.66];kick=[0,2.5];foreground='k1';
  } else if(chapter===2){ // verse space, refrain sustained upper-register arrival
    attacks=quiet?[0]:phase===3||phase===4?[0,1.95]:bar===0?[.0,2.25]:[.55,2.1,3.32];gates=quiet?[3.05]:phase===3||phase===4?[1.85,1.8]:[1.65,1.0,.62];degrees=motif.map(x=>h+x+(phase===3||phase===4?2:0));bass=[0,1,2,3];hats=[.5,1.5,2.5,3.5];foreground='k1';
  } else if(chapter===3){ // ground repeats, then a short chromatic-free riff answer
    attacks=quiet||section==='break'?[0]:bar===0?[0,.5,1,2,2.5]:[0,.75,1.5,2.5];gates=quiet?[2.6]:[.39,.38,.76,.35,.92];degrees=motif.map(x=>h+x);bass=[0,.5,1,1.5,2,2.5,3,3.5];hats=[0,.5,1.5,2.5,3.5];kick=[0,2];foreground='k1';
  } else if(chapter===4){ // hook repetition, symmetrical dance-pop question/answer
    attacks=quiet?[.75,2.25]:popVariant==='italo'?[.5,1.5,2.5,3.5]:bar===0?[.5,1.75,2.75]:[.5,1.75,3.0];gates=popVariant==='italo'?[.33,.75,.33,.42]:[.8,.72,.72];degrees=motif.map(x=>h+x);bass=quiet?[0,2]:popVariant==='italo'?[0,.5,1.5,2.5,3.5]:[0,1,2,3];hats=[.5,1.5,2.5,3.5];kick=quiet?[0,2]:[0,1,2,3];foreground='k1';
  } else { // angular discontinuity, with contrasting electronic and lyrical variants
    attacks=quiet?[1]:waveVariant==='pop'?[.25,1.5,2.85]:waveVariant==='electronic'?[0,.75,1.5,2.5,3.25]:bar===0?[.25,1.25,2.75]:[0,1.75,3.25];
    gates=waveVariant==='pop'?[.9,.85,.85]:waveVariant==='electronic'?[.32,.22,.46,.32,.5]:[.22,.55,.31];degrees=motif.map(x=>h+x+(phase===5?1:0));bass=quiet?[0,2]:[0,1.25,2.75,3.5];hats=[.5,1.5,2.5,3.5];foreground='k1';
  }
  // Formal cuts are actual musical space, not lower velocities on the same cell.
  if((section==='cut'||section==='break')&&bar===1&&!p.cue){attacks=chapter===3?[2]:chapter===5?[2.75]:[.5,2.5];gates=[.88,.8];}
  if(role==='signal'){attacks=chapter===3?[0,2]:[0,2.3];gates=[1.8,1.25];}
  if(quiet&&attacks.length>2){attacks=attacks.slice(0,2);}
  // Arrival is grounded by actual chord degree, not the same last interval in every form.
  for(let j=0;j<attacks.length;j++){
   const at=attacks[j],last=j===attacks.length-1,tail=(attacks[j+1]??4)-at-.045;
   let tone=degrees[mod(j+(bar===1&&chapter!==3&&chapter!==4?1:0),degrees.length)];
   if(last&&bar===1&&['tonic','marked tonic arrival','modal-return'].includes(cadence))tone=chords[bar]+(chapter===1?2:0);
   if(last&&bar===1&&cadence==='dominant')tone=chords[bar]+4;
   if(last&&chapter===3&&section==='riff-repeat')tone=h;
   if(last&&chapter===5&&section==='cut')tone=h+1;
   let len=Math.min(tail,gates[j%gates.length]*(quiet?1.12:1));
   if(last&&bar===1&&cadence==='tonic'&&[1,2].includes(chapter))len=Math.min(tail,1.65);
   if(len>.045)put(foreground,off+at,d(scale,root+(chapter===3?0:12),tone),len,(chapter===3?.59:.46)+.21*energy+(j===0?.08:0),{articulation:len>.75?'form-held tone':'form-phrase articulation',formSection:section,foreground:true});
  }
  for(const [j,t] of bass.entries()){
   const next=bass[j+1]??4,rootOnly=[2,3].includes(chapter),step= rootOnly?0:chapter===1?[0,2,4,6][j%4]:chapter===4?popVariant==='italo'&&t%1===.5?7:0:j%3===2?4:0;
   put('bass',off+t,rootOnly?br:d(scale,root-12,h+step),Math.min(next-t-.04,quiet?1.3:chapter===1?.71:chapter===4?.42:.43),.53+.22*energy+(j===0?.12:0),{articulation:chapter===4&&popVariant==='italo'&&t%1===.5?'Italo offbeat bass':'form ground'});
  }
  // Space for an answer: sparse support is placed off the lead onsets, never a
  // second equally active electric-piano lead. Rock gets orchestration later.
  if(!quiet&&[0,1,4,5].includes(chapter)&&role!=='signal'&&(phase%2===0||bar===1)){
   const t=[1.12,2.32,3.42].find(t=>attacks.every(a=>Math.abs(a-t)>.22));
   if(t!==undefined)put('k2',off+t,d(scale,root,h+2),Math.min(chapter===1?1.25:.72,4-t-.06),.23+.14*energy,{articulation:'form support chord tone'});
  }
  if(chapter===1&&quiet||chapter===0&&phase===3||chapter===4&&section==='break')put('vector',off+.08,d(scale,root+12,h+4),3.12,.22+.10*energy,{articulation:'form sustaining bed'});
  if(quiet)snare=[2];else if(chapter===5&&waveVariant==='electronic')snare=[1,3];
  for(const [i,t] of kick.entries())put('kick',off+t,0,.065,.66+.15*energy-(i?.07:0));
  for(const t of snare)put('snare',off+t,0,.055,.59+.14*energy+(t===3?.05:0));
  for(const [j,t] of hats.entries())put('hat',off+t,0,.045,.30+.12*energy+(j%2===0?.07:0));
  if(p.cue&&bar===0)put('cymbal',off,0,.14,.56+.18*energy);
 }
 // Pitch/clock state owned by the source planner. This output is the specific
 // stylistic score basis (not merely a mix preset) read by the allocator.
 return {...p,role,harmonicVoicings,notes,formGrammar:{id:form.id,section,phase,cycle,cadence,harmonicDegrees:chords,variant:v,marketRegime:p.regime,previousRole:p.role}};
}
