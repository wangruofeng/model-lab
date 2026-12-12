// 每行是一小节的和声与旋律，0 表示休止。
const {bpm, bars, tone} = SCORE_DATA
let beat = 0
function note(midi, at, level, attack, length, pan, waveform='sine', ratio=1) {
  const osc=ctx.createOscillator(), gain=ctx.createGain(), stereo=ctx.createStereoPanner()
  osc.type=waveform
  osc.frequency.value=440*2**((midi-69)/12)*ratio
  stereo.pan.value=pan
  gain.gain.setValueAtTime(0,at)
  gain.gain.linearRampToValueAtTime(level,at+attack)
  gain.gain.exponentialRampToValueAtTime(.00001,at+length)
  osc.connect(gain).connect(stereo).connect(master)
  osc.start(at)
  osc.stop(at+length+.02)
}
function schedule() {
  if(next<ctx.currentTime) next=ctx.currentTime+.04
  const tick=30/bpm
  while(next<ctx.currentTime+.32){
    const bar=Math.floor(beat/8), i=beat%8
    const [chord,melody]=bars[bar%bars.length]
    if(i===0) chord.forEach((n,j)=>{
      note(n,next+j*.036,j?.037:.064,.58,tick*14,(j-1.5)*.28)
      if(tone==='synth')note(n,next,.019,.76,tick*13,.28,'triangle',1.003)
    })
    const n=melody[i]
    if(n){
      const side=.33*Math.sin(beat*4)
      note(n,next,.06,tone==='synth'?.13:.012,tone==='wood'?1.6:3.6,side)
      note(n,next,.015,.008,.73,-side,'sine',tone==='bell'?2.01:tone==='wood'?3.98:2)
      note(n,next+1.5*tick,.014,.03,2,-side)
    }
    if(tone==='synth' && (i===0||i===5))note(chord[0],next,.08,.02,.68,0)
    next+=tick
    beat++
  }
}
