const GuestSeason=(()=>{
  const H=typeof module==='undefined'?Haidou:require('../web/records.js')
  const C=typeof module==='undefined'?Connections:require('../web/connections.js')
  const validId=id=>H.valid(id)&&/^\d{1,12}$/.test(H.fold(id).split('#')[1])
  function accept(payload,id){
    const fail=()=>{throw Error('年报内容不完整。请核对来源页中的账号和场数。')}
    if(!validId(id)||payload?.state!=='result'||!Array.isArray(payload.rows)||!payload.rows.length||
       !Number.isSafeInteger(payload.year)||payload.year<2010||payload.year>2100||
       !Number.isInteger(payload.stated)||payload.stated>3000||payload.stated!==payload.rows.length+payload.errors||
       !Number.isSafeInteger(payload.errors)||payload.errors<0)fail()
    const seen=new Set(),games=[]
    let short=0
    for(const row of payload.rows){
      if(!Array.isArray(row)||row.length!==9)fail()
      const [t,sec,w,h,k,d,a,dmg,score]=row
      if(![t,sec,w,h,k,d,a,dmg].every(n=>Number.isSafeInteger(n)&&n>=0)||H.yearOf(t)!==payload.year||
        ![0,1].includes(w)||!h||h>10000||Math.max(k,d,a)>999||dmg>200000000||
        sec>43200||score!==null&&(!Number.isFinite(score)||score<0||score>100))fail()
      if(sec<180){short++;continue}
      if(seen.has(t))fail()
      seen.add(t)
      games.push({t,sec,w:w===1,h,k,d,a,dmg,score})
    }
    if(!games.length)throw Error('没有达到 3 分钟的海斗对局。')
    const frequent=[]
    for(const member of payload.frequent||[]){
      if(!Array.isArray(member))continue
      const [name,same,opponents,percent]=member
      if(typeof name!=='string'||name.length>64||!name||/[#<>\r\n]/.test(name)||
        !Number.isSafeInteger(same)||same<1||!Number.isSafeInteger(opponents)||opponents<0||
        same+opponents>payload.stated||percent!=null&&(!Number.isFinite(percent)||percent<0||percent>100))continue
      frequent.push({name,same,opponents,percent})
    }
    return {id:H.fold(id),year:payload.year,region:String(payload.region||'').slice(0,28),
      games,frequent,stated:payload.stated,short,errors:payload.errors,
      missing:Number.isSafeInteger(payload.missing)&&payload.missing>0?payload.missing:0}
  }
  function makeSession(accounts,ids){
    if(!ids.length||ids.length>10||new Set(ids.map(H.key)).size!==ids.length)throw Error('请选择 1 至 10 位不同的成员。')
    const records=ids.map(id=>accounts.get(H.key(id)))
    if(records.some(p=>!p)||records.some(p=>p.year!==records[0].year))throw Error('请先查询同一年的角色。')
    const db=new H.Records()
    const year=records[0].year
    // A same-minute collision between more than five people cannot represent
    // a single team. Keep each personal match but exclude that ambiguous pair.
    const counts=new Map()
    const slot=g=>[g.t,g.sec,+g.w].join('/')
    for(const person of records)for(const game of person.games){
      const id=slot(game)
      counts.set(id,(counts.get(id)||0)+1)
    }
    let ambiguous=0
    for(const person of records){
      for(const g of person.games){
        const isolate=counts.get(slot(g))>5
        if(isolate)ambiguous++
        db.put(person.id,g,g,undefined,isolate)
      }
    }
    const result=C.compare(db,ids,year)
    if(result.status!=='ready')throw Error('当前角色没有可比较的记录。')
    const report=result.summary
    const source=records[0]
    const addAttribution=summary=>{
      if(!summary)return null
      summary.origin='海斗实验室'
      summary.publicReport=true
      return summary
    }
    addAttribution(report)
    const stars=new Map()
    for(const game of source.games){
      const entry=stars.get(game.h)||{id:game.h,n:0,w:0}
      entry.n++
      entry.w+=Number(game.w)
      stars.set(game.h,entry)
    }
    report.favorites=[...stars.values()].sort((a,b)=>b.n-a.n||b.w-a.w||a.id-b.id).slice(0,5)
    const qualified=[...stars.values()].filter(row=>row.n>=10)
    report.signature=qualified.sort((a,b)=>b.w*a.n-a.w*b.n||b.n-a.n||a.id-b.id)[0]||report.favorites[0]
    report.winHero=[...stars.values()].sort((a,b)=>b.w-a.w||b.n-a.n||a.id-b.id)[0].id
    const popularMonth=report.season.months.indexOf(Math.max(...report.season.months))
    const monthGames=source.games.filter(g=>new Date(g.t+28800000).getUTCMonth()===popularMonth)
    report.monthHero=monthGames.reduce((best,g)=>g.dmg>best.dmg?g:best).h
    const record=source.games.reduce((best,entry)=>entry.dmg>best.dmg?entry:best)
    const date=new Date(record.t+28800000)
    if(record.dmg)report.damageDay={h:record.h,month:date.getUTCMonth()+1,day:date.getUTCDate(),
      damage:record.dmg,k:record.k,d:record.d,a:record.a}
    const pair=(a,b)=>addAttribution(H.query(db,[ids[a],ids[b]],year)?.summary)
    const lineup=ids.length>1&&ids.length<=5?addAttribution(H.query(db,ids,year)?.summary):null
    return {report,pair,lineup,source,ambiguous}
  }
  return {validId,accept,makeSession}
})()
if(typeof module!=='undefined')module.exports=GuestSeason
