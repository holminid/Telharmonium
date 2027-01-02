/* Internal musical vocabulary, not a financial classification or listener-facing
 * genre claim. Original authored trait policies, inspired by the existing
 * Telharmonium popular-form/lineage research; no external tracks or personality
 * inference. Musical acceptance remains listening-based. */
export const chapterNames=['runout','yacht','aor','glam','pop','newwave'];
export function openingCandidates(energy,daypart){
 let candidates=energy>.62?[3,2,0,5,4,1]:energy<.14?[1,4,0,5,2,3]:[0,1,2,3,4,5];
 if(daypart==='lunch')candidates=energy>.62?[2,3,0,5,1,4]:[1,4,0,5,2,3];
 else if(daypart==='evening')candidates=energy>.62?[4,3,0,5,2,1]:[4,0,1,5,2,3];
 else if(['late morning','afternoon'].includes(daypart))candidates=energy>.62?[3,2,0,5,4,1]:[2,0,5,1,4,3];
 return candidates;
}
export function eventCandidates(f,energy,daypart,regime,old,seed,recent){
 const base=openingCandidates(energy,daypart),v=f.velocity??0,s=f.stress??0,d=f.dispersion??0,b=f.breadth??0,t=f.direction??0;
 // Distinct useful expressive resources: pulse, warm extended harmony,
 // sustained/angular guitar, heavy root-riff, dance lift and interlocking tension.
 // These are transparent authored affinities rather than empirical genre facts.
 const scores=[
 .40+.55*energy+.18*Math.abs(t),
 .65+.32*(1-energy)+.22*Math.max(t,0)+.10*d-.50*s,
 .50+.30*v+.40*s+.15*Math.max(-t,0),
 .16+.86*energy+.40*s-.18*Math.max(t,0),
 .40+.36*energy+.36*Math.max(t,0)+.16*Math.max(b,0)-.30*s,
 .42+.55*d+.48*s+.20*Math.max(-t,0)
 ];
 if(regime==='reversal') {scores[2]+=.28;scores[5]+=.26;}
 if(regime==='broad advance') {scores[4]+=.32;scores[0]+=.16;}
 if(regime==='decline') {scores[2]+=.20;scores[5]+=.17;}
 if(regime==='divergence') {scores[5]+=.27;scores[1]+=.14;}
 if(regime==='quiet') {scores[1]+=.35;scores[0]+=.08;}
 return base.filter(i=>i!==old).sort((a,b)=>{
 const score=i=>scores[i]+(5-base.indexOf(i))*.045-(recent.includes(i)?.14:0)+((seed+i*17)%7)*.001;
 return score(b)-score(a);
 });
}
