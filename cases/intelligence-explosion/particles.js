// 实时点云。每一帧将三维曲线投影到当前幻灯片预留的区域，再批量绘制发光粒子。
class Starfield {
  constructor(canvas) {
    this.canvas = canvas
    this.motion = matchMedia('(prefers-reduced-motion: reduce)')
    this.data = new Float32Array(65000 * 5)
    this.gpu = canvas.getContext('webgl2', { alpha:true, antialias:false, depth:false, premultipliedAlpha:true })
    if (this.gpu) this.initGL()
    else this.ctx = canvas.getContext('2d')
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.stop() })
    canvas.addEventListener('webglcontextrestored', () => { this.initGL(); this.resize() })

    // 固定种子让每次进入时的星群和路径一致。
    let seed = 1729
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
    this.stars = Array.from({length:1100}, () => [rand(),rand(),rand(),rand(),rand()])
    this.cloud = Array.from({length:28000}, () => [rand(),rand(),rand(),rand(),rand()])
    this.paths = Array.from({length:66}, () => {
      const a = Math.floor(rand()*64), b = (a+6+Math.floor(52*rand()))%64
      return [this.node(a), this.node(b), rand(), rand()]
    })
    this.time = 0
    this.frame = this.frame.bind(this)
    window.addEventListener('resize', () => this.resize())
    this.motion.addEventListener('change', () => this.resize())
    document.addEventListener('visibilitychange', () => document.hidden ? this.stop() : this.resize())
  }

  initGL() {
    const gl = this.gpu
    const program = gl.createProgram()
    const compile = (type, code) => {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, '#version 300 es\n'+code)
      gl.compileShader(shader)
      gl.attachShader(program,shader)
      gl.deleteShader(shader)
    }
    compile(gl.VERTEX_SHADER, `
      uniform vec2 viewport;
      uniform float pixelRatio;
      layout(location=0) in vec3 point;
      layout(location=1) in vec2 tint;
      out vec4 energy;
      void main() {
        gl_Position=vec4((point.xy/viewport-.5)*vec2(2.,-2.),0.,1.);
        gl_PointSize=max(2.,point.z*pixelRatio);
        vec3 colors=mix(vec3(1.,.43,.10),vec3(1.,.91,.71),tint.y);
        if (tint.y<0.) colors=vec3(.76,.85,1.);
        energy=vec4(colors*tint.x,0.);
      }`)
    compile(gl.FRAGMENT_SHADER,`
      precision mediump float;
      in vec4 energy;
      out vec4 light;
      void main() {
        vec2 pos = gl_PointCoord*2.-1.;
        float d = dot(pos,pos);
        float core=max(0.,1.-d);
        light = energy*core*core*(.25+.75*core*core);
      }`)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.enableVertexAttribArray(0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0)
    gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE,gl.ONE)
    this.program = program
  }

  point(x,y,size,light,tint=0.3) {
    const a = this.data, k = this.count
    a[k] = x
    a[k+1] = y
    a[k+2] = size
    a[k+3] = light
    a[k+4] = tint
    this.count = k+5
  }

  gleam(x,y,size,light,tint=.8) {
    this.point(x,y,size*6,light*.10,tint*.4)
    this.point(x,y,size*2,light*.38,tint*.65)
    this.point(x,y,size,light,tint)
  }

  flush() {
    const gl = this.gpu
    if (gl) {
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bufferData(gl.ARRAY_BUFFER,this.data.subarray(0,this.count),gl.STREAM_DRAW)
      gl.drawArrays(gl.POINTS,0,this.count/5)
      return
    }
    // 关闭了硬件加速时保留完整的图形、数字与操作。
    const ctx = this.ctx, a = this.data
    ctx.globalCompositeOperation = 'lighter'
    ctx.clearRect(0,0,this.w,this.h)
    for (let k=0;k<this.count;k+=5) {
      const r = a[k+2]*.22
      ctx.fillStyle = a[k+4]<0 ? '#c3d9ff' : a[k+4]>.65 ? '#ffe7be' : '#ffa747'
      ctx.globalAlpha = Math.min(1,a[k+3]*.9)
      if (r<1) ctx.fillRect(a[k]-r,a[k+1]-r,2*r,2*r)
      else {
        ctx.beginPath()
        ctx.arc(a[k],a[k+1],r,0,Math.PI*2)
        ctx.fill()
      }
    }
  }

  show(page,dir) {
    // 留下上一页的实际点位，包括被观众快速翻页打断时的中间帧。
    this.source = dir && !this.motion.matches ? this.data.slice(this.startOfShape,this.endOfShape) : null
    this.page = page
    this.dir = dir
    this.started = this.time
    this.resize()
  }
  stop() {
    cancelAnimationFrame(this.tick)
    this.last = 0
  }
  resize() {
    this.stop()
    if (this.page === undefined || document.hidden) return
    const c = this.canvas, dpr = Math.min(2,devicePixelRatio || 1)
    this.w = c.clientWidth
    this.h = c.clientHeight
    this.s = Math.min(this.w,this.h)
    this.core = this.lightSource('#ignition',.758,.401)
    this.sunrise = this.lightSource('#dawn',.5,.798)
    this.furnace = this.lightSource('#foundry',.711,.746)
    c.width = Math.round(this.w*dpr)
    c.height = Math.round(this.h*dpr)
    const gl = this.gpu
    if (gl) {
      gl.viewport(0,0,c.width,c.height)
      gl.uniform2f(gl.getUniformLocation(this.program,'viewport'),this.w,this.h)
      gl.uniform1f(gl.getUniformLocation(this.program,'pixelRatio'),dpr)
    } else this.ctx.setTransform(dpr,0,0,dpr,0,0)
    this.boxes = Array.from(document.querySelectorAll('section.active .art'), el => {
      const box = el.getBoundingClientRect()
      return { x:box.x+box.width/2, y:box.y+box.height/2, w:box.width, h:box.height }
    })
    this.frame(performance.now())
  }
  lightSource(selector,u,v) {
    const photo = document.querySelector(selector)
    const rect = photo.getBoundingClientRect()
    const ratio = 1672/941
    const width = Math.max(rect.width,rect.height*ratio)
    const position = getComputedStyle(photo).objectPosition.split(' ').map(n=>parseFloat(n)/100)
    return {
      x: rect.x+(rect.width-width)*position[0]+width*u,
      y: rect.y+(rect.height-width/ratio)*position[1]+width/ratio*v
    }
  }
  frame(now) {
    const reduced = this.motion.matches
    if (!reduced) this.tick = requestAnimationFrame(this.frame)
    const dt = this.last ? now-this.last : 0
    if (dt && dt < (this.gpu ? 16 : 40)) return
    this.last = now
    this.time += Math.min(dt,60)/1000
    const t = this.time, age = reduced ? 10 : t-this.started
    this.count = 0
    this.dust(t)
    this.startOfShape = this.count
    const box = this.boxes[0]
    if (this.page===1) this.halo(box,t)
    if (this.page===2) this.knot(box,t)
    if (this.page===4) this.river(box,t)
    if (this.page===6) this.globe(box,t)
    if (this.page===7) this.boxes.forEach((b,i) => this.orb(b,t,i))
    if (age < 1.08 && this.source) {
      this.transition(age/1.08)
    } else this.source = null
    this.endOfShape = this.count
    if (age < 1.08 && this.dir) this.flight(age/1.08)
    this.flush()
  }

  dust(t) {
    const {sin,cos} = Math
    for (const [u,v,z,phase,kind] of this.stars) {
      const depth = 1/(.5+1.7*z)
      const x = ((u+1+.002*t*depth)%1)*this.w+8*cos(.47*t+phase*22)
      const y = ((v+200-.003*t*depth)%1)*this.h+5*sin(.52*t+phase*28)
      const flash = .56+.43*sin(phase*45+t*(.55+kind))
      const warm = this.page===0 || this.page===5
      const alpha = flash*(warm ? .46 : .28)*(.22+.78*z)
      this.point(x,y,(1+kind*1.5)*depth,alpha,kind)
      if (kind>.962) this.gleam(x,y,4*depth,alpha*.95)
    }
    if (this.page !== 0) return
    // 位于肖像后的粒子向镜头放射。光源依据 object-fit 的实际取景计算。
    const {x,y} = this.core
    for (let i=0;i<900;i++) {
      const [u,v,z,b,l] = this.cloud[i]
      const f = (v+t*(.045+z*.08))%1
      const a = (u-.5)*5.6
      const r = this.s*(.02+.86*f*f)/(1.4-f*.7)
      const px = x+r*cos(a), py = y+r*sin(a)
      const light = Math.sin(f*Math.PI)*(.1+b*.72)
      this.point(px,py,1+f*f*6*l,light,b)
      if (b>.96) this.gleam(px,py,1+8*f*f,light*.7)
    }
  }

  transition(f) {
    const src = this.source, dst = this.data, base = this.startOfShape
    const len = this.count-base, total = Math.max(src.length,len)
    // 在点云之间沿弧线迁移。进出照片时，粒子从光源射出或聚成一束。
    const {x:cx, y:cy} = this.origin()
    for (let i=0;i<total;i+=5) {
      const [u,v,l] = this.cloud[(i/5)%this.cloud.length]
      const phase = Math.min(1,Math.max(0,(f-l*.26)/.74))
      const p = phase*phase*(3-2*phase)
      const arc = p*(1-p)
      const a = src.length ? i%src.length : 0, k = base+i
      const sx = src.length ? src[a] : cx
      const sy = src.length ? src[a+1] : cy
      const dx = i<len ? dst[k] : cx
      const dy = i<len ? dst[k+1] : cy
      const from = i<src.length ? src[i+3] : 0
      const to = i<len ? dst[k+3] : 0
      dst[k] = sx+(dx-sx)*p+arc*((v-.5)*this.s+(dy-sy)*this.dir)
      dst[k+1] = sy+(dy-sy)*p+arc*((u-.5)*this.s-(dx-sx)*this.dir)
      dst[k+2] = (i<src.length ? src[i+2] : 1)*(1-p)+(i<len ? dst[k+2] : 1)*p
      dst[k+3] = (from*(1-p)+to*p)*(1-arc*1.6)
      if (i>=len) dst[k+4] = src[i+4]
    }
    this.count = base+total
  }

  origin() {
    if (this.page<2) return this.core
    if (this.page===9) return this.sunrise
    if (this.page===5) return this.furnace
    return this.boxes[0]
  }

  flight(f) {
    const alpha = Math.sin(Math.PI*f)**2
    const t = this.dir>0 && this.page!==5 ? f : 1-f
    const origin = this.origin()
    for (let i=0;i<1500;i++) {
      const [u,v,z,l] = this.cloud[i]
      const {x:cx,y:cy} = this.boxes.length===2 ? this.boxes[i%2] : origin
      const a = u*6.2832
      const dx = this.w*Math.cos(a)
      const dy = this.h*Math.sin(a)*(this.page===9 ? .18 : this.page===4 ? .38 : 1)
      const r = .015+.13*v/(.13+(1-t)*(1-t))
      const trail = .00016+.006*r
      for (let k=0;k<8;k++) {
        this.point(cx+dx*(r-k*trail),cy+dy*(r-k*trail),1.6+z*3,alpha*(1-k/8)*l*.65,l)
      }
    }
  }

  halo(b,t) {
    const {cos,sin,PI} = Math
    const R = Math.min(b.w,b.h)*.406
    const size = Math.max(.72,R/228)
    for (let i=0;i<25800;i++) {
      const [u,v,w,h,l] = this.cloud[i]
      const a = u*PI*2+t*.075
      const bend = sin(3*a+t*.48+v*2)*.074+cos(4*a+v*2.8)*.032
      const r = R*(.96+bend+v*.08+(h-.5)*.28*w**4)
      const x = b.x+cos(a)*r, y = b.y+sin(a)*r
      this.point(x,y,(1.3+l*1.6)*size,(.11+l*l*.42),l*.94)
      if (h>.996) this.gleam(x,y,size*4,l)
    }
    for (let i=0;i<100;i++) {
      const a = i*PI/50
      for (let j=0;j<16;j++) {
        const r = R*(.755+j*(i%5 ? .0015 : .0034))
        this.point(b.x+r*sin(a),b.y-r*cos(a),1.8*size,(i===0 ? .85 : .15),.62)
      }
    }
    this.gleam(b.x,b.y-R*.784,8*size,1)
  }

  knot(b,t) {
    // 三叶结的中心线和两层交错的螺旋丝束。
    const {sin,cos,PI} = Math
    const R = Math.min(b.w,b.h*1.06)*.144
    const tilt = .48+.12*sin(.2*t)
    for (let strand=0;strand<48;strand++) {
      const [u,v,l] = this.cloud[strand]
      const spin = 2*PI*u+t*.29
      for (let j=0;j<650;j++) {
        const a = (j/650+v)*2*PI + t*.09
        const c = 2+cos(3*a)
        const helix = 9*a+spin
        const radius = c+(.12+.22*v)*cos(helix)+.045*sin(23*a+spin)
        const x = radius*cos(2*a+.42), y = radius*sin(2*a+.42)
        const z = sin(3*a)+(.12+.22*v)*sin(helix)
        const depth = y*sin(tilt)+z*cos(tilt)
        const scale = R*8/(8-depth)
        const px = b.x+x*scale, py = b.y+(y*cos(tilt)-z*sin(tilt))*scale-.12*R
        const head = Math.max(0,cos(a*3-t*1.8+2*v))**16
        const alpha = (.43+.48*l+.13*depth)*(.45+head*.65)
        this.point(px,py,(1.6+1.8*u)*Math.max(.7,scale/78),alpha,l)
        if (j%113===0) this.gleam(px,py,4.5,alpha)
      }
    }
  }

  river(b,t) {
    // 一万条同时推进的试验，每个亮点沿独立轨迹流动。
    const {sin,cos,PI} = Math
    const height = Math.min(b.h,b.w*.86)
    for (let i=0;i<10000;i++) {
      const [u,v,w,l,z] = this.cloud[i]
      const f = (u+t*(.066+.04*w))%1
      const a = v*PI*2
      const angle = a+f*5+t*.2
      const r = (.22+w*.77)*sin(f*PI)**.9
      const y = sin(angle)*r*.45+.085*cos(f*PI*4+t*.42)
      const depth = r*cos(angle)
      const scale = 1/(1-.34*depth)
      const x = b.x+(f-.5)*b.w*.88
      const py = b.y+y*height*scale
      const alpha = (.12+.7*l)*scale
      const size = (1.5+z*z*3)*scale
      this.point(x,py,size,alpha,z)
      if (l>.969) this.gleam(x,py,size*1.5,alpha)
      if (z>.68) {
        for (let k=1;k<=6;k++) {
          const d = k*.0016
          const prev = Math.max(0,f-d)
          const s = sin(angle-5*d)*(.22+w*.77)*sin(prev*PI)**.9*.45+.085*cos(prev*PI*4+t*.42)
          this.point(x-d*b.w*.88,b.y+s*height*scale,1.9,alpha*(1-k/7)*.6,z)
        }
      }
    }
    for (const sign of [-1,1]) this.gleam(b.x+sign*b.w*.44,b.y+height*.085*cos(t*.42),16,1)
  }

  node(i) {
    const y = i/32-1+.015625, r = Math.sqrt(1-y*y)
    return [r*Math.cos(2.39996*i),y,r*Math.sin(2.39996*i)]
  }
  globe(b,t) {
    const {sin,cos,PI} = Math
    const R = Math.min(b.w,b.h)*.349
    const angle = .11*t+1.5, ca = cos(angle), sa = sin(angle)
    const pixel = Math.max(.7,R/190)
    const project = (x,y,z,light,size,gold,glow=false) => {
      const d = x*sa+z*ca
      const k = R*5/(5-d)
      const px = b.x+(x*ca-z*sa)*k, py = b.y+y*k
      const alpha = light*(d<0 ? .19 : 1)
      if (glow) this.gleam(px,py,size*pixel,alpha,gold)
      else this.point(px,py,size*pixel,alpha,gold)
    }
    for (let j=1;j<82;j++) {
      const a = j*PI/82, n = Math.round(177*sin(a))
      for(let i=0;i<n;i++) {
        const p = 2*PI*i/n
        project(sin(a)*cos(p),cos(a),sin(a)*sin(p),.55,3.4,.52)
      }
    }
    for (let j=0;j<4500;j++) {
      const a = j*2*PI/4500, r = R*1.02
      this.point(b.x+r*cos(a), b.y+r*sin(a),3.1*pixel,.19,.4)
      this.point(b.x+r*cos(a), b.y+r*sin(a),40*pixel,.004,.32)
    }
    for (const [from,to,speed,phase] of this.paths) {
      const f = (t*(.15+.28*speed)+phase)%1
      project(...from,1,6,.8,true)
      for(let i=0;i<200;i++) {
        const u = i/200
        const x = from[0]*(1-u)+to[0]*u, y = from[1]*(1-u)+to[1]*u, z = from[2]*(1-u)+to[2]*u
        const s = (1+sin(u*PI)*(.12+.19*speed))/Math.sqrt(x*x+y*y+z*z)
        const beam = Math.max(0,1-10*Math.abs(f-u))
        project(x*s,y*s,z*s,.3+beam*.55,1.6+beam*2,.13+beam*.62,Math.abs(f-u)<.0025)
      }
    }
  }

  orb(b,t,side) {
    const {sin,cos,PI} = Math, R = Math.min(b.w,b.h)*.397
    const size = Math.max(.75,R/112)
    for(let i=0;i<14800;i++) {
      const [u,v,w,z,l] = this.cloud[i]
      const a = u*PI*2+.09*t, q = Math.acos(2*v-1)
      const ripple = side ? sin(a*9+t)*sin(q*8+t*1.2) : sin(q*8-t+sin(4*a+t))
      const r = R*(1+.082*ripple+z**6*.1)
      const d = cos(a)*sin(q)
      const x = b.x+sin(a)*sin(q)*r, y = b.y+cos(q)*r
      this.point(x,y,(1.4+l*2.2)*size,(.24+.33*w)*(.85+.37*d),side ? -1 : w*.8)
    }
  }
}
