# 学习世界地图（孩子首页）

首页以「浮空岛」呈现各科：点岛进入该科关卡，家长关闭的科目或暂无关卡的科目显示灰色锁；每座岛显示星数与完成数，全部完成变金色并有 ✨🏆。组件：`src/lib/components/WorldMap.svelte`。

## 3D 场景与降级
默认用 three.js 实时渲染（`src/lib/scene3d.ts`，模型由代码生成，无外部模型文件），手指左右拖动可转视角。以下情况退回 CSS 绘制的静态地图：开启「减少动画」、没有可用的 WebGL、前几秒帧率过低（本次会话内记住，`sessionStorage: learnnest-3d-off`）、或放了自定义背景 `static/world/bg.webp`。

## 图标
孩子页面的 emoji 由 `E.svelte` 换成 `static/fluent/` 里的 Fluent 3D 图标（WebP 128px）（Microsoft，MIT，许可见该目录 `LICENSE.txt`）；清单在 `src/lib/emoji.ts`。

## 用自己的图片替换（插槽）
把图片放进 `static/world/`，存在即自动替换，不存在则回退到内置绘制：
- `static/world/bg.webp` — 整张背景（建议 1600×1000，横向，< 300 KB）
- `static/world/island-<科目>.webp` — 每座岛一张，透明背景（建议 512×512，< 100 KB）；科目：`math` `french` `geography` `emc` `english` `science` `history`

用 AI 生成时：岛屿图要求透明背景、正面略俯视、岛底在图下部；格式用 webp。图片会被 PWA 缓存，替换后需 `npm run deploy` 并刷新。

## 关闭动画
家长页 → 孩子 → Réglages → 勾选「减少动画」（`Child.reduceMotion`）；系统开启 `prefers-reduced-motion` 时也自动静止。

## 免费素材来源
只使用 CC0 或自绘素材（如 Kenney.nl、OpenGameArt 的 CC0 项）；使用前确认许可并保留来源记录。

## 当前素材（2026-12-15，Muse 生成的黏土风）
- `static/world/bg.webp`、`island-{math,french,science,geography,history,english,art,music}.webp`（`emc` 公民教育用 `civics` 岛；`art`、`music` 暂无对应科目）。有 `bg.webp` 时首页用静态图片版地图，3D 实时场景不启用（原有设计）。
- `static/clay/couyaya-1..7.webp`：宠物成长阶段（1 蛋、2 小鸭、3 贝雷帽、4 墨镜、5 围巾、6 披风、7 皇冠；`Mascot.svelte` 按等级映射，图片加载失败退回 SVG）。`/enfant/[id]/pip` 的 3D 鸭未改动。
- `static/clay/icon-{star,trophy,gift,lock,medal,chest}.webp`：替换 ⭐🏆🎁🔒🏅 的 emoji（`emoji.ts` 的 `CLAY`）；`chest` 暂未使用。`icon-gift` 已是真透明（蓝色礼盒）。成长阶段图为纯绿底色键抠图（#00FF00，去绿边），无缺口。
- 原图为 PNG（共 12 MB），已压缩为 WebP（共约 0.6 MB）。

## 第三批素材（2026-12-15）
- 反应姿势 `static/clay/couyaya-{happy,oops,thinking,celebrate,sleep}.webp`（绿幕抠图）：`Pose.svelte`。答对=happy、答错=oops、用了提示=thinking（题目页右上）；完成且未升级=celebrate；休息屏=sleep。加载失败退回 Mascot。
- `static/clay/hero-landing.webp`：`/decouvrir` 首屏横幅（替换原 3D 鸭）。
- 应用图标：`icon-192/512.png`、`apple-touch-icon.png`、`favicon-32.png`、`icon-maskable-512.png`（缩到 80% 并向外延伸背景）。原图四角是白色圆角外框，已用周围天蓝色补满。
- `static/world/island-sport.webp`：已就绪，体育科目开启后 `WorldMap` 会按科目 id 自动使用；目前没有体育科目，所以首页不显示。

## 第四批素材（2026-12-15）
- 科目练习背景 `static/bg/<科目>.webp`（1280×720，q60，约 15–25 KB）：练习页 `.subjectbg` 固定层，不透明度 0.32，位于内容层之下，仅练习页按科目请求（按需加载）；题目卡片本身不透明，不影响文字对比度。`emc`→`civics`；`art/music/sport` 暂无科目。
- 成就系统：`src/engine/achievements.ts`（纯函数 + `tests/achievements.test.ts`），规则见文件：首星、10 连对（首答）、连续 3/7/30 天、数学/法语各 50 题、3 门科目、全部科目、语音答题 10 次；孩子「我的资料」页「Mes trophées」展示，未解锁灰显。徽章图 `static/clay/badge-*.webp`。数据只由已有作答记录推算，不新增存储。
- 幼儿模式：答题页右上宠物换为 `couyaya-baby-{point,clap,wave}`（提问/答对/答错）；点数题的物品 emoji 经 `emoji.ts` 的 `CLAY` 换成 `obj-*.webp`（苹果、鱼、气球、车、球、花）。尚无「认颜色」题型，所以没有用到颜色识别场景。
- 插图（`Pose.svelte`）：empty-state（错题本为空）、loading（练习页加载）、offline（跟读页需联网提示）、time-limit（休息屏，替换 sleep）、parent-gate（家长密码页）。

## 第五批素材（2026-12-15）
- 装扮商店：`/enfant/[id]/boutique`；纯函数 `src/engine/shop.ts`（目录、价格、购买、穿戴、各成长阶段的锚点）+ `tests/shop.test.ts`。价格（星星）：星星眼镜 15、蝴蝶结 20、耳罩 30、书包 40、海盗帽 50、魔法帽 60，总计 215。星星 = 一道不同的题做对（重复做同一题不再给星），所以不能刷；可用星星 = 获得的星星 − 已买价格，已获得的星星总数、贴纸、等级不受影响。数据存在 `Child.owned / Child.worn`（可选字段，无需迁移，随备份导出）。每个部位只能戴一件（三件头部物品互斥）。显示由 `Mascot.svelte` 的 `worn` 叠加，位置按 7 张成长图的眼睛位置计算；帽子会盖住贝雷帽/皇冠。
- 季节装饰：`src/engine/season.ts`（12/1–1/6 圣诞，1/7–2/28 雪人，复活节前后 10 天，10/15–11/3 南瓜，6/21–8/31 夏天），显示在首页地图左上角。
- `gate-private` 门禁页、`parent-progress/strong/improve/settings`（家长页进度、优缺点图例、设置）、`og-share.jpg`（已加文字，`app.html` 的 og/twitter 标签）。

## 品牌与 UI 包（2026-12-15）
- 色板写进 `src/app.css` 的 `--couyaya-*` CSS 变量（navy/turquoise/red/yellow/bg/sky/success/error），旧变量 `--ink/--green/--paper/--warm` 指向它们；主按钮为青绿色，标题为深蓝，卡片圆角 2rem。
- 字体：Baloo 2 ExtraBold（SIL OFL，许可文件 `static/fonts/baloo2-OFL.txt`），自托管 woff2 拉丁子集（含法语重音，12 KB，`font-display: swap`），只用于标题和按钮；正文仍用原来的系统圆体栈。
- Logo：`static/couyaya-logo.png` 是网站（www.couyaya.com）使用的官方 logo，**不要替换或重绘**。
- 动画：`LottieOnce.svelte` 只在触发时动态加载 lottie-web 的 light 版（SVG 渲染，约 46 KB gzip）和对应 JSON（`static/anim/`：correct、level-up、chest-open）。关闭动画、系统「减少动态效果」、或 3D 降级标记存在时完全不加载。未使用 anim-confetti（已有 CSS 彩带）。
- emoji 图标：`static/fluent/*.png` 转为 128px WebP（1.3 MB → 0.26 MB）。
- 营销图（invite-card、social-square、social-story）不进网站，已放到 `/mnt/project-files/marketing/`。
- 练习页答案按钮用四种品牌色描边。其余页面（家长页、门禁页、结果页）通过全局变量、按钮和卡片样式统一，没有逐页重做版式。

## Accueil enfant : un seul « Jouer » (2026-12-17)
- Le bouton central suit la carte ; la carte terminée, il devient « Étoiles sans fin » (niveaux sans fin). Plus de carte « Jouer le niveau N » à côté.
- Le chinois (matière facultative, activée par le parent) est une petite île sous Couyaya (image `island-art`). Carte carrée ; Couyaya grandit avec son niveau mais reste proportionnée à la carte (unités `cqw`).
- La pastille de niveau de Couyaya n'est plus affichée sur la carte ni dans la carte de Couyaya : le niveau est écrit en toutes lettres (« stade N »).
- « Mon petit monde » regroupe la maison de Couyaya (jeu, évolutions, renommer ; gratuit) et le château (construit avec les étoiles).

## Château : construction en 12 étapes
Piste `BUILD_STEPS` (`src/engine/shop.ts`) : terrain vide → fondations → murs bas → murs hauts → charpente → tuiles → cabane (60, ouvre pièces et jardin) → maison de pierre (500) → pied de la tour (1000) → tour (2000) → château (5000) → chantier du palais (7500) → palais (10000) ; prix 5/8/12/18/25 au début, total 26 128 ⭐. Chaque étape = une image plein décor `static/castle/stage-NN-*.webp` (même parcelle que `garden-base`), le palais final = `castle-5-palace`. Les ids `castle:2..5` (anciens achats, prix payés conservés) sont gardés ; qui possède un décor/pièce/étape a au moins la cabane. Reste non branché (livré par Muse) : `deco-*` de chantier, `room-*-empty/furnished`, `furn-*` (voir /mnt/project-files/castle/).

### Salles meublées et décors de chantier
Les cinq premières salles (hall, chambre, cuisine, bibliothèque, trône) partent de `room-<nom>-empty` ; chaque salle a 3 meubles `furn-<nom>-N` (`FURNS` dans shop.ts, prix 20…140 ⭐, position par défaut x/y/size) posés en calques déplaçables ; les 3 achetés → `room-<nom>-furnished` (calques masqués, animation ✨). Salles 6+ : anciennes images. Jardin : +7 décors (`deco-wheelbarrow`, `brick-pile`, `flag-red/blue`, `banner-couyaya`, `torch-pair`, `crane`). Non utilisés : porte, fenêtres, cheminée, toit doré.

### Royaume sans fin et souvenirs de Mimi
Après le palais (`castle:5`), un nouveau terrain s'ouvre : château n°c, ids `k{c}:1..12`, images propres à chaque thème (`theme-autumn|ice|candy-stage-NN/palace`, `castleImg()`, cycle de trois ; terrain vide = `card-castle-empty`), prix +30 % par château ; la page Château montre « Mon royaume » (collection). Souvenirs de Mimi (`engine/souvenirs.ts`) : un cadeau tous les 25 ⭐ gagnés, déduit des étoiles, 36 objets (12 `home-*` + 24 `souv-<saison>-NN`), édition suivante (teinte) après 36 ; affichés sur la page Maison. Accueil : deux grandes cartes illustrées (« Mon petit monde »). Cartes d'accueil : `card-mimi-house`, `card-castle-empty`.
