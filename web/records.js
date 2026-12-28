/* Same-team queries, shared by the static page and the snapshot builder.
   All raw rows stay with the person who opened the file. */
const Haidou = (() => {
  const fold=s=>String(s||'').normalize('NFC').trim().replace(/＃/g,'#').replace(/\s*#\s*/g,'#')
  const key=s=>fold(s).toLowerCase()
  const nick=s=>fold(s).split('#')[0]
  const valid=s=>/^[^#\u0000-\u001f<>]{1,64}#[^#\s<>]{1,16}$/u.test(fold(s))
  const yearOf=t=>new Date(t+28800000).getUTCFullYear()
  const number=n=>Number.isFinite(n)&&n>=0?n:0
  const total=(rows,k)=>rows.reduce((n,p)=>n+number(p[k]),0)
  const countWin=rows=>rows.filter(r=>r.w===true).length
  const sequence=ids=>[...ids].sort((a,b)=>a-b).join('-')
  const four=[901,22,145,17]

  // Only allow fields used by the projection. Never append entire objects supplied by a file.
  function participant(p,ref,mark) {
    if (![p.h,p.k,p.d,p.a].every(n=>Number.isSafeInteger(n)&&n>=0)||p.h<1||p.h>10000) {
      throw Error('英雄编号或击杀、死亡、助攻字段不完整。')
    }
    const verified=mark&&mark.w===ref.w&&['h','k','d','a'].every(k=>mark[k]===p[k])&&
      ['none',ref.w?'win':'loss'].includes(mark.badge)
    return {h:p.h,k:p.k,d:p.d,a:p.a,dmg:number(p.dmg),taken:number(p.taken),
      medal:verified?mark.badge:undefined}
  }
  class Records {
    constructor(){
      this.accounts=new Map()
      this.matches=new Map()
      this.identities=new Map()
    }
    put(name,game,player,mark,isolate=false){
      const id=fold(name)
      if(!id||id.length>81||/[<>\u0000-\u001f]/.test(id)||/^匿名|^未知$/.test(id))return
      const {t,sec,w}=game
      if(!Number.isSafeInteger(t)||t<1200000000000||t>4200000000000||
         !Number.isInteger(sec)||sec<180||sec>43200||typeof w!=='boolean')return
      const k=key(id)
      const ref=game.gameId!=null?String(game.gameId):''
      const side=game.teamId==null?'':String(game.teamId)
      const slot=[t,sec,Number(w)].join('/')+(isolate?'/'+k:'')
      const tag=ref&&side?String(game.region||'')+'/'+ref+'/'+side:''
      let entry=this.matches.get(slot)
      if(!entry){
        entry={t,sec,w,tag,seats:new Map()}
        this.matches.set(slot,entry)
      }else if(entry.tag&&tag&&entry.tag!==tag){
        throw Error('两条战绩时间相同，但对局或队伍编号不同。请分开导入。')
      }
      if(tag)entry.tag=tag
      const identity=k+'|'+t
      if(this.identities.has(identity)&&this.identities.get(identity)!==slot)throw Error('同一成员的两份记录有冲突。')
      const record=participant(player,game,mark)
      const old=entry.seats.get(k)
      if(record.medal&&record.medal!=='none'&&[...entry.seats].some(([other,p])=>other!==k&&p.medal&&p.medal!=='none')){
        throw Error('同一队出现重复的获奖人，请先核对记录。')
      }
      if(old){
        if(['k','d','a','h','dmg','taken'].some(f=>old[f]!==record[f])||
           old.medal&&record.medal&&old.medal!==record.medal)throw Error('重复对局的数据不一致，请检查导入文件。')
        if(record.medal)old.medal=record.medal
        return
      }
      if(entry.seats.size>=5)throw Error('同队人数超出五人，请检查大区和账号。')
      this.identities.set(identity,slot)
      entry.seats.set(k,record)
      this.accounts.set(k,id)
    }
    read(data){
      if(!data||typeof data!=='object')throw Error('请输入海斗手记导出的文件。')
      if(data.demo||data.profile?.demo||data.party?.demo)throw Error('示例数据不能当作真实战绩导入。')
      const party=data.kind==='squad'?data:data.party||data.companion
      const profile=data.profile||(!data.kind&&data.games?data:null)
      const owner=profile?.player||profile?.name||party?.roster?.[0]
      if(!owner)throw Error('没有找到游戏 ID，请选原始个人或多人战绩。')
      if(party&&key(owner)!==key(party.roster?.[0]))throw Error('个人与开黑记录不属于同一账号。')
      const badges=new Map()
      for(const a of data.badges||[]){
        if(a.source&&a.source!=='wegame'&&a.source!=='both')continue
        badges.set(a.t+'|'+nick(a.member||owner),a)
      }
      if(profile?.games){
        if(!Array.isArray(profile.games)||profile.games.length>15000)throw Error('个人记录格式不正确。')
        for(const g of profile.games)this.put(owner,g,g,badges.get(g.t+'|'+nick(owner)))
      }
      if(party?.games){
        if(!Array.isArray(party.games)||party.games.length>15000||!Array.isArray(party.roster))throw Error('多人记录格式不正确。')
        const duplicates=new Set(),seen=new Set()
        for(const s of party.roster){
          if(seen.has(nick(s)))duplicates.add(nick(s))
          seen.add(nick(s))
        }
        for(const game of party.games)for(const seat of game.team||[]){
          const name=party.roster[seat.i]
          if(!name)continue
          const mark=duplicates.has(nick(name))?null:badges.get(game.t+'|'+nick(name))
          this.put(name,game,seat,mark)
        }
      }
      return fold(owner)
    }
    years(){
      return [...new Set([...this.matches.values()].map(g=>yearOf(g.t)))].sort((a,b)=>b-a)
    }
    filter(ids,year,groupOnly=false){
      const selected=ids.map(key)
      if(selected.length<1||selected.length>5||selected.length!==new Set(selected).size)throw Error('每组最多五人，不能重复选人。')
      return [...this.matches.values()].filter(g=>yearOf(g.t)===year&&
        (!groupOnly||g.seats.size>=2)&&selected.every(id=>g.seats.has(id)))
    }
  }
  function readFileText(text){
    const src=text.replace(/^\uFEFF/,'').trim()
    if(src.startsWith('{'))return JSON.parse(src)
    // Read JSON blocks only. An imported script is never executed or inserted into the document.
    const found=src.match(/<script\s+type="application\/json"\s+id="(?:source|data)"\s*>([\s\S]*?)<\/script>/i)
    if(!found)throw Error('请选择海斗手记的 HTML 报告或导出的战绩 JSON。')
    return JSON.parse(found[1])
  }
  function summarize(matches,id,publicSummary){
    const rows=matches.map(g=>({...g.seats.get(key(id)),w:g.w}))
    const tally=new Map()
    for(const row of rows){
      const h=tally.get(row.h)||{id:row.h,n:0,w:0}
      h.n++
      h.w+=Number(row.w)
      tally.set(row.h,h)
    }
    const heroes=[...tally.values()].sort((a,b)=>b.n-a.n||b.w-a.w||a.id-b.id)
    const medals=xs=>({known:xs.filter(r=>r.medal).length,
      mvp:xs.filter(r=>r.medal==='win').length,svp:xs.filter(r=>r.medal==='loss').length})
    const picks=rows.filter(p=>four.includes(p.h))
    const head=heroes[0]
    return {
      kills:total(rows,'k'),deaths:total(rows,'d'),assists:total(rows,'a'),
      damage:total(rows,'dmg'),taken:total(rows,'taken'),
      pool:heroes.map(h=>h.id).sort((a,b)=>a-b),
      winningHeroes:heroes.filter(h=>h.w>0).length,
      main:{id:head.id,n:head.n,w:!publicSummary||head.n>1?head.w:null},
      medals:medals(rows),
      four:{counts:four.map(h=>picks.filter(p=>p.h===h).length),
        wins:picks.length&&(!publicSummary||picks.length>1)?countWin(picks):null,
        kda:picks.length&&(!publicSummary||picks.length>1)?Number(((total(picks,'k')+total(picks,'a'))/Math.max(1,total(picks,'d'))).toFixed(2)):null,
        ...medals(!publicSummary||picks.length>1?picks:[])}
    }
  }
  function project(matches,ids,publicSummary=false){
    if(!matches.length)return null
    if(publicSummary&&matches.length===1)return {games:1}
    const days=new Set(matches.map(g=>Math.floor((g.t+28800000)/86400000))).size
    return {games:matches.length,wins:countWin(matches),days,minutes:Math.round(total(matches,'sec')/60),
      players:ids.map(id=>summarize(matches,id,publicSummary))}
  }
  // Precompute only sets that co-played. Never publish the original rows or their timestamps.
  function buildCatalog(db,roster,year,groupOnly=true){
    const keys=roster.map(key)
    if(keys.length>10||new Set(keys).size!==keys.length||!roster.every(valid))throw Error('请核对预设 ID。')
    const groups=new Map()
    for(const g of db.matches.values()){
      if(yearOf(g.t)!==year)continue
      const inside=keys.map((id,i)=>g.seats.has(id)?i:-1).filter(i=>i>=0)
      if(groupOnly&&inside.length<2)continue
      for(let bits=1;bits<(1<<inside.length);bits++){
        const selected=inside.filter((_,i)=>(bits&(1<<i))!==0)
        const code=sequence(selected)
        if(!groups.has(code))groups.set(code,[])
        groups.get(code).push(g)
      }
    }
    const combos={}
    for(const [code,matches]of [...groups].sort(([a],[b])=>a.localeCompare(b))){
      const ids=code.split('-').map(i=>roster[+i])
      combos[code]=project(matches,ids,groupOnly)
    }
    return {version:2,year,roster,groupOnly,combos}
  }
  function prizeList(players){
    const perGame=(p,stat)=>p[stat]/Math.max(p.games,1)
    const free=new Set(players)
    function select(title,quote,tone,score,test=()=>true){
      const p=[...free].filter(test).sort((a,b)=>score(b)-score(a))[0]
      if(!p)return
      const rate=(p.wins+2)/(p.games+4)
      const impact=(p.kills+p.assists)/Math.max(p.deaths,1)
      const points=Math.round(Math.min(100,65+rate*20+Math.min(12,impact*2.3)+Math.min(11,p.games/6)))
      p.award={title,quote,tone,h:p.main.id,points}
      free.delete(p)
    }
    if(players.length>1){
      select('抗伤之王','别人躲技能，你替技能找落点。','blue',p=>perGame(p,'taken'),p=>p.taken>0)
      select('K 头之王','队友打到丝血，你负责句号。','gold',
        p=>p.kills/Math.max(1,p.kills+p.assists),p=>p.kills>0)
      select('助攻天使','每一次击杀背后，都有你的签名。','mint',p=>perGame(p,'assists'),p=>p.assists>0)
      select('折磨大师','别人打伤害，你专打对面心态。','ink',
        p=>p.four.counts.reduce((a,b)=>a+b,0)/p.games,p=>p.four.counts.some(Boolean))
      select('输出天花板','对面刚出门，血条已经想回家。','red',p=>perGame(p,'damage'),p=>p.damage>0)
    }
    if(players.length>2){
      select('常驻嘉宾','队友还没问，在吗？你已经在了。','violet',p=>p.days,p=>p.days>=10)
      select('战绩收藏家','赢过的英雄，够排好几桌了。','wood',p=>p.winningHeroes,p=>p.winningHeroes>10)
      select('团战主角','每场团战，镜头都能找到你。','purple',
        p=>(p.assists+p.kills)/p.games,p=>p.assists+p.kills>0)
    }
    select('多面手','换个英雄，下一局接着来。','violet',p=>p.pool.length,p=>p.pool.length>2)
    select('本命玩家','选到本命英雄，这把就稳了。','green',p=>p.main.n,p=>p.main.n>=2)
    const rest=[['破冰者','雪桥上的第一步就交给你了。','violet'],['雪桥之友','有你在，就凑齐了。','gold'],['团战搭子','你只管开，我跟得上。','blue'],
      ['开路先锋','跟紧了，我先去草里看看。','berry'],['峡谷来客','上线碰个面，雪桥走一趟。','mint'],
      ['压轴登场','人齐了，出发！','violet']]
    for(const [label,quote,color] of rest)select(label,quote,color,p=>p.games)
    for(const p of players){
      const avg=stat=>(p[stat]/p.games).toFixed(1)
      const details={
        '抗伤之王':'场均承受 '+Math.round(p.taken/p.games).toLocaleString('zh-CN')+' 点伤害。',
        '助攻天使':'场均 '+avg('assists')+' 次助攻，给队友铺路。',
        '输出天花板':'场均打出 '+Math.round(p.damage/p.games).toLocaleString('zh-CN')+' 点英雄伤害。',
        'K 头之王':'场均 '+avg('kills')+' 次击杀，收尾交给你。',
        '折磨大师':'四大瘤子，一共选了 '+p.four.counts.reduce((a,b)=>a+b,0)+' 次。',
        '常驻嘉宾':'这一年，有 '+p.days+' 天在桥上见到你。',
        '战绩收藏家':'用 '+p.winningHeroes+' 位不同英雄赢过比赛。'
      }
      if(p.award&&details[p.award.title])p.award.quote=details[p.award.title]
    }
  }
  function report(stats,ids,year,scope,source='WeGame'){
    if(!stats?.players?.length||stats.players.length!==ids.length)throw Error('没有足够的同队记录。')
    const players=stats.players.map((p,i)=>({...p,name:nick(ids[i]),games:stats.games,wins:stats.wins,
      days:stats.days,minutes:stats.minutes}))
    finishPlayers(players)
    return {edition:'group',year,scope,origin:source,players}
  }
  function finishPlayers(players){
    const aliases=players.map(p=>p.name)
    for(const [i,p]of players.entries()){
      if(aliases.filter(n=>n===p.name).length>1)p.name+=' · '+(i+1)
    }
    prizeList(players)
  }
  function select(catalog,ids){
    const map=catalog.roster.map(key)
    const picks=ids.map(name=>map.indexOf(key(name)))
    if(picks.some(i=>i<0))return {status:'unknown'}
    if(picks.length<1||picks.length>5||new Set(picks).size!==picks.length)return {status:'invalid'}
    const code=sequence(picks)
    const stats=catalog.combos[code]
    if(!stats)return {status:'missing'}
    if(!stats.players)return {status:'one',count:stats.games}
    const slots=code.split('-').map(Number)
    const chosen=picks.map(i=>stats.players[slots.indexOf(i)])
    const scope=ids.length>1?'intersection':catalog.groupOnly?'group':'personal'
    const summary=report({...stats,players:chosen},picks.map(i=>catalog.roster[i]),catalog.year,scope)
    return {status:'ready',summary}
  }
  function query(db,ids,year){
    if(ids.some(name=>!db.accounts.has(key(name))))return {status:'unknown'}
    const matches=db.filter(ids,year)
    if(!matches.length)return {status:'missing'}
    const stats=project(matches,ids)
    return {status:'ready',summary:report(stats,ids,year,ids.length===1?'personal':'intersection')}
  }
  function savedReport(raw){
    // Validate the small JSON payload and rebuild using the installed renderer.
    // Neither markup nor script from a shared report is used for replay.
    const invalid=()=>{throw Error('这份汇总回顾缺少必要数据，请重新导出。')}
    const count=(value,max=1e9)=>{
      if(!Number.isSafeInteger(value)||value<0||value>max)invalid()
      return value
    }
    if(!Array.isArray(raw.players)||raw.players.length<1||raw.players.length>5)invalid()
    const games=count(raw.players[0].games,20000)
    if(!games)invalid()
    const checked=(obj,max)=>{
      const known=count(obj.known,max)
      const mvp=count(obj.mvp,known),svp=count(obj.svp,known)
      if(mvp+svp>known)invalid()
      return {known,mvp,svp}
    }
    const people=raw.players.map(p=>{
      if(typeof p.name!=='string'||!p.name.trim()||p.name.length>100||p.name.includes('#')||
          p.games!==games||!Array.isArray(p.pool)||!p.pool.length||p.pool.length>500||
          p.four?.counts?.length!==4||!Array.isArray(p.four.counts)||!p.main||!p.medals)invalid()
      const pool=p.pool.map(h=>count(h,10000))
      if(!pool.includes(p.main.id))invalid()
      const counts=p.four.counts.map(n=>count(n,games))
      const n=counts.reduce((a,b)=>a+b,0)
      if(n>games)invalid()
      return {name:p.name,games,wins:count(p.wins,games),days:count(p.days,366),minutes:count(p.minutes),
        kills:count(p.kills),deaths:count(p.deaths),assists:count(p.assists),damage:count(p.damage),taken:count(p.taken),
        pool,winningHeroes:count(p.winningHeroes,pool.length),main:{id:p.main.id,n:count(p.main.n,games),
          w:p.main.w==null?null:count(p.main.w,p.main.n)},medals:checked(p.medals,games),
        four:{counts,wins:p.four.wins==null?null:count(p.four.wins,n),kda:Number.isFinite(p.four.kda)?p.four.kda:null,
          ...checked(p.four,n)}}
    })
    prizeList(people)
    return {edition:'group',year:count(raw.year,2100),origin:raw.origin==='WeGame'?'WeGame':'战绩档案',
      scope:['personal','intersection','group'].includes(raw.scope)?raw.scope:'group',players:people}
  }
  return {Records,readFileText,buildCatalog,query,select,key,fold,valid,nick,yearOf,savedReport,finishPlayers}
})()
if(typeof module!=='undefined')module.exports=Haidou
