'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),ctx={module:{exports:{}}};
new Function('module', fs.readFileSync(path.join(root,'standalone.html'),'utf8').match(/<script id="simulation">([\s\S]*?)<\/script>/)[1])(ctx.module);
const L=ctx.module.exports,forms=Object.keys(L.FORMATIONS),seeds=process.argv[2]==='long'?[42,3735928559]:[0,42,2240,65537,104729,20261221,3735928559,4294967295];
const diagnostics=process.argv[2]==='diagnostics';
const conditions=diagnostics?[]:process.argv[2]?[process.argv[2]]:Object.keys(L.CONDITIONS),rows=[];
function run(config,policy=false){const b=new L.Battle(config);b.start();let opening;
  while(!b.result){
    if(policy&&[200,440].includes(b.tick)){
      b.pause();
      for(let team=0;team<2;team++){
        const own=b.units.filter(u=>u.team===team&&u.alive&&u.type!=='relay'&&!u.queue);
        const u=own.find(u=>!b.knowledge(u).some(x=>x.current))||own[0];
        if(u){const seen=b.knowledge(u).find(x=>x.current);b.queue(u.slot,'hunt',seen?seen.deck:u.deck,team);}
      }
      b.resume();
    }
    if(!b.step())throw Error('Unexpected pause');if(b.tick===200)opening=b.summary();
  }
  return {...b.summary(),opening10:opening||b.summary(),commands:b.commands};
}
for(const condition of conditions){let n=0;for(const seed of seeds)for(const formation of forms)for(const enemyFormation of forms){rows.push(run({seed,condition,formation,enemyFormation}));n++;if(n%36===0)console.log(condition,n,'completed');}console.log(condition,n,'completed');}
const name=conditions.length===1?'matrix-'+conditions[0]+'.json':'matrix-all.json';
if(!diagnostics)fs.writeFileSync(path.join(root,'review',name),JSON.stringify({version:L.VERSION,method:'Six stock unique hulls / 24 Flux per side. Automatic combat. Same scenario seed and sensors for both sides. Seed changes sensor multiplier, not random shots. Draw and stalemate are not victories.',seeds,conditions,rows},null,2));
if(diagnostics){
 const interventions=[];for(const seed of [42])for(const formation of forms)for(const enemyFormation of forms){const config={seed,formation,enemyFormation,condition:'clear'};interventions.push({config,automatic:run(config),limited:run({...config,mode:'limited',enemyAssist:false},true)});if(interventions.length%12===0)console.log('interventions',interventions.length);}
 fs.writeFileSync(path.join(root,'review','interventions.json'),JSON.stringify({method:'36 matched pairs. Identical policy and two orders for both sides. Not a human preference test.',rows:interventions},null,2));
 const ablations=[];for(const seed of [42,3735928559])for(const formation of forms){const config={seed,formation,enemyFormation:'layered'};for(const toggle of ['baseline','screening','inertia','occlusion','network'])ablations.push({toggle,...run({...config,...(toggle==='baseline'?{}:{[toggle]:false})})});}
 fs.writeFileSync(path.join(root,'review','interventions.json'),JSON.stringify({method:'36 matched pairs. Same simple local-information policy for BOTH sides at 10 and 22 seconds. This tests mechanical influence, not human enjoyment or optimal orders.',rows:interventions},null,2));
 fs.writeFileSync(path.join(root,'review','ablations.json'),JSON.stringify({method:'60 runs. Each feature disabled on BOTH sides. These diagnostic switches are not player-facing modes.',rows:ablations},null,2));
}
