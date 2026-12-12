<p align="center">
  <img src="brand/icon-192.png" width="112" height="112" alt="Model Lab 图标">
</p>

<h1 align="center">Model Lab · 模型实验室</h1>

<p align="center">从机械传动到音画同步，在浏览器里体验模型生成的案例，对照原始提示词查看完成效果。</p>

<p align="center">
  <a href="https://model-lab.wangruofeng007.com/"><img src="https://img.shields.io/badge/在线体验-Model%20Lab-ccedaa?style=flat-square" alt="在线体验 Model Lab"></a>
  <a href="#案例预览"><img src="https://img.shields.io/badge/案例-8-87cbbb?style=flat-square" alt="8 个案例"></a>
  <img src="https://img.shields.io/badge/模型-GPT--6.3%20Astra-abc2ed?style=flat-square" alt="模型 GPT-6.3 Astra">
  <img src="https://img.shields.io/badge/图形-WebGL%202-c4bcfa?style=flat-square" alt="图形 WebGL 2">
  <img src="https://img.shields.io/badge/音频-Web%20Audio-e4bc88?style=flat-square" alt="音频 Web Audio">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-e4a318?style=flat-square" alt="MIT 许可证"></a>
</p>

<p align="center">
  <a href="#案例预览">案例预览</a> ·
  <a href="#本地运行">本地运行</a> ·
  <a href="#维护与发布">维护与发布</a>
</p>

## 案例预览

点击封面即可体验。首页支持按模型、推理强度和评测维度筛选，每个案例都可以查看和复制提示词。

<table>
  <tr>
    <td align="center" valign="top"><a href="https://model-lab.wangruofeng007.com/cases/astronomical-clock/"><img src="cases/astronomical-clock/cover.jpg" alt="云海天文钟的黄铜齿轮与钟面"></a><br><strong>云海天文钟</strong><br>观察齿轮与指针的联动。</td>
    <td align="center" valign="top"><a href="https://model-lab.wangruofeng007.com/cases/gravity-maze/"><img src="cases/gravity-maze/cover.webp" alt="重力弹珠迷宫的悬浮轨道"></a><br><strong>重力弹珠迷宫</strong><br>改变重力方向，观察弹珠碰撞。</td>
    <td align="center" valign="top"><a href="https://model-lab.wangruofeng007.com/cases/deep-sea/"><img src="cases/deep-sea/cover.jpg" alt="深海幽光的灯塔水母群落"></a><br><strong>深海幽光</strong><br>观察水母游动时伞体的收缩与舒展。</td>
  </tr>
  <tr>
    <td align="center" valign="top"><a href="https://model-lab.wangruofeng007.com/cases/eco-tower/"><img src="cases/eco-tower/cover.webp" alt="螺旋生态塔的螺旋塔楼"></a><br><strong>螺旋生态塔</strong><br>拆开塔楼或切换剖面，查看内部结构。</td>
    <td align="center" valign="top"><a href="https://model-lab.wangruofeng007.com/cases/neon-rain/"><img src="cases/neon-rain/cover.webp" alt="雨夜街角的霓虹倒影"></a><br><strong>雨夜街角</strong><br>查看霓虹灯在积水中的反射。</td>
    <td align="center" valign="top"><a href="https://model-lab.wangruofeng007.com/cases/intelligence-explosion/"><img src="cases/intelligence-explosion/cover.jpg" alt="智能爆炸的AI 未来推演"></a><br><strong>智能爆炸</strong><br>跟随交互演示，观看 AI 未来推演的各个阶段。</td>
  </tr>
</table>

<details>
<summary>更多案例 · 水晶天文仪与流金神谕</summary>

<table>
  <tr>
    <td align="center" valign="top"><a href="https://model-lab.wangruofeng007.com/cases/crystal-orrery/"><img src="cases/crystal-orrery/cover.webp" alt="水晶天文仪的黄铜刻度环"></a><br><strong>水晶天文仪</strong><br>播放 8 秒短片，听三个刻度环依次锁止的声音。</td>
    <td align="center" valign="top"><a href="https://model-lab.wangruofeng007.com/cases/tempus-fugit/"><img src="cases/tempus-fugit/cover.jpg" alt="流金神谕的水晶沙漏"></a><br><strong>流金神谕</strong><br>播放 26 秒有声短片，观察金液流动与白花绽放。</td>
  </tr>
</table>

</details>

[浏览全部案例 →](https://model-lab.wangruofeng007.com/)

## 本地运行

在仓库根目录运行以下命令，然后用支持 WebGL 2 的浏览器打开[本地首页](http://localhost:8000/)。

```bash
python3 -m http.server 8000
```

## 维护与发布

首页和案例页右上角按钮组最左侧的按钮显示目标语言。默认使用中文，点击「EN」切换到英文，点击「中文」切回。浏览器会在本地记住选择。界面译文在 [scripts/en.json](scripts/en.json) 中维护，每个案例的提示词英译放在同目录的 `prompt.en.txt`。修改译文或 [语言切换脚本](scripts/language.js) 后，重新同步导航以更新内嵌内容。

1. 按[案例目录约定](AGENTS.md)在 `cases/` 新建目录，放入页面、封面和 `prompt.txt`。
2. 在首页追加案例链接，并在[维度配置](scripts/dimensions.json)中填写主要评测维度。
3. 运行导航同步脚本，检查首页和详情页，将生成的 HTML 一并提交。

```bash
python3 scripts/sync-navigation.py
python3 scripts/build.py
```

发布目录为 `dist/`。推送到 `main` 后，[GitHub Actions](.github/workflows/pages.yml) 触发 Cloudflare Pages 构建，部署结果在 Pages 中查看。

## 许可证

本项目采用 [MIT 许可证](LICENSE)。流金神谕渲染源码目录另附 [Apache 2.0 许可证](cases/tempus-fugit/source/LICENSE)。
