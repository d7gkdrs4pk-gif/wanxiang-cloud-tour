# G2.1 冰剑命中图集

`ice-sword-impacts.webp` 是 384 × 192 的透明 RGBA 图集。每格 96 × 96，绘制时以纹理底部的根点对准剑锋的实际命中点。浏览器解码后 RGBA8 占 288 KiB，无 mipmap。单个命中最多用十二个四边形（含卷曲火舌的六个连续切片），所有命中共用一个绘制批次。

| 格子（自左上按行数，起于 0） | 图源与加工 |
| --- | --- |
| 0 | 从项目 F.2.4 右后冰簇的主晶面裁出一片，保留原有蓝白暗面和透光纹。 |
| 1、2 | 项目 `forest-sample/assets/skills/frost-f2-4/clusters.webp` 的 rear-right、rear-left，经透明边界裁切、等比缩小。原图 SHA-256 为 `2fb6c66f7c1695b1a78c4fe113664d392a08ebad3748a79be489cd21cf2a69f6`，原帧定义见同目录 `atlas.json`。 |
| 3、4 | 项目 `wizard-lab/atelier/assets/ornate-fire-atlas.png` 的 plumeA、ground。来源与各帧裁切范围见同目录 `ornate-fire-atlas.meta.json`。 |
| 5、6 | 本轮绘制的分叉霜裂与短暂的剑尖高光。 |
| 7 | 留白。 |

本轮沿用项目已使用的视觉资产，使用本地 Pillow 裁切、缩放与排版，未调用付费生成服务。上述记录说明的是项目图源和加工过程。原图的具体授权范围沿用各自的来源记录。
