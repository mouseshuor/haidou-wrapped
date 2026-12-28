let submitted=false
let cleared=false
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if(sender.id!==chrome.runtime.id||sender.url!==chrome.runtime.getURL('index.html'))return
  if(message?.kind==='confirm-page'){
    return reply(/^\/jicha\/report\/?$/.test(location.pathname))
  }
  if(message?.kind!=='guest-report')return
  try{
    const params=message.params
    if(!params||!['ready','fill','submit','progress','resume','history','clearHistory'].includes(params.op))return
    if(params.op==='clearHistory'){
      if(cleared)return reply({state:'historyManual'})
      cleared=true
    }
    if(params.op==='submit'){
      if(submitted)return reply({state:'waiting'})
      submitted=true
    }
    reply(readGuestReport(params))
  }catch{reply({state:'layout'})}
})
