import fs from 'node:fs'

const read = file => fs.readFileSync('v2/' + file, 'utf8')
const uri = (file, mime) => 'data:' + mime + ';base64,' + fs.readFileSync('v2/' + file).toString('base64')
const licenses = ['font-license', 'round-license', 'inter-tight-license', 'headline-license']
  .map(name => read(name + '.txt').replaceAll('&', '&amp;').replaceAll('<', '&lt;')).join('\n')
const fonts = read('fonts.css')
  .replace('@@fun@@', uri('fun.ttf', 'font/ttf'))
  .replace('@@round@@', uri('round.ttf', 'font/ttf'))
  .replace('@@headline@@', uri('headline.woff2', 'font/woff2'))
  .replace('@@inter@@', uri('inter-tight.woff2', 'font/woff2'))
const theme = fonts + read('details.css')
const book = read('book.html').replace('@@ofl@@', () => licenses).replace('@@fluff@@', uri('fluff.svg', 'image/svg+xml'))
const music = ['pixel', 'howl'].map(f => uri(f + '.mp3', 'audio/mpeg'))

export function dress(page, squad) {
  const bridge = squad ? '' : fs.readFileSync('bridge.css', 'utf8')
  const style = bridge + read('style.css') + read('book.css') + read('small.css')
  const content = '<style>' + style + '</style><div class="stage" data-page="0">' + book + '</div>'
  const js = read('reader.js')
    .replace('@@BOOK@@', () => JSON.stringify(content).replaceAll('<', '\\u003c'))
    .replace('@@CHAPTERS@@', () => squad ? read('party.js') : read('solo.js') + '\n' + read('lookup.js'))
    .replace('@@EXPORT@@', () => read('export.js').replace('@@CONTENT@@', () => read(squad ? 'export-team.js' : 'export-solo.js')))
    .replace('@@AUDIO@@', () => read('audio.js')).replace('@@MUSIC@@', () => JSON.stringify(music))
    .replace('@@POSTER@@', () => read('poster.js'))
  return page
    .replace('img-src data:;', 'img-src data: blob:; media-src data:; font-src data:;')
    .replace('</style>', () => theme + '</style>')
    .replace('</body>', () => '<div id="journal"></div><script type="application/json" id="atlas">@@ART@@</script><script>\n;(()=>{\n' + js + '\n})();</script></body>')
}
