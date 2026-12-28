// Use the original Sona engine already shipped with the diary. Rank the entire team,
// including unidentified allies. Never infer who played a seat from a nickname alone.
function matchHonors(game) {
  const board=game.board
  if(!Array.isArray(board)||board.length!==10||!board[0]?.[0])return null
  const allies=board.map((row,i)=>({row,i})).filter(({row})=>row[0]===board[0][0])
  if(allies.length!==5)return null
  const participants=board.map(([teamId,kills,deaths,assists,totalDamageDealtToChampions,totalDamageTaken,
      damageSelfMitigated,totalHealsOnTeammates,totalDamageShieldedOnTeammates,timeCCingOthers,damageDealtToTurrets,
      timePlayed,early,afk],i)=>({puuid:String(i),championId:i?0:game.h,teamId,kills,deaths,assists,
      totalDamageDealtToChampions,totalDamageTaken,damageSelfMitigated,totalHealsOnTeammates,
      totalDamageShieldedOnTeammates,timeCCingOthers,damageDealtToTurrets,timePlayed,early,afk,win:teamId===board[0][0]?game.w:!game.w}))
  const gameData={json:{gameMode:'KIWI',gameDuration:game.sec,gameId:game.t,participants}}
  const context=buildGameContext(participants)
  const side=buildTeamContext(allies.map(a=>participants[a.i]))
  const scores=allies.map(({i})=>{
    const value=calculateHexMayhemGameScore(gameData,String(i))
    if(!value)return null
    const raw=calculateComposite(calculateBreakdown(participants[i],side,context))
    return {i,single:value.score,raw}
  })
  if(scores.some(v=>!v||!Number.isFinite(v.raw)))return null
  const sorted=scores.slice().sort((a,b)=>b.raw-a.raw)
  if(sorted[0].raw===sorted[1].raw)return null
  const matches=player=>allies.filter(({row,i})=>i!==0&&row[1]===player.k&&row[2]===player.d&&
    row[3]===player.a&&row[4]===player.dmg&&row[5]===player.taken)
  const seats=new Map([[0,0]])
  for(const v of game.team||[]){
    if(v.i<=0)continue
    const found=matches(v)
    if(found.length===1)seats.set(v.i,found[0].i)
  }
  return new Map([...seats].map(([id,i])=>{
    const first=i===sorted[0].i
    return [id,{single:scores.find(s=>s.i===i).single,mvp:first&&game.w,svp:first&&!game.w}]
  }))
}
