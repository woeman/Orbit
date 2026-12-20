'use strict';
// Reproduce a browser Export, including setup edits and both sides' issued orders.
const fs=require('node:fs'),L=require('../sim.js');
try {
 const file=process.argv[2];if(!file)throw Error('Usage: node tests/replay.cjs exported-battle.json');
 const r=JSON.parse(fs.readFileSync(file,'utf8'));
 if(r.version!==L.VERSION)throw Error('Replay version does not match this engine.');
 const b=new L.Battle({...r.config,enemyAssist:false});
 for(const s of r.staging||[]){const v=b.stage(s.slot,s.lon,s.lat,s.deck,s.order);if(!v.ok)throw Error(v.reason);}
 b.start();const target=r.summary?.tick??1800;
 while(b.tick<=target){
  for(const c of (r.commands||[]).filter(c=>c.issued===b.tick)){
   const unit=b.units.find(u=>u.id===c.id);if(!unit)throw Error('Unknown command hull.');
   b.pause();const v=b.queue(unit.slot,c.order,c.deck,c.team);if(!v.ok)throw Error(v.reason);b.resume();
  }
  if(b.tick===target||b.result)break;
  if(!b.step())throw Error('Replay stopped early.');
 }
 const result=b.summary();console.log(JSON.stringify(result,null,2));
 if(r.summary?.hash&&result.hash!==r.summary.hash)throw Error(`Hash mismatch: expected ${r.summary.hash}, got ${result.hash}`);
 console.log('Replay hash verified.');
} catch(e){console.error(e.message);process.exitCode=1;}
