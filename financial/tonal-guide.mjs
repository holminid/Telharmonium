/* Coarse three-feature projection of project-authored historical key-association priors.
   These are contextual design weights, not inferred human affect, a measured scale,
   or a replacement for the complete eight-dimensional Composer affect model. */
export const tonalPriors=[[0,false,0.6,0.5,0.6],[9,true,0.4,0.4,0.5],[1,false,0.6,0.4,0.6],[10,true,0.5,0.4,0.6],[2,false,0.6,0.6,0.6],[11,true,0.4,0.4,0.5],[3,false,0.5,0.5,0.6],[0,true,0.4,0.4,0.5],[4,false,0.8,0.5,0.7],[1,true,0.3,0.4,0.5],[5,false,0.6,0.5,0.6],[2,true,0.4,0.4,0.5],[6,false,0.6,0.5,0.6],[3,true,0.5,0.4,0.6],[7,false,0.4,0.5,0.5],[4,true,0.4,0.5,0.5],[8,false,0.6,0.4,0.6],[5,true,0.5,0.4,0.6],[9,false,0.4,0.5,0.6],[6,true,0.5,0.4,0.6],[10,false,0.5,0.6,0.6],[7,true,0.6,0.4,0.6],[11,false,0.8,0.4,0.7],[8,true,0.5,0.4,0.6]];
const major=[0,2,4,5,7,9,11],minor=[0,2,3,5,7,8,10],mod=x=>(x+120)%12;
const clamp=x=>Math.max(0,Math.min(1,x));
export function makeTonalGuide(){
 let home=null, current=null, changed=-20;
 return ({number,root,scale,features,regime,cue})=>{
  if(!home){home={root,scale:[...scale]};current={...home};changed=number;}
  const f=features;
  if(!f)return {...current,reason:'held tonality'};
  const stable=(f.direction>.18&&f.breadth>.5)||(f.direction<-.18)||f.stress>.45;
  if(number-changed<4||number%4!==0&&!cue||!stable&&regime!=='reversal')return {...current,reason:'continued tonality'};
  const target=[clamp(.24+.54*f.velocity+.20*f.volatility),clamp(.45+.28*f.direction+.15*f.breadth),clamp(.24+.62*f.stress+.14*f.dispersion)];
  const currentPC=mod(current.root),isMin=current.scale.includes(3),candidates=tonalPriors.filter(([p,m])=>[0,5,7,isMin?3:9].includes(mod(p-currentPC))||p===mod(home.root));
  const score=([p,m,...row])=>{
   const empirical=row.reduce((acc,x,i)=>acc+(x-target[i])**2,0);
   const relationship=p===currentPC?.0:[5,7].includes(mod(p-currentPC))?.045:.06;
   const modePreference=(f.direction>.18&&f.breadth>.5&&m||f.direction<-.18&&!m)?.09:0;
   return empirical+relationship+modePreference+(p===mod(home.root)?-.015:0);
  };
  candidates.sort((a,b)=>score(a)-score(b)||a[0]-b[0]);const top=candidates[0];
  if(!top)return {...current,reason:'continued tonality'};
  const [p,m]=top;const old=tonalPriors.find(r=>r[0]===currentPC&&r[1]===isMin);
  if(old&&score(old)-score(top)<.025)return {...current,reason:'continued tonality'};
  if(p===currentPC&&m===isMin)return {...current,reason:'continued tonality'};
  const newRoot=48+p;current={root:newRoot,scale:m?minor:major};changed=number;
  return {...current,reason:'bounded historical-affinity excursion',fromPC:currentPC,targetPC:p,minor:m};
 };
}
