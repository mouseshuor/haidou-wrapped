const agent=navigator.userAgent
const platform=/Android/i.test(agent)?'android':/Windows/i.test(agent)?'windows':'edge'
const links=document.querySelector('.platforms')
const primary=document.querySelector('.downloads .primary')
const selected=links.querySelector('[data-os="'+platform+'"]')
primary.href=selected.href
primary.textContent='下载'+(platform==='edge'?'浏览器扩展':' '+selected.textContent)+' ↓'
selected.remove()
const year=new Date(Date.now()+8*3600000).getUTCFullYear()
const printed=document.getElementById('printedYear')
printed.textContent=printed.dataset.year=year