let step=0
const beat=60/72
// 八小节循环，低音、延音和玻璃琴旋律分轨合成
const chords=[[38,57,60,65],[34,53,57,62],[41,57,60,64],[36,55,62,64],[38,53,57,60],[34,53,60,62],[43,58,62,65],[36,55,60,62]]
const phrases=[[69,72,76,74],[65,69,72,0],[72,76,79,76],[74,72,67,0],[69,65,72,69],[62,65,69,72],[74,77,81,79],[76,74,67,0]]
function voice(note,t,attack,length,level,pan,detune=0){
 const osc=ctx.createOscillator(),env=ctx.createGain(),p=ctx.createStereoPanner()
 osc.frequency.value=440*2**((note-69)/12);osc.detune.value=detune;p.pan.value=pan
 env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(level,t+attack)
 env.gain.exponentialRampToValueAtTime(.00001,t+length)
 osc.connect(env).connect(p).connect(master);osc.start(t);osc.stop(t+length+.01)
}
function schedule(){
 if(next<ctx.currentTime)next=ctx.currentTime+.04
 while(next<ctx.currentTime+.35){
 const bar=Math.floor(step/8)%8,i=step%8,t=next
 if(!i)chords[bar].forEach((n,j)=>{
 voice(n,t,.62,6.6,j?.034:.061,(j-1.5)*.28)
 if(j)voice(n,t,.85,6.3,.018,(1.5-j)*.32,5)
 })
 const n=phrases[bar][[0,3,4,6].indexOf(i)]
 if(n){
 const v=i===0?.059:.035
 voice(n,t,.014,2.65,v,.2);voice(n+12,t,.008,.84,v*.22,-.22)
 voice(n,t+beat*.75,.025,2,v*.23,-.54)
 }
 next+=beat/2;step++
 }
}
