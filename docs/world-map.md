# 学习世界地图（孩子首页）

首页以「浮空岛」呈现各科：点岛进入该科关卡，家长关闭的科目或暂无关卡的科目显示灰色锁；每座岛显示星数与完成数，全部完成变金色并有 ✨🏆。使用纯 CSS/SVG/emoji 绘制，无实时 3D，平板友好。组件：`src/lib/components/WorldMap.svelte`。

## 用自己的图片替换（插槽）
把图片放进 `static/world/`，存在即自动替换，不存在则回退到内置绘制：
- `static/world/bg.webp` — 整张背景（建议 1600×1000，横向，< 300 KB）
- `static/world/island-<科目>.webp` — 每座岛一张，透明背景（建议 512×512，< 100 KB）；科目：`math` `french` `geography` `emc` `english` `science` `history`

用 AI 生成时：岛屿图要求透明背景、正面略俯视、岛底在图下部；格式用 webp。图片会被 PWA 缓存，替换后需 `npm run deploy` 并刷新。

## 关闭动画
家长页 → 孩子 → Réglages → 勾选「减少动画」（`Child.reduceMotion`）；系统开启 `prefers-reduced-motion` 时也自动静止。

## 免费素材来源
只使用 CC0 或自绘素材（如 Kenney.nl、OpenGameArt 的 CC0 项）；使用前确认许可并保留来源记录。
