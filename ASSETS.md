# 美术与声音

## V5.0 三击连段

`src/render/chain-keys.ts`原创制作16人各两招的准备、接触与折回姿态：拳击直拳/摆拳、相扑双掌、泰拳膝肘、八极肘靠、腿法旋踢与柔道/摔跤绊足等，共32个续击动作。沿用角色各自的架势、服装、人体比例与灰阶绘制器，手、脚、肘、膝、肩触点绑定`src/combat/chain-data.ts`的有效轨迹；没有新增拼接图片或AI角色图。

表现状态区分第一、第二、第三击，连段转场参与既有姿态插值；KO读取接触时保存的阶段，保持真正的终结动作。仍只复用两张运行时画布。续击/命中数/伤害读数使用现有字体和DOM/CSS，HUD按双方镜像并适配390px。

第二击采用直击声音层，第三击采用重击声音层、10F命中停顿、像素粒子与击退。终结技不额外全屏反色，以保留像素轮廓和动作细节；声音仍由现有Web Audio程序合成，无新增音频文件。

## V4.0 防守时间条

HUD在双方生命值下方增加镜像防守储备条，统一灰阶、低量条纹和耗尽虚线框，显示剩余秒数。由DOM/CSS读取固定模拟状态，无新增图片或角色动画；镜像填充和窄屏布局独立于战斗判定。

## V3.9 投摔接触表现

五投抓手前伸至48px，与58–66px中心距抓取范围保持可见接触。擒的投空暴露框宽72px、结/搏76px，伸出的手部仍可被反击。起手/有效/收回帧数和投掷第16帧落地伤害保持，沿用同一骨架和离散灰阶，无新增图片资产。

## V3.7 八名新角色

`wave-keys.ts`独立制作咏春短拳、太极开合、劈挂抡臂、螳螂钩腕、萨瓦特收膝刺踹、柔道刈足转背、西拉特矮步和自由式摔跤抱腿抱腰。48招均有准备、接触和回收姿态，有效接触点绑定战斗轨迹。

`wave-fighters.ts`绘制短盘扣夹克、宽袖长衫、长臂无袖短褂、钩腕袖口、亮边踢靴、厚道服黑腰带、头巾腰布、连体摔跤服和护耳。服饰随同一组人体关节连续绘制，统一离散灰阶；不是图片拼接。柔道转背显示背部缝线及织布背片，摔跤使用低重心合手与肩背发力。

`wave-ceremony.ts`新增八组开场/获胜，包含合掌归架、圆臂分掌、抡肩致意、钩腕点足、触靴归脚、整理衣襟鞠躬、掌触胸后撤与屈膝拍胸举臂。`throw-motion.ts`区分四种新投姿态，投技身份由逻辑记录，落地时序由固定帧驱动。

## 原创角色

`src/render/motion.ts` 定义统一骨架与阶段，`src/render/style-keys.ts` 定义原有三种格斗体系的十八招关键姿态；`expanded-keys.ts`、`expanded-fighters.ts`、`expanded-ceremony.ts` 分别制作新增五人的动作、服饰与回合演出，`src/render/presentation.ts` 管理只读过渡和插值，`src/render/fighters.ts` 用同一套人体比例、关节和着色规则制作八位格斗家的像素纹理。白使用浅色道服、深色头发和黑腰带；墨使用深色服装、浅色头发与拳套；岩使用宽身裸躯、廻し、发髻与裸足，四肢和腹部采用厚实轮廓。同角色镜像战使用明暗备用配色，角色身体锚点与判定规则保持相同。

每位角色包含待机呼吸、前进、后退、蹲下、起跳、空中、落地、站防、蹲防、站姿与低姿受击、倒地、KO，以及五种地面攻击与空中攻击的前摇、逐帧有效与收回动作。远侧肢体先绘制，随后绘制裤装褶皱、躯干、衣领、腰带、头部、发带、面部、前侧肢体与手部绷带。所有动作来自同一份源数据，没有用多张 AI 图片拼接角色动画。

当前使用统一 288×192 透明纹理，水平中心 x144、脚底 y160。水平翻转不会移动角色的世界锚点。输出统一离散灰阶并移除半透明抗锯齿边缘；384×216 原生画面在桌面整数倍缩放。

V2.1 起运行时复用两张角色画布，只有四舍五入后的像素关节变化才重新绘制和上传。帧截图仍可供训练调参核对；正常移动、蹲防、跳跃和收招采用连续姿态，保持统一离散灰阶。

有效帧的手、脚或肩部位置直接读取对应角色招式的 `path`，判定中心也读取同一轨迹；动画不驱动战斗，战斗帧选择动画。调参时同步重建纹理，防止旧动画缓存与新帧数不一致。没有逐张生成的 AI 角色动画。

V2.2 的 `src/render/ceremony.ts` 复用同一骨架，制作白的抱拳点头开场与举拳胜利、墨的护腕整理开场与抱拳胜利。`Pose.turn` 区分正面衣领与背部缝线、面部朝向；转身后蹬伸腿点直接绑定攻击轨迹，先收膝再回正。扩大画布留出脚尖与举拳空间，战斗朝向仍由固定状态机决定。

V3.1 的白包含提膝横踢、踏步侧踹、高位前踢、胫部截踢、转身后蹬与腾空侧踢；墨使用拳架与拳套，下潜腹钩维持双脚着地，撤步抄钩曲肘回击。岩以张掌和低重心宽架为基础，推掌伸臂、押击前倾，前侧肩部接触点来自同一攻击轨迹。角色卡片由同一绘制器制作；镜像战保留明暗备用配色。岩开场拍手沉腰，获胜单掌高举，演出按角色身份选择。

## V3.5 新增五人

烈使用裸躯、泰拳短裤、拳踝绷带与高架势；岳使用短袖盘扣服、宽裤和布鞋；凛使用短发、深色道服和浅色腰带；弧使用卷发、无袖上衣、宽裤和绳带；擒使用紧凑体型、侧条短裤与短拳套。服装沿同一关节绘制，镜像配色只改变服装明暗。

肘击固定肘尖轨迹并折回前臂；膝击固定膝部并保持折腿；腿法仍先提、再伸、再收；弧手撑落地后旋转，低姿准备在受击框缩小前完成，伸腿时扩大真实暴露范围。投掷双方使用专用姿态序列，伤害只在落地前结算一次，所有位置由固定逻辑驱动。

五人各有合掌举架、抱拳沉身、鞠躬入架、触地起势或整理拳套开场，以及交臂致意、抱拳、鞠躬、手撑倒立和举拳胜利。弧的手撑庆祝收回后回到站姿；胜利演出不改变战斗数据。

## V3.6 动作与投空衔接

所有角色的起手伸展在3–6帧内平滑进入实际接触；脚与膝先折回，拳、肘与肩先经过回收姿态，再归架。行走脚位保留角色自身站距，举防、下蹲和回架延长表现过渡，受击瞬间保持明确反馈。逻辑有效段、接触轨迹与Hitstop不由动画反向控制。

擒投空前28帧保持前探失衡，实际伸出的身体进入暴露受击框，再完整回收；手部触点在腰部高度。投掷落地与第16帧伤害同步，被投者从落地姿态直接进入倒地或KO，24帧投段完成后释放双方。

## 天台道场

- 生产素材：`public/assets/rooftop.png`
- 制作工具：内置 Image Gen
- 类型：原创黑白雨夜天台环境，生成后作为静态场景使用
- 游戏在启动时将环境采样到 384×216；动态雨滴、地面接触阴影与命中粒子由游戏绘制。
- HUD、文字、按钮、角色、碰撞与战斗状态均独立于环境图片。

生成提示词：

> Use case: stylized-concept. Create a production background asset for an original 2D monochrome pixel-art fighting game called ONE INCH. Landscape 16:9 image. No characters, absolutely no text, no UI, no logos. Scene: abandoned Japanese rooftop martial arts courtyard in a rainy industrial city at night. Flat side-on camera for fighting, pixel-art only, sophisticated 1990s arcade composition. Strong black, white and neutral gray palette, no colors. Foreground ground/platform occupies bottom 22%, a wide horizontal concrete training floor with puddle highlights and a subtle thin white horizontal edge, flat walkable line at 78% height. Background: tall dark rectangular building silhouettes, pipes, rooftop water tank, distant antennae, a large faded white moon behind rainy clouds at left, single huge circular ink brush ring painted faintly on central concrete wall, chainlink fence along rear, hanging cables and a vertical backlit blank sign at right. Detailed but restrained clustering of square pixels, deep blacks, atmospheric dithering with crisp pixels, 640x360 style upscaled consistently. Middle central 60% must remain dark and uncluttered so white fighter sprites read clearly; large darker negative space across top for game HUD implemented in code. Very high quality authored indie arcade atmosphere. Entire canvas must be environment art, no borders, no mockup.

## 声音

`src/render/audio.ts` 使用 Web Audio 的噪声、滤波器与振荡器即时合成。包含六种输入不同音高 / 时长 / 滤波的挥击与命中，并根据角色调整重击/快攻音高、格挡、起跳、落地、开局和 KO；无外部音频文件与版权采样。

## 字体

- Noto Sans SC：游戏用字子集，随附于 `public/assets/fonts/chinese-0.woff2`。
- Barlow Condensed：英文与数字，随附于 `public/assets/fonts/display-*.woff2`。
- 两款字体采用 SIL Open Font License 1.1；授权原文随附于同目录 `OFL-*.txt`。
- 来源：[Google Fonts 仓库](https://github.com/google/fonts)。游戏运行时不请求 Google Fonts。

运行时画布刷新参考项目所用的 [Phaser 3.90 CanvasTexture 源码](https://github.com/phaserjs/phaser/blob/v3.90.0/src/textures/CanvasTexture.js)。
