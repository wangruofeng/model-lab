# 智能爆炸

直接打开 [index.html](index.html) 即可浏览全部十页。配乐和图形在本地生成，只有点开第 2 页的原文链接时需要联网。

[演示文稿的原始提示词](prompt.txt)也可在案例页顶部点击「提示词」查看。三张配图的生成提示词收录在下方的「美术与声音」中。

## 演示操作

- 用方向键、滚轮或手指滑动翻页。点击底部进度线可跳到指定页。
- 按 `F` 全屏，`P` 自动播放或暂停，`G` 打开总览，`M` 开关配乐。全屏时移动鼠标或轻触屏幕可调出控件。浏览器不支持原生全屏时，`F` 仅隐藏案例工具栏。
- 第 4 页可拖动滑杆，或聚焦滑杆后使用方向键调整每轮耗时缩短的比例。
- 第 8 页可选择一名候选者。自动播放时，若观众没有选择，将直接展示两者的成绩。

## 数据与假设

第 2 页引用 [Google DeepMind 在 2025 年 5 月发布的 AlphaEvolve 研究介绍](https://deepmind.google/blog/alphaevolve-a-gemini-powered-coding-agent-for-designing-advanced-algorithms/)中关于训练和推理的段落。23% 指一项矩阵乘法运算的提速，1% 指 Gemini 总训练耗时的降幅。

第 3 页起是对未来的假设推演。第 4 页只模拟迭代周期。设每轮耗时缩短比例为 `r`，第 `n` 轮耗时为 `30 × (1 − r)^(n − 1)` 天。图表逐轮计算，显示时才取整。第 5 页设一万项模拟各占用同等算力八小时，累计八万小时，约合 9.13 年。第 8、9 页的训练时长与测试结果都是为互动编写的虚构数据。

## 美术与声音

三张主视觉由内置 ImageGen 生成，转为 WebP 存放于本目录。[封面](ignition.webp)、[工厂](foundry.webp)和[日出](dawn.webp)分别用于第 1、6、10 页。[首页缩略图](cover.jpg)截自封面场景。粒子与转场由 [particles.js](particles.js) 实时绘制，使用 WebGL 2，缺少支持时使用 Canvas 2D。系统启用减少动态效果时仅显示静帧。

配乐使用[公共乐谱](../../scripts/scores.json)中的 `intelligence-explosion` 条目，由项目的 Web Audio 播放器合成。

<details>
<summary>封面生成提示词</summary>

```text
Use case: stylized-concept. Asset type: widescreen 16:9, high resolution, cinematic key art for a premium art-directed film about an intelligence explosion. NO text whatsoever.
A breathtaking sculptural, luminous HUMAN HEAD in precise LEFT-FACING SIDE PROFILE, tilted just slightly upward, eye quietly closed. The entire human face is made from countless very fine, shimmering champagne-gold particulate filaments and tiny points of molten light, an incredibly detailed three-dimensional point-cloud sculpture suspended in darkness. Graceful distinct life-like face, classical statue proportions, androgynous, smooth brow, beautifully defined eyelid and lips. No skin, no hair, no metal shell. The face is legible through the golden rim light, exquisite soft microtopography, transparent shadow and pointillist gold dust. At its temple deep within the head is a piercing near-white hot star, a tightly focused detonation that blows the BACK OF THE HEAD OPEN into a colossal energetic EXPLOSION, glorious radial streaks of golden light, curling fiber optic threads, hundreds of thousands of fine sparks and a few larger out-of-focus luminous flecks, bursting forcefully past the right, upper, lower edges. Faint, very thin sweeping ellipses of light orbit in space. Tendrils of the neck disperse into dark dust at the bottom. The silhouette remains extremely clear at thumbnail size. Rich chiaroscuro, blacks in the face, strong volumetric light, pin sharp details against deep darkness, subtle film halation. Refined color grade of champagne, warm white, rich honey-gold, restrained fiery amber over nearly black ink. Not orange overall. The artist's most ambitious, timeless, sophisticated and spectacular work.
Layout is essential: panoramic landscape 16:9 FULL BLEED, face is very LARGE on the RIGHT, nose tip at about 53% of canvas width, explosion core at 74% width halfway down. Head fills 80% of height. All of the left 46% is reserved empty almost-black negative space with only a very faint sprinkle of gold dust. No lettering, no HUD, no borders, no grid, no logo, no watermark, no symbols, no pair of faces, no blue, no robot, no solid surfaces, no hard background.
```

</details>

<details>
<summary>工厂生成提示词</summary>

```text
Use case: stylized-concept. Asset type: widescreen 16:9 high resolution film still, no text.
An overwhelming vision of a colossal computer fabrication hall in a far future, an industrial cathedral of black graphite. On the RIGHT, a single immense monolithic cube, suspended high over the floor, built of intricately etched obsidian black machine parts, innumerable fine gold circuit traces with brilliant amber glowing seams, hanging vertical cables and cool copper metal fins receding into the haze. Directly under the cube a tiny solitary human figure in black coat for scale, backlit through luminous atmospheric haze. Warm golden sunlight streaming in long angled shafts of volume through the roof high on the upper right. Reflections on polished black floor. Very low wide camera, bold perspective, staggeringly monumental scale, tactile material qualities. Large format cinematic science fiction, photorealistic, beautifully composed. Consistent restrained color grade of deep ink black, graphite, muted brass and honey amber, very dark high contrast, very delicate grain. Layout: cube centred at 71% width, figure at 71% width near 81% height; left 42% is very dark ink black negative space in deep shade, no bright lights or action there. The edges fade into darkness. No text, letters, diagrams, signage, logos, UI, frames or watermarks. No blue, no green.
```

</details>

<details>
<summary>终章生成提示词</summary>

```text
Use case: stylized-concept. Asset type: widescreen 16:9 high resolution epic cinematic landscape for a contemplative sci-fi film's final scene. No text whatsoever.
Wide monumental establishing shot. Viewed from behind, one tiny solitary figure, a single person in a dark coat standing on a long flat black rocky ridge, facing a glorious vast curved horizon of amber light over a black, silent sea of clouds and distant shadowy mountain ranges, at the dawn of an entirely different world. The person is precisely center horizontally, feet at 80 percent down the picture, 6 percent of total height tall. A great delicate luminous golden arc of planetary curvature rising from the left and right, brightest at the horizon behind the person. A fine intense golden sunrise at the center, sublime solar rays, an incredibly rich veil of warm dust. In the BLACK sky just a few sweeping delicate, hair thin parabolic trails of gold stardust echo the curvature, like long-exposure time photography, and scattered pinprick stars. Immaculate composition, subtle atmospheric depth, analog film grain, ethereal and tangible, sense of wonder, a huge scale. Heroic and still. Very restricted palette, warm radiant ivory and subtle honey amber on ink black, no blues. Deep black silhouettes. Landscape format 16:9, composition symmetrical. IMPORTANT keep all bright landscape and action in BOTTOM THIRD. Top 60 percent of frame is serene and empty very dark black sky reserved for later typography. No captions, absolutely no text or lettering, no extraneous objects, no logos, no watermarks, no frames.
```

</details>
