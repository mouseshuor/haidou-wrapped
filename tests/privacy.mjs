import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import fixture from './catalog.cjs'
import examples from '../examples/season.cjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const data=fixture.catalog
for(const file of ['launcher/preset.json','role.json','shortcuts.json']){
  assert(!fs.existsSync(path.join(root,file)), 'No personal preset may be included in source')
}
const samples=examples.buildExamples()
for(const [name,expected] of [['solo',1],['squad',6]]){
  const sample=samples[name]
  assert(sample.example&&sample.origin==='模拟数据')
  assert.equal(sample.players.length,expected)
  assert.equal(sample.pairs.length,expected*(expected-1)/2)
  assert(!JSON.stringify(sample).includes('#'))
  for(const [offset,p] of sample.players.entries())assert.equal(p.name,'玩家 '+String.fromCharCode(65+offset))
}
for(const target of ['android','windows','edge']){
  const filename=path.join(root,'outputs/guest',target,'index.html')
  if(!fs.existsSync(filename))continue
  const html=fs.readFileSync(filename,'utf8')
  const boot=JSON.parse(html.split('<script id="bootstrap" type="application/json">')[1].split('</script>')[0])
  assert.deepEqual(boot.roster,[])
  assert.deepEqual(Object.keys(boot).sort(),['artNames','examples','icons','names','platform','roster'])
  assert.deepEqual(boot.examples,samples)
  assert.equal(boot.platform,target)
}
const exactFields=(obj,keys)=>assert.deepEqual(Object.keys(obj).sort(),keys.split(' ').sort())
const number=(value,limit=1000000000)=>assert(Number.isInteger(value)&&value>=0&&value<=limit)
exactFields(data,'version year groupOnly roster combos')
assert.equal(data.version,2)
number(data.year,2100)
assert.equal(data.groupOnly,true)
assert(data.roster.length>=2&&data.roster.length<=10)
assert.equal(new Set(data.roster.map(s=>s.toLowerCase())).size,data.roster.length)
assert(data.roster.every(id=>/^[^#<>\r\n]{1,64}#[^#\s<>]{1,16}$/u.test(id)))
for(const [code,d] of Object.entries(data.combos)){
  assert(/^[0-9](-[0-9]){0,4}$/.test(code)&&code.split('-').every(i=>Number(i)< data.roster.length))
  const indices=code.split('-')
  assert.deepEqual(indices,[...new Set(indices)].sort())
  number(d.games,10000)
  assert(d.games>0)
  if(d.games===1){exactFields(d,'games');continue}
  exactFields(d,'games wins days minutes players')
  number(d.wins,d.games);number(d.days,366);number(d.minutes,600000)
  assert.equal(d.players.length,indices.length)
  for(const p of d.players){
    exactFields(p,'kills deaths assists damage taken pool winningHeroes main medals four')
    for(const k of ['kills','deaths','assists','damage','taken'])number(p[k])
    assert(Array.isArray(p.pool)&&p.pool.length>0&&p.pool.length<=d.games)
    assert.deepEqual(p.pool,[...new Set(p.pool)].sort((a,b)=>a-b))
    p.pool.forEach(h=>number(h,10000));number(p.winningHeroes,p.pool.length)
    exactFields(p.main,'id n w')
    assert(p.pool.includes(p.main.id))
    number(p.main.n,d.games)
    if(p.main.n===1)assert.equal(p.main.w,null)
    else number(p.main.w,p.main.n)
    exactFields(p.medals,'known mvp svp')
    exactFields(p.four,'counts wins kda known mvp svp')
    assert.equal(p.four.counts.length,4)
    p.four.counts.forEach(n=>number(n,d.games))
    const count=p.four.counts.reduce((n,v)=>n+v,0)
    assert(count<=d.games)
    if(count>1){
      number(p.four.wins,count);assert(Number.isFinite(p.four.kda)&&p.four.kda>=0)
    }else{
      assert.equal(p.four.kda,null);assert.equal(p.four.wins,null);assert.equal(p.four.known,0)
    }
    for(const [row,max] of [[p.medals,d.games],[p.four,count]]){
      number(row.known,max);number(row.mvp,row.known);number(row.svp,row.known)
      assert(row.mvp+row.svp<=row.known)
    }
  }
  assert(d.players.reduce((n,p)=>n+p.medals.mvp+p.medals.svp,0)<=d.games)
}
console.log('PASS: no saved IDs, only generated single-player and six-player examples')
