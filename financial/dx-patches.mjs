/* Original approximate six-operator patches, distinct envelope stages per operator.
 * No commercial presets, copyrighted music or external banks. Pitch LFO unused for routinely stable mood. */
import {dxPatches as v8} from './dx-original-patches.mjs';
const config={
 'original-tine':{base:'original-tine',feedback:1,coarse:[1,3,1,7,1,2],level:[87,69,76,51,70,42],rates:[[94,57,38,64],[99,82,63,76],[94,64,42,62],[99,77,52,84],[88,57,31,64],[90,69,47,63]],levels:[[99,76,40,0],[99,43,8,0],[99,70,35,0],[99,29,0,0],[99,73,28,0],[96,53,16,0]]},
 'original-fm-bass':{base:'original-fm-bass',feedback:2,coarse:[1,1,1,2,1,1],level:[91,76,69,53,62,47],rates:[[99,65,57,76],[99,83,60,78],[95,59,48,74],[98,90,64,83],[96,65,60,73],[98,82,64,79]],levels:[[99,85,66,0],[99,55,26,0],[99,73,49,0],[99,42,8,0],[99,78,56,0],[99,57,24,0]]},
 'original-glass':{base:'original-glass',feedback:0,coarse:[1,5,2,9,3,12],level:[82,68,67,61,58,50],rates:[[91,44,31,55],[96,76,60,75],[88,49,37,54],[99,83,59,76],[90,58,35,58],[98,90,65,75]],levels:[[99,64,31,0],[99,45,11,0],[99,58,24,0],[99,35,0,0],[99,50,21,0],[99,24,0,0]]},
 'original-pad':{base:'original-pad',feedback:0,coarse:[1,1,1,2,1,3],fine:[0,1,0,0,2,0],level:[80,36,75,38,72,29],rates:[[54,46,34,52],[41,47,36,53],[51,43,35,54],[42,49,38,56],[57,46,36,50],[55,52,41,58]],levels:[[99,93,82,0],[99,78,65,0],[99,94,83,0],[99,84,66,0],[99,90,77,0],[99,63,45,0]],amd:11},
 'original-swell-brass':{base:'original-pad',feedback:2,coarse:[1,1,1,2,1,3],level:[86,76,72,58,63,40],rates:[[78,47,42,66],[55,65,43,72],[78,57,38,65],[64,78,48,71],[84,52,43,66],[68,80,54,73]],levels:[[99,97,82,0],[99,80,53,0],[99,87,72,0],[99,65,28,0],[99,84,64,0],[99,53,16,0]],amd:9},
 'original-reed':{base:'original-tine',feedback:2,coarse:[1,1,2,3,1,4],level:[87,64,61,47,70,40],rates:[[83,55,47,60],[76,68,49,68],[85,62,45,64],[92,80,53,74],[91,59,41,63],[94,72,51,72]],levels:[[99,87,70,0],[99,67,49,0],[99,77,52,0],[99,50,19,0],[99,82,59,0],[99,49,18,0]],amd:8},
 'original-pluck':{base:'original-tine',feedback:2,coarse:[1,2,1,4,2,6],level:[85,75,71,57,57,46],rates:[[99,68,51,77],[99,88,68,88],[97,61,45,73],[99,86,62,86],[98,70,48,74],[99,91,67,89]],levels:[[99,68,25,0],[99,37,5,0],[99,63,20,0],[99,28,0,0],[99,56,18,0],[99,22,0,0]]},
 'original-fm-lead':{base:'original-tine',feedback:3,coarse:[1,2,2,1,1,3],fine:[0,0,1,0,1,0],level:[91,69,75,63,73,43],rates:[[93,61,45,69],[98,74,45,76],[87,58,42,65],[95,70,44,78],[92,65,42,70],[97,78,55,80]],levels:[[99,93,79,0],[99,78,51,0],[99,91,76,0],[99,67,43,0],[99,91,72,0],[99,60,32,0]],amd:5}
};
const root='DXBank/DX7/';
function make(p){const a={...v8[p.base]};const set=(key,v)=>a[root+key]=v;set('Global/Main/Feedback',p.feedback);set('Global/LFO/PMD',0);set('Global/LFO/AMD',p.amd||0);set('Global/LFO/Speed',24);set('Global/LFO/Delay',28);set('Global/LFO/Sync',0);set('Global/LFO/P_Mod_Sens',0);
 for(let i=0;i<6;i++){let k='Operator_'+(i+1)+'/';set(k+'Tone/Coarse',p.coarse[i]);set(k+'Tone/Fine',p.fine?.[i]??0);set(k+'Level/Level',p.level[i]);set(k+'Level/Key_Vel',i%2===0?2:4);set(k+'Level/A_Mod_Sens',p.amd&&i%2===1?2:0);for(let j=0;j<4;j++){set(k+'Amp_Env_Generator/Rates/R'+(j+1),p.rates[i][j]);set(k+'Amp_Env_Generator/Levels/L'+(j+1),p.levels[i][j]);}}return a;}
export const dxPatches=Object.fromEntries(Object.entries(config).map(([id,p])=>[id,make(p)]));
export const dxPatchIds=Object.keys(dxPatches);
export function dxVoicePatch(id,prefix='DXBank'){if(!dxPatches[id])throw Error('unknown original FM program '+id);return Object.fromEntries(Object.entries(dxPatches[id]).map(([k,v])=>[k.replace('DXBank/',prefix+'/'),v]));}
