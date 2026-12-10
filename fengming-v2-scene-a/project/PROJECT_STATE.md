# 凤鸣山门｜项目状态 V1.97

[反咒瓶试用 G.2.3](https://experiment-grimoire-g2.wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=g23&practice=book&showcase=flask) · [常规第一关](https://experiment-grimoire-g2.wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=g23&practice=book) · [G.2.2 对照](https://experiment-grimoire-g2.wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=g22&practice=book) · [实战录像与记录](https://experiment-grimoire-g2.wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/g23/)

第一关「万色温室」魔法书试验分支发布 G.2.3，运行源 `b6b7866`，上一版 G.2.2 为 `b7e632d`。正式三关仍为 W.19.2。新增的试用入口使用独立的临时魔法书，开场在玩家右下方放一只可拾取的瓶子。常规第一关由绒灯孢手掉瓶，沿用同域魔法书收藏。

反咒瓶采用本作绘制的翡翠瓶身、刻纹地印和碎晶图集，运行时大小 59,704 字节。掷瓶在原有 2.8 米范围生效，飞弹断裂位置和小怪外推痕迹来自战斗判定，确认音由实际清弹事件触发。瓶子与地印同批绘制，每帧最多一次绘制。图集缺失时沿用旧立体瓶与震波。

163 项自动测试通过。常规第一关用同一输入核对 142 组战斗快照，角色、敌人与投射物的一致性通过校验。模拟中同一次掷瓶截碎一枚飞弹、实际推开四只普通怪。

公网 390×844 云端 Chromium 触控实测，试用场一次清弹一枚、震退七只小怪，22.43 秒战斗平均 20.62 FPS。常规第一关从绒灯孢手处获得瓶子，随后清除一枚飞弹，28.80 秒战斗平均 19.00 FPS。两次均为软件 WebGL。云端 WebKitGTK 验证了拾瓶、暂停、掷瓶、重开、旧藏页与试用收藏隔离，图集加载失败时仍能正常使用道具。实体 iPhone 和微信真机待测。

# 凤鸣山门｜项目状态 V1.96

[风火试装 G.2.2](https://experiment-grimoire-g2.wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=g22&practice=book&showcase=wind) · [常规第一关 G.2.2](https://experiment-grimoire-g2.wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=g22&practice=book) · [G.2.1 对照](https://experiment-grimoire-g2.wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=g21&practice=book) · [原速实录与整屏对照](https://experiment-grimoire-g2.wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/g22/)

第一关魔法书试验分支 `experiment/grimoire-g2` 已发布 G.2.2，运行源 `69897dc`，基线 G.2.1 `f9764f3`。正式三关为 W.19.2。常规入口沿用原有同域收藏，风火试装另用页内魔法书，方便新玩家立即对比组合顺序。

纯风形成低矮开口的地面风环，火 → 风卷成追敌的火龙卷，风 → 火沿真实施法方向拖出两条扭转火带。技法页落地带金印，实际收录时播放金星。新增两张透明图集合计 80,188 字节。图集无法加载时，原有风场、书匣与立体书页能继续呈现。

160 项 Node 测试通过。五种含风的法术组合共对照 250 对完整战斗快照；同一组第一关走位复现四次破界、三次技法收录及 95.30 秒击败首领。试装中借用的法术和发现的技法均已验证与常规收藏隔离。

公网 Chromium 156 在 390×844 竖屏下以触控从新书开局，走位 117.83 米，拾取「留痕」，破除第二座结界获得火页，先后用三种风法命中敌人。62.03 秒实战录屏的平均帧率为 21.96 FPS，帧间隔 P95 为 83.4 毫秒。G.2.1 独立对照局平均 19.76 FPS。两次均使用 Linux 云端 SwiftShader 软件渲染。公网 WebKitGTK 26.5 触控复测了三种风法的真实命中、旧收藏回读及试装隔离。主动阻断两张图集后仍能移动、换装、攻击和收页。实体 iPhone 和微信真机待测。

# 凤鸣山门｜项目状态 V1.95

[试玩冰剑 G.2.1](https://experiment-grimoire-g2.wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=g21&practice=book) · [G.2 同关对照](https://experiment-grimoire-g2.wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=g2&practice=book) · [手机画幅实录与测试记录](https://experiment-grimoire-g2.wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/g21/)

第一关「万色温室」在魔法书试验分支 `experiment/grimoire-g2` 发布 G.2.1，运行源 `6e345a4`。正式三关为 W.19.2，G.2 独立对照入口可用。G.2.1 沿用 G.2 同域名的书页收藏。

重绘冰剑的剑脊、剑格及飞行轨迹。一阶命中碎出一小片薄冰，二阶命中裂出一簇冰晶。纯冰二阶瞄准守界精英时，两剑集中攻击同一目标，沿途小怪仍能拦截。冰 → 火在实际剑锋命中且产生爆燃时卷出侧弯火舌。继续沿用项目的冰晶和卷焰原画，本轮新增一张 37,062 字节的命中图集，外部生成调用为 0。

自动测试 154 项通过。以相同输入复测，二阶纯冰双剑曾在同一战斗步对晶冠菇卫各造成 2.322 伤害；冰火、冰风两条换序路线都击败了首领。云端 WebKitGTK 已验证 G.2 书页与技法在 G.2.1 的回读、触控移动与冰火命中。遮断新增图集后仍能正常战斗，命中会显示原有冰花。

公网 390×844 触屏模拟实际走位 103.08 米，录下升到二阶、守界精英集火和开匣装火。54.03 秒战斗内有 108 次真实冰剑命中，其中 22 次带爆燃。Linux Chromium 156、SwiftShader 软件 WebGL 录屏时平均 20.71 FPS，帧间隔 P95 为 100.0 毫秒；G.2 独立对照局平均 18.27 FPS。实体 iPhone 和微信真机待测。

# 凤鸣山门｜项目状态 V1.94

[翻开第一关魔法书 G.2](https://experiment-grimoire-g2.wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=g2&practice=book) · [上一版温室 G.1](https://experiment-garden-g1.wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=g1&practice=glass) · [手机画幅实录与收藏记录](https://experiment-grimoire-g2.wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/g2/)

《怪诞小法师》第一关「万色温室」魔法书 G.2 已在 `experiment/grimoire-g2` 发布，基线 G.1 `afe17b7`，运行源 `f848e07`。正式冒险为 W.19.2。第二、三关的魔法书内容留待第一关试玩反馈。

元素书匣提供火页或风页，破除第二座结界可补齐另一页。温室的守界精英实地掉落「留痕」「折光」「聚心」技法页，走近才能收录。一本书可收藏三种元素和三种技法，法杖可装两格元素与一项技法。升级用于精修本局已学法术或提升角色属性。换装延续现有冷却，已发出法术按原先形态和技法结算。

148 项自动测试通过。公网 390×844 Chromium 触控走完书匣选页、精英掉页拾取和魔法书换装，破除四界后回祭台召唤并击败首领，战斗用时 116.1 秒。录制环境为软件 WebGL，战斗平均 21.48 FPS。移动 WebKitGTK 已验证触控翻书、收录、换序和重新载入后再次装配。实体 iPhone 与微信真机待测。

# 凤鸣山门｜项目状态 V1.93

[试玩第一关 G.1](https://experiment-garden-g1.wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=g1&practice=glass) · [正式版温室 W.19.2](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w192&practice=wards&chapter=1) · [原速试玩与整屏对照](https://experiment-garden-g1.wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/g1/)

《怪诞小法师》第一关「万色温室」已发布独立试玩 G.1，等待玩家验收。分支 `experiment/garden-g1`，基线 `fff9e81`，运行源 `9703048`。正式三关继续使用 W.19.2。

从冰剑起手，玩家在战斗中选择火页或风页，再挑一张贯穿本局的技法。破除第二座结界会获得备用元素。两格法杖可以随时换序或换页，技法跟随当前异元素双咒。沿用四处结界、花冠祭台和花园守卫，试验进度只在本局生效。温室换用铜框彩窗穹顶、拼石小径和四处各有纹样的结界石坪。

139 项自动测试通过。六种异元素次序与三种技法在同一组敌人上均触发预期效果，14 条走位路线分别完成四次破界、手动召唤与击败首领。公网 390×844 Chromium 软件渲染用触控输入通关，战斗时长 99.2 秒，整局实测 18.77 FPS。移动 WebKitGTK 已实际验证选页、选技法、换序、触控走位、暂停与重开。实体 iPhone 与微信真机待测。

# 凤鸣山门｜项目状态 V1.92

[挑战新版蛾后](https://experiment-ohmy-asset-a1.wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=omga1&practice=boss&chapter=2&asset=wing) · [原版同场对照](https://experiment-ohmy-asset-a1.wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=omga1&practice=boss&chapter=2&asset=stock) · [手机实录、对照与成本](https://experiment-ohmy-asset-a1.wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/ohmy-a1/) · [下载工作台工程](https://experiment-ohmy-asset-a1.wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/ohmy-a1/workshop.zip)

《怪诞小法师》正式冒险仍为 W.19.2。镜翅样品 A.1 仅在独立分支 `experiment/ohmy-asset-a1` 发布，母版为 `d7275b9`，运行源为 `9a7f215`。

在 OhMyGame 素材画布导入正式首领战截图与三份原创图层，以原生合成得到一片可编辑、可重开的彩窗蛾翅。游戏把同一张 25,098 字节的 128×192 透明纹理装在镜翅蛾后左右翼根上。首领网格由 1,002 面降至 812 面，保留同一实例绘制和原有攻击。原生合成 1 次，手机导出规格优化 1 次，外部图像模型调用 0 次。

两版各通过 127 项测试。390×844 公网 Chromium 软件渲染，分别冷启动 3 局。原版与 A.1 的战斗帧率中位数为 29.58 和 27.49 FPS，首次可操作界面中位耗时为 4.45 和 4.11 秒。Linux WebKitGTK 在两版均完成触控移动、伤害、换序、暂停和重开。实体 iPhone、微信真机待测。

# 凤鸣山门｜项目状态 V1.91

**怪诞小法师 · 冰剑刻印 C.1**（2026-12-10），独立试玩分支 `experiment/frost-cards-c1`，运行源 `97c0154`。正式冒险继续使用 W.19.2。[试玩冰剑刻印 C.1](https://experiment-frost-cards-c1.wanxiang-cloud-tour.pages.dev/wizard-lab/card-trial.html?v=c1) · [同场原版冰剑](https://experiment-frost-cards-c1.wanxiang-cloud-tour.pages.dev/wizard-lab/card-trial.html?v=c1&control=1) · [触屏实录与实测](https://experiment-frost-cards-c1.wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/cards-c1/) · [W.19.2 正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w192)

温室试验每局 60 秒，沿用第一关的角色、霜尖杖、怪物、障碍和移动。第一次三选一决定冰剑形态，第二次三选一决定附加规则，可组成九种打法。选择期间冻结战斗，收杖或重开后清空刻印。试验和对照使用相同开局种子，均跳过普通升级选项和章节结算。正式冒险保留原有的升级、觉醒和进度。

139 项自动测试通过。相同输入下，原杖对照与 W.19.2 第一关至首次自然升级的 1,036 帧内，敌人、弹体和伤害一致。两种走位分别跑遍原杖和九种刻印组合，共 20 局完成 60 秒。公网 390×844 云端 Chromium 软件渲染，三段连续 15 秒触控录像中，原杖、霜扇＋裂晶、回刃＋留霜分别为 22.86、20.83、21.20 FPS。移动 WebKitGTK 已走完穿霜＋重铸的选牌、移动与重开。实体 iPhone 和微信真机待测。

# 凤鸣山门｜项目状态 V1.90

**怪诞小法师 W.19.2 · 倒影钟楼再减怪**（2026-12-05）。[试玩第三关](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w192&practice=wards&chapter=3) · [正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w192) · [刷怪数量实测](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w192/tower-density.json)

运行源 `f07286f`。相对 W.19.1，第三关普通怪与钟王援兵的生成配额再降 10%。沿用相同的 12 组种子和走位策略，每局比较 74 秒，实际普通怪出生合计 2534→2300（−9.23%）。五组种子的 25 秒路线，平均在场普通怪 15.32→13.46。相同条件下钟王连续 20 批普通援兵 90→81。前两关的逐秒对照一致。127 项自动测试通过。

# 凤鸣山门｜项目状态 V1.89

**怪诞小法师 W.19.1 · 倒影钟楼怪量微调**（2026-12-03）。[直接试玩第三关](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w191&practice=wards&chapter=3) · [正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w191) · [怪量对照数据](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w191/tower-density.json)

运行源 `fe363af`。第三关减少普通怪与钟王援兵。五组种子走同一条 25 秒路线，平均普通怪出生数从 81.0 降至 72.8（−10.1%）。另用十二组种子实跑相同的 74 秒，合计从 2837 降到 2534（−10.7%）。钟王的十批普通援兵由 50 只降至 45 只。前两关五组种子的逐秒统计一致。127 项自动测试通过。

# 凤鸣山门｜项目状态 V1.88

**怪诞小法师 W.19 · 三关首领魔法**（2026-12-03）。[正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w19) · [练习花园守卫](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w19&practice=boss&chapter=1) · [练习镜翅蛾后](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w19&practice=boss&chapter=2) · [练习失拍钟王](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w19&practice=boss&chapter=3) · [手机画幅实录与对照](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w19/)

运行源 `cfa3651`。温室守卫在锁点展开蔷薇和金色花蕊，近身用带刺藤镰横扫。蛾后展开彩窗翼冠，将折光汇成一束有亮芯的棱镜长矛。钟王召出悬钟与旋转时盘，带冠齿的波峰沿实际攻击半径向外扩张。三个独立入口从首领满血开始，练习结果单独结算。

127 项自动测试通过。用同一组移动和施法输入复跑 W.18 与 W.19，三关正式战斗的出招时刻、命中与结算一致。公网 390×844 云端 Chromium 软件渲染录制三段连续 15 秒触控实战，温室、回廊、钟楼分别测得 21.00、23.21、21.52 FPS。移动 WebKit 已验证正式入口与三个首领练习的触控操作。实体 iPhone 和微信真机尚未实测。

# 凤鸣山门｜项目状态 V1.87

**怪诞小法师 W.18 · 守界精英与首领追击**（2026-12-03）。[正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w18) · [第三关倒影钟楼](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w18&practice=wards&chapter=3) · [直接练习蛾后](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w18&practice=queen) · [手机画幅实录与测试](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w18/)

运行源 `158b72a`。三关 15 名守界精英和三位首领已加强。独守精英有半血追击，回廊铜铃会锁地回震，钟楼守卫会前移钟波。温室横扫可接追身棘根，蛾后残血时在第一束出手后重新锁定第二束，钟王的第三拍在新位置给出完整预警。

钟楼同路线、五个固定种子、开局 25 秒的普通怪出生均值从 92.2 降至 81.0，法师五米内的普通怪均值从 18.74 降至 15.02。前两关同路线普通怪出生与近身计数保持一致。122 项自动测试通过。[钟楼怪潮对照数据](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w18/tower-density.json)

公网 390×844 云端 Chromium 实测钟楼双守卫与蛾后低血量二次瞄准，两段连续 15 秒触控实录的渲染帧率分别为 19.64、23.81 FPS。实体 iPhone、微信真机尚未实测。

# 凤鸣山门｜项目状态 V1.86

**怪诞小法师 W.17 · 怪潮与反咒瓶**（2026-12-03）。[正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w17a) · [独立试玩回廊](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w17a&practice=wards&chapter=2) · [蛾后练习](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w17a&practice=queen) · [同种子三关战斗记录](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w17/balance.json)

三关加入分批从前方侧翼进场的怪群、会锁定射线的后排射手，以及可以主动觅取和使用的反咒瓶。四座结界的精英增加追击和中距离攻势。温室首领远处放棘根，回廊首领会错开两道光轨，钟楼首领改变钟波圆心并在半血后加一拍。

W.16 与 W.17 的正式战斗逻辑采用相同的三组种子。固定半径绕敌从九胜变为零胜，针对预警换向的策略在 W.17 赢八局。正式冒险沿用原存档，法杖主动觉醒后永久开放第三个连接位。

战斗源码 `6a27c07`，水闸遮挡修订 `1ff3c43`。115 项逻辑测试通过。公网手机画幅 Chromium 录到温室的瞄准、飞弹和蛾后的错拍折光。两段 15 秒触控实录的软件渲染帧率为 19.93 和 14.34 FPS。移动 WebKit 已验证版本入口与操作界面，实体 iPhone 和微信真机尚未测试。[实录与整屏截图](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w17/)

# 凤鸣山门｜项目状态 V1.85

**怪诞小法师 W.16 · 结界与法杖觉醒**（2026-12-03）。[正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w16) · [温室](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w16&practice=wards&chapter=1) · [回廊](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w16&practice=wards&chapter=2) · [钟楼](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w16&practice=wards&chapter=3) · [绕台实录、旧版对照与觉醒截图](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w16/)

运行源 `a3ed565`。三关四座结界的最近直线间距分别为 23.71、23.73 和 24.71 米。守卫分站基座侧面，根据障碍绕行追击和归位。全部 15 名守卫通过绕台测试。

新存档正式击败蛾后取得觉醒资格，在结算页或冒险首页点击「觉醒法杖」才会永久获得第三格。开放钟楼与法杖觉醒分别记录。未觉醒也能带冰剑和镜像进入钟楼。W.15 及以前已有三格的玩家保留三格。独立试玩读取正式觉醒状态。

101 项自动测试通过。用云端手机画幅 Chromium 实际操作通过正式三关，分别验证首胜结果页、重载后主动觉醒和旧存档兼容。实体 iPhone 与微信真机尚未测试。

# 凤鸣山门｜项目状态 V1.84

**怪诞小法师 W.15 · 四方破界**（2026-12-03）。[正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w15) · [单独试玩温室](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w15&practice=wards&chapter=1) · [单独试玩回廊](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w15&practice=wards&chapter=2) · [单独试玩钟楼](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w15&practice=wards&chapter=3) · [三关原速录像与实测](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w15/)

运行源 `57b1883`。正式三章都要击败四座结界的守卫才能手动召唤首领。温室共 4 名守卫，回廊 5 名，钟楼 6 名。各关的野外遗物匣均可选逃生铃或引线鞋。首胜依次记录雷电书页、镜像与第三个连接位、钟楼印记。三关独立试玩使用临时存档。

使用手机画幅的公网 Chromium 从空存档连续通过三关，刷新后再次读取章节进度。三段 390×844 原速录像使用软件渲染，分关帧率为 19.08、17.41、20.17。移动 WebKit 通过。实体 iPhone 与微信真机尚未测试。92 项自动测试通过。

# 凤鸣山门｜项目状态 V1.83

**怪诞小法师 W.14 · 温室唤花**（2026-12-03）。[从第一关试玩](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w14&practice=garden) · [正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w14) · [原速实录、法术换序与满级拾取数据](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w14/)

运行源 `3f4f6a1`。正式温室和独立首关都有两株可唤醒的铃花，以及分别给移速和施法节奏的自选宝箱。走近两株铃花后可以回花冠祭台主动召唤守卫，首胜取得雷电书页。另行收集两种宝箱不会推进唤花计数。对应被动已有五级时，宝箱会预告并发放杖芯磨砺，提高本局法术伤害。两次正常选卡的战斗模拟均先升满对应被动，再实际拾取转换奖励。原有首关精英和三阶精修仍供玩家挑战。

组合工坊可展开查看轮换一位后的形态与数值。十二种配方进行同一场地与站位的一级伤害对照。冰→风对一只近敌六次接触合计扣 6.48 血，风→冰扣 1.80。在固定五怪阵型中，前者只触及最近一只，后者扫到五只，合计分别为 6.48、9.00。冰和镜像互换，单目标含复放实测均为 5.04。表中列出逐目标伤害、命中方式、间隔和阵型。

公网正式空档用触控输入走完取宝、唤花、召唤、击败守卫和进入第二关，受控时钟下在游戏时间 37.0 秒击败首领。移动 WebKit 完成兼容验证。390×844 云端 Chromium 两段原速录像的战斗软件渲染帧率分别为 22.52 和 23.64 帧/秒。91 项自动测试通过。实体 iPhone 与微信真机尚未测试。

# 凤鸣山门｜项目状态 V1.82

**怪诞小法师 W.13 · 破印与觉醒**（2026-12-03）。[直接试玩回廊破印](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w13&practice=explore) · [正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w13) · [原速录像、整屏对照与实测](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w13/)

运行源 `3a19245`。回廊三座绯晶封印带独立耐久，受到真实法术伤害才会被摧毁。全破后回祭台可召唤蛾后。三个金色宝箱分别给生命、发条蛙和节奏齿轮。拿取补给不会增加破印数。满级时拾取节奏补给会强化法术威力。

正式前两关初始有两个法术连接位。第二关可以学会三系，并从法术库自由调配两枚符文。首胜镜翅蛾后永久觉醒第三格，正式钟楼开场已装备冰剑、镜像和雷电。已通关的旧存档与回玩章节同样认可觉醒。

移速与节奏各五级，每级分别增加基础移速的 8% 或缩短基础施法间隔的 4%。满级从牌池移除。旧版从八级起每级经验固定为 46。现在升下一级在八级需 78、十级 104、十五级 187。两条存活四分钟的相同输入路线，W.12 升至十一级，W.13 升至九级。

公网旧一胜档实际在二关三系选两格。单独取宝后仍需击破三座封印，在游戏时间 103.2 秒击败蛾后，进入第三关重排三格并实际施法，刷新回第一关仍保留第三格。此项采用受控时间和触控输入。另录 390×844 云端 Chromium 原速取宝与破印，实际软件渲染分别为 15.17、16.9 帧/秒。移动 WebKit 通过，87 项自动测试通过。实体 iPhone 和微信真机尚未测试。

# 凤鸣山门｜项目状态 V1.81

**怪诞小法师 W.12 · 回廊寻宝**（2026-12-03）。[直接进入第二关寻宝](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w12&practice=explore) · [正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w12) · [两段原速录像与验证数据](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w12/)

运行源 `78e1633`。第二关有三处可自由决定顺序的实物地标。沉晶池增加 4 点生命上限并回复至多 8 点生命。旧水轮多给一只可实际投放的发条蛙。潮钟台使本局节奏齿轮提高一级，缩短施法间隔。碎片集齐后，走回中央祭台可以主动召唤满血镜翅蛾后。玩家可以在暂停地图查看收益并改选罗盘指向的地点。正式胜利取得镜像书页，并继续进入倒影钟楼。

在三组相同走位和起手下，召唤前逐秒统计的平均在场活怪由 17.3 只增至 31.6 只，三局峰值由 23 只增至 40 只。相同时段的水闸折光从每局 2 道升至 4–7 道。双轨锁定后相差 0.9 秒击发。独立交叉点测试里，原地会受到两次共 14 点伤害，横移一秒可全部避开。此对照使用确定性战斗模拟。

公网原速触控完成三次拾取和祭台召唤，独立试玩没有写入正式存档。390×844 云端 Chromium 两段录像的战斗软件渲染实测分别为 18.33 与 17.61 帧/秒。公网正式首胜旧档另外用受控时钟走完第二关，在游戏时间 89.8 秒击败蛾后，带着冰剑和镜像进入第三关。移动 WebKit 另验了 320×640 的寻宝地图和 390×844 的首关、铜桥、钟楼及蛾后练习。79 项自动测试通过。实体 iPhone 与微信真机尚未测试。

# 凤鸣山门｜项目状态 V1.80

**怪诞小法师 W.11 · 冰雷桥头**（2026-12-03）。[两种咒序直接试玩](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w11&practice=bridge) · [正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w11) · [两段原速录像与实测记录](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w11/)

运行源 `5b13d6e`。正式第二关新增铜桥遭遇和与场景共用位置的桥墩。靠近桥头会引出两批追兵，玩家也可以绕过。伏雷冰壳在冰剑命中处留壳，后一只追兵接近才会向周围放电，一次最多击中八只。本体每 3.8 秒可再埋一枚冰壳，期间冰剑仍会出手。霜锁雷链在每道直接雷链的末端形成 1.8 秒的冰堤，普通怪向里前进时受到实际阻挡。分岔杖头和镜像按各自实际命中点工作。

独立练习固定同一桥头、两种一阶法术，结算可按「换序再试」。正式回廊同样从雷电起手，通过正常升级学习冰剑。玩家在正式结算可以选定下局配方，书签跨刷新有效，重新学齐两系后才可一键装配。练习不会写入正式手记。

390×844 云端 Chromium 的两次公网触控都清退了 14 只追兵。冰壳单次最高击中 7 只，战斗软件渲染实测 21.96 帧/秒。霜锁单道最高拦下 5 只，实测 23.87 帧/秒。两条入口均保留游戏原声录像和实际伤害/拦截记录。公网移动 WebKit 在 320×640 和 390×844 下跑通五条路线。正式旧档用经验学冰，结算记下反序，刷新后书签保留。新局重新学冰，装配后首枚冰壳实际打中 6 只。72 项自动测试通过。实体 iPhone 与微信真机尚未测试。

# 凤鸣山门｜项目状态 V1.79

**怪诞小法师 W.10 · 怪潮与法术专修**（2026-12-03）。[正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w10) · [第二关装备练习](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w10&practice=gear) · [原速录像与同机位对照](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w10/)

运行源 `5953b64`。旧版的每局可学数量等于已解锁书页数，两关胜利的存档可以重回第一关学完五系。现在第一关整局最多修两系，冰剑开局首次升级可以选择风、火或冰剑二阶。击败晶冠菇卫后可修三阶。回廊和钟楼分别由唤潮铜铃、双面司钟守护第三个学系与三阶精修。接近指定精英会优先瞄准。永久书页、累计收割解锁的余烬杖与已有装备沿用旧档，玩家自行决定施法顺序及是否重复同系符文。[修习对照](../../wizard-lab/evidence/w10/study.json)

三章增加从一侧分队进场的轻型怪。正面怪群已经贴身或进入首领阶段时，队伍会留出空当。相同五个种子、相同起手与走位策略下，首分钟击杀中位数分别由 44、57、47 提高到 84、102、110。回廊的机关预警现在能看见实际光纹起点的晶镜，蛾后瞄准另有提示。[五种子怪潮记录](../../wizard-lab/evidence/w10/crowds.json)

390×844 正式第一关对照使用同一种子、同一出生点和相同摇杆输入。第 18.10 秒两版都已取得冰剑二阶，旧版场上存活 2 只、累计击杀 13 只，新版存活 18 只、累计击杀 21 只。云端 Chromium 的 17 秒原速录像从冰剑单发录到首次选旋风、组合后施放冰风剑轮。软件渲染战斗画面实测 19.21 帧/秒，含选卡停顿的全片为 15.88 帧/秒。

公网正式第一关用空存档实际击败晶冠菇卫，4 分 55 秒击败花园守卫，换上分岔杖头进入第二关。公网正式第二关另沿用已有首胜存档，用浏览器受控时钟与触控摇杆实走。在 1:23 仍只有雷和冰，1:24 击败唤潮铜铃后升级可选火球或雷电三阶，1:26 已实际施放雷、冰、火三系组合。移动 WebKit 在两种手机画幅完成六条路线，装备试玩前 28 秒的逐秒屏内活怪从平均 4.21 只升到 12.04 只，峰值从 7 只升到 19 只。59 项自动测试通过。未测试实体 iPhone 或微信真机。[整屏对照与实测](../../wizard-lab/evidence/w10/)

# 凤鸣山门｜项目状态 V1.78

**怪诞小法师 W.09 · 杖头与诱饵**（2026-12-03）。[直接试装备](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w09&practice=gear) · [正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w09) · [14 秒触控录像与实测记录](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w09/)

运行源 `8d46d3c`。第一关首胜除雷电书页外，还开放出发前可选的分岔杖头、每局补满一枚的发条蛙。旧版正式胜利收据同样有效。装备只改变打法，人物仍可自由组合已有法术。独立装备练习默认使用分岔杖头，每次两路各三只普通怪从同一位置出场。可在结算后换装重试，练习不改写正式进度。

第一发普通雷链在一侧连续击中三只，每次实际伤害 2.30；分岔从同一次施法起点打向两侧，分别再跳一次，四只怪各受 1.955。密集单群中，原装可连续命中三个目标，分岔只走一条短链。锡青蛙向法师面前落地，每个方向都检查水闸阻挡；五秒内吸引 5.5 米内能接近它的普通怪。精英、首领及其特殊攻击继续锁定玩家。两类装备与触控、真实伤害、冻结、镜像和已有正式章节共用原战斗规则。[装备规划](../../wizard-lab/DEVELOPMENT_PLAN.md#装备与道具候选)

公网正式冒险从空存档击败花园守卫，游戏内用时 4 分 34 秒。首胜结算页换上分岔杖头，直接进入第二关便打出分岔雷，刷新后仍记得所选杖头。这次通关使用浏览器测试时钟。另用原速触控录下 14 秒装备练习，先后有 10 只普通怪改追发条蛙。390×844 云端 Chromium 软件渲染实测 24.19 帧/秒，录像保留游戏原声。公开试玩加载的 49 个文件与运行源一致。52 项自动测试通过，Linux WebKit 在 390×844 与 320×640 两种手机画幅通过触控及存档验证。尚未测试实体 iPhone 或微信真机。[截图、实录和详细记录](../../wizard-lab/evidence/w09/)

# 凤鸣山门｜项目状态 V1.77

**怪诞小法师 W.08.1 · 琉璃回廊重制**（2026-12-02）。[第二关完整试玩](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w081&practice=2) · [直接挑战镜翅蛾后](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w081&practice=queen) · [继续正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w081) · [同机位对照与触控录像](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w081/)

战斗与关卡运行源 `ff4d662`，`5e89f97` 补齐了正常镜头边缘可见的蓄水池、岸线与近处路面。旧回廊保留了温室、花坛和十字路，普通怪与守卫使用了温室的身体。对照图中同一出生点能看见这几处重复。新回廊换成有扇形彩窗的水闸，两道水渠从桥下通过，侧廊有分水闸、支渠和水轮。碎镜飞蛾、铜螯爬虫、唤潮铜铃、棱角晶羊和镜翅蛾后均有独立的战斗网格。正式章节沿用已有解锁记录。[美术资源](../../wizard-lab/atelier/SOURCES.md)

第一关花园守卫于 4:15 起出场，生命 100；第二关蛾后于 6:30 起出场，生命 115。新版从第 11 秒开始教玩家横移避开折光。第一波飞蛾的移速比同类基础值高 4%；75 秒起，飞蛾提高到 18%，爬虫多 1 点生命与接触伤害。蛾后会退开保持射程；生命降到三分之二后使用交叉光轨。独立首领练习从 00:00 开始，使用雷电三阶、冰剑二阶，战斗对象是满血蛾后和她召出的残影。

同五个种子、相同避敌和选升级策略，各关采用正常起手。只处理小怪而忽略光轨时，新二关累计受伤中位数为 101；看预警躲线后为 21，旧二关为 24，第一关为 4。单独练习同一配装的固定步长模拟中，站桩 38.22 秒阵亡，主动躲线 40.42 秒满血取胜。这些是战斗模拟数据。[难度、触控与运行记录](../../wizard-lab/evidence/w081/checks.json)

公网完整第二关实测中，第一次 6:08 倒下，重开后 7:01.60 击败蛾后，余 47 生命、击杀 329、首领实扣 115。此项使用原生触控并推进浏览器测试时钟；录像另用原速触控。Linux WebKit 26.5 从两类旧存档分别进入后续正式关卡，两种二关练习均未改写进度。41 项自动测试通过。终稿首领录像为云端 390×844 Chromium、游戏原声与连续原速 14 秒，软件渲染实测每秒提交 20.48 帧。未测实体 iPhone 或微信真机。

装备规划增加可选杖头、走位类奇物和单次消耗品。接下来的两个候选是分岔杖头与发条诱饵。[装备与道具候选](../../wizard-lab/DEVELOPMENT_PLAN.md#装备与道具候选)

# 凤鸣山门｜项目状态 V1.76

**怪诞小法师 W.08 · 倒影钟楼**（2026-12-02）。[直接试玩第三关](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w08&practice=3) · [正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w08) · [原速触控录像与通关记录](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w08/)。

W.07 的第二关胜利记录会直接开放第三关。霜镜杖以冰剑、镜像两枚一阶法术开局。三次不同分身实际打中敌人即可完成「分身三响」实验。开场的试钟让玩家先学会在预警后避开扩张的声环。3:00 起双面司钟参战，击败后从两件本局遗物中选择。回声棱镜提高分身复放伤害 35%。护心钟摆由分身命中充能，可挡一次实际伤害，破盾十秒后再次命中能补盾。取得遗物后，8:10 起失拍钟王登场，其两道钟波相隔 1.15 秒。正式首胜将钟楼印记写入手记，独立试玩不写进度。

运行源 `294bc6f`，`73f7012` 加深了护盾外沿，使浅色时盘地面上也能看清法师周身的护罩。钟楼模型、庭院地纹、首领外观、钟声和印记均为本项目制作。[美术与素材记录](../../wizard-lab/atelier/SOURCES.md)

正式转场已走通。从旧版真实首关存档打完第二关，点「带镜像进倒影钟楼」可直接入场。另一次正式冒险沿用旧版两关胜利记录，选回声棱镜后同阶分身单次伤害从 0.91008 升至 1.228608，8 分 30 秒击败钟王，刷新后印记仍在。公网独立试玩选护心钟摆，8 分 33 秒左右通关，击杀 460 个敌人。钟王的一道声环被盾挡掉 11 点，后续无盾时声环实际扣了 11 点；独立试玩的正式存档内容始终一致。

36 项自动测试通过。390×844 云端 Chromium 的两段 14 秒触控原速录像含游戏原声，SwiftShader 软件绘制提交速率分别为开场 18.50 帧/秒、钟王 17.95 帧/秒。公网 Linux WebKit 26.5 通过 390×844 和 320×640 的触控入场与练习隔离检查；尚无实体 iPhone 或微信真机测试。

# 凤鸣山门｜项目状态 V1.75

**怪诞小法师 W.07.1 · 风系换序**（2026-12-02）。[同场试玩雷云与雷枪](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w071&practice=wind&pair=lightning) · [正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w071) · [原速录像与命中记录](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w071/)。

运行源 `82f8b4d`。旧版风雷和雷风曾共用追敌龙卷。现在风接雷会把雷云留在原地，对云下敌人周期放电；雷接风会在出手时锁定方向，沿直线最多贯穿四个目标（一阶）。风接冰向前扫出冻人的横刃，冰接风的剑轮跟随法师。风接火打出会灼伤追兵的贴地火带，火接风继续使用追敌的火龙卷。镜像从分身所在地复放同一形态。法术台显示对应的命中伤害与间隔。

独立练习支持同场换序、切换元素、自由编排，所有法术保持一阶。正式冒险仍按 W.07 书页与本局经验逐步开放。Linux WebKit 公网正式入口已自然学风，同一敌人先后受到绕身剑轮和横霜风刃的 1.08、1.8 点伤害，换序实验与存档均通过。公网 390×844 Chromium 录到同局从雷云换到雷枪。14 秒原速录像中 SwiftShader 软件渲染实测每秒提交 19.36 帧。29 项自动测试通过，尚无 iPhone 或微信真机成绩。

# 凤鸣山门｜项目状态 V1.74

**怪诞小法师 W.07 · 两章冒险**（2026-12-02）。[正式冒险](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w07) · [直接试玩第二关](https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w07&practice=2) · [手机实录与实测记录](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w07/)。

新存档在万色温室从冰、风、火开始，花园守卫掉落雷电书页。点「带雷电进第二关」便能用雷纹杖进入琉璃回廊。回廊沿用温室地形，加入琉璃穹顶、铜线圈和分岔导线。两路小怪汇入通道，铜铃孢母召唤援兵，琉璃角兽先标出冲锋路线，再沿路线突进。6:30 出现的镜叶园主会在生命降至约三分之二、三分之一时长出能击中的分株。正式回廊首胜解锁镜像，可直接用「雷电＋镜像」重玩。

温室的换序实验需要将冰、风交换主体并各施放一次。回廊的三连实验按同一道雷链实际扣血的不同敌人计数。达成的实验在结算后存入当前浏览器。独立第二关试玩不写入正式章节或手记。旧余烬杖和研究手记可沿用；旧试炼记录无法区分正式和专项试玩，W.07 从首次章节胜利起记录书页。W.06.2 [镜像升阶入口](https://wanxiang-cloud-tour.pages.dev/wizard-lab/garden-trial.html?v=w062&route=mirror)仍可打开。

W.07 运行代码 `8af6d65`，`bcc7edd` 补充角兽冲锋致败时的结算文字。公网 390×844 Chromium 中，同一雷链在 6.73、6.82、6.90 秒击中三个不同目标。另一次公网原速纯雷试玩在 7:01.74 击败园主，共击杀 298。正式进度另行验证，从实际首关胜利的浏览器存档进入回廊，原速 7:00.99 通关，直接重玩出现一位雷电分身，刷新后两张书页和三连记录仍在。

21 项自动测试通过。14 秒公网冲锋录像的活动窗口实测 SwiftShader 软件绘制提交 17.06 次/秒。Linux WebKit 26.5 已过正式和独立试玩的入场、实战与重开检查。未做 iPhone 或微信真机测试。

# 凤鸣山门｜项目状态 V1.73

**怪诞小法师 W.06.2 · 镜像升阶与法术成长**（2026-12-02）。[镜像二阶试玩](https://wanxiang-cloud-tour.pages.dev/wizard-lab/garden-trial.html?v=w062&route=mirror) · [普通随机试炼](https://wanxiang-cloud-tour.pages.dev/wizard-lab/garden-trial.html?v=w062) · [14 秒实录与验证记录](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w062/)。

运行源 `ff45627`。只装一枚镜像时，一阶召出一位，继承 40% 伤害。二阶召出青、紫两位，各继承 26%，三阶各继承 32%。若另占一槽装备第二枚，二阶每位继承 52%，三阶每位继承 64%。分身跟随每次施法短暂现身，分别在 0.35 秒和 0.65 秒复放。镜像试玩的首次霜尖杖开局固定种子，经验和选牌走正常流程。

前三门含起手法术，学习时间照旧。第四门在击败晶冠菇卫或坚持到 2 分 35 秒后进入候选，第五门在 3 分 45 秒后进入候选。八组同种子配对模拟优先选学新法术，最快学齐时间从 1 分 50 秒延至 3 分 52 秒，两组用四门通关。普通随机局在 390×844 云端 Chromium 中经九次升级，2:02 选到第四门，3:45 选到第五门，4:26.82 击败首领。该随机整局取自 `410033f`。最终版本修复了暂停后主动收杖时定格的分身。

公网最终版本在云端 Chromium 通过触控领取一阶、升二阶、确认同一枚镜像召出两位并分别命中、收杖清场和随机重开。27 项游戏资源与仓库一致。14 秒原速实录来自该次公网对局。二阶战斗的 4.13 秒窗口实测软件 WebGL 提交 20.81 帧/秒。Linux WebKit 26.5 已从公网普通入口进入战斗、操作暂停和结算。本轮未做 iPhone 或微信真机测试。

# 凤鸣山门｜项目状态 V1.72

**怪诞小法师 W.06.1 · 战斗数值**（2026-12-02）。[当前花园试炼](https://wanxiang-cloud-tour.pages.dev/wizard-lab/garden-trial.html?v=w061) · [实战整屏与验证记录](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w061/) · [W.05.7 全法术试验场](https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden.html?v=w057&spell=firewindmirror)。

运行源 `d4ddf7c`。法术台按实际主体显示轨迹、单次接触伤害、施法间隔和镜像继承比例。战斗飘字来自实际扣血事件。第二波用一个原有刷怪名额生成精英「晶冠菇卫」，头顶显示实际生命（上限 24）；终局「花园守卫」有固定首领血条（上限 100）。击败精英后继续探索，击败最终守卫才结算胜利。

390×844 云端 Chromium 触控整局在 4 分 23 秒通关；实测普通命中、多击合计、精英与首领的血量更新。整局后修正了精英靠近屏幕边缘时的标签定位，另用 Chromium 和 WebKit 在 320 与 390 CSS 像素宽下测量实际边界。Linux WebKit 26.5 另测实际命中、暂停与主动结算。本轮未进行实体 iPhone 或微信真机测试。

# 凤鸣山门｜项目状态 V1.71

**怪诞小法师 W.06 · 花园试炼，阶段一**（2026-12-02）。[阶段试玩](https://wanxiang-cloud-tour.pages.dev/wizard-lab/garden-trial.html?v=w06) · [W.05.7 全法术试验场](https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden.html?v=w057&spell=firewindmirror) · [31 秒触控实录与数据](https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w06/) · [四阶段整体规划](../../wizard-lab/DEVELOPMENT_PLAN.md)。

成长入口从一道冰剑开始。击杀得经验，升级可在学习、精修和本局能力中选择；学习后的法术由玩家自行排列。镜像初阶继承 40% 伤害，三阶继承 64%。每多连一个符文，基础施法间隔增加 0.30 秒。第 4 分 15 秒守卫现身。战胜、倒下、主动收杖分别结算；累计实际击杀 12 只解锁火球起手。手记保存在当前浏览器，按实际释放过的组合登记。

规划提交 `1bd9d8b`，运行源 `fa68560`。390×844 云端 Chromium 触控走通升级、配置生效、命中、结算、刷新和换杖重开。另一次原速触控整局从单冰剑起步，以火风复咒在 4 分 21.8 秒击败守卫，结果 10 级、219 击杀、剩余生命 48。公网 URL 首次进入、组合命中、结算和再开通过，实际加载 24 项运行资源符合本轮源码。Linux WebKit 26.5 已测进入战斗、暂停与结算。五局独立战斗模拟包含四种走位通关和一次站桩失利。本阶段未进行 iPhone 或微信真机测试。凤鸣山门正式入口沿用 H.29。

# 凤鸣山门｜项目状态 V1.70

怪诞小法师W.05.7（2026-12-02）：分身复咒试玩 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden.html?v=w057&spell=firemirror ，火风复咒 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden.html?v=w057&spell=firewindmirror ，双分身 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden.html?v=w057&spell=doublemirror ，W.05.6固定对照 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden-w056.html?v=w056&spell=firewind 。原山门正式入口、森林、旧装备及旧对照保持。

镜像改为最多两位青／粉透明小法师，在本体释放后0.35／0.65秒实际复放元素法术；单独用为聚焦魔力弹，取消旧同时增弹，伤害带独立分身来源。首个非镜像元素决定实际法术；换配、死亡、胜利和重开清除待施放分身，不递归复制。左右阵位保留真实合法坐标，角色仍0.8；分身共用原模型／纹理、两部分合并网格，最多4次分身绘制，无新纹理或阴影通道。

最终运行源 `b7b3d2b`。两个实际触控20秒窗：火＋镜像／火风＋镜像，分身实际施放 20／20 次、实际命中 32／48 次；分身伤害 47.782／61.424，结束HP 80／80。21项实际加载响应字节／SHA一致，测试前后源码相同，无脚本／console／请求／上下文错误；最多2分身、4次分身绘制，原风火批次无预算溢出丢弃。真实触控覆盖组合冻结、换配清理、暂停恢复与重开。

云端Linux／Chromium156／SwiftShader软件WebGL2，390×844 CSS／DPR.75／内部292×633／MSAA4；实测 27.70／25.00 次绘制提交每秒，P95 83.3／83.4ms。这是软件环境提交率，非GPU呈现、影片编码或iPhone帧率；本轮无iPhone／微信真机成绩。

两段15.00／14.96秒、原速连续静音实录，390×844／H264／25fps编码，无变速、插帧、拼接或后补分身与特效；游戏音效保留。选帧取自原片，双分身单独整屏来自最终短测。数据20秒窗口与交付约15秒影片分列。

独立CPU检查覆盖实际延迟伤害、无递归、配置／结束清理、区域预算与左右阵位；7组不含镜像配置逐tick旧字段对照保持，155仅编译检查。最终只改阵位的源码证明与1200个位置／朝向样本单列；Mock纹理／缓冲检查不作为GPU或真机成绩。首个原生预检因工具沿用旧音频基线在开浏览器前停止，更新测试范围后重测；第一轮手机ART后将随朝向变化的分身位置改成左右阵位。原报告状态与阶段保留，不把工具断言问题当作游戏故障或改写为通过。

实录与数据 https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w057/ 。以下V1.69历史保留。

# 凤鸣山门｜项目状态 V1.69

怪诞小法师W.05.6（2026-12-02）：当前试玩 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden.html?v=w056&spell=firewind 。按用户要求，主角本体、法杖和书统一缩小20%，鞋底落点与两个接触影同步；相机、地图、移动速度、碰撞、伤害与W.05.5风卷火焰保持。原山门正式入口与历史对照不改。

390×844云端Chromium原生触控短测通过：向下／向右移动、实际风火命中、组合界面开关、重开后scale0.8；20实际响应字节匹配，18项运行文件逐字保持，0脚本／console／请求／上下文错误。此次仅尺寸验证，未新增帧率或真机成绩。整屏与原始记录 https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w056/ 。以下V1.68历史保留。

# 凤鸣山门｜项目状态 V1.68

怪诞小法师W.05.5（2026-12-02）：风卷火焰试玩 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden.html?v=w055&spell=firewind ，反向组合 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden.html?v=w055&spell=windfire ，W.05.4固定对照 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden-w054.html?v=w054&spell=fire 。两个新链接仅预选已拥有的组合；无参数仍默认冰剑。原山门正式入口、森林与旧进度保持。

风火组合从直立火簇改为实际三维曲带上的三股错峰升焰，火头被旋风卷起、焰尾在后下方，白风线与余烬提示流动。复用两张原图集和既有单火批次，无新纹理或渲染通道；原0.88火尺寸、纯风、电弧、11玩法／世界／输入／模型固定模块与63份旧归档资源核对保持。伤害、区域、首槽节奏和自由组合规则不变。

运行源 `7d4a219`。两种顺序各做20秒实际触控走位：火→风 / 风→火分别 21 / 16 次施放、53 / 57 次法术命中、156 / 122 次区域脉冲，结束HP 80 / 80。20项实际加载响应字节与SHA匹配，源码测试前后相同；无脚本错误、console错误、请求失败或WebGL上下文丢失，风火批次无溢出丢弃。测试包括组合界面暂停、换序、重开与暂停恢复；没有重跑整局或155条配置。

测试环境为云端Linux / Chromium156 / SwiftShader软件WebGL2，390×844 CSS、DPR .75、内部292×633、MSAA4。两窗口实测绘制提交率 24.32 / 25.49 次/秒，P95帧间隔 83.4 / 83.3ms；这是软件环境提交率，不是GPU呈现或iPhone帧率，本轮未做iPhone／微信真机测试。

两段15.00 / 14.96秒原速连续实录为390×844、H264、25fps编码、静音；无变速、插帧、拼接或后补特效，游戏音效保留。数据20秒窗口与交付15秒片段分别记录。连续原帧和选帧来源见 selected-frames.json；CPU/mock几何检查与原生浏览器栅格、实测帧率分开。

实录与测试数据 https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w055/ 。以下V1.67及历史保留。

# 凤鸣山门｜项目状态 V1.67

怪诞小法师W.05.4（2026-12-02）：当前风试玩 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden.html?v=w054&spell=wind ，火球试玩 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden.html?v=w054&spell=fire ，W.05.3固定对照 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden-w053.html?v=w053&spell=fire 。两个新链接仅预选已拥有法术，不带参数仍默认冰剑；原山门正式入口、森林、旧装备进度与更早对照保持。

用户要求火稍小、风参考浅白环绕形态。火焰按原锚点绘制尺寸0.88，原827272B精绘PNG／UV／尖端保持，伤害半径、目标、速度、寿命不改。新增1305829B风图集，真实3D低断环／细螺旋、偏后S柱与少量风丝，中心不铺圆盘；象牙白主体与冷色细边分清。导入先在派生Canvas烘alpha再生成mipmap、后过滤线性增益2.8，主条带补程序白芯，原PNG不改。11固定模块、原8687B电弧与49旧归档保持。

运行源3a5ed61，20实际响应字节／SHA、测试前后源码相同，0script／console／failedrequest／contextloss，风火批次0溢出丢弃。最终两个原生触控20秒窗口纯风／火风：98／49法术命中，122／156区域脉冲，火风46爆破，HP80／80。23.470／24.901次绘制提交每秒，P95 83.4／83.4ms；云端Chromium156／SwiftShader软件WebGL2，390×844 CSS／DPR.75／292×633／MSAA4，模拟原速，非GPU呈现／25编码FPS／iPhone帧率，不宣称稳定30／60，本轮无真机结果。

两原速连续静音影片15.00／15.00秒、390×844／25编码FPS，无变速插帧拼接后补，游戏有音效；峰值1.00／1.00秒，附加穿行原帧3.00秒。最终同源风PNG故障→原按钮真实触控重载、实际字节/Canvas导入恢复与wind预选保留通过。四个短预检阶段状态原文分列，最终小材质检查与之前相同导入/几何CPU证明分清，未重跑全方向／全UI／整局／155；CPU/mock不冒充栅格或帧率。试玩实录与数据 https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w054/ ，详细范围见wizard-lab/atelier/README.md。以下V1.66及历史保留，同路径旧参数跟随当前版，固定旧版请用独立对照。

# 凤鸣山门｜项目状态 V1.66

怪诞小法师W.05.3（2026-12-02）：当前火球验收入口 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden.html?v=w053&spell=fire ，W.05.2固定对照 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden-w052.html?v=w052 。新链接只预选已拥有火球，不带spell参数仍默认冰剑。原山门正式入口、森林、W.05／W.05.1和旧装备进度保持。

用户认为W.05.2火粗糙，提供深红／橙金／卷尖留白的装饰火焰参考。本轮生成并实际加载原创4格透明图集（827272B、RGBA1254²，来源及SHA见atelier/SOURCES.md），用固定32768顶点／256请求单动态卡片批次替换噪声火体。两种立焰、飞行焰尾和贴地流焰按实际3D技能位置分层轻微弯曲／深度测试，不贴整屏背景；11玩法／世界／音频／模型／输入固定模块、原电弧8687B函数及36旧归档文件保持。

运行源eaaed7e，19实际响应字节／SHA匹配、源前后相同、0script／console／failedrequest／contextloss。最终两独立20秒原生触控纯火／火风：21／49法术命中、21／46爆破，HP76／80，火批次0溢出／丢弃。23.089／25.494次绘制提交每秒、P95 83.4／83.3ms，模拟原速；云端Chromium156／SwiftShader软件WebGL2、390×844 CSS／DPR.75／292×633／MSAA4，非GPU呈现／25编码FPS／实体iPhone帧率，不宣称稳定30／60。本轮无iPhone／微信真机结果。

两影片14.96／14.96秒、390×844／25编码FPS、连续原速静音，无变速插帧拼接后补，游戏内有音效。图集与模型共同等待；独立故障注入PNG失败后原按钮触控重试、实际PNG恢复与预选保留通过。首次服务未启动与录制ffmpeg环境缺变量的失败原文另列，修环境未改源码；故意故障与正常0错误不同阶段。未重跑四方向／全UI／整局／155，CPU3族3秒mock图集检查不冒充栅格。实录／整屏／数据 https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w053/ ，详见wizard-lab/atelier/README.md。以下V1.65与历史保留，同路径旧参数跟随新版；固定旧版请用独立对照。

# 凤鸣山门｜项目状态 V1.65

怪诞小法师W.05.2（2026-12-01）：最新可操作试玩 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden.html?v=w052 ，W.05.1固定对照 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden-w051.html?v=w051 。用户指定火焰形态参考，本轮只升级火球／爆燃／火龙卷的实时表现；原山门正式入口、森林、已有装备进度、W.05与W.04对照保持。

原创卷焰网格＋128²程序噪声，用上卷热区形成亮黄火丝、橙红火身、碎边流火、余烬与短暗烟。固定32,768顶点／256请求单火批次，与原16实例池＋单电弧批次并用，不加bloom。火球前沿、实际fireBurst与移动tornado仍来自原模拟；余焰不加持续伤害。11项固定模块、原电弧8687B函数、24项旧版归档保持；本轮未调用Runway或取用参考图中的商店素材。

最终源65f6154，18实际响应字节／SHA匹配、源码前后一致，0script／console／failedrequest／contextloss。最终两个独立原生触控20秒窗纯火／火风：21／47法术命中、21／43爆破，纯火球HP80→76实际受伤4点、火风HP80未受伤／火焰0溢出丢弃。25.622／25.001次绘制提交每秒，P95 83.3／83.4ms；云端Chromium156／SwiftShader软件WebGL2、390×844 CSS／DPR.75／292×633／MSAA4，模拟原速。不是GPU呈现率、25编码FPS或实体iPhone／微信真机结果，未达稳定30／60宣称，本轮无真机成绩。

影片15.00／15.00秒、390×844／25编码FPS、连续原速静音、无变速插帧拼接或后补火焰，游戏内仍有音效；选帧与数据 https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w052/ 。首次600b365功能通过但美术返修，8701bf8填厚后再做材质差异；最终两新窗口独立记录，四方向和独立暂停等同UI旧探针明确沿用600b，未重跑全局或155。CPU前同几何五族10秒及最终材质两族3秒检查范围分列，不冒充栅格。详细来源、实际范围见wizard-lab/atelier/README.md。以下V1.64及历史保持；旧同路径版本参数现随当前入口更新，固定W.05.1请用独立对照。

# 凤鸣山门｜项目状态 V1.64

怪诞小法师W.05.1（2026-12-01）：最新可操作试玩 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden.html?v=w051 ，新增W.05独立对照 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden-w05.html?v=w05 。原山门正式入口、森林、W.04与旧装备进度保持。用户本轮指定自然分叉雷电参考，并要求“编排”入口改名“魔法组合”。

已实现白亮芯、青蓝／橙金辉光、不规则粗细主干、细分叉／二级叉、短抖动与地面散电。单个有界动态带状批次最多36,864顶点／256请求，主干优先，不加全屏bloom；与原16特效池并用。雷电放首槽为青蓝长放电，接火球为橙金并触发既有爆破。8项模拟／规则／世界等模块与人物／输入保持；真实链命中与1.9米次跳邻距不变，装饰无额外伤害。整树／场景与其它技能不另扩范围。

最终源ab9b37a（初始UI／电弧候选6d44f23）；18实际运行响应字节／SHA匹配冻结清单，测试前后源码相同，0脚本／console／请求失败／上下文丢失。最终两个正常菜单重开独立原生触控20秒窗：纯雷19施放／35链命中，雷→火19施放／23链命中／23爆破；均HP80未受伤。公开HTTPS另实际进入、点“魔法组合”、纯雷及雷→火自动命中、编辑和暂停恢复通过，18响应匹配。前阶段完整UI／冰雷范围与原始两次failed另存，不冒称最终全量或整局重跑。

云端Chromium156／SwiftShader软件WebGL2，390×844 CSS／DPR.75／292×633／MSAA4：22.288／24.592次绘制提交每秒，P95均83.4ms，模拟原速。尚未稳定30／60；不是GPU呈现、25编码FPS或实体iPhone／微信真机帧率。本轮无iPhone／微信真机结果。影片15.00／14.96秒、原速连续静音；画面电弧实时生成，未加速、插帧或后补，游戏内保留音效。整屏选帧及原始记录 https://wanxiang-cloud-tour.pages.dev/wizard-lab/evidence/w051/ ，详细范围见wizard-lab/atelier/README.md。无需新素材或Runway，本轮未调用。以下V1.63及历史保持；旧?v=w05同路径现跟随当前版，固定旧版请用独立对照入口。

# 凤鸣山门｜项目状态 V1.63

怪诞小法师W.05（2026-12-01）：最新独立试玩 https://wanxiang-cloud-tour.pages.dev/wizard-lab/spell-garden.html?v=w05 ，旧W.04 https://wanxiang-cloud-tour.pages.dev/wizard-lab/play.html?v=w04 保持。用户认可法术概念图并要求多彩场景／多色多形态法术，本轮落地自由编排与可探索彩色花园，原山门／森林／角色预览与旧装备进度不变。

五种基础法术初始全开放：冰剑、火球、雷电、旋风、镜像，支持点选／真拖放1–3节点、重复／换位／换主／删除／拆分和应用；首槽决定主体，后续通用叠加，155合法链不等于155独特技能。自动持续施放当前配置，重配清旧施法实体与队列，保留HP／时间／敌状态，有恢复间隔；无旧6秒二选一路由。实体剑具备刃脊／剑格／握柄；冰风是真r2.4剑轮、其余带风为真移动龙卷，火冰龙卷分层实体剑高约3.8m；5种色主题清楚。五主体命中、冻结、逐跳雷、爆破、区域脉冲与复制由同一模拟负责。

36×48米世界、四连通色区、8共享布景碰撞；相机固定角度随人物平移；原创实时3D场景26,756tri／14整场静态批次，另空间裁剪；16固定VFX池。源b866e96，18运行文件实际响应字节／SHA匹配、source前后相同、0script／console／failedrequest／contextloss。真实原生触控完整编辑流程通过，走至x7.0654跨旧边界并进入青晶区，相机随动／DOWN有效；冰、火、镜三主及风雷连接实际持续命中，同局多次重组后最后用冰火雷于整局70.0403秒真击败45HP守卫，HP56／106击杀。不是五主全原生通关。公开HTTPS另实测开始、移动相机、配置冰风雷自动命中、换主成风雷冰自动施放、暂停恢复，18响应匹配；非公开完整通关。

两20秒密集窗21.1185／21.9374次绘制提交每秒、P95100ms、41–45调用／35.7–43.3ktri，模拟原速；云端Chromium156／SwiftShader软件WebGL2，390×844 CSS／DPR.75／292×633／MSAA4，尚未稳定30／60，不是GPU呈现率／视频FPS／实体iPhone或微信真机结果。两影片各15.000秒／25编码FPS／连续原速静音；游戏有音效，本轮未采同步音轨。图为真实影片选帧，不作精确伤害同步证明。

独立CPU原候选11组含155合法与真实首击、正常自动3胜1败等；夹具首次缺邻居失败／单项补测保留。最终剑轮半径只另做4项差异测试，未把旧全量冒称最终全重跑；绘制原155链与最终7族体积检查、音频10调度mock、场景CPU几何各自披露边界。详见wizard-lab/evidence/w05/与atelier/README.md。概念图为设计参考，不是实机背景；本轮未调用Runway。以下V1.62与历史保持。

# 凤鸣山门｜项目状态 V1.62

怪诞小法师W.04（2026-12-01）：最新试玩 https://wanxiang-cloud-tour.pages.dev/wizard-lab/play.html?v=w04 ，独立W.03对照 https://wanxiang-cloud-tour.pages.dev/wizard-lab/play-w03.html?v=w03 。旧play.html?v=w03会进入冻结对照。原角色预览、森林、山门及本机装备／关卡存档保持。

针对地图小、角色大和魔法不醒目：可走边界7.1×9.7→10.8×18.4米，矩形面积2.885倍（未扣相同两个陶盆）；固定角度正交视野18.5→27、最小宽8.55→12.5，主角同画幅占屏约七成，原模型／骨架／动作／武器接口不变。更长草坪曲路、外圈低墙与后移温室10094三角形／4静态批次。角色速度2.1／自动索敌6.8／弹速12适配新空间；小怪3.8–5.5米、守卫5–6米合法生长入场，保留24上限、冻结／伤害／胜负与原陶盆碰撞。基础冰钉蓄光尾迹冰花；冰雷粗蓝紫白芯分叉弧、0.78秒余迹；冰火压缩核、真实R2双色环及成簇冷雾，使用12固定实例池、不加bloom，实际绘制调用另按renderer统计。

运行源0f77038。真实原生触控走至x4.12986／y2.3（超旧边界，脚点+128.85px），DOWN+7.10px；冰雷65.3477秒／HP36／94击杀／17次组合／81链命中，守卫扣完45生命后胜利。正常重开冰火35.0322秒连续实玩／HP64／45击杀／8爆发／38命中，该次未继续测火通关。16响应SHA匹配、source before/after相同、0错误／失败请求／contextloss；旧W02113＋forest45＋W03归档16共74文件字节保持。独立CPU17项、正常API双路线三seed6/6胜，合成夹具明确标注，不冒称浏览器或真机。

云端Chromium156／SwiftShader软件WebGL2，390×844 CSS／DPR0.75／292×633／MSAA4；两20秒密集窗23.1510／25.3222次绘制提交每秒，P95均83.4ms，敌人15–23／5–23，模拟原速。未达稳定30/60，不是GPU呈现率、视频FPS或iPhone／微信真机结果。公开新版另实际进入／偏心下拖／选择冰火／一次爆破命中6目标／暂停恢复通过、16响应匹配，公开W03独立及旧链接转向均可进入开始。两个影片各14.96秒／25编码FPS／连续原速静音，游戏音效仍保留，本轮无同步录音。成片峰值为实际画面选帧，不作精确事件同步证明。

录像、整屏与精简数据见wizard-lab/evidence/w04/；玩法与资产来源见wizard-lab/battle/README.md与SOURCES.md。本轮未调用Runway，继续保留GitHub工程API接入偏好。以下V1.61及历史记录保持。

# 凤鸣山门｜项目状态 V1.61

怪诞小法师W.03（2026-12-01）：当前新样关 https://wanxiang-cloud-tour.pages.dev/wizard-lab/play.html?v=w03 ，W.02.1预览 https://wanxiang-cloud-tour.pages.dev/wizard-lab/?v=w021 及原森林／山门正式入口保留。本轮已把角色预览推进为可操纵的一屏法术战斗：白天歪温室花园、固定斜俯视、自动冰钉、持续小怪、第6秒冻结选择冰雷或冰火、44秒温室守卫。正常重开可尝试另一组合；必须真实扣完守卫45生命才胜利，时间不自动判胜。原装备与关卡存档不接入也不改写。

沿用W.02角色与22关节动作、W.02.1相对落指点触控；战斗专用LOD13775三角形／18mesh／361348B、单共享材质嵌入色板，原角色文件保持。原创3D温室、药瓶架、盆栽与低对比石路8704三角形／4个静态批次；接触影与固定光向。冻结、雷链逐跳、蒸汽鼓胀与范围伤害、受击、死亡和守卫锁定预警共用实际模拟事件；8声部原创WebAudio音效。资源来源见wizard-lab/battle/SOURCES.md；本轮未调用Runway，后续如需继续遵循GitHub工程API路径。

运行源cf5a1c77cc4d907baaf217e1ed773ff212f67886，16项运行资源冻结。真实原生触控本地两路线通关：冰雷67.2466模拟秒／112击杀／HP32，正常重开后冰火64.0478秒／106击杀／HP28，各实际扣完守卫45生命且出现死亡事件；各5次预警与冲击，左指保持时右指施法16／15次。选择／暂停／结算冻结和重开归零通过，0脚本错误／请求失败／context loss。首次两次操作失败原记录保留；改进QA触控助手延迟后通关，玩法与伤害未调弱。CPU规则17项与音频调度mock11项分别通过，不冒充真机或声学结果。

云端Chromium156／SwiftShader软件WebGL2，390×844 CSS／DPR0.75／292×633／MSAA4；两段20秒密集战斗提交率26.5509／27.0009 FPS，P95均83.3ms，活动敌人9–17／8–18。模拟原速；不是GPU呈现率、视频编码FPS、iPhone或微信真机结果，不宣称稳定30／60FPS。公开HTTPS入口另行真实进入、偏心向下走位、选冰火、一次爆破命中5个目标、暂停恢复通过，16运行响应SHA匹配；完整通关和性能来自本地相同冻结源码。首次公开助手遗漏Cloudflare301响应而failed，修采集后复测通过，原记录保留。

15秒首次组合、冰雷／冰火各20秒录像为390×844、25编码FPS、独立连续原速片段，无插帧／变速／拼接。实际主混音录制有云端时钟缺口，未验证可靠同步，交付片明确静音，游戏内音效仍启用。原预览13项与森林45项运行字节保持。录像、整屏、失败原记录及校准边界见wizard-lab/evidence/w03/，玩法复现见wizard-lab/battle/README.md。以下V1.60及更早历史保持。

# 凤鸣山门｜项目状态 V1.60

怪诞小法师W.02.1（2026-12-01）：修复摇杆偏心起触后向下拖却向上走的问题。当前入口 https://wanxiang-cloud-tour.pages.dev/wizard-lab/?v=w021 ，旧?v=w02同样更新；原控制对照?v=w02-original，W01保留。相对本次落指点计算方向，复用森林版原生touch/window跟踪与pointer fallback；常规触控区115→176px（短屏156/144）并上移，安全区与visualViewport适配，按钮右置且最小44高；手动接管退出自动walk，松手待机，地台边缘按实际位移停步/提示。模型、动作、镜头和渲染参数不变，仍是角色动作预览。

运行源533b804。公网原生触控11/11通过（八向/偏心下拖/双指/布局），旧w02别名已更新，两旧版触控与archive SHA通过；9实际响应及9运行+4对照资源完整GET字节/SHA匹配，0错误/失败，source冻结/forest45不变。三种本地布局及圈外/松手/取消/手动接管/鼠标/边缘返回覆盖；首轮37/38的唯一双指失败为QA部分松指语义错误，保留failed原记录，修helper后单例及公网同例通过，composite引用两份而非改写首轮。root再次公开复开偏心DOWN/施法/暂停通过，9资源/0错误。云端模拟，非iPhone/微信真机；34px安全区是测试CSS注入，无新FPS实测。截图、原始事件和完整边界在wizard-lab/evidence/w021/。

Runway沿用GitHub工程API接入偏好，本轮为输入修复无需生成。原forest45项、装备与关卡存档、山门正式入口保持。以下V1.59及历史记录保留。

# 凤鸣山门｜项目状态 V1.59

怪诞小法师W.02（2026-12-01）：当前角色预览 https://wanxiang-cloud-tour.pages.dev/wizard-lab/?v=w02 ，保留可独立操作W.01对照 https://wanxiang-cloud-tour.pages.dev/wizard-lab/?v=w01 。本轮按用户反馈只打磨已认可怪诞角色的轮廓与边缘：帽钩/卷鞋/袖管平滑曲线、帽檐圆唇/衣摆小圆角；本地原创新GLB515568B/21956三角面，22关节TRS与插槽、材质定义、motion.js、触控、相机和比例保持。原生MSAA、软件DPR0.75/硬件最高2，静态刻度与书角实例化减少10个提交，硬件阴影贴图1024。运行源e9023a7。仍为角色动作预览，没有新增战斗或法术组合。

最终公网原生触控15秒全部功能通过，8响应SHA匹配、8运行+2W01对照资源冻结、forest45不变、0错误/失败/上下文丢失，实际新GLB九项契约9/0。云端Chromium156/SwiftShader，390×844 CSS/实际DPR0.75/292×633/MSAA4，27.79615次渲染帧提交/秒，P95 66.7ms/最长116.7ms，动作时钟14.9661/15秒约99.77%原速。软件性能仍低于30诊断线，原始performanceNeedsReview=true/deliveryReady=false保留，作为视觉修边预览交付，不宣称稳定30/60FPS或iPhone/微信真机。15.00秒原速静音录像/25编码FPS及同机位冻结姿态对照见wizard-lab/evidence/w02/；对照两版内部buffer不同且已披露，不冒称同分辨率或AA单一变量。17.57/25.23两次性能诊断原记录保留。

Runway使用偏好已记录：需要时通过GitHub工程API接入；仓库现有workflow只做GET组织健康检查，尚非完整生成管线。本轮无需生成，未调用Runway插件或API生成。原W01 GLB/main副本保留，forest-sample F3.2、旧山门正式入口与装备/关卡存档保持。W.02详情见wizard-lab/README.md。以下V1.58及更早记录原文保留。

# 凤鸣山门｜项目状态 V1.58

怪诞小法师W.01（2026-12-01）：新增独立实时3D角色动作预览 https://wanxiang-cloud-tour.pages.dev/wizard-lab/?v=w01 ，用于观察已选左版极致怪诞角色的造型、身体反扭、行走与施法；不是完成的割草战斗新关。右版极可爱角色仅保留历史对照。法杖承担主要施法、魔法书作为性格伙伴；后续“法杖定流派、组合定打法、服装外观”及一屏法术战斗仍为设计计划。

本地原创Blender GLB408480B、15896三角形、18mesh、33材质primitive，22个命名空关节点，根静态缩放0.93；可编辑.blend、构建脚本、rig与SOURCE记录保留于wizard-lab/assets/model/。帽、腰肩、袖与围巾独立运动，行走使用世界足锚和腿IK；施法约0.84秒，0.31秒释放、0.43秒进入收势，法杖光点仅演示、无伤害判定。“游戏比例”提供约68CSS角色高度示意，尚不能当作未来真实战斗相机与遮挡验收。

运行源28cbd82fd747f3fe2b889c0a0f2f11ffbb32eea1。实际GLB的9项CPU契约通过，不冒称浏览器或真机。首次软件WebGL2约12.6FPS且12秒墙钟仅推进约6秒动作的失败诊断保留；当前已修墙钟60Hz子步与0.25秒中断处理上限，软件渲染采用0.85DPR/足部接触影档，硬件GPU路径DPR封顶2/动态阴影。公开链接已用原生CDP触控完成待机、8字行走、摇杆走位、左指保持时右指施法、松手回稳、两次施法三阶段、暂停冻结与游戏比例切换。8项实际HTTP/bytes/SHA匹配冻结清单，0脚本错误、请求失败、缺关节或context loss，原forest45项运行资源逐字保持。肩胯本地反扭相关−1，idle外部root漂移0；足锚误差为nominal控制点的浮点误差，不冒称网格物理底面，实际鞋底接触另由原机位画面检查。 公网12秒原速窗387个活跃间隔，32.29575次render提交/秒（RAF同值），P95 66.6ms/最长83.5ms；动作时钟推进11.983秒，约真实窗的99.86%。环境为云端Chromium156/SwiftShader软件WebGL2、390×844 CSS、实际DPR0.85、AA关闭和足部接触影档；不是iPhone或微信真机结果。视频11.96秒、390×844、25编码FPS连续原速静音；数据窗12秒，未插帧、变速或拼接；片前校准条已剪除，40ms仅编码标记量化范围。。详细操作、源码与实测边界见wizard-lab/README.md和最终QA；公开与本地、云端与实体iPhone／微信真机结果分别说明。

原forest-sample F3.2正式入口 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f3-2 与原45项运行资源字节、装备和关卡存档保留，原山门正式入口也保持。以下V1.57及更早历史原文保留。

# 凤鸣山门｜项目状态 V1.57

森林F.3.2（2026-12-01）：第二关关底由涧角灵鹿替换为“岩甲河妖”，第一关古木灵鹿保留。快捷演练 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f3-2&level=ravine-2&mode=guardian （不计正式通关、不发流泉甲）；正式入口 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f3-2 。原人物、镜头、双桥通行、苇灯妖、装备与本机进度流程保持。

新首领为宽肩岩甲、双重石臂、短足与青色胸核，原创六姿态768×512图集，正常待机高约128CSS；原男主62px比例不变。重臂砸地使用锁向胶囊预警与真实同形伤害，砸后自然露核1.93秒；奔流推浪是一道横向宽波。常态承受基础伤害×0.65，露核×1.6；清霜破在重砸蓄势进度达到55%后实际命中可取消该次砸击，打开1.75秒露核窗口。地裂、横浪、胸核与原创磨石/重砸/推浪/碎甲音效跟随模拟阶段。

运行源 a6fa7264057231ae6172db992d9685edc98a1b1d，45项运行文件冻结。公网全新profile原生CDP触控实际过桥并于38.6152模拟秒击败河妖：28次甲态、15次露核命中、3次清霜破断招，实际落砸3次、推浪5次；演练未登记通关或发流泉甲，0脚本错误/请求失败/美术fallback，旧鹿音效0，新河妖四类音效均触发 公开25秒连续窗1493个活跃帧间隔，59.762311716695FPS/P9516.7ms/最大66.7ms；390×844、25编码FPS原速现场音轨，片前校准标记剪除。六姿态在正常镜头实际显示，可见脚锚/警戒/弹丸几何0漂；云端模拟，非实体iPhone或微信真机。正常画幅、原速实玩和数据见forest-sample/evidence/ogre-f3-2/与QA.md。云端手机尺寸模拟与实体iPhone／微信真机结果分别列明，本轮不声称实体真机测试。

CPU合成模拟13、独立边界10、实际Canvas绘制10、非声学WebAudio mock13项通过。正常API演练37.30模拟秒/HP88、正式第二关171.367秒/HP100/115击杀，正式真实首领死亡产生flowcoat、演练无独特奖；这是CPU整关与显式装备输入，不冒充浏览器从新档获得奖励。第一关两模式11741个逐tick机械状态与F3.1一致。原装备/进度key与正式解锁、下局换装守门保留，原山门正式入口及历史对照不变。以下V1.56及更早历史保留。

# 凤鸣山门｜项目状态 V1.56

森林F.3.1（2026-12-01）：继续现有forest-sample，完成第二关“山涧试炼”、本机关卡解锁、新敌与独特通关护甲。快捷第二关首领演练 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f3-1&level=ravine-2&mode=guardian （明确演练，不计正式通关、无流泉甲）；正式入口 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f3-1 读取已选已解锁关卡，新档从雾林开始。第一关完整通关或灵鹿试炼真实胜利解锁第二关，clearModes分别保留story/guardian-trial，试炼不冒充整关。凤鸣山门既有正式入口fengming-v2-scene-a/index.html与历史对照保持不变。

第二关沿用原62px男主、剑招、药水、装备与触控，相机比例不变；水道两岸及双通路由共享几何绘制/碰撞，桥上可走、水面不可踩。苇灯妖锁向三扇弹，涧角灵鹿五水刃与两拍实心踏浪，正式关按五阶段、65秒精英、150秒且精英已破后进入首领。真实正式首领胜利授予流泉轻甲（护具减伤1、回春露回气6秒），收藏与选装仍本机保存、下局生效；旧装备保留，局内修行和补给随新局重新计算。

运行源dd4769b0fc15bb5ddf54b407ad6e8820d3e8c205，42项实际公开运行资源HTTP200/bytes/SHA匹配。公网新档原生触控灵鹿试炼胜利解锁，正式第二关184.44596666668508模拟秒/HP100/103击杀真实通关并获得流泉甲。首个长流程原始status failed保留：胜利后的滚动尚未稳定，装备首点未确认，验收脚本停止；实际胜利与奖励已产生。同一真实所得磁盘存档的独立续测passed，滚动稳定至少500ms后首点确认流泉甲，下局穿戴、退出进程复开与自然受弹喝药均通过；后测生命90→100、药2→1、CD约5.8/上限6。独立native-validation compositePassed=true，不把首轮脚本状态改写为通过。

30秒连续桥战1735活跃帧间隔60.00242084695FPS/P9516.7ms/最长16.8ms，录像25编码FPS；正式首领胜利为独立约11秒静音片，无该段RAF或音轨，不作原计划40秒完整音画宣称；换装续测为独立25秒原捕获静音片，CD6后测不在该片内，三段不拼接。WebKit10项与单独水纹故障/重试恢复通过，旧forest两局共11741机械状态回归一致。初次双指升级卡/结果层防穿透修复及首次helpers问题、CPU/autokill夹具记录分别保留。云端Linux390×844/native CDP，非实体iPhone或微信真机；详细范围、原速媒体、正常整屏与记录在forest-sample/evidence/ravine-f3-1/和QA.md。以下V1.55及更早历史保持。

# 凤鸣山门｜项目状态 V1.55

森林F.2.10（2026-11-30）：按用户要求继续装备与道具。最新试玩 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-10&mode=guardian ，普通关 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-10 。新增护具槽（默认布衣0、竹纹护甲1减伤，叠加护身修行0..5），真实精英/灵鹿双装备奖励、各自单局去重，原宝箱保留；装备库佩剑/护具页签分开、下局换装，本局固定。28姿态躯干甲层按身体→甲→剑→手，原62px/脚点/镜头/原图集保持，原创缓存无新图片请求，本轮未调用Runway。schema2沿原key迁移保留玄铁；装备拥有与选择在同一浏览器保存，药与战斗数值不持久化。

回春露每局2、容量3、最多回32/CD8模拟秒；满血/空瓶/冷却/非play/暂停不消耗，出生旁合法实体瓶须接近拾取、背满不吞，每12次普通实际击杀掉瓶，旧即时回血保持。新局药量与CD重置，真实用药有小回气反馈，既有冰爆、包身护盾和剑招保留。

运行源5e0a778，33项实际公开网络HTTP/size/SHA全匹配，23旧运行资源字节保持。模拟21/存储20/集成7/绘制6、两次纯API整关及WebKit8项通过。新公网profile原生拾2→3、实伤118→96、喝药回22/3→2/CD8、满血/CD/暂停拒耗，26.954667s击败灵鹿获玄铁+竹甲；选甲当局mechanics不变，新局gear1+guard1=2/药重置，真实第二浏览器进程恢复均过。30秒连续窗活跃59.930FPS/P9516.7/max33.4、0错误/失败，1793绘制样本0fallback/脚漂0；最终无seed公开入口DPR3封顶2/原生拾药与双指技能复开通过。原速实音轨30.000秒/25编码FPS、独立2.737秒拾药前段、原机位甲对照/装备库与数据在forest-sample/evidence/items-f2-10/，QA.md说明CPU/夹具/录音PTS静音补齐等证据范围。云端手机尺寸模拟，未测实体iPhone/微信真机。以下V1.54及更早保持。

# 凤鸣山门｜项目状态 V1.54

森林F.2.9（2026-11-30）：按用户批准的“武器、掉落、穿戴和本机存档”制作。最新样关试玩 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-9&mode=guardian ，普通第一关 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-9 。凤鸣既有正式入口与历史对照入口保持不变，本轮继续修改forest-sample。初始拥有青锋剑（青银细刃/玉色小剑格，基础剑伤2、间隔0.90秒）；玄铁剑（宽厚深铁刃/暖金横格，基础剑伤3、间隔1.15秒）由真实击败精英或古木灵鹿获得。一局最多收录一次，获得不自动换装；武器奖励与原遗物宝箱分开。两剑按原角色手点/姿态绘制可见独立剑身和剑格，缓存中去除旧金属部分，沿用原角色图集、62px人物比例与原脚点。

暂停/结算武器库可比较基础值与当前修行后的实际值，已拥有的剑可选作“下局装备”；进行中的run佩剑固定，重开才应用新选择。普通第一关从一阶开始，快捷首领试炼保留固定六次修行/七阶并带入所选佩剑。拥有武器与下局佩剑只通过本浏览器localStorage保存，同一浏览器重新打开可读取；不保存局内修行加成，也不是账号属性或跨设备存档。存储不可用/写入失败时保留本次内存试玩并明确提示未保存；损坏字段白名单修复、未来schema原记录不覆盖。既有0.22命中/0.56收势、清霜破、遗物、包身护盾和首领读招规则继续沿用。

本轮运行源b9eff3b，31项实际公网资源HTTP/size/SHA全匹配。全新存档原生触控29.765模拟秒击败灵鹿，真实掉剑→比较→仅选下局→触摸滑库→携玄铁新局→完全关闭浏览器后恢复全部通过；选择时青锋4/.765保持，新局玄铁5/.9775正确。25秒连续数据窗含菜单，活跃阶段59.916FPS/P9516.8ms/最长33.3ms，0错误/失败；1497绘制样本0fallback/脚点漂移0，原金属去除。WebKit7项及最终公开无固定seed/DPR3封顶2/原生移动与双指技能复开通过。云端模拟，未测实体iPhone或微信真机；原速实音轨24.952秒/25编码FPS、两剑正常机位/武器库/存档及数据在forest-sample/evidence/weapons-f2-9/，QA.md保留CPU与合成边界、首个屏外按钮助手及AV窗口假设失败的真实范围。以下V1.53及更早记录保留。

# 凤鸣山门｜项目状态 V1.53

森林F.2.8（2026-11-30）：按用户‘护盾身上要有效果’修订青木护盾。当前试玩 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-8&mode=guardian&relic=choose （选青木护符），普通第一关 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-8 。由短获得壳/常态脚环改为真实盾值>0持续包身，脚点y−31/28×38、人物Y排序前后两层、半透明玉色/轻呼吸/流光，保留角色/剑/地面预警；获得张开、部分吸收涟漪、0盾去壳并碎开，刚刷新即碎取消残余获得壳。仅改三运行项及入口版本，simulation等25项运行资源字节不变，3小Canvas无新媒体。源4135994，28实际公开网络SHA全匹配。公开15秒原生触控60.003FPS/P9516.7/max16.8、0错误/失败；405带盾/495零盾帧与真实值一致，384帧在获得事件结束后仍包身，脚锚/中心误差0；真实吸收24、获得刷新2次，10s补盾后又真实受击破盾HP98/盾0，11帧残余gain取消。Chrome DPR2/WK持续显示/移动/暂停/破盾/重选及最终DPR3封顶2公开复开通过。云模拟非iPhone/微信实体真机；原速实音轨14.829s/25编码FPS、前后整屏/数据在forest-sample/evidence/shield-f2-8/；QA.md保留首个非必达时序等待超时与合成renderer边界说明。以下V1.52及更早保留。

# 凤鸣山门｜项目状态 V1.52

森林F.2.7（2026-11-30）：用户授权下一轮并要求继续完成，升级局内修行与宝箱遗物。当前快捷试玩 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-7&mode=guardian&relic=choose ，普通第一关 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-7 。六修行已选次数/真实前后值/封顶文案，精英宝箱改本局唯一遗物：回风第三有效剑+2、霜息有效剑当前技能CD减最多.45s、青木12盾每10s补满；重开清空，暂停/结算展示构筑，微型余锋/霜纹/护盾，不改已定稿大冰爆与首领预警。正式快捷试炼固定七阶、time0先选遗物；旧无遗物试炼保持，普通关仍需真实精英宝箱。运行b13b7b0、28公开运行SHA全匹配、21旧模块/资产字节不变。新CPU13、首领回归21、原关13（wind/frost/wood三次纯API完整胜利）通过；普通关实际触控82.771秒到宝箱并选遗物，非声称整关浏览器完成。霜息7次合计回霜3.05023s、青木吸收24/两次获得刷新原生验证；公网25s 23次普攻/7次强化对应4→6实际伤害，正常27.332秒首领胜利HP118，59.682/出招59.464FPS、0错误/失败。WebKit7项与最终DPR3封顶2入口/双指操作通过；云模拟非iPhone/微信真机。真实音轨原速24.921s/25编码FPS、无声自然宝箱片段/整屏/数据在forest-sample/evidence/relic-f2-7/，QA.md详述。以下V1.51及更早保留。

# 凤鸣山门｜项目状态 V1.51

森林F.2.6（2026-11-30）：用户授权下一阶段，升级古木灵鹿首领战。当前快捷试玩 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-6&mode=guardian ，完整第一关 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-6 。锁定直线冲锋/固定圆心踏击，0.9秒预警、真实障碍截短/逐步扫掠、一招一次伤害、1.1/1.05秒收势反击；原画压头/持姿、局部蹄尘/苔叶及真实阶段音效。正式首领试炼从0秒、固定六修行七阶开始，与story共用首领；暂停/结果切换，普通第一关门槛/奖励/流程保持。已定稿普攻与清霜破等9项模块/资产字节不变。运行源53176f1、27公开资源SHA全匹配。独立CPU21、实现13、原关13（3次纯API完整胜利）、普攻11、渲染9、音频mock8通过；公网原生25秒统一距离读招两招均躲避/反击，继续33.249秒真实胜利HP96；活跃59.682/出招59.480FPS，0错误/失败。真实败北/暂停重开/两入口、WebKit六项、最终DPR3请求封顶2双指移动施法复开通过。云模拟，非iPhone/微信真机。真实游戏音轨原速24.874秒/25编码FPS录像、整屏/逐项数据在forest-sample/evidence/guardian-f2-6/，QA.md含首段近身受击及完整边界说明。以下V1.50及更早历史保留。

# 凤鸣山门｜项目状态 V1.50

森林F.2.5（2026-11-30）：用户批准普攻与受击轮。当前试玩 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-5 。新4方向release/followthrough共8帧、62px统一尺/真实脚锚，举剑→出剑→.22命中→挥过→.56收势；单一锋头短剑气、局部切口。普通敌人.14s短硬直、原15px退改.05s分步碰撞推动，缓存白闪、方向反冲/倒地物种碎片；major不推/不打断警戒。风切/实际命中/击杀独立attackId去重音效，真实masterGain可录音轨；notice移开人物。清霜破pulse函数与3项素材逐字保持，伤害/范围/CD/控制/关卡保留。25运行资源，新动作来源assets/hero/COMBAT_F2_5_SOURCE.md。独立CPU11、原关卡CPU13、音频调度mock7通过；本地原生20s约60FPS，存活受击/击杀/移动/升级/空挥/冷却/暂停通过，0正常错误/失败，真实音轨校准；WebKit兼容5项通过。云模拟，非iPhone/微信真机。公开368adc8已复测25资源SHA一致；最终开阔真实20s窗口16次HP变化/5存活/11击杀，14攻击对应14实际音效cue，活跃59.952/近战60.001FPS，0错误/0失败，结束play/HP58。普通随机入口再移动/空挥/松手/音效/已定稿pulse通过。同步原速19.85秒H264/AAC录像与数据forest-sample/evidence/combat-f2-5/；片前校准已裁除。首段53秒真实败北试走已另档保留，不算最终FPS。以下V1.49及更早历史保留。

# 凤鸣山门｜项目状态 V1.49

森林F.2.4（2026-11-29）：按用户提供冰爆参考重绘清霜破实际素材。当前试玩 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-4 。6种原创ImageGen冰簇组成8簇错落粗冰，碎裂白亮面/蓝色凹面/独立连片霜地/贴地冰蓝冷光；2本地WebP共1,303,646B、metadata真锚，4程序缓存+2素材图，10雾/8末段碎片，21运行文件。入场await素材decode/6步进度/失败重试。模拟/摇杆/slash/impact、伤害/188范围/8秒CD/1.35视觉保持。CPU9、原生触屏专项59.217技能FPS、20秒整体59.415/技能59.260、3施法/7击杀/两自然HP2→0、WebKit与明确合成危险圈通过，正常0错误/0失败；连续alpha真实绘制源保留、8根三帧位移0、单独故障注入原生重试恢复均通过。云模拟，非iPhone/微信真机。公开307b370已重开：21实际资源SHA一致、atlasReady与1536×1024/1254×1254解码正确；20秒3施法/两自然HP2→0/7击杀，整体59.074FPS、技能59.254FPS/238帧，0错误/0失败；普通随机种子入口再双指施法/移动222.46/松手通过。原速19.96s/25编码FPS录像、同机位图与数据在forest-sample/evidence/frost-f2-4/；素材来源assets/skills/frost-f2-4/SOURCES.md。以下V1.48及更早历史保留。

# 凤鸣山门｜项目状态 V1.48

森林F.2.3（2026-11-29）：清霜破按用户要求改成从地里长出、向四周斜刺，增加冷气和冰质感。当前试玩 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-3 。14固定根点/.04-.27秒生长/前低后高外倾/短暂保持；透明冰壳、浅白内芯、裂纹、霜根接触影、28根芽、10团低层冷气、12末段碎片，5缓存，无新增媒体下载。人物留空/危险圈顶层保留，模拟/摇杆/slash/impact、伤害/188半径/8秒CD/1.35视觉不改。CPU9、绘制锚静态检查、原生触屏三时刻根位移0、专项59.238技能FPS、20秒3施法/7击杀/两自然命中整体59.564与技能59.999FPS、WebKit兼容/明确合成危险圈检查通过；0错误/0失败。云模拟，非iPhone/微信真机。公开6e3be5c已复测：18资源SHA一致；20秒3施法/两自然HP2→0/7击杀，整体59.274FPS、技能60.004FPS/243帧，0错误/0失败；普通入口随机种子双指施法/移动209.92/松手再过。原速19.96s/25编码FPS录像与同机位图/根锚数据forest-sample/evidence/groundice-f2-3/。F.2.2历史证据保留。以下V1.47及更早为历史。

# 凤鸣山门｜项目状态 V1.47

森林F.2.2（2026-11-29）：清霜破按用户“不要翅膀，要一圈尖冰块炸开”修订。当前试玩 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-2 。移除左右霜翼/中剑/环绕剑，14块厚尖冰360度快速外冲，冷白短促冲击环/放射裂纹与12片碎冰消散；4缓存，无额外媒体下载，人物动态留空与危险圈顶层保持。模拟/摇杆/slash/impact保持F.2.1，伤害/188范围/8秒CD/1.35秒视觉不改。CPU9、本地原生触屏专项、20秒3施法/两自然命中、WebKit兼容及明确合成危险圈检查通过。专项58.723技能FPS；20秒整体59.464/技能60.004，0错误/0失败。云模拟，非iPhone/微信真机。公开ad763b5已复测：18资源SHA一致；20秒3施法/7击杀/两次自然HP2→0，整体58.984FPS、技能60.003FPS/242帧，0错误/0失败；普通入口随机种子下再双指施法移动/松手通过。最终原速录像19.96s/25编码FPS及数据在forest-sample/evidence/iceburst-f2-2/；F2.1历史录像/截图保留。以下V1.46及更早保留。

# 凤鸣山门｜项目状态 V1.46

森林F.2.1（2026-11-29）：用户要求清霜破体现大技能的绚丽程度。当前试玩 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-1 。正常手机镜头新增约200px巨型冰剑、厚霜翼、八柄环绕霜剑、金青流光/晶片；1.35秒四阶段表现，前层避开真实人物，技能名不盖头。四缓存/28晶片，程序冰晶风切音，原地图/角色/小HUD/触屏/第一关与伤害/CD保持，只有pulse视觉duration .55→1.35。技能CPU9与关卡CPU13通过；本地原生触屏专项技能58.985FPS，20秒3施法实玩技能58.011FPS/整体59.073，0错误/失败；WebKit兼容和明确合成危险圈图层检查通过。公开5ce3c40已重开：18资源SHA一致，20秒原生触屏3施法/7击杀/两次自然命中、effectVersion F.2.1与1.35s实测，整体58.985FPS、技能59.756FPS，0错误0失败，暂停/继续通过，原速视频已附。非iPhone/微信真机。记录forest-sample/{QA.md,README.md,evidence/ultimate-f2-1/}。以下F.2及更早保留。

# 凤鸣山门｜项目状态 V1.45

森林F.2第一关完整版（2026-11-29），当前入口 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-clear 。用户接受先做好一关：同森林地图约3分钟五阶段，65秒精英、击破回血/灵光/宝箱与6秒普通怪整备、150秒后灵鹿（精英已破门槛）；阶段/方向指引、正常重开更换种子。保留既有美术、F.1.2技能、F.1.3小HUD、F.1.4字体卡片及移动。前景岩石/碑石等遮住人物时临时淡化并恢复；叠加树干/大型敌人遮挡用同姿势人物透视提示，走开退出，碰撞未改。

公开最终源13d388d重新打开通过：18资源SHA一致，原生触屏169.215秒完整通关/115斩妖/8阶/宝箱/8选卡，59.712FPS，0错误/0失败，五阶段与结算重开通过。CPU13关键检查、本地实走硬景淡化.401→.995、WebKit排版/操作兼容通过。非iPhone/微信真机。原速整局与24秒精英片段、原尺寸阶段图/数据见forest-sample/evidence/level-f2/，说明QA.md/README.md。旧凤鸣/Cinderwatch正式及历史入口未改。轻步封顶文案的旧限制记在QA中，待下轮局内道具/流派统一。

以下V1.44及更早状态保留。

# 凤鸣山门｜项目状态 V1.44

森林样关F.1.4（2026-11-29）：用户要求优化UI字体和选项框。当前试玩 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f1-4 。统一本地授权中文衬线/无衬线子集、提示层级；重做六枚能力SVG图标、升级卡片、暂停/结算/载入样式；保留188×46小血条和全部游戏美术/移动/技能逻辑。云Chromium390×844/320×568/568×320/844×390升级/暂停排版及安全区通过，真实壮心选择maxHp100→118，原生暂停/继续/重开通过、0错误；非iPhone/微信真机，未新测FPS。来源与验证forest-sample/{README.md,QA.md,assets/fonts/,evidence/ui-f1-4/}。正式凤鸣及Cinderwatch文件未改。

以下V1.43及更早状态保留。

# 凤鸣山门｜项目状态 V1.43

当前森林样关F.1.3（2026-11-28）：用户要求玩家血条框缩小、减少突兀感。局内358×103顶部大框改为188×46渐隐小状态条，细血条/数字/修为，计时与44px暂停热区独立靠右；去掉大标题/章名/徽章框，受伤微闪局部化。当前试玩 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f1-3 。保留F.1.2技能视觉、全部图片/地图/模拟/摇杆；云Chromium390×844/320×568/844×390、安全区、原生触屏暂停/继续/移动/施法检查通过、0错误。非iPhone/微信真机；本轮未新测FPS。记录forest-sample/QA.md、evidence/hud-f1-3/。

以下V1.42及更早状态保留。

# 凤鸣山门｜项目状态 V1.42

当前独立森林样关 F.1.2（2026-11-28）：用户确认摇杆修复，要求主角技能动态、绚丽夸张。本轮保留全部已认可的场景/人物图片与F.1.1摇杆，新增原创Canvas2D金色剑气与冰青霜翼剑阵、实际命中爆光、技能按钮点亮和短风切音。正式试玩 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f1-2 。模拟数值/地图/碰撞/8秒CD未变，.22秒近战命中与即时范围命中保持。最终本地云Chromium原生触屏专项通过，技能58.837FPS、0错误/0失败；WebKit软件DPR2兼容通过、会话11.464FPS，均非iPhone/微信真机。公开5868efb已复测：15资源SHA一致；原生触屏技能58.842FPS、完整80.0466秒通关/45击杀/5阶/宝箱/5次选卡、59.8397FPS，均0错误/0失败；约20秒原速触屏实录/同机位前后整屏已附，记录forest-sample/QA.md与evidence/skills-f1-2/。凤鸣H36/H31/H29及Cinderwatch未覆盖。

以下V1.41及更早状态保留。

# 凤鸣山门｜项目状态 V1.41

当前独立森林样关 F.1.1（2026-11-28）：用户认可画面精细度，反馈“摇杆只能向上”。保留全部森林美术及模拟规则，仅修首指触点归属/偏心起算/释放清零和零方向朝向判断；加入Touch Events移动端跟踪与Pointer Events回退。当前入口 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f1-1 。本地云端原生触屏16项、WebKit兼容12项通过；公开版本1d4b4ac再次原生触屏16项通过、错误0/失败0，14运行文件SHA一致；尚非iPhone/微信真机。来源及验证 forest-sample/QA.md、evidence/joystick-f1-1/。旧F.1整局录像保留为历史记录。

以下V1.40及更早状态保留。

# 凤鸣山门｜项目状态 V1.40

当前独立森林样关（2026-11-28）：用户认可参考视频2方向，授权“画面要精致，先来一版”。新增雾林试炼F.1，入口 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f1 ，代码和运行资产在forest-sample/。这是独立可玩2.5D森林幸存者样关，不覆盖凤鸣H36/H31/H29或Cinderwatch中文入口。

原创分层地面/树石、四方向、20张状态角色帧、3类怪物+古木灵鹿首领；触屏走位、自动/主动剑招、范围技能、升级三选一、宝箱、结算重开。素材本次ImageGen生成，不含RO Survivors源码/素材或私人参考录像。按手机画幅直接绘制，DPR最高2；冠干分层与脚点Y排序、树根圆碰撞，剑.22秒判定；模拟固定细分与真实危险圆一致。来源/运行哈希/验证见forest-sample/README.md、runtime-manifest.json、QA.md及evidence/。公开源f8de685已复测：13资源SHA一致；原生触屏走位、自动/主动出剑、范围技能、五次选卡（含宝箱）、51击杀/5阶及首领胜利结算完整通过，另败北分支通过；云Chromium CPU Canvas2D 390×844 DPR1录屏活跃59.822FPS、0错误/0失败。冠层.3601→.99998实际触屏恢复、依赖503后重试均通过。原速22秒与首领16秒片段在evidence/；视频25FPS与实测FPS分开。不是iPhone或微信真机成绩。

以下V1.38及更早记录保留，旧“当前入口”以对应独立分支理解。

# 凤鸣山门｜项目状态 V1.38
中文界面更新（2026-11-28）：独立参考场景已本地化为“守烽堡”，当前中文版入口 https://wanxiang-cloud-tour.pages.dev/cinderwatch-reference/?v=zh1 。含中文字体、波次/指挥/声音/塔楼/属性/升级/出售/首领/结算提示；原作场景、原游戏逻辑和凤鸣运行资产不变。

当前任务调整（2026-11-27）：用户要求暂停继续微调凤鸣画面，单独做与参考视频相同的游戏场景。本轮独立入口为 /cinderwatch-reference/（Cinderwatch参考原作同版R1），不覆盖凤鸣的任何游戏入口、运行脚本或资产。凤鸣最新样关仍保留H36 gate-h36.html，H31 h31-compare.html及H29 index.html保留。

已查明用户所指视频场景为kevintngo的MIT开源Cinderwatch，采用其历史提交8313bb2、seed4、5131帧开场；模型/材质/光照/相机/塔防来自署名原作，新增包装、确定性开场、横屏适配和手机按钮触控修复。不是凤鸣山门原创资产升级，也未将塔防玩法接入凤鸣。来源/26文件SHA/许可/本地同机位及真实触控记录见cinderwatch-reference/{README.md,UPSTREAM.json,THIRD_PARTY_NOTICES.md,QA.md,evidence/}。公开入口：https://wanxiang-cloud-tour.pages.dev/cinderwatch-reference/?v=r1-a11fb9c 。

独立参考R1公网a11fb9c已重开：完整三维首帧、7项SHA、原生触屏售塔重建和实际重试均通过；15.35秒/48帧，云WebKit软件3.165FPS，非iPhone/微信真机，录像未变速。未宣称手机流畅度或凤鸣美术验收通过。

以下V1.37记录保留，代表暂停前凤鸣最新可玩状态。

# 凤鸣山门｜项目状态 V1.37
当前交付试玩：main:fengming-v2-scene-a/gate-h36.html（H.36，真实PBR古松干枝＋新三层冠/实体山门/UV日光烘焙可玩版）。
保留完整正式工程：main:fengming-v2-scene-a/index.html（V2.0 H.29），blob 82e9ce953fc1954c7408ebbc835dbab37098aa64。

H.36（2026-11-27）：用户判H35“基本没有变化”，H35美术不通过。本轮先重制真实源资产、原390×844/FOV39机位评估再接入。同一出生点/相机/比例；H35独立入口gate-h35.html、H31独立h31-compare.html保留；sample-gate同步H36。当前 https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/gate-h36.html 。

实际链路：sample/main-h36.js→environment-h36.js→scene-036/runtime/world-h36.glb + pine-036/pine-036-wood-mobile.glb + 自有远山atlas。三冠为新ImageGen alpha世界图层，不是H29树图或失败散针模型截图；真实三维S干/长枝/低根/CC0松树皮实时PBR；新木构门楼/短瓦/厚檐/四字匾/柱脚与实际地面、阶、岩坡使用Cycles UV光照。未覆盖角色/动作/原导航/桥梁/碰撞或扩大地图。日间无火把。失败白色顶点导出、黑斑烘焙与反向岩面均内部退回修正，LOD在UV烘焙之前完成。

最终约14.90秒原速触屏完整穿枝→登阶→回身命中收势，HP3→2/四标记true/错误0/失败0。云Linux WebKit26.5/WPE软件390×844 DPR1，实测18.444FPS，中位50ms/P95 79ms，约65199tri/21draw；**不是iPhone或微信真机**。无FX六帧、实际遮挡/赤凤/重来、6启动恢复场景、4048点真阶均有数据。报告SAMPLE_H36_QA.md、独立SAMPLE_H36_VISUAL_REVIEW.md与evidence/h36/。

本轮正常整屏确有明显主树/门楼变化，通行战斗可读；整体材质/地形融合仍未达到参考完成度，未宣称用户美术全通过。公网source07f2730已重开验收：首次打开3.57秒，13实际关键资源SHA全部一致，触屏完整穿枝/登阶/普通命中/赤凤/重来再通过，0错误/0失败；另15项MP4/新旧图/连续帧公开内容一致。记录evidence/h36/public-smoke.json与public-artifacts.json；仍是云端软件模拟，非iPhone/微信真机。

以下V1.36及旧“当前”为历史，以顶部H36为准。

# 凤鸣山门｜项目状态 V1.36
当前交付试玩：main:fengming-v2-scene-a/gate-h35.html（H.35，白天无火把山门可玩试版）。
保留完整正式工程：main:fengming-v2-scene-a/index.html（V2.0 H.29），blob 82e9ce953fc1954c7408ebbc835dbab37098aa64。

H.35／白天无火把山门试版（2026-11-27）：用户反馈H34视觉变化仍不明显，结合其私有20秒微缩场景视频（不分发）增量制作。当前 https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/gate-h35.html ；H34独立保留gate-h34.html，H31独立保留h31-compare.html，sample-gate.html同步H35，H29完整入口不覆盖。

实际资产：150块真实薄倒角石路/10627tri、同批坡岩与贴根影；新厚板门台/台沿/柱石/阶帮和苔岩裙台，18416tri/4draw。原nav/高度/路线/镜头/人物比例保持，路面renderer底床退淡内凹以读厚边。035模型/生成器/独立CPU数据留档。白天主光、两石灯强度0/暖芯隐藏；无火把、无新地图/运镜。林砚复用034网格，新增承重踏步/肩胯与外侧收剑、固定握点及.44命中同步；旧034/033资产逐字节冻结保持对照。

14.60秒原速正常UI完整触控穿枝→登阶→回身命中收势，HP3→2/四标记true/错误0/失败0/cut峰值0.000000；15启动恢复场景通过。云Linux WebKit26.5/WPE软件390×844DPR1实测21.490FPS，中位45ms/p95 60ms，非iPhone/微信真机。报告SAMPLE_H35_QA.md、独立SAMPLE_H35_VISUAL_REVIEW.md和evidence/h35/。作为白天试版，路缘/T形区域融合仍规整，未宣称达到参考完成度或用户美术通过。

公网最终验收（源码3b95207）：冷启动3.83s，19关键资源SHA一致；新石路/门台/动作和灯0读回确认，触控移动/普通出剑/赤凤/重来通过，JS错误0/请求失败0。公开H34/H31对照和MP4/图片内容匹配。记录evidence/h35/public-smoke.json、public-artifacts.json；仍为云软件模拟，非iPhone/微信真机。

以下H34及更早条目为历史记录，旧“当前”以本页顶部H35为准。

H.34／角色网格与门楼可见资产重制（2026-11-27）：当前试玩 https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/gate-h34.html ；H31独立对照h31-compare.html；本轮前H33对照gate-h33.html；sample-gate.html同步H34。H29完整入口保留不覆盖。

实际换模：林砚Blender连续衣形+明确CC0脸手局部、22骨/9351tri/2材质/1K atlas，母版Blend+GLB3clip与运行离线网格相对应；真实身体投影H33→H34高差-.17px，未改相机/缩小角色。门楼重制为单门楼/可见南向门匾/干净台体/真逐级阶，17402tri/4draw；原破损lower保留但隐藏，新阶4048点误差<1.55e-7，17227导航样点不变。保留原松分层/位置/.72碰撞，新增路线外两组实体前景岩体，否决不成功侧岩与3D松支架。正常路线屋檐cut峰值0.000000。

14.68秒原速正常UI连续触屏完整穿枝→登阶→回身命中收势，四标记true、HP3→2、错误0/失败请求0。云Linux WebKit26.5/WPE软件390×844DPR1实测24.112FPS、中位40ms/p95 51ms；非iPhone/微信真机。13启动故障/恢复检查与无FX六帧通过。角色网格/构图真实改变，不宣称已获用户或参考美术完成度验收。报告SAMPLE_H34_QA.md、独立SAMPLE_H34_VISUAL_REVIEW.md与evidence/h34/。

公网验收（源代码提交816d05e）：H34入口冷启动3.35s，15项关键资源与冻结构建SHA一致，原生触控走近松树/普通剑收势/赤凤/重来通过，错误0/失败请求0；同为云Linux WebKit，非iPhone/微信真机。公开录像、H31对照与对比图内容一致。证据evidence/h34/public-smoke.json、public-artifacts.json。

GitHub Runway API只读检测已建立并实际运行，四常见Secret映射为空，未发出生成/未收费，待具体Secret名称/位置；不能用聊天插件权限判项目API。资产本轮由上述实际Blender/CC0/自制流程完成。

以下H.33及更早条目为历史记录，旧“当前”描述以本页顶部H.34为准。



H.33／山门一屏可玩美术升级（2026-11-27）：从H.32最新有效启动/输入/地面修复增量制作，保留H.31独立对照与H.29正式完整入口。**当前样关** https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/gate-h33.html ；H.31对照 https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/h31-compare.html 。sample-gate.html同步H.33，旧?v=h31不是历史快照。

实际升级：林砚新束发/肩袖/离身持剑手/分摆墨靴与实体剑格，1.485高/22骨/16026面；动作改固定手骨socket、本地腕轨道与连续起收，.44真实头肩接触姿态先显示；普通短银米剑轨，敌人.34秒受击/45ms命中顿帧。matte新三层古松与手绘石材，宽面坡光/统一接触影；厚檐与柱脚，真台阶/原导航/碰撞/地图范围保留。正常机位、人物比例不变，身体+实体剑的窄局部屋檐让出保证看清动作；敌血条移到接触点外，画外隐藏。

最终原速正常UI14.68秒完整触控走近→穿枝→登阶→回身命中→收势，HP3→2、四标记true，错误0/失败请求0；云Linux WebKit26.5/WPE软件渲染390×844DPR1，实测18.415FPS，中位54ms/p95 74ms。不是iPhone/微信真机，未声称硬件流畅或参考美术完成度通过。11项启动回归与无FX六帧通过；正常整屏与无血条动作内部可读性三项基本成立，细脸/衣料及窄侧阶仍有差距。证据evidence/h33/，报告project/SAMPLE_H33_QA.md与SAMPLE_H33_VISUAL_REVIEW.md，OpenGame方法/许可记录SAMPLE_H33_SOURCES.md。


H.32／载入与走位修复（2026-11-27）：用户反馈H.31视觉粗糙、动作卡顿，iPhone其他浏览器或ChatGPT内打开时一直停在“正入山境”；**H.31未获美术通过**。本轮在同一工程修订可玩样关，正式完整H.29 index.html原文件仍保留。当前样关使用全新文件名以避开旧预览缓存：https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/gate-h32.html 。sample-gate.html同步为H.32；H.31源与旧载入链路独立保留在h31-compare.html、sample-h31/；H.29对照h29-compare.html继续可用。

实际修复：启动从importmap/runtime ES modules改为本地Three单一classic bundle；内联启动器与同源外部fallback、分阶段进度、20秒协助、错误/资源失败/图形上下文丢失恢复界面，载入结束立即释放触控。人物几何离线预生成，保留原网格/骨骼/动作；去掉运行时造型计算。屋檐遮挡查询改等价BVH，视觉更新每渲染帧仅一次，地图/松冠纹理无损WebP；点击寻路和不可通行反馈。实际地形细高度替代粗网格取整造成的假顿跳，原合法通行掩码、松旁细补丁/真石阶不变。新制连续瓦面、压檐与木构，保留21403个真实低层三角；重PBR候选因云端掉帧退回，默认轻量受光版。原XZ出生位/朝向、FOV39、跟随偏移(6,27,15)、人物1.485比例保持，出生Y因贴地修正低0.01272；未放大角色或拉近镜头。

最终11.80秒原速连续触屏录像已完整走近古松→穿枝→登真实侧阶→回身普通挥剑命中→收势；四项标记true，敌生命3→2、最终脚高.706984，JS错误0/失败请求0。录制环境是**云Linux WebKit26.5/WPE、390×844 DPR1、强制软件渲染**，实测18.5169FPS、帧间隔中位53ms/p95 73ms；视频编码25FPS，不当作游戏FPS。WPE兼容字符串会报告Mac Safari/Apple GPU，并非物理Apple设备。另测Chromium156/SwiftShader启动、移动、普通攻击通过。11种兼容/故障注入通过，包括无importmap旧版故障复现、下载失败重试、无JS提示、外部/内联启动分别受阻、上下文丢失等；**受控复现不是已证实用户手机的唯一根因**。未实测iPhone/ChatGPT原生窗口/微信真机，不能宣称手机流畅或Frog Ferry／Slackwater美术完成度通过。完整证据evidence/h32/，报告project/SAMPLE_H32_QA.md。

H.31／美术方向重修（2026-11-27）：用户明确 H.30 “画面太粗糙”，主要对照为 Frog Ferry／Slackwater，**H.30美术不通过**，技术走通不等于完成度达标。本轮实际查看官方普通手机实机与Slackwater原30秒演示，再重修同一可玩样关。当前样版：https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/sample-gate.html?v=h31 。H.30独立留档试玩：https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/h30-compare.html?v=h30 。H.29完整正式index.html原文件与h29-compare.html均保留。

H.31改动：原真实地形重贴自制手绘石板与三向坡岩，入口石带/门前石坪/松旁/右阶有疏密，两侧墨绿苔岩和接地植物收边；两层自制手绘远山替换三角山，近建筑不吃远雾，屋檐保留82%原UV明暗与深檐体积。男主连肩袖、手靴、厚褶袍、束发/交领及实体剑形重塑，保持1.485全高与22骨/动作API；不导入外部模型。原灯位换八角石灯，树根影按地形贴合加宽。古松位置/分层冠形、原导航缓存、.72根碰撞、真台阶、玩法范围/攻击逻辑不变；相机FOV39、偏移(6,27,15)、出生位和朝向不变。H.30源原样留在sample-h30/。

实走：最终资源原速连续14.80秒，完整走近→穿枝→登阶→回身挥剑命中→收势，敌生命3→2，最终脚高0.714651，四项路线标记true、JS错误0/失败请求0。云端Chromium156/SwiftShader、390×844触屏模拟平均7.870FPS（非iPhone或微信真机）；同出生位/机位差0。无FX新衣型攻击及正常同位图、连续录屏见evidence/h31/，严格问题对照见project/SAMPLE_H31_ART_REVIEW.md。第一轮重复石板/屋檐压平已内部退回并修订。**H.31是供用户复核的美术修订，不宣称已经达到参考演示完成度或用户验收通过。**

H.30／山门一屏 2.5D 可玩样关（2026-11-27）：按用户最新任务在同一工程增加独立 `sample-gate.html`，保留上列 H.29 正式完整入口原文件。样关地址：https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/sample-gate.html?v=h30 。H.29 同出生站位对照：https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/h29-compare.html?v=h29 。两者 FOV39、追随偏移(6,27,15)、390×844正常画幅，不拉近；新林砚高1.485，原占位约1.47。

本轮样版替换占位角色为自制持剑男性骨骼角色，保留实时转身/待机/步行及完整右蓄势→斩击→左随势→收剑。新制分层迎客松，按已批准 pine-002/reference.png 制后冠/干根/前枝，原(-7,-7)根位及.72碰撞不变；实际局部遮挡人物10.90%，走出恢复。沿用3D地形与屋檐、真实四级侧阶，压低白砖对比并加方向脚影/远山薄雾；普通剑光沿实体剑段，.44动作进度同步伤害与影煞受击，觉醒保留更大更亮表现。复用原触控、相机、地形/碰撞/桥梁逻辑；细采样修正树旁粗网格假孔，侧阶采样来自原gate真实低面。原图与完整地图不覆盖。

样版来源/实现/验证：project/SAMPLE_H30_QA.md、project/SAMPLE_H30_SOURCES.md、evidence/h30/。云端Linux Chromium156/SwiftShader软件渲染、手机尺寸触屏模拟；非iPhone/微信真机。已完整连续触屏走完路线并普通击中，最终高度.715349、敌生命3→2、运行错误0/失败请求0；原速录像14.76秒，实测10.435FPS，完整数据见 evidence/h30/sample-playtest.json 与 sample-video.json；不以视频编码25FPS冒充游戏FPS。仓库仍是Three.js浏览器工程，未新增微信原生小游戏适配或宣称真机通过。本轮交付可玩样版供用户在iPhone复核美术方向，尚不等于用户验收通过。

以下 H.29 与更早记录保留，用于追溯正式完整工程和用户反馈。

H.29／同一山门迎客松美术修订（2026-11-27）：H.28用户美术验收未通过，本轮以用户指定的touch-walk-12s.mp4第6.000秒为基准，恢复原390×844画幅、FOV39、相机与人物站位；707个静态匹配点的重投影中位误差0.194px，未拉近相机。只修同一(-7,-7)树实例：rotationY=.1，实际抬高/回弯/缩短主枝；主冠横向聚实并留深缺口，较小顶冠/后冠错开，粗根沿岩石压低渐入地面；树脚点光单独降至6±.6、发光球.65、光晕.28，收弱橙亮斑。正常游戏入口默认隐藏左上诊断面板，保留凤火/脱困/小地图/生命UI；?debug=1可看诊断。地图、角色、战斗、原通行路径及其他七株松未改。

当前实际加载与整树母版：assets/pine-006/h29-gate-pine.glb、h29-gate-pine.blend；生成脚本.github/scripts/pine006_h29_game.py。GLB2,364,996字节、54,580三角、3网格/3材质；SHA256 2cb7a1f3e14c5d20c7c22c30b89ae34fdea5edc9b6ff25473f5c3fb5fc4f73c6。H.28整树源与录像原样保留。未新增付费API费用。

正式试玩：https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/?v=h29

同机位数据：旧上部枝冠与山门投影重叠2854px，H.29为0px，最近间距20.59px。证据evidence/h29/，完整报告project/PINE006_H29_GAME_QA.md，包含指定6秒原帧、相机/人物参数、静态匹配数据、正常UI走位录像和实际渲染帧率。录像设备为云端Linux Chromium156/SwiftShader、390×844触屏模拟；不冒充手机/微信真机测得帧率。状态：已修订并接入，6段真实触屏路径均通过、运行错误0；录像片段实测平均1.47FPS（完整走位1.35FPS），软件渲染，非手机硬件。浏览器实测记录随报告保存，待用户按本轮三项复核美术。

以下H.28及更早为历史记录，其中旧“当前母版”“技术/视觉通过”描述不代表本轮状态；H.28美术不通过的用户结论以上文为准。


H.28／山门主景古松整树集成（2026-11-27）：按本轮用户明确授权，结束“仅独立裸树样件、正式游戏仍冻结H.17.2”的历史交付方式。本轮以 main 当前游戏为起点，只替换真实山门 GLB 左侧的旧松实例：世界坐标(-7, terrainHeight(-7,-7), -7)，而非没有山门模型的地图命名区 id7。原入口 -> index.html -> placePines -> pine-001+20椭球的旧链路已核对。H.23/H.27不是旧游戏实际显示的资源，H.27缺冠，不能仅改引用；本轮复用H.27连续木质雕刻并新增完整针叶冠，独立保存PINE-006/H28整树资产。

当前游戏实际加载：assets/pine-006/h28-gate-pine.glb（2,524,936 bytes，3网格/3材质，55,375三角；标准glTF顶点色，无额外解码器）。可编辑整树母版：assets/pine-006/h28-gate-pine.blend；生成脚本.github/scripts/pine006_h28_game.py。主干倾斜转折、道路侧长横枝/另一侧较短平衡枝、13个错落针簇岛；没有椭球冠。根领按真实地面高度放置，沿用原场景光照，材质经过现场调暗；针叶实际挡到人物头部时短暂淡化。树干只有0.72单位半径阻挡，未改地图、桥、角色、战斗和原道路。其他7株旧松不替换；新模型失败保留旧松。

正式试玩入口（沿用原Cloudflare）：https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/?v=h28

验收范围与限制：本轮在390×844 Chromium触屏模拟、原FOV39/原追随偏移(6,27,15)下保存同站位同朝向前后整幅截图，并通过真实pointer触屏输入操纵角色从出生点走近、经过树旁、离开；实际结果见project/PINE006_H28_GAME_QA.md及evidence/h28/。云端使用SwiftShader软件渲染，旧版与新版均低帧率，不能据此宣称手机硬件流畅度通过。仓库当前工程是Three.js浏览器版，未发现微信小游戏game.js/game.json/project.config.json或适配层；微信开发者工具预览与微信真机测试均未执行。未新增付费API费用。

以下H.17–H.27为历史记录；其中“正式游戏冻结”“不得加入游戏”的旧阶段约束已被本轮明确整树集成授权取代，不再代表当前正式游戏状态。历史资产与报告保留用于追溯。

H.27／PINE-005（2026-11-26）纠偏交付：此前误用静态二维画图工具输出古松概念图，**该图片不是3D、不是本轮游戏资产，亦未提交项目作为实际建模产物**。现已从既有H.26可编辑真实源工程assets/pine-005/h26/pine005-h26-hero.blend增量修改实际网格，生成独立H.27 Blender文件assets/pine-005/h27/pine005-h27-refined.blend（3,970,987字节）、真正GLB模型pine005-h27-refined.glb（1,197,216字节、16 glTF网格）。操作：实体树皮裂片306组减至172组并降低高度，主结构19,781顶点实际低幅塑形，保留4块岩石，2,060次枝顶点微弯；主体27,488面、零非流形边和近零面积面。GitHub Actions建模和实际Blender渲染run 45850480672最终success，原图/H.26旧版/H.27新模型并排截图h27-contact-sheet.jpg留证。iPhone尺寸模拟浏览器真GLB加载、旋转/白模/剪影/视角及参考图控件通过run 45850885484（17 Three.js可见mesh，零浏览器错误），Cloudflare网页和GLB均实测HTTP200，3D入口https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/pine005-h27-real3d-preview.html。**技术交付通过、G1-A写实美术仍不通过**：裂片尖角降低但树干变得过光滑，与批准写实古松参考差距仍较大；没有松针冠、没有真实PBR或iPhone多株性能。不要把网格导出成功当作最终质量通过。报告project/PINE005_H27_REAL3D_QA_V1.md；新增Tripo credits 0。H.27仅为独立实验候选，当前正式资产母版仍H.23（未升级），正式游戏H.17.2亦未修改。
H.26／PINE-005（2026-11-26）：为解决H.22–H.25外观几乎不变、塑料管树干/爪状根的失效路线，基于批准高清古松参考图创建独立NEW Hero几何样件，而非继续旧管状网格微调。源码.github/scripts/pine005_h26_hero.py；独立可编辑Blender产物assets/pine-005/h26/pine005-h26-hero.blend（2,866,849字节），真实GLB assets/pine-005/h26/pine005-h26-hero.glb（1,297,288字节、18 glTF网格）；主干基部半径1.42相对旧0.85显著加厚，S形回旋更有体量，6组不对称抓岩宽扁根、6组主要分枝+10细枝、6块岩石，2,448个真实不规则树皮裂片面，核心融合27,488面、0非流形边和0零面积面。完整生成run 45844535424 success（旧异常慢作业已停止，优化脚本空间索引和合理网格密度后生成）；原参考／H.25旧样／H.26新样真实多角度h26-contact-sheet.jpg可直接对照。桌面及手机尺寸模拟真实3D加载与旋转/白模/剪影/参考图通过run 45845003790，Cloudflare网页与GLB均HTTP200，入口https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/pine005-h26-hero-preview.html。**明确结论：相对H.25，外观已经肉眼明显不同，主干厚重、根石与实体裂片均实质改善；但树皮裂片偏块状且无松针树冠或照片级PBR材质，G1-A仍待用户实机美术确认，不等于整棵树已完成。** 本轮新增Tripo credits 0，项目累计仍240 credits约¥16.80；正式游戏H.17.2母版不变。H.26为独立Hero候选并未自动晋升为正式资产工作母版，当前唯一正式资产母版仍为assets/pine-005/h23/pine005-h23-refined.blend。报告project/PINE005_H26_HERO_QA_V1.md。
H.25／PINE-005（2026-11-26）执行了仅根基局部重建：输入始终为当前H.23正式Blender资产，切除z<1.03旧尖刺根、制作五组较宽扁不对称贴地盘根，并以H.23切口161轮廓点再做一次对接修正；上下树干/主要枝条未整体重建。独立实验输出assets/pine-005/h25/pine005-h25-roots.blend与pine005-h25-roots.glb（1,476,780字节、14网格）、八视角加根部近景及原图对照h25-contact-sheet.jpg。GitHub Actions执行run 45840174797及修正run 45840589199均success，主结构38,862面，0非流形边、0零面积面；手机模拟浏览器及Cloudflare预览run 45840902437成功（非真实iPhone），在线https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/pine-005-h25-preview.html。**G1-A写实美术依然FAIL**：主干与新根基仍有明显套筒接缝，盘根仍像圆管，未达到批准古松参考图；不自动进入树冠/贴图/游戏集成。本轮新增Tripo credits 0，历史累计仍240 credits（约¥16.80）。本轮连续两次局部自动重建仍未解决同类根部视觉质量，已依效率止损机制暂停这种算法的进一步循环。**唯一正式资产工作母版仍为H.23** assets/pine-005/h23/pine005-h23-refined.blend（Git blob 271d4c7e9106134f6294ae4ace642eeaa4b292a6）；H.24/H.25都属于隔离实验。验收project/PINE005_H25_ROOT_QA_V1.md。正式游戏index.html母版冻结V2.0 H.17.2。
H.24／PINE-005（2026-11-26）已执行现有H.23 Blender母版的受控局部形体变形：减轻等距纵槽（15,530顶点）、缩短/下压根部（6,946顶点）、对几条长横枝做小幅错落（7,453顶点）。新实验样件在assets/pine-005/h24/独立保存 Blender源文件pine005-h24-refined.blend（2,932,772字节）和GLB pine005-h24-refined.glb（1,217,384字节、14网格），并提交九视角含根基、分叉特写与H.23旧版对照图h24-contact-sheet.jpg。Blender任务 run 45838592515 success、独立GLB校验PASS；浏览器/手机尺寸模拟加载及四角视图检查通过run 45838976275，无控制台错误；Cloudflare单独页面与GLB均实测HTTP200：https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/pine-005-h24-preview.html。**G1-A写实美术仍不通过**：虽稍减塑料槽线与笔直枝干感，但根系仍呈爪刺，根部特写存在疑似三角形面片/着色异常（成因未确认），不适合升级资产母版。根据最小必要修改与止损规则，唯一正式资产工作母版继续冻结在H.23源工程 assets/pine-005/h23/pine005-h23-refined.blend（blob 271d4c7e9106134f6294ae4ace642eeaa4b292a6）；H.24仅做隔离实验候选并保留证据。无树冠、无贴图、无游戏修改、本轮新Tripo费用0 credits，项目累计仍240 credits（估算约¥16.80）。详细验收project/PINE005_H24_VISUAL_QA_V1.md，紧急缺口已记入project/BACKLOG.md。
H.23／PINE-005（2026-11-26）本轮完成旧H.22 Blender工程上定点融合/树干浅雕刻，制作了独立的H.23最新可编辑工作母版 assets/pine-005/h23/pine005-h23-refined.blend（1,727,484字节）与GLB（1,217,316字节，14网格）。保留原27个可编辑网格在新工程内冻结，只将主干+7主要枝+6根融合为1个表面，13次级枝仍可独立编辑；主干16,098顶点进行低幅雕刻，分叉附近修平表面。Blender源生成run 45836394728 success；原图、H.22旧版及H.23正/侧/背/俯/剪影/特写八图证据 assets/pine-005/h23/h23-contact-sheet.jpg。iPhone尺寸模拟浏览器3D加载/旋转/参考图通过 run 45836828126（零浏览器错误），Cloudflare新版预览及GLB均经GET HTTP200：https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/pine-005-h23-preview.html 。**G1-A美术仍不通过**：主干比旧版连续、分叉已经融合，但纵向沟纹等距、根系放射尖刺感、天然老松不规则结构不足；真实PBR贴图/针叶冠未做，不进入G1-B/G2/正式游戏。H.23本轮Tripo额外0 credits，累计仍240 credits约¥16.80，正式游戏母版继续H.17.2不变。验收详见project/PINE005_H23_VISUAL_QA_V1.md。本资产H.23为下一轮唯一当前工作母版，H.22旧版归档不再作为修改起点。
H.22／PINE-005（2026-11-26）已形成自有可编辑树干/主枝/根系正式阶段证据：基于批准参考图SHA 9e204263823ca9f40d46737dca5c1ee0a28a73a8，用Blender 4.0.2 生成单条连续渐缩S形主干（197截面×32环点）、7主要枝、13次级枝、6条独立可编辑根系；源工程assets/pine-005/pine005-trunk.blend（546,754字节）、GLB assets/pine-005/pine005-trunk.glb（647,768字节）、五视角trunk-contact-sheet.jpg。已做一次局部增厚和根部扁平化修订；GitHub Actions run 45832599279 完整生成与独立结构校验PASS；浏览器/手机尺寸模拟3D加载、视角按钮和参考图显示通过run 45832937184，零控制台错误，Cloudflare独立预览页面与GLB均实测HTTP200。在线：https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/pine-005-trunk-preview.html 。**G1-A美术仍未通过**：主干连续性和不团块较旧版明显改善，但枝条接合仍有管状感、根系扁管/蛇足、老松木质形体和天然不规则感不足；绝不将其描述成高保真古松完成。未制作树冠、未启动贴图/付费Tripo/游戏集成，新增费用0 credits。详细报告project/PINE005_G1A_VISUAL_QA_V1.md；原游戏母版仍为H.17.2。
H.21 Blender自动化环境验证完成：2026-11-26，GitHub Actions run 45831024638最终success。最小修复步骤为EGL共享库libegl1和Blender Python NumPy（python3-numpy），此前失败仅系运行时依赖缺失。GitHub主分支已保存diagnostics/blender-smoke/toolchain-qa.json（PASS）、可编辑blend（88,307字节）、有效GLB（8,252字节、2网格）及正/右/背/俯420×420 PNG四视角；独立Python检查通过，Geometry Nodes API可用，Blender 4.0.2后台运行有效。此系测试S形树干及一段分枝的技术冒烟样件，不是PINE-005正式写实美术，不表示已达到树干不团块/树冠不大团的质量指标；新增Tripo消耗0 credits，未改游戏母版。日志与结果：https://github.com/d7gkdrs4pk-gif/wanxiang-cloud-tour/actions/runs/45831024638。
PINE-004／H.20 G1（2026-11-26）：复用G0四视图，Tripo H3.1无贴图标准几何单次生成成功（task aafb7992-63e1-4441-a6bb-91ed46264b9d；GLB 1,656,304字节、48,737三角面、0贴图；实际20 credits约¥1.40）。GitHub Actions已完成桌面及模拟手机加载和正面、右面、背面、俯视及黑色剪影截图（run 45784817364，0浏览器错误）。**G1视觉失败：主干缠绳状团块、根石粘连、树冠块状合并；用户两条硬性条件不达标。** 立即停止付费贴图/重复生成/游戏集成，保存G1模型与图证。专项报告project/PINE004_G1_GEOMETRY_QA_V1.md，五视角图assets/pine-004/pine-004-g1-contact-sheet.jpg；累计240 credits（约¥16.80），历史100元估算剩余¥83.20（非实时）。正式游戏母版不变。
PINE-004／H.20（2026-11-26）：Tripo中国API image_to_multiview已对批准参考图生成front/left/back/right四张1024×1024图；唯一任务64578e00-ce8f-475b-ab01-d899a3b82dad，成功消耗10 credits（¥0.70），GitHub run 45782981013；G0审查：正面S形主干、松针云片与根系保留明显优于PINE-002；侧/背风格初步一致，但AI推断的三维分枝拓扑真实性无法确认，判定“可用于下一轮受控几何试验”，非3D美术通过。此轮没有生成新GLB、没有改游戏、未增加服务器。对照图assets/pine-004/comparison.jpg；iPhone对照页：https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/pine-004-multiview.html（Cloudflare HTML及5张PNG均HTTP 200、内容验证通过，凭证project/PINE004_PREVIEW_DEPLOY.json）；报告project/PINE004_MULTIVIEW_QA_V1.md；项目累计220 credits（¥15.40），历史100元预算口径剩余约¥84.60，非实时。
历史H.17.2试玩地址（该URL现在仍指向最新入口，不是不可变快照）：https://wanxiang-cloud-tour.pages.dev/fengming-v2-scene-a/?v=h172
状态：PINE-002已生成并保存GLB（15,274,144字节，48,711三角面，60 credits约4.20元；task 246b5d7a-feda-43ab-90f1-463b203932c9）。H.18新增独立预览pine-002-preview.html，桌面四视角及移动视口Chromium加载通过、0控制台错误，批准参考图与GLB视觉对比不通过：主干偏直立、树冠稀疏且叶团有空心环，松针色偏黄绿，禁止集成。无新建模扣费，正式游戏母版仍为H.17.2；原始私人Drive文件未公开。
下一任务：只处理H.27真3D美术硬缺口（真实裂皮细节、盘根抓岩与枝条自然生长），不得再生成二维图片冒充资产；如要达到批准参考图的写真品质，应优先明确可取得的专业有机雕刻/PBR制作能力及可用成本，避免继续同类噪声微调。需保持真正可编辑Blender、GLB及手机WebGL预览三项交付。G1-A未通过前不得把H.27加入游戏或宣称整棵古松完成；树冠G1-B须另行接受非大团层次和真实松针验收。
H.19.1成果及问题：PINE-003独立程序化原型已完成（pine-003-geometry.js，pine-003-preview.html），v0.2使用13,110针束实例、19冠片和8组主枝；Cloudflare在线页面/脚本HTTP200，桌面四视角及手机模拟视口技术测试通过（run 45781099300，零控制台错误）。与批准原图对比：G1剪影不通过，G2写实美术不通过；根因是枝冠排布过于规则、树皮/根/松针细节不足，禁止集成。详见project/PINE-003_VISUAL_QA.md，assets/pine-003/qa.json与pine-003-compare-v01.jpg。无新Tripo费用，预算估算剩余85.30元，非实时余额；正式游戏母版SHA冻结不变。
本轮正式方案：main:fengming-v2-scene-a/project/PINE-003_REPAIR_PLAN.md（V1.0，H.19）。结论：PINE-002属几何/剪影失真，非简单光照问题；单图Tripo image-to-model文档没有可直接用于限制造型的prompt/negative_prompt字段；PINE-003优先独立程序化骨架和针叶云片，额外credits为0，尚未生成PINE-003模型；正式游戏不变。
预览源文件：main:fengming-v2-scene-a/pine-002-preview.html；独立浏览器验收记录：assets/pine-002/preview-smoke.json（run 45778232122）。手机视口软件渲染帧率3 FPS不代表真实iPhone；Cloudflare线上预览页与GLB已通过GET HTTP 200和glTF文件头核验（2026-11-26，北京时间）；真实iPhone操作与帧率仍待用户实机验收。
120×120、九区域为设计目标；桥梁专项通行通过；其他边界、地图交互及怪物寻路仍需独立验收。当前角色和敌人仍是占位几何体。
授权边界：本次Tripo直接读取GitHub仓库中的现有参考图，不需要再次访问Google Drive；GitHub Actions仅已验证Tripo密钥可用，GitHub中是否另存Google Drive授权凭据尚未核验，后续新的云盘素材不得仅凭文件ID读取。
正式母版唯一；旧版本仅归档。每轮增量修改，状态变化后更新本文件。
