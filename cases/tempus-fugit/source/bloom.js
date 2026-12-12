// 金滴落回衣料后，根、叶、花共用一条随衣料移动的三维生长曲线。
import * as T from 'three'
import { noise } from './shaders.js'

const {sin,cos,PI,max,min,pow,exp,sqrt}=Math, tau=2*PI
const smooth=(a,b,x)=>{const f=max(0,min(1,(x-a)/(b-a)));return f*f*(3-2*f)}
const mix=(a,b,f)=>a+(b-a)*f
const vector=(...a)=>new T.Vector3(...a)
const sprout=t=>smooth(17.94,21.62,t)
const bloom=t=>smooth(20.78,23.78,t)
function stalk(f,t){
  const breath=.018*sin(2.13*t-2.9*f)*f*f
  return vector(.305*f+.084*sin(5.76*f)*f+breath,
    .96*f-.024*bloom(t)*f*f-.022,
    .147*f+.052*sin(6.04*f)*f+.007*f*sin(t*1.71))
}

// 从面具上的反光循着视线移向落点。花茎抬起时跟随顶端，最后把焦点交给花蕊。
export function follow(t,camera,focus,root){
  if(t<=15.36)return
  const approach=smooth(15.36,18.14,t), f=sprout(t), open=bloom(t)
  const arc=smooth(17.44,25.64,t), a=.44-.76*arc
  const height=.07+.109*f-.168*open
  const aim=stalk(f,t).add(root)
  aim.x+=.012-.187*smooth(21.52,25,t)
  aim.y+=height
  aim.z+=.042+.034*f
  const distance=1.56+.50*f-.34*open
  const offset=vector(sin(a),.47-.17*f+.07*open,cos(a)).normalize().multiplyScalar(distance)
  const start=camera.getWorldDirection(vector()).multiplyScalar(3.84).add(camera.position)
  camera.position.lerp(offset.add(aim),approach)
  camera.lookAt(start.lerp(aim,approach))
  focus.focus.value=mix(focus.focus.value,distance+.05-.09*open,smooth(15.69,17.93,t))
  focus.aperture.value=mix(focus.aperture.value,30+14*open,approach)
}

const botanical=noise+`
varying vec2 st;
varying vec3 N,P;
uniform float time,kind,variation;
void main(){
  vec3 v=normalize(cameraPosition-P),n=normalize(N);
  if(dot(n,v)<0.)n=-n;
  vec3 l=normalize(vec3(-.52,.83,.42));
  float lum=.17+.67*max(0.,dot(n,l))+.27*max(0.,dot(n,vec3(.7,.4,-.5)));
  float sheen=pow(max(0.,dot(n,normalize(l+v))),26.);
  float rim=pow(1.-max(0.,dot(n,v)),2.4);
  float u=st.x*2.-1.,s=st.y;
  float grainRun=fb(vec2(u*57.+2.*sin(s*4.+variation),s*6.+variation*237.));
  float tissue=fb(st*vec2(17.,22.)+variation*187.);
  float edge=smoothstep(.92,1.,abs(u))+smoothstep(.969,1.,s);
  float mid=peak(u,.027);
  float veins=peak(sin((s-.26*pow(abs(u),1.22)+.02*tissue)*32.),.122)*(1.-abs(u));
  vec3 honey=vec3(1.,.468,.052);
  vec3 col;
  if(kind<.5){ // 叶脉与深绿的卷边
    vec3 green=mix(vec3(.006,.042,.024),vec3(.047,.257,.082),.12+.88*grainRun);
    green*=.61+tissue*.67+.29*s+.24*u;
    col=green*(lum+.28+rim*.5)+vec3(.64,.9,.59)*sheen*.25;
    col+=vec3(.53,.7,.12)*(.38*mid+.136*veins+.104*edge)*(.38+.64*lum);
    col+=honey*pow(edge*.5,2.)*.44;
  }else if(kind<1.5){ // 纵向纤维
    col=mix(vec3(.007,.062,.034),vec3(.211,.397,.061),grainRun)*(lum+.26)+.29*sheen;
    col+=honey*rim*.47;
  }else{ // 花瓣从琥珀色的根部过渡至温润的象牙白，细脉随曲面展开。
    float energy=.54+.5*smoothstep(21.25,23.10,time);
    float tip=smoothstep(.075,.8,s+.19*grainRun-.12*abs(u));
    vec3 petal=mix(vec3(1.,.35,.032),mix(vec3(.96,.64,.42),vec3(1.,.94,.79),variation),tip);
    float trans=.074+.29*abs(dot(n,vec3(.71,.41,-.56)));
    float pleat=.68+.41*grainRun+.18*(tissue-.5);
    float occlusion=.27+.73*smoothstep(.18,.93,s);
    float curl=.70+.3*cos(2.34*u+2.9*variation+.7*s);
    col=petal*(lum+trans)*pleat*occlusion*curl;
    col+=vec3(1.,.88,.65)*(.35*smoothstep(.8,1.,s)+.28*rim)*tip;
    col+=honey*(.32+grainRun*1.15)*pow(1.-s,2.)*energy;
    col+=vec3(1.,.82,.56)*(.16*sheen+.25*rim+.018*mid);
    col+=honey*(.16+.48*grainRun)*edge;
  }
  gl_FragColor=vec4(col,1.);
}`

export function germinate(scene,updates,shared,tools){
  const {mat,group,ball,grid,mesh,vertex}=tools
  const life=group(scene),flower=group(life)
  // 单独的随机序列确保增加花粉不会改变前面镜头的碎片、面具纹路或尘埃。
  let state=1927
  const rng=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  function material(kind,variation=.5){
    return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{time:shared.time,grain:shared.grain,
      kind:{value:kind},variation:{value:variation}},vertexShader:vertex,fragmentShader:botanical})
  }
  const gold=mat(7,0xffbb28,.91,.057,.72),spark=mat(0,0xffc64a,.61,.124,3.6)
  const seed=ball(life,mat(1,0xffc156,.95,.041,.17),.048,0,0,0,40)
  const white=ball(life,spark,.006,0,0,0,20)
  const crown=grid(life,gold,112,12)
  const spray=Array.from({length:17},(_,i)=>({
    dot:ball(life,i%4?gold:spark,.003+.005*rng(),0,0,0,10),
    a:i*2.39996,speed:.23+.36*rng(),height:.24+.53*rng()
  }))
  const stem=grid(life,material(1),16,54)
  const leafMat=material(0)
  const leaves=[[-1,.038,.321,.112,.29],[1,.115,.346,.118,-.38],[-1,.42,.307,.098,-.27],[1,.595,.212,.073,.31]]
    .map(([side,base,len,width,angle],i)=>({side,base,len,width,angle,i,sheet:grid(life,leafMat,24,36),dew:ball(life,gold,.014,0,0,0,14)}))
  // 花托包裹茎顶，俯仰时也与萼片相接。
  const receptacle=ball(flower,leafMat,.034,0,.009,0,28)
  receptacle.scale.y=1.17
  const petals=[]
  for(const [layer,count,len,width,pitch,at] of [
    [0,6,.232,.057,1.98,20.34],[1,9,.356,.102,1.49,20.88],
    [2,8,.298,.108,1.13,21.26],[3,6,.224,.096,.82,21.67]
  ]){
    for(let i=0;i<count;i++){
      const node=group(flower)
      node.rotation.y=(i+.33*layer)*tau/count+.073*(rng()-.5)
      const variation=rng(),sheet=grid(node,layer?material(2,variation):leafMat,22,32)
      petals.push({layer,len:len*(.93+.13*rng()),width,pitch:pitch+.117*(rng()-.5),at:at+.41*rng(),variation,sheet})
    }
  }
  // 蕊丝从花盘向外放射，花药与曲线端点绑定。
  const heart=group(flower)
  ball(heart,mat(1,0xcb7b0e,.67,.14,.34),.063,0,.044,0,40).scale.y=.82
  const filament=mat(0,0xffcb64,.6,.17,.56)
  for(let i=0;i<78;i++){
    const p=group(heart),u=sqrt((i+.4)/78)
    p.rotation.y=i*2.399963
    const r=.011+.091*u,h=.142-.04*u+.026*rng()
    const path=new T.QuadraticBezierCurve3(vector(0,.042,r*.31),vector(0,h*.85,r*.47),vector(0,h,r))
    mesh(p,new T.TubeGeometry(path,8,.0018,5,false),filament)
    ball(p,i%5?spark:gold,.004+.003*rng(),0,h,r,10).scale.y=1.67
  }
  tools.condense(heart)
  const dust=new T.InstancedMesh(new T.SphereGeometry(1,6,4),spark,245)
  dust.frustumCulled=false
  life.add(dust)
  const dummy=new T.Object3D()
  const pollen=Array.from({length:dust.count},(_,i)=>({
    at:22.43+2.13*rng(), angle:tau*rng(), drift:.097+.22*rng(), speed:.106+.246*rng(),
    size:(i%9?.0016:.0034)*(1+rng()), phase:tau*rng()
  }))
  updates.push(t=>{
    life.visible=t>16.56
    if(!life.visible)return
    life.position.copy(shared.spill.value)
    const f=sprout(t),open=bloom(t),tip=stalk(f,t)
    const fall=1-smooth(16.76,17.86,t),impact=smooth(17.86,18.14,t)
    seed.position.set(.068*fall,.021+.65*fall,-.041*fall+.019)
    const age=t-17.86
    crown.visible=age>0&&age<.39
    if(crown.visible)crown.shape((u,v)=>{
      const a=tau*u,r=.028+age*.289+.012*v*v
      const h=sin(PI*age/.39)*(.059+.012*cos(7*a)+.027*pow(.5+.5*sin(11*a+2*cos(a*3)),4))
      const z=r*cos(a),x=r*sin(a)
      return vector(x,-.81*z+.187*x+v*h-.012,z+v*h*.21)
    })
    for(const {dot,a,speed,height} of spray){
      const h=height*age-1.37*age*age
      dot.visible=age>0&&h>0
      const z=age*speed*cos(a),x=age*speed*sin(a)
      dot.position.set(x,h-.81*z+.187*x,z)
      dot.scale.setScalar(smooth(0,.019,h))
    }
    const rad=smooth(16.56,17.33,t)*(1-.55*impact)*(1-.99*smooth(18.2,19.23,t))
    seed.scale.set(rad*(1+.44*impact),rad*(1+.48*sin(PI*fall)-.48*impact),rad)
    white.position.copy(seed.position).addScaledVector(vector(.015,.025,.035),rad);white.scale.setScalar(rad*(.65+1.33*exp(-(((t-17.86)/.09)**2))))
    stem.visible=f>.005
    if(stem.visible)stem.shape((u,v)=>{
      const k=f*v,r=(.019- .008*k)*smooth(.001,.119,f)*(.98+.043*cos(7*u*tau))
      return stalk(k,t).add(vector(cos(tau*u)*r,0,sin(tau*u)*r))
    })
    for(const {sheet,dew,side,base,len,width,angle,i} of leaves){
      const g=smooth(base,base+.292,f)
      sheet.visible=dew.visible=g>.01
      if(!sheet.visible)continue
      const origin=stalk(base,t),sway=.044*sin(2.67*t+i*1.91)
      function blade(u,v){
        const x=2*u-1,arc=pow(max(.00001,sin(PI*v)),.78)
        const w=width*arc*x*g*(.29+.71*g)
        const a=angle+.17*v*sin(1.44*t+i)
        const along=len*v*g*(.12+.86*g)
        const dy=len*g*(v*(1-.59*g+sway)+.19*g*sin(PI*v))
        const fold=width*g*arc*(x*x*(.86-.61*g)+.13*x*sin(4.9*v+i)+.042*cos(v*24-4*x))
        return origin.clone().add(vector(side*(cos(a)*along-sin(a)*w),dy+fold,sin(a)*along+cos(a)*w))
      }
      sheet.shape(blade)
      dew.position.copy(blade(.63,.73)).y+=.008
      dew.scale.setScalar(g*(.68+.21*cos(i*2.7)))
    }
    const bud=smooth(18.12,18.94,t)
    flower.visible=bud>.01
    flower.position.copy(tip)
    flower.rotation.set(.17+.64*smooth(20.24,23.51,t)+.031*sin(2.29*t),.26*open,-.26+.27*open+.04*sin(1.82*t))
    flower.scale.setScalar(.229*bud+.771*smooth(19.84,22.03,t))
    if(flower.visible)for(const {layer,len,width,pitch,at,variation,sheet} of petals){
      const spread=smooth(at,at+1.73,t),flowering=layer!==0
      const bend=spread*(pitch+.023*sin(t*2.39+variation*8))
      const length=mix(flowering?.231:.31,len,spread)
      const span=mix(flowering?.052:.081,width,spread)
      sheet.shape((u,v)=>{
        const x=u*2-1
        const w=pow(max(.00001,sin(PI*pow(v,1.092))),flowering?.69:.95)
        const rolled=span*w*(x*x*(.45-.34*spread)+.037*cos(9*x+v*3)+.083*x*sin(5*v+variation*8))
        const theta=bend+.19*(1.-spread)+.34*spread*(v-.48)
        const reach=length*v
        const radius=.007+reach*sin(theta)+(.058-.054*spread)*sin(v*PI)+.009*spread*v*sin(v*PI)
        const lift=reach*cos(theta)+.009*spread*sin(v*PI)*(1.-x*x)+spread*w*.014*x
        return vector(span*w*x+.012*spread*sin(3*v+variation*7)*v,
          lift+rolled*sin(theta)+layer*.008,radius-rolled*cos(theta))
      })
    }
    heart.scale.setScalar(.25+.75*smooth(21.93,23.38,t))
    let n=0
    for(const {at,angle,drift,speed,size,phase} of pollen){
      const age=t-at
      if(age<0)continue
      const a=angle+age*.92,r=.035+drift*age
      dummy.position.copy(tip).add(vector(r*cos(a)-.075*age,.084+speed*age+.028*sin(t*3+phase),.079+r*sin(a)))
      dummy.scale.setScalar(size*smooth(0,.24,age)*(1-smooth(1.6,3.1,age))*(.77+.23*sin(t*4+phase)))
      dummy.updateMatrix();dust.setMatrixAt(n++,dummy.matrix)
    }
    dust.count=n;dust.instanceMatrix.needsUpdate=true
  })
}
