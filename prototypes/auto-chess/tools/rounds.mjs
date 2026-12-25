// Waves stopped round by round for each player style and some variations of them:
//   node tools/rounds.mjs <game folder, full path> <level> <runs> [style,style]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
const A = isMainThread ? process.argv.slice(2) : workerData.A, [R, level, N, only] = A;
const [G,B,S,D,Pl]=await Promise.all(['src/game','src/bot','src/sim','src/data','tools/players'].map(f=>import(R+'/'+f+'.js').catch(()=>import(R+'/'+f+'.mjs'))));
const T=Pl.STYLES, V={...T,
 'parker-nodef':{...T.parker,guard:0}, 'parker-nopicket':{...T.parker,role:[1,2,0.5,0.7]}, 'parker-small':{...T.parker,size:-1.5}, 'parker-spread':{...T.parker,at:[0.5,0.3,-0.5,0.2],ice:0.5},
 'parker-dodge':{...T.parker,dodge:1,post:1}, 'sniper-def':{...T.sniper,guard:0.8}, 'swarm-def':{...T.swarm,guard:0.8,ice:1}, 'swarm-big':{...T.swarm,size:0.8}, 'ghost-def':{...T.ghost,guard:0.8} };
const ids=(only?only.split(','):Object.keys(V));
if(isMainThread){const K=4,out={};await Promise.all([...Array(K)].map((_,k)=>new Promise((ok,no)=>new Worker(new URL(import.meta.url),{workerData:{A,k,K}}).on('message',m=>{for(const[i,w,h,rw]of m){const o=out[i]||(out[i]={n:0,w:0,h:0,r:Array(9).fill(0),c:0});o.n++;o.w+=w;o.h+=h;rw.forEach((x,j)=>o.r[j]+=x);}ok();}).on('error',no))));
 for(const i of ids){const o=out[i];console.log(i.padEnd(16),String(Math.round(100*o.w/o.n)).padStart(3)+'%','harm',(o.h/o.n).toFixed(2),'wins/round',o.r.slice(1).map(x=>Math.round(100*x/o.n)).join(' '));}}
else{const m=[];let j=0;for(const i of ids)for(let q=0;q<+N;q++)if(j++%workerData.K===workerData.k){const x=Pl.playStyle({G,B,runToEnd:S.runToEnd},9000+q,V[i],level);const r=Array(9).fill(0);x.s.history.forEach(h=>r[h.round]+=h.result==='win');m.push([i,+x.won,x.harm,r]);}parentPort.postMessage(m);}
