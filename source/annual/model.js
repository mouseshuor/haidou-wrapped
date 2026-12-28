/* Pure match analysis used by the offline reader, print edition and film. */
function yearModel(input, names, mask = false) {
  if(input.edition==='group'){
    const groupBuilder=typeof module==='undefined'?groupModel:require('./group.js')
    return groupBuilder(input,names,mask)
  }
  const honors = typeof module === 'undefined' ? yearHonor :
    Function(require('./engine.cjs')+';return yearHonor')()
  const {profile, party, publicData = []} = input
  const date = g => new Date(Number(g.t)+28800000).toISOString()
  const day = g => date(g).slice(0,10)
  const clock = g => date(g).slice(11,16)
  const cnDay = g => Number(day(g).slice(5,7))+' 月 '+Number(day(g).slice(-2))+' 日'
  const heroes = id => names.heroes[id] || '英雄 '+id
  const augName = id => names.augments[id]?.[0] || '海克斯 '+id
  const sum = (a,k) => a.reduce((s,v) => s+(Number(v[k])||0),0)
  const wins = a => a.filter(g => g.w).length
  const hours = a => sum(a,'sec')/3600
  const pct = (m,n) => n ? (100*m/n).toFixed(1)+'%' : '—'
  const largest = (a,key) => a.reduce((best,v) => !best || key(v)>key(best) ? v : best,null)
  const max = (a,k) => largest(a,v => v[k]??-1)
  const group = (a,key) => {
    const out=new Map()
    for(const item of a) {
      const k=key(item)
      if(!out.has(k))out.set(k,[])
      out.get(k).push(item)
    }
    return [...out].map(([id,items])=>({id,items,n:items.length,w:wins(items)}))
  }
  const rank = (a,key) => group(a,key).sort((a,b)=>b.n-a.n||b.w-a.w)
  const latest = max(profile?.games?.length?profile.games:party.games,'t')
  const year = Number(input.year || day(latest).slice(0,4))
  const thisYear = g => +day(g).slice(0,4)===year
  const basics = new Map((profile?.games||[]).filter(thisYear).map(g=>[g.t,g]))
  const teamMap = new Map((party?.games||[]).filter(thisYear).map(g=>[g.t,g]))
  const onlyParty = !basics.size
  const personKey = s=>String(s||'').toLowerCase()
  const ownerName = profile?.player||party?.roster[0]||'召唤师'
  const roster = party?.roster || [ownerName,...new Set([...basics.values()].flatMap(g=>g.mates||[]))]
  const publicById = new Map(publicData.map(f=>[personKey(f.name),f]))
  const confirmed = publicData.length>0
  const records = onlyParty ? [...teamMap.values()] : [...basics.values()]
  const played = records.sort((a,b)=>a.t-b.t).map(r=>{
    const teamGame=teamMap.get(r.t)
    const team=teamGame?.team||[]
    const mine=team.find(p=>p.i===0)||r
    const teammates=teamGame ? team.filter(p=>p.i>0) : (r.mates||[]).map(m=>({i:roster.indexOf(m)})).filter(q=>q.i>0)
    const ids=teammates.map(p=>p.i).filter(i=>!confirmed||publicById.has(personKey(roster[i])))
    return {...r,...mine,t:r.t,w:r.w,sec:r.sec,ids,team,high:teamGame?.max||{}}
  })
  if(!played.length)throw Error('当前年份没有可用记录。')
  const nickname=id=>String(roster[id]||'').split('#')[0]
  const evidenceKey=(t,name)=>String(t)+'|'+name
  const byMatch=new Map((input.badges||[]).map(b=>[evidenceKey(b.t,b.member||nickname(0)),b]))
  const evidenceFor=(g,p,id)=>{
    const b=byMatch.get(evidenceKey(g.t,nickname(id)))
    if(!b||!p||b.w!==g.w||!['h','k','d','a'].every(key=>p[key]===b[key]))return null
    return ['none',g.w?'win':'loss'].includes(b.badge)?b:null
  }
  for(const g of played){
    g.honors=honors(g)
    const evidence=evidenceFor(g,g,0)
    if(evidence) {
      g.mobile=evidence.badge
      g.badgeSource=evidence.source||'phone'
    }
  }
  const checked=played.filter(g=>g.mobile!==undefined)
  const owner={id:0,name:mask?'本人':ownerName.split('#')[0],all:played,alias:'本人',own:true}
  const candidates=roster.slice(1).map((name,i)=>{
    const id=i+1, visible=publicById.get(personKey(name))
    const all=played.filter(g=>g.ids.includes(id))
    const years=(visible?.games||[]).filter(thisYear).sort((a,b)=>a.t-b.t)
    return {id,raw:name,all,pub:years,publicStatus:visible?.status,own:false}
  }).filter(p=>confirmed ? publicById.has(personKey(p.raw)) : p.all.length>0)
  candidates.sort((a,b)=>b.all.length-a.all.length||wins(b.all)-wins(a.all))
  const friends=candidates.slice(0,10).map((f,i)=>{
    const alias=(confirmed?'好友 ':'队友 ')+String(i+1).padStart(2,'0')
    return {...f,name:mask?alias:f.raw.split('#')[0],alias}
  })
  const keep=new Set(friends.map(p=>p.id))
  for(const g of played)g.ids=g.ids.filter(id=>keep.has(id))
  const shared=played.filter(g=>g.ids.length)
  const side = (g,i) => g.team.find(p=>p.i===i)
  const players=[owner,...friends]
  for(const player of players) {
    const xs = player.own ? (shared.length?shared:played) : player.all
    const battleground = xs.map(g=>{
      const p=player.own ? g : side(g,player.id)
      if(!p||!p.h)return null
      // Nickname-only exports hide non-members. Keep the full five-seat team totals.
      const allies=g.board?.filter(row=>row[0]===g.board[0][0])
      const teamKills=allies?.length===5?sum(allies,1):sum(g.team,'k')
      const teamDamage=allies?.length===5?sum(allies,4):sum(g.team,'dmg')
      const evidence=evidenceFor(g,p,player.id)
      return {h:p.h,k:p.k,d:p.d,a:p.a,mobile:evidence?.badge,badgeSource:evidence?.source,dmg:p.dmg,taken:p.taken,penta:p.penta,aug:p.aug||[],honor:g.honors?.get(player.id),
        sec:g.sec,t:g.t,w:g.w,leadK:p.k>0&&p.k===g.high.k,leadDmg:p.dmg>0&&p.dmg===g.high.dmg,
        leadTank:p.taken>0&&p.taken===g.high.taken,finish:teamKills&&teamDamage?p.k/teamKills-p.dmg/teamDamage:0}
    }).filter(Boolean)
    const r=battleground
    const peak=key=>max(r,key)
    const hour=Math.max(.001,hours(r))
    const favs=rank(r,g=>g.h)
    const fav=favs[0]
    const eligible=r.filter(g=>g.honor)
    const mvp=eligible.filter(g=>g.honor.mvp).length
    const svp=eligible.filter(g=>g.honor.svp).length
    player.mvps=mvp
    player.svps=svp
    player.scored=eligible.length
    player.mvpRate=eligible.length?mvp/eligible.length:null
    player.mains=favs
    player.publicMains=rank(player.pub||[],g=>g.h)
    Object.assign(player,{r,n:player.all.length,w:wins(player.all),fav,days:group(player.all,day).length,peakDamage:peak('dmg'),peakTank:peak('taken'),
      peakK:peak('k'),peakA:peak('a'),kills:sum(r,'k'),deaths:sum(r,'d'),assists:sum(r,'a'),tank:sum(r,'taken'),
      penta:sum(r,'penta'),damage:sum(r,'dmg'),kpm:sum(r,'k')/hour/60,
      rateK:sum(r,'leadK')/Math.max(1,r.length),rateTank:sum(r,'leadTank')/Math.max(1,r.length),
      finishScore:r.filter(g=>g.finish>.1).length/(r.length+20),
      publicFav:rank(player.pub||[],g=>g.h)[0],publicHigh:max(player.pub||[],'dmg')})
  }
  const nuisance=[901,22,145,17]
  function summary(person,rows) {
    const evaluated=rows.filter(g=>g.honor)
    const good=evaluated.filter(g=>g.honor.mvp).length
    const bad=evaluated.filter(g=>g.honor.svp).length
    const kills=sum(rows,'k'),deaths=sum(rows,'d'),assists=sum(rows,'a')
    const verified=rows.filter(g=>g.mobile!==undefined)
    const confirmed=type=>verified.filter(g=>g.mobile===type).length
    const mobileLabel=type=>{
      if(!verified.length)return '—'
      if(verified.length===rows.length)return String(confirmed(type))
      return confirmed(type)?'≥'+confirmed(type):'—'
    }
    const count=confirmed('win')+confirmed('loss')
    const totalLabel=verified.length===rows.length&&rows.length?String(count):count?'≥'+count:'—'
    return {person,mobileGood:mobileLabel('win'),mobileBad:mobileLabel('loss'),totalLabel,
      checked:verified.length,confirmedGood:confirmed('win'),confirmedBad:confirmed('loss'),
      n:rows.length,w:wins(rows),loss:rows.length-wins(rows),winRate:pct(wins(rows),rows.length),
      kda:rows.length?((kills+assists)/Math.max(1,deaths)).toFixed(2):'—',good,bad,crowned:good+bad,scored:evaluated.length,
      rate:pct(good+bad,evaluated.length)}
  }
  const table=players.filter(p=>p.r.length).map(p=>summary(p,p.r)).sort((a,b)=>b.n-a.n)
  const medalSource=checked.every(g=>g.badgeSource==='wegame')&&checked.length?'WeGame':'实测'
  const medals={
    source:medalSource,
    personalWins:checked.filter(g=>g.mobile==='win').length,
    personalLosses:checked.filter(g=>g.mobile==='loss').length,
    personal:checked.filter(g=>g.mobile==='win'||g.mobile==='loss').length,
    checked:checked.length,
    win:sum(table,'confirmedGood'),loss:sum(table,'confirmedBad'),
    total:sum(table,'confirmedGood')+sum(table,'confirmedBad'),
    complete:table.every(row=>row.n===row.checked)
  }
  const awardedHeroes=rank(checked.filter(g=>g.mobile==='win'||g.mobile==='loss'),g=>g.h)
  const favoriteArtwork=awardedHeroes.find(v=>v.n===awardedHeroes[0]?.n&&v.id===412)||awardedHeroes[0]
  const ownMedals=table.find(v=>v.person.own)
  medals.ownGood=ownMedals?.confirmedGood||0
  medals.ownBad=ownMedals?.confirmedBad||0
  medals.own=medals.ownGood+medals.ownBad
  const medalRows=table.slice().sort((a,b)=>(b.confirmedGood+b.confirmedBad)-(a.confirmedGood+a.confirmedBad)||b.n-a.n)
  const medalAt=(g,p)=>p.r.find(row=>row.t===g.t)?.mobile
  const niche=table.map(({person})=>{
    const pick=person.r.filter(g=>nuisance.includes(g.h))
    return {...summary(person,pick),counts:nuisance.map(h=>pick.filter(g=>g.h===h).length),
      frequency:pick.length/person.r.length,percentage:pct(pick.length,person.r.length)}
  }).sort((a,b)=>b.frequency-a.frequency||b.n-a.n)
  const sea=table.map(({person})=>({
    person,
    total:person.mains.length,
    won:person.mains.filter(hero=>hero.w>0).length,
    once:person.mains.filter(hero=>hero.n===1).length
  })).sort((a,b)=>b.total-a.total||b.won-a.won||b.person.r.length-a.person.r.length)
  const mostWins=max(sea,'won')
  const widest=sea[0]
  const rankedName=v=>v.person.own?'你':v.person.name
  const leadNames=sea.filter(v=>v.total===widest.total).map(rankedName)
  const successNames=sea.filter(v=>v.won===mostWins.won).map(rankedName)
  const seaLeader=leadNames.length===1?rankedName(widest):leadNames.length===2?leadNames.join('和'):leadNames.length+' 人并列'
  const seaWinText=successNames.length===1
    ?rankedName(mostWins)+'用 '+mostWins.won+' 位英雄赢过，全队最多。'
    :successNames.length+' 人都用 '+mostWins.won+' 位英雄赢过，并列第一。'
  const mvpBoard=players.filter(p=>p.scored).sort((a,b)=>b.mvps-a.mvps||b.mvpRate-a.mvpRate||b.n-a.n)
  const featured=friends.find(f=>personKey(f.raw)===personKey(input.priority))||friends[1]||friends[0]
  const closest=friends[0]
  const byId=id=>players.find(p=>p.id===id)
  const dots=played.map(g=>({t:g.t,win:g.w,buddy:g.ids.length>0}))
  const span=Date.parse(day(played.at(-1)))-Date.parse(day(played[0]))
  const calendar=Array.from({length:Math.round(span/86400000)+1},(_,j)=>{
    const value=new Date(Date.parse(day(played[0]))+j*86400000).toISOString().slice(0,10)
    const games=played.filter(g=>day(g)===value)
    return {id:value,items:games,n:games.length,w:wins(games)}
  })
  const months=group(played,g=>day(g).slice(0,7))
  const active=calendar.filter(v=>v.n)
  const peakDay=max(active,'n')
  const gap=largest(active.slice(1).map((d,i)=>({before:active[i],after:d,days:(Date.parse(d.id)-Date.parse(active[i].id))/86400000})),g=>g.days)
  const popular=rank(played,g=>g.h)
  const first=played[0],last=played.at(-1)
  const augments=rank(played.flatMap(g=>(g.aug||[]).map(id=>({w:g.w,id}))),q=>q.id)
  const hourly=Array.from({length:24},(_,i)=>(shared.length?shared:played).filter(g=>Number(clock(g).slice(0,2))===i))
  const peakHour=hourly.indexOf(largest(hourly,a=>a.length))
  const chains=[]
  let segment=[]
  for(const g of played) {
    if(g.w)segment.push(g)
    else if(segment.length){chains.push(segment);segment=[]}
  }
  if(segment.length)chains.push(segment)
  const run=largest(chains,a=>a.length)||[]
  const runSeats=friends.map(p=>({player:p,cells:run.map(g=>g.ids.includes(p.id))})).filter(v=>v.cells.some(Boolean)).sort((a,b)=>b.cells.filter(Boolean).length-a.cells.filter(Boolean).length)
  const pentas=players.flatMap(p=>p.r.filter(g=>g.penta>0).map(g=>({...g,player:p}))).sort((a,b)=>a.t-b.t)
  const fireworks=largest(group(pentas,day),x=>sum(x.items,'penta'))
  const crossover = featured&&closest&&closest!==featured?featured.all.filter(g=>g.ids.includes(closest.id)):[]
  const peakPair=largest(active.map((d,i)=>{
    const next=active[i+1]
    if(!next||Date.parse(next.id)-Date.parse(d.id)!==86400000)return null
    return {a:d,b:next,n:d.n+next.n,rows:[...d.items,...next.items]}
  }).filter(Boolean),x=>x.n)
  const anchor=closest&&largest(months.map(month=>({m:month,c:month.items.filter(g=>g.ids.includes(closest.id)).length})).filter(v=>v.c===v.m.n),v=>v.c)
  const publicRows=friends.filter(f=>f.pub.length).sort((a,b)=>b.pub.length-a.pub.length)
  const awards=[]
  const eligible = players.filter(p=>p.r.length>0)
  const unclaimed=new Set(eligible)
  function prize(title,quote,p,h,points,tone) {
    if(!p||!unclaimed.has(p))return
    unclaimed.delete(p)
    awards.push({title,quote,p,h:h||p.fav?.id||p.r[0].h,points:Math.max(60,Math.min(100,Math.round(points))),tone})
  }
  const top=(pick,test=()=>true)=>largest([...unclaimed].filter(test),pick)
  if(eligible.length>1) {
    const wall=top(p=>p.peakTank?.taken||0)
    if(wall?.peakTank?.taken)prize('抗伤之王','别人躲技能，你替技能找落点。',wall,wall.peakTank.h,80+wall.peakTank.taken/10000,'blue')
    const finish=top(p=>p.finishScore,p=>p.n>=Math.min(20,Math.max(2,played.length/10)))
    if(finish?.finishScore>0)prize('K 头之王','队友打到丝血，你负责句号。',finish,finish.peakK.h,74+finish.finishScore*142,'gold')
    const pent=unclaimed.has(owner)&&owner.penta?owner:null
    if(pent?.penta)prize('五杀收藏家','四杀刚响，你已经在找最后一个。',pent,pent.r.filter(g=>g.penta).at(-1).h,83+pent.penta*3,'violet')
    const partner=top(p=>p.n,p=>!p.own)
    if(partner)prize('常驻搭子','别人点的是准备，你办的是月卡。',partner,partner.fav.id,78+partner.n/played.length*22,'green')
    const burst=top(p=>p.peakDamage?.dmg||0)
    if(burst?.peakDamage?.dmg)prize('输出天花板','对面刚出门，血条已经想回家。',burst,burst.peakDamage.h,79+burst.peakDamage.dmg/10000,'red')
    const pest=niche.find(x=>unclaimed.has(x.person)&&x.n>0)
    if(pest)prize('折磨大师',pest.counts[1]&&pest.counts[3]?'寒冰不让走，提莫不让站。':'别人打伤害，你专打对面心态。',pest.person,pest.counts[3]?17:nuisance[pest.counts.indexOf(Math.max(...pest.counts))],83+Math.min(14,pest.frequency*151),'ink')
    const sustain=top(p=>p.r.reduce((z,g)=>{
      const row=played.find(x=>x.t===g.t)
      const seat=row?.board?.find(b=>b[1]===g.k&&b[2]===g.d&&b[3]===g.a&&b[4]===g.dmg&&b[5]===g.taken)
      return z+(seat?Number(seat[7])+Number(seat[8]):0)
    },0)/Math.max(1,hours(p.r)*60))
    if(sustain&&sustain.r.some(g=>[350,16,37,117,40,267,147].includes(g.h))){
      const support=sustain.r.find(g=>g.h===350)||sustain.r.find(g=>[16,37,117,40,267,147].includes(g.h))
      prize('移动泉水','队友想回城，你把泉水搬来了。',sustain,support.h,83+Math.min(14,sustain.assists/sustain.n*.31),'berry')
    }
    const striker=top(p=>p.rateK,p=>p.n>=10)
    if(striker)prize('隐藏大腿','平时不吭声，结算一看又是你。',striker,striker.peakK.h,76+striker.rateK*40,'coral')
    const guide=top(p=>p.assists/Math.max(1,p.kills),p=>p.n>=3)
    if(guide)prize('助攻天使','人头你们拿，击杀播报记我一份。',guide,guide.fav.id,79+guide.assists/Math.max(1,guide.kills)*1.55,'mint')
    const shield=top(p=>p.rateTank,p=>p.n>=3)
    if(shield)prize('铁头先锋','还在商量怎么开，你已经进去了。',shield,shield.peakTank.h,77+shield.rateTank*26,'orange')
  }
  const available=title=>!awards.some(a=>a.title===title)
  for(const p of [...unclaimed]){
    const variety=p.mains.length
    const options=[
      [p.own&&p.penta>0,'五杀收藏家','四杀刚响，你已经在找最后一个。',p.r.find(g=>g.penta)?.h,83+p.penta*3,'violet'],
      [p.w===p.n&&p.n>0,'不败锦鲤','见好就收，战绩里只留下胜利。',p.fav.id,86+Math.min(11,p.n*2),'violet'],
      [p.assists>=2*p.kills,'助攻天使','每一次击杀背后，都有你的签名。',p.fav.id,76+Math.min(19,p.assists/p.n*.58),'mint'],
      [variety>=3,'多面手','换个英雄，下一局接着来。',p.fav.id,76+Math.min(20,variety*.45),'violet'],
      [p.fav.n>=2,'本命玩家','一看到'+heroes(p.fav.id)+'，手就放在了锁定键上。',p.fav.id,80+14*p.fav.n/p.r.length,'green'],
      [p.peakA.a>0,'团战搭子','你只管开，我跟得上。',p.peakA.h,78+Math.min(15,p.peakA.a/3),'blue'],
      [p.peakK.k>0,'收尾专家','团战散了，你还在追。',p.peakK.h,76+Math.min(18,p.peakK.k*.6),'coral'],
      [p.peakTank.taken>0,'开路先锋','跟紧了，我先去草里看看。',p.peakTank.h,80+Math.min(14,p.peakTank.taken/9000),'berry'],
      [p.peakDamage.dmg>0,'火力支援','技能转好了，再来一轮。',p.peakDamage.h,79+Math.min(15,p.peakDamage.dmg/8000),'red'],
      [true,'雪桥之友','有你在，就凑齐了。',p.fav.id,83,'gold'],
      [true,'峡谷来客','上线碰个面，雪桥走一趟。',p.fav.id,81,'mint'],
      [true,'临场搭档','这一趟，刚好和你同队。',p.fav.id,82,'blue']
    ]
    const pick=options.find(([fits,title])=>fits&&available(title))
    if(pick)prize(pick[1],pick[2],p,pick[3],pick[4],pick[5])
    else prize(heroes(p.fav.id)+'搭档','这局有你，下一局也见。',p,p.fav.id,83,'mint')
  }
  // Party ratings reward a player's distinctive contribution and reliability.
  // A non-participant has no score. Compare only complete, positive-duration rows.
  for (const award of awards) {
    const p=award.p
    const n=p.r.length
    const participation=p.r.reduce((a,g)=>a+g.k+g.a,0)/Math.max(1,hours(p.r)*60)
    const trust=1-Math.exp(-n/62)
    const reliability=(wins(p.r)+4)/(n+8)
    const community=Math.min(1,participation/2.5)*6+reliability*9
    const badge=award.points
    award.points=Math.round(Math.min(100,Math.max(61,57+(badge-80)*.97+trust*13+community)))
  }
  const ownPrize=awards.find(x=>x.p.own)
  const playmates=confirmed?'好友':'队友'
  const states=[]
  const add=(key,seconds,tone,h,extra={})=>states.push({key,seconds,tone,h,...extra})
  add('cover',5,'lilac',popular[0].id)
  add('dates',7,'paper',first.h)
  if(months.length>1)add('months',5,'ink',peakDay.items[0].h)
  if(shared.length)add('dots',5,'purple',closest?.fav?.id||popular[0].id)
  if(popular.length>=3)add('heroPick',7,'violet',popular[0].id)
  add('hours',7,'cream',hourly[peakHour][0].h)
  if(friends.length && closest.all.length) add('bonds',7,'ice',closest?.fav?.id||popular[0].id)
  if(crossover.length)add('together',6,'green',featured.fav?.id||popular[0].id)
  if(featured?.publicFav&&featured.fav)add('switch',6,'gold',featured.fav.id)
  if(publicRows.length)add('public',6,'sky',publicRows[0].publicHigh?.h)
  if(medals.personal)add('medalTotal',8,'violet',favoriteArtwork.id)
  else if(table.length>=2)add('teamStats',8,'purple',null)
  const favPlayers=players.filter(p=>p.fav)
  if(favPlayers.length>1){
    const seats=Math.ceil(favPlayers.length/6)
    for(let page=0;page<seats;page++){
      const size=Math.ceil(favPlayers.length/seats)
      const rows=favPlayers.slice(page*size,page*size+size)
      add('picks',7,page?'coral':'paper',rows[0].fav.id,{rows,page})
    }
  }
  if(niche.length>1 && niche.some(v=>v.n))add('nuisance',8,'cream',17)
  if(sea.length>1)add('heroSea',8,'wood',widest.person.fav.id)
  if(run.length>1)add('run',8,'blue',run.at(-1).h)
  if(augments.length)add('augments',6,'wood',popular[0].id)
  if(peakPair)add('pair',6,'pink',peakPair.b.items.at(-1).h)
  if(fireworks)add('pentas',7,'red',fireworks.items.at(-1).h)
  if(max(played,'dmg')?.dmg)add('peak',7,'orange',max(played,'dmg').h)
  if(awards.length>1)add('party',3,'violet',null)
  awards.forEach((award,idx)=>add('award',4,award.tone,award.h,{award,idx}))
  if(awards.length>1)add('results',8,'ink',null)
  add('finale',8,'lilac',popular[0].id)
  let length=0
  for(const state of states){state.start=length;length+=state.seconds}
  return {states,length,year,mvpBoard,table,niche,nuisance,medals,medalRows,medalAt,checked,sea,seaLeader,seaWinText,mostWins,players,friends,owner,featured,closest,confirmed,playmates,shared,played,first,last,days:active,calendar,
    gap,anchor,months,peakDay,peakPair,publicRows,crossover,hourly,peakHour,run,runSeats,pentas,fireworks,popular,augments,dots,
    awards,ownPrize,byId,heroes,augName,cnDay,day,clock,sum,group,wins,max,hours,pct,side,rank,mask}
}
if(typeof module!=='undefined')module.exports=yearModel
