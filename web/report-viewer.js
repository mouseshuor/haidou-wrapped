// The same in-memory report renderer is used by all clients.
function createReportViewer(boot,feedback){
  const $=id=>document.getElementById(id)
  const media=new Map()
  let workTimer,downloadName='',reportFile=null,lastReport=null,templateTask,edgeRecord=null
  const bytes=b64=>Uint8Array.from(atob(b64),ch=>ch.charCodeAt(0))
  const escaped=value=>JSON.stringify(value).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')
  const url=path=>new URL(path,document.baseURI).href
  async function template(){
    if(boot.template)return new TextDecoder().decode(bytes(boot.template))
    const response=await fetch(url('recap.txt'),{credentials:'omit'})
    if(!response.ok)throw Error('回顾模板加载失败。请稍后重试。')
    return response.text()
  }
  async function imageFor(k){
    if(boot.art?.[k])return boot.art[k]
    if(boot.template||!/^s\d+-(0|1)$/.test(k))return null
    if(media.has(k))return media.get(k)
    if(window.haidouArt){
      if(!Object.hasOwn(boot.artNames,k))return null
      const data=await window.haidouArt(k)
      const img=[boot.artNames[k]||'',data]
      media.set(k,img)
      return img
    }
    const response=await fetch(url('illustrations/'+k+'.webp'),{credentials:'omit'})
    if(!response.ok)return null
    const data=new Uint8Array(await response.arrayBuffer())
    let value=''
    for(let start=0;start<data.length;start+=8192)value+=String.fromCharCode(...data.subarray(start,start+8192))
    const image=[boot.artNames[k]||'','data:image/webp;base64,'+btoa(value)]
    media.set(k,image)
    return image
  }
  async function compose(record){
    const atlas={...boot.icons}
    const heroes=new Set(record.players.flatMap(p=>[p.main.id,p.award?.h]).filter(Boolean))
    for(const id of [record.winHero,record.monthHero,record.signature?.id,record.damageDay?.h]){
      if(id)heroes.add(id)
    }
    for(const row of record.favorites||[])heroes.add(row.id)
    templateTask??=template()
    const [source]=await Promise.all([templateTask,...[...heroes].flatMap(id=>[0,1].map(async n=>{
      const k='s'+id+'-'+n
      const art=await imageFor(k)
      if(art)atlas[k]=art
    }))])
    const chunks={RECORD:record,ART:atlas,NAMES:boot.names,TOOLS:{}}
    if(boot.platform==='edge')edgeRecord=chunks
    return source.replace(/%%(RECORD|ART|NAMES|TOOLS)%%/g,(_,k)=>escaped(chunks[k]))
  }
  function working(on){
    $('work').hidden=!on
    $('generate').disabled=on
    if(!on)clearTimeout(workTimer)
  }
  function leave(){
    $('book').removeAttribute('src')
    if(lastReport)URL.revokeObjectURL(lastReport)
    lastReport=null
    reportFile=null
    $('viewer').hidden=true
    $('home').hidden=false
    working(false)
    document.title='海斗年度回顾'
    const returnButton=$('generate').offsetWidth?$('generate'):$('lookup')
    returnButton?.focus({preventScroll:true})
  }
  $('back').onclick=leave
  $('save').onclick=()=>{
    if(!lastReport)return
    if(window.haidouSave)return window.haidouSave(reportFile,downloadName)
    const a=document.createElement('a')
    a.href=lastReport
    a.download=downloadName
    document.body.append(a);a.click();a.remove()
  }
  window.addEventListener('message',event=>{
    if(event.source===$('book').contentWindow&&event.data==='haidou:edge'&&edgeRecord){
      event.source.postMessage({type:'report',chunks:edgeRecord},'*')
      edgeRecord=null
    }
    if(event.source===$('book').contentWindow&&event.data==='haidou:ready'){
      working(false)
      $('book').focus()
    }
  })
  async function renderReport(summary){
    const name=summary.players[0].name
    const others=summary.players.length-1
    working(true)
    try{
      const report=await compose(summary)
      reportFile=new Blob([report],{type:'text/html;charset=utf-8'})
      lastReport=URL.createObjectURL(reportFile)
      downloadName='海斗年度回顾-'+(summary.example?'模拟示例-':'')+name.replace(/[\\/:*?"<>|]/g,'_')+'-'+summary.year+'.html'
      document.title=name+'的海斗年度回顾'
      $('viewTitle').textContent=summary.example?'示例 · 模拟数据':name+(others?' 和 '+others+' 位好友':'')+' · '+summary.year
      $('viewer').hidden=false
      $('home').hidden=true
      $('book').src=boot.platform==='edge'?'viewer.html':lastReport
      workTimer=setTimeout(()=>{
        if(!$('work').hidden){
          leave()
          feedback('回顾打开超时。请换用新版 Edge 或 Chrome 再试。')
        }
      },35000)
    }catch(err){
      templateTask=null
      working(false)
      feedback('回顾素材未能加载，请重新打开应用后再试。')
    }
  }
  return renderReport
}
