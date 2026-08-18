# Presight 用户目录残余风险

## 结论

阶段 10 验收后无未解释的 High/Critical 残余风险。当前记录 5 个 Medium、6 个 Low、1 个 Informational；均不否定本期“本地可运行、公开只读 MVP”的已确认边界。若触发条件发生，owner 必须在扩大范围前重新评估。

| ID | 等级 | 未消除风险 | 影响 | 概率 | 现有缓解 | 接受理由 | Owner | 触发条件 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R01 | Medium | SQLite 单机/单文件写并发有限；当前 offset 分页只在只读稳定数据下证明连续性 | 引入写入或多实例后可能锁竞争，页间插入/删除可导致漂移、重复或遗漏 | 当前 Low，扩展后 High | 本期 API 只读；单容器；稳定排序追加 ID；读事务与跨页测试 | 与 BRD 明确的评审型只读 MVP、SQLite 单机边界一致 | Backend/Architecture | 增加任一写 API、后台导入、并发 writer、多副本或共享 DB |
| R02 | Medium | SQLite `NOCASE` 主要覆盖 ASCII，不能等同完整 Unicode case folding | 非 ASCII 姓名、国籍或爱好的大小写搜索/去重可能不符合用户语言预期 | Medium | 输入规范化、参数化、确定性测试覆盖当前 fixture；产品暂无 i18n 承诺 | BRD 不含多语言；当前种子与验收样本可重复 | Backend/Product | 引入非 ASCII case-insensitive 要求或国际化数据集 |
| R03 | Low | 外部 avatar URL 可离线、变慢或被远端替换 | 图片缺失、加载延迟、第三方请求隐私/可用性依赖 | Medium | `Avatar.tsx` 明确尺寸、lazy load、`onError` 姓名占位；组件测试覆盖回退 | 头像不是业务事实来源，失败不阻断目录与详情 | Frontend/Product | 需要离线运行、严格 CSP/隐私、SLA 或可信图片资产 |
| R04 | Medium | Docker 验证尚未进入 CI | Dockerfile/Compose 或依赖变化后，人工回归可能遗漏平台漂移 | Medium | 阶段 9 本地全新卷启动、持久化重启、浏览器/API parity 实测；阶段 10 复核 Compose 与保留 volume | 本期为本地评审交付，已有真实容器证据但不冒充 CI | DevEx/CI | 接入共享分支、发布流程或 Docker 文件/Node 基础镜像变化 |
| R05 | Medium | 宿主环境设置 `NODE_TLS_REJECT_UNAUTHORIZED=0`，本次 Yarn/npm 网络请求显示禁用 TLS 校验警告 | 依赖元数据传输可受 MITM；供应链验证可信度下降 | Medium | 变量不在仓库；lockfile 含 integrity；full/runtime audit 均为 0；未把不安全设置写入任何配置 | 属于宿主环境而非交付配置，但应由环境 owner 清除 | Developer Environment/Security | CI、发布或开发机仍观察到该警告；lockfile 更新前尤其必须修复 |
| R06 | Low | 阶段 9 Docker named volume 被保留 | 占用本机磁盘；若未来放入真实数据会产生本地残留 | Medium | 当前仅确定性 synthetic seed；volume 明确命名且未提交；可由 owner 在证据保留期结束后删除 | 用户要求保留 volume 作为验收证据 | DevEx/Reviewer | 验收结束、磁盘压力、或数据不再是 synthetic seed |
| R07 | Medium | 自动 E2E 浏览器矩阵仅 Chromium | Firefox/WebKit 的 dialog、focus、virtual scrolling、CSS 行为可能不同 | Medium | desktop/mobile Chromium、axe、keyboard 与 agent-browser 抽样均通过；使用标准 `<dialog>` 与语义控件 | 本期没有跨浏览器矩阵承诺，但不能推断其他引擎已验证 | QA/Frontend | 增加 Firefox/Safari 支持承诺或面向公网发布 |
| R08 | Informational | 公开只读访问无 auth | 目录数据对所有能访问服务的人可读 | Certain（设计行为） | API 无写路由；错误/输入/注入边界测试；部署范围为本地评审 | 这是 BRD 明确确认的边界，不是认证绕过漏洞 | Product/Security | 数据从 synthetic/公开转为个人敏感数据，或部署到公网 |
| R09 | Low | Web guideline：search input 缺 `name` 和 `autocomplete="off"`；sort select 缺 `name` | 浏览器/password manager 启发式可能产生非预期 autofill；表单语义不完整 | Low | 控件均有可点击 label/可访问名称；无提交表单；axe 与键盘流程通过 | 不导致已确认 a11y NFR 失败，作为 Minor 后续优化 | Frontend | 加入 form submit、观察到 autofill 干扰或提高表单规范门禁 |
| R10 | Low | Web guideline：dialog/drawer scroll panel 缺 `overscroll-behavior: contain`，touch-action 仅覆盖 button/link | 移动端边界滚动可能传递到底层页面；部分控件保留浏览器默认触控延迟/高亮行为 | Medium | 原生 dialog、44px targets、移动 E2E/agent-browser 通过；无 gesture-only 交互 | 具体 Minor，未观察到关键操作遮挡或失败 | Frontend/UX | 移动真机出现 scroll chaining、double-tap delay 或背景滚动投诉 |
| R11 | Low | 所有 avatar 包括首屏统一 `loading="lazy"` | 部分浏览器首屏头像可能稍晚绘制 | Low | 固定 width/height 避免 CLS；fallback 可用；核心内容为文本 | 头像非关键首屏内容，未造成流程/NFR 失败 | Frontend/Performance | RUM/Lighthouse 显示首屏图片延迟影响目标，或头像成为关键内容 |
| R12 | Low | Lerna 10 的 3 个传递依赖通过 Yarn 1 scoped resolutions 补到安全 patch，安装会提示与上游精确版本不一致 | 上游升级后 resolution 可能过期、掩盖新解析，或需重新兼容验证 | Low | `yarn why` 精确验证命中；frozen install、Lerna scripts、184 tests、build、18 E2E、full audit 全通过 | 比保留已知 High/Critical 更安全；仅 dev toolchain，运行时依赖始终 0 漏洞 | DevEx/Security | Lerna/Nx 升级、Yarn 迁移、resolution 不再命中、audit 再现或上游内置安全 patch |

## Web Interface Guidelines 审查摘要

只读审查基于 2026-08-18 获取的最新版 Vercel Web Interface Guidelines。无 Critical/Important finding；以下检查通过：

- labels/buttons：search/select/checkbox/dialog/button 均有 label、可见文字或 `aria-label`；action 使用原生 button。
- images：avatar 有 `alt`、显式 `width`/`height` 与失败回退；below-fold 可 lazy。
- skip/focus：有 skip link、全局 `:focus-visible`、dialog/drawer 初始焦点与关闭恢复。
- motion：无 `transition: all`，动画只用 transform/opacity，存在 `prefers-reduced-motion`。
- HTML/render：卡片按钮结构有回归测试；未发现 invalid interactive nesting；layout read 位于 `useLayoutEffect`，不在 render。
- scale：`UserVirtualList` 使用 TanStack virtualizer；80 loaded 时 agent-browser 抽样仅 18 个 card DOM。

具体 Minor 与位置：

- `client/src/features/directory/components/DirectorySearch.tsx:16`：缺 `name`/`autocomplete="off"`。
- `client/src/features/directory/components/SortControls.tsx:20`、`:34`：缺 `name`。
- `client/src/app/styles.css:463`、`:709`：滚动 panel 缺 `overscroll-behavior: contain`。
- `client/src/app/styles.css:60`：touch-action 未覆盖 input/select/checkbox。
- `client/src/shared/Avatar.tsx:44`：首屏 avatar 未区分 eager/high priority。

## 风险接受规则

- 本文不以“未来补测试”关闭任何 BRD 必须项；必须项已在验收矩阵中由当前证据覆盖。
- 任一 Medium 风险的触发条件发生时，原接受理由失效，必须建立新的设计、测试和发布门禁。
- 宿主 TLS 警告必须在环境层修复，禁止把禁用证书校验的设置加入仓库或 CI。
