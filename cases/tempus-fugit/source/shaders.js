// 场景以线性 HDR 渲染。所有材质使用相同的条形天光和沙漏光源。
export const vertex = `
varying vec3 P,N,Q;
varying vec2 st;
uniform float time;
void main() {
  Q=position;
  st=uv;
  mat4 transform=modelMatrix;
  #ifdef USE_INSTANCING
    transform*=instanceMatrix;
    Q=vec3(0.);
  #endif
  vec4 world=transform*vec4(position,1.);
  P=world.xyz;
  N=normalize(transpose(inverse(mat3(transform)))*normal);
  gl_Position=projectionMatrix*viewMatrix*world;
}`
export const noise = `
uniform sampler2D grain;
float noise2(vec2 p) {
  vec2 i=floor(p),f=fract(p);
  return texture2D(grain,(i+f*f*(3.-2.*f)+.5)/512.).r;
}
float fb(vec2 p) {
  return noise2(p)*.52+noise2(p*2.16)*.26+noise2(p*4.32)*.14+noise2(p*9.14)*.08;
}
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float peak(float d, float w){return exp(-sq(d/w));}
`
export const surface = noise+`
varying vec3 P,N,Q;
varying vec2 st;
uniform vec3 base,lightPos,spill;
uniform float time,rough,metal,shine,flash,wetness;
uniform sampler2D atlas,fracture,glaze;
uniform int mode;
const vec3 amber=vec3(1.,.46,.086), ice=vec3(.46,.77,1.);
vec3 env(vec3 r,float blur){
  float a=atan(r.x,r.z);
  float b=r.y;
  float c=cos(a*4.+1.);
  float f=blur*.4;
  vec3 sky=ice*.055*max(0.,b+.5)+vec3(.014,.012,.01);
  sky+=mix(ice,amber,.75)*peak(b-.82,.14+f)*2.;
  sky+=ice*peak(b-.25,.18+f)*(.25+.17*c);
  sky+=vec3(1.,.85,.59)*peak(b+.68,.052+f)*(.85+.56*cos(5.*a));
  // 铜件、水晶共同反射高窗与远处灯龛
  sky+=vec3(1.,.85,.58)*peak(sin(a+.9),.062+f)*peak(b-.28,.64)*5.;
  sky+=ice*peak(sin(a-.32),.095+f)*peak(b-.2,.71)*2.7;
  sky+=vec3(1.,.72,.32)*peak(sin(a-.58),.014+f)*2.8*peak(b,.67);
  sky+=vec3(1.,.55,.13)*pow(max(0.,cos(a*19.)),16.)*peak(b+.29,.044+f)*6.;
  return sky/(1.+blur*4.);
}
vec3 bump(vec3 n,float h){
  vec3 r=cross(dFdy(P),n),s=cross(n,dFdx(P));
  float d=dot(dFdx(P),r);
  return normalize(n-sign(d)*(r*dFdx(h)+s*dFdy(h))/max(1.e-9,abs(d)));
}
void main(){
  vec3 n=normalize(N),v=normalize(cameraPosition-P);
  if(dot(n,v)<0.) n=-n;
  vec3 col=base,emit=base*shine;
  float m=metal, b=rough, alpha=1., oc=1.;
  vec2 p=Q.xy+Q.z*vec2(.63,.86);
  vec2 weave=st*vec2(1300.,650.);
  float dust=texture2D(grain,p*.65).x;
  vec3 warm=vec3(1.,.66,.28);
  if(mode==1){ // 锤纹与氧化铜
    float patina=fb(p*17.);
    float edge=texture2D(grain,p*vec2(.025,1.3)).r;
    col*=.51+.48*patina+.21*dust+.22*edge;
    col=mix(col,vec3(.035,.105,.085),smoothstep(.63,.86,patina)*.88);
    b+=.12*patina+.08*dust;
    n=bump(n,(dust*.00021+patina*.0024+edge*.00024));
  }
  if(mode==2){ // 银金双层蚀刻
    vec4 text=texture2D(atlas,st);
    if(text.a<.1)discard;
    col=mix(vec3(.023,.010,.002),vec3(1.,.71,.26),text.r);
    emit=vec3(1.,.68,.32)*pow(text.r,2.)*(.85+.38*sin(st.x*26.+time));
    m=.83; b=.083; alpha=text.a;
  }
  if(mode==3 || mode==4){ // 水晶的边缘与破裂前沿
    float fr=pow(1.-sat(dot(n,v)),2.);
    float k=texture2D(fracture,st).r*smoothstep(0.,.045,time-8.-.22*length((st-vec2(.321,.64))*vec2(3.,1.)));
    if(mode==4)k=0.;
    n=bump(n,.0017*noise2(p*7.)+k*.001);
    vec3 r=reflect(-v,n);
    vec3 ref=env(r,.012);
    vec3 refracted=env(refract(-v,n,.67),.05);
    vec3 spec=ref*.52+refracted*.124+warm*.065;
    alpha=sat(.056+.91*fr+.085*length(ref)+k*.92);
    emit=spec*(.32+fr)+k*(ice+warm*1.2)*1.25;
    gl_FragColor=vec4(emit,alpha);return;
  }
  if(mode==5 || mode==6 || mode==7){ // 液态金、金砂与金滴
    vec2 w=p*vec2(5.,3.)+vec2(time*.44,time*.66);
    float wave=fb(w+fb(w*1.53));
    #ifdef USE_INSTANCING
      wave=.4;
    #endif
    float grit=noise2(p*178.+wave*4.);
    if(mode==5 || mode==6)n=bump(n,.028*wave+.0009*grit);
    col=vec3(1.,.535,.065);
    float f=pow(1.-sat(dot(n,v)),3.);
    emit=col*vec3(1.,.58,.08)*(.028+.91*f+pow(wave,4.)*1.1);
    if(mode==5)emit+=vec3(1.,.43,.023)*(.039+.46*wave+pow(grit,10.)*12.)*(1.5-.92*sat(Q.y));
    if(mode==7)emit+=amber*shine;
  }
  if(mode==8){ // 黑曜石
    float pits=fb(p*6.);
    float veins=peak(pits-.63,.012)*noise2(p*20.);
    col*=.5+pits+.44*dust;
    col+=vec3(.085,.055,.024)*veins;
    n=bump(n,.012*pits+.0007*dust);
  }
  if(mode==9 || mode==10){ // 丝绸与液滴附着，浸润边缘由褶皱和噪声共同决定
    float fibers=texture2D(grain,st*vec2(3.5,.27)).r;
    float fr=pow(1.-sat(dot(n,v)),2.);
    col*=.73+.43*fibers;
    float fleck=noise2(weave*.2);
    n=bump(n,.00036*fleck+.00068*fibers);
    emit+=ice*fr*.026;
    if(mode==9){
      float local=fract(st.x+.5)-.5;
      float u=local-.075;
      float flow=fb(vec2(u*25.,st.y*3.-time*.28));
      float d=length(vec2(u*2.9,(st.y-.165)*.92));
      float front=wetness*(.32+.44*flow+.094*fleck+.045*sin(u*151.));
      float film=1.-smoothstep(front-.012,front+.013,d);
      if(wetness<.001)film=0.;
      float shape=fb(vec2(47.*u,st.y*5.-time*.7));
      n=bump(n,film*(.014+.026*shape));
      float waveTime=max(time-17.86,0.);
      float spread=length(vec2(u*6.8,(st.y-.165)*6.2));
      float ring=peak(spread-.453*waveTime,.027)*exp(-waveTime*1.8)*smoothstep(0.,.06,waveTime);
      emit+=vec3(1.,.45,.05)*(ring*2.1+peak(spread,.17)*(.76*peak(time-17.91,.32)+.25*smoothstep(17.9,18.6,time)));
      b=mix(b,.07,film); m=mix(m,.94,film);
      col=mix(col,vec3(1.,.55,.095),film);
      emit+=film*(.035+.15*shape+.64*fr+1.7*peak(d-front,.018))*vec3(1.,.36,.025);
    }
    if(mode==10)alpha=.85+.14*fr;
  }
  if(mode==11 || mode==12){ // 面部 UV 保持在模型局部坐标，保证裂纹和嘴唇不随走动滑动
    vec2 xy=Q.xy;
    float x=abs(xy.x), y=xy.y;
    float skin=texture2D(grain,xy*.44).x;
    float eye=length((vec2(x,y)-vec2(3.1,2.62))*vec2(.65,1.28));
    float edge=y+.44*x-1.19-.52*sin(x*1.14)-smoothstep(10.25,12.6,time)*1.29;
    if(mode==12){
      if(edge<0. || eye<1.13 || Q.z<-.8)discard;
      float rim=min(edge,eye-1.13);
      vec2 uv=(xy+vec2(9.,8.))/18.;
      float cracks=texture2D(glaze,uv).r;
      n=bump(n,-cracks*.004+skin*.00042);
      float line=peak(rim-.065,.074)+.81*peak(rim-.29,.021);
      float gold=sat(line+cracks*.77);
      col=mix(vec3(.86,.79,.666)*(.88+.2*skin),vec3(.67,.34,.056),gold);
      col*=1.-.95*smoothstep(.53,.88,cracks);
      m=gold; b=.235;
      emit+=gold*warm*.14;
    }else{
      float lips=1.-smoothstep(-.15,.15,abs(y+4.15+.065*cos(4.*x))-(.81-.138*x*x));
      lips*=1.-smoothstep(1.6,2.45,x);
      col=mix(vec3(.18,.095,.058),vec3(.108,.023,.014),lips);
      b=mix(.39,.24,lips);
      col*=.7+.37*skin;
      n=bump(n,.00032*skin);
      float rim=abs(x-4.84-.28*y+.22*sin(.9*y));
      float gold=peak(rim,.041)+.5*peak(rim-.25,.018);
      gold*=smoothstep(-8.,-6.3,y);
      col=mix(col,vec3(.85,.43,.12),gold);
      m=.33+.59*gold;
      oc*=.26+.74*smoothstep(.34,1.19,eye);
      oc*=1.-.64*(1.-smoothstep(1.28,2.44,x))*peak(y+4.19,.135);
      oc*=1.-.85*peak(y+1.98,.24)*peak(x-.88,.35);
    }
    oc*=.25+.75*smoothstep(-1.65,2.,Q.z);
  }
  if(mode==13){ // 机械虹膜
    vec2 pt=Q.xy;
    float rad=length(pt),a=atan(pt.y,pt.x);
    float fibers=noise2(vec2(a*72.,rad*8.));
    float ring=peak(rad-.58,.024)+peak(rad-.67,.014);
    float pupil=.34-.204*smoothstep(9.50,9.69,time)+.035*smoothstep(12.,16.,time);
    float iris=smoothstep(pupil-.012,pupil+.01,rad)*(1.-smoothstep(.54,.62,rad));
    col=vec3(.026,.015,.011);
    emit=amber*((.04+fibers*.71)*iris+.91*ring+peak(rad-pupil,.022))*(.40+.57*smoothstep(8.3,9.3,time));
    emit+=vec3(5.,3.3,1.1)*peak(length(pt-vec2(.17,.136)),.061);
    emit+=vec3(4.,1.7,.4)*pow(fibers,11.)*smoothstep(8.,9.,time)*peak(rad-.4,.2);
  }
  if(mode==14){ // 碳纤维斜纹
    vec2 grid=st*vec2(32.,25.);
    float e=mod(floor(grid.x)+floor(grid.y),2.)<1.?grid.x:grid.y;
    col*=.48+.68*sin(fract(e)*3.14159);
    n=bump(n,.00035*sin(e*6.283));
  }
  if(mode==15){
    vec3 a=env(reflect(-v,n),.006);
    float g=pow(1.-sat(dot(n,v)),2.);
    gl_FragColor=vec4(a*(.4+2.*g)+ice*.1+warm*flash,.34+.54*g);
    return;
  }
  vec3 l=lightPos-P;
  float dist=length(l); l/=dist+.00001;
  vec3 ld=spill-P;
  float sd=length(ld);ld/=sd+.00001;
  float flowLight=smoothstep(8.3,9.48,time)*(1.-.55*smoothstep(11.,16.,time));
  vec3 key=normalize(vec3(.8,1.,-.58));
  vec3 rim=normalize(vec3(-.73,.41,-.77));
  float power=(1.51+flash*6.-1.21*flowLight)/(.27+dist*dist);
  float silkLight=flowLight/(.67+sd*sd);
  float f=pow(1.-sat(dot(n,v)),4.);
  vec3 diff=vec3(.073,.073,.076)+ice*.19*sat(n.y*.5+.5);
  diff+=vec3(1.,.78,.54)*1.52*sat(dot(n,key))+.97*ice*sat(dot(n,rim));
  diff+=vec3(1.,.50,.18)*(sat(dot(n,l))*power+sat(dot(n,ld))*silkLight);
  vec3 r=reflect(-v,n);
  vec3 spec=env(r,b)*(.61+.32*f);
  spec+=vec3(1.,.84,.61)*pow(sat(dot(r,key)),64./(.28+b))*5.;
  spec+=vec3(1.,.53,.14)*power*pow(sat(dot(r,l)),17./(.08+dist*b))*2.4;
  spec+=vec3(1.,.52,.075)*silkLight*pow(sat(dot(r,ld)),30.)*1.1;
  vec3 refl=mix(vec3(.036),col,m);
  if(mode==11)refl*=.56;
  if(mode==9||mode==10)refl*=.13+.87*m;
  if(mode==11){
    diff+=vec3(.23,.147,.107)*(.42+sat(dot(n,normalize(vec3(.73,.24,.56)))));
    diff+=vec3(1.,.44,.063)*flowLight*(.12+peak(sin(P.x*17.+P.y*4.+time*2.7),.5)*.2);
  }
  if(mode==9){
    float cool=smoothstep(15.34,17.45,time);
    float pool=peak(length(vec2((st.x-.075)*6.8,(st.y-.165)*6.2)),.29);
    float factor=1.-cool*(.79-.27*pool);
    diff*=factor;spec*=factor;
    emit*=1.-cool*.44;
  }
  vec3 lit=col*diff*(1.-m*.87)+spec*mix(refl,vec3(.56),f*(mode==9||mode==10?.15:.47));
  gl_FragColor=vec4(lit*oc+emit,alpha);
}`
export const quad = `
varying vec2 q;
void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}`
export const post = `
varying vec2 q;
uniform sampler2D frame, depth, bloom, aura;
uniform vec2 px;
uniform float focus, aperture, time, flash;
float coc(vec2 uv) {
  float z=texture2D(depth,uv).x;
  float d=6./(60.-59.9*z);
  return clamp(aperture*(d-focus)/d,-14.,13.);
}
void main(){
  vec2 v=q-.5;
  vec2 uv=q+v*dot(v,v)*.008;
  float circle=abs(coc(uv));
  vec3 c=texture2D(frame,uv).rgb;
  if(circle>.35){
    vec2 offset=vec2(0.,1.);
    float w=1.;
    for(int i=0;i<32;i++){
      offset=mat2(-.73737,.67549,-.67549,-.73737)*offset;
      vec2 look=uv+offset*sqrt((float(i)+.5)/32.)*circle*px;
      float s=smoothstep(.05,.75,abs(coc(look))/circle);
      c+=texture2D(frame,look).rgb*s;
      w+=s;
    }
    c/=w;
  }
  c+=texture2D(bloom,q).rgb*.195+texture2D(aura,q).rgb*.245;
  c*=1.-1.04*dot(v,v);
  c+=vec3(.003,.005,.006)+vec3(.115,.078,.032)*flash;
  c*=vec3(.765,.742,.732);
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  c=pow(max(c,vec3(0.)),vec3(.467));
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy+fract(time)*100.,vec2(.06711,.005837))));
  float endFade=1.-smoothstep(24.54,25.93,time);
  gl_FragColor=vec4((c+(noise-.5)*.023)*endFade,1.);
}`
export const blur = `
uniform sampler2D image;
uniform vec2 px;
uniform float threshold;
varying vec2 q;
void main(){
  vec3 c=vec3(0.);
  float sum=0.;
  for(int i=-7;i<=7;i++){
    float p=float(i);
    float g=exp(-p*p*.058);
    vec3 col=min(texture2D(image,q+px*p).rgb,vec3(18.));
    c+=max(vec3(0.),col-threshold)*g;
    sum+=g;
  }
  gl_FragColor=vec4(c/sum,1.);
}`
