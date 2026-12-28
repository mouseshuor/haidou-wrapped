import path from 'node:path'
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js'
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js'
import {z} from 'zod'
import {loadBatches, listRows, standings} from './evidence.mjs'

const directory=process.argv[2]
if(!directory)throw Error('需要指定已筛选的海斗战绩目录。')
const root=path.resolve(directory)
const annotations={readOnlyHint:true, destructiveHint:false, idempotentHint:true, openWorldHint:false}
const server=new McpServer({name:'haidou-wegame-badges',version:'1.0.0'})
const filter={
  member:z.string().trim().min(1).max(55).optional().describe('游戏昵称或“本人”。省略时查询所有已选成员。'),
  hero:z.string().trim().min(1).max(32).optional().describe('英雄简称，例如瑞兹、提莫、特朗德尔。'),
  day:z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/).optional().describe('北京时间，例如 2026-12 或 2026-12-26。'),
  source:z.enum(['wegame','phone']).optional().describe('只统计指定来源的实测标识。'),
  sharedOnly:z.boolean().default(true).describe('只看本人和已选好友同队的场次。')
}
const result=data=>({content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data})
function tool(name,title,description,inputSchema,callback) {
  server.registerTool(name,{title,description,inputSchema,annotations},async args=>{
    try{
      return result(callback(loadBatches(root),args))
    }catch{
      return {isError:true,content:[{type:'text',text:'无法读取本地对局索引或核对批次，请检查数据目录。'}]}
    }
  })
}
tool('wegame_badge_totals','海斗 · 勋章统计',
  '只统计实名单内已与本人战绩匹配的 MVP 和 SVP。未核实显示 null，覆盖不完整时次数是下限。不会使用手记评分估计。',filter,
  (data,args)=>({
    year:data.index.year,
    source:args.source||'all',
    players:standings(data,args),
    warning:data.officialMatches!==undefined?'使用已从 WeGame 逐局读取并核对的真实勋章，未计入手机和估算值。':'只计已导入的记录。complete 为 false 表示统计不完整。'
  }))
tool('wegame_match_list','海斗 · 逐局查询',
  '按北京时间倒序查询已选成员的英雄、战绩、胜负和实测勋章。支持按玩家、英雄、月份和来源筛选。',
  {...filter,verifiedOnly:z.boolean().default(true),offset:z.number().int().min(0).default(0),limit:z.number().int().min(1).max(100).default(30)},
  (data,args)=>{
    const rows=listRows(data,args)
    const stop=args.offset+args.limit
    return {count:rows.length,items:rows.slice(args.offset,stop),next:stop<rows.length?stop:null}
  })
tool('wegame_import_status','海斗 · 核对进度',
  '显示已核对的场次、勋章、重复和未通过核对的行号。只读固定目录，不读取账号或登录信息。',{},
  data=>({
    year:data.index.year,
    ownerGames:data.index.matches.length,
    sharedGames:data.index.matches.filter(m=>m.players.length>1).length,
    members:data.index.members.length,
    batches:data.batches,
    mode:data.mode||'local-imports',
    wegameMatches:data.officialMatches??0,
    observations:data.badges.length,
    medals:data.badges.filter(b=>b.badge!=='none').length,
    duplicates:data.duplicates,
    outsideRoster:data.outside,
    rejected:data.problems.length,
    review:data.problems.slice(0,50)
  }))
await server.connect(new StdioServerTransport())
