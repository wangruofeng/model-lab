"""为《流金神谕》合成 48 kHz 立体声母带。仅依赖 NumPy。"""
import sys
import wave
from math import pi
import numpy as np

rate = 48000
frames = 26 * rate
# 保留原乐段的长度和随机序列，让前半段的气声与玻璃碎响保持不变。
t = np.arange(16 * rate) / rate
music, dry, send = (np.zeros((frames, 2)) for _ in range(3))
rng = np.random.default_rng(7359)
rnd = rng.uniform
tau = pi * 2


def seconds(duration):
    return np.arange(round(rate * duration)) / rate


def ramp(x):
    k = np.clip(x, 0, 1)
    return k*k*(3-2*k)


def swell(s, start, attack, end, release):
    return ramp((s-start)/attack)*ramp((end-s)/release)


def osc(hz):
    return np.sin((tau/rate)*np.cumsum(hz))


def noise(s, low, high, p=1.0):
    """带限噪声，两端用圆滑的滤波曲线过渡。"""
    f = np.fft.rfftfreq(len(s), 1/rate)
    band = 1 / np.sqrt(1+(low/(f+.01))**6) / np.sqrt(1+(f/high)**6)
    band *= (1+f/low)**(-p/2)
    y = np.fft.irfft(np.fft.rfft(rng.normal(size=len(s)))*band, n=len(s))
    return y/(np.std(y)+1e-8)


def add(start, y, amp, pan=0., room=.24, track=dry):
    i = round(start*rate)
    n = min(len(y), frames-i)
    if n <= 0:
        return
    p = pan[:n] if isinstance(pan, np.ndarray) else pan
    power = y[:n]*amp
    for ch, sign in enumerate((-1, 1)):
        sample = power*np.sqrt(.5+sign*.49*p)
        track[i:i+n, ch] += sample
        send[i:i+n, ch] += sample*room


# 管风琴低音的气柱、八度音栓和长笛音栓。
for hz, a, pan in [(36.708,.139,0), (73.416,.124,-.10), (110,.061,.20),
                   (146.83,.069,-.38), (220,.035,.55), (293.66,.023,.27)]:
    pipe = np.zeros_like(t)
    breath = noise(t, .26, .74)
    for h, level in enumerate([1,.29,.16,.072,.049,.024,.013,.018], 1):
        pipe += level*np.sin(tau*hz*h*t + rnd(0,tau) + h*.031*breath)
    env = .76+.16*np.cos(1.46*t+hz)+.07*breath
    env *= .55+.45*ramp(t/.66)+.58*swell(t,7.9,.6,13.8,2.6)
    add(0,pipe*env,a,pan,.40,music)
for side in [-1,1]:
    air = noise(t,65,1780,1.45)*(.78+.18*noise(t,.4,1.63))
    add(0,air,.016,side*.91,.54,music)

# 不同音区的元音共振峰，叠加音高漂移和颤音形成远处的无词合唱。
def choir(start, stop, notes, amp, formants):
    s = seconds(stop-start)
    for j, hz in enumerate(notes):
        for k in range(5):
            drift = noise(s,.21,1.48)
            freq = hz*(rnd(.995,1.005) + .0024*np.sin(tau*rnd(4.42,5.48)*s+rnd(0,tau))+.0019*drift)
            phase = np.cumsum(freq)*tau/rate+rnd(0,tau)
            voice = np.zeros_like(s)
            shape = rnd(.93,1.071)
            for h in range(1,int(3360/hz)):
                weight = .24/h**1.36
                for f, width, strength in formants:
                    weight += strength*np.exp(-((h*hz-f*shape)/width)**2)/h
                voice += np.sin(phase*h)*weight
            envelope = swell(s,rnd(.01,.73),rnd(1.1,2.3),s[-1],rnd(1.39,2.7))
            envelope *= .86+.067*drift+.109*np.sin(s*3.34+k)
            add(start,voice*envelope,amp,(k-2)*.4,.89,music)


oh = [(475,119,1.),(811,154,.73),(2510,265,.25)]
ah = [(728,136,1.),(1190,182,.83),(2560,292,.39)]
choir(0,6.4,[146.832,220,329.63],.043,oh)
choir(2.79,8.88,[130.812,174.614,261.626,349.228],.032,oh)
choir(7.81,16.12,[146.832,220,293.66,440],.042,ah)
choir(10.34,16.52,[164.81,246.94,369.99],.031,oh)
# 触碰前让背景后退，留出水晶瞬态所需的动态空间。
t = np.arange(frames) / rate
duck = ((1-.67*swell(t,7.08,.88,10.9,2.0))*(1-ramp((t-13.46)/2.46)))[:,None]
music *= .71*duck
send *= .74*duck


def resonance(at,hz,amp,pan,tau_s,ratios=(1.,2.61,4.12),room=.44):
    s = seconds(min(3.9,6*tau_s))
    y = np.zeros_like(s)
    for j,r in enumerate(ratios):
        if hz*r<17000:
            y += np.sin(tau*hz*r*s)*np.exp(-s*(1+j*.69)/tau_s)/(1+j*.68)
    add(at,y*ramp(s/.0007),amp,pan,room)


def hit(at,f,amp,release,pan=0):
    s = seconds(release*6)
    y = osc(f*(1+1.35*np.exp(-s/.023)+.24*np.exp(-s/.24)))
    add(at,y*np.exp(-s/release)*ramp(s/.003),amp,pan,.21)


def scrape(at,duration,band,amp,pan,rise=.21,room=.18):
    s = seconds(duration)
    y = noise(s,*band)*swell(s,0,duration*rise,duration,duration*(1-rise))
    add(at,y,amp,pan,room)


# 脚步、衣摆和挂饰，过柱时抑制高频。
for j, at in enumerate([.62,1.58,2.56,3.53,4.51,5.48]):
    pan = -.89+.104*j
    a = [.38,.81,.31,.42,.93,.61][j]
    hit(at,57,.162*a,.126,pan)
    scrape(at,.26,(93,539),.059*a,pan,.024)
    scrape(at+.083,.45,(560,6100),.015*a,pan)
    resonance(at+.04,1373,.013*a,pan,.073)
for j in range(32):
    at = rnd(.1,7.29)
    resonance(at,rnd(3200,6900),rnd(.001,.0065),.55,.034)


def servo(at,duration,base,amp,pan):
    s = seconds(duration)
    speed = swell(s,0,duration*.26,duration,duration*.54)
    freq = base*(.45+.61*speed+.022*np.sin(s*66)+.049*noise(s,6,18))
    phase = np.cumsum(freq)*tau/rate
    y = (.24*np.sin(phase)+.22*np.sin(phase*1.99)+.12*np.sin(phase*5.04)
         +noise(s,485,3220)*(.38+.076*np.sin(phase*.12)))
    add(at,y*speed,amp,pan,.16)
    for i in (0,duration-.025):
        scrape(at+i,.027,(850,6700),amp*.76,pan,.025)
        resonance(at+i,1394,amp*.41,pan,.027)


servo(5.28,1.43,277,.079,-.4)
servo(6.01,1.29,423,.055,-.14)
servo(6.83,1.077,698,.037,.14)
servo(8.33,.74,391,.059,-.12)
servo(10.36,1.35,361,.022,-.41)
servo(12.22,.47,578,.016,-.46)

# 触点清响、沿玻璃传播的脆裂，随后才是冲击和离散碎片。
resonance(8,1298,.27,.29,.335,(1,2.19,3.56,5.19))
resonance(8.001,2448,.112,.31,.28)
scrape(8,.024,(2380,11700),.095,.27,.018)
for i in range(43):
    at = 8.014+rnd()**.71*.283
    scrape(at,rnd(.004,.027),(1560,11770),rnd(.014,.064),rnd(.06,.62),.027)
hit(8.3,43,.53,.264,.19)
scrape(8.3,.306,(134,2264),.204,.29,.013,.42)
scrape(8.3,.224,(3471,13600),.193,.32,.008,.41)
for j in range(163):
    x = rnd()**2
    at = 8.3+x*1.94
    pan = np.clip(.31+rnd(-1.36,.73)*(.4+x),-1,1)
    pitch = rnd(1280,8230)
    power = (.027+.046*rnd())*(1-.63*x)*(3400/pitch)**.36
    resonance(at,pitch,power,pan,rnd(.021,.156),(1,rnd(1.2,1.8),rnd(2.1,3.8)),.5)
    scrape(at,rnd(.008,.047),(3019,11600),power*.47,pan,.06)
for j in range(27):
    resonance(8.62+rnd()*2.68,rnd(2033,7000),rnd(.006,.019),rnd(-.82,1),rnd(.08,.29))

# 熔流从右到左，低频湍流、气泡破裂与近距离细流声分别控制。
s = seconds(4.16)
sweep = .41-.90*ramp(s/1.37)
pour = swell(s,0,.39,4.13,1.19)
for lo, hi, a, wobble in [(47,292,.086,7),(194,877,.056,13),(837,2630,.026,29),(3543,7216,.014,14)]:
    turbulence = noise(s,lo,hi)*(.76+.21*noise(s,1.27,wobble))
    add(8.36,turbulence*pour,a,sweep,.22)
for j in range(333):
    at = rnd(8.399,12.38)
    length = rnd(.032,.166)
    s = seconds(length)
    f = np.exp(rnd(np.log(116),np.log(1806)))
    pressure = rnd(.25,1.)
    pitch = f*(1+rnd(.18,1.23)*(s/length)**.67)
    y = osc(pitch)*np.exp(-s/length*4.5)*ramp(s/.004)
    pan = np.clip(.4-.89*ramp((at-8.37)/1.33)+rnd(-.34,.34),-1,1)
    a = pressure*.073*(256/f)**.57*swell(at,8.39,.39,12.38,.87)
    add(at,y,a,pan,.16)
hit(9.50,69,.354,.146,-.43)
scrape(9.50,.419,(148,810),.142,-.42,.018)
scrape(9.51,.264,(1320,7170),.074,-.45,.054)
scrape(9.55,2.14,(1254,9527),.034,-.57,.21)
scrape(10.7,3.8,(2070,7707),.014,-.44,.29)
# 尾段保留几颗接近耳边的金属泛音。
for i,hz in enumerate([1174.66,1760,2217.46,2349.32,3520.0]):
    resonance(11.41+i*.53,hz,.018-i*.0019,rnd(-.83,.45),.33+i*.064,(1,2.02,3.0),.76)

# 延续主部的 D、A 两个音。管风琴在金滴落下时收轻，花开时才让大三度出现。
room_seed = rng.bit_generator.state
s = seconds(12.57)
for hz, level, pan in [(36.708,.064,.06),(73.416,.079,-.24),(110,.036,.39),
                       (146.832,.044,-.44),(220,.022,.25),(293.664,.014,.51)]:
    breath = noise(s,.4,.93)
    reed = sum(gain*np.sin(tau*hz*h*s+rnd(0,tau)+.038*h*breath)
               for h,gain in enumerate([1,.21,.128,.046,.033],1))
    bed = swell(s,0,2.07,12.22,2.16)*(.87+.062*breath)
    bed *= 1-.63*swell(s,2.05,2.1,7.6,2.8)+.34*swell(s,7.85,1.98,11.93,1.92)
    add(13.30,reed*bed,level,pan,.54,music)
choir(13.27,19.97,[146.832,220,329.63],.020,oh)
choir(17.85,24.98,[146.832,220,293.664],.026,oh)
choir(20.36,25.69,[369.994,440,587.33],.021,ah)
servo(15.18,1.52,284,.021,-.15)
scrape(15.48,1.72,(530,4640),.010,-.26,.36,.41)

# 落点和画面里的第一圈涟漪共用 17.86 秒。弯曲的水滴音后面留一点空白。
s = seconds(.73)
drop = osc(258+687*(1-np.exp(-s/.024))+92*np.exp(-s/.065))
add(17.86,drop*ramp(s/.004)*np.exp(-s/.077),.118,-.035,.76)
hit(17.86,58,.137,.137,-.047)
scrape(17.86,.113,(710,5940),.041,-.04,.025)
resonance(17.872,1174.66,.048,0,.39,(1.,2.02,3.99),.77)
for i in range(12):
    resonance(17.91+rnd(0,.32),rnd(900,4290),rnd(.003,.012),rnd(-.4,.4),.044)

# 子叶先左后右，托叶和三层花瓣依次松开。低声的脆裂和摩擦贴近听者。
for at,pan in [(18.38,-.08),(18.77,-.46),(19.16,.37),(19.79,-.29),(20.32,.42),
               (20.81,-.28),(21.28,.22),(21.8,-.23),(22.26,.34)]:
    scrape(at,.55,(490,3720),.008,pan,.32,.20)
    for i in range(17):
        delay=rnd(0,.36)
        scrape(at+delay,rnd(.007,.045),(1180,7360),rnd(.001,.005),pan,.08,.22)
for at,hz,pan,level in [(18.64,293.664,-.14,.033),(19.24,440,.16,.029),
                       (20.14,587.33,-.24,.031),(21.18,739.99,.16,.029),
                       (22.43,880,.29,.043),(23.26,1174.66,.21,.022)]:
    resonance(at,hz,level,pan,.81,(1.,2.001,4.03),.90)
    resonance(at+.008,hz*1.002,level*.44,-pan,.51,(1.,2.013),.71)
for side in (-1,1):
    scrape(20.58,4.73,(236,3640),.009,side*.84,.42,.73)
for i in range(42):
    at = rnd(22.43,24.57)
    resonance(at,rng.choice([1760.,2217.46,2349.32,3520.])*rnd(.998,1.002),
              .0048*(1-ramp((at-23.46)/1.14)),rnd(-.87,.89),.21,(1.,2.03),.85)
rng.bit_generator.state = room_seed

# 独立左右早反射与随频率变短的混响尾声。
wet = np.zeros_like(dry)
s = seconds(3.92)
nfft = 1 << (len(s)+frames-1).bit_length()
for ch in (0,1):
    impulse = np.zeros_like(s)
    for lo, hi, decay, gain in [(72,756,.89,.49),(681,3585,.58,.33),(3260,11922,.35,.19)]:
        decay_noise = noise(s,lo,hi,.14)*np.exp(-s/decay)*ramp((s-.031)/.085)
        impulse += gain*decay_noise/np.linalg.norm(decay_noise)
    for delay, power in [(.026,.29),(.058,.21),(.087,.14),(.131,.119),(.183,.096)]:
        impulse[round((delay+rnd(-.007,.007))*rate)] += power
    excitation = .77*send[:,ch]+.23*send[:,1-ch]
    wet[:,ch] = np.fft.irfft(np.fft.rfft(impulse,nfft)*np.fft.rfft(excitation,nfft),nfft)[:frames]
mix = (music+dry+wet)*swell(t,0,.10,25.99,1.47)[:,None]
# 软限幅，留出 AAC 真峰值余量。
out = .832*np.tanh(mix*1.47)
print('dBFS',20*np.log10(np.abs(out).max()),'RMS',20*np.log10(np.mean(out**2)**.5))
with wave.open(sys.argv[1], 'wb') as dest:
    dest.setparams((2,2,rate,0,'NONE',''))
    dest.writeframes(np.round(out*32767).astype('<i2').tobytes())

