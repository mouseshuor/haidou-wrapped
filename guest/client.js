;(function guestPortal(){
  'use strict'
  const $=id=>document.getElementById(id)
  const make=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e}
  const boot=JSON.parse($('bootstrap').textContent)
  $('bootstrap').remove()
  const {key,nick,fold}=Haidou
  let storage=null
  try{storage=window.localStorage}catch{}
  const library=GuestLibrary.create(storage)
  const {accounts}=library
  let plan=null,showingExample=false,adding=false
  let picked=[],focus='',nextId='',selection=null,hostSend=null,busy=false
  const year=new Date(Date.now()+28800000).getUTCFullYear()
  $('printedYear').textContent=$('printedYear').dataset.year=year
  const say=(text,ok=false)=>{$('status').textContent=text;$('status').classList.toggle('ok',ok)}
  const viewer=createReportViewer(boot,message=>{say(message);$('resultHint').textContent=message})
  function action(label,fn){
    const b=make('button',label)
    b.type='button'
    b.onclick=fn
    return b
  }
  function picture(number){
    const img=make('img')
    img.alt=''
    img.src=boot.icons['c'+number]?.[1]||document.querySelector('.brand img').src
    return img
  }
  window.haidouArt=async id=>{
    if(!/^s\d+-[01]$/.test(id))throw Error('插图编号格式不正确。')
    const reply=await fetch(new URL(id+'.txt',document.baseURI))
    if(!reply.ok)throw Error('无法打开英雄插图。')
    return 'data:image/webp;base64,'+await reply.text()
  }
  function send(payload){
    if(!hostSend)throw Error('年报窗口尚未就绪。')
    hostSend(JSON.stringify(payload))
  }
  function setBusy(value){
    busy=value
    $('lookup').disabled=value
    $('player').readOnly=value
    $('lookup').querySelector('span').textContent=value?'正在生成…':'生成年度回顾'
    $('home').inert=value
  }
  const query=guestQuery(send,onQueryResult,text=>say(text,true))
  function refreshControls(){
    const total=library.ids().length
    $('historyButton').textContent=total?'查询记录 · '+total+'/10':'查询记录'
    $('currentGroup').hidden=!accounts.size
    $('pick').hidden=!accounts.size&&!boot.roster.length
    $('resumePending').hidden=!library.pending.size
    $('resumePending').textContent='继续查询 '+Math.min(6,library.pending.size)+' 人'
    $('storageWarning').hidden=!library.warning
    $('storageWarning').textContent=library.warning
  }
  function startPlan(ids,options={}){
    if(busy)return
    closeMenu()
    try{
      if(!hostSend&&ids.some(id=>options.refresh||!accounts.has(key(id))))throw Error('查询组件尚未就绪，请稍后再试。')
      const current=library.plan(ids,options)
      plan={...current,index:0,failures:[]}
      refreshControls()
      for(const id of ['history','batch'])$(id).close()
      if(!plan.queue.length){finishPlan(true);return}
      setBusy(true)
      advance()
    }catch(e){
      setBusy(false)
      if($('batch').open)batchNote(e.message,true)
      else say(e.message)
    }
  }
  function advance(){
    if(!plan)return
    nextId=plan.queue[plan.index]
    const position=plan.queue.length>1?'第 '+(plan.index+1)+' / '+plan.queue.length+' 人 · ':''
    try{
      if(!query.start(nextId,library.sameYear(plan.goals).length,position))throw Error()
    }catch{finishPlan(false,'无法打开年报服务，请检查网络。')}
  }
  function onQueryResult(result,message,previous,reason){
    if(reason==='history'){
      setBusy(false)
      say(message,message.includes('历史已空'))
      return
    }
    if(!plan)return
    if(result){
      try{library.commit(nextId,result)}
      catch(err){finishPlan(false,err.message);return}
      refreshControls()
      if(library.warning){finishPlan(false,library.warning);return}
    }else if(reason==='private'||reason==='missing'){
      plan.failures.push(nick(nextId)+' · '+message)
    }else{
      finishPlan(previous,message)
      return
    }
    plan.index++
    if(plan.index<plan.queue.length){
      say('已保存 '+accounts.size+' 人，准备查询下一位。',true)
      setTimeout(advance,850)
    }else finishPlan(!plan.failures.length,plan.failures.join(' '))
  }
  function finishPlan(open,message=''){
    let available=library.sameYear(plan.goals)
    plan=null
    adding=false
    setBusy(false)
    if(!available.length)available=library.selected
    try{
      if(available.length){
        picked=available
        focus=picked[0]
        fill(focus)
        display()
        if(open)showReport(selection.report)
      }
      refreshControls()
      say(message||'')
    }catch(e){say(e.message)}
  }
  function receive(raw){
    if(typeof raw!=='string')return
    if(raw.startsWith('file:'))return window.onReportSave?.(raw.slice(5))
    try{query.receive(JSON.parse(raw))}
    catch{query.receive({event:'cancel'});setBusy(false);say('年报数据读取失败，已保留其他角色。')}
  }
  if(boot.platform==='windows'&&window.chrome?.webview){
    const channel=window.chrome.webview
    hostSend=text=>channel.postMessage(text)
    channel.addEventListener('message',e=>receive(e.data))
  }else if(boot.platform==='edge'){
    hostSend=installGuestClient(receive)
  }else{
    document.documentElement.classList.add('apk')
    window.addEventListener('message',e=>{
      if(e.data!=='haidou-live'||e.ports?.length!==1||e.source===$('book').contentWindow||hostSend)return
      const channel=e.ports[0]
      hostSend=text=>channel.postMessage(text)
      channel.onmessage=event=>receive(event.data)
      channel.start()
      installMobileSave(channel)
    })
  }
  const roster=()=>GuestLibrary.unique([...accounts.values()].map(p=>p.id).concat(boot.roster))
  function identify(value){
    const input=fold(value)
    if(GuestSeason.validId(input))return input
    const choices=roster().filter(s=>key(nick(s))===key(input))
    return choices.length===1?choices[0]:''
  }
  function closeMenu(){
    $('players').hidden=true
    $('player').setAttribute('aria-expanded','false')
  }
  function fill(id){
    $('player').value=id
    $('erase').hidden=!id
    closeMenu()
    say('')
  }
  function showRoster(filter=false){
    const search=key($('player').value)
    if(filter&&roster().some(s=>key(s)===search))return closeMenu()
    const choices=roster().filter(s=>!filter||key(s).includes(search))
    if(!choices.length)return closeMenu()
    const menu=$('players')
    menu.replaceChildren(...choices.map(id=>{
      const b=action('',()=>{fill(id);$('lookup').focus({preventScroll:true})})
      b.className='person'
      b.setAttribute('role','option')
      b.setAttribute('aria-selected',String(search===key(id)))
      b.setAttribute('aria-pressed',String(search===key(id)))
      const label=make('span')
      label.append(make('strong',nick(id)),make('small',id.slice(id.indexOf('#'))))
      b.append(label)
      return b
    }))
    const bounds=$('player').getBoundingClientRect()
    menu.classList.toggle('above',bounds.top>245)
    menu.hidden=false
    $('player').setAttribute('aria-expanded','true')
  }
  $('pick').onclick=()=>$('players').hidden?showRoster():closeMenu()
  $('erase').onclick=()=>{fill('');$('player').focus()}
  $('player').oninput=()=>{
    $('erase').hidden=!$('player').value
    say('')
    if($('player').value)showRoster(true)
    else closeMenu()
  }
  $('player').onkeydown=e=>{if(e.key==='Escape')closeMenu();if(e.key==='ArrowDown'){e.preventDefault();showRoster();$('players').firstElementChild?.focus()}}
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.field'))closeMenu()})
  for(const id of ['aboutButton','terms'])$(id).onclick=()=>$('info').showModal()
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close())
  async function showReport(report){
    if(!report)return
    closeMenu()
    showingExample=!!report.example
    $('squad').hidden=showingExample
    await viewer(report)
  }
  function backToData(){
    $('back').click()
    if(!showingExample)$('results').scrollIntoView({block:'start'})
  }
  $('squad').onclick=backToData
  $('back').addEventListener('click',()=>$('home').scrollIntoView({block:'start'}))
  $('another').onclick=()=>{
    adding=true
    fill('')
    $('find').scrollIntoView({block:'center'})
    $('player').focus({preventScroll:true})
    showRoster()
  }
  $('currentGroup').onclick=()=>$('results').scrollIntoView({block:'start'})
  function resetResults(){
    picked=[]
    focus=nextId=''
    selection=null
    $('loaded').replaceChildren()
    $('duos').replaceChildren()
    $('frequent').replaceChildren()
    $('favorites').replaceChildren()
    $('metrics').replaceChildren()
    $('byMate').replaceChildren()
    $('players').replaceChildren()
    $('batchIds').value=''
    $('batchPicks').replaceChildren()
    $('savedList').replaceChildren()
    $('batchStatus').textContent=$('resultHint').textContent=''
    adding=false
    $('scopeNote').textContent=$('resultsTitle').textContent=$('viewTitle').textContent=''
    $('printedYear').textContent=$('printedYear').dataset.year=year
    $('results').hidden=$('currentGroup').hidden=$('clear').hidden=true
    fill('')
    $('home').scrollIntoView({block:'start'})
  }
  $('find').onsubmit=async e=>{
    e.preventDefault()
    if(busy)return
    closeMenu()
    const id=identify($('player').value)
    if(!id){say('请填入完整的游戏名和数字编号。');$('player').focus();return}
    fill(id)
    startPlan([id],{includeSaved:adding||!accounts.has(key(id)),keepOrder:adding})
  }
  function activate(id,includeOthers){
    focus=id
    const ref=accounts.get(key(id))
    const candidates=includeOthers?[...accounts.values()].filter(p=>p.year===ref.year).map(p=>p.id):picked
    picked=[id,...candidates.filter(x=>key(x)!==key(id))].slice(0,10)
    display()
  }
  $('selectAll').onclick=()=>activate(focus,true)
  $('generate').onclick=()=>showReport(selection?.report)
  $('intersection').onclick=()=>showReport(selection?.lineup)
  function display(){
    selection=GuestSeason.makeSession(accounts,picked)
    library.select(picked)
    refreshControls()
    const {source,report}=selection
    const user=report.players[0]
    $('results').hidden=$('currentGroup').hidden=$('clear').hidden=false
    $('printedYear').textContent=$('printedYear').dataset.year=report.year
    $('resultsTitle').textContent=nick(source.id)+' · '+report.year
    const notes=['海斗实验室 · 公开战绩 '+source.stated+' 场']
    if(source.short)notes.push('已排除不足 3 分钟的 '+source.short+' 场')
    if(source.missing)notes.push('来源缺失 '+source.missing+' 场')
    if(source.errors)notes.push('未识别 '+source.errors+' 场')
    if(source.region)notes.push('来源大区 '+source.region)
    if(selection.ambiguous)notes.push('无法判断是否同队的场次只计入个人统计')
    if(boot.defaultRole?.region&&key(focus)===key(boot.defaultRole.id)&&source.region&&boot.defaultRole.region!==source.region){
      notes.push('常用大区 '+boot.defaultRole.region+'，与来源显示不同')
    }
    $('scopeNote').textContent=notes.join(' · ')
    $('metrics').replaceChildren()
    const ratio=(w,n)=>n?(100*w/n).toFixed(1)+'%':'—'
    const rows=[[user.wins+' 胜 '+(user.games-user.wins)+' 负',user.games,'局海斗'],
      [user.days+' 天',ratio(user.wins,user.games),'胜率'],
      [user.pool.length+' 位英雄',((user.kills+user.assists)/Math.max(1,user.deaths)).toFixed(2),'KDA']]
    for(const [label,n,caption]of rows){
      const item=make('article')
      item.append(make('small',label),make('b',n),make('strong',caption))
      $('metrics').append(item)
    }
    $('generate').firstChild.textContent=picked.length===1?'重看年度回顾':'生成 '+picked.length+' 人回顾'
    $('intersection').hidden=!selection.lineup
    $('selectAll').hidden=accounts.size<2
    $('loaded').replaceChildren()
    for(const p of accounts.values()){
      if(p.year!==source.year)continue
      const active=picked.includes(p.id)
      const b=action('',()=>{
        if(active)picked=picked.filter(s=>s!==p.id)
        else if(picked.length<10)picked.push(p.id)
        else{$('resultHint').textContent='一次最多比较 10 人。';return}
        display()
      })
      b.setAttribute('aria-pressed',String(active))
      b.disabled=key(p.id)===key(focus)
      b.append(make('strong',nick(p.id)),make('span',active?'✓':'＋'))
      $('loaded').append(b)
    }
    $('resultHint').textContent=accounts.size===1?'查完一位好友，就能比较两人的同队胜率。':
      picked.length>5?'已选 '+picked.length+' 人，按两两同队统计胜率。':'点选成员，重新组合搭档。'
    $('versus').hidden=picked.length<2
    $('byMate').replaceChildren(new Option('全部成员','-1'),...report.players.map((p,i)=>new Option(p.name,i)))
    paintPairs()
    function line(title,meta,number,hero){
      const item=make('div')
      item.className='matchRow'
      const name=make('strong',title)
      if(hero)name.prepend(picture(hero))
      item.append(name,make('small',meta),make('b',number))
      return item
    }
    const allowed=new Set(boot.roster.map(s=>key(nick(s))))
    const mates=source.frequent.filter(v=>!boot.defaultRole||key(boot.defaultRole.id)!==key(focus)||allowed.has(key(v.name)))
    $('frequentSection').hidden=mates.length===0
    $('frequent').replaceChildren(...mates.map(p=>line(p.name,'同队 '+p.same+' · 对手 '+p.opponents,p.percent==null?'—':p.percent+'%')))
    const freq=new Map()
    for(const g of source.games){
      const item=freq.get(g.h)||{hero:g.h,games:0,wins:0}
      item.games++
      item.wins+=Number(g.w)
      freq.set(g.h,item)
    }
    const top=[...freq.values()].sort((a,b)=>b.games-a.games||b.wins-a.wins||a.hero-b.hero).slice(0,6)
    $('favorites').replaceChildren(...top.map(p=>line(boot.names.heroes[p.hero]||'英雄 '+p.hero,p.games+' 局 · '+p.wins+' 胜',ratio(p.wins,p.games),p.hero)))
  }
  function paintPairs(){
    const list=$('duos')
    list.replaceChildren()
    if(!selection)return
    const pick=Number($('byMate').value)
    for(const pair of [...selection.report.pairs].sort(Connections[$('sort').value])){
      if(pick>=0&&pair.a!==pick&&pair.b!==pick)continue
      const row=action('',()=>showReport(selection.pair(pair.a,pair.b)))
      row.disabled=!pair.games
      const who=make('span'),value=make('span')
      for(const i of [pair.a,pair.b])who.append(make('strong',selection.report.players[i].name))
      value.append(make('b',Connections.percent(pair)),make('small',pair.games?pair.games+' 局 · '+pair.wins+' 胜 '+(pair.games-pair.wins)+' 负':'未查到同队记录'))
      row.append(who,value)
      list.append(row)
    }
  }
  $('byMate').onchange=$('sort').onchange=paintPairs
  window.haidouBack=()=>{
    const dialog=$('confirmRemove').open?$('confirmRemove'):document.querySelector('dialog[open]')
    if(dialog){dialog.close();return true}
    if(!$('players').hidden){closeMenu();return true}
    if(!$('viewer').hidden){backToData();return true}
    return false
  }
  $('examplesButton').onclick=()=>$('examples').showModal()
  for(const [button,example]of [['demoSolo','solo'],['demoSquad','squad']]){
    $(button).onclick=()=>{$('examples').close();showReport(boot.examples[example])}
  }
  const management=installLibraryControls({
    $,action,make,library,boot,roster,startPlan,fill,say,showReport,refreshControls,
    getFocus:()=>focus,
    showSaved:ids=>{
      picked=library.sameYear(ids)
      if(!picked.length)return
      focus=picked[0]
      fill(focus)
      display()
      showReport(selection.report)
    },
    onRemove:()=>{
      resetResults()
      picked=library.selected
      if(picked.length){focus=picked[0];fill(focus);display()}
      refreshControls()
    },
    manageSite:()=>{
      if(!hostSend){say('查询组件尚未就绪，请稍后再试。');return}
      setBusy(true)
      try{query.manageHistory()}catch{setBusy(false);say('打开来源页失败，未更改 App 内记录。')}
    }
  })
  function batchNote(text,invalid){management.batchNote(text,invalid)}
  picked=library.selected
  focus=picked[0]||''
  fill(focus||boot.defaultRole?.id||'')
  if(focus)display()
  refreshControls()
})()
