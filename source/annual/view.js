;(async function playback(){
  const get=id=>document.getElementById(id)
  const read=id=>{
    const element=get(id)
    const payload=JSON.parse(element.textContent)
    element.remove()
    return payload
  }
  const record=read('source'),names=read('names'),atlas=read('atlas'),templates=read('tools')
  const model=yearModel(record,names)
  const labels={groupFavorites:'拿手英雄',groupDamage:'单局伤害纪录',groupBest:'谁和谁胜率最高',groupFriend:'最常一起打',groupPairs:'搭档胜率榜',groupSeason:'最忙的月份',groupMedals:'全员勋章榜',groupCompare:'各自的战绩',groupWins:'这一年的胜利',groupDuo:'助攻榜',groupHeroes:'我的英雄池',groupFinal:'年度分享卡',cover:'封面',dates:'第一局',months:'谁来上桥',dots:'有人同行',heroPick:'本命英雄',hours:'几点开局',bonds:'常驻搭子',
    together:'三人同行',switch:'换个英雄',public:'好友公开战绩',medalTotal:'队内最佳',teamStats:'同队战绩与 MVP 汇总',nuisance:'瘤子英雄榜',heroSea:'谁的英雄海最深',picks:'常用英雄和胜率',run:'最长连胜',augments:'海克斯',pair:'最忙的两天',
    pentas:'五杀时刻',peak:'伤害纪录',party:'开始颁奖',results:'全员结算',finale:'年度分享卡'}
  const caption=s=>s.key==='award'?s.award.p.name+'  /  '+s.award.title:s.key==='picks'?labels.picks+' '+(s.page+1):labels[s.key]
  if(model.publicReport){
    const note=document.createElement('p')
    note.textContent=model.example?'示例使用虚构的玩家和模拟战绩，没有查询任何真实账号。':
      '战绩来自海斗实验室和绩查查。仅统计可见且时长至少 3 分钟的海斗。'
    if(model.example){
      get('toc').querySelector('header strong').textContent='示例 · 模拟战绩'
      get('toc').querySelector('details p').textContent='示例数据完全虚构。英雄插图和头像来自上游海斗手记。游戏素材归 Riot Games 及相关权利人所有。'
    }
    get('toc').querySelector('details summary').after(note)
  }
  const states=model.states, total=model.length
  const story=get('story'),ctx=story.getContext('2d',{alpha:false})
  const sheet=document.createElement('canvas')
  sheet.width=1920;sheet.height=1080
  const ink=sheet.getContext('2d',{alpha:false})
  const mask=get('curtain'),wipe=mask.getContext('2d')
  const music=get('score'),meter=get('seek'),root=document.documentElement
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
  const portrait=matchMedia('(orientation:portrait)')
  const photos={}
  const images=new Proxy(photos,{get(cache,key){
    if(!Object.hasOwn(cache,key)&&atlas[key]){
      const img=new Image()
      img.src=atlas[key][1]
      cache[key]=img
    }
    return cache[key]
  }})
  let playing=false, audible=true, which=0, frameTime=0, cursor=0, origin=0, timer, raf, wipeAnimation, lastDraw=0
  let busy=false
  const current=()=>states[which]
  const inactive=()=>!get('archive').hidden||document.querySelector('dialog[open]')
  function tell(msg){
    get('notice').textContent=msg
    clearTimeout(timer)
    timer=setTimeout(()=>get('notice').textContent='',2800)
  }
  function color(){
    const [paper,fg]=drawRecap(null,model,images,which,5)
    root.style.setProperty('--paper',paper);root.style.setProperty('--ink',fg)
    get('previous').disabled=which===0
    get('next').setAttribute('aria-label',which===states.length-1?'重读':'下一页')
    get('next').querySelector('span').textContent=which===states.length-1?'重读':'下一页'
    document.title=caption(current())+'｜海斗年度回顾'+(model.example?'（模拟示例）':'')
    story.setAttribute('aria-label',caption(current())+'，第 '+(which+1)+' 页，共 '+states.length+' 页')
    ;[...get('links').children].forEach((b,i)=>b.setAttribute('aria-current',which===i?'page':'false'))
  }
  function draw(){
    ctx.save()
    ctx.imageSmoothingQuality='high'
    drawRecap(ctx,model,images,which,frameTime,portrait.matches?story.height:0)
    ctx.restore()
  }
  function fit(){
    const tall=portrait.matches
    story.width=mask.width=tall?1080:1920
    const bounds=get('screen').getBoundingClientRect()
    const ratio=bounds.width>0?bounds.height/bounds.width:16/9
    story.height=mask.height=tall?Math.max(1080,Math.round(1080*ratio)):1080
    mask.hidden=true
    draw()
  }
  function progress(){
    meter.value=cursor
    meter.style.setProperty('--percent',(100*cursor/total)+'%')
    get('play').style.setProperty('--p',Math.max(0,Math.min(1,(cursor-current().start)/current().seconds)))
  }
  function sound(){
    music.pause()
    if(!audible||!playing||!music.src)return
    try{
      music.currentTime=cursor%total
      music.play().catch(e=>{if(e.name!=='AbortError'){audible=false;controls()}})
    }catch{audible=false;controls()}
  }
  function controls(){
    get('play').dataset.run=playing?'yes':'no'
    get('play').querySelector('span').textContent=playing?'暂停':cursor>=total-.01?'重播':'播放'
    get('music').setAttribute('aria-pressed',String(audible))
    get('music').title=audible?'静音':'开启声音'
    progress()
  }
  function update(now){
    if(!playing)return
    cursor=Math.min(total,(now-origin)/1000)
    const next=states.findLastIndex(s=>s.start<=cursor)
    if(next!==which)change(next,true)
    const time=cursor-current().start
    if(time<5.65||lastDraw!==which){frameTime=reduced?10:time;draw();lastDraw=which}
    progress()
    if(cursor>=total){pause();return}
    raf=requestAnimationFrame(update)
  }
  function pause(){
    playing=false
    cancelAnimationFrame(raf)
    music.pause()
    controls()
  }
  function toggle(){
    if(playing){pause();return}
    if(cursor>=total-.01)seek(0)
    playing=true
    origin=performance.now()-cursor*1000
    controls();sound();raf=requestAnimationFrame(update)
  }
  function change(index,animated){
    if(index<0||index>=states.length)return
    wipeAnimation?.cancel()
    mask.hidden=true
    if(animated&&!reduced&&index!==which){
      wipe.clearRect(0,0,mask.width,mask.height)
      wipe.drawImage(story,0,0)
      mask.hidden=false
      const right=index>which
      wipeAnimation=mask.animate([{clipPath:'inset(0% 0% 0% 0%)'},{clipPath:right?'inset(0% 0% 0% 100%)':'inset(0% 100% 0% 0%)'}],
        {duration:480,easing:'cubic-bezier(.22,1,.36,1)'})
      wipeAnimation.onfinish=()=>{mask.hidden=true}
    }
    which=index;color()
    frameTime=animated&&playing&&!reduced?0:10
    draw()
  }
  function seek(seconds){
    cursor=Math.max(0,Math.min(total,seconds))
    origin=performance.now()-cursor*1000
    const target=states.findLastIndex(s=>s.start<=cursor)
    change(target,false)
    frameTime=reduced?10:Math.max(.9,cursor-current().start)
    draw();controls();sound()
  }
  function go(target) {
    if(target<0)return
    if(target>=states.length)target=0
    cursor=states[target].start;origin=performance.now()-cursor*1000
    change(target,true)
    controls();sound()
  }
  function menu(id){
    pause()
    get(id).showModal()
    get(id).scrollTop=0
  }
  let hideTimer
  function showTools(){
    clearTimeout(hideTimer)
    get('controls').style.opacity='1';meter.style.opacity='1'
    if(playing)hideTimer=setTimeout(()=>{if(playing){get('controls').style.opacity='0';meter.style.opacity='.2'}},2500)
  }
  document.addEventListener('pointermove',showTools,{passive:true})
  document.addEventListener('focusin',showTools)
  document.addEventListener('click',showTools)
  const unpack=async raw=>{
    const binary=atob(raw)
    const bytes=Uint8Array.from(binary,ch=>ch.charCodeAt(0))
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
  }
  const safe=v=>JSON.stringify(v).replaceAll('<','\u005cu003c').replaceAll('>','\u005cu003e').replaceAll('&','\u005cu0026')
  async function archive(button){
    if(busy)return
    busy=true
    pause();get('menu').close()
    const mode=button.dataset.mode
    get('busy').textContent='正在打开原版手记……'
    get('busy').hidden=false
    try {
      const classic=await unpack(templates[mode])
      const original=record[mode]
      const data={...original}
      if(mode==='party'&&model.confirmed) {
        const picked=[0,...model.friends.map(v=>v.id)]
        data.roster=picked.map(i=>original.roster[i])
        data.games=original.games.map(g=>({...g,team:g.team.filter(p=>picked.includes(p.i)).map(p=>({...p,i:picked.indexOf(p.i)})),
          vs:(g.vs||[]).filter(id=>picked.includes(id)).map(id=>picked.indexOf(id))}))
      }
      let body=classic.replaceAll(' autofocus','').replace('@@NAMES@@',()=>safe(names)).replace('@@ART@@',()=>safe(atlas)).replace('@@DATA@@',()=>safe(data))
      if(!button.hasAttribute('data-book'))body=body.replace("new URLSearchParams(location.search).get('view')==='stats'","true")
      const viewer=get('viewer')
      get('archiveName').textContent=button.textContent
      viewer.onload=()=>{get('busy').hidden=true;busy=false}
      viewer.srcdoc=body
      get('archive').hidden=false
      get('year').hidden=true
    }catch{
      get('busy').hidden=true;busy=false;tell('请用新版 Edge 或 Chrome 打开完整统计。')
    }
  }
  get('returnYear').onclick=()=>{
    get('viewer').removeAttribute('srcdoc')
    get('archive').hidden=true;get('year').hidden=false;busy=false;get('busy').hidden=true
    showTools();fit()
  }
  for(const button of document.querySelectorAll('[data-mode]')){
    button.hidden=!templates[button.dataset.mode]
    button.onclick=()=>archive(button)
  }
  for(const button of document.querySelectorAll('[data-close]'))button.onclick=()=>button.closest('dialog').close()
  for(const [i,state] of states.entries()){
    const jump=document.createElement('button')
    const number=document.createElement('b')
    number.textContent=String(i+1).padStart(2,'0')
    jump.append(number,document.createTextNode(caption(state)))
    jump.onclick=()=>{get('toc').close();go(i)}
    get('links').append(jump)
  }
  const inCircle=Boolean(model.circle)
  const canCompare=Boolean(model.pairs?.length)
  get('rankDuos').hidden=!canCompare
  function showRanking(mode){
    const duos=mode==='pairs'
    const awards=mode===true
    get('rankTitle').textContent=duos?'搭档胜率榜':inCircle?'年度个人榜':'好友同队榜'
    get('rankDuos').setAttribute('aria-pressed',String(duos))
    get('ranks').classList.toggle('pairs-mode',duos)
    const stats=model.medals
    const head=get('rankHead'),body=get('rankRows')
    head.replaceChildren()
    body.replaceChildren()
    const header=head.insertRow()
    const labels=duos?['搭档','同队','胜 / 负','胜率']:awards?['成员','MVP','SVP','合计','已核对']:['成员',inCircle?'出场':'同队','胜场','胜率','KDA']
    for(const label of labels){
      const th=document.createElement('th')
      th.scope='col';th.textContent=label;header.append(th)
    }
    const add=(cells,summary=false)=>{
      const row=body.insertRow()
      if(summary)row.className='rank-total'
      for(const text of cells)row.insertCell().textContent=text
    }
    const note=get('rankNote')
    if(duos){
      for(const pair of [...model.pairs].sort(PairStats.byRate)){
        const players=[model.players[pair.a].name,model.players[pair.b].name]
        add([players.join('\n'),pair.games,pair.wins==null?'—':pair.wins+' / '+(pair.games-pair.wins),PairStats.percent(pair)])
      }
      note.textContent='每行单独统计两人同队的场次。没有共同记录时，胜率显示为横线。'
    }else{
      for(const item of awards?model.medalRows:model.table){
        const verified=item.checked??0
        const values=awards?[item.mobileGood,item.mobileBad,item.totalLabel,verified+' / '+item.n]:[item.n,item.w,item.winRate,item.kda]
        add([item.person.name,...values])
      }
      if(awards){
        const prefix=model.table.some(v=>v.checked<v.n)?'≥':''
        add([inCircle?'个人合计':'同队合计',prefix+stats.win,prefix+stats.loss,prefix+stats.total,''],true)
        note.textContent=stats.source+' · 仅计已确认的胜方 MVP 和败方 SVP。≥ 表示已知下限，待补或横线表示记录不全。'
      }else{
        note.textContent=inCircle?'各自档案中的年度表现。比较两人同队时的胜率，请点「搭档胜率」。':
          model.aggregate?'只统计所选成员全部同队的对局。':'按每人与好友实际同队的场次统计。'
      }
    }
    get('rankAwards').setAttribute('aria-pressed',String(awards))
    get('rankStats').setAttribute('aria-pressed',String(!awards&&!duos))
  }
  get('openRanks').hidden=model.table.length<2
  get('openRanks').onclick=()=>{
    get('menu').close()
    get('rankAwards').hidden=!model.table.some(v=>v.checked)
    showRanking(canCompare?'pairs':model.table.some(v=>v.checked))
    menu('ranks')
  }
  get('rankDuos').onclick=()=>showRanking('pairs')
  get('rankAwards').onclick=()=>showRanking(true)
  get('rankStats').onclick=()=>showRanking(false)
  get('chapters').onclick=()=>menu('toc')
  if(model.aggregate){
    const trigger=get('details')
    trigger.hidden=false
    get('openRanks').hidden=false
    trigger.querySelector('span').textContent=model.table.length<2?'我的数据':'好友榜'
    trigger.setAttribute('aria-label',trigger.querySelector('span').textContent)
    trigger.title=model.publicReport?'查看胜率和 KDA':'查看本组勋章、胜率和 KDA'
    trigger.onclick=()=>get('openRanks').click()
  }else get('details').onclick=()=>menu('menu')
  get('previous').onclick=()=>go(which-1)
  get('next').onclick=()=>go(which+1)
  get('play').onclick=toggle
  get('music').onclick=()=>{audible=!audible;controls();sound()}
  let androidExport=false
  window.addEventListener('message',event=>{
    if(event.source===window.parent&&window.parent!==window&&event.data==='haidou:android')androidExport=true
  })
  get('savePage').onclick=()=>{
    pause();frameTime=10;draw()
    const label=current().key==='award'?current().award.title:caption(current())
    const mobile=portrait.matches
    sheet.width=mobile?1080:1920;sheet.height=mobile?1920:1080
    drawRecap(ink,model,images,which,10,mobile?1920:0)
    sheet.toBlob(blob=>{
      if(!blob)return tell('图片未生成，请重试。')
      const a=document.createElement('a')
      a.download='海斗回顾-'+(model.example?'模拟示例-':'')+model.year+'-'+label+'.png'
      if(androidExport){window.parent.postMessage({type:'haidou:png',blob,name:a.download},'*');return}
      a.href=URL.createObjectURL(blob)
      document.body.append(a);a.click();a.remove()
      setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    })
  }
  meter.max=total;meter.oninput=()=>seek(Number(meter.value))
  meter.addEventListener('change',()=>meter.blur())
  music.volume=.38
  music.loop=true
  let finger
  get('screen').addEventListener('touchstart',e=>{finger=e.touches.length===1?e.touches[0]:null},{passive:true})
  get('screen').addEventListener('touchend',e=>{
    if(!finger)return
    const dx=e.changedTouches[0].clientX-finger.clientX,dy=e.changedTouches[0].clientY-finger.clientY
    finger=null
    if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.45)go(which+(dx>0?-1:1))
  },{passive:true})
  get('screen').onclick=()=>{showTools();toggle()}
  window.addEventListener('keydown',event=>{
    if(inactive()||event.altKey||event.metaKey||event.ctrlKey||event.target===meter)return
    const moves={ArrowRight:which+1,ArrowLeft:which-1,Home:0,End:states.length-1,PageDown:which+1,PageUp:which-1}
    if(Object.hasOwn(moves,event.key)){event.preventDefault();go(moves[event.key])}
    if(event.code==='Space'){event.preventDefault();toggle()}
    showTools()
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){pause();showTools()}})
  portrait.addEventListener('change',fit)
  const resized=new ResizeObserver(()=>{if(!get('year').hidden)fit()})
  resized.observe(get('screen'))
  await Promise.all(['YearBold','YearSemi','YearBody','YearCN','YearCnSemi','YearCnBody'].map(f=>document.fonts.load('60px '+f)))
  for(let i=0;i<states.length;i++) {
    ink.save();drawRecap(ink,model,images,i,10);drawRecap(ink,model,images,i,10,1920);ink.restore()
  }
  await Promise.all(Object.values(photos).map(im=>im.decode().catch(()=>null)))
  frameTime=10;color();fit();controls()
  get('busy').hidden=true
  if(window.parent!==window)window.parent.postMessage('haidou:ready','*')
})().catch(e=>{
  document.getElementById('busy').textContent='暂时无法显示回顾，请使用 Edge 或 Chrome 打开。'
  console.error(e)
})
