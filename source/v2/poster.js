// Shared print primitives for the poster and the first page of PDF / PNG.
const inks = {ink:'#201334', accent:'#3e209d', sky:'#d5c6ff', floor:'#c4aff9', sub:'#54446e'}
const displayFace = 'InterTight, ImpactSC, "Microsoft YaHei UI", sans-serif'
const bodyFace = 'InterTight, "Microsoft YaHei UI", "PingFang SC", sans-serif'

function photoPrint(c, art, poro, x, y, width, angle) {
  if (!art?.naturalWidth || !poro?.naturalWidth) return
  const portrait = art.naturalWidth / art.naturalHeight < 1.2
  c.save()
  c.translate(x, y)
  c.rotate(angle * Math.PI / 180)
  c.scale(width / 900, width / 900)
  c.shadowColor = '#1e0c453a'
  c.shadowBlur = width / 21
  c.shadowOffsetY = width / 30
  c.fillStyle = '#fffef9'
  c.beginPath()
  c.roundRect(0, 0, 900, 584, 6)
  c.fill()
  c.shadowColor = 'transparent'
  if (portrait) {
    c.fillStyle = inks.floor
    c.fillRect(18, 18, 864, 486)
    c.drawImage(art, 276, 87, 348, 348)
  } else {
    const scale = Math.max(864 / art.naturalWidth, 486 / art.naturalHeight)
    const w = 864 / scale, h = 486 / scale
    c.drawImage(art, (art.naturalWidth - w) / 2, (art.naturalHeight - h) / 2, w, h, 18, 18, 864, 486)
  }
  c.fillStyle = inks.ink
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.font = '700 30px ' + bodyFace
  c.fillText(art.alt, 28, 546, 665)
  c.save()
  c.translate(445, 8)
  c.rotate(-.116)
  c.beginPath()
  c.moveTo(-147, -26)
  for (let i = 0; i <= 6; i++) c.lineTo(i%2 ? 141 : 147, -26 + i*52/6)
  for (let i = 6; i >= 0; i--) c.lineTo(i%2 ? -141 : -147, -26 + i*52/6)
  c.clip()
  c.fillStyle = '#ffe8a7ed'
  c.fillRect(-148, -27, 296, 54)
  c.strokeStyle = '#ffd1739e'
  c.lineWidth = 13
  for (let i = -205; i < 165; i += 36) {
    c.beginPath()
    c.moveTo(i, -27)
    c.lineTo(i + 54, 27)
    c.stroke()
  }
  c.restore()
  c.translate(845, 530)
  c.rotate(.13)
  c.shadowColor = '#20133445'
  c.shadowOffsetY = 6
  c.shadowBlur = 7
  c.drawImage(poro, -104, -89, 208, 178)
  c.restore()
}

function yearPrint(c, year, x, base, width, height) {
  c.save()
  c.translate(x, base)
  c.textAlign = 'left'
  c.textBaseline = 'alphabetic'
  c.font = '900 260px ' + displayFace
  c.letterSpacing = '-11px'
  const size = c.measureText(year)
  const w = size.actualBoundingBoxLeft + size.actualBoundingBoxRight
  c.scale(width / w, height / (size.actualBoundingBoxAscent + size.actualBoundingBoxDescent))
  c.fillStyle = inks.accent
  c.fillText(year, size.actualBoundingBoxLeft, -size.actualBoundingBoxDescent - 2)
  c.scale(1, -1)
  const reflection = c.createLinearGradient(0, 0, 0, -size.actualBoundingBoxAscent * .65)
  reflection.addColorStop(0, '#3e209d66')
  reflection.addColorStop(1, '#3e209d00')
  c.fillStyle = reflection
  c.fillText(year, size.actualBoundingBoxLeft, -size.actualBoundingBoxDescent - 7)
  c.restore()
}

async function poster() {
  // Capture the final page's current skin and team before waiting for font and image decode.
  const art = $('#end .splash').cloneNode()
  const poro = $('#fluff')
  const year = dateMark(group ? rows.slice().reverse() : G)
  const snapshot = {title, period, lastLine, finalStats, leftMedal, rightMedal}
  await Promise.all([art.decode(), poro.decode(), document.fonts.load('900 100px ImpactSC'),
    document.fonts.load('900 180px InterTight'), document.fonts.ready])
  const canvas = document.createElement('canvas')
  canvas.width = 2160
  canvas.height = 3240
  const c = canvas.getContext('2d', {alpha:false})
  c.scale(2, 2)
  c.imageSmoothingQuality = 'high'
  c.fillStyle = inks.sky
  c.fillRect(0, 0, 1080, 1620)
  const text = (s, x, y, size, weight, color, max, align = 'left', face = bodyFace) => {
    c.font = weight + ' ' + size + 'px ' + face
    c.textAlign = align
    c.textBaseline = 'alphabetic'
    c.fillStyle = color
    c.fillText(s, x, y, max)
  }
  c.drawImage(poro, 65, 43, 66, 57)
  text('海斗手记' + (D.demo ? '   /   模拟示例' : ''), 146, 84, 32, 900, inks.ink, 396, 'left', displayFace)
  text(snapshot.period, 1014, 83, 28, 660, inks.sub, 448, 'right')
  text(snapshot.title + '。', 59, 239, 129, 900, inks.ink, 962, 'left', displayFace)
  photoPrint(c, art, poro, 117, 278, 884, 3.3)
  c.fillStyle = inks.floor
  c.fillRect(0, 1093, 1080, 527)
  c.fillStyle = inks.accent
  c.fillRect(0, 1090, 1080, 4)
  yearPrint(c, year, 65, 1090, 526, year.length === 4 ? 166 : 98)
  text(snapshot.lastLine, 1016, 1048, 35, 800, inks.ink, 376, 'right')
  snapshot.finalStats.forEach(([v, label], i) => {
    const x = 65 + (i % 3) * 328
    const baseline = 1247 + Math.floor(i / 3) * 153
    text(v, x, baseline, 74, 870, i === 0 ? inks.accent : inks.ink, 305, 'left', displayFace)
    text(label, x, baseline + 49, 29, 600, inks.sub, 305)
  })
  c.fillStyle = '#3e209d54'
  c.fillRect(65, 1500, 950, 2)
  text(snapshot.leftMedal, 65, 1564, 26, 640, inks.ink, 437)
  text(snapshot.rightMedal, 1015, 1564, 26, 640, inks.ink, 478, 'right')
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw Error('PNG')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = '海斗手记-' + (D.demo ? '模拟示例-' : '') + snapshot.title + '.png'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
function bindSave() {
  $('#save').onclick = async e => {
    const button = e.currentTarget
    button.disabled = true
    try {
      await poster()
      toast('海报已生成，请查看下载记录。')
    } catch {
      toast('未能生成海报，请用 Edge 或 Chrome 打开报告后重试。')
    } finally {
      button.disabled = false
    }
  }
}
