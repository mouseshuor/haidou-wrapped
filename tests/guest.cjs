const test=require('node:test')
const assert=require('node:assert/strict')
const data=require('../guest/data.js'),start=require('../guest/query.js')
const model=require('../source/annual/group.js')
const names=require('../source/names.json')
const H=require('../web/records.js')
const Library=require('../guest/library.js')
const first='样例甲#12345',second='样例乙#03745',third='样例丙#02233'
const row=(num,w=1,h=4)=>[Date.UTC(2026,5,19,11,num*25),1024,w,h,13,5,7,45600,73.5]
const profile=(rows)=>({state:'result',year:2026,region:'大区',stated:rows.length,errors:0,missing:0,rows,frequent:[]})
test('Only one exact name and numeric code is needed',()=>{
  assert(data.validId(first))
  assert(data.validId('样例＃12345'))
  for(const value of ['空名字#','玩家','未填编号#TAG','#12345','中文#333#2222'])assert(!data.validId(value))
})
test('Real reported duration, no invented medals, one game counts, no common trio necessary',()=>{
  const people=new Map()
  const short=row(3);short[1]=178
  for(const [id,rows]of [[first,[row(0),row(1),row(2,0),short]],[second,[row(0,1,17),row(1,1,17)]],[third,[row(2,0,22),row(5)]]]){
    people.set(H.key(id),data.accept(profile(rows),id))
  }
  const {source,report,lineup,pair}=data.makeSession(people,[first,second,third])
  assert.equal(source.short,1)
  assert.equal(report.players[0].games,3)
  assert.equal(report.players[0].wins,2)
  assert.deepEqual(report.pairs.map(p=>p.games),[2,1,0])
  assert.deepEqual(report.pairs.map(p=>p.wins),[2,0,null])
  assert.equal(lineup,null)
  assert.equal(pair(0,2).players[0].games,1)
  assert.equal(pair(1,2),null)
  assert.equal(report.players[0].medals.known,0)
  assert(!JSON.stringify(report).includes('#'))
  const labels=model(report,names).states.map(x=>x.key)
  assert(!labels.includes('groupMedals')&&!labels.includes('medalTotal'))
  assert(labels.includes('groupBest'))
  assert.equal(report.season.longest,2)
  assert.equal(report.damageDay.damage,45600)
})
test('An explicit lookup sends the form once even when the callback is delayed',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const sent=[],done=[]
  const session=start(m=>sent.push(m),(v,msg)=>done.push({v,msg}),()=>{})
  assert(session.start(first))
  assert(!session.start(second))
  function step(state){
    t.mock.timers.tick(1500)
    const event=sent.filter(v=>v.cmd==='read').at(-1)
    assert.equal(event.params.id,first)
    if(state)session.receive({event:'reply',request:event.request,value:{state}})
    return event.params.op
  }
  assert.equal(step('form'),'ready')
  assert.equal(step('filled'),'fill')
  assert.equal(step(null),'submit')
  t.mock.timers.tick(11000)
  assert.equal(step('reading'),'progress')
  assert.equal(step('result'),'progress')
  assert.equal(done.length,1)
  assert.equal(sent.filter(m=>m.params?.op==='submit').length,1)
  assert(!JSON.stringify(sent).includes(second))
})
test('Reject malformed data instead of assigning an arbitrary win or champion',()=>{
  assert.throws(()=>data.accept({...profile([row(0)]),stated:2},first))
  assert.throws(()=>data.accept(profile([row(0),row(0)]),first))
  assert.throws(()=>data.accept(profile([row(0,3)]),first))
  assert.throws(()=>data.accept(profile([row(0,0,0)]),first))
})
test('Stop on rate, privacy or mismatched identity without retries',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  for(const state of ['rate','private','mismatch','provider']){
    const sent=[],done=[]
    const task=start(m=>sent.push(m),(v,msg)=>done.push({v,msg}),()=>{})
    task.start(first)
    t.mock.timers.tick(500)
    const request=sent.at(-1).request
    task.receive({event:'reply',request,value:{state}})
    t.mock.timers.tick(10000)
    assert.equal(done.length,1)
    assert.equal(done[0].v,null)
    assert.equal(sent.at(-1).cmd,'hide')
    assert(!sent.some(m=>m.params?.op==='submit'))
  }
})

test('Six per batch, ten on device and no retries just for restarting',()=>{
  const memory=new Map()
  const disk={
    getItem:k=>memory.get(k),
    setItem:(k,v)=>memory.set(k,v),
    removeItem:k=>memory.delete(k)
  }
  const ids=Array.from({length:11},(_,i)=>'测试角色'+i+'#'+(10000+i))
  const initial=Library.create(disk)
  assert.deepEqual(Library.parse(first+'，'+second+'\n'+first),[first,second])
  assert.throws(()=>initial.plan(ids.slice(0,7)))
  initial.plan(ids.slice(0,6))
  for(const [i,id] of ids.slice(0,4).entries())initial.commit(id,profile([row(0),row(i+1)]))
  const restarted=Library.create(disk)
  assert.equal(restarted.accounts.size,4)
  assert.deepEqual([...restarted.pending.values()],ids.slice(4,6))
  assert.deepEqual(restarted.plan(ids.slice(0,6)).queue,ids.slice(4,6))
  for(const id of ids.slice(4,6))restarted.commit(id,profile([row(0),row(5)]))
  restarted.plan(ids.slice(6,10),{includeSaved:true,keepOrder:true})
  for(const id of ids.slice(6,10))restarted.commit(id,profile([row(0),row(7)]))
  const all=Library.create(disk)
  assert.equal(all.selected[0],ids[0])
  assert.equal(all.accounts.size,10)
  assert.throws(()=>all.plan([ids[10]]))
  const session=data.makeSession(all.accounts,all.selected)
  assert.equal(session.report.pairs.length,45)
  assert.equal(session.lineup,null)
  assert.equal(session.ambiguous,10)
  assert.equal(session.report.players[0].games,2)
  assert.equal(session.report.pairs[0].games,0)
  all.remove(ids[0])
  assert(!memory.get(Library.storageKey).includes(ids[0]))
  assert.equal(Library.create(disk).accounts.size,9)
  all.remove()
  assert.equal(memory.size,0)
})

test('Interrupted page resumes only at the displayed checkpoint, without new form submissions',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const sent=[],outcomes=[]
  const task=start(msg=>sent.push(msg),(...args)=>outcomes.push(args),()=>{})
  task.start(first,5)
  const wait=(ms,state)=>{
    t.mock.timers.tick(ms)
    const request=sent.at(-1)
    assert.equal(request.cmd,'read')
    task.receive({event:'reply',request:request.request,value:state})
    return request.params
  }
  wait(400,{state:'reading',count:360,page:19})
  const interrupted={state:'paused',page:19,count:360,canResume:true}
  wait(1200,interrupted)
  for(const delay of [1700,5300,14100]){
    const params=wait(delay,interrupted)
    assert.deepEqual(params,{op:'resume',id:first,count:360,page:19})
  }
  assert.equal(wait(2000,interrupted).op,'progress')
  assert.equal(wait(2000,{...interrupted,canResume:false}).op,'progress')
  task.receive({event:'previous'})
  assert.equal(outcomes[0][2],true)
  assert.equal(sent.filter(m=>m.params?.op==='submit').length,0)
  assert.equal(sent.filter(m=>m.params?.op==='resume').length,3)
})

test('Unavailable storage is reported and never labelled as a successful write',()=>{
  const disk={getItem:()=>null,setItem(){throw Error('Quota exceeded')}}
  const account=Library.create(disk)
  account.plan([first])
  account.commit(first,profile([row(0)]))
  assert(account.warning.includes('未保存'))
  assert.equal(account.accounts.size,1)
})
