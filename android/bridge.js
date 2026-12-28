function installMobileSave(port){
  let job=null
  const get=id=>document.getElementById(id)
  const save=get('save')
  function stop(){
    job=null
    save.disabled=false
    save.removeAttribute('aria-busy')
  }
  window.onReportSave=async data=>{
    const event={data}
    if(!job||!port)return
    if(event.data!=='next'){stop();return}
    try{
      const bytes=new Uint8Array(await job.blob.slice(job.offset,job.offset+98304).arrayBuffer())
      let text=''
      for(let i=0;i<bytes.length;i+=4096)text+=String.fromCharCode(...bytes.subarray(i,i+4096))
      job.offset+=bytes.length
      port.postMessage('chunk:'+btoa(text))
    }catch{
      port.postMessage('cancel')
      stop()
    }
  }
  window.haidouSave=(blob,name)=>{
    if(!port||job)return
    const format=blob.type==='image/png'?'png':'html'
    job={blob,offset:0}
    save.disabled=true
    save.setAttribute('aria-busy','true')
    port.postMessage('begin:'+JSON.stringify({format,length:blob.size,name:name.replace(/\.[a-z]+$/i,'')}))
  }
  window.addEventListener('message',event=>{
    if(event.source!==get('book').contentWindow)return
    if(event.data==='haidou:ready'){
      get('book').contentWindow.postMessage('haidou:android','*')
    }else if(event.data?.type==='haidou:png'&&event.data.blob?.type==='image/png'&&typeof event.data.name==='string'){
      window.haidouSave(event.data.blob,event.data.name)
    }
  })
}
