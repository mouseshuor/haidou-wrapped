// Single user-initiated lookup on the public report form. Reads only rendered
// report fields. The website is responsible for its own requests and controls.
function readGuestReport(command){
  'use strict'
  if(location.origin!=='https://www.haidoulab.cn'||!/^\/jicha\/report\/?$/.test(location.pathname))return {state:'navigation'}
  const by=sel=>document.querySelector(sel)
  const text=e=>(e?.innerText||'').trim()
  const visible=button=>{
    const bounds=button.getBoundingClientRect()
    const style=getComputedStyle(button)
    return bounds.width>0&&bounds.height>0&&style.visibility==='visible'&&style.opacity!=='0'
  }
  if(command.op==='history'||command.op==='clearHistory'){
    // Only the recent-search control on the public form. No account is submitted,
    // and neither the text of the history nor browser storage is copied out.
    if(!by('#rp-name')||!by('#rp-tag'))return {state:'loading'}
    const candidates=Array.from(document.querySelectorAll('button,[role="button"],a'))
      .filter(el=>text(el)==='清空'&&visible(el))
    for(const control of candidates){
      let panel=control.parentElement
      while(panel&&panel!==document.body&&panel.tagName!=='MAIN'){
        const label=text(panel)
        if(/在本机保留查询历史/.test(label)&&/最多\s*6\s*条/.test(label)){
          if(control.disabled||control.getAttribute('aria-disabled')==='true')return {state:'emptyHistory'}
          if(command.op==='clearHistory'){
            control.click()
            return {state:'historyClicked'}
          }
          return {state:/[#＃]\s*\d{1,12}\b/.test(text(document.body))?'hasHistory':'emptyHistory'}
        }
        panel=panel.parentElement
      }
    }
    const label=text(document.body)
    if(/在本机保留查询历史/.test(label)&&!/[#＃]\s*\d{1,12}\b/.test(label))return {state:'emptyHistory'}
    return {state:'historyManual'}
  }
  const normalized=s=>String(s||'').normalize('NFC').replace(/＃/g,'#').replace(/\s*#\s*/g,'#').trim().toLowerCase()
  const id=normalized(command.id)
  if(!/^[^#<>\x00-\x1f]{1,64}#\d{1,12}$/u.test(id))return {state:'invalid'}
  const user=by('.rp-player-info strong')
  const rows=by('.rp-card-table tbody')?.rows
  const status=text(by('#rp-hint'))
  const name=by('#rp-name'),tag=by('#rp-tag'),submit=by('#rp-btn')
  const content=text(document.body)
  const stopFlag=Symbol.for('haidou.pauseRequested')
  if(!document[stopFlag]){
    const control={manual:false}
    document[stopFlag]=control
    document.addEventListener('click',event=>{
      if(!event.isTrusted)return
      const target=event.target.closest?.('button,[role="button"]')
      const label=text(target).replace(/\s/g,'')
      if(label==='停止读取')control.manual=true
      if(label==='继续读取')control.manual=false
    },true)
  }
  const inputMatches=name&&tag&&normalized(name.value+'#'+tag.value)===id
  const progress=content.match(/已(?:经)?读(?:取)?\s*([\d,]+)\s*场/)
  const page=Number(content.match(/第\s*([\d,]+)\s*页/)?.[1].replaceAll(',','')||0)
  const count=Number(progress?.[1].replaceAll(',','')||0)
  const paused=/暂时中断|读取中断|暂时中止|读取暂停|已暂停/.test(content)
  // A paused page still has its original "generate" form. Never submit it
  // again. Use only the visible resume button for this exact ID and checkpoint.
  if(!rows?.length||paused){
    if(/安全验证|验证码|请完成验证|人机验证/.test(content))return {state:'verification'}
    if(/频繁|今日次数|访问受限|额度已用|限流|今日上限|请求过多|达到上限|冷却中/.test(content))return {state:'rate'}
    if(/未公开|隐藏.*战绩|战绩.*隐藏|生涯.*隐藏/.test(content))return {state:'private'}
    if(/查无|未找到|没有找到|无此角色|角色不存在|没有可用战绩|找不到该|未查询到/.test(content))return {state:'missing'}
    if(paused){
      const buttons=Array.from(document.querySelectorAll('button,[role="button"],input[type="button"]'))
      const resume=buttons.find(button=>{
        const label=(text(button)||button.value||'').replace(/\s/g,'')
        return label==='继续读取'&&visible(button)&&!button.disabled&&button.getAttribute('aria-disabled')!=='true'
      })
      if(!inputMatches)return {state:'mismatch'}
      const canResume=!!resume&&!!progress&&page>0&&!document[stopFlag].manual&&
        !/主动停止|手动暂停|已停止读取|已取消|稍后重试|请等待/.test(content)
      if(command.op==='resume'&&canResume&&page===command.page&&count===command.count){
        resume.click()
        return {state:'resumed',page,count}
      }
      return {state:'paused',page,count,canResume}
    }
    if(progress||/正在生成|停止读取|读取战绩中|校验中|正在核对/.test(content)){
      return {state:'reading',page,count}
    }
  }
  if(user&&rows?.length){
    if(normalized(text(user))!==id)return {state:'mismatch'}
    const scope=text(by('.rp-range'))
    const year=Number((scope+' '+text(by('h1'))).match(/\b20\d\d(?=-|年|\s)/)?.[0])
    const stated=Number(scope.match(/共\s*([\d,]+)\s*场/)?.[1].replaceAll(',',''))
    if(!year||!Number.isInteger(stated)||stated<1||stated>3000)return {state:'layout'}
    if(rows.length<stated)return {state:'reading',count:rows.length}
    if(rows.length!==stated)return {state:'layout'}
    const region=text(by('.rp-player-info span')).split(/[·|｜]/)[0].trim().slice(0,28)
    const data=[]
    let errors=0
    for(const row of rows){
      const cells=row.cells
      const pick=(sel,i)=>row.querySelector(sel)||cells[i]
      const when=text(pick('.rp-when',0)).match(/^(?:(20\d\d)[-.\/])?(\d{1,2})[-.\/](\d{1,2})\s+(\d\d?):(\d\d)$/)
      const hero=pick('.rp-who',1)
      const image=hero?.querySelector('img')
      const icon=image?.currentSrc||image?.src||image?.getAttribute('data-src')||''
      const champion=Number(icon.match(/\/champion\/(\d+)\.(?:webp|png|jpg)(?:\?|$)/i)?.[1])
      const outcome=text(pick('.rp-outcome',2))
      const kda=text(pick('.rp-kda-cell',3)).replace(/\s/g,'').match(/^(\d+)\/(\d+)\/(\d+)$/)
      const damage=text(pick('.rp-damage-cell',5)).replace(/[,，\s]/g,'').match(/^(\d+(?:\.\d+)?)(万|[Kk])?$/)
      const duration=text(pick('.rp-duration',6)).match(/^(?:(\d+):)?(\d+):(\d{2})$/)
      if(!when||!champion||!['胜','负','胜利','失败'].includes(outcome)||!kda||!duration){errors++;continue}
      const stamp=Date.UTC(+(when[1]||year),Number(when[2])-1,+when[3],+when[4]-8,+when[5])
      const sec=Number(duration[1]||0)*3600+Number(duration[2])*60+Number(duration[3])
      const dmg=damage?Math.round(+damage[1]*(damage[2]==='万'?10000:damage[2]?1000:1)):0
      const score=Number.parseFloat(text(pick('.rp-performance',4)))
      data.push([stamp,sec,outcome.startsWith('胜')?1:0,champion,+kda[1],+kda[2],+kda[3],dmg,Number.isFinite(score)?score:null])
    }
    if(!data.length||errors>Math.max(2,stated*.05))return {state:'layout'}
    const frequent=[]
    for(const box of document.querySelectorAll('.rp-social-row')){
      const label=text(box.querySelector('.rp-social-info strong'))
      const stats=text(box.querySelector('.rp-social-info small')).replace(/,/g,'')
      const same=stats.match(/同队\s*(\d+)/)
      const other=stats.match(/对手\s*(\d+)/)
      const rate=text(box.querySelector('.rp-social-wr b')).match(/(\d+(?:\.\d+)?)%/)
      if(label&&same&&other&&Number(same[1])>0)frequent.push([label.split('#')[0].slice(0,64),+same[1],+other[1],rate?+rate[1]:null])
    }
    const missing=text(by('main')).match(/数据缺失\s*(\d+)\s*场/)
    return {state:'result',year,region,stated,errors,missing:missing?+missing[1]:0,rows:data,frequent:frequent.slice(0,12)}
  }
  if(/生成失败|请求失败|服务异常|数据获取失败|回源失败|稍后重试/.test(status+' '+content))return {state:'provider'}
  if(!name||!tag||!submit||!submit.getBoundingClientRect().width)return {state:'loading'}
  if(command.op==='ready')return {state:'form'}
  if(command.op==='fill'){
    const values=command.id.split('#')
    for(const [i,input] of [name,tag].entries()){
      input.value=values[i]
      input.dispatchEvent(new Event('input',{bubbles:true}))
      input.dispatchEvent(new Event('change',{bubbles:true}))
    }
    return {state:normalized(name.value+'#'+tag.value)===id?'filled':'formError'}
  }
  if(command.op==='submit'){
    if(!inputMatches||submit.disabled)return {state:'formError'}
    if(!text(submit).includes('生成总结'))return {state:'formError'}
    submit.click()
    return {state:'submitted'}
  }
  return {state:'waiting'}
}
if(typeof module!=='undefined')module.exports=readGuestReport
