// The website's list of recent searches and the app's stored reports are independent.
function installLibraryControls(context){
  const {$,action,make,library,roster,startPlan,showSaved,onRemove,manageSite,getFocus}=context
  const {key,nick,fold}=Haidou
  const {accounts,pending}=library
  const input=$('batchIds')
  const tokens=()=>input.value.split(/[\n\r，,、;；]+/).map(fold).filter(Boolean)
  const incomplete=()=>[...pending.values()]
  function batchNote(text,invalid=false){
    $('batchStatus').textContent=text
    $('batchStatus').classList.toggle('invalid',invalid)
  }
  function batchPreview(){
    const selected=new Set(tokens().map(key))
    for(const button of $('batchPicks').children){
      button.setAttribute('aria-pressed',String(selected.has(key(button.value))))
    }
    $('batchStart').disabled=true
    $('batchStart').textContent='开始查询'
    if(!input.value.trim()){
      batchNote('已选 0 / 6 人')
      return
    }
    try{
      const ids=GuestLibrary.parse(input.value)
      const count=GuestLibrary.unique(library.ids().concat(ids)).length
      if(count>10)throw Error('本机最多保留 10 人，请先删除不需要的 App 记录。')
      const needed=ids.filter(id=>!accounts.has(key(id))).length
      const saved=ids.length-needed
      batchNote('已选 '+ids.length+' / 6 人'+(saved?' · 已保存 '+saved+' 人':''))
      $('batchStart').textContent=needed?'查询 '+needed+' 人':'查看所选回顾'
      $('batchStart').disabled=false
    }catch(e){batchNote(e.message,true)}
  }
  $('batchButton').onclick=()=>{
    $('batchPicks').replaceChildren()
    const choices=GuestLibrary.unique(roster().concat(incomplete()))
    $('shortcutsLabel').hidden=!choices.length
    for(const id of choices){
      const b=action(nick(id),()=>{
        let ids=tokens()
        if(ids.some(s=>key(s)===key(id)))ids=ids.filter(s=>key(s)!==key(id))
        else if(ids.length<GuestLibrary.batchLimit)ids.push(id)
        else{batchNote('本批已选满 6 人，其他角色可以下一批再查。',true);return}
        input.value=ids.join('\n')
        batchPreview()
      })
      b.value=id
      b.title=id
      b.setAttribute('aria-label',id)
      $('batchPicks').append(b)
    }
    batchPreview()
    $('batch').showModal()
  }
  $('emptyBatch').onclick=()=>{input.value='';batchPreview()}
  input.oninput=batchPreview
  $('batchStart').onclick=()=>{
    try{
      const ids=GuestLibrary.parse(input.value)
      const includeSaved=ids.some(id=>!accounts.has(key(id)))
      startPlan(ids,{includeSaved,keepOrder:includeSaved&&accounts.size>0})
      if(!$('batch').open)input.value=''
    }catch(e){batchNote(e.message,true)}
  }
  $('resumePending').onclick=()=>startPlan(incomplete().slice(0,GuestLibrary.batchLimit),{includeSaved:true,refresh:true,keepOrder:true})

  function confirm(title,note,button,perform){
    $('removeTitle').textContent=title
    $('removeNote').textContent=note
    $('confirmAction').textContent=button
    $('confirmAction').onclick=()=>{
      $('confirmRemove').close()
      $('confirmAction').onclick=null
      perform()
    }
    $('confirmRemove').showModal()
  }
  function remove(id){
    const one=!!id
    confirm(one?'删除这条记录？':'清空 App 记录？',
      (one?'从本机删除「'+nick(id)+'」的记录。':'从本机删除已保存的所有角色、战绩和未完成的查询。')+
      '不会删除已下载的回顾或海斗实验室的历史。',one?'删除':'清空 App 记录',()=>{
        library.remove(id)
        onRemove()
        renderHistory()
        if(!library.ids().length)$('history').close()
        $('removeNote').textContent=''
      })
  }
  $('clear').onclick=()=>remove()
  for(const button of document.querySelectorAll('.providerHistory')){
    button.onclick=()=>confirm('清空海斗实验室历史？',
      '只清空当前浏览器里海斗实验室最多 6 条最近查询。App 内的已保存战绩、待查名单及已下载的回顾都会保留。此操作不会删除服务方缓存。',
      '清空网站历史',()=>{
        $('batch').close()
        $('history').close()
        manageSite()
      })
  }
  function renderHistory(){
    const ids=library.ids()
    $('savedHint').textContent=ids.length?
      '已保存 '+accounts.size+' 人，待查 '+pending.size+' 人。本机最多保留 10 人。':'还没有查询记录。查到战绩后会自动保存在本机。'
    $('clear').hidden=!ids.length
    $('savedList').replaceChildren()
    for(const id of ids){
      const person=accounts.get(key(id))
      const waiting=pending.has(key(id))
      const row=make('div')
      row.className='savedItem'
      const label=make('div')
      let detail='尚未完成'
      if(person){
        const date=new Date(person.at)
        detail=person.year+' 年 · '+person.games.length+' 局 · '+(date.getMonth()+1)+' 月 '+date.getDate()+' 日保存'
        if(waiting)detail+=' · 待更新'
      }
      label.append(make('strong',id),make('small',detail))
      const controls=make('div')
      controls.className='savedActions'
      if(person)controls.append(action('查看',()=>{$('history').close();showSaved([id])}))
      const refresh=action(waiting?'继续':'更新',()=>startPlan([id],{refresh:true,includeSaved:true,keepOrder:true}))
      const erase=action('删除',()=>remove(id))
      erase.className='remove'
      controls.append(refresh,erase)
      row.append(label,controls)
      $('savedList').append(row)
    }
    const current=getFocus()
    const group=library.sameYear(current?[current,...ids]:ids)
    $('bookAll').hidden=!group.length
    $('bookAll').textContent=group.length>1?'生成 '+group.length+' 人回顾':'查看已保存的回顾'
    $('bookAll').onclick=()=>{$('history').close();showSaved(group)}
  }
  $('historyButton').onclick=()=>{
    renderHistory()
    $('history').showModal()
  }
  return {batchNote}
}
