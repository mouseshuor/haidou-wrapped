// Offline annual exporter, based on the Windows reader's file format.
// Only read the structured payload inside existing reports; don't load or run their scripts.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {gzipSync} from 'node:zlib'
const home=path.dirname(fileURLToPath(import.meta.url))
const read=file=>fs.readFileSync(path.join(home,file),'utf8')
const safe=x=>JSON.stringify(x).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')
const [output,friendDir,...files]=process.argv.slice(2)
let badges=[]
const badgeArg=files.indexOf('--badges')
if(badgeArg>=0){
  const [,file]=files.splice(badgeArg,2)
  const rows=JSON.parse(fs.readFileSync(file,'utf8'))
  if(!Array.isArray(rows)||rows.length>5000)throw Error('Invalid mobile history.')
  badges=rows.map(({t,h,k,d,a,w,badge,member,source})=>({
    t,h,k,d,a,w,badge,member,source:source||'phone'
  }))
}
let selectedNames=null
const selection=files.findIndex(f=>f==='--members')
if(selection>=0){
  const [,listPath]=files.splice(selection,2)
  selectedNames=JSON.parse(fs.readFileSync(listPath,'utf8'))
  if(!Array.isArray(selectedNames)||!selectedNames.length||selectedNames.some(x=>typeof x!=='string'||!x))throw Error('Invalid member selection.')
}
if(!output||!friendDir||files.length<1||files.length>2) throw Error('Usage: node source/export-year.mjs output.html <friends-folder|-> input.html [squad.html] [--members names.json] [--badges verified.json]')
let profile=null,party=null
for(const file of files){
  const html=fs.readFileSync(file,'utf8')
  const block=html.match(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/)
  if(!block)throw Error('Select a Haidou Diary solo or group report.')
  const value=JSON.parse(block[1])
  if(!Array.isArray(value.games)||!value.games.length||value.games.length>1000 ||
    value.games.some(g=>typeof g.w!=='boolean'||!(g.t>0)))throw Error('No valid matches.')
  if(value.kind==='squad'){
    if(party||!value.roster?.length)throw Error('Use just one group report.')
    party=value
  }else{
    if(profile||!value.player)throw Error('Use just one solo report.')
    profile=value
  }
}
if(profile&&party) {
  const reference=new Map(profile.games.map(g=>[g.t,g]))
  const overlap=party.games.filter(g=>reference.has(g.t))
  if(profile.player!==party.roster[0]||Boolean(profile.demo)!==Boolean(party.demo)||!overlap.length||
    overlap.some(g=>g.team.find(p=>p.i===0)?.h!==reference.get(g.t).h||g.w!==reference.get(g.t).w))
    throw Error('These reports do not describe the same account and period.')
}
const publicData=[]
if(friendDir!=='-'){
  const get=name=>JSON.parse(fs.readFileSync(path.join(friendDir,name+'.json'),'utf8').replace(/^\uFEFF/,''))
  const roster=get('roster')
  if(roster.player!==(profile?.player||party.roster[0])||get('done').friends!==roster.members.length)throw Error('Check the account and friend export.')
  for(const member of roster.members){
    if(!(Number.isInteger(member.number)&&member.number>0))throw Error('Invalid contact')
    const record=get('friend-'+String(member.number).padStart(3,'0'))
    if(record.number!==member.number||typeof record.name!=='string')throw Error('Mismatched entry')
    publicData.push({name:record.name,status:record.status,games:record.status==='ok'?record.games:[]})
  }
}
if(selectedNames) {
  if(!profile||!party)throw Error('Use a matched profile and team report for a member edition.')
  const chosen=selectedNames.map(name=>party.roster.indexOf(name))
  if(chosen.some(i=>i<1)||new Set(chosen).size!==chosen.length)throw Error('Some members were not found.')
  const keys=[0,...chosen]
  const nick=s=>s.split('#')[0]
  party.roster=keys.map(i=>nick(party.roster[i]))
  party.games=party.games.map(g=>({...g,team:g.team.filter(p=>keys.includes(p.i)).map(p=>({...p,i:keys.indexOf(p.i)})),vs:(g.vs||[]).filter(i=>keys.includes(i)).map(i=>keys.indexOf(i))}))
  profile.player=nick(profile.player)
  for(const g of profile.games)g.mates=g.mates.filter(m=>selectedNames.includes(m)).map(nick)
  const selected=publicData.filter(f=>selectedNames.includes(f.name)).map(f=>({...f,name:nick(f.name)}))
  publicData.splice(0,publicData.length,...selected)
  if(new Set(party.roster).size!==party.roster.length)throw Error('Duplicate display names in this selection.')
}
if(badges.length){
  if(!profile)throw Error('Badge records require a profile.')
  const nick=value=>String(value).split('#')[0]
  const owner=nick(profile.player)
  const roster=party?.roster.map(nick)||[owner]
  const played=new Map(profile.games.map(g=>[g.t,g]))
  const teams=new Map((party?.games||[]).map(g=>[g.t,g]))
  const seen=new Set(), recipients=new Set()
  for(const b of badges) {
    b.member=b.member||owner
    const id=roster.indexOf(b.member)
    const game=played.get(b.t), team=teams.get(b.t)
    const player=id===0?game:team?.team.find(p=>p.i===id)
    if(id<0||id!==roster.lastIndexOf(b.member)||!game||!player||
       game.w!==b.w||id>0&&team?.w!==b.w||!['h','k','d','a'].every(key=>player[key]===b[key])||
       !['none',b.w?'win':'loss'].includes(b.badge)||!['wegame','phone','both'].includes(b.source)){
      throw Error('Badge recipient, source or match is inconsistent with the selected team.')
    }
    const key=b.t+'-'+id
    if(seen.has(key)||b.badge!=='none'&&recipients.has(b.t))throw Error('Duplicate or conflicting match badge.')
    seen.add(key)
    if(b.badge!=='none')recipients.add(b.t)
  }
}
const tools={}
if(profile)tools.profile=gzipSync(read('report.html')).toString('base64')
if(party)tools.party=gzipSync(read('squad.html')).toString('base64')
const binary=fs.readFileSync(path.join(home,'atlas.bin'))
const start=4+binary.readUInt32LE(0)
const index=JSON.parse(binary.subarray(4,start).toString('utf8'))
const images={}
for(const [key,item]of Object.entries(index)) {
  if(key.startsWith('m'))continue
  const data=binary.subarray(start+item.offset,start+item.offset+item.length)
  images[key]=[item.title,'data:image/webp;base64,'+data.toString('base64')]
}
const embedded={'TOOLS':tools,'NAMES':JSON.parse(read('names.json')),'ART':images,'RECORD':{profile,party,publicData,badges}}
const html=read('annual.bundle').replace(/%%(TOOLS|NAMES|ART|RECORD)%%/g,(_,key)=>safe(embedded[key]))
fs.writeFileSync(output,html,{flag:'wx'})
console.log('Exported annual report:',profile?.games.length||0,party?.games.length||0,publicData.length,'members',fs.statSync(output).size,'bytes')
