// A wish is a combination actually played on one champion in a single game.
function wish() {
  const combos = new Map()
  for (const game of G) {
    const ids = [...new Set(game.aug.map(String))].sort().slice(0, 6)
    for (let mask = 1; mask < 2 ** ids.length; mask++) {
      const set = ids.filter((_, i) => mask & (1 << i))
      if (set.length < 2 || set.length > 4) continue
      const key = game.h + ':' + set.join(',')
      if (!combos.has(key)) combos.set(key, {h:game.h, set, games:[]})
      combos.get(key).games.push(game)
    }
  }
  const illustrated = [...combos.values()].filter(x => skins(x.h).length)
  const repeated = illustrated.filter(x => x.games.length > 1)
  if (!repeated.length) return illustrated.sort((x, y) => y.set.length - x.set.length)[0]
  return repeated.sort((x, y) =>
    y.set.length - x.set.length || y.games.length - x.games.length || add(y.games, 'a') - add(x.games, 'a')
  )[0]
}

function comboStory(fallback) {
  const combo = wish()
  if (!combo) {
    sheet('dream', '梦想成真', '许个愿吧。', '<p>还没有可展示的组合。选一位英雄和几枚海克斯，查查有没有在同一局里拿齐。</p>',
      album(fallback), more('dream', '查找组合'))
    return
  }
  const {games, set, h} = combo
  const count = games.length
  const heading = `${['', '', '两个', '三个', '四个'][set.length]}愿望，<br><em>一局实现。</em>`
  const results = games.slice(-2).map(g => `<div><span>${stamp(g)}</span><b>${kda(g)}</b></div>`).join('')
  sheet('dream', '梦想成真', heading,
    `<p>用<strong>${label(h)}</strong>时，你有 ${count} 局拿齐了这 ${set.length} 枚海克斯。</p>` + chips(set) +
    vals([[count, '凑齐的局数'], [pct(win(games), count), '胜率'], [add(games, 'a'), '累计助攻']]),
    album(h) + `<div class="slip pairs">${results}</div>`, more('dream', '查看或更换组合'))
  $('#dream .more').addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('diarywish', {detail:[String(h), ...set]}))
  })
}

function highlightStory() {
  const pentas = G.filter(g => g.penta > 0)
  const fights = pentas.length ? pentas : [peak('k')]
  const bestFight = topBy(fights, 'k')
  const heading = pentas.length
    ? `五杀！<br>你拿了 <em>${sum('penta')} 次。</em>`
    : `这一局，<br>拿下 <em>${bestFight.k} 杀。</em>`
  const reel = fights.map((g, i) => `<button data-fight="${i}" title="${label(g.h)} · ${day(g)} ${clock(g)}">
    <img src="${icon(g.h)}" alt="${label(g.h)}"><small>${day(g).slice(5)}</small>
  </button>`).join('')
  sheet('penta', pentas.length ? '五杀高光' : '击杀高光', heading,
    `<p id="moment"></p><div class="reel">${reel}</div><div id="loot"></div>`,
    album(bestFight.h) + '<div id="fight"></div>', more('leaders', '队内第一与五杀明细'))

  function fight(g) {
    all('[data-fight]').forEach((b, i) => b.setAttribute('aria-pressed', fights[i] === g))
    const moment = pentas.length
      ? `${day(g)}，你用<strong>${label(g.h)}</strong>打出 ${g.k} 次击杀。`
      : `${day(g)}，你用<strong>${label(g.h)}</strong>创下这段记录的单局击杀纪录。`
    $('#moment').innerHTML = moment
    $('#loot').innerHTML = `<h4>${label(g.h)}的海克斯</h4>` + chips(g.aug)
    $('#fight').innerHTML = mini(g, label(g.h) + (g.penta ? ' · 五杀 × ' + g.penta : ''))
    paint($('#penta .album'), g.h)
  }
  all('[data-fight]').forEach((b, i) => b.onclick = () => fight(fights[i]))
  fight(bestFight)
}

function strengthStory() {
  const rated = scores.length > 0
  const data = rated ? scores : history
  const points = data.map(r => r.score)
  const hi = Math.max(...points)
  const low = rated ? Math.min(...points, 2400) - 40 : 0
  const high = rated ? Math.max(hi, 2600) + 40 : 100
  const bestIndex = points.indexOf(hi)
  const unit = rated ? '' : '%'
  const bestGame = data[bestIndex].g
  const x = i => points.length === 1 ? 250 : 10 + 480 * i / (points.length - 1)
  const y = v => 178 - (v - low) * 158 / (high - low)
  const line = points.map((v, i) => x(i).toFixed(2) + ',' + y(v).toFixed(2)).join(' ')
  const ref = y(rated ? 2500 : 50)
  const graph = `<svg viewBox="0 0 500 194" class="curve" aria-hidden="true">
    <polygon points="${x(0)},185 ${line} ${x(points.length - 1)},185"/>
    <path d="M10 ${ref}H490" stroke="currentColor" opacity=".35" stroke-dasharray="4 5"/>
    <polyline points="${line}" stroke-width="2.7" stroke-linejoin="round" fill="none"/>
    <path id="mark" stroke="currentColor" opacity=".58" stroke-dasharray="3 4"/>
    <circle id="selectedDot" r="7" stroke="#fff" stroke-width="3" fill="currentColor"/>
  </svg>
  <div class="dates"><span>${day(data[0].g)}</span><b id="scoreLabel"></b><span>${day(data.at(-1).g)}</span></div>
  <input type="range" id="diaryPoint" aria-label="逐局查看走势" min="0" max="${points.length-1}" value="${bestIndex}" ${points.length === 1 ? 'disabled' : ''}>`
  const desc = rated ? '战力由 Sona 算法估算，官方隐藏分不可见。' : '完整面板不足，以最近 10 局胜率显示走势。不足 10 局时按实际局数计算。'
  sheet('form', '状态曲线', rated ? '战力峰值，<br><em>' + num(hi) + '。</em>' : '最高胜率，<br><em>' + hi + '%。</em>',
    `<p>${day(bestGame)}，你用<strong>${label(bestGame.h)}</strong>打完这局，${rated ? '估算战力' : '近期胜率'}达到峰值。</p>` +
    vals([[num(points.at(-1))+unit, '最近'], [num(Math.min(...points))+unit, '最低'], [data.length, '有效局数']]) +
    `<p class="note">${desc}</p>`,
    paper(rated ? '海斗战力走势' : '近 10 局胜率', graph) + '<div id="momentDetails"></div>',
    more('trend', '查看完整走势'))
  const slider = $('#diaryPoint')
  slider.oninput = () => {
    const i = Number(slider.value)
    const {g, score} = data[i]
    $('#selectedDot').setAttribute('cx', x(i))
    $('#selectedDot').setAttribute('cy', y(score))
    $('#mark').setAttribute('d', `M${x(i)} ${y(score)}V185`)
    $('#scoreLabel').textContent = (i === bestIndex ? '峰值 ' : '') + num(score) + unit
    $('#momentDetails').innerHTML = mini(g, label(g.h) + ' · 第 ' + (G.indexOf(g) + 1) + ' 局')
    slider.setAttribute('aria-valuetext', `${day(g)}，${score}${unit}`)
  }
  slider.oninput()
  $('#form .more').addEventListener('click', () => {
    chart(rated)
    const detailed = document.getElementById('scrub')
    detailed.value = slider.value
    detailed.oninput()
  })
}

function bridgeStory() {
  const s = D.season
  if (!s?.n) return
  sheet('guests', '桥上相遇', '站在桥的<em>哪一边？</em>',
    '<p>' + esc(s.from) + ' 至 ' + esc(s.to) + ' · ' + s.n + ' 局有效海斗</p><div id="bridgeDiary"></div>',
    album(bridge.current().id) + '<div id="bridgeStory"></div>', more('season', '查看对局、AP 出装与强化'))
  bridge.mount(document.getElementById('bridgeStats'), icon)
  bridge.mount($('#bridgeDiary'), icon, x => {
    paint($('#guests .album'), x.id)
    const a = x.sides[1].length
    const b = x.sides[2].length
    const gap = a && b ? 100 * (x.w[1] / a - x.w[2] / b) : 0
    let tip
    if (!x.available) tip = '重新生成报告后可查看这位英雄的相遇数据。'
    else if (!a || !b) tip = '双方都有对局后，就能比较我方胜率。'
    else if (Math.min(a, b) < 5) tip = '有一边不足 5 局，暂不比较胜率差。'
    else if (Math.abs(gap) < .05) tip = '两种情况下，你的胜率几乎相同。'
    else tip = '当' + esc(x.label) + (gap > 0 ? '是队友' : '是对手') + '时，你的胜率高 ' + Math.abs(gap).toFixed(1) + ' 个百分点。'
    $('#bridgeStory').innerHTML = `<div class="slip"><div>${tip}</div><div><span>同队不含自己。双方都有时各计一次，相遇局数去重。</span></div></div>`
  })
}

function timingStory() {
  const focus = hot || T[0]
  const hours = Array.from({length:24}, (_, id) => T.find(r => r.id === id))
  const columns = hours.map((item, i) => {
    const title = pad(i) + ':00 · ' + (item?.n || 0) + ' 局'
    const height = item ? 100 * item.n / T[0].n : 0
    return `<button data-hour-pick="${i}" title="${title}" aria-label="${title}" ${item ? '' : 'disabled'}>
      <i style="height:${height}%"></i>
    </button>`
  }).join('')
  const chart = `<div class="clockBars">${columns}</div>
    <div class="clockScale">${[0,6,12,18,23].map(i=>`<span style="grid-column:${i+1}">${pad(i)}</span>`).join('')}</div>
    <div class="hourDetail" aria-live="polite"></div>`
  const reason = hot ? '在至少开过 5 局的时段中，这个时段胜率最高。' : '没有哪个时段满 5 局，这是你最常开局的时段之一。'
  sheet('timing', '上桥时间', `<em>${pad(focus.id)}:00，</em><br>约一局吗？`,
    `<p>${reason}凌晨 0 点到 6 点，你一共打了 ${night} 局。</p>` +
    vals([[focus.n, pad(focus.id) + ' 时开局'], [focus.w, '胜场'], [pct(focus.w, focus.n), '胜率']]),
    paper('几点开的局？', chart, '北京时间 · 点选柱形查看该时段的胜负。'), more('hours', '查看 24 小时热力图'))
  const buttons = all('[data-hour-pick]')
  function pick(i) {
    const hour = hours[i]
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', i === j))
    $('.hourDetail').innerHTML = `<strong>${pad(i)}:00 – ${pad(i)}:59</strong>
      <span>${hour.n} 局 · ${hour.w} 胜 ${hour.n - hour.w} 负</span><b>${pct(hour.w, hour.n)}</b>`
  }
  buttons.forEach((btn, i) => { if (hours[i]) btn.onclick = () => pick(i) })
  pick(focus.id)
  $('#timing .more').addEventListener('click', () => {
    const hour = $('.clockBars [aria-pressed=true]').dataset.hourPick
    document.querySelector(`#out [data-hour="${hour}"]`)?.click()
  })
}

function chapters() {
  const pctAll = pct(w,n)
  const h = home.id
  const pet = G.filter(g => g.h === h)
  const bestHit = topBy(pet, 'dmg')
  const petTop = rank(pet, g => g.aug).slice(0,4)
  const duration = (sum('sec') / 3600).toFixed(1)
  const first = G[0]
  const firstDate = day(first).slice(0,4) === day(end).slice(0,4)
    ? `${Number(day(first).slice(5,7))} 月 ${Number(day(first).slice(8))} 日`
    : day(first)
  front(G, `<span>${esc(D.player)}</span><i></i><b>${n}</b> 局海斗`, h)
  sheet('summary', '初上雪桥',
    `<span>${days.length} 天，</span><br><em>${w} 场胜利。</em>`,
    `<p>最近 ${D.scanned} 局全模式对局里，有 <strong>${n}</strong> 局海斗。<br>这段记录从 ${firstDate}的<strong>${label(first.h)}</strong>开始。</p>` +
    vals([[pctAll, '海斗胜率'], [duration, '总时长（小时）'], [maxStreak, '最长连胜']]),
    album(first.h) + mini(first, '记录里的第一局'), more('cover', '查看统计范围'))

  const heroTitle = h === 901 ? '小火龙，<br>你又长大啦！' : `${home.n > 1 ? '又是你呀' : '初次见面'}，<br><em>${label(h)}！</em>`
  sheet('signature', '本命英雄', heroTitle,
    `<p>你用过 ${H.length} 位英雄，最常选的是<strong>${label(h)}</strong>。<br>从 ${day(pet[0])} 起，你们一起赢了 ${home.w} 局。</p>` +
    vals([[home.n, '出场局数'], [pct(home.w, home.n), '胜率'], [ratio(pet), '综合 KDA']]) +
    '<h4>最常选的海克斯</h4>' + chips(petTop),
    album(h) + mini(bestHit, bestHit.dmg == null ? '本命英雄出场' : '本命英雄最高伤害局'), more('champ', '最佳一局与全部英雄'))

  comboStory(h)
  highlightStory()
  if (A.length) {
    const board = A.filter(a => a.n >= initialMin).sort((x, y) => y.rate - x.rate || y.n - x.n || +x.id - +y.id)
    const hint = board[0].n < 10 ? '样本较少，胜率仅供参考。' : '可在完整统计中调整最低局数。'
    sheet('lucky', '海克斯口袋', `最常选的，<br><em>${hex(fav.id)}。</em>`,
      `<p>你选过 <strong>${A.length}</strong> 种海克斯。拿到这枚的 ${fav.n} 局里，你赢了 ${fav.w} 局。</p>` +
      vals([[fav.n,'选取局数'], [pct(fav.w,fav.n),'胜率'], [initialMin,'上榜最低局数']]) +
      '<h4>选取次数最多的四枚</h4>' + chips(A.slice(0,4)),
      paper('海克斯胜率榜', board.slice(0,4).map(a => row(hex(a.id), a.n+' 局', pct(a.w,a.n), gem(a.id))).join(''),
        `每种至少选取 ${initialMin} 局。${hint}`), more('tiers','查看双榜与选取明细'))
  }
  strengthStory()
  const types = jobs.map(([key, x]) => {
    const games = G.filter(g => N.roles[g.h]?.[0] === key)
    return {x, n:games.length, y:games.length+' 局', p:games.length/n, games}
  }).sort((a,b) => b.n - a.n)
  if (types[0].n) {
    const r = types[0]
    sheet('style', '英雄职业', `队里缺<em>${r.x}</em>？<br>我来。`,
      `<p>你最常玩的职业是<strong>${r.x}</strong>，占全部海斗的 <strong>${pct(r.n,n)}</strong>。</p>` +
      vals([[r.n,'出场局数'], [win(r.games),'胜场'], [pct(win(r.games),r.n),'胜率']]),
      paper('英雄职业分布', bars(types),'按官方主职业统计，每局只计一次。'), more('role','展开职业与英雄明细'))
  }
  bridgeStory()
  timingStory()
  if (M.length) {
    sheet('mates', '同队的缘分', '这座桥，<br><em>有人陪你走。</em>',
      `<p>在至少两次同队的玩家中，你和 <strong>${esc(friend.id)}</strong> 一起赢得最多。同队也可能来自随机匹配。</p>` +
      vals([[friend.n,'同队局数'], [friend.w,'共同胜场'], [pct(friend.w,friend.n),'胜率']]),
      paper('一起赢过的日子', M.slice(0,5).map(r => row(esc(r.id), r.n+' 局', r.w+' 胜')).join(''), '按共同胜场排序。'),
      more('friends','查看同队榜'))
  }
  const record = peak('dmg') || peak('k')
  const badges = teamResult.stats.map(s => `<span class="badge">${s.label}　${teamResult.eligible ? s.rows.length : '—'} 局</span>`)
  const recordTitle = record.dmg != null ? `<em>${num(record.dmg)}</em><br>单局对英雄伤害。` : `<em>${record.k} 次</em><br>单局击杀。`
  sheet('high', '个人纪录', recordTitle,
    `<p>${day(record)}，你用<strong>${label(record.h)}</strong>打出了这项纪录。</p>` +
    chips(record.aug) + `<h4>队内第一 · ${teamResult.eligible} 局可比较，含并列</h4><div class="badgeGrid">${badges.join('')}</div>`,
    album(record.h) + mini(record,label(record.h)), more('records','查看全部单局纪录'))

  const busiest = days[0]
  const ties = days.filter(d => d.n === busiest.n).length
  // Compare calendar dates in Beijing time, including both endpoints.
  const dateOnly = g => Date.parse(iso(g).slice(0,10))
  const span = (dateOnly(end) - dateOnly(first)) / 86400000 + 1
  const continuous = span >= 3 && span === days.length
  const calendarTitle = continuous
    ? `连续 <em>${days.length} 天，</em><br>一天没落下。`
    : `一天最多<br><em>${busiest.n} 局海斗。</em>`
  let calendarText
  if (continuous) {
    const frequency = ties === days.length ? `每天都打了 ${busiest.n} 局` : '每天都能找到你的海斗记录'
    calendarText = `从 ${day(first)} 到 ${day(end)}，${frequency}。<br>最近一局，你选了<strong>${label(end.h)}</strong>。`
  } else {
    const busiestText = ties === 1
      ? `<strong>${busiest.id}</strong> 开局最多，赢了 ${busiest.w} 局。`
      : `有 ${ties} 天都打了 ${busiest.n} 局。其中 <strong>${busiest.id}</strong> 赢了 ${busiest.w} 局。`
    calendarText = busiestText + `最近一局在 ${day(end)}，你选了${label(end.h)}。`
  }
  sheet('calendar', '海斗日历', calendarTitle,
    `<p>${calendarText}</p>` +
    vals([[days.length,'活跃天数'], [months.length,'有记录的月份'], [(n/days.length).toFixed(1),'活跃日均局数']]) +
    '<div class="actions">' + more('days','查看每月战绩') + more('matches','按英雄查看对局') + '</div>',
    album(end.h) + mini(end, '最近一局 · ' + label(end.h)))

  title = persona
  lastLine = `${days.length} 天，${w} 场胜利。`
  finalStats = [[n,'海斗局数'], [pctAll,'总胜率'], [ratio(G),'综合 KDA'], [H.length,'用过的英雄'], [totalFor('penta'),'五杀次数'], [maxStreak,'最长连胜']]
  leftMedal = '本命英雄  ' + (N.heroes[h] || '英雄 ' + h) + ' / ' + home.n + ' 局'
  rightMedal = fav ? '最常选的海克斯  ' + (N.augments[fav.id]?.[0] || '强化 ' + fav.id) + ' / ' + fav.n + ' 局' : ''
  const latestPenta = G.filter(g => g.penta && skins(g.h).length).at(-1)
  const closingHero = latestPenta && persona === '五杀收藏家' ? latestPenta.h : h
  finish(closingHero, `在有对局的 <strong>${days.length}</strong> 天里，你打了约 <strong>${duration}</strong> 小时，赢下 <strong>${w}</strong> 局。下次上桥，记得给魄罗带一块饼干。`,
    [[icon(h),'本命英雄',label(h)+' · '+home.n+' 局'], fav ? [gem(fav.id),'最常选的海克斯',hex(fav.id)+' · '+fav.n+' 局'] : [fluff,'陪你上桥','魄罗']])
}
