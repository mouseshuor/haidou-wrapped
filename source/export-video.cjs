// Offline MP4 export for an existing annual HTML. Imported scripts are never executed.
const fs = require('node:fs')
const path = require('node:path')
const {spawn} = require('node:child_process')
const {once} = require('node:events')
const {createCanvas, loadImage, GlobalFonts} = require('@napi-rs/canvas')
const yearModel = require('./annual/model.js')
const draw = require('./annual/stage.js')
const [input, output, ...flags] = process.argv.slice(2)
const portrait = flags.includes('--portrait')
const anonymous = flags.includes('--anonymous')
const fps = flags.includes('--30fps') ? 30 : 60
const width = portrait ? 1080 : 1920
const height = portrait ? 1920 : 1080
const local = file => path.join(__dirname, 'annual', file)

function getRecord(html, key) {
  const marker = '<script type="application/json" id="' + key + '">'
  const start = html.indexOf(marker)
  const end = html.indexOf('</script>', start)
  if (start < 0 || end <= start) throw Error('需要海斗手记导出的年度版 HTML。')
  return JSON.parse(html.slice(start + marker.length, end))
}

function loadFonts() {
  const fonts = {
    YearBold:'Grotesk900', YearSemi:'Grotesk770', YearBody:'Grotesk600',
    YearCN:'Hanzi900', YearCnSemi:'Hanzi680', YearCnBody:'Hanzi500'
  }
  for (const [alias, name] of Object.entries(fonts)) {
    const file = local('fonts/' + name + '.woff2')
    if (!GlobalFonts.registerFromPath(file, alias)) throw Error('无法载入字体 ' + name)
  }
}

async function illustrations(model, atlas) {
  // Record only the keys used by the selected chapters, at the export aspect ratio.
  const cache = Object.create(null)
  const needed = new Set()
  const available = new Proxy(cache, {
    get(target, key) {
      if (!Object.hasOwn(atlas, key)) return undefined
      needed.add(key)
      return {width:0, height:0}
    }
  })
  const canvas = createCanvas(width, height)
  const ctx = canvas.getContext('2d')
  for (let i=0; i<model.states.length; i++) {
    ctx.save()
    draw(ctx, model, available, i, 10, portrait ? height : 0)
    ctx.restore()
  }
  for (const key of needed) {
    const uri = atlas[key][1]
    const header = 'data:image/webp;base64,'
    if (!uri.startsWith(header)) throw Error('原画格式不受支持。')
    cache[key] = await loadImage(Buffer.from(uri.slice(header.length), 'base64'))
  }
  return cache
}

async function render() {
  if (!input || !output || !output.toLowerCase().endsWith('.mp4') ||
      flags.some(x=>!['--30fps','--portrait','--anonymous'].includes(x))) {
    throw Error('node source/export-video.cjs 年度回顾.html 输出.mp4 [--portrait] [--anonymous] [--30fps]')
  }
  const destination = path.resolve(output)
  if (fs.existsSync(destination)) throw Error('文件已存在，请另选输出文件名。')
  if (fs.statSync(input).size > 160000000) throw Error('报告文件过大。')
  const html = fs.readFileSync(input, 'utf8')
  const source = getRecord(html,'source')
  const model = yearModel(source, getRecord(html,'names'), anonymous)
  loadFonts()
  const artwork = await illustrations(model, getRecord(html,'atlas'))
  const frame = createCanvas(width,height)
  const last = createCanvas(width,height)
  const blend = createCanvas(width,height)
  const ctx = frame.getContext('2d')
  const previous = last.getContext('2d')
  const over = blend.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  const args = ['-v','error','-nostdin','-n','-f','rawvideo','-pixel_format','rgba',
    '-video_size',width+'x'+height,'-framerate',String(fps),'-i','pipe:0',
    '-stream_loop','-1','-i',local('sound.mp3'),'-map','0:v','-map','1:a','-map_metadata','-1',
    '-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
    '-c:v','libx264','-preset','fast','-crf','16','-g',String(fps*2),
    '-af','afade=t=out:st='+Math.max(0,model.length-2)+':d=2','-c:a','aac','-b:a','224k','-ar','48000',
    '-movflags','+faststart','-t',String(model.length),destination]
  const proc = spawn(process.env.FFMPEG || 'ffmpeg', args, {windowsHide:true,stdio:['pipe','ignore','inherit']})
  await once(proc,'spawn')
  const finished = once(proc,'close')
  let failed
  proc.stdin.on('error', err=>{failed=err})
  try {
    for (const [i, scene] of model.states.entries()) {
      if (i) previous.drawImage(frame,0,0)
      const animation = scene.key === 'run' ? 5.65 : 3.1
      let buffer
      for (let tick=0; tick<scene.seconds*fps; tick++) {
        const t = tick/fps
        if (t<=animation) {
          ctx.save()
          draw(ctx,model,artwork,i,t+(i ? .035 : .48),portrait?height:0)
          ctx.restore()
          if (i && t<.48) {
            const offset=(portrait?height:width)*(1-Math.pow(1-t/.48,4))
            over.drawImage(frame,0,0)
            over.save()
            over.beginPath()
            over.rect(portrait?0:offset,portrait?offset:0,width,height)
            over.clip()
            over.drawImage(last,0,0)
            over.restore()
            buffer=blend.data()
          } else buffer=frame.data()
        }
        if (failed) throw failed
        if (!proc.stdin.write(buffer)) await once(proc.stdin,'drain')
      }
      console.log((i+1)+' / '+model.states.length)
    }
    proc.stdin.end()
    const [code] = await finished
    if (failed || code!==0) throw Error('视频编码未完成。')
  } catch(error) {
    proc.stdin.destroy()
    if (proc.exitCode===null) proc.kill()
    throw error
  }
}
render().catch(error=>{console.error(error.message);process.exitCode=1})
