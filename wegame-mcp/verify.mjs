import path from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {loadBatches,verify,parseRows,listRows} from './evidence.mjs'

const root=path.resolve(process.argv[2])
const data=loadBatches(root)
const matched=listRows(data,{verifiedOnly:true})
const count=matched.filter(r=>r.badge==='MVP'||r.badge==='SVP').length
const client=new Client({name:'haidou-verify',version:'1.0.0'})
const transport=new StdioClientTransport({
  command:process.execPath,args:[fileURLToPath(new URL('./server.mjs',import.meta.url)),root]
})
await client.connect(transport)
try {
 const tools=await client.listTools()
 assert.equal(tools.tools.length,3)
 assert(tools.tools.every(t=>t.annotations.readOnlyHint&&!t.annotations.openWorldHint))
 const call=async (name,args={})=>{
   const reply=await client.callTool({name,arguments:args})
   assert(!reply.isError,JSON.stringify(reply.content))
   assert(!/#\d{3,}/.test(JSON.stringify(reply.structuredContent)))
   return reply.structuredContent
 }
 const status=await call('wegame_import_status')
 assert.equal(status.medals,count)
 assert.equal(status.members,data.index.members.length)
 const table=await call('wegame_badge_totals',{sharedOnly:false})
 for(const p of table.players){
   const filtered=matched.filter(r=>r.member===p.member)
   assert.equal(p.verified,filtered.length)
   assert.equal(p.confirmedMVP,filtered.filter(r=>r.badge==='MVP').length||(p.complete?0:null))
   assert.equal(p.confirmedSVP,filtered.filter(r=>r.badge==='SVP').length||(p.complete?0:null))
 }
 for(const from of ['wegame','phone']){
   const rows=await call('wegame_match_list',{source:from,limit:1,sharedOnly:false})
   assert.equal(rows.count,matched.filter(r=>[from,'both'].includes(r.source)).length)
   if(rows.count>1)assert.equal(rows.next,1)
 }
 console.log('MCP',JSON.stringify(status),JSON.stringify(table.players[0]))
 const example=data.index.matches.find(g=>g.players.length>1)
 const [p,q]=example.players
 const row=(p,status)=>[example.time,p.hero,[p.k,p.d,p.a].join('/'),status,data.index.members[p.i]].join(',')
 const kind=example.w?'MVP':'SVP'
 const clean={...data.index,original:[]}
 const test=lines=>verify(clean,parseRows(lines.join('\n')))
 const unique=test([row(p,kind),row(p,kind)])
 assert.equal(unique.badges.length,1)
 assert.equal(unique.duplicates,1)
 assert.equal(test([row(p,kind),row(q,kind)]).badges.length,0)
 assert.equal(test([row(p,kind),row(p,'无')]).badges.length,0)
 assert.equal(test([row(p,example.w?'SVP':'MVP')]).badges.length,0)
 assert.equal(test([row(p,kind).replace(/\d+\/\d+\/\d+/,'99/99/99')]).badges.length,0)
 assert.equal(test([row(p,kind)+',bad']).badges.length,0)
 console.log('PASS stdio tools, two sources, friend identity, duplicate, conflict, losing side, KDA, malformed rows')
} finally {await client.close()}
