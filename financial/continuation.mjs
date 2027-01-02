import {dxPatches,dxVoicePatch} from './dx-patches.mjs';
import {formPhrase} from './style-grammar.mjs';
import {openingCandidates,eventCandidates,chapterNames} from './style-affinity.mjs';
/* One clock, continuous tempo, bounded original-material ensemble variation. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),hz=p=>440*2**((p-69)/12);
const roles=['bass','k1','k2','mallet','vector','kick','snare','hat','cymbal'],drums=new Set([...roles.slice(5),'tom','clap','conga','shaker']);
const controls=['bassFM','leadSub','padWave','leadCut','phaserWet','phaserRate','phaserDepth','drive','slap','damping','vectorX','vectorY','reverb','snareGated'];
// Independently authored palette/programs, not quotations or song-specific patterns.
// Six ensembles share the same source-conditioned harmonic material and clock.
const palette=[
 ['RunOut · synthwave',[.96,.79,.64,.44,1,.92,.89,.92,.72],[.87,.82,.64,.64,.13,.26,.38,.35,.08,.54,.66,.42,.29,.45]],
 ['Yacht rock · jazz fusion',[.91,.99,.87,.79,.43,.69,.65,.66,.42],[.12,.13,.09,.38,.40,.18,.55,.18,.43,.35,.26,.42,.37,.12]],
 ['AOR · electronic rock',[.98,.67,.67,.49,1,.96,.96,.81,.95],[.10,.88,.40,.75,.18,.35,.5,.60,.37,.65,.48,.51,.25,.58]],
 ['Glam metal · synthesized',[.99,.64,.49,.32,1,1,1,.94,1],[.28,.97,.48,.84,.13,.42,.52,.71,.24,.73,.60,.53,.27,.68]],
 ['Synth-pop · club',[.93,.77,.71,.59,.79,.88,.83,.88,.7],[.95,.38,.95,.56,.14,.31,.36,.28,.14,.51,.75,.39,.30,.34]],
 ['New Wave · angular synth rock',[.98,.93,.74,.34,.82,.86,.96,.78,.48],[.35,.90,.38,.64,.22,.28,.44,.49,.11,.26,.45,.32,.13,.22]]
];
// Low-activity or missing data gets a restrained realization regardless of palette.
const quietPalette=['Additive pad · sparse rhythm',[.65,.50,.25,.45,.93,.6,.35,.45,.65],[.12,.03,.06,.3,.42,.14,.66,.12,.08,.43,.25,.55,.45,.13]];

// Original operator seeds: rhythmic articulation/contour, not stored songs.
// Each family has alternate donors. A current phrase supplies every actual pitch.
const donors=[
 [{id:'runout-pulse',length:.72,shift:[0,.125,0,-.125],octave:1},{id:'runout-offset',length:.88,shift:[0,-.125,.125,0],octave:-1}],
 [{id:'fusion-lilt',length:1.12,shift:[0,.125,.25,-.125],octave:0},{id:'fusion-answer',length:.82,shift:[.125,0,-.125,.125],octave:-1}],
 [{id:'aor-answer',length:1.2,shift:[0,0,.125,-.125],octave:1},{id:'aor-punctuation',length:.68,shift:[0,.25,0,-.125],octave:0}],
 [{id:'glam-stab',length:.62,shift:[0,-.125,0,.125],octave:1},{id:'glam-break',length:.76,shift:[.125,0,-.125,0],octave:0}],
 [{id:'club-syncopation',length:.78,shift:[.125,0,.125,0],octave:0},{id:'club-lift',length:.96,shift:[0,.125,-.125,0],octave:1},{id:'italo-offbeat',length:.71,shift:[0,.125,0,.25],octave:1}],
 [{id:'wave-interlock',length:.54,shift:[0,-.125,.25,0],octave:-1},{id:'wave-answer',length:.79,shift:[.125,0,-.25,.125],octave:1}]
];
const compatible=[[4,2],[0,2],[3,5],[2,0],[0,1],[2,4]];
export function beatSeconds(p,b){const x=clamp(b,0,8),a=p.tempoStart??p.bpm,c=p.tempoEnd??p.bpm,d=c-a;return Math.abs(d)<1e-8?60*x/a:480/d*Math.log1p(d*x/(8*a));}
function available(notes,n){return !notes.some(q=>q.role===n.role&&q.beat<n.beat+n.len+.014&&q.beat+q.len+.014>n.beat);}
function add(notes,n){if(n.beat>=0&&n.beat+n.len<=8&&n.len>.02&&available(notes,n)){notes.push(n);return true;}return false;}
export function localTimeContext(source,timestamp){
 if(source!=='Crypto live'||!Number.isFinite(timestamp))return null;
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Rome',hour:'2-digit',hourCycle:'h23'}).format(new Date(timestamp)));
 const daypart=hour>=10&&hour<12?'late morning':hour>=12&&hour<14?'lunch':hour>=14&&hour<17?'afternoon':hour>=17?'evening':hour>=6?'early morning':'night';
 return {daypart,hour,zone:'Europe/Rome',basis:'authored local-time context, not exchange hours'};
}
export function createContinuation(){
 let lastBpm=null,lastFx=null,feel='normal',feelChanged=-10,chapter=-1,chapterChanged=-10,lastObserved=null,lastDonor=-10,lastVoicing=null,lastDxProgram=null,lastDxReplyProgram=null,lastStyleSelection=null,lastMeter=null,meterChanged=-10,lastRegime=null,lastCue=null,pendingStyleTurn=null,recentChapters=[],lastChapterTurn=null;
 return function shape(p){
  const n=p.number,f=p.features??{volatility:0,velocity:0,stress:0,breadth:0,dispersion:0,direction:0};
  const target=p.bpm,start=lastBpm??target,end=clamp(target,start-3,start+3);lastBpm=end;
  const delta=lastObserved&&p.features?Math.max(Math.abs(f.direction-lastObserved.direction)*.5,Math.abs(f.velocity-lastObserved.velocity),Math.abs(f.volatility-lastObserved.volatility),Math.abs(f.stress-lastObserved.stress)):0;
  const abrupt=!!(p.features&&lastObserved&&(delta>=.28||p.regime==='reversal')&&n-lastDonor>=2);
  lastObserved=p.features?{...f}:null;
  const energy=.52*f.volatility+.48*f.velocity,daypart=p.timeContext?.daypart??null;
  // Daypart may bias vocabulary, never replace market evidence or prescribe actual exchange sessions.
  const bias=daypart==='lunch'?-.035:['late morning','afternoon'].includes(daypart)?.025:daypart==='evening'?.015:0;
  const energyHint=clamp(energy+bias,0,1),wanted=energyHint>.48?'double-time':energyHint<.14?'half-time':'normal';
  if(n-feelChanged>=3&&wanted!==feel){feel=wanted;feelChanged=n;}
  const fixedStyle=({runout:0,yacht:1,aor:2,glam:3,pop:4,newwave:5})[p.styleSelection]??null;
  const restrained=p.features===null, priorChapter=chapter;
  const cueNew=!!p.cue&&p.cue!==lastCue, regimeNew=lastRegime!==null&&p.regime!==lastRegime;
  let chapterReason='development',admittedTurn=null;
  // A new qualified observation can interrupt at the next phrase boundary.
  // Very large changes and explicit archive cues get one-phrase minimum dwell;
  // other regime changes require a corroborating movement and two phrases.
  // Missing/stale evidence cannot generate a fictitious turning point.
  if(restrained){pendingStyleTurn=null;lastRegime=null;lastCue=null;}
  else {
   const event=cueNew||delta>=.28||(regimeNew&&delta>=.12);
   if(event)pendingStyleTurn={at:n,reason:cueNew?'recorded-cue':'observed-shift',delta,urgent:cueNew||delta>=.55};
   lastRegime=p.regime;lastCue=p.cue??null;
  }
  if(fixedStyle!==null){pendingStyleTurn=null;if(chapter!==fixedStyle){chapter=fixedStyle;chapterChanged=n;chapterReason='fixed-study';}}
  else if(!restrained){
   const candidates=openingCandidates(energy,daypart),age=n-chapterChanged;
   if(chapter<0||lastStyleSelection!==null){
    chapter=chapter<0&&p.sessionVariation?candidates[p.seed%Math.min(3,candidates.length)]:candidates[0]; chapterChanged=n; chapterReason='opening';pendingStyleTurn=null;
   }else if(pendingStyleTurn&&age>=(pendingStyleTurn.urgent&&!['recorded-cue','observed-shift'].includes(lastChapterTurn)?1:2)){
    chapter=eventCandidates(f,energy,daypart,p.regime,chapter,p.seed,recentChapters)[0];chapterChanged=n;chapterReason=pendingStyleTurn.reason;admittedTurn={...pendingStyleTurn};pendingStyleTurn=null;
   }else if(age>=8){
    // Full musical chapter under steady data, then rotate related resources.
    // Rotation is musical development, not a claimed market event.
    const rotation=candidates.slice(candidates.indexOf(chapter)+1).concat(candidates.slice(0,candidates.indexOf(chapter)));
    chapter=rotation.find(i=>!recentChapters.includes(i))??rotation[0];chapterChanged=n;chapterReason='internal-variation';pendingStyleTurn=null;
   }
  }
  if(chapter!==priorChapter&&chapter>=0){recentChapters=[priorChapter,...recentChapters].filter(i=>i>=0).slice(0,2);lastChapterTurn=chapterReason;}
  // A missing opening still initializes the silent/quiet fallback without
  // treating it as market-derived evidence; first valid frame selects normally.
  const selectionTrace={chapter:chapterNames[chapter]??null,reason:restrained?'missing-observation':chapterReason,changed:chapter!==priorChapter,dwell:chapter<0?0:n-chapterChanged,observedDelta:delta,regime:p.regime,admittedTurn};
  lastStyleSelection=fixedStyle;
  const [ensemble,g,baseFx]=restrained?quietPalette:palette[chapter],activeChapter=restrained?-1:chapter;
  const variant=(Math.floor(n/2)+(p.seed%3))%3,voicings=[],rudiments=[];
  // Within New Wave, market energy steers angular rock vs more lyrical pop.
  // This is a vocabulary choice, not a second market classification or saved melody.
  const waveVariant=activeChapter===5?(energy>.43?'rock':energy>.16&&variant===0?'electronic':energy>.22&&variant===1?'rock':'pop'):null;
  const rockVoices=[2,3].includes(activeChapter)||waveVariant==='rock';
  const popVariant=activeChapter===4?(variant===1&&energy>.18?'italo':'mainstream'):null;
  // Actual form grammar now owns the source-conditioned phrase before instrumentation.
  p=formPhrase(p,activeChapter,fixedStyle!==null?n:n-chapterChanged,variant,waveVariant,popVariant);
  const base=p.notes.map(x=>({...x})),notes=base.filter(x=>x.role!=='mallet').map(x=>({...x,velocity:clamp(x.velocity*g[roles.indexOf(x.role)]*(.77+.23*energy),.055,.92)}));
  const fx=baseFx.slice();
  if(waveVariant==='electronic'){fx[0]=.78;fx[1]=.74;fx[2]=.70;fx[3]=.61;fx[7]=.33;fx[9]=.53;fx[10]=.61;fx[12]=.24;fx[13]=.34;}
  if(popVariant==='mainstream'){fx[0]=.70;fx[1]=.34;fx[2]=.84;fx[4]=.22;fx[12]=.34;}
  if(waveVariant==='pop'){fx[1]=.42;fx[2]=.70;fx[3]=.46;fx[4]=.31;fx[7]=.27;fx[12]=.27;fx[13]=.14;}
  // Rock identity is an arrangement and production choice, not a higher chip mix.
  if(activeChapter===3){fx[0]=.05;fx[1]=.99;fx[2]=.10;fx[3]=.62+.14*energy;fx[4]=.04;fx[7]=.57+.10*energy;fx[12]=.32+.09*energy;fx[13]=0;}
  if(activeChapter===2){fx[0]=.08;fx[1]=.74;fx[2]=.19;fx[3]=.52;fx[7]=.43;fx[12]=.27;fx[13]=energy>.42?.37:.08;}
  if([1,4].includes(activeChapter))fx[13]=0;
  if(activeChapter===5)fx[13]=energy>.21&&(waveVariant==='rock'||waveVariant==='pop')?.32:0;

  // Current chord's 3rd/5th/7th/9th, never a fixed sampled chord sequence.
  function voiced(tones){
   if(!tones?.length)return null;const candidates=[];
   for(let j=1;j<=3;j++)for(let pitch=55;pitch<=72;pitch++)if(pitch%12===tones[j]%12){
    let top=pitch+1;while(top%12!==tones[(j%3)+1]%12)top++;let third=top+1;while(third%12!==tones[4]%12)third++;
    if(third<=84)candidates.push([pitch,top,third]);
   }
   if(!candidates.length)return null;const prior=lastVoicing??[58,65,72];
   candidates.sort((a,b)=>a.reduce((x,v,i)=>x+Math.abs(v-prior[i]),0)-b.reduce((x,v,i)=>x+Math.abs(v-prior[i]),0));return candidates[0];
  }
  // All pitched additions transfer or develop notes from this phrase, not stock licks.
  // Active thresholds cap the idiom-specific density. Quiet data stays quiet, even in metal.
  for(let bar=0;bar<2;bar++){
   const off=bar*4, slice=base.filter(z=>Math.floor(z.beat/4)===bar);
   const bass=slice.filter(z=>z.role==='bass'),mel=slice.filter(z=>z.role==='k1'),comp=slice.filter(z=>z.role==='k2');
   if(!restrained&&energy>.13){
    if(activeChapter===0||activeChapter===3||activeChapter===4){
     const positions=activeChapter===0?[.5,2,3]:activeChapter===3?[.75,1.25,2.25,3]:[1,2,3];
     for(const [j,t] of positions.entries())if(bass.length&&j<1+Math.floor(energy*4))add(notes,{...bass[j%bass.length],beat:off+t,len:Math.min(.25,4-t-.04),velocity:.35+.26*energy});
    }
    if(activeChapter===1){
     for(const [j,t] of [.75,2.75].entries())if(comp.length)add(notes,{...comp[j%comp.length],beat:off+t,len:.23,velocity:.27+.22*energy});
     // Mallet entries are owned by the explicit color policy below, not every fusion phrase.
    }
    if(activeChapter===0){
     for(const x of [...notes].filter(z=>z.role==='k1'&&z.beat>=off&&z.beat<off+4)){
      if(x.pitch>83||activeChapter===0&&Math.round(x.beat*4)%3===1)continue;
      const cand={...x,role:'vector',len:Math.min(x.len+(activeChapter===2?.18:0),8-x.beat),velocity:clamp(x.velocity*1.35,.12,.8)};
      if(available(notes,cand)){notes.splice(notes.indexOf(x),1);notes.push(cand);}
     }
    }
    if(activeChapter===4&&mel.length){add(notes,{role:'vector',beat:off+.08,pitch:Math.min(83,mel[0].pitch),len:2.4,velocity:.25+.2*energy});}
    if(waveVariant==='rock'){
     // Angular, dry, independently answering parts, reusing current harmonic material.
     for(const x of notes.filter(z=>['bass','k2'].includes(z.role)&&z.beat>=off&&z.beat<off+4)){
      if(x.len>.28){x.len*=x.role==='bass'?.78:.54;x.articulation='new wave detached';}
     }
     if(bass.length)for(const [j,t] of [.75,1.75,3.25].entries())if(j<1+Math.floor(energy*3))add(notes,{...bass[j%bass.length],beat:off+t,len:.21,velocity:.35+.23*energy,articulation:'angular bass answer'});
     if(comp.length)for(const [j,t] of [1.25,2.75].entries())add(notes,{...comp[j%comp.length],beat:off+t,len:.15+.055*j,velocity:.32+.16*energy,articulation:'clipped chord reply'});
    }
    if(popVariant==='italo'){
     // Original Italo-leaning offbeat octave bass, not an external riff.
     let changed=0;
     for(const x of [...notes].filter(z=>z.role==='bass'&&z.beat>=off&&z.beat<off+4&&z.len>=.45)){
      if(changed>=2)break;const split=x.beat+Math.min(.5,x.len*.55),end=x.beat+x.len;
      const reply={...x,beat:split,pitch:x.pitch<48?x.pitch+12:x.pitch,len:Math.min(.23,end-split),velocity:.32+.24*energy,articulation:'Italo offbeat bass'};
      if(reply.len<.12)continue;const old=x.len;x.len=split-x.beat-.035;if(add(notes,reply))changed++;else x.len=old;
     }
    }
    if(waveVariant==='electronic'&&mel.length){
     for(const [j,t] of [1.25,2.25,3.25].entries())if(j<1+Math.floor(energy*4)){const x=mel[(j+bar)%mel.length];add(notes,{...x,role:'vector',pitch:x.pitch>71?x.pitch-12:x.pitch,beat:off+t,len:.21+.10*(j===2),velocity:.32+.20*energy,articulation:'electronic interlocking reply'});}
    }
    if(popVariant==='mainstream'&&mel.length>1&&energy>.16){const x=mel.at(-1),at=off+2.55;add(notes,{...x,role:'vector',beat:at,pitch:x.pitch>83?x.pitch-12:x.pitch,len:.80,velocity:.32+.17*energy,swell:.52,articulation:'pop melodic answer'});}
    if(activeChapter===3&&energy>.55){add(notes,{role:'cymbal',beat:off,pitch:0,len:.15,velocity:.38+.30*energy});}
   }
   if(!restrained){
    const tones=p.harmonicVoicings?.[bar],chord=voiced(tones);
    if(activeChapter===3&&tones?.length){
     // Use actual current root and fifth-class (not a hardcoded external riff).
     // Independent lower brass/upper brass/organ sound together as a power voicing.
     let root=tones[0];while(root>50)root-=12;while(root<40)root+=12;
     let fifth=root+1;while(fifth%12!==tones[2]%12)fifth++;
     const octave=root+12;
     for(let i=notes.length-1;i>=0;i--){const x=notes[i];if(x.beat>=off&&x.beat<off+4&&['mallet','k2'].includes(x.role))notes.splice(i,1);}
     for(const x of notes.filter(z=>z.role==='vector'&&z.beat>=off&&z.beat<off+4)){
      if(x.pitch>76)x.pitch-=12;x.swell=.11;x.articulation='rock lead';
      const next=notes.filter(z=>z.role==='vector'&&z.beat>x.beat).sort((a,b)=>a.beat-b.beat)[0];
      x.len=Math.min(1.7,(next?.beat??off+3.95)-x.beat-.018,off+3.95-x.beat,Math.max(x.len,.48));
     }
     const attacks=energy>.48?[0,1.5,2.75]:energy>.16?[0,2.1]:[.08];
     for(const [j,t] of attacks.entries()){
      const at=off+t,limit=(attacks[j+1]??3.94)-t-.04,dur=Math.min(limit,energy>.48?.83:energy>.16?1.50:2.55);
      const voices=[['guitar1',root],['guitar2',fifth],['guitar3',octave]];
      const heard=[];for(const [role,pitch] of voices){const onset=at+(role==='guitar2'?.018:role==='guitar3'?.034:0);if(add(notes,{role,pitch,beat:onset,len:dur-(onset-at),velocity:.32+.46*energy,swell:.10,articulation:'rock power chord voicing'}))heard.push({role,pitch,beat:onset});}
      if(heard.length>=2)voicings.push({beat:at,voices:heard,articulation:j>0&&energy>.48?'hammer reattack':'rock power chord voicing'});
     }
     if(energy>.32&&bar===0&&p.cue)add(notes,{role:'brass',pitch:octave+12,beat:off,len:1.6,velocity:.38+.20*energy,swell:.28,articulation:'brass chord punctuation'});
     if(energy>.32)for(const t of [0,2])add(notes,{role:'kick',beat:off+t,pitch:0,len:.07,velocity:.61+.22*energy});
    }

    if(activeChapter===2&&tones?.length&&energy>.13){
     let root=tones[0];while(root>50)root-=12;while(root<40)root+=12;
     let fifth=root+1;while(fifth%12!==tones[2]%12)fifth++;
     const at=off+.20,hold=energy>.48?.83:1.60;
     add(notes,{role:'guitar1',pitch:root+12,beat:at,len:hold,velocity:.35+.20*energy,articulation:'sustained guitar chord'});
     add(notes,{role:'guitar2',pitch:fifth+12,beat:at+.03,len:hold-.03,velocity:.32+.19*energy,articulation:'sustained guitar chord'});
     if(variant===1)add(notes,{role:'guitar3',pitch:root+24,beat:off+2.55,len:.62,velocity:.31+.19*energy,articulation:'guitar chord reply'});
    }
    // Change the performing ensemble every two phrases within the active palette.
    // True separately voiced attacks/sustains, with nearest previous register.
    if(chord&&activeChapter!==3&&(p.cue||p.role==='anticipation'||variant===1&&bar===1||[1,4].includes(activeChapter)&&bar===0&&energy<.30)){
     const at=off+(energy>.38?(variant===1?.75:2.5):.25),dur=energy>.48?.28:variant===2?2.45:1.55;
     const use=rockVoices?['organ','brass','vector']:['organ','brass','k2'];
     const strum=([1,4].includes(activeChapter)||waveVariant==='pop')&&variant===2&&energy>.075&&energy<.48;
     const hammer=[0,2,3].includes(activeChapter)&&energy>.32&&(variant===1||p.cue);
     const admitted=[];for(const [j,role] of use.entries())if(j<2||energy>.23){
      const start=at+(strum?j*(.055+.013*(n%2)):0),hold=Math.min(strum?Math.max(.65,dur):hammer?.23:dur,off+3.95-start);
      if(add(notes,{role,pitch:chord[j],beat:start,len:hold,velocity:(.31+.25*energy)*(j===2?.75:1),swell:energy<.38?.75:.18,articulation:strum?'staggered strum chord':hammer?'chord hammer attack':dur>.9?'sustained chord':'chord stab'}))admitted.push({role,pitch:chord[j],...(strum?{beat:start}:{})});
     }
     if(admitted.length>=2){lastVoicing=chord;voicings.push({beat:at,voices:admitted,articulation:strum?'strum':hammer?'hammer':'chord'});}
     if(hammer&&at+.48<off+3.6){const again=at+.48,repeated=[];for(const [j,role] of use.entries())if(add(notes,{role,pitch:chord[j],beat:again,len:.20+.05*(j===0),velocity:(.35+.24*energy)*(j===2?.78:1),swell:.08,articulation:'chord hammer reattack'}))repeated.push({role,pitch:chord[j]});if(repeated.length>=2)voicings.push({beat:again,voices:repeated,articulation:'hammer reattack'});}

    }
    if(([0,1,4].includes(activeChapter)||waveVariant==='pop')&&energy>.14&&variant===2){
     // Sophistipop / Caribbean-influenced variant: spare hand drums, moving shaker,
     // offbeat organ and independent wind response. No borrowed song or traditional claim.
     for(const [j,t] of [0,.75,1.5,2.25,3.5].entries())if(j<3+Math.floor(energy*3))add(notes,{role:'conga',beat:off+t,pitch:0,len:.07,velocity:.32+.12*(j%2===0)+.14*energy});
     for(const [j,t] of [.5,1.25,2.5,3.25].entries())add(notes,{role:'shaker',beat:off+t,pitch:0,len:.05,velocity:.25+.11*(j%2===0)});
     for(let i=notes.length-1;i>=0;i--)if(Math.floor(notes[i].beat/4)===bar&&notes[i].role==='hat'&&Math.round(notes[i].beat*4)%3!==0)notes.splice(i,1);
     if(mel.length>1){let x=mel[(bar+n)%mel.length];let pitch=x.pitch;while(pitch<55)pitch+=12;while(pitch>83)pitch-=12;
      add(notes,{role:'wind',pitch,beat:off+2.55,len:1.04,velocity:.39+.19*energy,swell:.62,articulation:'breathy answer'});
     }
     if(chord)for(const [j,t] of [1.5,3.5].entries())add(notes,{role:'organ',pitch:chord[j],beat:off+t,len:.21,velocity:.34+.16*energy,swell:.04,articulation:'offbeat chord tone'});
    }
    if(chord&&[1,4].includes(activeChapter)&&energy>.16){
     // Warm low brass swells on selected phrase-level boundaries, not an always-on drone.
     const boundary=bar===0&&(p.cue||p.anticipation||p.recovery||p.regime==='reversal'||n%4===0);
     if(boundary){let low=p.harmonicVoicings[bar][0];while(low>49)low-=12;while(low<40)low+=12;
      add(notes,{role:'lowBrass',pitch:low,beat:off,len:energy>.45?1.3:2.1,velocity:.32+.20*energy,swell:.72,articulation:'low brass swell'});
     }
     if(energy>.28&&variant===1){const high=chord[2],low=chord[0]-12,at=off+2.75;
      add(notes,{role:'brass',pitch:high,beat:at,len:.22,velocity:.46+.2*energy,swell:.04,articulation:'upper brass stab'});
      add(notes,{role:'lowBrass',pitch:low,beat:at,len:.28,velocity:.45+.16*energy,swell:.08,articulation:'lower brass stab'});
     }
    }
    if(mel.length&&energy>.18&&[0,2].includes(activeChapter)&&variant!==1){
     const x=mel.at(-1),at=off+(variant===2?3.5:2.75);
     add(notes,{role:'brass',pitch:Math.min(83,x.pitch),beat:at,len:Math.min(.62,off+3.96-at),velocity:.35+.25*energy,swell:variant===2?.55:.12,articulation:'brass answer'});
    }
    if(activeChapter===4&&energy>.20)add(notes,{role:'clap',beat:off+3,pitch:0,len:.075,velocity:.4+.27*energy});
    // A compact staggered chord-tone figuration in the fusion and club palettes.
    if(chord&&bar===1&&energy>.10&&(p.role==='display'||variant===2&&n%4===2)&&[0,1,4].includes(activeChapter)){
     // Fit one complete three-note chord-tone arpeggio in an existing free chair
     // window. No new always-on voice, no partial collision-filled pattern.
     const arp=(n+bar)%2===0?[0,1,2]:[2,1,0];let done=false;
     for(const role of ['organ','k2']){for(const at of [.4,1.15,2.05]){
      const group=[0,.43,.89].map((t,j)=>({role,pitch:chord[arp[j]],beat:off+at+t,len:j===2?.37:.16+.04*(j%2),velocity:.30+.17*energy+.06*(j===2),swell:.1,articulation:'arpeggio',figuration:'chord-tone arpeggio'}));
      if(group.every(x=>x.beat+x.len<=off+3.89&&available(notes,x))){group.forEach(x=>add(notes,x));done=true;break;}
     }if(done)break;}
    }
   }
   if(restrained||energy<.10){
    for(let i=notes.length-1;i>=0;i--)if(Math.floor(notes[i].beat/4)===bar&&['k2','mallet','hat','cymbal'].includes(notes[i].role)&&i%2===0)notes.splice(i,1);
    if(mel.length)add(notes,{role:'vector',beat:off+.08,pitch:Math.min(83,mel[0].pitch),len:3.2,velocity:.25});
   }
  }
  if(feel==='half-time'){const sn=notes.filter(x=>x.role==='snare');for(let i=notes.length-1;i>=0;i--)if(notes[i].role==='snare'||(notes[i].role==='hat'&&notes[i].beat%2!==.5))notes.splice(i,1);for(let bar=0;bar<2;bar++)if(sn.some(x=>Math.floor(x.beat/4)===bar))add(notes,{role:'snare',beat:bar*4+2,pitch:0,len:.06,velocity:.66*g[6]});}
  else if(feel==='double-time'&&activeChapter!==-1){for(let q=0;q<32;q++)if(q%2===1&&((q+n)%8!==7))add(notes,{role:'hat',beat:q/4,pitch:0,len:.035,velocity:.25+.09*(q%4===1)});}
  // Deliberate mallet punctuation: one soft, chord-derived strike at a phrase ending.
  // Never a free-running counterline; no mallet in rock, arcade or New Wave families.
  if(!restrained&&energy>.12&&energy<.62&&(activeChapter===1||activeChapter===4&&popVariant==='italo')&&
     ((p.role==='display'&&n%4===0)||(p.recovery&&n%2===0)||n%4===1)){
   const bar=1,tones=p.harmonicVoicings?.[bar],lastLead=base.filter(z=>z.role==='k1'&&z.beat>=4&&z.beat<7.2).at(-1);
   if(tones?.length&&lastLead){
    const targetClass=tones[(n%2===0?2:4)]%12;
    const pitches=[];for(let pitch=58;pitch<=76;pitch++)if(pitch%12===targetClass)pitches.push(pitch);
    const pitch=pitches.sort((a,b)=>Math.abs(a-lastLead.pitch)-Math.abs(b-lastLead.pitch))[0];
    const at=[7.48,7.16,7.72].find(t=>!notes.some(z=>['k1','vector','brass','wind'].includes(z.role)&&Math.abs(z.beat-t)<.13)),vel=.16+.10*energy;
    if(pitch&&at!==undefined)
     add(notes,{role:'mallet',pitch,beat:at,len:.22,velocity:vel,articulation:'sparse chord-tone punctuation'});
   }
  }
  if((activeChapter===4||daypart==='evening'&&[0,4].includes(activeChapter))&&energy>.22&&activeChapter!==-1){for(let beat=0;beat<8;beat++){add(notes,{role:'kick',beat,pitch:0,len:.06,velocity:clamp(.45+.28*energy,.45,.75)});}}
  // Named elementary rudimental techniques placed only on musically suitable boundaries.
  // Sticking is represented by accent grouping, not a thirty-note machine-gun roll.
  if(!restrained&&energy>.26&&(p.cue||p.role==='display'||(n%4===3))){
   const type=(n+(p.seed%4))%4,ends=[{name:'flam',hits:[[7.31,.26],[7.44,.75]]},{name:'drag',hits:[[7.12,.24],[7.24,.29],[7.48,.78]]},{name:'single-stroke fill',hits:[[6.5,.51],[6.88,.38],[7.25,.62],[7.62,.76]]},{name:'paradiddle sticking',hits:[[6.5,.70],[6.75,.39],[7,.48],[7.25,.52]]}];
   const r=ends[type],fill=r.hits.map(([beat,v])=>({role:'snare',beat,pitch:0,len:.045,velocity:v*(.7+.3*energy),rudiment:r.name}));
   // Replace only the redundant existing snare attack(s) in the selected fill window.
   const pre=notes.filter(x=>x.role!=='snare'||x.beat<fill[0].beat-.04||x.beat>fill.at(-1).beat+.04);
   if(fill.every(x=>available(pre,x))){notes.splice(0,notes.length,...pre,...fill);rudiments.push(r.name);}
   if(energy>.40){add(notes,{role:'tom',beat:6.25,pitch:0,len:.08,velocity:.48});add(notes,{role:'tom',beat:7.8,pitch:0,len:.08,velocity:.64});}
  }
  for(const x of notes){
   if(drums.has(x.role))continue;
   if(x.role==='bass'&&energy>.45&&variant===0){x.len*=.72;x.articulation='detached bass';}
   if(['k1','k2','mallet'].includes(x.role)&&!x.articulation){if(variant===1&&energy>.24){x.len*=.70;x.articulation='staccato';}else x.articulation='ordinary';}
   if(x.role==='vector'&&!x.articulation){x.swell=energy<.32?.72:.18;x.articulation=energy<.32?'swell':'accent';}
  }
  let crossPollination=null;
  const openingVariation=p.sessionVariation&&n===0;
  if((abrupt||openingVariation)&&!restrained){
   const donorFamily=fixedStyle!==null?chapter:compatible[chapter][(p.seed+n)%2],family=donors[donorFamily],d=family[(p.seed+n+chapter)%family.length];
   const lead=notes.filter(x=>['k1','vector'].includes(x.role)&&x.pitch>=52&&!x.articulation?.includes('chord')).sort((a,b)=>a.beat-b.beat);
   let transformed=0;
   // Maintain a recognizable opening and every pitch class; use bounded rhythmic and
   // register variation on subsequent events only, with same-role gate collision checks.
   for(const [j,x] of lead.entries()){
    if(j===0||j%3===0)continue;
    const k=notes.indexOf(x);if(k<0)continue;
    notes.splice(k,1);
    const beat=clamp(x.beat+d.shift[j%4],Math.floor(x.beat/4)*4,Math.floor(x.beat/4)*4+3.75),maxPitch=x.role==='mallet'?93:x.role==='vector'?83:84,minPitch=x.role==='mallet'?52:48;
    let pitch=x.pitch;if(j===lead.length-1||j%5===1){const candidate=pitch+12*d.octave;if(candidate<=maxPitch&&candidate>=minPitch)pitch=candidate;}
    const v={...x,beat,pitch,len:Math.max(.05,Math.min(x.len*d.length,Math.floor(x.beat/4)*4+3.98-beat,8-beat))};
    if(available(notes,v)&&(v.beat!==x.beat||v.pitch!==x.pitch||Math.abs(v.len-x.len)>.001)){notes.push(v);transformed++;}else notes.push(x);
   }
   if(transformed){crossPollination={seed:d.id,donorStyle:palette[donorFamily][0],sourcePhraseSeed:p.seed,transformed,reason:abrupt?'observed-shift':'opening-variation',observedChange:abrupt?delta:null};if(abrupt)lastDonor=n;}
  }
  // Two real six-operator FM chairs, each with a separate algorithm and sound role.
  // Transfer existing material before adding responses; rhythm and pitch remain anchored
  // to the current phrase. Patch changes only at phrase boundary with release clearance.
  // Non-rock colors: preserve the actual phrase, but do not fill all voices with
  // percussive keyboard articulations. A lead moves to a single singing voice;
  // keyboard becomes a quiet support color if the phrase has space.
  if(!restrained&&!rockVoices){
   for(const x of [...notes].filter(z=>z.role==='k1')){
    const j=notes.indexOf(x);if(j<0)continue;
    let role=activeChapter===1?(variant===1?'wind':variant===2?'brass':'k1'):activeChapter===4?'vector':activeChapter===5?(waveVariant==='pop'?'wind':'vector'):'vector';
    if(role!=='k1'){
     notes.splice(j,1);const v={...x,role,velocity:clamp(x.velocity*.93,.10,.72),swell:x.len>.60?.31:.10,articulation:x.articulation??'form lead'};
     if(!add(notes,v)){const fallback={...v,role:role==='wind'?'vector':'brass'};if(!add(notes,fallback)&&activeChapter===1)add(notes,{...x,velocity:x.velocity*.66});}
    }else{x.velocity*=.72;}
   }
   for(const x of notes.filter(z=>z.role==='k2')){x.velocity*=.60;x.len=Math.min(x.len,1.15);}
  }
  // Rock lead and rhythm receive the same source phrase through dedicated modeled guitar
  // and organ/brass, not the generic percussive electric-piano or FM reply chairs.
  // Chord attacks already assigned to guitar 1-3 remain independent of the solo string.
  if(rockVoices){
   const keys=notes.filter(x=>['k1','k2'].includes(x.role)).sort((a,b)=>a.beat-b.beat);
   // Glam's deliberately guitar-led texture has no keyboard/organ bed. The already
   // scheduled rhythm strings own the chord, not a simultaneous sustained synth pad.
   if(activeChapter===3)for(let i=notes.length-1;i>=0;i--)if(['organ','vector'].includes(notes[i].role))notes.splice(i,1);
   for(const x of keys){
    const j=notes.indexOf(x);if(j<0)continue;notes.splice(j,1);
    const lead=x.role==='k1',choices=lead?(activeChapter===3?['guitar4']:['guitar4','vector','brass']):(activeChapter===3?['guitar3','guitar2','guitar1']:['organ','guitar3','guitar2','guitar1','brass']);
    let placed=false;
    for(const role of choices){
     let pitch=x.pitch;if(role.startsWith('guitar'))while(hz(pitch)>900)pitch-=12;
     const v={...x,role,pitch,velocity:lead?clamp(x.velocity*1.12,.11,.86):clamp(x.velocity*.84,.09,.63),
      sourceRole:x.role,articulation:lead?'rock guitar foreground':'rock rhythm accompaniment'};
     if(add(notes,v)){placed=true;break;}
    }
    // A dense optional accompaniment may yield rather than make overlapping monophonic gates.
    // Lead uses its own string; no fallback to piano.
   }
  }
  let dxProgram=null,dxOriginalRole=null,dxReplyProgram=null,dxReplySource=null;
  if(!restrained&&!rockVoices){
   const bankChoice=activeChapter===0?(variant===1?'original-fm-bass':'original-pad'):activeChapter===1?(variant===2?'original-reed':'original-tine'):activeChapter===2?'original-swell-brass':activeChapter===3?'original-swell-brass':activeChapter===5?(waveVariant==='electronic'?'original-pad':waveVariant==='pop'?'original-reed':variant===1?'original-fm-bass':'original-pluck'):variant===1?'original-fm-bass':variant===2?'original-reed':'original-pad';
   const preferred=bankChoice==='original-fm-bass'?['bass']:activeChapter===0?['vector','k1']:activeChapter===1?['k1','vector']:[2,3].includes(activeChapter)?['k1','brass']:['vector','k1','brass'];
   let selected=preferred.find(role=>notes.some(x=>x.role===role&&x.beat>=.25&&x.beat+x.len<=7.15&&hz(x.pitch)>=50&&hz(x.pitch)<=1000));
   if(!selected)selected=['k1','vector','bass'].find(role=>notes.some(x=>x.role===role&&x.beat>=.25&&x.beat+x.len<=7.15&&hz(x.pitch)>=50&&hz(x.pitch)<=1000));
   if(selected){
    const candidates=[...notes].filter(z=>z.role===selected&&!z.articulation?.includes('chord')&&z.beat>=.25&&z.beat+z.len<=7.15&&hz(z.pitch)>=50&&hz(z.pitch)<=1000).sort((a,b)=>a.beat-b.beat);
    for(const [j,x] of candidates.entries()){
     if(selected==='bass'&&(j%2===0||j>5))continue; // maintain the primary bass reference
     if(selected!=='bass'&&(j%3!==0||x.len<.40))continue;
     if([2,3].includes(activeChapter)&&j%3!==0)continue;
     const v={...x,role:'dx',sourceRole:selected,velocity:x.velocity*(selected==='bass'?.9:.92),articulation:x.len>.8?'FM sustained contour':'FM articulated contour'};
     if(available(notes,v)){notes.splice(notes.indexOf(x),1);notes.push(v);dxProgram=selected==='bass'?'original-fm-bass':bankChoice==='original-fm-bass'?'original-fm-lead':bankChoice;dxOriginalRole=selected;}
    }
   }
   // A second separately shaped FM part can answer the current motif or take its existing supporting note.
   // No fixed external riff. Using current chord degrees and nearest register protects harmonic authority.
   if((p.role==='display'||p.regime==='reversal'||p.cue)&&variant===2){
    const second=activeChapter===1?'original-reed':activeChapter===3?'original-swell-brass':activeChapter===2?'original-pluck':activeChapter===4?'original-glass':activeChapter===5?(waveVariant==='electronic'?'original-pad':waveVariant==='pop'?'original-reed':'original-fm-lead'):variant===0?'original-pad':'original-fm-lead';
    for(let bar=0;bar<2;bar++){
     const off=bar*4;
     const melodic=base.filter(x=>x.role==='k1'&&x.beat>=off&&x.beat<off+4).sort((a,b)=>a.beat-b.beat);
     if(!melodic.length)continue;
     const sourceNote=melodic.at(-1),earlier=melodic[0],tones=p.harmonicVoicings?.[bar];if(!tones?.length)continue;
     const choose=(degree,near)=>{let candidates=[];for(let pitch=55;pitch<=82;pitch++)if(pitch%12===tones[degree%tones.length]%12)candidates.push(pitch);return candidates.sort((a,b)=>Math.abs(a-near)-Math.abs(b-near))[0];};
     const dir=sourceNote.pitch>=earlier.pitch?-1:1,degree=(n+bar+variant)%3+1;
     // Later phrase responses use a longer tail in calm conditions; bright quick plucks respond to activity.
     let at=off+(variant===0?2.45:variant===1?2.12:2.72),len=energy<.24?.72:energy>.48?.20:.41;
     if(bar===1)len=Math.min(len,7.15-at);else len=Math.min(len,off+3.9-at);
     const pitch=choose(degree,sourceNote.pitch+dir*4);
     if(pitch&&!notes.some(z=>z.foreground&&z.beat<at+len+.10&&z.beat+z.len>at-.10)&&add(notes,{role:'dxReply',pitch,beat:at,len,velocity:.31+.19*energy+.06*Math.max(0,f.direction),sourceRole:'motif answer',articulation:len>.5?'FM legato reply':'FM syncopated reply',swell:len>.5?.65:.12})){dxReplyProgram=second;dxReplySource='current phrase motif and harmony';}
     if(energy>.28&&(p.regime==='divergence'||variant===1||p.cue)){
      const at2=at+.37,pitch2=choose(degree+1,pitch+dir*3),len2=Math.min(.36,bar===1?7.15-at2:off+3.9-at2);
      if(pitch2&&len2>.07&&!notes.some(z=>z.foreground&&z.beat<at2+len2+.10&&z.beat+z.len>at2-.10)&&add(notes,{role:'dxReply',pitch:pitch2,beat:at2,len:len2,velocity:.35+.18*energy,sourceRole:'developed response',articulation:'FM answer extension'})){dxReplyProgram=second;dxReplySource='current phrase motif and harmony';}
     }
    }
   }
  }
  const wantedMeter=!restrained&&[0,1,4].includes(activeChapter)&&variant===2&&energy>.14?(activeChapter===1?'12/8':'6/8'):'4/4';
  // Meter may change at a two-phrase group boundary after at least four phrases of dwell.
  // Keep the shared tactus and retain stable grouping across the following phrases.
  if(lastMeter===null||n%2===0&&n-meterChanged>=4){if(lastMeter!==wantedMeter){lastMeter=wantedMeter;meterChanged=n;}}
  const meter=lastMeter??'4/4';
  if(meter!=='4/4'){
   // Preserve the clock's tactus; remap offbeats to the compound ternary grid.
   // Explicitly avoid snapping tightly spaced rudimental grace notes/chord stabs.
   const snap=b=>Math.floor(b)+Math.round((b-Math.floor(b))*3)/3;
   const source=[...notes].sort((a,b)=>a.beat-b.beat);
   for(const x of source){
    if(x.rudiment||x.articulation?.includes('chord')||x.articulation?.includes('swell'))continue;
    const i=notes.indexOf(x);if(i<0)continue;const beat=Math.min(7+2/3,snap(x.beat));if(beat===x.beat)continue;
    notes.splice(i,1);const v={...x,beat,len:Math.min(x.len,8-beat-.012)};
    if(available(notes,v)&&v.len>.02)notes.push(v);else notes.push(x);
   }
  }
  // Explicit monophonic slurs and portamento: same actual chair, one continuous gate
  // across a constrained pitch change. Small expressive bends only on selected notes.
  const legato=[];
  if(!restrained){
   // An inflected held vector lead can move to another current harmonic pitch
   // while its gate remains continuously open. This creates a true portamento
   // gesture even when the previous melody didn't contain a suitable adjacent pair.
   if(fx[1]>.50&&energy>.11&&(variant===2||p.role==='display'||p.cue)){
    const eligible=notes.filter(x=>x.role==='vector'&&x.pitch&&x.len>.78&&x.beat+x.len<=7.62&&!x.articulation?.includes('swell')&&!x.articulation?.includes('chord')).sort((a,b)=>b.len-a.len);
    const x=eligible[0];if(x){const tones=p.harmonicVoicings?.[Math.floor(x.beat/4)]??[];
     const destinations=[];for(let pitch=x.pitch-5;pitch<=x.pitch+5;pitch++)if(pitch>=48&&pitch<=83&&pitch!==x.pitch&&Math.abs(pitch-x.pitch)>=2&&tones.some(t=>t%12===pitch%12))destinations.push(pitch);
     if(destinations.length){const target=destinations[(n+variant)%destinations.length],j=notes.indexOf(x),first=x.len*(.44+.06*(n%2)),beat=x.beat+first;
      const a={...x,len:first,slurToNext:true,articulation:'held lead tone'},b={...x,pitch:target,beat,len:x.len-first,slurFromPrevious:true,glide:clamp(.065+.07*(1-energy),.05,.15),articulation:'portamento slur',figuration:'chord-tone connected answer'};
      notes.splice(j,1,a,b);legato.push({role:'vector',from:a.pitch,to:b.pitch,beat:b.beat,glide:b.glide});
     }
    }
   }
   for(const role of ['vector','dx','dxReply']){
    const source=notes.filter(x=>x.role===role&&x.pitch).sort((a,b)=>a.beat-b.beat);
    for(let i=0;i<source.length-1;i++){const a=source[i],b=source[i+1],gap=b.beat-(a.beat+a.len),interval=Math.abs(b.pitch-a.pitch);
     if(a.articulation?.includes('chord')||b.articulation?.includes('chord')||a.slurFromPrevious||a.slurToNext||b.slurFromPrevious||a.sourceRole==='bass'||b.sourceRole==='bass'||a.len<.22||b.len<.20||gap<0||gap>.42||interval===0||interval>7)continue;
     if(role==='vector'&&fx[1]<.28)continue;
     if((n+i+(role==='dx'?1:0))%3!==0&&variant!==2)continue;
     a.len=b.beat-a.beat;a.slurToNext=true;b.slurFromPrevious=true;b.articulation='slurred transition';
     if(role==='vector'&&(variant===1||activeChapter===0||activeChapter===3)){b.glide=clamp(.055+.08*(1-energy)+.04*f.dispersion,.045,.18);b.articulation='portamento slur';}
     legato.push({role,from:a.pitch,to:b.pitch,beat:b.beat,glide:b.glide??0});
    }
   }
   for(const [role,index] of ['vector','wind'].map((r,i)=>[r,i])){
    const source=notes.filter(x=>x.role===role&&x.pitch).sort((a,b)=>a.beat-b.beat);
    for(const [j,x] of source.entries()){
     if(role==='vector'&&fx[1]<.35||x.slurFromPrevious||x.len<.36)continue;
     const expressive=p.cue||p.recovery||p.regime==='reversal'||f.stress>.45||([1,2,3,4,5].includes(activeChapter)&&variant===2);
     if(expressive&&(n+j+index)%3===0){x.bend=(f.direction<-.25?-.48:.35)*(1+.45*f.stress);x.bendTime=Math.min(.25,x.len*.48);}
     if(role==='wind'&&x.len>.52&&(p.cue||f.stress>.36||activeChapter===1&&variant===2)){
      x.flutter=clamp(.06+.36*f.stress+.14*energy,0,.62);x.growl=clamp(.05+.35*f.stress+.1*f.dispersion,0,.58);
     }
    }
   }
  }
  if([2,3].includes(activeChapter)){
   // Straight root-grounded repeated pulse replaces the shared disco-like bass
   // pattern. Use this phrase's actual harmony, with a restrained fifth pickup.
   for(let i=notes.length-1;i>=0;i--)if(notes[i].role==='bass')notes.splice(i,1);
   for(let bar=0;bar<2;bar++){
    const tones=p.harmonicVoicings?.[bar];if(!tones?.length)continue;
    let root=tones[0];while(root>47)root-=12;while(root<36)root+=12;
    let fifth=root+1;while(fifth%12!==tones[2]%12)fifth++;
    const step=energy<.11?2:activeChapter===3?energy>.25?.5:1:energy>.43?.5:1;
    const pulseCount=Math.round(4/step);
    for(let i=0;i<pulseCount;i++){
     const at=bar*4+i*step, pickup=i===pulseCount-1&&energy>.32&&((n+bar)%3===1);
     const strong=i===0||Math.abs(i*step-2)<.01;
     const len=Math.min(step*(activeChapter===3?.79:.84),4-i*step-.028);
     add(notes,{role:'bass',pitch:pickup?fifth:root,beat:at,len,velocity:clamp(.53+.28*energy+(strong?.12:0),.48,.93),articulation:pickup?'rock fifth pickup':'rock driving root pulse'});
    }
   }
  }
  // Last-mile monophonic lane validation after meter remapping and every owner.
  // Avoid zero/negative gate or two unslurred notes fighting one DSP gate.
  for(const lane of new Set(notes.map(x=>x.role))){
   const laneNotes=notes.filter(x=>x.role===lane).sort((a,b)=>a.beat-b.beat||b.velocity-a.velocity);
   for(let i=0;i<laneNotes.length;i++){
    const x=laneNotes[i],next=laneNotes[i+1];x.len=Math.min(x.len,8-x.beat);
    if(next&&!x.slurToNext&&x.beat+x.len+.015>next.beat)x.len=Math.min(x.len,next.beat-x.beat-.015);
    if(x.len<=.025){const j=notes.indexOf(x);if(j>=0)notes.splice(j,1);}
   }
  }
  notes.sort((a,b)=>a.beat-b.beat||a.role.localeCompare(b.role));
  const targets=Object.fromEntries(controls.map((name,i)=>[name,fx[i]]));targets.phaserRate=clamp(targets.phaserRate+.35*f.velocity,.04,1.5);targets.drive=clamp(targets.drive+.16*f.stress,0,.75);targets.leadCut=clamp(targets.leadCut+.18*f.velocity,.06,.94);targets.vectorX=clamp(targets.vectorX+.18*f.dispersion,0,1);targets.vectorY=clamp(targets.vectorY+.15*f.volatility,0,1);targets.reverb=clamp(targets.reverb+.1*f.stress,0,.7);
  // Arcade-era synthesis is a common vocabulary across the five idioms,
  // with the more rock-oriented palettes using a stronger pulse/octave blend.
  targets.chipBlend=restrained?0:clamp([.48,.035,.075,.035,.12,.08][chapter]+.09*f.stress,0,.94);
  targets.chipDuty=restrained?.35:clamp([.27,.42,.33,.23,.36,.40][chapter]-.08*f.velocity,.12,.5);
  targets.windTimbre=restrained?.2:activeChapter===1?.36:activeChapter===4?.72:.5;
  targets.chorusWet=restrained?.02:clamp([.20,.32,.20,.10,.26,.16][chapter]+.12*f.dispersion,0,.60);
  targets.lowpass=restrained?.35:clamp(.38+.38*energy+.10*Math.max(0,f.direction)-.18*f.stress,.12,.95);
  const positiveSteady=clamp(.65*Math.max(0,f.direction)+.35*Math.max(0,f.breadth),0,1)*(1-clamp(.6*f.volatility+.4*f.stress,0,1));
  targets.wahWet=restrained?0:clamp([.04,.10,.045,.04,.055,.05][chapter]+.40*positiveSteady,0,.55);
  targets.wahRate=restrained?.17:.16+.34*positiveSteady;
  targets.flangeWet=restrained?0:clamp([.18,.06,.22,.21,.15,.19][chapter]+.09*f.dispersion,0,.5);
  targets.delayWet=restrained?.02:clamp([.24,.12,.19,.14,.29,.12][chapter]+.12*f.stress,0,.55);
  const severeAdverse=!restrained&&f.direction<-.63&&f.breadth<-.5&&f.stress>.62&&f.volatility>.45;
  // Intrinsic oscillator movement is palette-dependent; timbral index/expressive attack are separately evidence-conditioned.
  targets.leadMotion=restrained?.06:[.21,.17,.12,.08,.25,.15][chapter];
  targets.leadCross=restrained?.09:clamp([.27,.15,.13,.06,.22,.18][chapter]+.18*energy+.10*f.dispersion,0,.60);
  targets.leadArtic=restrained?.17:clamp(.24+.44*energy+.17*Math.max(0,f.direction)+.12*f.stress,0,.91);
  targets.leadVibrato=severeAdverse?.42:restrained?.035:clamp([.065,.105,.075,.05,.07,.045][chapter]+.055*(1-energy),0,.18);
  targets.leadVibratoRate=restrained?4.7:4.2+.65*energy+.3*f.stress;
  targets.brassVibrato=severeAdverse?.38:restrained?.035:.055+.095*(1-energy);
  targets.windVibrato=severeAdverse?.40:restrained?.045:.06+.12*(1-energy);
  targets.vintageLead=restrained?.15:clamp([.42,.28,.66,.68,.52,.56][chapter]+.12*f.stress,0,.9);
  targets.vintageRes=restrained?1.1:1.04+1.25*f.velocity+.7*f.dispersion;
  targets.bassVcf=restrained?.1:clamp([.58,.22,.46,.62,.40,.48][chapter]+.14*f.stress,0,.9);
  targets.bassRes=restrained?1.05:1.0+.85*f.volatility+.55*f.velocity;
  // Group mix and EQ reflect texture/arrangement, independent of note velocity.
  targets.keysSoft=activeChapter===1?.83:activeChapter===4?.72:.64;
  targets.mixBass=clamp(.97+.14*energy,.88,1.15);targets.mixKeys=clamp(1.02-.14*energy,.8,1.15);
  targets.mixLead=clamp(.94+.13*f.dispersion,.85,1.12);targets.mixBrass=clamp(.88+.20*energy,.8,1.1);
  targets.mixDrums=clamp(.86+.24*energy,.7,1.18);targets.mixPerc=clamp(.9+.16*f.breadth,.72,1.1);
  targets.mixFX=clamp(.92+.17*f.dispersion,.8,1.15);
  targets.eqLow=clamp(1.6*energy-.5,-3,3);targets.eqMid=clamp(-1.0*f.dispersion+.35*(1-energy),-3,3);targets.eqHigh=clamp(1.25*f.velocity-.6*f.stress,-3,3);
  targets.masterTrim=clamp(.94-.13*energy,.7,1);
  targets.drumRatio=clamp(1.65+.65*energy,1.3,2.4);targets.drumThreshold=-18-2.0*energy;
  targets.masterRatio=clamp(1.4+.22*energy,1.4,1.8);targets.masterThreshold=-14.0;targets.masterExp=.09+.10*energy;targets.masterSat=.08+.15*f.stress;targets.limitCeiling=.87;targets.masterOrder=restrained?0:([2,0,1,1,2,1][chapter]);
  // Per-channel production profiles; source conditions adjust the mix mildly, without
  // introducing energy unrelated to market evidence. Controls ramp over the same phrase.
  const style=restrained?1:chapter, bright=.8*energy+.4*Math.max(0,f.direction)-.6*f.stress;
  const t=(name,value,min=-4,max=4)=>targets[name]=clamp(value,min,max);
  t('chBassLow',[1.5,.4,1.1,1.2,1.7,0.8][style]+.7*energy);t('chBassMid',[-.7,.3,.5,.75,-.4,0.65][style]+.5*f.velocity);
  t('chBassComp',1.45+.50*energy,1,3);t('chKeysMid',[-.4,.15,-.4,-.5,-.35,-0.25][style]-.8*f.dispersion);t('chKeysHigh',[.6,.9,.4,.4,.8,0.7][style]+bright);t('chKeysComp',1.30+.44*energy,1,3);
  t('chLeadMid',[.45,.2,.9,1.15,.45,0.85][style]+.5*energy);t('chLeadHigh',[.55,.65,.3,.5,.75,0.58][style]+bright);t('chLeadComp',1.35+.46*energy,1,3);
  t('chFMMid',[.35,.2,.7,.9,.55,0.65][style]+.4*energy);t('chFMHigh',[.7,.85,.3,.4,.95,0.57][style]+bright);t('chFMComp',1.28+.47*energy,1,3);t('chFMSat',[.12,.06,.18,.24,.14,0.13][style]+.10*f.stress,0,.4);
  t('chPadMid',-.8-.9*energy);t('chPadHigh',.25+.3*Math.max(0,f.direction)-.45*f.stress);t('chPadComp',1.12+.25*energy,1,2.4);
  t('chBrassMid',[-.4,.1,.2,.5,-.2,0.1][style]-.35*f.dispersion);t('chBrassHigh',.35+bright*.6);t('chBrassComp',1.38+.48*energy,1,3);
  t('chWindMid',.25-.36*f.stress);t('chWindHigh',-.2+.25*Math.max(0,f.direction));t('chWindComp',1.22+.25*energy,1,2.8);
  t('chKickLow',[1.4,.2,.8,1.2,1.6,0.8][style]+.4*energy);t('chKickAttack',[.35,.1,.95,1.25,.4,0.65][style]+.4*f.velocity);t('chKickComp',1.25+.42*energy,1,3);
  t('chSnareBody',[.65,.45,.9,1.15,.2,0.55][style]+.4*energy);t('chSnarePresence',[.75,.4,.9,1.2,.9,0.95][style]+.5*f.velocity);t('chSnareComp',1.30+.50*energy,1,3);
  t('chOverheadHigh',[-.5,-.65,-.35,-.65,.25,-0.4][style]+.4*energy-.5*f.stress);t('chPercHigh',.1+.4*Math.max(0,f.direction)-.4*f.stress);
  const ambience=restrained?.11:.13*(1-energy)+.10*f.stress, motion=.11*f.dispersion;
  for(const [name,value] of Object.entries({keyRev:[.44,.60,.37,.30,.39,0.22][style]+ambience,fmRev:[.49,.62,.40,.34,.50,0.28][style]+ambience,leadRev:[.42,.51,.37,.31,.40,0.2][style]+ambience,padRev:.69+ambience,brassRev:[.31,.40,.28,.27,.39,0.32][style]+ambience,windRev:.55+ambience,percRev:.15+.14*(1-energy),overheadRev:[.50,.36,.48,.54,.42,0.28][style],keyMod:[.62,.75,.32,.28,.66,0.48][style]+motion,fmMod:[.55,.68,.45,.38,.72,0.44][style]+motion,leadMod:[.72,.42,.64,.48,.70,0.53][style]+motion,padMod:.72+motion,brassMod:[.19,.25,.16,.13,.28,0.18][style],windMod:.12+motion,keyDelay:[.38,.21,.24,.18,.45,0.2][style],fmDelay:[.48,.29,.38,.28,.54,0.25][style]+motion,fmReplyDelay:[.79,.49,.63,.45,.81,0.49][style]+motion,leadDelay:[.65,.33,.51,.40,.72,0.3][style]+motion,padDelay:.24+motion,brassDelay:[.22,.19,.26,.23,.33,0.18][style],windDelay:.27+motion,snareVerbSend:[.12,.18,.16,.10,.12,0.07][style]+ambience*.3}))t(name,value,0,1);
  if(activeChapter===3){targets.snareVerbSend=clamp(.42+.15*energy,0,1);targets.overheadRev=.62;targets.drumRatio=clamp(2.15+.72*energy,1.3,3.3);targets.chSnareBody=clamp(1.45+.4*energy,-4,4);targets.chKickAttack=clamp(1.30+.55*energy,-4,4);}
  if([2,3].includes(activeChapter)){targets.bassFM=.025;targets.slap=.02;targets.drive=clamp(.32+.40*energy,0,.75);targets.mixBass=clamp(1.05+.19*energy,.9,1.3);targets.bassVcf=.32;targets.chBassMid=clamp(.95+.7*energy,-4,4);}
  targets.guitarMix=activeChapter===3?.92:activeChapter===2?.81:waveVariant==='rock'?.68:0;targets.guitarDrive=activeChapter===3?clamp(.65+.25*energy,.65,.90):waveVariant==='rock'?.32+.22*energy:.28+.26*energy;targets.guitarDamp=activeChapter===3?clamp(.93-.14*energy,.77,.93):.92;targets.guitarPosition=activeChapter===3?.39:.24;targets.guitarPickup=activeChapter===3?.68:.49;
  targets.bassDelay=clamp(style===4?.07+.06*f.dispersion:style===0?.025:0,0,.25);
  const c=[],snareReturns=[];
  if(dxProgram&&dxProgram!==lastDxProgram){
   c.push({beat:0,name:'dxGain',value:0},...Object.entries(dxVoicePatch(dxProgram,'DXBank')).map(([name,value])=>({beat:0,name,value})),{beat:.18,name:'dxGain',value:.50});lastDxProgram=dxProgram;
  }
  if(dxReplyProgram&&dxReplyProgram!==lastDxReplyProgram){
   c.push({beat:0,name:'dxReplyGain',value:0},...Object.entries(dxVoicePatch(dxReplyProgram,'DXReply')).map(([name,value])=>({beat:0,name,value})),{beat:.18,name:'dxReplyGain',value:.34});lastDxReplyProgram=dxReplyProgram;
  }
  // All FM note gates end before 7.3. Fade any remaining oscillator/tail before
  // the next phrase's program change. Never change operator programs under an
  // audible residual. A same-program next phrase also restores its own gain.
  if(dxProgram)c.push({beat:.18,name:'dxGain',value:.50},{beat:7.77,name:'dxGain',value:0});
  if(dxReplyProgram)c.push({beat:.18,name:'dxReplyGain',value:.34},{beat:7.77,name:'dxReplyGain',value:0});
  c.push({beat:0,name:'dxRouting',value:dxOriginalRole==='bass'?1:0});
  const fmTimbre={ 'original-tine':[.34,2], 'original-fm-bass':[.46,1], 'original-glass':[.43,4], 'original-pad':[.22,2], 'original-swell-brass':[.50,1], 'original-reed':[.40,2], 'original-pluck':[.45,3], 'original-fm-lead':[.52,2] };
  if(rockVoices)c.push({beat:0,name:'dxGain',value:0},{beat:0,name:'dxReplyGain',value:0});
  for(const [id,prefix] of [[dxProgram,'dx'],[dxReplyProgram,'dxReply']])if(id){const [mix,ratio]=fmTimbre[id];c.push({beat:0,name:prefix+'AuxMix',value:mix},{beat:0,name:prefix+'AuxRatio',value:ratio});}
  for(const [name,v] of Object.entries(targets)){const prev=lastFx?.[name]??v;for(const beat of [0,2,4,6,7.99])c.push({beat,name,value:prev+(v-prev)*Math.min(1,beat/4)});}lastFx=targets;
  for(const x of notes){
   if(x.role==='dx'||x.role==='dxReply'){
    const prefix=x.role==='dx'?'DXBank':'DXReply',color=x.role==='dx'?'dxBrightness':'dxReplyBrightness',gate=x.role==='dx'?'dxColourGate':'dxReplyColourGate';
    // Expressive brightness follows the phrase pressure, note length/accents and local activity.
    // It is independent of the patch's operator envelopes and ordinary pitch movement.
    const amount=clamp(.34+.23*energy+.16*x.velocity+.12*Math.max(0,f.direction)-.15*f.stress+(x.len<.3?.09:0),.18,.88);
    c.push({beat:x.beat,name:(x.role==='dx'?'dx':'dxReply')+'AuxFreq',value:hz(x.pitch)},{beat:x.beat,name:(x.role==='dx'?'dx':'dxReply')+'AuxVel',value:x.velocity},{beat:x.beat,name:prefix+'/DX7/freq',value:hz(x.pitch)},{beat:x.beat,name:prefix+'/DX7/gain',value:clamp(x.velocity,.08,.92)},{beat:x.beat,name:color,value:amount});
    if(!x.slurFromPrevious)c.push({beat:x.beat,name:gate,value:1},{beat:x.beat,name:prefix+'/DX7/gate',value:1});
    if(!x.slurToNext)c.push({beat:x.beat+x.len,name:gate,value:0},{beat:x.beat+x.len,name:prefix+'/DX7/gate',value:0});
    continue;
   }
   const gate=drums.has(x.role)?x.role:x.role+'Gate';if(x.pitch)c.push({beat:x.beat,name:x.role+'Freq',value:hz(x.pitch)});c.push({beat:x.beat,name:x.role+'Vel',value:x.velocity});
   if(!x.slurFromPrevious)c.push({beat:x.beat,name:gate,value:1});if(!x.slurToNext)c.push({beat:x.beat+x.len,name:gate,value:0});
   if(['brass','lowBrass','wind','organ','vector'].includes(x.role))c.push({beat:x.beat,name:x.role+'Swell',value:x.swell??.2});
   if(x.role==='vector'){c.push({beat:x.beat,name:'vectorGlide',value:x.glide??0},{beat:x.beat,name:'vectorBend',value:x.bend??0});if(x.bend)c.push({beat:x.beat+x.bendTime,name:'vectorBend',value:0});}
   if(x.role==='wind'){c.push({beat:x.beat,name:'windBend',value:x.bend??0},{beat:x.beat,name:'windFlutter',value:x.flutter??0},{beat:x.beat,name:'windGrowl',value:x.growl??0});if(x.bend)c.push({beat:x.beat+x.bendTime,name:'windBend',value:0});}if(x.role==='snare'){
    const next=notes.find(z=>z.role==='snare'&&z.beat>x.beat);
    // Accent-, role- and phrase-sensitive gate length. Important backbeats and
    // releases have a longer tail; light notes/close rudiments stay short/dry.
    // Measured market energy permits stronger gates without changing snare onset.
    const preferred=[.52,.32,.65,.76,.44,.24][chapter]??.36;
    const accent=clamp((x.velocity-.35)/.48,0,1),barBeat=x.beat%4,lateBackbeat=barBeat>2.65&&barBeat<3.36;
    const cueLift=p.cue||p.role==='signal'?.10:p.recovery?-.05:0;
    let wetLen=clamp(preferred*(.68+.54*accent)+.14*energy+.09*f.dispersion+(lateBackbeat?.12:0)+cueLift,.10,1.14);
    if(x.rudiment||next&&next.beat-x.beat<.34)wetLen=Math.min(wetLen,.11+.14*accent);
    const gatedEligible=!restrained&&(activeChapter===5&&['rock','pop'].includes(waveVariant)&&energy>.21&&(p.cue||variant===1)&&lateBackbeat||activeChapter===2&&energy>.36&&(variant===1||p.cue)&&lateBackbeat||activeChapter===0&&energy>.30&&(p.cue||variant===2)&&lateBackbeat);
    if(gatedEligible&&x.velocity>.35){const end=Math.min(8,x.beat+wetLen,next?next.beat-.016:8);if(end>x.beat+.025){c.push({beat:x.beat,name:'wetGate',value:1},{beat:end,name:'wetGate',value:0});snareReturns.push({beat:x.beat,end,lengthBeats:end-x.beat,accent,rudiment:x.rudiment??null,velocity:x.velocity});}}
   }
  }
  c.sort((a,b)=>a.beat-b.beat||(a.value===0?0:1)-(b.value===0?0:1));
  const result={...p,notes,controls:c,tempoStart:start,tempoEnd:end,tempoTarget:target,bpm:end,feel,ensemble,waveVariant,popVariant,selectedStyle:p.styleSelection??'auto',selectionTrace,activeInstruments:[...new Set(notes.map(x=>x.role))],modulationTargets:targets,marketEnergy:energy,context:p.timeContext??null,crossPollination,voicings,rudiments,snareReturns,legato,dxProgram,dxOriginalRole,dxReplyProgram,dxReplySource,meter,tactusUnit:meter==="4/4"?"quarter":"dotted quarter"};
  result.duration=beatSeconds(result,8);return result;
 };
}
