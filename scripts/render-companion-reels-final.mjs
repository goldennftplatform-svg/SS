import { execFile } from 'node:child_process'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'

const exec = promisify(execFile)
const root = process.cwd()
const out = join(root, 'artifacts', 'companion-reels')
const frames = join(out, 'frames')
const font = 'C\\:/Windows/Fonts/arialbd.ttf'
const durations = [10, 15, 30]

await exec(process.execPath, [join(root, 'scripts', 'render-companion-reels.mjs')], { cwd: root })

const vf = [
  `drawtext=fontfile='${font}':text='SCUPH COMPANIONS':fontcolor=white:fontsize=30:x=(w-text_w)/2:y=58:borderw=2:bordercolor=black@0.65`,
  `drawtext=fontfile='${font}':text='2\\,222 FINALIZED NFTS':fontcolor=white@0.9:fontsize=18:x=(w-text_w)/2:y=104:borderw=2:bordercolor=black@0.55`,
  `drawtext=fontfile='${font}':text='SCUPH.SAFARI':fontcolor=white@0.95:fontsize=20:x=(w-text_w)/2:y=h-86:borderw=2:bordercolor=black@0.65`,
  `format=yuv420p`
].join(',')

for (const seconds of durations) {
  const output = join(out, `scuph-companions-${seconds}s-final.mp4`)
  const xml = join(out, `scuph-companions-${seconds}s-final-resolve.xml`)
  const fps = 100 / seconds
  const audio = `sine=frequency=110:sample_rate=48000:duration=${seconds},volume=0.035[a];sine=frequency=220:sample_rate=48000:duration=${seconds},volume=0.018[b];[a][b]amix=inputs=2:duration=first,afade=t=out:st=${Math.max(0, seconds - 1)}:d=1[aout]`
  await exec('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-framerate', String(fps), '-i', join(frames, 'frame-%03d.ppm'),
    '-filter_complex', `[0:v]${vf}[v];${audio}`,
    '-map', '[v]', '-map', '[aout]',
    '-t', String(seconds), '-r', '30',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k',
    '-movflags', '+faststart', output
  ], { cwd: root })

  const fileUrl = `file:///${output.replaceAll('\\', '/')}`
  const frameRate = 30
  const totalFrames = seconds * frameRate
  const fcpxml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE xmeml>
<xmeml version="5">
  <sequence id="SCUPH Companions ${seconds}s Final">
    <name>SCUPH Companions ${seconds}s Final</name>
    <duration>${totalFrames}</duration>
    <rate><timebase>${frameRate}</timebase><ntsc>FALSE</ntsc></rate>
    <media><video><format><samplecharacteristics><rate><timebase>${frameRate}</timebase><ntsc>FALSE</ntsc></rate><width>540</width><height>960</height><anamorphic>FALSE</anamorphic><pixelaspectratio> square</pixelaspectratio><fielddominance>none</fielddominance></samplecharacteristics></format>
      <track><clipitem id="scuph-${seconds}s-final"><name>scuph-companions-${seconds}s-final.mp4</name><duration>${totalFrames}</duration><rate><timebase>${frameRate}</timebase><ntsc>FALSE</ntsc></rate><start>0</start><end>${totalFrames}</end><in>0</in><out>${totalFrames}</out><file id="scuph-file-${seconds}s"><name>scuph-companions-${seconds}s-final.mp4</name><pathurl>${fileUrl}</pathurl><rate><timebase>${frameRate}</timebase><ntsc>FALSE</ntsc></rate><media><video><samplecharacteristics><width>540</width><height>960</height></samplecharacteristics></video><audio><channelcount>2</channelcount></audio></media></file></clipitem></track>
    </video><audio><track><clipitem id="scuph-audio-${seconds}s"><name>scuph-companions-${seconds}s-final.mp4</name><duration>${totalFrames}</duration><start>0</start><end>${totalFrames}</end><in>0</in><out>${totalFrames}</out><file id="scuph-audio-file-${seconds}s"><name>scuph-companions-${seconds}s-final.mp4</name><pathurl>${fileUrl}</pathurl></file></clipitem></track></audio></media>
  </sequence>
</xmeml>`
  await writeFile(xml, fcpxml)
  console.log(`Rendered ${seconds}s final + Resolve XML`)
}

await rm(frames, { recursive: true, force: true })
