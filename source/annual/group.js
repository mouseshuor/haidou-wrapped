// A group edition is built only from aggregate counters. No synthetic matches.
function groupModel(input, names, mask=false) {
  const people=input.players
  const mixedModes=input.mixedModes===true
  if(!people?.length)throw Error('没有选中成员。')
  const heroes=id=>names.heroes[id]||'未知英雄'
  const pct=(a,b)=>a==null||!b?'—':(a*100/b).toFixed(1)+'%'
  const max=(rows,key)=>rows.reduce((best,v)=>!best||v[key]>best[key]?v:best,null)
  const sum=(rows,key)=>rows.reduce((n,v)=>n+v[key],0)
  const players=people.map((v,id)=>({
    ...v,id,own:id===0,name:mask?(id?'好友 '+String(id).padStart(2,'0'):'本人'):v.name,
    n:v.games,w:v.wins,fav:v.main,mains:v.pool.map(h=>({id:h}))
  }))
  const [owner,...friends]=players
  const circle=input.scope==='circle'
  const pairs=input.pairs||[]
  const pairStats=typeof module==='undefined'?PairStats:require('./pair-stats.js')
  const highlights=pairStats.overview(pairs)
  const active=pairStats.overview(pairs.filter(pair=>pair.a===0||pair.b===0))
  const season=input.season
  const publicReport=input.publicReport===true
  const favorites=input.favorites||[]
  const damageDay=input.damageDay
  const signature=input.signature||favorites[0]
  function medalLabel(n,known,total) {
    if(!known)return '—'
    return known===total?String(n):n?'≥'+n:'待补'
  }
  function summary(person,n,w,kda,values){
    const {known,mvp,svp}=values
    return {person,n,w,winRate:pct(w,n),loss:n-w,kda:kda==null?'—':Number(kda).toFixed(2),
      confirmedGood:mvp,confirmedBad:svp,checked:known,
      mobileGood:medalLabel(mvp,known,n),mobileBad:medalLabel(svp,known,n),
      totalLabel:medalLabel(mvp+svp,known,n)}
  }
  const table=players.map(v=>summary(v,v.games,v.wins,(v.kills+v.assists)/Math.max(v.deaths,1),v.medals))
    .sort((a,b)=>b.n-a.n)
  const medalRows=table.slice().sort((a,b)=>(b.confirmedGood+b.confirmedBad)-(a.confirmedGood+a.confirmedBad)||b.n-a.n)
  const medals={
    source:input.origin||'战绩档案',
    win:sum(table,'confirmedGood'),loss:sum(table,'confirmedBad'),
    checked:owner.medals.known,personalWins:owner.medals.mvp,personalLosses:owner.medals.svp,
    personal:owner.medals.mvp+owner.medals.svp
  }
  medals.total=medals.win+medals.loss
  const nuisance=[901,22,145,17]
  const niche=players.map(p=>{
    const f=p.four
    const n=f.counts.reduce((a,b)=>a+b,0)
    return {...summary(p,n,f.wins,f.kda,f),counts:f.counts,percentage:pct(n,p.n),frequency:n/p.n}
  }).sort((a,b)=>b.frequency-a.frequency||b.n-a.n)
  const sea=players.map(p=>({person:p,total:p.pool.length,won:p.winningHeroes}))
    .sort((a,b)=>b.total-a.total||b.won-a.won||b.person.n-a.person.n)
  const mostWins=max(sea,'won')
  const showNames=rows=>rows.length===1?(rows[0].person.own?'你':rows[0].person.name):rows.length+' 人并列'
  const seaLeader=showNames(sea.filter(s=>s.total===sea[0].total))
  const leaders=sea.filter(s=>s.won===mostWins.won)
  const seaWinText=leaders.length===1?showNames(leaders)+'用 '+mostWins.won+' 位英雄赢过，全队最多。':
    leaders.length+' 人都用 '+mostWins.won+' 位英雄赢过。'
  const contributions=players.map(p=>({p,n:p.assists})).sort((a,b)=>b.n-a.n)
  const awards=players.filter(p=>p.award).map(p=>({...p.award,p}))
  const states=[]
  function add(key,seconds,tone,h,extra={}){
    states.push({key,seconds,tone,h,...extra})
  }
  add('cover',5,'lilac',owner.main.id)
  add('groupWins',7,'ink',input.winHero||owner.main.id)
  if(season&&owner.games>=2)add('groupSeason',7,'ink',input.monthHero||owner.main.id)
  if(highlights.best){
    const winner=highlights.best
    add('groupBest',7,'green',players[winner.a].main.id,{pair:winner})
    const anchor=active.frequent||highlights.frequent
    if(anchor&&anchor!==winner)add('groupFriend',7,'blue',players[anchor.b].main.id,{pair:anchor})
    if(highlights.ranked.length>1)add('groupPairs',8,'paper',players[winner.b].main.id)
  }else if(circle&&friends.length)add('groupCompare',7,'ice',friends[0].main.id)
  if(!circle&&friends.length&&contributions[0].n)add('groupDuo',7,'ice',contributions[0].p.main.id)
  add('groupHeroes',7,'gold',owner.main.id)
  if(publicReport&&favorites.length>1)add('groupFavorites',7,'blue',signature.id)
  if(publicReport&&damageDay)add('groupDamage',7,'berry',damageDay.h)
  if(medals.personal)add('medalTotal',7,'violet',owner.award?.h||owner.main.id)
  if(friends.length){
    if(medalRows.some(row=>row.checked))add('groupMedals',8,'purple',medalRows[0].person.fav.id)
    const pages=Math.ceil(players.length/6)
    const size=Math.ceil(players.length/pages)
    for(let page=0;page<pages;page++){
      const rows=players.slice(size*page,size*(page+1))
      add('picks',7,page?'coral':'paper',rows[0].main.id,{page,rows})
    }
    if(niche.some(x=>x.n))add('nuisance',8,'cream',17)
    add('heroSea',8,'wood',sea[0].person.main.id)
  }
  if(awards.length>1)add('party',3,'violet',null)
  awards.forEach((award,idx)=>add('award',4,award.tone,award.h,{award,idx}))
  if(awards.length>=3)add('results',6,'ink',null)
  add('groupFinal',8,'lilac',owner.main.id)
  let length=0
  for(const s of states){s.start=length;length+=s.seconds}
  return {
    aggregate:true,mixedModes,year:input.year,players,owner,friends,confirmed:true,example:input.example===true,
    circle,pairs,highlights,active,season,together:input.together,publicReport,favorites,damageDay,signature,
    table,medalRows,medals,nuisance,niche,sea,seaLeader,seaWinText,mostWins,contributions,
    awards,ownPrize:awards.find(v=>v.p.own),states,length,heroes,pct,max,sum,
    spanText:input.example?(friends.length?'六人示例 · 模拟战绩':'单人示例 · 模拟战绩'):
      publicReport?(friends.length?'海斗实验室 · '+players.length+' 人回顾':'海斗实验室 · 年度海斗') :mixedModes?'含 WeGame 未标明类型的对局':circle?(friends.length?'你的年度战绩 · '+highlights.played+' 对搭档':'你的年度战绩'):input.scope==='personal'?'个人战绩汇总':input.scope==='group'?'与预设好友同队的记录':players.length+' 人全部同队的记录',
    played:{length:owner.n,wins:owner.w},shared:{length:0},
    wins:aggregate=>aggregate.wins
  }
}
if(typeof module!=='undefined')module.exports=groupModel
