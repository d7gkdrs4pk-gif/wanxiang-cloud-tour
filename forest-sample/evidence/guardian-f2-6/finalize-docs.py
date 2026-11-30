from pathlib import Path
import json,shutil
root=Path('/workspace/wanxiang-cloud-tour');q=Path('/workspace/qa-forest/guardian-f2-6');o=root/'forest-sample/evidence/guardian-f2-6'
r=json.loads((q/'public/test.json').read_text());v=json.loads((o/'video-info.json').read_text());fps=r['performance']['allActive']['fps'];attackfps=r['performance']['bossAttackActive']['fps'];t=r['finalState']['time'];hp=r['finalState']['player']['hp']
for src,dest in [('public-runtime-hashes.json','public-runtime-hashes.json'),('public-final-smoke.json','public-final-smoke.json'),('public-final-trial.png','public-final-trial.png'),('webkit/test.json','webkit-compat.json'),('flows/test.json','native-flows.json'),('flows/trial-real-defeat.png','trial-real-defeat.png'),('sim-own/story-regressions.json','sim-story-regressions.json'),('controller.py','controller.py'),('showcase.py','showcase.py'),('native_session.py','native_session.py'),('actual_audio.py','actual_audio.py'),('av-sync.py','av-sync.py'),('export-public.py','export-public.py'),('final-smoke.py','final-smoke.py'),('webkit.py','webkit.py'),('flows.py','flows.py')]:
 shutil.copy2(q/src,o/dest)
qa=f'''# F.2.6 古木灵鹿首领战验证

试玩：[直接首领试炼](https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-6&mode=guardian) · [完整第一关](https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-6)。运行源码53176f1c19f10833627a6b1d57d8e9788efa62fc，27个公开资源SHA逐项一致。记录与原速录像：[evidence/guardian-f2-6/](evidence/guardian-f2-6/)。

两招共用实际判定几何：0.9秒蓄势；冲锋沿锁定直线最多240、半宽34、0.55秒，提前按障碍/边界截短，收势1.1秒；踏击固定圆心155，收势1.05秒。过短冲锋路径会退化为踏击。伤害区域与玩家脚底半径15做圆盘相交，脚底压线仍可受击；每招最多一次有效伤害。保留首领130生命、23基础伤害和不受普通击退/硬直。原画站姿/低头姿态配合重心、持姿和少量蹄尘/苔叶，不改镜头/人物比例。新音效走实际masterGain并录入实玩音轨。

正式trial模式从0秒开始，不伪装成已完成前半关：固定六次普通修行，经共享应用路径得到七阶、118生命、4近战/5技能伤害/1护甲。首领与普通第一关共用行为和判定。暂停/结果可切回一阶正常第一关；正常65秒精英、150秒且已击败精英的首领门槛、宝箱、五阶段保留。摇杆、普攻两个模块/8动作帧资产与清霜破模块/3素材共9项字节不变，approved-asset-regression.json。

独立CPU21/21：胶囊侧边/端帽±epsilon、相对扫掠、单招唯一伤害、障碍/世界截短、短路退化、固定圆心、蓄势不追转、两种收势可真实反击、major免打断、升级冻结、真实胜负与重开、story门槛，以及旧普攻/清霜破对照。首跑5处QA helper问题（.22浮点末碎步早于命中门槛、踏击fixture初始超触发距离）已保留工作区，修正测试而未改runtime。实现契约13/13、原关13/13、普攻11/11；原关三次纯正常API与真实升级CPU通关168.617/177.683/169.983秒，最终main源码重绑定回归也通过。渲染9/9、音频调度mock8/8，明确均非浏览器实听或实体手机。

公网Linux Chromium软件Canvas2D、390×844 DPR1，正式试炼URL、真实CDP触屏摇杆/按钮，无游戏状态赋值。最终控制器在chase统一保持115–135距离，不读隐藏nextAttackKind选站位；只在可见预警后依形状横移/后撤。连续25秒HP118，两招均见成功躲避及收势出剑扣血；继续正常操作{t:.3f}秒胜利、HP{hp}。主窗口活跃{fps:.3f}FPS、首领出招阶段{attackfps:.3f}FPS，P95 16.7/16.8ms，最大单帧83.4ms；0脚本错误/运行请求失败。数据窗不是声称始终60FPS。另会话原生暂停冻结/恢复、重开、真实败北21.699秒、trial↔story切换通过。WebKit六项通过：390×844 DPR2、844×390与568×320、危险区几何、字体/技能与暂停重开；WebKit摇杆是可信pointer拖拽兼容，按钮是native tap，不冒称该浏览器有原生多指拖拽。

初次近身站住的25秒有三次踏击受伤（118→96→74→52），继续37.882秒胜利HP30，留local-first-stomp-hit-attempt.json。第二次提前留距后前三次两招都能躲，后来障碍附近短冲锋退化踏击仍受伤，33.065秒胜利HP52；该本地控制器仍读取nextAttackKind选站位，如实留local-attempt.json，不能当作最终纯读招路线。最终公网统一距离路线单独记录。贴身重叠后才看到踏击再起跑，0.9秒不保证足以离开区域；要提前留出身位，这不是把不可达情况归因反应慢。

原速录像{v['actualFormatDurationSeconds']:.3f}秒H264/AAC48k双声道，390×844、编码25FPS；数据窗25秒，导出取共同音画范围。录制真实WebAudio master输出，片前capture-only音与DOM色条只用于两条实际编码流对齐，正式片已移除；修正host估计约312ms，量化误差≤40ms，游戏音轨RMS0.00942，没有离线添加游戏声音、变速或改时钟。首尾及两招正常画幅已目视确认，无调试面板或校准条；video-info.json/av-sync.json/guardian-touch-25s.mp4。

交付前重新打开无固定seed公开入口，原生触控请求DPR3并确认游戏上限DPR2、F.2.6及两个新模块、暂停冻结、trial七阶→story一阶→trial七阶、双指移动施法、移动190.08与松手停止全部通过，0错误/失败，public-final-smoke.json。云端模拟与WebKit兼容，不是iPhone或微信实体真机测试。

以下F.2.5及更早记录保留为历史，不作为本轮性能。

'''
p=root/'forest-sample/QA.md';p.write_text(qa+p.read_text())
state=f'''# 凤鸣山门｜项目状态 V1.51

森林F.2.6（2026-11-30）：用户授权下一阶段，升级古木灵鹿首领战。当前快捷试玩 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-6&mode=guardian ，完整第一关 https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-6 。锁定直线冲锋/固定圆心踏击，0.9秒预警、真实障碍截短/逐步扫掠、一招一次伤害、1.1/1.05秒收势反击；原画压头/持姿、局部蹄尘/苔叶及真实阶段音效。正式首领试炼从0秒、固定六修行七阶开始，与story共用首领；暂停/结果切换，普通第一关门槛/奖励/流程保持。已定稿普攻与清霜破等9项模块/资产字节不变。运行源53176f1、27公开资源SHA全匹配。独立CPU21、实现13、原关13（3次纯API完整胜利）、普攻11、渲染9、音频mock8通过；公网原生25秒统一距离读招两招均躲避/反击，继续{t:.3f}秒真实胜利HP{hp}；活跃{fps:.3f}/出招{attackfps:.3f}FPS，0错误/失败。真实败北/暂停重开/两入口、WebKit六项、最终DPR3请求封顶2双指移动施法复开通过。云模拟，非iPhone/微信真机。真实游戏音轨原速{v['actualFormatDurationSeconds']:.3f}秒/25编码FPS录像、整屏/逐项数据在forest-sample/evidence/guardian-f2-6/，QA.md含首段近身受击及完整边界说明。以下V1.50及更早历史保留。

'''
p=root/'fengming-v2-scene-a/project/PROJECT_STATE.md';p.write_text(state+p.read_text())
print('state V1.51 / QA F2.6 / evidence finalized')
