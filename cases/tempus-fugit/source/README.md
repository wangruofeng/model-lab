# 流金神谕 · Tempus Fugit

直接打开上一级的 [index.html](../index.html)，点击画面或「有声播放」。空格可切换播放和暂停，左右方向键每次移动 0.1 秒，M 键切换静音。点击进度条上的菱形可定位动作。右上角可打开完整提示词、切换声音和全屏。

[成片](../tempus-fugit.mp4) 长 26 秒，画幅 1920 × 1080，60 fps。立体声音轨随视频一同播放。离线播放无需安装依赖。浏览器若只允许用户手势触发有声播放，点击播放即可从第一帧听到声音。

## 动作与声音

| 时间 | 画面 | 对应声音 |
| --- | --- | --- |
| 0 至 5.6 秒 | 先知从左侧进入，2.35 至 3.35 秒完全被石柱挡住 | 低音管风琴、无词合唱、脚步与衣摆，遮挡期间削弱高频 |
| 5.28 秒 | 抬腕并伸出食指 | 三组伺服电机依次启动 |
| 8 秒 | 指腹触及水晶，裂纹扩散 | 接触清响与短促脆裂 |
| 8.30 秒 | 上锥碎片飞散 | 低频冲击与不同方向的玻璃泛音 |
| 9.50 秒 | 金液落肩，丝绸下坠并逐渐变为金色 | 流动声从右向左移动，左肩落点叠加湿重撞击和浸润声 |
| 11.4 至 15.36 秒 | 瞳孔收缩，嘴角微微上扬 | 合唱和金属泛音逐渐减弱 |
| 15.36 至 17.86 秒 | 先知垂眼，镜头随视线落向肩头 | 伺服电机轻响，管风琴让出落滴的空间 |
| 17.86 至 20.78 秒 | 金滴落下，涟漪向外扩散，嫩芽破开金膜，叶片舒展 | 落滴、细小飞溅、左右交替的叶片声 |
| 20.78 至 24.54 秒 | 萼片打开，白花绽放，花蕊释放金色花粉 | 花瓣轻响，合唱渐强，玻璃泛音升高 |
| 24.54 至 26 秒 | 镜头停在盛开的花和先知的微笑上，画面渐暗 | 最后一个和弦与神殿混响消散 |

## 制作方法

- [scene.js](scene.js) 在 Three.js 中生成双锥、支架、机械手、面具、衣料、碎片和粒子。镜头沿弧线推近。手腕位置由食指末端和水晶表面位置反推。流束和飞沫使用参数化轨迹，衣料以局部顶点位移和着色器近似重力、浸润和表面张力。
- [bloom.js](bloom.js) 让花茎根部跟随衣料上原有的落点，用曲面生成嫩叶、萼片和三层花瓣。花苞与焦点沿花茎的生长曲线移动。
- [shaders.js](shaders.js) 使用 WebGL 2 材质、程序化反射、深度景深、多尺度辉光与色调映射。画面在 3840 × 2160 下渲染，缩至 1080p 编码。成片为预渲染动画，未使用 UE5、Octane 或离线流固耦合求解器。
- [sound.py](sound.py) 以 48 kHz 合成管风琴、元音共振峰合唱、机械和液体拟音，并生成双声道混响。每帧对应 800 个音频采样点。视频与母带均从零开始，封装时保留共同时间基准。
- [nave.webp](nave.webp) 是用 ImageGen 为本案例创建的神殿远景，已用 ImgCompress 按质量 95 编码为 WebP。先知的基础面部拓扑来自 [Google MediaPipe canonical_face_model.obj](https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/modules/face_geometry/data/canonical_face_model.obj)，原始文件以 [face.obj](face.obj) 保存，随附 [Apache 2.0 许可证](LICENSE)。眼眶、唇缝、细分、表情和面具在加载后由脚本生成。

## 重新渲染

在本目录运行。需要 Node.js、Chrome、FFmpeg，以及带 NumPy 的 Python 3。以下命令把依赖、预览帧和 WAV 母带放在临时目录。完整渲染会替换上一级的母版。最后一步从母版生成网页发布版。

```sh
build="$(mktemp -d)"
npm install --prefix "$build" three@0.187.0 esbuild@0.28.2 playwright@1.58.2
export NODE_PATH="$build/node_modules" OUTPUT="$build"
python3 sound.py "$build/sound.wav"
node render.cjs 2.35 7.2 8.25 9.5 10.1 15.7 17.86 19.8 21.3 23.6 25.2
node render.cjs --film "$build/sound.wav"
ffmpeg -y -v error -ss 7.2 -i ../tempus-fugit.mp4 -frames:v 1 -q:v 2 ../poster.jpg -frames:v 1 -vf 'crop=1400:1080:285:0,scale=960:740:flags=lanczos,setsar=1' -q:v 2 ../cover.jpg

encode_web() {
  ffmpeg -y -v error -i ../tempus-fugit.mp4 -vf 'hqdn3d=1.3:1:2.5:2' \
    -c:v libx264 -threads 6 -preset slow -b:v 3150k -maxrate 4650k -bufsize 6000k \
    -pix_fmt yuv420p -profile:v high -level:v 4.2 -g 60 -keyint_min 60 -sc_threshold 0 \
    -passlogfile "$build/web" "$@"
}
encode_web -pass 1 -an -f null -
encode_web -pass 2 -c:a copy -movflags +faststart "$build/small.mp4"
ffmpeg -y -v error -i "$build/small.mp4" -c copy \
  -movflags +frag_keyframe+delay_moov+default_base_moof+skip_trailer ../web.mp4
ffmpeg -y -v error -i ../tempus-fugit.mp4 -vf 'fps=30,scale=960:540:flags=lanczos,hqdn3d=1.3:1:2.5:2' \
  -c:v libx264 -threads 6 -preset slow -crf 22 -maxrate 800k -bufsize 1200k \
  -pix_fmt yuv420p -profile:v main -level:v 3.1 -g 30 -keyint_min 30 -sc_threshold 0 \
  -c:a copy -movflags +faststart ../lite.mp4
```

本地详情页直接播放母版 `tempus-fugit.mp4`。发布时，`scripts/build.py` 读取分片式 `web.mp4`，生成初始化文件、26 个一秒分片、HLS 清单和高清直链文件 `tempus-fugit.mp4`。保留视频标签中唯一的 `data-stream=""`，构建脚本在发布副本中填入分片目录。网页优先使用 1080p 60 fps 分片。分片出错、连续缓冲 8 秒、浏览器不支持分片或启用省流量模式时，使用可渐进播放的 `lite.mp4`（540p 30 fps）。更新影片时同时提交母版和两份发布版。

网页视频每秒一个关键帧，保留母版的 AAC 音轨。`delay_moov` 让封装器写入音频起始偏移，避免编码器预留的静音让拟音延后。完成后在项目根目录运行 `python3 scripts/sync-navigation.py` 和 `python3 scripts/build.py`。用本地 HTTP 服务打开 `dist/` 下的案例，检查首帧、跳转、播放结束和分片失败时的整片回退。
