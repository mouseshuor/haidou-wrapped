// Only accept badges tied to a member of a nickname-only Haidou report.
// No connections to WeGame, no credentials, no browser state and no estimates.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

export function stamp(t) {
  return new Date(t+8*3600000).toISOString().slice(0,16).replace('T',' ')
}
export function reportIndex(file) {
  const text=fs.readFileSync(file,'utf8')
  function read(id) {
    const prefix='<script type="application/json" id="'+id+'">'
    const pos=text.indexOf(prefix), end=text.indexOf('</script>',pos)
    if(pos<0 || end<pos) throw Error('请选择已筛选成员的年度版 HTML。')
    return JSON.parse(text.slice(pos+prefix.length,end))
  }
  const {profile,party,badges=[]}=read('source')
  const names=read('names').heroes
  if(!profile?.games?.length||!party?.roster?.length||party.roster[0]!==profile.player||profile.demo||party.demo) {
    throw Error('需要同一账号的真实个人与多人合并报告。')
  }
  const members=party.roster
  if(members.some(n=>!n||n.includes('#'))||members.length>11||new Set(members).size!==members.length) {
    throw Error('请先用 --members 导出无编号且昵称唯一的成员版。')
  }
  const byTime=new Map(party.games.map(g=>[g.t,g]))
  const year=Math.max(...profile.games.map(g=>Number(stamp(g.t).slice(0,4))))
  const matches=[]
  for(const g of profile.games){
    const time=stamp(g.t)
    if(!time.startsWith(String(year)))continue
    const group=byTime.get(g.t)
    const rows=group?.team||[{...g,i:0}]
    const owner=rows.find(p=>p.i===0)
    if(!owner||owner.h!==g.h||group&&group.w!==g.w)throw Error('个人和多人报告存在冲突。')
    const players=rows.map(p=>({
      i:p.i,h:p.h,hero:names[p.h],k:p.k,d:p.d,a:p.a,dmg:p.dmg
    }))
    if(players.some(p=>!members[p.i]||!p.hero)||new Set(players.map(p=>p.i)).size!==players.length) {
      throw Error('对局有未知或重复的成员。')
    }
    matches.push({t:g.t,time,sec:g.sec,w:g.w,players})
  }
  matches.sort((a,b)=>b.t-a.t)
  if(new Set(matches.map(m=>m.t)).size!==matches.length)throw Error('开局时间重复。')
  const original=badges.map(b=>{
    const member=b.member||members[0]
    return {member,time:stamp(b.t),hero:names[b.h],kda:[b.k,b.d,b.a].join('/'),badge:b.badge,source:['wegame','both'].includes(b.source)?b.source:'phone'}
  })
  return {year,members,matches,original}
}

export function parseRows(text) {
  const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/)
  const results=[]
  for(const [i,line] of lines.entries()){
    if(!line.trim()||line.trim().startsWith('//')||/^(开局时间|时间|time)[\t,，|]/i.test(line))continue
    const fields=line.split(/[\t,，|]/).map(value=>value.trim())
    const [time,hero,kda,mark,member]=fields
    const badge=({MVP:'win',SVP:'loss','胜方MVP':'win','败方MVP':'loss','无':'none','NONE':'none'})[mark?.replaceAll(' ','').toUpperCase()]
    if(![4,5].includes(fields.length)||!badge)results.push({line:i+1,error:'列数或标识不正确'})
    else results.push({time,hero,kda,badge,member,source:'wegame',line:i+1})
  }
  return results
}

function normalized(text) {
  return String(text||'').replace(/\s+/g,'').replaceAll('·','').toLowerCase()
}
export function verify(index,inputs){
  const approved=new Map(), problems=[], rejected=new Set()
  const candidateTimes=new Map()
  for(const game of index.matches)candidateTimes.set(game.time,candidateTimes.has(game.time)?null:game)
  const badgeOf=new Map()
  let duplicates=0, outside=0
  const others=new Set(index.outside||[])
  const aliases={'巨魔':'特朗德尔','小火龙':'斯莫德','寒冰':'艾希','卡牌':'崔斯特','剑姬':'菲奥娜','巨魔之王':'特朗德尔','流浪':'瑞兹'}
  const rows=[...index.original,...inputs]
  for(const r of rows){
    const reject=reason=>problems.push({batch:r.batch||0,row:r.line||0,reason})
    if(r.error){reject(r.error);continue}
    const rawTime=String(r.time||'').replace('T',' ').trim()
    const time=rawTime.length===11?index.year+'-'+rawTime:rawTime
    const game=candidateTimes.get(time)
    if(!game||!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(time)){
      reject('未找到唯一对应的开局时间');continue
    }
    if(!['win','loss','none'].includes(r.badge)||r.badge==='win'&&!game.w||r.badge==='loss'&&game.w){
      reject('勋章与我方胜负不一致，可能是对方玩家');continue
    }
    const hero=normalized(aliases[r.hero]||r.hero)
    const kda=normalized(r.kda)
    const name=r.member==='本人'?index.members[0]:r.member
    const found=game.players.filter(p=>normalized(p.hero)===hero&&[p.k,p.d,p.a].join('/')===kda&&(!name||index.members[p.i]===name))
    if(!found.length&&!name&&others.has([time,aliases[r.hero]||r.hero,kda,r.badge].join('|'))){
      outside++
      continue
    }
    if(found.length!==1){reject('英雄、击杀死亡助攻或成员不匹配');continue}
    const p=found[0]
    const key=game.t+'-'+p.i
    const prior=approved.get(key)
    if(prior){
      if(prior.badge!==r.badge){rejected.add(key);reject('同一成员的同场标识冲突');continue}
      if(prior.source!==r.source)prior.source='both'
      duplicates++
      continue
    }
    if(r.badge!=='none'){
      const other=badgeOf.get(game.t)
      if(other&&other!==key){
        rejected.add(key);rejected.add(other);reject('同场同队有多个获评人，待复核');continue
      }
      badgeOf.set(game.t,key)
    }
    approved.set(key,{t:game.t,h:p.h,k:p.k,d:p.d,a:p.a,w:game.w,badge:r.badge,member:index.members[p.i],source:r.source})
  }
  for(const key of rejected)approved.delete(key)
  return {badges:[...approved.values()].sort((a,b)=>b.t-a.t),problems,duplicates,outside}
}

export function loadBatches(root) {
  const index=JSON.parse(fs.readFileSync(path.join(root,'数据','对局索引.json'),'utf8'))
  const nonRoster=path.join(root,'数据','队外校验.json')
  if(fs.existsSync(nonRoster)&&fs.lstatSync(nonRoster).isFile()){
    index.outside=JSON.parse(fs.readFileSync(nonRoster,'utf8'))
  }
  const verifiedFile=path.join(root,'数据','WeGame对局勋章.json')
  if(fs.existsSync(verifiedFile)&&fs.lstatSync(verifiedFile).isFile()){
    const actual=JSON.parse(fs.readFileSync(verifiedFile,'utf8'))
    const byTime=new Map(index.matches.map(g=>[g.t,g]))
    if(new Set(actual.map(b=>b.t)).size!==actual.length)throw Error('WeGame 对局重复')
    const verified=[]
    for(const row of actual){
      const g=byTime.get(row.t)
      const p=g?.players.find(p=>p.i===0)
      const winner=g?.players.find(p=>index.members[p.i]===row.recipient)
      if(!p||row.w!==g.w||!['h','k','d','a'].every(k=>row[k]===p[k])||row.recipient!==null&&!winner)
        throw Error('WeGame 记录和原始战绩不匹配')
      for(const seat of g.players)verified.push({member:index.members[seat.i],time:g.time,hero:seat.hero,
        kda:[seat.k,seat.d,seat.a].join('/'),badge:seat===winner?(g.w?'win':'loss'):'none',source:'wegame'})
    }
    const review=verify({...index,original:[]},verified)
    return {index,...review,batches:0,officialMatches:actual.length,mode:'wegame-results'}
  }
  const folder=path.join(root,'待核对')
  const files=fs.readdirSync(folder,{withFileTypes:true}).filter(f=>f.isFile()&&/\.(tsv|csv)$/i.test(f.name)).map(f=>f.name).sort()
  let bytes=0
  const rows=[]
  for(const [i,name] of files.entries()){
    const file=path.join(folder,name)
    bytes+=fs.lstatSync(file).size
    if(bytes>4000000)throw Error('输入超过 4 MB，请分批核对。')
    for(const r of parseRows(fs.readFileSync(file,'utf8')))rows.push({...r,batch:i+1})
  }
  return {index,...verify(index,rows),batches:files.length}
}
export function listRows(data,filters={}){
  const {index,badges}=data
  const matches=new Map(badges.map(b=>[b.t+'|'+b.member,b]))
  const result=[]
  for(const g of index.matches){
    if(filters.day&&!g.time.startsWith(filters.day))continue
    if(filters.sharedOnly&&g.players.length===1)continue
    for(const p of g.players){
      const member=index.members[p.i], b=matches.get(g.t+'|'+member)
      if(filters.member&&filters.member!==member&&!(filters.member==='本人'&&p.i===0))continue
      if(filters.hero&&filters.hero!==p.hero)continue
      if(filters.verifiedOnly&&!b)continue
      if(filters.source&&b?.source!==filters.source&&b?.source!=='both')continue
      const badge=b?({win:'MVP',loss:'SVP',none:'未获评'})[b.badge]:'未核对'
      result.push({time:g.time,member,hero:p.hero,kda:[p.k,p.d,p.a].join('/'),result:g.w?'胜':'负',badge,source:b?.source||null})
    }
  }
  return result
}
export function standings(data,filters={}){
  const all=listRows(data,{...filters,source:undefined,verifiedOnly:false})
  return data.index.members.map(name=>{
    const games=all.filter(g=>g.member===name)
    const known=games.filter(g=>g.source&&(!filters.source||g.source===filters.source||g.source==='both'))
    const n=known.length
    const win=known.filter(g=>g.badge==='MVP').length
    const loss=known.filter(g=>g.badge==='SVP').length
    return {member:name,games:games.length,verified:n,unverified:games.length-n,
      confirmedMVP:win||n===games.length?win:null,confirmedSVP:loss||n===games.length?loss:null,confirmedTotal:win+loss||n===games.length?win+loss:null,
      complete:n>0&&n===games.length}
  }).filter(r=>r.games)
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [action,root,file]=process.argv.slice(2)
  const save=(f,data)=>fs.writeFileSync(f,JSON.stringify(data,null,2)+'\n',{encoding:'utf8',flag:'wx'})
  if(action==='index'){
    const index=reportIndex(file)
    const checked=verify(index,[])
    if(checked.problems.length)throw Error('原始报告中已有勋章无法匹配，请先核实。')
    save(path.join(root,'数据','对局索引.json'),index)
    console.log('indexed',index.matches.length,'matches',index.members.length,'players')
  }else if(action==='export'){
    const data=loadBatches(root)
    console.log('核对',data.badges.length,'去重',data.duplicates,'名单外',data.outside,'待确认',data.problems.length)
    if(data.problems.length){console.error(data.problems.slice(0,25));process.exitCode=1}
    else save(file,data.badges)
  }else throw Error('Usage: node evidence.mjs index|export directory file')
}
