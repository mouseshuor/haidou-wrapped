import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import examples from '../examples/season.cjs'

const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)))
const read=file=>fs.readFileSync(path.join(root,file),'utf8').replaceAll('\r\n','\n')
const bytes=file=>fs.readFileSync(path.join(root,file))
const data=(content,mime='image/webp')=>'data:'+mime+';base64,'+content.toString('base64')
const escape=value=>JSON.stringify(value).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')
const flag=process.argv.indexOf('--personal')
const personal=flag!==-1
const target=process.argv[2]
if(!['android','windows','edge'].includes(target))throw Error('Expected android, windows or edge')
const folder=personal?fs.realpathSync(path.resolve(process.argv[flag+1])):path.join(root,'outputs')
const relative=path.relative(fs.realpathSync(root),folder)
if(personal&&!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative))throw Error('Keep custom IDs outside the repository.')
const role=personal?JSON.parse(fs.readFileSync(path.join(folder,'role.json'),'utf8')):null
const roster=[]
if(role){
  if(typeof role.id!=='string'||!/^[^#<>]{1,64}#[^#\s<>]{1,16}$/.test(role.id)||typeof role.region!=='string')throw Error('Invalid role')
  if(!roster.includes(role.id))roster.unshift(role.id)
  const shortcuts=path.join(folder,'shortcuts.json')
  if(fs.existsSync(shortcuts)){
    const saved=JSON.parse(fs.readFileSync(shortcuts,'utf8'))
    if(!Array.isArray(saved)||saved.length>10||saved.some(id=>typeof id!=='string'||!/^[^#<>]{1,64}#\d{1,12}$/u.test(id)))throw Error('Invalid local shortcuts')
    for(const id of saved)if(!roster.includes(id))roster.push(id)
    if(roster.length>10)throw Error('Too many local shortcuts')
  }
}
const output=path.join(folder,'guest',target)
fs.mkdirSync(output,{recursive:true})
execFileSync(process.execPath,['annual/build.mjs'],{cwd:path.join(root,'source'),stdio:'inherit'})
const binary=bytes('source/atlas.bin')
const start=binary.readUInt32LE(0)+4
const index=JSON.parse(binary.subarray(4,start))
const image=key=>binary.subarray(start+index[key].offset,start+index[key].offset+index[key].length)
const icons={},artNames={}
for(const [key,entry]of Object.entries(index)){
  if(/^c\d+$/.test(key))icons[key]=['',data(image(key))]
  if(!/^s\d+-[01]$/.test(key))continue
  artNames[key]=entry.title
  fs.writeFileSync(path.join(output,key+'.txt'),image(key).toString('base64'))
}
const boot={platform:target,roster,examples:examples.buildExamples(),icons,artNames,names:{heroes:JSON.parse(read('source/names.json')).heroes}}
if(personal)boot.defaultRole={id:role.id,region:role.region}
let faces=''
for(const [name,font]of [['PortalHeavy','Hanzi900'],['PortalDigits','Grotesk900'],['PortalText','Hanzi680']]){
  fs.writeFileSync(path.join(output,font+'.woff2'),bytes('source/annual/fonts/'+font+'.woff2'))
  faces+='@font-face{font-family:'+name+';src:url(./'+font+'.woff2) format("woff2");font-display:swap}\n'
}
const params={
  VERSION:JSON.parse(read('guest/manifest.json')).version,
  MARK:data(Buffer.from(read('source/v2/fluff.svg')),'image/svg+xml'),
  HERO:data(image('s4-0')),
  CSS:faces+['web/home.css','guest/layout.css','guest/home.css'].map(read).join('\n'),
  BOOT:escape(boot),
  LOGIC:['web/records.js','web/journal.js','source/annual/pair-stats.js','web/connections.js','web/report-viewer.js',
    'guest/data.js','guest/library.js','guest/manage.js','guest/query.js',...(target==='android'?['android/bridge.js']:target==='edge'?['guest/edge-bridge.js']:[]),'guest/client.js'].map(read).join('\n')
}
let html=read('guest/index.html').replace(/@@([A-Z]+)@@/g,(_,name)=>{
  if(!Object.hasOwn(params,name))throw Error('Unknown portal marker '+name)
  return params[name]
})
if(!personal&&(boot.roster.length||boot.defaultRole))throw Error('Public releases must start empty')
if(/"combos":|"journal":|"matches":|haidou\.wg\.v/.test(JSON.stringify(boot)))throw Error('Unexpected match data')
if(JSON.stringify(boot.examples).includes('#'))throw Error('Example summaries must contain no game tags')
if(target==='edge'){
  const actions='<dialog id="remotePanel"><h2>正在读取公开年报</h2><p role="status"></p><div id="remoteControls"></div></dialog>'
  const css='#remotePanel p{white-space:pre-line}#remoteControls{display:flex;flex-wrap:wrap;gap:12px}#remoteControls button{background:#e4d8ff;color:#28105d;border-radius:10px;padding:10px 15px}#remoteControls button:hover{background:#321986;color:white}'
  const header='<script id="bootstrap" type="application/json">'+params.BOOT+'</script>'
  html=html.replace(/<meta http-equiv="Content-Security-Policy"[^>]+>/,'')
    .replace('</style>',css+'</style>')
    .replace(header,()=>actions+header)
    .replace('<script>'+params.LOGIC+'</script>','<script src="client.js"></script>')
  for(const name of ['manifest.json','open.js','read.js'])fs.writeFileSync(path.join(output,name),read('guest/'+name))
  fs.writeFileSync(path.join(output,'client.js'),params.LOGIC)
  fs.copyFileSync(path.join(root,'android/res/mipmap-xxhdpi/ic_launcher.png'),path.join(output,'icon.png'))
  const viewer=read('source/annual.bundle')
    .replace(/%%(RECORD|ART|NAMES|TOOLS)%%/g,'{}')
    .replace("<script>'use strict'",`<script>'use strict'
    function loadFromPortal(event){
      if(event.source!==window.parent||event.data?.type!=='report'||!event.data?.chunks)return
      window.removeEventListener('message',loadFromPortal)
      const chunks=event.data.chunks
      for(const [key,slot]of [['RECORD','source'],['ART','atlas'],['NAMES','names'],['TOOLS','tools']]){
        document.getElementById(slot).textContent=JSON.stringify(chunks[key])
      }
      launchStory()
    }
    window.addEventListener('message',loadFromPortal)
    window.parent.postMessage('haidou:edge','*')
    function launchStory(){`)
    .replace('</script></body></html>','}</script></body></html>')
  if(!viewer.includes('function launchStory()')||!html.includes('src="client.js"'))throw Error('Invalid extension payload')
  fs.writeFileSync(path.join(output,'viewer.html'),viewer)
}
fs.writeFileSync(path.join(output,'index.html'),html)
fs.writeFileSync(path.join(output,'recap.txt'),bytes('source/annual.bundle'))
fs.writeFileSync(path.join(output,'public-report.js'),read('guest/source.js').split("if(typeof module!=='undefined')")[0])
for(const [source,out]of [['LICENSE.txt','LICENSE.txt'],['source/v2/headline-license.txt','font-license.txt'],['source/v2/inter-tight-license.txt','digits-license.txt']]){
  fs.writeFileSync(path.join(output,out),bytes(source))
}
console.log('No-login client:',target,roster.length,'saved game IDs, two fictional previews, no match history')
