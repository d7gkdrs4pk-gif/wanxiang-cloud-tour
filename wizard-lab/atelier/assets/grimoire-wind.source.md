# G.2.2 魔法书风纹与卷焰图集

`grimoire-wind.webp` 为 432 × 360 RGBA 图集，6 列、5 行，每格 72 × 72。0–27 格是卷焰风旋，28、29 格是低空风环与短风痕。完整原作者及上游许可见本文末尾。

卷焰来自 [Pixel VFX Codex 的 fire-vortex 定义](https://github.com/888wing/pixel-vfx-codex/blob/7636ee640563ecdb018e3afb6e8a92f260e4f4bc/fx/fire-vortex.js)。使用[公开演示](https://888wing.github.io/pixel-vfx-codex/#fire-vortex)的 2.5D、1×、去背景及道具设置，导出 98 格 240 × 150 的透明序列。保留第 2 至 94 格之间的 28 个等间距样本，统一裁出 (58, 4) 到 (182, 147) 的范围，分离火焰与灰褐烟尘两组调色，压低烟尘透明度，保留背光朱红，给向光的局部卷边提杏金与暖白，等比缩小至 68 × 68 内，再留出格边间隔。此素材用于第一关火→风追踪区域。游戏端按区域寿命播放。

低风环来自工程既有 `ivory-wind-atlas.png` 的 ring 和 wisp 两格，原图哈希 07b9719721226421b7c787ab497fb3f1df20d80b71478af73543ef75e4393266。沿原笔触透明边缘收紧，补了青绿色薄边以适配明亮地砖，放到地面上绕实际风场旋转。这两格沿用项目原图的来源记录。上述转换均为开发期离线处理。

## Pixel VFX Codex 上游许可与第三方声明

```text
MIT License

Copyright (c) 2026 Pixel VFX Codex contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

-------------------------------------------------------------------------------
Third-party notices
-------------------------------------------------------------------------------

1. 00GameDevs effects (https://00gamedevs.com/)
   The 64 effects in fx/ are pixel-art reinterpretations of the 00GameDevs VFX
   library; effect names, descriptions, colours and timings in data/ come from
   its catalogue. The original exported effect code is licensed:

   The MIT License
   Copyright (c) 2026 00GameDevs (@00vchannel)
   (full text identical to the MIT text above)

   The 00GameDevs website UI, branding, avatars and promotional images are not
   covered by that license and are not used here.

2. pixel-plays (https://github.com/amirmushichge/pixel-plays)
   engine/pxfx.js adapts techniques from pixel-plays engine.js: the 4x4 Bayer
   matrix, the hue-shifted ramp rule, the hash/value-noise functions, sphere
   shading, cast shadows and depth-buffer edges.

   MIT License
   Copyright (c) 2026 Amir Mushich
   (full text identical to the MIT text above)

   pixel-plays music is not MIT and is not used here.
```
