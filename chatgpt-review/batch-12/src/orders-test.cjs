const fs=require('fs'),assert=require('node:assert/strict')
process.chdir(require('path').resolve(__dirname,'..'))
const {sortie,order,advance,scene,snapshot,simulate}=new Function(['graphics','game','combat','scene'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')+';return {sortie,order,advance,scene,snapshot,simulate}')()
function shipPositions(S){return S.ships.map(o=>[o.pos,o.mat,o.time])}
{
  for(let seed=9;seed<65;seed++){
    let kit={wings:!!(seed&1),veil:!!(seed&2),deadline:[17,20,23][seed%3],refit:['relay','none','plate'][Math.floor(seed/3)%3]}
    let G=sortie(seed,kit)
    const act=key=>order(G,key),tick=n=>advance(G,n)
    assert(!G.playing);assert.equal(G.time,0)
    act('pause');tick(.66);assert(G.playing)
    let history=G.battle.frames.slice(0,7)
    act('echo:7');tick(.2);assert.equal(G.pings,1)
    assert.deepEqual(G.battle.frames.slice(0,7),history)
    assert(G.battle.frames[8][7].visible)
    act('unit:0');act('cloak');tick(.23);assert(snapshot(G,G.time)[0].cloaked)
    act('pause')
    let now=G.time,old=shipPositions(scene(G,1250,720))
    tick(3.4);assert.equal(G.time,now)
    assert.deepEqual(shipPositions(scene(G,1250,720)),old)
    let n=G.cells.findIndex(c=>c.l===3&&c.row===1&&c.col===2)
    act('unit:3');act('level:3');act('cell:'+n)
    assert.equal(G.orders.length,3)
    assert.equal(G.time,now)
    let prefix=G.battle.frames.slice(0,11)
    act('echo:5');act('echo:6');assert.equal(G.pings,0)
    assert.deepEqual(G.battle.frames.slice(0,11),prefix)
    act('pause');tick(2.8);assert(G.playing)
    act('unit:2');act('level:3');act('cell:'+(n-1));assert.equal(G.orders.length,5)
    tick(26);assert.equal(G.phase,'result')
    let actual=G.battle
    assert.deepEqual(simulate(G.initial,G.seed,G.orders,kit),actual)
    act('replay');tick(26);assert.equal(G.phase,'result');assert.equal(G.battle,actual)
    act('retry');assert(!G.battle);assert(!G.orders.length);assert.equal(G.seed,seed);assert.equal(G.kit,kit);assert.equal(G.pings,2)
  }
}
console.log('56 live encounters, pre-order history, time freeze, timed cloak, redirects, two scans and replay OK')


