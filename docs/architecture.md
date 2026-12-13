# LearnNest 技术架构评审

> 日期：2026-12-13。免费额度数字核实于该日期，会变化；Gemini 免费层限额数字与数据使用条款**未能核实**，使用前需人工确认。法国数字同意年龄、GDPR 细节未核实，公开发布前需单独评估。

## 核心结论

**模块化方向正确，但规格书偏大：做「模块化单体 + 数据驱动课程包 + 本地优先（local-first）PWA」，AI 只作为可选增强，MVP 只做数学几何 + 2 个孩子档案。**

- 最大返工风险在三处：课程内容 schema（概念图谱）、掌握度/评估数据模型、孩子数据与 AI 的隔离边界。第一版就要定稿，其余可后改。
- 5 岁孩子不能靠通用 AI 与语音识别：浏览器语音识别对低龄儿童不可靠且多为云端处理，必须有「家长代录/点选图片」兜底；MVP 以预置音频 + 点选 + 线下活动为主。
- 零成本可行，但免费额度会变；Gemini 免费层数据条款对儿童数据不友好，所以只能发送去标识的题目文本，永不发送孩子身份和作答历史。
- 推荐栈：TypeScript 全栈；前端 SvelteKit（静态输出，PWA）；数据本地 IndexedDB 为主，Cloudflare D1/Workers 做可选同步与备份；课程内容为仓库里的 YAML/JSON 课程包；AI 经统一适配层，可随时关闭或替换。

## 已确认的 4 项决策（2026-12-13）

1. **MVP 无后端、无账号、无 AI，本地设备优先**：已接受。
2. **前端框架：SvelteKit（静态输出，TypeScript）**。理由：产物体积小，在安卓平板上更流畅；对 PWA 和离线友好；组件写法简洁，适合小团队维护。
3. **主要设备：平板，可能是安卓**：以 Android Chrome 为主要测试目标（语音识别仍作为可选项）；需申请持久化存储并提示定期导出备份；界面按平板触控尺寸设计。
4. **范围：目前仅家庭使用**：暂不做公开发布所需的 GDPR/儿童同意流程；若将来公开，需先单独评估。

## A. 架构评审

**结论：10 个概念分层适合作为「代码内的逻辑边界」，不适合拆成 10 个服务或 10 个包。** 一人/小团队维护，应是一个 TypeScript 单体仓库，按目录分模块，靠接口而非网络隔离。

**应保留**：数据驱动的课程包（与 UI 解耦）、学科模块接口、四种学习模式（Training/Mission/Challenge/Project）、多维掌握度、AI 可关闭。

**应合并/简化**

| 规格中的概念 | 建议 | 理由 |
| --- | --- | --- |
| Learning Engine + Assessment + Progress | 合并为一个纯函数库 `engine`（无 IO、无 UI） | 共享同一份掌握度状态，拆开只增加接口；纯函数最易测试 |
| Gamification | 订阅「学习事件」的小模块，MVP 仅星星 + 徽章 | 奖励规则用数据配置，不单独建系统 |
| Content Management | MVP 不做后台，内容 = Git 仓库里的文件 + 校验脚本 | 版本控制已满足需求，CMS 是最大的隐性成本 |
| 层级 Subject→Domain→Topic→Concept→Objective→Activity→Assessment | 用「概念图谱（DAG）」+ 一棵浅目录树 | 7 层树硬编码层级；真实依赖是多对多的先修关系 |
| 「学科模块接口」 | 拆成：声明式课程包（数据）+ 少量可选代码钩子（题型生成器/校验器） | 非数学学科多数不需要代码 |

**会导致昂贵返工的 5 个点（第一版必须定稿）**

1. **概念（Concept）是一等公民，与语言和课标解耦**：概念 ID 稳定、语言无关；课标引用（法国 CM2、中国年级）是概念上的映射表，不是树的位置。
2. **事件溯源式学习记录**：只追加不改写 `attempt` 事件（含题目版本、答案、耗时、提示次数、错误类别）；掌握度、复习计划、仪表盘都是可重算的派生视图。
3. **题目的「模板 + 种子 + 校验器」模型**：题目是参数化模板 + 确定性校验函数；AI 变体必须落到同一模板才可入库。
4. **孩子数据与 AI 的隔离边界**：AI 适配层只接收去标识的纯文本题目上下文，不接收孩子 ID、姓名、历史；边界在接口签名层面强制。
5. **本地优先 vs 云优先**：影响认证、同步、隐私；后期改几乎要重写，所以现在定（本地优先）。

**规格中的风险点**

- 「语音优先」在浏览器上不可靠（见 B、F）。
- 「同龄孩子能力不同」「选难度不惩罚」要求难度是**活动级属性**、掌握度是**概念级**状态——不要有孩子级的全局等级字段。
- 6 级难度（Facile…Défi Génie）建议只作展示标签，底层用数值难度参数（1–6 + 题目模板参数范围），便于以后调整。

## B. 技术栈对比与推荐

**结论：TypeScript + PWA，孩子的学习数据默认存在设备本地（IndexedDB），云端只是可选的家庭同步/备份；AI 与语音都是可插拔增强。**

### 核实过的免费额度（核实日期 2026-12-13）

| 服务 | 免费额度/限制 | 超额行为 | 对本项目的意义 |
| --- | --- | --- | --- |
| Cloudflare Workers Free | 10 万请求/天，每次 10 ms CPU | 官方页未写明，需查 Limits 页 | 家庭规模远低于上限；付费计划是独立的月费 $5 起，需主动升级 |
| Cloudflare D1 Free | 每天 500 万行读、每天 10 万行写、5 GB、10 个库 | 2026-09-01 起，超额后查询直接报错，次日 UTC 0 点重置，数据不受影响 | 不会自动扣费；但当天后端不可用，所以客户端必须能离线工作 |
| Firebase Spark | Firestore 1 GiB、每天 5 万读/2 万写；Auth 5 万 MAU；Hosting 10 GB | Cloud Functions、Cloud Storage、手机短信登录仅 Blaze（需绑卡） | 结构化存储和登录够用；但锁定 Google 生态，且服务端逻辑不可用 |
| 浏览器 Speech Recognition | Chrome/Safari「部分支持」，Firefox 默认不支持（caniuse） | — | 不可作为唯一输入 |
| Gemini API 免费层 | 限额按「项目」计，按模型不同，超限返回 429，RPD 太平洋时间午夜重置；官方说明限额不保证 | 升级需先在 AI Studio 绑定计费账户，不会自动发生 | **具体 RPM/RPD 数字和免费层数据使用条款未能核实**，开发前需人工确认 |

### 逐层选型

| 层 | 推荐 | 备选 | 不推荐的理由 |
| --- | --- | --- | --- |
| 前端 | **SvelteKit**（TypeScript，静态输出） | React + Vite / Next.js | Next.js 需要 SSR/服务器运行时，与纯静态 + 离线的目标冲突 |
| 离线/PWA | Service Worker（Workbox）+ IndexedDB（Dexie） | — | — |
| 数据库（客户端） | IndexedDB 为主库 | SQLite WASM（后期） | — |
| 后端/同步 | **MVP 可以没有**；之后用 Cloudflare Workers + D1 做加密备份/跨设备同步 | Firebase Spark | Firebase 可用但锁定供应商，不符合可移植要求 |
| 认证 | MVP：设备上「家长 PIN」切换家长模式，无账号；云同步阶段：家长用邮箱 magic link/passkey | Firebase Auth（5 万 MAU 免费） | 孩子永远不该有账号；不要用短信（需 Blaze） |
| 托管 | Cloudflare Pages（静态） | GitHub Pages | 两者都行；GitHub Pages 更简单且仓库已在 GitHub |
| 课程内容 | 仓库内 YAML/JSON + Zod/JSON Schema 校验，构建时打包 | 数据库存储 | 数据库存储丢失版本控制和可评审性 |
| 语音输出（TTS） | **预录/预生成的音频文件**为主（构建时生成），浏览器 speechSynthesis 为兜底 | 云 TTS | 浏览器语音因系统而异，法语质量不稳定；固定脚本用预生成音频最稳、最离线友好 |
| 语音输入（ASR） | 可选。低龄儿童以**点选图片、家长代录**为主路径 | 浏览器 Web Speech、端侧 Whisper（后期） | Web Speech 多数实现把音频发到云端，对 5 岁儿童的识别并不可靠 |
| AI | 统一 `LLMProvider` 适配层：默认**关闭**；可插 Gemini 免费层、本地模型、用户自备 key | — | — |

**关于「账号和后端」的关键建议**：最省事、最隐私、最符合零成本的路径是 MVP 不建后端。两个孩子共用一台平板，数据在本机，提供「导出 JSON 备份」按钮。缺点：换设备需手工导入，浏览器清理存储可能丢数据（需申请持久化存储 + 定期提醒备份）。

**源页面（已打开）**：[Workers 定价](https://developers.cloudflare.com/workers/platform/pricing/index.md)、[D1 定价](https://developers.cloudflare.com/d1/platform/pricing/index.md)、[D1 免费层执行公告](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/)、[Firebase 定价](https://firebase.google.com/pricing.md.txt)、[Gemini 限额说明](https://aistudio.google.com/docs/rate-limits.md)、[caniuse 语音识别](https://caniuse.com/speech-recognition)。

## C. 数据模型

**结论：把数据分成两类——「内容（只读、随代码发布、在 Git 里）」和「学习者状态（可变、在设备/同步库里）」。** 学习者状态以不可变的 `attempt` 事件为唯一事实来源，其余均为派生。

### 内容侧（课程包，文件形式，按版本发布）

| 实体 | 关键字段 | 说明 |
| --- | --- | --- |
| `subject` | id, kind(math…), defaultLocales | 学科元数据 |
| `domain` / `topic` | id, subjectId, parentId, order, tags | 浅目录树（如 几何 → 周长与面积），仅用于导航 |
| `concept` | id(稳定、语言无关), topicId, kind(理解/方法/技能) | **系统的核心节点**，掌握度都挂在它上 |
| `concept_edge` | from, to, type(prerequisite / related / extends) | 有向图，默认只推荐不阻挡 |
| `curriculum_ref` | conceptId, system(fr-eduscol / cn-课标), level(CM2), refText | 课标映射，多对多，不说「必须」除非来自课标 |
| `objective` | id, conceptId, band(core / extension / advanced / competition), ageRange, minutes, criteria | 「课程内/拓展/竞赛」用 `band` 区分，防止 AI 把拓展说成必修 |
| `activity` | id, objectiveId, mode(training / mission / challenge / project), stage(发现…应用), difficulty(1–6), offline(bool), exerciseSetId | 难度是活动的属性 |
| `exercise_template` | id, conceptId, paramSpace, generatorRef, validatorRef, errorRules, difficultyRange | 参数化模板 + 确定性校验器/错误分类规则引用 |
| `exercise_instance` | templateId, seed, params, contentVersion | 由种子可复现，不必存文本 |
| `i18n_string` | key, locale, text, status(draft/reviewed) | 所有可见文字与音频脚本，按 key + locale 存，结构不重复 |
| `reward_rule` | id, trigger(事件条件), reward(star/badge), recognizes(effort / persistence / reasoning…) | 数据配置化 |

### 学习者状态侧（设备上，可选同步）

| 实体 | 关键字段 | 说明 |
| --- | --- | --- |
| `family` | id, locale, parentPinHash, settings | 一个家庭；家长设置（时长限制、AI/语音权限） |
| `child` | id, familyId, displayName（可是昵称）, birthYear, schoolLevel, locale, interests, goals | 不收姓名/照片/生日全日期 |
| `attempt`（不可变事件） | id, childId, exerciseInstance, activityId, difficulty, answer, inputMethod(voice/tap/parent), correct, hintsUsed, timeMs, errorType, explanationScore, at | **唯一事实来源** |
| `session` | id, childId, startedAt, durationMs, mode | 用于每日时长限制 |
| `mastery`（派生，可重算） | childId, conceptId, state(发现/练习/掌握/巩固), dims{理解, 方法, 流畅, 应用, 独立推理}, evidenceCount, confidence, nextReviewAt | 证据不足时 `confidence` 低，界面如实显示 |
| `error_pattern`（派生） | childId, conceptId, errorType, count, lastAt | 六类错误的统计 |
| `review_item` | childId, conceptId, dueAt, interval | 同天/次日/1 周/1 月 |
| `reward_event` / `badge_earned` | childId, ruleId, at, evidenceRef | 奖励都有证据指针 |
| `project_artifact` | childId, activityId, note, photoRef | 真实项目的成果（照片默认仅本地） |
| `ai_usage_log` | day, provider, tokensIn/Out, status | 不含孩子信息，用于用量上限 |

### 未来学科如何复用

新增科学/语言/历史只需新增一个课程包（`subject` + `concept` + `concept_edge` + `objective` + `activity` + `i18n_string`），学习者状态侧**零改动**，因为 `attempt`/`mastery` 只引用 `conceptId`。数学特有的确定性校验器以「代码钩子」形式存在于数学模块内；语言类学科可用选择/匹配类题型覆盖大部分需求。

**设计原则**：内容版本号写入每条 `attempt`，这样课程包升级后旧记录仍可解释；孩子 ID 不写入任何发往 AI 的负载。

## D. AI 架构

**结论：用「确定性内核 + AI 外壳」：判对错、排学习路径、算掌握度全部不经过 LLM；AI 只负责说明、提示、换说法，且随时可关。**

| 层 | 职责 | 是否依赖 AI/网络 | 失效时 |
| --- | --- | --- | --- |
| 1. 确定性学习逻辑 | 选题、判分、错误分类、掌握度、复习计划、奖励 | 否 | — |
| 2. 已验证内容 | 课程包、题目模板、预写的提示阶梯和讲解、预生成音频 | 否 | — |
| 3. AI 讲解 | 苏格拉底式提问、换说法、对孩子解释的反馈 | 是 | 显示预写提示阶梯 |
| 4. 题目变体生成 | 在模板参数空间内生成，或建议新模板供家长审核 | 是 | 用模板 + 随机种子自动变化 |
| 5. 语音识别 | 把语音转成候选答案 | 可选 | 点选图片/键盘/家长代录 |
| 6. 语音合成 | 播放预生成音频，高频固定句不依赖实时 TTS | 否（兜底用浏览器 TTS） | 文字显示 |

### 防止错误答案

1. **答案判定只来自符号计算**：每个题型有 `validator(params, answer)`，例如长方形周长 = 2(L+W)，并检查单位。AI 不参与判分。
2. **AI 生成的题目只能「填参数」，不能「写答案」**：AI 输出结构化 JSON（模板 ID + 参数），由 `generator` 重算正确答案，不采用 AI 自己给的答案。不符合模板的丢弃。
3. **AI 讲解文本限定在「已知正确答案 + 错误类型」的上下文里**：系统提示词带上确定性引擎的结论，禁止直接给答案；输出过滤器检查是否泄露正确数值。
4. **课程事实由数据提供**：系统提示词注入 `objective.band`，明确写「这是拓展内容，不是学校必修」。不让模型自己说课标。
5. **语音识别结果先确认再判定**：给孩子看/听到识别出的答案并让其确认，对低龄儿童识别不确定时不计为错误，也不计入掌握度。

### 防止失控费用

- **默认只用免费层、不绑定任何计费账户**：免费层无自动升级（Gemini 升级需手动绑定计费，已核实）。
- 适配层内置三道闸：每日调用次数上限、每次 token 上限、遇 429 或错误即切换为「无 AI 模式」，并在本地记录 `ai_usage_log`。
- API key **不进前端包**：若用云端 AI，需一个极小的 Cloudflare Worker 代理（保存 key、强制限流、去标识化）；或者让家长自备 key 存本机。
- Provider 接口应简单：`complete(promptId, vars) -> text`；提示词模板与语言分开存放，更换供应商不改业务代码。

### 孩子数据隔离

发送给外部 AI 的负载只允许包含：题目模板 ID、参数、错误类型、语言、年龄段（不是生日）。禁止包含姓名、ID、历史、语音录音、照片。用 TypeScript 类型限制适配层输入，并有单元测试。若免费层条款允许用输入改进产品（请在开发前确认），这条隔离就尤其重要。

## E. MVP 范围

**结论：MVP = 一个离线 PWA、无后端、无 AI，只做「周长与面积」一条完整学习路径（给 10 岁孩子） + 「数与基本形状」一组语音/点选活动（给 5 岁孩子）。**

**包含**

- 家庭 + 2 个独立档案，家长 PIN，每日时长限制，数据导出/导入/删除。
- 课程包 v0：概念图（约 15–25 个概念），涵盖周长面积的 8 步路径 + 幼儿形状/计数/分类。
- 5–10 个参数化题型模板，全部带确定性校验器和错误分类。
- 预写的提示阶梯（先提示、不直接给答案），法语界面和预生成法语音频。
- 掌握度（四种状态、五维度、置信度）+ 四档复习计划；6 档难度标签（按活动）。
- 星星/徽章（奖励努力和过程，不奖励速度）；一个线下活动卡（可打印）。
- 家长面板 v0：每个孩子的强弱项、反复错误类型、近期活动。
- i18n 框架完整，但只完成法语内容；英语/中文只保留结构和界面字符串。

**暂不包含**

- 云端账号、同步、LLM 讲解、语音识别（用点选 + 家长代录）、内容管理后台、其他学科、竞赛题库、学习地图动画。

**「可用」的验收标准**：10 岁孩子能完成“理解→练习→反向题”路径并看到真实错误类型统计；5 岁孩子能在家长陪同下用语音 + 点选完成 10 分钟活动；断网可用；两个孩子数据互不干扰；算法有自动测试。

## F. 风险与替代方案

| 类别 | 风险 | 影响 | 缓解/替代 |
| --- | --- | --- | --- |
| 技术 | 浏览器语音识别对 5 岁孩子不准，且 Firefox 不支持 | 语音优先目标落空 | 点选、家长代录为主路径；后期评估端侧 Whisper |
| 技术 | IndexedDB 数据被浏览器清理、iOS 对 PWA 存储有限制 | 丢学习记录 | 申请持久化存储、定期导出提示、后期加加密云备份 |
| 技术 | 过早做同步/账号 | 拖慢 MVP | 推迟到后续阶段，先用导出导入 |
| 教育 | “刷题”化、只看正确率 | 与目标相反 | 掌握度需多维和不同情境验证；奖励规则不计速度 |
| 教育 | 自动掌握度判定不准，误导家长 | 信任下降 | 显示置信度和证据条数，允许家长手动覆盖 |
| 教育 | 课程内容质量与法语准确性靠一人把关 | 最大工作量 | 从小课程包开始，参考官方课标文件并在每个概念标注来源 |
| 隐私 | 儿童数据与外部 AI | GDPR/条款合规 | 默认关闭 AI、去标识、家长明确开启；开发前请核实 Gemini 免费层条款（未能核实） |
| 隐私 | 语音和照片属于敏感数据 | 合规/信任 | 不上传、不保存原始录音；照片仅本地 |
| 隐私 | 仅家庭内部使用时通常不触发对外服务义务；若公开发布则需 GDPR 和家长同意机制（法国数字同意年龄 15 岁） | 范围扩大时成本骤增 | 先定位家庭私用；公开前单独立项评估（法律细节未核实，需专业意见） |
| 成本 | 免费额度变化或取消（D1 已于 2026-09-01 改为超额报错） | 后端中断 | 客户端离线优先；后端可换；不绑卡 |
| 成本 | 某一 AI 供应商限额/条款变化 | AI 功能失效 | Provider 适配层 + 预写提示阶梯 + 用量上限 |

**替代路线**：若你最终需要跨设备自动同步且家庭不愿手动导入，再加 Cloudflare Workers + D1（或 Firebase Spark）。Firebase 开发更快、Cloudflare 更可移植。

## G. 开发路线图

1. **Phase 0：定稿（约 1 周）** — 确认架构；定稿课程包 schema、`attempt` 事件格式、提示阶梯格式；核实 Gemini 免费层条款（若要用）。交付：schema + 3 个样例概念。
2. **Phase 1：内核与内容管线（约 2 周）** — 纯 TypeScript `engine`：题目模板、校验器、掌握度、复习调度，并先写单元测试；课程包校验脚本（环依赖检查、缺翻译检查）。
3. **Phase 2：MVP 应用（约 3–4 周）** — PWA 壳、家庭/孩子档案、周长面积路径、幼儿活动、时长限制、导出/导入、家长面板 v0。交付：两个孩子实际试用。
4. **Phase 3：试用与调整（约 2–4 周）** — 观察真实使用，调难度、提示、奖励；根据错误统计补题型。
5. **Phase 4：可选增强** — AI 适配层（带用量上限的 Worker 代理）、语音识别试验、加密云备份/同步。
6. **Phase 5：扩展** — 英文/中文内容、第二学科模块，验证「加学科不改学习者侧」的设计。

工期为粗略估计（按一人业余/兼职开发需翻倍），并且课程内容撰写所需时间未计入，实际会是瓶颈。

## H. 最终推荐

**推荐「模块化单体（TypeScript）+ Git 管理的概念图谱课程包 + 本地优先 PWA + 可插拔 AI」。** 它在五个维度上的平衡：

- **可扩展性**：学习者侧只引用 `conceptId`，新学科/语言/课标只是新增课程包，不动学习者数据。
- **零成本**：静态托管 + 本地存储，没有必须付费的组件；后端和 AI 都是后加的选项，且都有限额和降级。
- **教育质量**：确定性校验 + 事件溯源 + 多维掌握度 + 间隔复习，不靠 LLM 判对错。
- **开发复杂度**：一个仓库、一种语言、MVP 无后端、无账号、无 CMS。
- **长期维护**：核心是纯函数和数据文件，易测试、易替换供应商。

**代价**：跨设备同步在 MVP 里是手动导入导出；5 岁孩子的体验需要家长陪同；课程内容撰写是最大工作量。
