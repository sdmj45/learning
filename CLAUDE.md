# LearnNest — CLAUDE.md

## 项目定位与技术栈
LearnNest：面向儿童的个性化、AI 辅助学习平台（首发：法语界面的数学几何模块，2 个独立孩子档案）。
技术栈：TypeScript + SvelteKit（静态输出）+ PWA（离线、IndexedDB 本地优先）；MVP 无后端、无账号、无 AI；以安卓 Chrome 平板为主测试目标。
架构评审见 `docs/architecture.md`。

## 核心目录结构
- `content/` 课程包 YAML（`math/`、`english/`、`science/`、`chinese/`（选修，默认关闭，由脚本生成，见 docs/backlog.md）：概念、活动、题型；`i18n/`；`rewards.yaml`）；新增学科要在 `src/lib/content/index.ts` 和 `src/lib/i18n.ts` 登记
- `src/engine/` 纯函数内核：掌握度、复习、错误统计、奖励、积分、闯关地图、推荐（无 IO/UI）
- `src/modules/` 题型注册表；`math-geometry/` 生成器与校验器；`quiz.ts` 声明式选择题（英语、科学）
- `src/lib/` 内容加载与校验、IndexedDB（Dexie）、i18n、语音朗读、组件
- `src/routes/` 页面：首页/建档、`enfant/`、`parent/`、`fiche/`
- `tests/` 单元测试

## 常用命令
- 单测（单文件）：`npx vitest run tests/math.test.ts`
- 全量测试：`npm test`
- 课程包校验：`npm run validate`
- typecheck：`npm run typecheck`
- build：`npm run build`；本地预览：`npm run preview`
- 生成法语音频（macOS）：`npm run audio`（改过 `fr.yaml` 后重跑）
- 部署（Cloudflare Pages，项目 `learnnest`）：`npm run deploy`（会删除 `static/audio/`，线上用浏览器朗读）
- 自动部署：push 到 main 触发 `.github/workflows/deploy.yml`（需仓库 secrets：CLOUDFLARE_API_TOKEN、CLOUDFLARE_ACCOUNT_ID）；线上不含 `static/audio/`
- lint：未配置

## 工作规则（省 token）
- 先用 grep/Glob 定位，只读相关文件；跳过 node_modules、dist、build、锁文件、生成物、数据目录。
- 长输出用 tail/grep 过滤，不整文件输出。
- 最小改动，只用局部编辑；不改无关代码、不做无关重构。
- 复杂任务先说方案再动手；破坏性操作先确认。
- 先跑相关测试，范围大或风险高再跑全量。

## 红线与约定
- 严禁输出或提交密钥/环境变量文件（.env、.dev.vars 等）。
- 不删除或修改平台验证文件；不覆盖无关改动。
- 网站 logo `static/couyaya-logo.png` 与 www.couyaya.com 一致，禁止替换、重绘或改成矢量版（用户明确要求）。
- 数学答案只由确定性校验器判定，AI 不参与判分；AI 负载不得含孩子姓名/ID/历史。
- 不绑定付费服务，不自动升级付费计划；AI 必须可关闭、可替换。
- 难度属于活动，不属于孩子；掌握度挂在概念（conceptId）上。
- 本项目已授权：改动完成且测试通过后直接 commit 并 push，无需再询问（2026-12-13 起）。

## 文档索引
- `docs/architecture.md` — 技术架构评审（含决策、数据模型、AI 架构、MVP 范围、路线图）、I 节个性化画像与上传诊断/隐私流程；按需读取相关小节，不要通读。
- `docs/world-map.md` — 孩子首页世界地图、图片插槽替换与关闭动画。
- `docs/content-packs.md` — questions des modèles déclaratifs découpées par matière et classe, téléchargées à la demande (à lire avant d'ajouter du contenu ou de lire `templates` en dehors d'une page de jeu).
- `content-gen/README.md` — 出题 pipeline（Gemini，GitHub Actions 每日/手动；lacunes 清单、autoMerge 按内容线配置）。
- `docs/backlog.md` — 尚未实现的后续项与已知缺口（新增功能前先查，避免重复）。

## 压缩上下文时
保留：已改文件列表、关键决策、测试结果、未完成事项。
