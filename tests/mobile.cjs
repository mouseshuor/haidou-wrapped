const assert=require('node:assert/strict')
const H=require('../web/records.js')
const C=require('../web/connections.js')
const Journal=require('../web/journal.js')
const groupModel=require('../source/annual/group.js')
const names=require('../source/names.json')
const {catalog:preset,db:fixture}=require('./catalog.cjs')

const roster=Array.from({length:10},(_,i)=>'测试'+i+'#'+(1000+i))
const [alice,bob,carol,david]=roster
const db=new H.Records()
const start=Date.UTC(2026,3,21,14,0,28,154)
const row=(i,w=true)=>({t:start+i*1440000,sec:734,w,h:17,k:11,d:5,a:13,dmg:14178,taken:8421})
for(let i=0;i<33;i++){
  const g=row(i,i%3!==0)
  db.put(alice,g,g)
  db.put(bob,g,{...g,h:22})
}
db.put(carol,row(60),row(60))
db.put(alice,row(60),row(60))
db.put(david,row(64,false),row(64,false))
for(let i=4;i<10;i++)db.put(roster[i],row(70+i),row(70+i))
const record=C.compare(db,roster,2026).summary
assert.equal(record.pairs.length,45)
assert.equal(record.players.length,10)
assert.equal(new Set(record.players.map(p=>p.award.title)).size,10)
assert.deepEqual(record.season,{months:[0,0,0,34,0,0,0,0,0,0,0,0],hour:22,hourCount:4,longest:3})
assert.deepEqual(C.overview(record.pairs).best,{a:0,b:1,games:33,wins:22})
assert.equal(C.overview(record.pairs).ranked[0].games,1)
assert.equal(record.pairs.find(p=>p.a===0&&p.b===3).wins,null)
assert.equal(C.compare(db,[alice,carol],2026).summary.pairs[0].wins,1)
assert.equal(H.query(db,[alice,carol],2026).summary.players[0].main.w,1)
assert.equal(C.compare(db,[alice,bob,carol],2026).summary.together.games,0)
assert.equal(C.compare(db,[alice,bob,alice],2026).status,'invalid')
assert.equal(C.compare(db,roster,2025).status,'missing')
assert.equal(C.compare(db,[alice,'测试0#4321'],2026).status,'unknown')
assert(!JSON.stringify(record).includes('#'))
assert.deepEqual(C.restore(record),record)
const broken=structuredClone(record)
broken.pairs[1].wins=2
assert.throws(()=>C.restore(broken))
const privateSingle=H.query(db,[david],2026).summary
assert.deepEqual(privateSingle.players[0].medals,{known:0,mvp:0,svp:0})
const disjoint=C.compare(db,[bob,carol,david],2026).summary
assert(groupModel(disjoint,names).states.some(s=>s.key==='groupCompare'))
const pair=C.compare(preset,preset.roster.slice(0,2),2026).summary
const common=fixture.filter(preset.roster.slice(0,2),2026)
assert.equal(pair.pairs[0].games,common.length)
assert.equal(pair.pairs[0].wins,common.filter(g=>g.w).length)
assert.deepEqual(C.restore(pair),pair)

const battle=(source,winner,who=[alice,bob])=>({
  t:Math.floor(source.t/60000)*60000,w:source.w,mode:'海克斯大乱斗',sec:720,
  seats:who.map((id,i)=>({id,h:i?22:17,k:11,d:5,a:13,badge:id===winner?(source.w?'win':'loss'):'none'}))
})
const archive=(matches)=>({format:'wegame-visible/1',id:alice,roster,region:'测试区',matches})
const overlay=archive([battle(row(0,false),alice),battle(row(1),alice),battle(row(2),bob)])
const applied=Journal.merge(db,overlay)
assert.deepEqual(applied.stats,{matches:0,rows:0,known:6,medals:3,rejected:0})
assert.equal(db.matches.size,applied.db.matches.size)
assert.equal(H.query(db,[alice],2026).summary.players[0].medals.known,0)
assert.deepEqual(H.query(applied.db,[alice],2026).summary.players[0].medals,{known:3,mvp:1,svp:1})
assert.deepEqual(H.query(applied.db,[bob],2026).summary.players[0].medals,{known:3,mvp:1,svp:0})
assert.equal(Journal.merge(applied.db,overlay).stats.known,0)
assert.equal(Journal.merge(applied.db,archive([battle(row(1),bob)])).stats.rejected,1)
const wrong=battle(row(0,false),alice)
wrong.seats[0].k=28
assert.equal(Journal.merge(db,archive([wrong])).stats.rejected,1)
const outside=battle(row(3),alice)
outside.seats[0].id='其他人#0000'
assert.equal(Journal.merge(db,archive([outside])).stats.rejected,1)
const double=battle(row(4),alice)
double.seats[1].badge='win'
assert.equal(Journal.merge(db,archive([double])).stats.rejected,1)
const otherMode={...battle(row(7),alice),mode:'极地大乱斗'}
assert.equal(Journal.merge(db,archive([otherMode])).stats.rejected,1)
const unseen=Journal.merge(null,overlay)
assert.equal(unseen.db.matches.size,3)
assert.equal(unseen.db.accounts.size,2)
const sameMinute=archive([battle(row(2),carol,[carol,david])])
sameMinute.id=carol
assert.equal(Journal.merge(unseen.db,sameMinute).stats.rejected,1)
assert.equal(H.query(unseen.db,[alice],2026).summary.players[0].games,3)
console.log('PASS 1–10 players, pairwise records, rare/absent teams, medal merges, replay and privacy')
