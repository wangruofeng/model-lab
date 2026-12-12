// 从案例源文件离线生成帧，默认只预览。导出时用 --film 并提供配乐路径。
const fs = require('node:fs'), path = require('node:path')
const { spawn } = require('node:child_process'), { once } = require('node:events')
const { chromium } = require('playwright')
const out = path.resolve(__dirname, '..')
const args = process.argv.slice(2), film = args[0] === '--film'
const width = Number(process.env.WIDTH || (film ? 3840 : 1080)), fps = Number(process.env.FPS || 60)
const folder = process.env.OUTPUT || fs.mkdtempSync(path.join(require('node:os').tmpdir(),'tempus-'))
console.log('预览帧',folder)
const bundle = require('esbuild').buildSync({
  entryPoints:[path.join(__dirname,'scene.js')], bundle:true, write:false,
  loader:{'.obj':'text','.webp':'dataurl'}, nodePaths:require.resolve.paths('three')
}).outputFiles[0].text

async function render() {
  const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try {
    const p = await browser.newPage()
    p.on('pageerror', e => console.error(e))
    p.on('console', m => console.log(m.text().slice(0,3000)))
    await p.addScriptTag({content:bundle})
    await p.evaluate(w=>window.setup(w,Math.round(w*9/16)),width)
    const begin = Date.now()
    let ff, done
    if(film){
      ff = spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-i',args[1],'-map','0:v:0','-map','1:a:0',
          '-vf','scale=1920:1080:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
          '-c:v','libx264','-crf','18','-g',String(fps),'-threads','6','-preset','medium','-c:a','aac','-b:a','288k','-movflags','+faststart','-metadata','title=流金神谕 · Tempus Fugit',path.join(out,'tempus-fugit.next.mp4')],{stdio:['pipe','inherit','inherit']})
      done = once(ff,'exit')
    }
    const times = film ? Array.from({length:fps*26},(_,i)=>i/fps) : args.map(Number)
    for (const t of times) {
      const data = Buffer.from(await p.evaluate(t=>window.frame(t),t),'base64')
      if (!film || !(t%1) || t===7.2) {
        console.log(t, data.length, (Date.now()-begin)/1000)
        fs.writeFileSync(path.join(folder,t+'.jpg'),data)
      }
      if (film && !ff.stdin.write(data)) await once(ff.stdin,'drain')
    }
    if (film) {
      ff.stdin.end()
      if ((await done)[0]) throw new Error('ffmpeg 编码失败')
      fs.renameSync(path.join(out,'tempus-fugit.next.mp4'),path.join(out,'tempus-fugit.mp4'))
    }
  } finally {await browser.close()}
}
render().catch(e=>{console.error(e);process.exitCode=1})
