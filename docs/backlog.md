# LearnNest 待办（尚未实现）

来源：docs/architecture.md I 节与 2026-12-13 讨论。已做的 MVP 见 PR 3–6（标准模式/掌握度/诊断、学校进度/复习/错题本、幼儿模式、裁剪+遮挡）。

## 一、已确认的后续项
- **多设备同步**：已做（见 docs/accounts.md 末节，迁移 0010）。未做：已存在档案的设置字段合并（目前本机设置优先）。
- **兴趣主题（后续）**：目前仅 4 个文字题型（矩形周长/面积、逆向周长/面积）有足球/动物/太空模板变体；其余题型与 AI 生成情境待做（不得发送姓名/ID）。
- **JSON 导出备份**：已有整库导出/导入 + 单孩子导出/导入（换设备）；`migrateBackup` 为版本迁移钩子（目前仅 v1，未来升级时在此补）。
- （已做）头像进入：孩子点自己的头像即可进入；家长可给孩子设 4 位码（可选）、选头像、移除码。
- **计划复盘（后续）**：已做 3 周一次的规则建议（加/移除概念、卡住提醒，家长确认）；未做按分数自适应间隔、孩子侧提醒徽标。
- **AI 诊断与 OCR 拦截（已做，待真机/真 key 验证）**：`src/lib/ai/`（可插拔 provider、Gemini REST、管线）+ `src/lib/ocr.ts`（Tesseract.js 本地识别，命中孩子名/家长登记词即拦截，容忍 1 字符误识）。默认关闭；key 仅来自 `npm run dev` 的 `.env`（`VITE_GEMINI_API_KEY`，生产构建强制置空）或家长页输入（存 localStorage，不导出）；AI 只建议概念，家长勾选后才进计划。**未验证**：对真实 Gemini 的调用（只做了 mock；模型别名 `gemini-flash-latest` 与免费层条款待核）、Tesseract 在真机浏览器的首次语言包下载（需联网，之后是否离线缓存未测）。**未做**：OCR 自动框选建议遮挡区域。
- **公开版**：服务端二次检测、付费无留存接口、隐私政策与一键删除；公开前换付费层/合规供应商并重评 GDPR/CNIL。
- **freemium**：免费=基础练习；付费=上传诊断、个性化计划、家长报告。

- （已做）每日目标（软提示，孩子页显示进度并在达成时提醒）与家长周报（`engine/report.ts`，家长页含打印）；周报建议为规则生成，未自动改计划。

## 二、本轮实现中留下的缺口
- **年级标签需核对官方大纲**：概念 `grade` 为按常识标注，与 `curriculumRefs.verified: false` 同属未核实。
- **入门诊断**：目前只覆盖数学；无“重做/家长确认诊断结果”入口；结果以 `baselines` 表保存，家长页未展示。
- **孩子提议**：家长面板有待确认列表，但无提醒/徽标。
- **错因**：模板 `traps` 里几乎没有 `reading` 类陷阱；`other` 保守归为“概念”；错题本只能跳到整个活动，不能精确重做原题。
- **间隔复习**：沿用 [0,1,7,30] 天固定间隔，未按分数/错因自适应。
- **幼儿模式**：（已做：≤6 岁孩子直接从幼儿关卡开始；学龄解题步骤已覆盖 9 个几何题型，其他科目暂无）幼儿模式的首页/导航尚未单独精简；选项语音（点数字时读出）未做。
- **上传遮挡**：仅导出到家长页本地预览/下载，未接入 AI 诊断流程；尚无针对遮挡流程的组件级/E2E 测试（只有纯逻辑单测 + 一次手工浏览器冒烟）。
- **分支栈**：PR 2（仅文档）合并被自动模式拦截，批次 PR 叠加在其分支上，需按 PR 2 → 3 → 4 → 5 → 6 顺序合并并逐个改 base。
- **预生成音频**：`static/audio/manifest.json` 缺失时控制台 404（回退到浏览器语音，既有行为）。

## 三、英语跟读（2026-12-14）
- **已做**：`/enfant/[id]/repeter`，TTS 朗读句子，按住按钮用 Web Speech API（en-GB）跟读，`src/engine/readAloud.ts` 逐词比对（LCS，忽略大小写/标点）给 1–3 星，红词可点击重听，结果以 `inputMethod: 'voice'` 记入概念 `en.repeat`。家长页注明录音由 Chrome 送 Google 识别。
- **未验证**：真机 Chrome 的识别效果（孩子口音、平板麦克风）与联网要求；只做了评分逻辑单测。
- **后续**：换成本机开源音素/语音模型（如 whisper.cpp 或 wav2vec2 的 WASM 版）做离线、按音素评分；按住说话改为自动静音检测；句库目前仅 14 句。

## 四、语音老师环节（2026-12-14）
- **已做**：练习中按家长设定的百分比（孩子设置里的滑块，0–60%，默认 20%）穿插「语音段」：语音说明“不用看屏幕”并读题和选项，屏幕换成低亮度静态护眼画面，孩子按住按钮说出答案（Web Speech，fr-FR / 英语课 en-GB），`src/engine/voiceTurn.ts` 把所说内容对上选项（数字可说数字或法语/英语数词）；答案以 `inputMethod: 'voice'` 记入。听不懂两次或点“看屏幕”则恢复屏幕。语音段只用于有文字/数字选项的选择题，图形、拖拽、填数字题仍在屏幕上。
- **未验证**：真机语音识别与麦克风权限、护眼画面的实际观感；浏览器不支持识别时语音段自动关闭（占比视为 0）。
- **后续**：听写（孩子在纸上写，家长或孩子点对错）；自动接着听（等朗读结束后自动开始识别，免按钮）；填数字题的口答；对话式多轮脚本；拍照识别手写需要 AI，未做。

## 五、批 3：法语与其余科目大纲（2026-12-14）
- **已做**：新科目「法语」（`content/french/`，22 个知识点 CP–6e，每个 10 道选择题，涵盖语法、变位、拼写、词汇）；`content/syllabus/` 增加法语 cycle 2–3、数学 cycle 4（5e–3e）、Questionner le monde（cycle 2）、科学与技术（cycle 3）、历史（cycle 3）、外语（cycle 3）条目，家长页按年级的必修科目逐科展开显示，标 ✅ 的有练习，标「à vérifier」的来源不完整或凭记忆。
- **改动**：`hi.prehistoire`、`hi.antiquite` 年级从 CM1 改为 6e（对照 cycle 3 历史主题：史前和古代在 6e）。
- **未读/未做**：幼儿园（cycle 1）attendus、cycle 2 几何与数据、CE2 量与测量、地理、EMC/艺术/音乐/体育的具体条目、cycle 4 其他科目（物理化学、SVT、技术、第二外语）的条目与练习。cycle 4 数学的年级归属是从文本顺序推断，需核对。
- （已解决）关卡原先全科目混排解锁，现已按科目独立解锁，见第六节。
- 法语题库为我按大纲编写，建议家长抽查；多数题答案由声明式题库判定。

## 六、按科目设置与混合练习（2026-12-14）
- **已做**：每个科目有独立的关卡路径（`subjectJourney`），互不卡住；家长页每个孩子可开/关每个科目并设优先级（高/中/低，权重 3/2/1）；孩子首页的「Jouer」按优先级在已开启的科目间混合，选择依据是最近 30 次作答的科目占比（`engine/subjectPlan.ts` 的 `pickMixed`）；关掉的科目不显示科目入口和关卡图。复习与语音段沿用原有逻辑。
- **未做**：优先级只是相对权重，没有“占比 %”精确值；没有每科每日时长上限；关掉科目后已有进度保留（只是不显示）。

## 七、家长页整理（2026-12-14）
- **已做**：家长首页只留孩子卡片、「添加孩子」和一个折叠的「Sauvegarde et données」（全家导出/导入/快照）；孩子页分 4 个标签：Aperçu（今日摘要、周报、需要关注的错误/错题、折叠的掌握度表与近期记录）、Programme（年级与模式、科目开关与优先级、题目主题、学校进度（折叠）、计划回顾（折叠）、官方大纲（折叠））、Réglages（头像、性别、时长/目标/语音占比、英语语言、孩子密码）、Avancé（上传遮挡与 AI 诊断（折叠）、单孩子导出/清除/删除）。功能没有减少，只调整位置。

## 八、补齐「Bientôt」科目的题（2026-12-14）
- **已做**：新科目「地理」（10 个知识点，CE1–6e）和「公民教育 EMC」（10 个，CP–6e）；科学补 9 个（CE1–6e）、历史补 9 个（CM1–6e，覆盖 cycle 3 九个主题）、英语补 9 个（问候、学校、食物、房子、月份、have got、can、疑问词、介词），每个 10 题。大纲条目里相应的 attendus 已链接，地理条目标「à vérifier」（来源是综述，不是原文）。
- **体育、艺术、音乐**：不适合在平板上练，保持 Bientôt，需要时可标为线下科目。
- **未做**：幼儿园、cycle 4 其他科目、cycle 2 几何/数据；各科题量仍是每个知识点 10 题，家长抽查建议。

## 九、学习世界地图
- 已做：浮空岛首页、锁/星数/完成状态、云/太阳动画、减少动画开关、图片插槽（见 docs/world-map.md）。
- 未做：宝箱开启动画、岛间小人沿路移动动画、真机平板性能实测；岛位置固定为 7 科，新增科目需在 WorldMap.svelte 的 SPOTS 增加位置。

## 十、英语跟读：本机识别回退
- Web Speech 报 network/service-not-allowed 或连续两次静默 → 自动切到本机 Whisper tiny.en（transformers.js，模型首次从 HuggingFace 下载约 40 MB 并缓存）；家长页「Reconnaissance vocale」可强制本机模式、测试麦克风。仅英语；法语语音答题在本机模式下不可用。
- ONNX 的 .wasm（27 MB）超过 Pages 单文件 25 MB 限制：`postbuild` 从 build 中删除，运行时从 jsdelivr 加载，SW 预缓存已排除；离线时 wasm 靠浏览器 HTTP 缓存（不保证）。
- 未验证：真机（华为平板）识别效果与速度、jsdelivr 上该 dev 版本路径、HuggingFace 下载。验证：平板上家长页点「Tester le micro」，再进跟读按住说一句，首次会提示加载（需联网约 1 分钟）。

## 十一、整体分析与改进队列（2026-12-14，按优先级）
1. （已做）**PIN 恢复码 + 修改 PIN**：家长页「Code oublié ?」输入恢复码（XXXX-XXXX，仅存哈希）后设新 PIN，不动孩子数据；设置页可改 PIN/重新生成恢复码；未建恢复码时首页提示。老家庭需先进入家长页生成一次。
2. （已做）**题库抽查页** `/parent/questions`：列出全部 1371 道选择题与正确答案，可按前缀筛选/搜索，需先在本次会话解锁家长页。未做：标记「有误」并导出清单。
3. **错题本精确重做**：现在只能跳到整个活动，应能按原种子重做该题。
4. **控制台噪音**：`static/audio/manifest.json` 与 `static/world/*.webp` 探测在线上 404（功能正常但日志脏）；改为构建期清单或 HEAD 探测。
5. **测试缺口**：无组件/E2E 测试；可把本轮用的 Playwright 冒烟（建档→孩子页→跟读回退→PIN 恢复）放进 CI，并在 deploy 前运行。
6. **听写（纸上作答，孩子自评）与自动接着听**：见第四节。
7. **离线 wasm**：本机识别的 ONNX wasm 靠 CDN/HTTP 缓存；若要保证离线，需自托管（>25 MB，需拆分或放 R2）。
8. **世界地图**：宝箱/小人动画；用户已在 CLI 做 3D 小鸭改版，后续动画改动前先拉最新 main，勿覆盖。

## 十二、五项修改（2026-12-15）
- 宠物：默认名 Couyaya；2D 小鸭（`Mascot.svelte`）与宠物页 3D 小鸭（`duckModel(level)`：蛋→caneton→béret→墨镜→围巾→披风→皇冠；首页的 3D 鸭保持原样）随等级成长。
- 家长页新增「Progrès」标签：14/30 天对比（每个工作日错题数、正确率）、每日对错柱状图、按学科的强项/弱项（≥3 次作答，≥80% 强、<60% 弱）、按学科分组的掌握度表。引擎：`engine/subjectReport.ts`。
- 常错题型加频：同一活动内，近 40 次作答中错 ≥2 次且错误率 ≥40% 的题型，约 40% 的概率被优先抽到（`engine/weakTemplate.ts`）。单模板选择题内部按题目加频已做（约 30% 概率重出最近首答错的具体题，`weakKeys`）。**未做**：跨活动加频。
- 不看屏幕的题：始终有「J'ai besoin de voir l'écran」大按钮；识别报错立即回到屏幕；连续看屏幕 2 次则本次会话不再出语音题；家长页显示本机语音题数与看屏次数（localStorage，非孩子数据）。

## 十三、跟读改为点一下（2026-12-15）
- 跟读与语音题都改为「点一下开始」，静音 1.3 秒后自动停止（再点可提前停；7 秒没说话视为没听到；最长 12 秒）。本机识别直接读麦克风 PCM（不再用 MediaRecorder 解码）。
- Web Speech 在 1.5 秒内无声结束或报 service-not-allowed 时，自动无缝切到本机识别；模型下载进度（百分比）与错误详情显示在跟读页「Problem? (for parents)」。
- 未验证：真机（华为平板）、HuggingFace/jsdelivr 的实际可达性与模型推理速度；沙箱只验证了切换流程与下载失败时的提示。

## 十四、公开化准备（2026-12-15）
- 已做：落地页 `/decouvrir`（新访客在 `/` 先看到介绍）、三份法律页、家长「Pour bien démarrer」引导、`docs/publication.md` / `a-verifier.md` / `licences.md`。
- 待用户：补全 `src/lib/legal.ts` 的发布者信息；律师审阅法律页；核对 `a-verifier.md`；确认 logo/APK 来源；多设备实测。
- 待决定（需后端）：账户、邮箱找回、邀请码访问控制、AI 统一管理 key 并收费；AI key 目前保持现状（构建不含 key，家长在设备上自填，默认关闭）。

## 十五、账户后端（2026-12-15）
- 已做：Pages Functions + D1 API（邀请码、邮箱验证码登录、会话 cookie、管理接口、AI 转发与每日限额）、`/connexion`、`/admin`、门禁（`GATE=on` 才生效）、AI 在有账户后端时走服务器。说明与用户命令见 `docs/accounts.md`。
- 已做（后续）：账户自助删除（`/api/account/delete` + 家长页入口）、AI 使用同意勾选、`docs/rgpd-registre.md`。
- 未做/待办：云同步、支付、真机/真 D1/Resend/Gemini 联调。

## 十六、backlog 批次（2026-12-15）
- 幼儿「认颜色」题型 `toddler-color`（概念 `eveil.couleurs`，活动 `e13-toddler-couleurs`）。
- 错题本精确重做：`…/{activity}?redo={instanceId}`，原题原样出现，答对后该错题记为已解决。
- 听写与听力（本机朗读，不依赖 GMS）：法语 `fr-dictee`（题干不显示词，只朗读 `say`）、英语 `en-listen`（`listen: true` 隐藏单词文字，只听后选图）。题库项支持 `say` / `listen` 字段。
- CI 冒烟：`scripts/smoke.mjs`，deploy 前对本地预览、deploy 后对线上各跑一次（13 项：页面、manifest、logo、字体、图标、og、webp、动画 JSON）。
- 样式：`.chip`、家长页标签。更细的首页/家长页版式未做。
- 未验证：真机朗读听写的发音质量；`say` 词表仅 23+47 项。

## 十七、联系/分享与内测五项（2026-12-15）
- 联系页 `/contact` + `POST /api/contact`（Resend，蜜罐 + 每 IP 每小时 5 条，未配置回退 mailto）；`Share` 组件（介绍页、家长页，系统分享/复制/WhatsApp/邮件/Facebook 纯链接）。
- 内测反馈（家长页 → D1 `feedback` → `/admin`）、Cloudflare Web Analytics（`VITE_CF_BEACON`，仅公开页，`spa:false`）、加密云备份（`backups`，AES-GCM + PBKDF2，上限 1.5 MB，恢复=合并）、每周邮件报告（`report_prefs`，GitHub Actions 周一调 `/api/cron/weekly`，家长开关 + 退订链接）、家长界面 fr/en/zh（`parent-en.yaml`/`parent-zh.yaml` 懒加载，`/parent` 与 `/admin` 生效，孩子页恒为法语）。
- 用户待办见 `docs/accounts.md` 末节：迁移 0002、`CRON_SECRET`（Pages + GitHub）、`CF_BEACON_TOKEN`、Resend。
- 未做/限制：备份超过 1.5 MB 只能走文件导出（可改 R2）；周报只在应用打开时更新摘要（≥12 h 一次）；公开页与孩子页不翻译；concept/act 名称在 en/zh 下仍显示法语；周报邮件为法语。
- 未验证：真 D1、Resend、Cron、Cloudflare 控制台。

## 十八、审计修复（2026-12-15，Muse 审计报告）
- 已做：孩子页不能改资料/家长码（仅可改伙伴名字，资料改在家长页「Réglages」）；建家庭要输两次码并立即显示恢复码；6 岁（CP）不再是幼儿模式（阈值 ≤5 岁），低于本班的活动变为「可选」不阻塞，「Jouer」从本班起；孩子只见星星，目标条随答题推进（每答 ≥30 秒记账）；孩子首页：地图 + 伙伴卡 + 一个「Plus」折叠，横屏两栏；家长页：PIN 卡片、提醒折叠、掌握度改列表、<20 条答题不显示百分比、单复数规则 `{n|单|复}`、vous；对比度（主按钮、页脚、岛名、商店价格）；返回按钮统一为胶囊；危险按钮红框。
- 未做/不采纳：见汇报；入口音乐默认保持开启（产品选择）；答题动画期间尺寸、听力喇叭按钮、装饰动画弱化、统一图标集、portrait 真机测试 → 待办。

## Avantages de forfait pas encore implémentés (interrupteurs seulement)
- `multi_device_sync` (synchronisation multi-appareils), `ai_explain` (explication par IA d'une erreur), `ai_generate` (exercices générés par IA selon les points faibles), `export_pdf` (rapport de période exportable), `exclusive_skins` (tenues/thèmes exclusifs), `priority_support`. Le serveur expose déjà `features` dans `/api/me` ; il reste à écrire la fonction et à vérifier l'avantage côté serveur/appareil.
- Le nombre d'enfants n'est vérifié que sur l'appareil (données locales) : suffisant pour l'offre, contournable par un utilisateur averti.

## Niveaux sans fin (tout-petits)
- `src/lib/endless.ts` : niveaux `inf-N` générés (5 modèles toddler en rotation, 5 questions, 4 réussies pour passer), difficulté +1 tous les 2 niveaux jusqu'à 6, puis niveaux infinis à difficulté maximale. Carte « Étoiles sans fin » sur l'accueil des 3–5 ans. Idées : modèles supplémentaires (suites, tri), niveaux sans fin pour les plus grands, récompense à chaque 5e niveau.
- Barème des points réduit (4 / 2) pour les essais après le 2026-12-15 18:00 UTC ; avant, l'ancien 10 / 5 (`legacy` dans `content/rewards.yaml`).

## Chinois (matière facultative)
- `content/chinese/` : 18 notions, 27 modèles, ~340 questions auto-écrites (QCM déclaratif, première option = bonne réponse) couvrant les mêmes points que le programme chinois (义务教育语文课程标准) et les thèmes des manuels 统编版 : chiffres, couleurs, animaux, famille, corps (maternelle), pinyin (initiales, finales, syllabes à lecture globale, tons), 识字 (caractères du 1er niveau), radicaux, contraires, mots de mesure, ponctuation, phrases, synonymes, vieux poèmes (古诗, domaine public), mots de liaison, figures de style, 成语. Aucun texte de manuel n'est recopié. Le contenu est généré par un script à partir de tableaux de vocabulaire : à relire par un locuteur natif avant de le présenter comme officiel.
- Désactivé par défaut (`OPTIONAL_SUBJECTS` dans `src/engine/subjectPlan.ts`), activé par enfant dans l'espace parents (Matières). Pas d'île sur la carte peinte (7 îles) : bouton « Chinois » sous la carte. Pas de voix (pas de Web Speech sur les tablettes sans services Google) : à faire plus tard avec des audios enregistrés.
- Idées : ordre des traits, écriture à la main, dictée audio, niveaux supérieurs (5e/6e du primaire chinois), version pour parents anglophones.

## Questions à glisser-déposer (fait)
- Types : `sort` (remettre dans l'ordre), `classify` (ranger dans des paniers), `match` (associer une à une, option « ombres »), déclarés en YAML (`sort:` / `classify:` / `match:` dans `templates.yaml`) ou en code (`src/modules/toddler.ts`). Moteur : `src/modules/drag.ts` ; composant : `DragBoard.svelte` (glisser, ou toucher puis toucher la case).
- Réponse = chaîne (ordre `a,b,c` ou `carte:panier`), jugée par le validateur déterministe.
- Pour 5 ans : niveaux `e14`–`e20` (dont puzzle `e19` et labyrinthe `e20`, `MazeBoard.svelte`) (maths), `sc-habitat`/`sc-repas`/`sc-croissance`, `en-match-*`/`en-order-numbers`. Idées suivantes : labyrinthe, puzzle à pièces, motifs à compléter par glisser.

## 中文科目改版（2026-12-16）
- 已做：中文题干/提示/反馈/TTS 全用中文（`content/chinese/zh.yaml`，zh-CN 语音）；60 张识字卡 + 6 张场景图放 `static/zh/`（懒加载，不预缓存）；新题型：听音选图、看图选字、找相同的字、儿歌听选、数字听选、看图认拼音、声母配对、偏旁归类、数笔画、组词、量词/反义/近义配对、句子排序、看图选句；古诗新增 6 句。5 岁可由家长页开启中文（默认关，年龄区间 3–7 的活动才出现）。
- 未做：笔顺跟写（需要第三方笔画数据 hanzi-writer-data，Arphic 许可，需在 licences 署名），现用数笔画题代替；中文接入出题 pipeline（lib.module 目前只写 fr.yaml，需支持 zh.yaml 与中文提示词）；未使用的卡片图：zh-scene 全部已用，60 张卡中 zh-wan/zh-dao/zh-zhuo/zh-yi-chair/zh-chuang/zh-bi/zh-deng/zh-qiu/zh-xuexiao 等暂未入题。

## 初中（collège）起步（2026-12-16）
- 已做：新题型「数字输入」（`units: []`，只填数字）与「分步计算」（`steps`，多格依次填写）；`src/modules/college.ts` 9 个 6e 数学模块（运算顺序、小数加减、比例、分数、倍数、带余除法、分步计算、三角形内角、三角形面积），6e 年级对家长页/建档开放（5e–3e 仍关闭，归为 CM2）。
- pipeline：`content-gen/gaps/college.yaml`（8 个 6e 数学 + 6 个 6e 法语缺口），`lines.yaml` 的 `college` 线（autoMerge 关闭）；workflow 默认 `line=auto`，小学缺口全部补完后才轮到 collège。
- 未做：6e 数学需要更多手写样板（几何作图类）；5e–3e；histoire-géo、SVT、physique-chimie；初中界面风格；初中英语。

- Code de la route (/code, app /code/app, accès par code d'invitation) : 39 questions originales (cible : ≥400 via pipeline, ligne `code`, jamais auto-merge, relecture humaine). Pas de copie de banques officielles/commerciales.
