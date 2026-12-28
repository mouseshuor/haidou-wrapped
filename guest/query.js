// One new form submission per lookup. A continuation may only operate on
// a visible, matching checkpoint and never starts a replacement query.
function guestQuery(send,onResult,onStatus){
  let generation=0,serial=0,waiting=0,timer=0,phase='',target='',started=0,acknowledged=false
  let lastChange=0,readCount=0,readPage=0,resumes=0,retries=0,previous=0
  let prefix='',managing=false,historyClicked=false
  const resumeDelays=[1600,5200,14000]
  function stop(){
    clearTimeout(timer)
    generation++
    waiting=0
    phase=''
  }
  function finish(result,msg,showPrevious=false,reason=''){
    stop()
    send({cmd:'hide',completed:!!result||managing&&!!msg?.includes('历史已空')})
    onResult(result,msg,showPrevious,managing?'history':reason)
  }
  function display(text){
    onStatus(prefix+text)
    send({cmd:'progress',text:prefix+text})
  }
  function schedule(next,delay){
    clearTimeout(timer)
    phase=next
    const current=generation
    timer=setTimeout(()=>{
      if(current!==generation||(!managing&&!target))return
      if(!readCount&&Date.now()-lastChange>12*60*1000){
        finish(null,'来源页长时间没有返回战绩，没有重复提交。')
        return
      }
      const request=++serial
      waiting=request
      const params=managing?{op:next}:{op:next,id:target}
      if(next==='clearHistory')historyClicked=true
      if(next==='resume'){
        params.page=readPage
        params.count=readCount
        retries++
        resumes++
      }
      send({cmd:'read',request,params})
      if(waiting===request)timer=setTimeout(()=>{
        if(current!==generation||waiting!==request)return
        // If the page navigated during submission, do not send the form again.
        schedule(managing?'history':acknowledged?'progress':'ready',450)
      },10000)
    },delay)
  }
  const errors={
    mismatch:'返回的角色和输入的 ID 不一致，没有使用该报告。',
    navigation:'已离开年度报告页。请返回查询页面。',
    invalid:'请填写完整的游戏名和数字编号。',
    private:'该角色的海斗战绩未公开。',
    rate:'数据源暂时限制查询，请稍后再试。',
    missing:'没有找到这名角色的可用记录，请检查昵称和编号。',
    provider:'数据源未完成查询。本次没有重复提交。',
    layout:'未能核对年报明细，已停止生成。',
    network:'无法连接海斗实验室，请检查网络。'
  }
  function receive(m){
    if(!phase)return
    if(m.event==='previous'&&previous){finish(null,'',true);return}
    if(m.event==='cancel'){finish(null,managing?'App 中的记录未变。':previous?'已停止本次读取。之前查到的 '+previous+' 人仍可生成回顾。':'已停止读取。');return}
    if(m.event==='network'){finish(null,errors.network);return}
    if(m.event!=='reply'||m.request!==waiting)return
    clearTimeout(timer)
    waiting=0
    const value=m.value||{},state=value.state
    if(state==='result'){finish(value);return}
    if(errors[state]){finish(null,errors[state],false,state);return}
    if(managing){
      if(state==='emptyHistory'){
        finish(null,'海斗实验室的本机历史已空。App 中的战绩仍然保留。')
        return
      }
      if(state==='hasHistory'&&!historyClicked){
        schedule('clearHistory',120)
        return
      }
      if(Date.now()-started>45000&&state==='loading'){finish(null,errors.network);return}
      if(state!=='loading')display('请在来源页确认清空查询历史。App 中的战绩不会删除。')
      schedule('history',1200)
      return
    }
    if(['reading','paused','resumed'].includes(state)){
      acknowledged=true
      const page=Number(value.page)||0,count=Number(value.count)||0
      if(count>readCount||count===readCount&&page>readPage){
        lastChange=Date.now()
        retries=0
        readCount=count
        readPage=page
      }
      const position=(readPage?'第 '+readPage+' 页，':'')+'已读 '+readCount+' 场。'
      if(state==='paused'){
        const allowed=value.canResume&&page===readPage&&count===readCount&&
          page>0&&retries<resumeDelays.length&&resumes<8
        if(allowed){
          display(position+'读取中断，稍后会从这里继续。')
          schedule('resume',resumeDelays[retries])
        }else{
          display(position+'读取已暂停。可在来源页点「继续读取」。')
          schedule('progress',1900)
        }
        return
      }
      if(state==='resumed'){
        display(position+'正在继续读取…')
      }else if(Date.now()-lastChange>60000){
        display(position+'来源站仍在处理，请保留此页。')
      }else display(readCount?position+'正在读取…':'正在生成年度战绩，请稍候。')
      schedule('progress',1100)
      return
    }
    if(state==='verification'){
      display('请按来源网页的提示完成验证，完成后会自动继续。')
      schedule(acknowledged?'progress':'ready',1500)
      return
    }
    if(state==='form'&&!acknowledged){schedule('fill',50);return}
    if(state==='filled'&&!acknowledged){
      acknowledged=true
      schedule('submit',150)
      return
    }
    if(state==='submitted'){
      acknowledged=true
      display('正在生成年度战绩，请稍候。')
    }else if(state==='formError'||state==='waiting'&&Date.now()-started>6000){
      acknowledged=true
      display(readCount?'已读 '+readCount+' 场，等待来源页继续。':
        state==='formError'?'请核对来源页中的游戏 ID。':'正在等待来源页返回战绩，请勿重复提交。')
    }else if(state==='loading'&&!acknowledged&&Date.now()-started>45000){
      finish(null,errors.network)
      return
    }
    schedule(acknowledged?'progress':'ready',acknowledged?1150:430)
  }
  function start(id,available=0,position='',history=false){
    if(phase)return false
    generation++
    phase='start'
    started=lastChange=Date.now()
    readCount=readPage=resumes=retries=0
    previous=available
    prefix=position
    managing=history
    historyClicked=false
    acknowledged=false
    target=id
    send({cmd:'open',previous,history})
    display(history?'正在查看海斗实验室的本机查询历史…':'正在打开海斗实验室的免登录年报…')
    schedule(history?'history':'ready',350)
    return true
  }
  return {start,receive,manageHistory:()=>start('',0,'',true)}
}
if(typeof module!=='undefined')module.exports=guestQuery
