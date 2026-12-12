// 以 D 大调五声音阶为主，和弦每三个呼吸周期交叠一次
function soundscape(ctx){
 const volume=master,echo=ctx.createDelay(2),feed=ctx.createGain(),filter=ctx.createBiquadFilter()
 echo.delayTime.value=.81
 feed.gain.value=.39
 filter.frequency.value=1350
 echo.connect(filter).connect(feed)
 feed.connect(echo);feed.connect(volume)
 const step=3/.295
 const harmony=[[38,45,52,54,61],[35,42,50,57,62],[31,43,50,57,59],[33,45,52,59,62],[38,45,54,57,64],[42,49,57,59,64],[31,43,50,57,62],[33,40,50,52,59]]
 const melody=[[69,76,74],[66,69,71],[74,71,69],[64,69,76],[78,76,69],[71,69,66],[62,69,74],[71,64,69]]
 function voice(note,start,rise,fall,level,pan,cents=0){
  const osc=ctx.createOscillator(),env=ctx.createGain(),space=ctx.createStereoPanner()
  osc.frequency.value=440*2**((note-69)/12)
  osc.detune.value=cents
  space.pan.value=pan
  env.gain.setValueAtTime(0,start)
  env.gain.linearRampToValueAtTime(level,start+rise)
  env.gain.exponentialRampToValueAtTime(.00001,start+rise+fall)
  osc.connect(env).connect(space)
  space.connect(volume);space.connect(echo)
  osc.start(start);osc.stop(start+rise+fall)
 }
 function chime(note,at,level,pan){
  voice(note,at,.12,7,level,pan)
  voice(note+12,at,.08,4,level*.23,-pan,3)
  voice(note+19,at,.05,2,level*.075,pan,-5)
 }
 function phrase(n,at){
  const i=n%8
  harmony[i].forEach((note,j)=>{
   const level=[.13,.082,.067,.046,.035][j],side=.12*j*(j%2?1:-1)
   for(const sign of [-1,1])voice(note,at+j*.16,n?4.6:2.4,25,level*.62,side*sign,sign*(1.6+j*.5))
  })
  melody[i].forEach((note,j)=>{
   if(j===1 && n%3===2)return
   chime(note,at+[1.1,4.5,6.18][j],j?.027:.038,.53*Math.sin(n*4+j))
  })
 }
 return {volume,phrase,step,chime}
}

const score=soundscape(ctx)
let nextBar=0,lastPing=-1
function schedule(){
 while(next<ctx.currentTime+1){
  score.phrase(nextBar++,Math.max(next,ctx.currentTime))
  next+=score.step
 }
}
R.domElement.addEventListener('pointerdown',()=>{
 if(!enabled || ctx.state!=='running' || ctx.currentTime-lastPing<.65)return
 lastPing=ctx.currentTime
 score.chime(74,lastPing+.02,.048,-.22)
 score.chime(81,lastPing+.48,.023,.34)
})
