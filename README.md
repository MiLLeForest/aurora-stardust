# ✦ 极夜星尘 · Aurora Stardust

一棵长在桌面上的 **3D 粒子圣诞树**。约 16 万颗发光粒子组成冷杉轮廓，极光、飘雪与冰面微光都在本地实时渲染，不加载任何外部图片、字体或 CDN。

<p align="center">
  <a href="https://htmlpreview.github.io/?https://github.com/MiLLeForest/aurora-stardust/blob/main/AuroraStardust.html"><b>▶ 在线直接玩</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/MiLLeForest/aurora-stardust"><b>GitHub 源码</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/MiLLeForest/aurora-stardust/archive/refs/heads/main.zip"><b>下载 ZIP</b></a>
</p>

---

## 亮点

- **约 15.9 万粒子实时渲染**：154,745 颗树体粒子（羽状冷杉枝条、冰雾体积、螺旋金线、霜挂球、暖色树干、漂浮冰尘）+ 3,200 片飘雪 + 1,700 颗背景星。
- **纯冬日冷色光效**：以雪白、冰川蓝、冷杉青为主，香槟金与一点霜粉作点缀，ACES 色调映射 + 轻量 Bloom，不靠泛光把画面糊成一片白。
- **真 3D 可交互**：拖动 360° 环视（带惯性）、滚轮/双指缩放、轻点触发一圈光脉冲并炸开极光雪、空格暂停自转、`R` 复位、`H` 隐藏界面。
- **极光 + 体积飘雪**：三层自定义 shader 极光幕、3200 片远景雪、70 片近景虚化雪、星芒与呼吸光晕。
- **零外部素材**：不含任何图片/模型/字体/音频文件，全部由代码与 shader 生成。
- **双击即玩**：`AuroraStardust.html` 是内联了全部 JS/CSS 的单文件构建，离线双击就能在 Chrome / Edge 打开，不需要 Node、服务器或联网。
- **自适应**：桌面 16:9、竖屏手机都能完整显示；支持 `prefers-reduced-motion`。

## 马上玩

### 1. 在线版（零安装）

- 在线直接玩（HTMLPreview 渲染 GitHub 上的单文件）：<https://htmlpreview.github.io/?https://github.com/MiLLeForest/aurora-stardust/blob/main/AuroraStardust.html>
- GitHub Pages（若仓库已开启 Pages）：<https://milleforest.github.io/aurora-stardust/>

> 已验证：全新无缓存浏览器打开上面的在线链接，约 4.6 秒加载完成，拖动旋转 / 滚轮缩放 / 点击极光雪全部可用，零外部资源请求。
> 如果在线打开很慢，直接下载 `AuroraStardust.html` 本地双击最稳。`jsDelivr` / `raw.githubusercontent.com` 返回的是 `text/plain`，只适合当下载直链，不适合直接当网页打开。

### 2. Windows 一键全屏（离线）

1. 下载本仓库（`Code → Download ZIP`）并解压到任意目录，例如 `E:\AuroraStardust`。
2. 双击 **`启动圣诞树.bat`**：自动用本机 Chrome / Edge 以全屏应用窗口打开 `AuroraStardust.html`。
3. 按 `F11` 或 `Esc` 可退出全屏；`H` 隐藏所有文字界面，只留树。

只想最简单：直接双击 `AuroraStardust.html`。

### 3. 源码开发

```bash
npm install
npm run dev      # http://127.0.0.1:5178
npm run build    # 产出 docs/（GitHub Pages）与单文件 AuroraStardust.html
```

需要 Node.js 20+（实测 Node 22 / npm 10）。

## 操作

| 操作 | 效果 |
| --- | --- |
| 鼠标 / 单指拖动 | 旋转视角（带惯性） |
| 滚轮 / 双指捏合 | 拉近、拉远 |
| 轻点画面 / `Enter` | 光脉冲沿树身上行 + 炸开一场极光雪 |
| `空格` | 暂停 / 继续自动旋转 |
| `R` | 视角与缩放复位 |
| `H` | 隐藏 / 显示全部 UI（录屏用） |

UI 右上角也有「自动旋转」「隐藏界面」按钮。

## 录屏 / 截图辅助参数

在地址后追加查询参数即可得到干净画面，例如：

```
AuroraStardust.html?pure=1&noauto=1&theta=0.36&phi=1.455&noveil=1
```

| 参数 | 作用 |
| --- | --- |
| `pure=1`（或 `ui=0`） | 隐藏所有 UI；右上角保留半透明「显示界面」按钮，按 `H` 也可恢复 |
| `noauto=1` | 关闭自动旋转，方便固定机位录屏 |
| `theta=0.36` | 初始水平角（弧度），`0` 为正对镜头 |
| `phi=1.455` | 初始俯仰角（1.18–1.62） |
| `zoom=29.4` | 初始相机距离（16–50，越小越近） |
| `noveil=1` | 跳过开场「正在落雪」淡入遮罩 |

浏览器控制台里有调试钩子 `window.__STARDUST__`：`state()`、`setView(theta, phi, radius)`、`setAuto(true/false)`、`burst()`，方便做自动化录屏。

## 实现说明

- **技术栈**：Three.js `0.188`（WebGL2）+ Vite 8，无其他运行时依赖；打包用 `scripts/inline.mjs` 内联成单文件。
- **树体**：36 层轮生羽状枝条（每条枝干带左右交替的针叶簇与霜脊），叠加 58,000 颗体积冰雾、3 股双螺旋灯带、46 颗霜挂球、2,000 颗裙边粒子、14,000 颗漂浮冰尘；全部用固定种子 PRNG 生成，每次打开都是同一棵树。
- **光效**：自定义点精灵 shader（指数核心 + 柔光晕、双频闪烁、呼吸摆动），点击时由 `uPulse` 驱动一圈沿 Y 轴上行的光波；EffectComposer + UnrealBloomPass（0.52 / 0.62 / 0.46）+ OutputPass；ACESFilmic 色调映射。
- **天空**：程序化渐变天球 + 1700 颗闪烁星 + 三层带顶点波动的极光幕 shader + 冰面环形微光 + 近远景两层雪。
- **交互**：原生 Pointer Events 统一鼠标/触摸；相机使用球坐标 + 阻尼平滑 + 旋转惯性；竖屏自动按画幅拉远相机。
- **文件结构**：
  ```
  index.html            页面与 UI
  src/main.js           场景、粒子、shader、交互
  src/style.css         界面样式
  scripts/inline.mjs    单文件内联构建
  docs/                 GitHub Pages 静态站点
  AuroraStardust.html   离线单文件版（双击即玩）
  启动圣诞树.bat         Windows 一键全屏启动器
  ```

## 自定义

- 改配色：`src/main.js` 顶部 `C` 调色板（线性 RGB）。
- 改粒子数量：`buildTree()` 里 `LEVELS / MIST / BEADS / DUST`；`buildSnow()` 里 `N`。
- 改默认视角：`orbit` 初始化与 `BASE_RADIUS`。
- 改 bloom：`new UnrealBloomPass(..., strength, radius, threshold)`。
- 改完后 `npm run build`，会同时刷新 `docs/` 与根目录单文件。

## 灵感与致谢

本项目受 [@HeyDong](https://github.com/heydongai) 开源的 [stardust-christmas](https://github.com/heydongai/stardust-christmas)（MIT）启发：它把「3D 粒子圣诞树 + 互动贺卡」做得非常完整。本项目没有复用其代码或素材，而是按「更纯粹的冬日光效、更轻的独立桌面摆件」重新实现：去掉了相册贺卡、手势、视频导出等模块，改成自由环视 + 点击极光雪 + 单文件离线运行，配色也从暖金绿改为冰川冷色系。

如果你喜欢更热闹、带礼物爆炸和互动贺卡的版本，强烈建议去玩原项目。

## License

[MIT](LICENSE) © 2026 MiLLeForest
