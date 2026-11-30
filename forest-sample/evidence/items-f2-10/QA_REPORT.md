# F.2.10 独立验收记录

运行源码：`5e0a778f0a442598024c0caa4cec8da23662ae15`。公开入口 `https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-10&mode=guardian&seed=15734582`。

- 公网全新 Chromium persistent profile 从青锋/布衣、2瓶回春露开始，没有导入所有权或修改生命、位置、时钟、伤害。
- 原生触控行走到实际地上瓶，2→3；满血点击不消耗。站入首领招式自然受击118→96。暂停时按E，时间及全部药水状态保持；恢复后正常走位近战/清霜破。
- 30秒连续原速主片首个动作真实喝药，96→118（实际回22），3→2，冷却8秒；冷却中重按不额外消耗。41个实际视觉样本中的potion-use事件均为healed22，不是只播放动画。
- 26.954667模拟秒真实击败首领，HP118，掉落玄铁与竹甲各一件；获得不自动换装。甲tab比较并选择下局竹甲时，本局整个机制快照不变，仍cloth/gear0+guard1=armor1。
- 原生触控滑动并携装重开，新run为bamboo/gear1+guard1=armor2，仍青锋4剑伤/0.765秒；药水重置2瓶/已用0/冷却0。之后继续正常走位、剑招、清霜破。
- 完全关闭浏览器进程后，使用同一真实赚得的磁盘profile另起第二进程：玄铁与竹甲已拥有，竹甲仍装备，药水仍按新局2瓶初始化。未导入storage_state来制造该恢复。此进程复开是另测，不在主片里剪接。
- 30秒数据窗包含胜利、比较、换装和新局。仅连续同run活跃play帧间隔：1665帧59.93024FPS，P9516.7ms，最大33.4ms；cloth60.00183、bamboo59.90816。云端Linux Chromium软件Canvas2D、390×844 DPR1。不是录像编码FPS或实体手机帧率。
- 33项实际运行响应全部HTTP200、字节数/SHA匹配冻结manifest，源码全程冻结。0页面错误/失败请求，进程复开亦0错误/失败。
- 1793绘制样本身份一致、脚点漂移0、甲在原剑与手之前，0fallback，旧剑金属仍全部移除。28姿态身体甲缓存复用；local→world旋转长度误差≤1.78e−13。
- 实际已获得的local profile经原生装备UI切换后，正常390×844 DPR2/62CSS人物的cloth/bamboo两张待机与10张挥剑诊断通过。镜头、脚点、zoom与比例相同，正常时钟到目标姿态后只读pause截图，不冒充连续视频或FPS测试。已离线目视公网复开整屏与甲tab：竹甲贴背、无双剑/漂手、地上药瓶与数量UI可辨认，未见文字重叠。

## 兼容与CPU的适用范围

WebKit8项一次通过、0错误/失败：新存档锁定，schema1玄铁迁移至schema2且默认布衣，甲只影响下局，重开药水重置，刷新恢复，木盾/冰爆/暂停，两横屏布局，拒绝存储时明确memory-only仍可玩。旧schema1是明确合成兼容夹具；已拥有甲的部分导入本地实际赢得后导出的storage_state，明确不声称WebKit新存档赚得。按钮native tap，滚动locator辅助；没有WebKit原生多指/帧率或实体iPhone声明。原始storage_state/profile不发布。

独立CPU集成7项通过，直接HP/模式/容量/伤害夹具与合成loot envelope均标明。另两次正常模拟公开API/实际障碍地图完整第一关通过：青锋布衣与玄铁竹甲均167.117模拟秒，真实精英74.167/74.333秒分别双掉落、原宝箱与五阶段、150秒首领、单局不重复。起始目录装备由构造选择，不声称CPU先赚取后穿；无HP/位置/时钟赋值，不冒充浏览器完整三分钟通关。

## 录制与发布

`public/test.json` 保留原始视频和现场实际游戏音轨位置。主片为独立连续30秒，片前2.7372秒原生拾药/受击/暂停窗口另留为 `pickup-touch.mp4`，不剪进主片。现场实际音轨与DOM校准条来自capture-only标记，只用于对齐真实编码流。AV已用实际编码marker完成校准：video marker2.04s/audio0.03375s，主片video trim22.283s/audio20.27675s，host估计校正−0.100881s，量化≤40ms，按PTS还原时间轴后的正式游戏音轨RMS0.00621915。正式片由root导出并去除校准条/音，不离线添加游戏声音或变速。离线复核发现原Opus包有PTS间隔，414帧拼接仅24.84秒不能当作walltime；按原PTS补静音后58.760秒与末包终点58.758秒相符。主片现恰30.000秒、拾药段2.737秒；先前-shortest的29.7518秒媒体导出已废弃，未重录或改游戏。≤40ms只指marker帧量化，不是每个音效声波的同步上界；63个cue的AudioContext/RAF调度差稳定在−22至−34ms，属于调度证据，原捕获间隔仍按其PTS保留。独立说明见audio-timeline-review.json。

优先发布 `public/summary.json`、`public/validation.json`、压紧且保留全部字段的 `public/public-native-session.json.gz`、WebKit summary/test、normal62 metadata及正常截图。禁止发布浏览器profile或`earned-storage-state.json`。root最后直接复开无固定seed公网入口，请求DPR3并确认游戏封顶2：满血药不耗/提示、原生拾药2→3、暂停E与时间冻结、甲tab竹甲锁定和关闭、双指清霜破/移动199.48及松手停止全部通过，0错误/失败；该独立复开未用已获得甲夹具。所有测试为云端模拟；未做实体iPhone/微信真机测试。


Published delivery: [30s main film](items-touch-30s.mp4), [2.737s original pickup prelude](pickup-touch.mp4), [video metadata](video-info.json), [timestamp review](audio-timeline-review.json), [direct public open](public-final-open.json). Browser profile and exported storage-state files are excluded.

Full native session is losslessly gzip compressed; [transport integrity](compressed-session-info.json) records original and compressed SHA256. All fields/samples retained.
