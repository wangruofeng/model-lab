import { germinate, follow } from './bloom.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import face from './face.obj'
import nave from './nave.webp'
import {vertex,surface,quad,post,blur} from './shaders.js'

const PI=Math.PI, TAU=2*PI, {sin,cos,pow,sqrt,abs,max,min,exp}=Math
const clamp=x=>min(max(x,0),1)
const step=(a,b,t)=>{let x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
const lerp=(a,b,f)=>a+(b-a)*f
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
let state=1169
const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
const updates=[]
const scene=new T.Scene(), camera=new T.PerspectiveCamera(27,16/9,.1,60)
const U=value=>({value})
const shared={ time:U(0), flash:U(0), wetness:U(0), lightPos:U(vec()), spill:U(vec(-1.42,-.67,.89)) }
const grain=new T.DataTexture(Uint8Array.from({length:512*512},()=>rand()*256),512,512,T.RedFormat)
grain.wrapS=grain.wrapT=T.RepeatWrapping
grain.minFilter=grain.magFilter=T.LinearFilter
grain.needsUpdate=true
shared.grain=U(grain)
function map(w,h,draw){
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  draw(el.getContext('2d'),w,h)
  const tex=new T.CanvasTexture(el)
  tex.anisotropy=8
  return U(tex)
}
function stroke(c,x,y,a,b,w,color='#fff'){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
}
function fissure(c,x,y,angle,d,width,level){
  const n=Math.ceil(d/12)
  for(let i=0;i<n;i++){
    angle+=(rand()-.5)*.53
    let a=x+cos(angle)*d/n,b=y+sin(angle)*d/n
    stroke(c,x,y,a,b,width*(1-.57*i/n))
    x=a;y=b
    if(level>0 && rand()<.082)fissure(c,x,y,angle+(rand()>.5?1:-1)*(.55+rand()*.66),d*(.15+rand()*.37),width*.6,level-1)
  }
  return [x,y]
}
shared.fracture=map(4096,1024,(c,w,h)=>{
  const x=w*.321,y=h*.36
  for(let i=0;i<35;i++)fissure(c,x,y,TAU*(i+rand())/35,100+rand()*1060,1.7+rand()*4,3)
  for(let r=30;r<800;r=r*1.27+14){
    let a=x+r,b=y
    for(let i=1;i<=27;i++){
      const t=TAU*i/27,d=r*(.84+rand()*.26),p=x+cos(t)*d,q=y+sin(t)*d
      if(rand()>.23)stroke(c,a,b,p,q,rand()*2+1)
      a=p;b=q
    }
  }
})
shared.glaze=map(2048,2048,(c,w,h)=>{
  for(let i=0;i<11;i++)fissure(c,420,365,TAU*i/11,170+rand()*790,2+rand()*5,3)
  for(let i=0;i<18;i++)fissure(c,rand()*w,rand()*h,rand()*TAU,950,1+rand()*3,2)
})
shared.atlas=map(4096,1024,(c,w,h)=>{
  c.fillStyle='rgba(22,11,4,.86)'
  c.fillRect(0,332,w,202)
  for(const y of [305,326,534,554])stroke(c,0,y,w,y,5)
  for(let i=0;i<256;i++){
    const x=i*w/256
    stroke(c,x,300,x,300-(i%8?i%2?17:32:62),i%8?2:4)
  }
  c.font='bold 133px "Times New Roman", serif'
  c.textAlign='center'
  c.letterSpacing='9px'
  for(let i=-1;i<2;i++){
    const x=w*(.5+i/3)
    c.fillStyle='#050000';c.fillText('TEMPUS FUGIT',x+4,487)
    c.fillStyle='#fff';c.fillText('TEMPUS FUGIT',x,480)
    c.save();c.translate(x+682,432);c.rotate(PI/4);c.strokeStyle='white';c.lineWidth=7;c.strokeRect(-23,-23,46,46);c.restore()
  }
})
function mat(mode,color,metal=.8,rough=.12,shine=0,options={}){
  return new T.ShaderMaterial({vertexShader:vertex,fragmentShader:surface,side:T.DoubleSide,
    uniforms:{...shared,mode:U(mode),base:U(new T.Color(color)),rough:U(rough),metal:U(metal),shine:U(shine)},...options})
}
const brass=mat(1,0xc58739,.91,.13), gold=mat(1,0xffca67,.95,.035), dark=mat(1,0x493421,.87,.18)
const black=mat(1,0x202026,.88,.155),hot=mat(0,0xffb23d,.58,.09,2.8)
const silk=mat(9,0x1a1a21,.07,.56),hoodMat=mat(10,0x171820,.09,.49,0,{transparent:true})
const obsidian=mat(8,0x201f21,.34,.46), carbon=mat(14,0x26242a,.44,.23)
const molten=mat(6,0xffc935,.94,.05),bead=mat(7,0xffbe26,.87,.048,1.2)
const ghost={transparent:true,depthWrite:false,side:T.FrontSide}
function place(parent,obj,x=0,y=0,z=0){obj.position.set(x,y,z);parent.add(obj);return obj}
const group=(p,...xyz)=>place(p,new T.Group(),...xyz)
const mesh=(p,g,m,...xyz)=>place(p,new T.Mesh(g,m),...xyz)
const box=(p,m,x,y,z,w,h,d,r=0)=>mesh(p,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z)
const ring=(p,m,r,t,y=0,n=144)=>{let o=mesh(p,new T.TorusGeometry(r,t,10,n),m,0,y,0);o.rotation.x=PI/2;return o}
const cyl=(p,m,r,h,y=0,r2=r,n=96)=>mesh(p,new T.CylinderGeometry(r,r2,h,n),m,0,y,0)
const ball=(p,m,r,x=0,y=0,z=0,n=28)=>mesh(p,new T.SphereGeometry(r,n,Math.ceil(n*.7)),m,x,y,z)
function rod(p,m,a,b,r,r2=r,n=20){
  let line=b.clone().sub(a),o=cyl(p,m,r2,line.length(),0,r,n)
  o.position.lerpVectors(a,b,.5);o.quaternion.setFromUnitVectors(vec(0,1,0),line.normalize());return o
}
function pipe(p,m,pts,r,n=64){
  const curve=new T.CatmullRomCurve3(pts)
  return mesh(p,new T.TubeGeometry(curve,n,r,9,false),m)
}
function lathe(p,m,list){
  return mesh(p,new T.LatheGeometry(list.map(([r,y])=>new T.Vector2(r,y)),144),m)
}
function grid(p,m,w,h,fn){
  const g=new T.PlaneGeometry(1,1,w,h)
  const o=mesh(p,g,m)
  const pos=g.attributes.position,uv=g.attributes.uv
  o.frustumCulled=false
  o.shape=f=>{
    for(let i=0;i<pos.count;i++){
      const a=f(uv.getX(i),uv.getY(i))
      pos.setXYZ(i,a.x,a.y,a.z)
    }
    pos.needsUpdate=true;g.computeVertexNormals()
  }
  if(fn)o.shape(fn)
  return o
}
// 合并刚性零件，镜头中仅保留独立运动的层。
function condense(g){
  g.updateWorldMatrix(true,true)
  const inv=g.matrixWorld.clone().invert(),bins=new Map()
  g.traverse(o=>{
    if(!o.isMesh)return
    let geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
    if(!bins.has(o.material))bins.set(o.material,[])
    bins.get(o.material).push(geo)
  })
  g.clear()
  for(const [m,list] of bins)mesh(g,mergeGeometries(list),m)
}
function radial(p,n,r,fn,offset=0) {
  for(let i=0;i<n;i++){
    let a=offset+TAU*i/n,o=group(p,r*sin(a),0,r*cos(a));o.rotation.y=a;fn(o,i)
  }
}
const hour=group(scene,1.36,0,.18), cage=group(hour)
const radius=y=>.055+.788*(1-exp(-2.94*pow(max(y,0),1.56)))
const polar=(a,y,r)=>vec(sin(a)*r,y,cos(a)*r)
const flute=(u,v)=>polar((u-.5)*TAU,v*1.24,radius(v*1.24))
const contact=vec()
function relic(){
  const glass=mat(3,0xffffff,0,0,0,ghost),bottom=mat(4,0xffffff,0,0,0,ghost)
  const glassTop=grid(hour,glass,192,68,flute)
  const etching=grid(cage,mat(2,0xffffff,0,0,0,ghost),192,68,(u,v)=>polar((u-.5)*TAU,1.24*v,radius(1.24*v)+.003))
  etching.renderOrder=4;glassTop.renderOrder=3
  const reservoir=group(hour)
  const sand=mat(5,0xffbf39,.86,.056)
  grid(reservoir,sand,156,64,(u,v)=>polar((u-.5)*TAU,1.091*v,radius(1.091*v)-.03))
  const top=cyl(reservoir,sand,radius(1.09)-.031,.006,1.09)
  let skirt=grid(hour,bottom,160,56,(u,v)=>{let z=flute(u,v);z.y*=-1;return z})
  skirt.renderOrder=3
  const bed=group(hour)
  lathe(bed,sand,[[0,-1.24],[.77,-1.24],[.77,-1.06],[.63,-1.04],[.33,-.96],[.12,-.845],[0,-.832]])
  for(const sign of [1,-1]){
    const cap=group(cage)
    if(sign<0)cap.rotation.z=PI
    lathe(cap,brass,[[0,1.196],[.79,1.196],[.89,1.187],[.91,1.208],[.894,1.24],[.926,1.26],[.926,1.307],[.885,1.328],[.884,1.367],[.81,1.395],[.78,1.432],[.34,1.455],[.31,1.49],[.22,1.5],[.182,1.56],[.11,1.61],[0,1.65]])
    for(const [r,y,t,m] of [[.831,1.15,.011,gold],[.88,1.183,.017,dark],[.917,1.212,.009,gold],[.919,1.265,.014,gold],[.94,1.325,.013,brass],[.872,1.379,.013,gold],[.723,1.451,.008,gold],[.486,1.47,.016,dark],[.306,1.494,.01,gold],[.135,1.605,.012,gold]])ring(cap,m,r,t,y)
    radial(cap,120,.923,(o,i)=>box(o,i%5?dark:gold,0,1.288,0,i%5?.019:.028,i%5?.043:.069,.019))
    radial(cap,32,.826,(o,i)=>{
      box(o,dark,0,1.373,0,.102,.053,.108).rotation.x=.46
      if(i%4===0){
        box(o,brass,0,1.31,.061,.129,.213,.092,.016)
        ball(o,gold,.033,0,1.345,.113,10)
        ball(o,hot,.014,0,1.26,.12,10)
        box(o,gold,0,1.147,.016,.043,.14,.037).rotation.x=.21
      }
    })
    cyl(cap,dark,.062,.18,1.631,.11)
    cyl(cap,gold,.001,.16,1.79,.049)
    ring(cap,gold,.072,.014,1.709)
    ball(cap,hot,.037,0,1.736,0)
    ring(cap,gold,.094,.012,.089)
    ring(cap,dark,.072,.017,.052)
    ring(cap,brass,.064,.009,.024)
    ring(cap,gold,.132,.006,.126)
  }
  // 两侧的嵌套支架，另有一条背向镜头的中梁
  for(const angle of [-1.84,1.84,PI]){
    const post=group(cage)
    post.rotation.y=angle
    for(let i=-1;i<=1;i++){
      let pts=[]
      for(let j=0;j<=36;j++){
        let y=j/36*2.5-1.25
        pts.push(vec(i*(.043+.034*cos(y*3)),y,.89-.19*pow(cos(y*1.257),4)+.081*cos(y*3.5)))
      }
      pipe(post,i?gold:dark,pts,i?.012:.035)
    }
    for(const s of [-1,1]){
      for(let j=0;j<6;j++)ring(group(post,0,s*(1.07+j*.023),.83+j*.005),j%2?brass:gold,.065,.008,0,24)
      ball(post,brass,.075,0,s*.463,.80).scale.y=1.7
    }
    ball(post,brass,.096,0,0,.784)
    ball(post,hot,.048,0,0,.87)
  }
  // 不同平面上的天球刻度环
  for(let j=0;j<3;j++){
    let halo=group(hour,0,0,-.47)
    let g=group(halo),r=1.89+j*.097
    ring(g,j===1?dark:gold,r,j===1?.032:.009,0,256)
    if(j===1){
      for(let s of [-1,1])ring(g,brass,r+.045*s,.01,0,256)
      radial(g,240,r,(o,i)=>{
        box(o,i%5?brass:gold,0,0,0,i%5?.012:.021,.078,i%5?.064:.115)
        if(i%20===0){
          let m=box(o,brass,0,0,.006,.136,.09,.136)
          m.rotation.y=.785
          ball(o,hot,.023,0,.054,.007,10)
        }
      })
    }
    condense(g)
    halo.rotation.x=-PI/2
    updates.push(t=>{
      halo.rotation.y=(j-1)*(.31+.13*sin(t*.49))-.08
      g.rotation.y=t*(j===1?.023:-.054)
    })
  }
  // 不将铭文和支柱烘焙到同一网格，破裂后独立移除
  cage.remove(etching);condense(cage);cage.add(etching)
  const drops=Array.from({length:28},(_,i)=>ball(hour,bead,.005+.009*rand(),0,0,0,10))
  updates.push(t=>{
    hour.position.y=.052*sin(t*1.43)
    cage.rotation.y=(min(t,8.3)-7.68)*.116
    let f=step(8.3,10.7,t)
    glassTop.visible=etching.visible=t<8.3
    reservoir.scale.set(1-.86*f,1-.996*f,1-.86*f)
    reservoir.position.y=-.04*f
    reservoir.visible=f<1
    top.position.y=1.09+.004*sin(3*t)
    contact.copy(flute(.321,.64)).add(hour.position)
    for(let i=0;i<drops.length;i++){
      let d=drops[i], v=(t*(1.2+.1*sin(i))+i*.61803)%1
      d.position.set(.028*sin(i)*v,-.845*v*v,.026*cos(i)*v)
      d.scale.y=1.2+v*1.15
      d.visible=t<8.3+v*.78
    }
    bed.scale.y=1-.047*step(0,8,t)
    bed.position.y=(bed.scale.y-1)*1.24
  })
}
function pillar(){
  const column=group(scene,-3.65,0,3.12)
  cyl(column,obsidian,1.33,12,0,1.33,64)
  radial(column,36,1.316,(o,i)=>{
    box(o,obsidian,0,0,0,.137,12,.12,.018)
    if(i%3===0)box(o,brass,.082,0,.03,.014,12,.018)
    for(let j=-4;j<5;j++){
      let p=group(o,0,j*.83+.33,0)
      for(let k=-1;k<=1;k++){
        let d=box(p,k===0&&i%3===0?dark:obsidian,0,k*.15,.064,.144,.144,.039)
        d.rotation.z=PI*.25
      }
      box(p,obsidian,.047,.292,.061,.035,.235,.039).rotation.z=-.38
      box(p,obsidian,-.047,.292,.061,.035,.235,.039).rotation.z=.38
      if(i%3===0)ball(p,brass,.027,0,0,.086,10)
    }
  })
  for(let y of [-1.62,-1.54,-1.36,1.66,1.76,1.82])ring(column,y===1.76||y===-1.54?dark:obsidian,1.38,.037,y)
  condense(column)
}

const actor=group(scene),head=group(actor,0,.58,0)
// 读取 MediaPipe 的通用人脸拓扑，切出眼眶、闭合唇缝并做两轮平滑细分。
function faceGeometry(){
  const lines=face.split('\n')
  let pts=lines.filter(l=>l.startsWith('v ')).map(l=>vec(...l.split(' ').slice(1).map(Number)))
  const eye=new Set([33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246,
    362,382,381,380,374,373,390,249,263,466,388,387,386,385,384,398])
  const mouth=new Set([78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191])
  let tris=lines.filter(l=>l.startsWith('f ')).map(l=>l.split(' ').slice(1).map(t=>parseInt(t)-1))
    .filter(a=>!a.every(i=>eye.has(i))&&!a.every(i=>mouth.has(i)))
  pts.forEach((p,i)=>{
    if(eye.has(i))p.y=2.625+1.7*(p.y-2.625)
    if(mouth.has(i))p.y=-4.22+(p.y+4.22)*.22
  })
  for(let pass=0;pass<3;pass++){
    const edges=new Map(),links=pts.map(()=>new Set()),np=pts.map(p=>p.clone()),nt=[]
    function split(a,b,c){
      links[a].add(b);links[b].add(a)
      const key=min(a,b)*100000+max(a,b)
      if(edges.has(key)){
        const [i,d]=edges.get(key)
        np[i].multiplyScalar(.75).addScaledVector(pts[d],.125).addScaledVector(pts[c],.125)
        return i
      }
      const i=np.push(pts[a].clone().lerp(pts[b],.5))-1
      edges.set(key,[i,c])
      return i
    }
    for(let [a,b,c] of tris){
      let d=split(a,b,c),e=split(b,c,a),f=split(c,a,b)
      nt.push([a,d,f],[b,e,d],[c,f,e],[d,e,f])
    }
    links.forEach((set,i)=>{
      const k=set.size
      if(k<5)return
      np[i].multiplyScalar(.625)
      for(let j of set)np[i].addScaledVector(pts[j],.375/k)
    })
    pts=np;tris=nt
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pts.flatMap(p=>p.toArray()),3))
  geo.setIndex(tris.flat());geo.computeVertexNormals()
  return geo
}
function oracle(){
  const geo=faceGeometry()
  const skin=mat(11,0x806454,.3), porcelain=mat(12,0xffffff,0)
  const faceGroup=group(head,0,0,.03)
  faceGroup.scale.setScalar(.107)
  mesh(faceGroup,geo,skin)
  const mask=mesh(faceGroup,geo,porcelain,0,0,.145)
  mask.scale.set(1.052,1.038,1.022)
  const orig=geo.attributes.position.array.slice()
  const mouth=ball(faceGroup,black,1,0,-4.2,4.52)
  mouth.scale.set(2.12,.33,.58)
  const eyes=[]
  for(const s of [-1,1]){
    let eye=ball(faceGroup,mat(13,0x35280b,.43,.048),1,s*3.02,2.617,2.648,64)
    eye.scale.setScalar(1.37)
    eyes.push(eye)
  }
  ball(head,black,.732,0,.12,-.216).scale.set(1,1.19,1)
  cyl(head,carbon,.43,.95,-.894,.50)
  for(let i=0;i<10;i++)ring(head,i%3?black:brass,.452,.033,-.602-i*.069,64)
  // 耳侧陀螺与垂饰
  for(let s of [-1,1]){
    const mount=group(head,s*.745,.105,-.059)
    mount.rotation.z=-s*PI/2
    cyl(mount,black,.277,.158,0,.29)
    for(let i=0;i<9;i++){
      ring(mount,[dark,gold,black,brass][i%4],.264-.026*i,.012,.096+.018*sin(i),80)
    }
    radial(mount,32,.216,(o,i)=>box(o,i%4?brass:gold,0,.114,0,.022,.019,.052))
    ball(mount,hot,.047,0,.107,0)
    for(let j=0;j<4;j++){
      let a=vec(s*(.787+.034*j),-.08,.08-.083*j)
      let b=vec(s*(.795+.05*j),-.994,.102-.02*j)
      pipe(head,j%2?gold:dark,[a,a.clone().lerp(b,.6).add(vec(s*.02,0,.03)),b],j%2?.008:.016)
      for(let i=0;i<7;i++){
        const p=a.clone().lerp(b,.053*i+.035*j)
        ball(head,i===3?gold:brass,.019,...p.toArray(),10)
      }
    }
    pipe(head,brass,[vec(s*.68,.29,-.14),vec(s*.494,.75,.39),vec(s*.17,.965,.43),vec(0,.952,.45)],.015)
  }
  const hood=group(head)
  const backDrape=grid(actor,hoodMat,72,30,(u,v)=>{
    const a=(u-.5)*2.26
    const r=.69+.72*v+.034*sin(a*15+v*3)
    return vec(-r*cos(a)-.2,.87-2.69*v-.37*abs(sin(a)),r*sin(a))
  })
  backDrape.renderOrder=1
  function drape(u,v,layer){
    const a=(u-.5)*PI*1.47
    const pleats=.020*sin(9*a+v*3)+.01*cos(17*a+v*6)+.01*sin(27*a+v*2)
    const w=1.005+v*.07+pleats+layer*.036
    return vec(w*sin(a)*(1+.27*step(1.42,2.27,abs(a))),w*cos(a)*1.08-.04-v*v*1.37,.60-v*1.18-abs(sin(a))*.67+pleats*1.4+.085*cos(a*4+v*3)+layer*.031)
  }
  for(let j=0;j<3;j++){
    let shade=grid(hood,hoodMat,192,36,(u,v)=>drape(u,v,j))
    shade.renderOrder=2+j
    const hem=Array.from({length:181},(_,i)=>drape(i/180,0,j))
    pipe(hood,j===2?brass:black,hem,j===2?.013:.026,180)
  }
  // 肩部经纬参数保持稳定，浸润区和重力形变共用同一个中心
  const robe=grid(actor,silk,256,100)
  function cloth(u,v,t){
    const a=u*TAU, phase=.063*sin(a*11+v*7+sin(a*3-v*6))+.033*cos(a*21-v*8)+.016*sin(33*a+sin(a*6)+v*5)
    const w=step(0,.245,v),d=step(.18,.72,v),fall=max(0,t-9.5)
    const local=u>.5?u-1:u
    const strain=exp(-pow((local-.075)/.137,2)-pow((v-.2)/.36,2))
    const weight=(.066*sin(13*fall)*exp(-fall*2.7)+.221*step(0,.38,fall))*strain
    const pleat=phase*(.39+w*.87)+.018*sin(t*2.4+a*10)*v
    const x=(.49+.675*w+.07*d+pleat)*sin(a)
    const z=(.51+.895*w+.12*d+pleat)*cos(a)
    const y=-.35-.49*w-.104*cos(a)*w-2.86*pow(v,1.63)-weight+.28*pleat+.18*cos(a)*w
    if(t<=17.86||t>=22.86)return vec(x,y,z)
    const r=Math.hypot((local-.075)*6.8,(v-.165)*6.2), age=t-17.86
    const ripple=age>0?.021*sin((r-.453*age)*57)*exp(-age*1.6-((r-age*.453)**2)/.007)*step(0,.068,age):0
    return vec(x,y+ripple,z+ripple*.8)
  }
  const collar=group(actor)
  for(let j=0;j<9;j++){
    let h=group(collar,0,-.318-j*.049,0)
    h.rotation.z=-.16
    let o=ring(h,j===3||j===7?brass:black,.532+.039*j,.034,0,98)
    o.scale.y=1.095
  }
  condense(collar)
  updates.push(t=>{
    const walk=1-step(4.35,5.54,t)
    actor.position.set(approach(t),.043*walk*sin(t*6.45)+.013*sin(t*2),-.03)
    head.rotation.set(.092-.15*step(4.4,7.5,t)+.14*step(8.4,10.4,t)-.15*step(11,15,t),1.25-.17*step(4,7.6,t)-.259*step(9.2,14.97,t),-.035*sin(t*1.54))
    head.position.x=.054*sin(t*5.4)*walk+.137*step(5.1,8,t)-.25*step(8.3,9.55,t)+.122*step(10,16,t)
    const glance=step(15.04,17.09,t)
    head.rotation.x+=.296*glance-.096*step(18.52,21.62,t)
    head.rotation.y-=.364*glance
    head.rotation.z-=.092*glance
    const smile=step(11.43,14.6,t)
    for(let i=0;i<orig.length;i+=3){
      const x=orig[i],y=orig[i+1]
      const influence=exp(-pow((abs(x)-2.34)/1.21,2)-pow((y+4.25)/1.63,2))
      geo.attributes.position.array[i]=x*(1+.1*smile*influence)
      geo.attributes.position.array[i+1]=y+.53*influence*smile
    }
    geo.attributes.position.needsUpdate=true
    geo.computeVertexNormals()
    eyes.forEach((o,i)=>o.rotation.set(.018+.21*step(8.36,9.63,t)-.37*step(11,15,t)+.472*glance-.123*step(19,21.78,t),-.13-.12*step(10,15,t)+.06*(1-2*i),0))
    robe.shape((u,v)=>cloth(u,v,t))
    shared.spill.value.copy(cloth(.075,.165,t)).add(actor.position)
  })
}
function approach(t){
  const start=-10.35, end=-1.98
  // 60 fps 时，第 141 至 200 帧完全位于柱体投影内。
  const a=-4.831, b=-4.228
  if(t<2.35){
    const s=t/2.35
    return lerp(start,a,s+.54*s*s*(1-s))
  }
  if(t<3.35){
    const s=t-2.35
    return lerp(a,b,s+.67*s*(1-s)*(1-2*s))
  }
  const s=clamp((t-3.35)/2.25)
  return lerp(b,end,s+s*s*(1-s))
}
function dolly(t,postU){
  const in1=step(0,8.4,t), in2=step(8.1,15.98,t), soak=step(8.3,10.5,t)
  const ax=-2.24+2.18*in1-.63*soak-.93*step(10.5,16,t)
  const ay=.015+.092*in1-.406*soak+1.04*step(10.4,15.95,t)
  const r=14.19-4.98*in1-5.39*in2
  const angle=.146-.192*in1+.275*in2
  const shake=sin(t*65)*.029*exp(-max(0,t-8.3)*7)*(t>=8.3)
  camera.position.set(ax+r*sin(angle),ay+.46*cos(t*.43),r*cos(angle))
  camera.lookAt(ax+shake,ay+shake*.45,0)
  postU.focus.value=r-.21-.38*in1-.15*soak
  postU.aperture.value=18+4*in1-4*in2
}
async function background(){
  const img=await new T.TextureLoader().loadAsync(nave)
  img.colorSpace=T.SRGBColorSpace
  const back=mesh(scene,new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{tex:U(img),time:shared.time},vertexShader:quad,
    fragmentShader:`varying vec2 q;uniform sampler2D tex;uniform float time;
    void main(){
      vec2 uv=(q-.5)*vec2(.768,.932)*(1.-time*.014)+vec2(.50+.064*sin(.37*time),.5-.028*sin(time*.33));
      vec3 col=texture2D(tex,uv).rgb;
      gl_FragColor=vec4(col*vec3(.82,.91,1.),1.);gl_FragDepth=.999;
    }`,depthWrite:true
  }))
  back.frustumCulled=false;back.renderOrder=-10
}
window.setup=async(width,height)=>{
  const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:false})
  renderer.setSize(width,height)
  const gl=renderer.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info')
  console.log(dbg&&gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
  camera.aspect=width/height;camera.updateProjectionMatrix()
  await background()
  rendererHeight=height
  pillar();relic();oracle();hand();breakGlass();liquid();motes()
  germinate(scene,updates,shared,{mat,group,ball,grid,mesh,vertex,condense})
  const target=(d=1)=>new T.WebGLRenderTarget(Math.round(width/d),Math.round(height/d),{type:T.HalfFloatType,depthBuffer:d===1})
  const frame=target(),low=target(4),a=target(4),wide=target(12),b=target(12)
  frame.depthTexture=new T.DepthTexture(width,height)
  const postU={frame:U(frame.texture),bloom:U(a.texture),aura:U(b.texture),depth:U(frame.depthTexture),px:U(new T.Vector2(1/1920,1/1080)),time:shared.time,flash:shared.flash,aperture:U(16),focus:U(5)}
  const blurU={image:U(null),px:U(new T.Vector2()),threshold:U(0)}
  const screen=(fragmentShader,uniforms)=>new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader:quad,fragmentShader,uniforms,depthTest:false,depthWrite:false}))
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1), grade=screen(post,postU), diffuse=screen(blur,blurU)
  function soften(src,tmp,dest,limit){
    blurU.image.value=src.texture;blurU.threshold.value=limit;blurU.px.value.set(1.35/dest.width,0)
    renderer.setRenderTarget(tmp);renderer.render(diffuse,ortho)
    blurU.image.value=tmp.texture;blurU.threshold.value=0;blurU.px.value.set(0,1.35/dest.height)
    renderer.setRenderTarget(dest);renderer.render(diffuse,ortho)
  }
  const output=document.createElement('canvas')
  output.width=min(1920,width);output.height=min(1080,height)
  const bitmap=output.getContext('2d',{alpha:false})
  bitmap.imageSmoothingQuality='high'
  window.frame=t=>{
    shared.time.value=t;shared.flash.value=t<8.3?0:exp(-(t-8.3)*7)
    shared.wetness.value=step(9.5,9.92,t)*.32+.68*step(9.83,12.65,t)
    dolly(t,postU)
    for(let tick of updates)tick(t)
    follow(t,camera,postU,shared.spill.value)
    shared.lightPos.value.copy(hour.position).add(vec(0,.66,0))
    renderer.setRenderTarget(frame);renderer.render(scene,camera)
    soften(frame,low,a,.86);soften(a,wide,b,.0)
    renderer.setRenderTarget(null);renderer.render(grade,ortho)
    bitmap.drawImage(renderer.domElement,0,0,output.width,output.height)
    return output.toDataURL('image/jpeg',.987).split(',')[1]
  }
}

// 掌根由食指末端的正向运动学结果反推，触碰时指腹贴合双锥表面。
function hand(){
  const palm=group(scene),wrist=group(palm)
  box(wrist,carbon,.302,-.02,0,.596,.62,.219,.089)
  const hinges=[]
  function joint(parent,r){
    ball(parent,dark,r)
    for(let s of [-1,1]){
      const h=group(parent,0,0,r*.85*s)
      h.rotation.x=PI*.5*s
      cyl(h,gold,.89*r,.31*r,0,.89*r,24)
      cyl(h,black,.66*r,.36*r,0,.66*r,20)
      ring(h,brass,r*.48,.088*r,.186*r,28)
      cyl(h,brass,r*.34,.42*r,0,r*.34,6)
    }
  }
  function digit(index,y,lengths,baseX=.62){
    let parent=group(palm,baseX,y,0)
    const joints=[]
    for(let i=0;i<lengths.length;i++){
      let l=lengths[i],r=(.079-i*.009)*(index===3?.81:index===4?1.16:1)
      const h=group(parent)
      joints.push(h)
      const bone=group(h)
      joint(bone,r)
      rod(bone,black,vec(),vec(l,0,0),r*.57,r*.55)
      const start=vec(r*.85,0,0),end=vec(l-r*.78,0,0)
      rod(bone,carbon,start,end,r*.94,r*.78)
      for(let j=0;j<3;j++){
        let a=start.clone().lerp(end,[.06,.21,.89][j])
        rod(bone,j===1?dark:gold,a,a.clone().add(vec(.012,0,0)),r*.97,r*.97)
      }
      box(bone,brass,l*.5,.008,r*.82,l*.4,.018,.012,.004)
      if(i===lengths.length-1){
        ball(bone,gold,r*.89,l-r*.8,0,0)
        ball(bone,black,r*.85,l-r*.85,-.011,0).scale.x=.91
      }
      condense(bone)
      parent=group(h,l,0,0)
    }
    hinges.push(joints)
    return parent
  }
  let end
  for(let i=0;i<4;i++){
    let y=.214-i*.157,x=.624-i*i*.014
    const a=vec(.067,y*.54,.087),b=vec(x-.06,y,.088)
    rod(wrist,brass,a,b,.055,.059)
    rod(wrist,carbon,a.clone().add(vec(.086,.0,.023)),b.clone().add(vec(-.059,0,.022)),.056,.05)
    let k=[1,1.05,.924,.746][i]
    const tip=digit(i,y,[.381*k,.256*k,.211*k],x)
    if(i===0)end=tip
  }
  digit(4,-.251,[.302,.256,.196],.195)
  const medallion=group(wrist,.267,0,.173)
  medallion.rotation.x=PI/2
  cyl(medallion,dark,.144,.046)
  for(let i=0;i<4;i++)ring(medallion,i%2?black:gold,.142-i*.029,.009,.024,48)
  ball(medallion,hot,.029,0,.029,0)
  joint(wrist,.167)
  condense(wrist)
  const fore=group(scene)
  for(let i=0;i<3;i++){
    const a=polar(i*TAU/3,0,.125),b=polar(i*TAU/3,1.15,.133)
    rod(fore,gold,a,b,.039)
    rod(fore,carbon,a.clone().lerp(b,.14),b,.072)
  }
  for(let i=0;i<9;i++)cyl(fore,i%3===1?gold:black,.204+i*.006,.054,.347+i*.087)
  cyl(fore,mat(0,0x111018,.04,.64),.463,2.2,2.06,.273)
  condense(fore)
  updates.push(t=>{
    const reach=.69*step(5.3,7.82,t)+.31*step(7.02,8,t),lift=step(5.03,7.34,t)
    const release=step(8.30,9.76,t), recoil=step(8.30,8.83,t)
    palm.visible=fore.visible=t>5&&t<9.8
    if(!palm.visible)return
    hinges.forEach((joints,i)=>{
      let bend=(1-reach)*.46+release*.41
      const angles=i===0?[.275,-.17,-.121]:
        i===4?[-1.08,.98,.48]:[-.22-i*.126,-.63-i*.133,-.53]
      joints.forEach((o,j)=>{
        o.rotation.z=angles[j]-bend*(j===0?.44:1)
        o.rotation.y=i===4?-.41:-.039*i
      })
    })
    palm.position.set(0,0,0)
    palm.rotation.set(-.22,.186,.247+.71*(1-reach)+.15*recoil)
    const tip=end.getWorldPosition(vec())
    palm.position.copy(contact).sub(tip)
    palm.position.x-=1.28*(1-reach)+.48*recoil
    palm.position.y-=3.64*(1-lift)+.21*(1-reach)+3.52*release
    palm.position.z+=.4*(1-lift)+.41*recoil
    fore.position.copy(palm.position)
    fore.quaternion.setFromUnitVectors(vec(0,1,0),vec(-.61,-.92,.69).normalize())
  })
}
function breakGlass(){
  const glass=mat(15,0xffffff,0,0,0,{transparent:true,depthWrite:false})
  const parts=group(scene),pieces=[]
  // 在柱坐标中扇形切分，碎片分别沿重心和法向飞出并受重力影响。
  const nx=28,ny=11
  const points=Array.from({length:ny+1},(_,j)=>Array.from({length:nx+1},(_,i)=>
    flute((i+(i!==0&&i!==nx?rand()*.86-.43:0))/nx,(j+(j!==0&&j!==ny?rand()*.92-.46:0))/ny)))
  for(let j=0;j<ny;j++){
    for(let i=0;i<nx;i++){
      const a=points[j][i],b=points[j][i+1],c=points[j+1][i+1],d=points[j+1][i]
      for(const tri of rand()<.5?[[a,b,c],[c,d,a]]:[[a,b,d],[d,b,c]]){
        const center=tri.reduce((o,p)=>o.add(p),vec()).divideScalar(3)
        const v=tri.map(p=>p.clone().sub(center))
        const tip=v[0].clone().cross(v[1]).normalize().multiplyScalar(.015)
        const geom=new T.BufferGeometry().setFromPoints([...v,tip])
        geom.setIndex([0,1,2,0,1,3,1,2,3,2,0,3]);geom.computeVertexNormals()
        let o=mesh(parts,geom,glass)
        o.renderOrder=6
        const speed=.4+rand()*2.6
        const velocity=vec(center.x,0,center.z).normalize().multiplyScalar(speed)
        velocity.y=rand()*2.6-.75
        velocity.z+=.49
        pieces.push({o,center,velocity,axis:vec(rand()-.5,rand()-.5,rand()-.5).normalize(),spin:rand()*8+1})
      }
    }
  }
  parts.position.set(1.36,.052*sin(8.3*1.43),.18)
  updates.push(t=>{
    let elapsed=t-8.3
    parts.visible=elapsed>=0&&elapsed<3.6
    if(!parts.visible)return
    for(let {o,center,velocity,axis,spin} of pieces){
      const s=elapsed*(.72+.29*exp(-elapsed*3))
      o.position.copy(center).addScaledVector(velocity,s)
      o.position.y-=1.68*s*s
      o.setRotationFromAxisAngle(axis,s*spin)
    }
  })
}
function liquid(){
  // 流束顶点以发射时间为参数，让末端随肩部接触面移动。
  const span=1.2
  function arc(k,f,t){
    const pending=t-f*span
    const origin=vec(1.1+.13*sin(pending*9+k),.772-.61*step(8.9,10.62,pending),.532+.097*cos(k+pending*8))
    const p=origin.lerp(shared.spill.value,f)
    const e=sin(PI*f)
    p.x+=e*.085*sin(k+t*6+2*f)
    p.y+=e*(.63+.25*sin(k*1.68+pending*3))+.082*sin(7*k)*f
    p.z+=e*(.29*sin(k*2.7)+.08*cos(k+14*f-t*6))+.072*cos(k*3)*f
    return p
  }
  for(let k=0;k<9;k++){
    const g=grid(scene,molten,15,64)
    const delay=k===0?0:rand()*.48, scale=k===0?.19:.021+rand()*.061
    updates.push(t=>{
      const leading=clamp((t-8.30-delay)/span),trailing=clamp((t-10.55+delay)/span)
      g.visible=leading>trailing
      if(!g.visible)return
      let center,tangent,a,b,rad
      g.shape((u,v)=>{
        const f=lerp(trailing,leading,v)
        if(!u){
          center=arc(k,f,t)
          tangent=arc(k,f+.001,t).sub(center).normalize()
          a=tangent.clone().cross(vec(0,0,1)).normalize()
          b=tangent.clone().cross(a).normalize()
          rad=scale*(1+.31*sin(f*17-t*7+k)+.25*sin(f*24-t*13)+.149*sin(f*57-t*25+k))
          rad*=sqrt(step(0,.036,leading-f)*(trailing?step(0,.063,f-trailing):1))
        }
        return center.clone().addScaledVector(a,rad*cos(u*TAU)).addScaledVector(b,rad*sin(u*TAU))
      })
    })
  }
  const beads=new T.InstancedMesh(new T.SphereGeometry(1,10,8),molten,655)
  const dummy=new T.Object3D()
  beads.frustumCulled=false;scene.add(beads)
  const drops=Array.from({length:beads.count},(_,i)=>({
    splash:i>407, start:i>407?9.5+rand()*1.84:8.3+rand()*1.43, dir:vec(rand()-.5,rand()-.33,rand()-.46),
    r:.005+pow(rand(),3)*.043, k:rand()*7, span:1.2+rand()*.79
  }))
  updates.push(t=>{
    let count=0
    for(let drop of drops){
      const {splash,start,dir,r,k,span}=drop,s=(t-start)/span
      if(s<0||s>1.37)continue
      let p
      if(splash){
        p=shared.spill.value.clone().addScaledVector(dir,s*2.32)
        p.y+=s*1.63-s*s*5.2
      }else{
        p=arc(k,s,t).addScaledVector(dir,s*2.7)
        p.y-=.81*s*s
      }
      dummy.position.copy(p)
      dummy.scale.setScalar(r*min(1,(1.37-s)*5));dummy.scale.y*=splash?1.21:1.36
      dummy.rotation.z=splash?.18:-1.1+s*.54
      dummy.updateMatrix()
      beads.setMatrixAt(count++,dummy.matrix)
    }
    beads.count=count;beads.instanceMatrix.needsUpdate=true
  })
}

// 分层的浮尘、飞溅细金和肩部热雾。按视距扩大散焦点并补偿亮度。
function motes(){
  const n=6000,attr=[]
  for(let i=0;i<n;i++)attr.push(rand(),rand(),rand(),rand())
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(n*3),3))
  geo.setAttribute('seed',new T.Float32BufferAttribute(attr,4))
  const points=new T.Points(geo,new T.ShaderMaterial({
    uniforms:{...shared,height:U(rendererHeight)},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
    attribute vec4 seed;
    uniform float time,height;
    uniform vec3 spill;
    varying vec4 color;
    void main(){
      float t=time;
      vec3 p=(seed.xyz-.5)*vec3(18.,9.,14.);
      float g=seed.w;
      float r=.002+pow(g,7.)*.009;
      float bright=pow(g,3.)*.78*(.64+.35*sin(seed.x*67.+t*.92));
      vec3 tint=mix(vec3(.25,.54,.64),vec3(1.,.61,.18),step(.17,seed.x));
      p.y+=sin(t*.61+seed.z*11.)*.23;
      p.x+=t*.042+.17*cos(t*.57+seed.y*62.);
      if(gl_VertexID>=3620){
        float phase=(t-9.5-seed.z*5.4);
        float life=1.44+g*2.3;
        float f=phase/life;
        p=spill+vec3((seed.x-.5)*(1.+2.3*f)+.18*sin(phase*2.+seed.z*6.),f*2.7,(seed.y-.5)*(1.1+f));
        r=.002+.004*g;
        tint=vec3(1.,.46,.048);
        bright=(.43+pow(g,4.)*4.)*smoothstep(0.,.05,f)*(1.-smoothstep(.25,1.,f));
        if(gl_VertexID>=5740){r=.08+.26*max(.0,f);bright*=.025;}
      }
      vec4 view=modelViewMatrix*vec4(p,1.);
      float size=height*r*4.17/max(.01,-view.z);
      float blur=height*.029*min(1.,abs(view.z+length(cameraPosition)-.6)/max(.1,-view.z));
      gl_PointSize=clamp(size+blur,1.,165.);
      color=vec4(tint,bright*min(1.,size/gl_PointSize));
      gl_Position=projectionMatrix*view;
    }`,
    fragmentShader:`
    varying vec4 color;
    void main(){
      vec2 v=2.*gl_PointCoord-1.;
      float d=dot(v,v);
      gl_FragColor=color*(1.-smoothstep(.07,1.,d));
    }`
  }))
  points.frustumCulled=false;points.renderOrder=12;scene.add(points)
}
let rendererHeight
