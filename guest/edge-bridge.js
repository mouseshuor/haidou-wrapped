// The site owns the browser form and its security checks. Never call its backend.
function installGuestClient(receive){
  const panel=document.getElementById('remotePanel')
  const text=panel.querySelector('p')
  const actions=document.getElementById('remoteControls')
  const page='https://www.haidoulab.cn/jicha/report'
  const say=payload=>receive(JSON.stringify(payload))
  let job=0,tab
  function control(label,fn){
    const button=document.createElement('button')
    button.textContent=label
    button.onclick=fn
    actions.append(button)
    return button
  }
  control('停止读取',()=>say({event:'cancel'}))
  const previous=control('先看已保存的成员',()=>say({event:'previous'}))
  control('查看来源页',async()=>{
    if(tab)try{await chrome.tabs.update((await tab).id,{active:true})}catch{say({event:'network'})}
  })
  panel.addEventListener('cancel',e=>{e.preventDefault();say({event:'cancel'})})
  return async data=>{
    const msg=JSON.parse(data)
    if(msg.cmd==='open'){
      job++
      previous.hidden=!msg.previous||msg.history
      previous.textContent='先看 '+msg.previous+' 人回顾'
      panel.querySelector('h2').textContent=msg.history?'管理海斗实验室历史':'正在读取公开年报'
      if(!panel.open)panel.showModal()
      tab=chrome.tabs.create({url:page,active:!!msg.history})
      try{await tab}catch{say({event:'network'})}
    }else if(msg.cmd==='progress'){
      text.textContent=msg.text
    }else if(msg.cmd==='hide'){
      job++
      panel.close()
      const finished=tab
      tab=null
      if(msg.completed&&finished){
        try{
          const {id}=await finished
          const onReport=await chrome.tabs.sendMessage(id,{kind:'confirm-page'})
          if(onReport===true)await chrome.tabs.remove(id)
        }catch{/* The user may have already closed or left the report tab. */}
      }
    }else if(msg.cmd==='read'){
      const current=job
      let result
      try{
        const target=await tab
        if(job!==current)return
        result=await chrome.tabs.sendMessage(target.id,{kind:'guest-report',params:msg.params})
      }catch{result={state:'loading'}}
      if(job===current)say({event:'reply',request:msg.request,value:result||{state:'loading'}})
    }
  }
}
