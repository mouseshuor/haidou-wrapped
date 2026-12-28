// The comparison contains one personal total per member and one intersection per pair.
// A five-player lineup and a five-person comparison are deliberately different queries.
const Connections=(()=>{
  const H=typeof module==='undefined'?Haidou:require('./records.js')
  const stats=typeof module==='undefined'?PairStats:require('../source/annual/pair-stats.js')
  function season(db,id,year){
    if(!(db instanceof H.Records))return
    const games=db.filter([id],year).sort((a,b)=>a.t-b.t)
    if(!games.length)return
    const months=Array(12).fill(0),hours=Array(24).fill(0)
    let streak=0,longest=0
    for(const game of games){
      const time=new Date(game.t+28800000)
      months[time.getUTCMonth()]++
      hours[time.getUTCHours()]++
      streak=game.w?streak+1:0
      longest=Math.max(longest,streak)
    }
    return {months,hour:hours.indexOf(Math.max(...hours)),hourCount:Math.max(...hours),longest}
  }
  function line(source,ids,year){
    return source instanceof H.Records?H.query(source,ids,year):H.select(source,ids)
  }
  function counters(result){
    if(result?.status!=='ready')return {games:result?.status==='one'?1:0,wins:null}
    const first=result.summary.players[0]
    return {games:first.games,wins:first.wins}
  }
  function compare(source,ids,year){
    if(ids.length<1||ids.length>10||new Set(ids.map(H.key)).size!==ids.length)return {status:'invalid'}
    const players=[]
    for(const id of ids){
      const result=line(source,[id],year)
      if(result.status!=='ready')return {status:result.status,missing:id}
      const p=result.summary.players[0]
      delete p.award
      players.push(p)
    }
    const pairs=[]
    for(let a=0;a<ids.length;a++){
      for(let b=a+1;b<ids.length;b++){
        const result=line(source,[ids[a],ids[b]],year)
        pairs.push({a,b,...counters(result)})
      }
    }
    const summary={edition:'group',year,origin:'WeGame',scope:'circle',players,pairs}
    H.finishPlayers(players)
    const dates=season(source,ids[0],year)
    if(dates)summary.season=dates
    if(ids.length>=3&&ids.length<=5)summary.together=counters(line(source,ids,year))
    return {status:'ready',summary}
  }
  function restore(raw){
    if(raw.scope!=='circle'){
      const saved=H.savedReport(raw)
      if(raw.mixedModes===true)saved.mixedModes=true
      return saved
    }
    const fail=()=>{throw Error('这份搭档回顾中的成员或场次有误。')}
    const num=(v,max=20000)=>{
      if(!Number.isSafeInteger(v)||v<0||v>max)fail()
      return v
    }
    if(!Array.isArray(raw.players)||raw.players.length<1||raw.players.length>10)fail()
    const players=raw.players.map(p=>{
      const solo=H.savedReport({...raw,scope:'personal',players:[p]}).players[0]
      delete solo.award
      return solo
    })
    const n=players.length
    if(!Array.isArray(raw.pairs)||raw.pairs.length!==n*(n-1)/2)fail()
    const validate=(p,members)=>{
      const games=num(p.games,Math.min(...members.map(v=>v.games)))
      const wins=p.wins===null?null:num(p.wins,games)
      if((games>1&&wins===null)||(!games&&wins!==null))fail()
      if(wins!=null&&members.some(v=>wins>v.wins||games-wins>v.games-v.wins))fail()
      return {games,wins}
    }
    const seen=new Set()
    const pairs=raw.pairs.map(p=>{
      const a=num(p.a,n-1),b=num(p.b,n-1)
      if(a>=b||seen.has(a+'-'+b))fail()
      seen.add(a+'-'+b)
      return {a,b,...validate(p,[players[a],players[b]])}
    })
    H.finishPlayers(players)
    const data={edition:'group',year:num(raw.year,2100),origin:raw.origin==='WeGame'?'WeGame':'战绩档案',scope:'circle',players,pairs}
    if(raw.mixedModes===true)data.mixedModes=true
    if(raw.together&&n>=3&&n<=5)data.together=validate(raw.together,players)
    if(raw.season){
      const x=raw.season
      if(!Array.isArray(x.months)||x.months.length!==12)fail()
      const months=x.months.map(v=>num(v))
      if(months.reduce((a,b)=>a+b,0)!==players[0].games)fail()
      data.season={months,hour:num(x.hour,23),hourCount:num(x.hourCount,players[0].games),longest:num(x.longest,players[0].wins)}
    }
    return data
  }
  return {...stats,compare,restore,line}
})()
if(typeof module!=='undefined')module.exports=Connections
