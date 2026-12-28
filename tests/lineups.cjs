const assert=require('node:assert/strict')
const query=require('../web/records.js')
const yearModel=require('../source/annual/model.js')
const names=require('../source/names.json')
const {catalog,db:demo}=require('./catalog.cjs')
const [first,second,,fourth,fifth]=catalog.roster
for(const selection of [[second,first],[first,second,fourth],[first,second,fourth,fifth]]){
  const n=demo.filter(selection,2026).length
  assert(n>1)
  assert.equal(query.select(catalog,selection).summary.players[0].games,n)
}
assert.equal(query.select(catalog,[first,second,first]).status,'invalid')
assert.equal(query.select(catalog,[first,'不在组里#999']).status,'unknown')
assert.equal(query.select(catalog,[first,second,fourth,fifth,catalog.roster[5]]).status,'missing')
const singleton={...catalog,combos:{'0-1':{games:1}}}
assert.equal(query.select(singleton,[first,second]).status,'one')

const verified=Object.values(catalog.combos).filter(q=>q.players).length
let permutations=0
for(const [set,summary]of Object.entries(catalog.combos)){
  if(!summary.players)continue
  const ids=set.split('-').map(i=>catalog.roster[+i])
  for(let turn=0;turn<ids.length;turn++){
    const selection=query.select(catalog,ids)
    assert.equal(selection.status,'ready')
    assert.deepEqual(query.savedReport(selection.summary),selection.summary)
    const story=yearModel(selection.summary,names)
    assert.equal(story.owner.name,query.nick(ids[0]))
    assert.equal(story.owner.n,summary.games)
    assert.equal(story.players.length,ids.length)
    assert.equal(story.awards.length,ids.length)
    assert.equal(new Set(story.awards.map(a=>a.title)).size,ids.length)
    assert.equal(story.states[0].key,'cover')
    assert.equal(story.states.at(-1).key,'groupFinal')
    assert(!JSON.stringify(selection.summary).includes('#'))
    for(const p of story.players)assert.equal(p.w,summary.wins)
    ids.push(ids.shift())
    permutations++
  }
}
const db=new query.Records()
const roster=['云#0001','山#0002','风#0003','雪#0004','雨#0005','星#0006']
const sample=(t,w=true)=>({t,sec:620,w,h:17,k:7,d:1,a:4,dmg:20000,taken:10000})
const start=Date.UTC(2026,3,21)
for(let i=0;i<6;i++){
  const games=[sample(start,i!==5),sample(start+2220000,i!==2)]
  db.read({name:roster[i],games})
}
assert.equal(query.query(db,roster.slice(0,5),2026).summary.players[0].games,1)
assert.equal(query.query(db,roster.slice(0,2),2026).summary.players[0].games,2)
assert.equal(query.query(db,[roster[0],roster[5],roster[2]],2026).status,'missing')
assert.equal(query.query(db,[roster[0],'山#2222'],2026).status,'unknown')
assert.equal(query.query(db,[roster[0]],2025).status,'missing')
const pages=new query.Records()
const fixture={kind:'squad',games:[{...sample(start),team:[{...sample(start),i:0},{...sample(start),i:1}],vs:[2]}],roster}
pages.read(fixture);pages.read(fixture)
assert.equal(pages.filter(['云＃0001','山#0002'],2026).length,1)
assert.equal(pages.filter([roster[0],roster[2]],2026).length,0)
assert.throws(()=>db.read({name:roster[0],games:[sample(start,false)]}))
assert.throws(()=>db.read({demo:true,games:[sample(start)]}))
assert.throws(()=>query.readFileText('<script>throw new Error("never execute")</script>'))
const old=sample(Date.UTC(2025,11,31,16))
assert.equal(query.yearOf(old.t),2026)
const signed=new query.Records()
signed.put(roster[0],{...old,gameId:'A',teamId:100},old)
assert.throws(()=>signed.put(roster[1],{...old,gameId:'B',teamId:100},old))
console.log('PASS',verified,'fictional summaries,',permutations,'viewpoints, independent five-member, opponents, duplicates, ambiguous timestamps, ID and year handling')
