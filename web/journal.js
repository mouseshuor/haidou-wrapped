// Local-only match index. Published presets contain aggregate counters and cannot be expanded.
const Journal=(()=>{
  const H=typeof module==='undefined'?Haidou:require('./records.js')
  const minute=t=>Math.floor(t/60000)
  const sameSeat=(a,b)=>['h','k','d','a'].every(k=>a[k]===b[k])
  function pack(db,roster=[...db.accounts.values()]){
    const map=new Map(roster.map((s,i)=>[H.key(s),i]))
    const matches=[]
    for(const g of db.matches.values()){
      const seats=[]
      for(const [id,p] of g.seats){
        if(!map.has(id))continue
        seats.push([map.get(id),p.h,p.k,p.d,p.a,p.dmg,p.taken,p.medal||''])
      }
      if(seats.length)matches.push([g.t,g.sec,g.w,seats])
    }
    return {format:'haidou-journal/1',roster,matches}
  }
  function unpack(raw){
    const db=new H.Records()
    if(raw?.format!=='haidou-journal/1'||!Array.isArray(raw.roster)||!raw.roster.length||
      raw.roster.length>100||!raw.roster.every(H.valid)||new Set(raw.roster.map(H.key)).size!==raw.roster.length||
      !Array.isArray(raw.matches)||raw.matches.length>50000)throw Error('本机战绩档案格式不正确。')
    for(const [t,sec,w,seats] of raw.matches){
      if(!Array.isArray(seats)||seats.length>5)throw Error('请检查对局中的同队人数。')
      for(const [i,h,k,d,a,dmg,taken,badge] of seats){
        if(!Number.isSafeInteger(i)||!raw.roster[i])throw Error('成员编号缺失。')
        const row={h,k,d,a,dmg,taken}
        db.put(raw.roster[i],{t,sec,w},row,badge?{...row,t,w,badge}:undefined)
      }
    }
    db.accounts=new Map(raw.roster.filter(v=>db.accounts.has(H.key(v))).map(v=>[H.key(v),v]))
    return db
  }

  function validMatch(g,allowed,allowUnspecified=false){
    if((g?.mode!=='海克斯大乱斗'&&!(allowUnspecified&&g?.mode==='未知'))||!Number.isSafeInteger(g.t)||g.t<1200000000000||g.t>4200000000000||
      typeof g.w!=='boolean'||!Number.isInteger(g.sec)||g.sec<180||g.sec>43200||
      !Array.isArray(g.seats)||!g.seats.length||g.seats.length>5)return false
    const names=new Set()
    let awards=0
    for(const p of g.seats){
      const id=H.key(p.id)
      if(!allowed.has(id)||!H.valid(p.id)||names.has(id)||!p.h||
        ![p.h,p.k,p.d,p.a].every(v=>Number.isSafeInteger(v)&&v>=0&&v<10000))return false
      if(!['',g.w?'win':'loss','none'].includes(p.badge))return false
      if(p.badge==='win'||p.badge==='loss')awards++
      names.add(id)
    }
    return awards<=1
  }
  function apply(db,g){
    // The site displays minutes. A matching account, hero, result and exact K/D/A
    // anchor the detail to the local millisecond record, even with rounded duration.
    const candidates=[]
    for(const row of db.matches.values()){
      if(minute(row.t)!==minute(g.t))continue
      if(g.seats.some(p=>row.seats.has(H.key(p.id))))candidates.push(row)
    }
    if(candidates.length>1)return null
    const existing=candidates[0]
    // Two unrelated games can have the same rounded minute and duration. An exact
    // member is required before merging with a previously indexed side.
    if(!existing&&db.matches.has([g.t,g.sec,Number(g.w)].join('/')))return null
    if(existing&&(existing.w!==g.w||Math.abs(existing.sec-g.sec)>65))return null
    const ref=existing||{t:g.t,sec:g.sec,w:g.w,seats:new Map()}
    const all=new Map(ref.seats)
    const newMarks=[]
    let newRows=0
    for(const p of g.seats){
      const key=H.key(p.id),old=ref.seats.get(key)
      if(old&&(!sameSeat(old,p)||old.medal&&p.badge&&old.medal!==p.badge))return null
      if(!old)newRows++
      if(!old?.medal&&p.badge)newMarks.push(p.badge)
      all.set(key,{...p,medal:old?.medal||p.badge})
    }
    if(all.size>5||[...all.values()].filter(p=>p.medal==='win'||p.medal==='loss').length>1)return null
    for(const p of g.seats){
      const old=ref.seats.get(H.key(p.id))
      const person=old||{h:p.h,k:p.k,d:p.d,a:p.a,dmg:p.dmg,taken:p.taken}
      db.put(p.id,ref,person,p.badge?{...person,w:ref.w,badge:p.badge}:undefined)
    }
    return {matches:existing?0:1,rows:newRows,known:newMarks.length,medals:newMarks.filter(m=>m!=='none').length}
  }
  function merge(base,archive){
    if(archive?.format!=='wegame-visible/1'||!Array.isArray(archive.roster)||!archive.roster.length||
       archive.roster.length>10||!archive.roster.every(H.valid)||!Array.isArray(archive.matches)||
       archive.matches.length>20000)throw Error('无法识别 WeGame 战绩。')
    const allowed=new Set(archive.roster.map(H.key))
    if(archive.id&&!allowed.has(H.key(archive.id)))throw Error('游戏 ID 与名单不匹配。')
    const db=base?unpack(pack(base)):new H.Records()
    const stats={matches:0,rows:0,known:0,medals:0,rejected:0}
    for(const game of archive.matches){
      const accepted=validMatch(game,allowed)&&(!archive.id||game.seats.some(p=>H.key(p.id)===H.key(archive.id)))
      const changes=accepted?apply(db,game):null
      if(!changes){stats.rejected++;continue}
      for(const key of Object.keys(changes))stats[key]+=changes[key]
    }
    return {db,stats}
  }
  function ingest(db,game,ids,subject,allowUnspecified=false){
    if(!validMatch(game,new Set(ids.map(H.key)),allowUnspecified)||!game.seats.some(p=>H.key(p.id)===H.key(subject)))return null
    return apply(db,game)
  }
  return {pack,unpack,merge,ingest}
})()
if(typeof module!=='undefined')module.exports=Journal
