# Presight 用户目录验收矩阵

## 结论

**PASS。** 本矩阵在阶段 9 交付提交 `1245467` 基础上完成阶段 10 验收。BRD“本期必须做”55/55、Design 验证标准 24/24、Implementation Plan 全局验收标准 28/28 均有证据映射；合计 107/107，未映射 0。完整依赖审计最初为 RED（161 个漏洞，含 10 Critical），经开发工具链 Lerna 8→10 与仅 Lerna 链路的补丁级 resolution 修复后为 0 漏洞；运行时依赖在修复前后均为 0 漏洞。

Docker 镜像不在阶段 10 重复构建：按任务约束复用阶段 9 当轮全新卷启动、持久化重启、浏览器流程与 API parity 实证；阶段 10 只复核已跟踪 Docker 文件、Compose 展开配置和保留 volume 元数据。残余限制与 Web Interface Guidelines 的 Minor 发现见 `docs/RESIDUAL_RISKS.md`。

## 证据索引

| ID | 命令、文件或人工证据 | 结果 |
| --- | --- | --- |
| Q1 | `corepack yarn install --frozen-lockfile` | PASS；Yarn 1.22.22，lockfile 无变化 |
| Q2 | `corepack yarn lint` | PASS |
| Q3 | `corepack yarn typecheck` | PASS；Lerna 10.0.0，2/2 workspace |
| Q4 | `corepack yarn test` | PASS；27 files、184 tests |
| Q5 | `corepack yarn build` | PASS；client 与 server 2/2 workspace |
| Q6 | `corepack yarn format:check` | PASS |
| Q7 | `corepack yarn playwright test` | PASS；Chromium 18/18，含 desktop、mobile、keyboard、axe |
| Q8 | `corepack yarn audit` | PASS；798 packages，0 vulnerabilities；宿主 `NODE_TLS_REJECT_UNAUTHORIZED=0` 警告未写入仓库 |
| Q9 | `corepack yarn audit --groups dependencies` | PASS；116 个运行时包，0 vulnerabilities（工具链修复前后均为 0） |
| Q10 | `corepack yarn why tar`；`corepack yarn why js-yaml`；`corepack yarn why brace-expansion` | PASS；解析为 `tar@7.5.22`、`js-yaml@4.3.1`、Lerna/Nx `brace-expansion@5.0.9` |
| DKR | 阶段 9 当轮 Docker 实证；阶段 10 `docker compose config`、`docker compose ps -a`、`docker volume inspect presight-stage9-delivery_presight-data` | PASS；Compose 指向非 root 镜像构建、`/data` named volume；保留 volume 创建于 2026-08-18T10:26:52Z；阶段 10 未重复 build |
| AB | `npx agent-browser --session stage10-acceptance ...` | PASS；桌面 URL/scroll/detail；滚动 40→80、DOM 18；移动 390×844 drawer 即时筛选与 URL；详情 URL-neutral；关闭后 `No active sessions` |
| SEC | `rg` 注入/秘密/localhost/动态 SQL；`git ls-files` 生成物；`git diff --check` | PASS；无生产 `dangerouslySetInnerHTML`、硬编码秘密/localhost；SQL 值绑定且排序白名单；无 tracked `dist/node_modules/*.sqlite*`；diff whitespace clean |
| WIG | 最新 Vercel Web Interface Guidelines + `client/src` 只读逐项审查 | 无 Critical/Important；5 类 Minor，见残余风险文档 |

## BRD“本期必须做”映射（55/55）

| ID | BRD 必须项（对应 `docs/BRD.md` 行） | 精确证据 | 结论 |
| --- | --- | --- | --- |
| B01 | SQLite 为持久化事实来源（106） | `server/src/database/migrate.int.test.ts`；`server/src/modules/users/user.repository.test.ts`；Q4 | PASS |
| B02 | 种子分布支持分页、滚动、筛选与 Top 20（107） | `server/src/database/seed.int.test.ts:41`；`e2e/directory.spec.ts:60`；Q4/Q7 | PASS |
| B03 | 用户字段含头像、姓名、年龄、国籍、爱好（108） | `server/src/database/migrate.int.test.ts:76`；`server/src/modules/users/user.service.test.ts:21`；Q4 | PASS |
| B04 | 每用户 0–10 个爱好（109） | `server/src/database/seed.int.test.ts:55` | PASS |
| B05 | 可执行种子初始化/记录命令（110） | `server/src/database/cli.int.test.ts:45`；README `db:migrate`/`db:seed`；Q4 | PASS |
| B06 | 分页用户结果（114） | `server/src/modules/users/user.repository.test.ts:123`；`users.http.test.ts:20` | PASS |
| B07 | 姓名字段不区分大小写包含搜索（115） | `user.repository.test.ts:27`；`e2e/directory.spec.ts:233` | PASS |
| B08 | 多词完整值、不拆词、不跨字段（116） | `user.repository.test.ts:27`；`directoryQueryState.test.ts:18` | PASS |
| B09 | 多国籍筛选（117） | `user.repository.test.ts:39`；`e2e/directory.spec.ts:373` | PASS |
| B10 | 多爱好筛选（118） | 同 B09 | PASS |
| B11 | 文本/国籍/爱好共同生效（119） | `user.repository.test.ts:66`；`e2e/directory.spec.ts:373` | PASS |
| B12 | 多国籍 OR（120） | `user.repository.test.ts:39`；`e2e/directory.spec.ts:373` | PASS |
| B13 | 多爱好 AND（121） | 同 B12 | PASS |
| B14 | 四字段排序（122） | `user-query.validation.test.ts:71`；`user.repository.test.ts` stable sorting describe | PASS |
| B15 | 每字段 asc/desc（123） | `user-query.validation.test.ts:71`；Q4 | PASS |
| B16 | 相同值用 ID tie-breaker（124） | `user.repository.ts:38-43,65-78`；`user.repository.test.ts:110` | PASS |
| B17 | 排序分页无重复遗漏（125） | `user.repository.test.ts:110`；`e2e/directory.spec.ts:60` | PASS |
| B18 | 足够分页元数据（126） | `user.repository.test.ts:123`；`users.http.test.ts:20` | PASS |
| B19 | 当前条件 Top 20 爱好值/数量（127） | `user.repository.test.ts:151,164`；`e2e/directory.spec.ts:343` | PASS |
| B20 | 当前条件 Top 20 国籍值/数量（128） | 同 B19 | PASS |
| B21 | facet 使用完整当前条件而非全局（129） | `user.repository.test.ts:151`；`user.service.test.ts:83` | PASS |
| B22 | facet count 降序/name 升序（130） | `user.repository.test.ts:164`；`FilterSidebar.test.tsx:7` | PASS |
| B23 | 无登录公开只读目录（134） | 唯一业务 API 为 `GET /api/users`：`server/src/modules/users/user.routes.ts`；非业务 readiness 为 `GET /api/health`；AB；SEC | PASS，边界确认 |
| B24 | 同时面向 first/last name 的文本输入（135） | `DirectorySearch.tsx:14-22`；B07/B08 | PASS |
| B25 | 卡片列表虚拟滚动（136） | `UserVirtualList.test.tsx:66`；AB（80 loaded/18 DOM） | PASS |
| B26 | 无限滚动按需加载（137） | `UserVirtualList.test.tsx:138,185`；`e2e/directory.spec.ts:60` | PASS |
| B27 | 筛选侧栏呈现两类 Top 20/数量（138） | `FilterSidebar.test.tsx:7`；`e2e/directory.spec.ts:343` | PASS |
| B28 | 添加/移除爱好（139） | `useDirectoryActions.test.tsx:132,151`；AB mobile | PASS |
| B29 | 添加/移除国籍（140） | 同 B28 | PASS |
| B30 | 筛选立即刷新列表/facets/URL（141） | `UserDirectoryPage.test.tsx:162`；`e2e/directory.spec.ts:373`；AB | PASS |
| B31 | 已选条件独立可见、生效、可移除且不占 Top 20（142） | `SelectedFilters.test.tsx:16,35`；`e2e/directory.spec.ts:425` | PASS |
| B32 | 一键清除筛选（143） | `useDirectoryActions.test.tsx:171`；`e2e/directory.spec.ts:425` | PASS |
| B33 | 排序字段/方向控件（144） | `SortControls.tsx`；`UserDirectoryPage.test.tsx:89` | PASS |
| B34 | 条件变化同步刷新列表和 facets（145） | `UserDirectoryPage.test.tsx:162,267`；`e2e/directory.spec.ts:635` | PASS |
| B35 | 首次/后续 loading、empty、error 清晰（146） | `UserDirectoryPage.test.tsx:109,153,244`；`UserVirtualList.test.tsx:204`；`e2e/directory.spec.ts:557,596` | PASS |
| B36 | desktop/mobile 核心操作（147） | `e2e/directory.spec.ts:532`；`directory.a11y.spec.ts:21`；AB | PASS |
| B37 | 卡片字段完整摘要（148） | `UserCard.test.tsx:19` | PASS |
| B38 | 卡片最多 2 hobby 与 `+n`（149） | `UserCard.test.tsx:19` | PASS |
| B39 | 卡片打开完整详情弹窗（150） | `UserDetailDialog.test.tsx:19`；`e2e/directory.spec.ts:496` | PASS |
| B40 | 详情只读（151） | `UserDetailDialog.tsx`；无 mutation route（SEC） | PASS |
| B41 | 详情临时且不进 URL/不恢复（152） | `directoryQueryState.test.ts:84`；`e2e/directory.spec.ts:496`；AB | PASS |
| B42 | q/hobby/nationality/sort/direction 入 URL（153） | `directoryQueryState.test.ts:95`；`getUsers.test.ts:70` | PASS |
| B43 | 刷新/分享恢复条件且从第一页/顶部（154） | `useDirectoryQuery.test.ts:137,232`；`e2e/directory.spec.ts:233` | PASS |
| B44 | 无效 URL 逐项回退清理并保留有效项（155） | `directoryQueryState.test.ts:57`；`e2e/directory.spec.ts:314` | PASS |
| B45 | 搜索防抖且最终及时生效（156） | `useDirectoryActions.test.tsx:81`；`e2e/directory.spec.ts:635` | PASS |
| B46 | 请求失败可重试并保留条件（157） | `useDirectoryQuery.test.ts:173`；`e2e/directory.spec.ts:557,596` | PASS |
| B47 | 基础 a11y：键盘/名称/焦点/状态（158） | `UserDirectoryPage.a11y.test.tsx:11`；`directory.a11y.spec.ts:21,50`；Q7/WIG | PASS |
| B48 | 关键业务规则自动化（162） | Q4/Q7；上述 repository/query/component 测试 | PASS |
| B49 | 自动覆盖组合/facet/排序/分页/URL/纠错（163） | B11–B22、B42–B44 对应自动化测试 | PASS |
| B50 | React 源码交付（167） | `git ls-files client/src`；Q5 | PASS |
| B51 | Node API 源码交付（168） | `git ls-files server/src`；Q5 | PASS |
| B52 | Dockerfile 交付（169） | tracked `Dockerfile`；DKR | PASS |
| B53 | docker-compose.yml 交付（170） | tracked `docker-compose.yml`；`docker compose config`；DKR | PASS |
| B54 | 本地安装/DB/启动说明（171） | `README.md`；`server/src/database/cli.int.test.ts`；Q1 | PASS |
| B55 | Docker Compose 说明（172） | `README.md`；DKR | PASS |

## Design 验证标准映射（24/24）

| ID | Design 标准（对应 `docs/DESIGN.md` 行） | 证据 | 结论 |
| --- | --- | --- | --- |
| D01 | 全运行构件（689） | Q1/Q4/Q5、DKR | PASS |
| D02 | 搜索/组合/排序/滚动/清除/重试（690） | Q7：`directory.spec.ts:60,233,278,373,425,557,596` | PASS |
| D03 | 卡片摘要与完整详情（691） | `UserCard.test.tsx:19`；`UserDetailDialog.test.tsx:19` | PASS |
| D04 | desktop/mobile 核心流程（692） | Q7/AB | PASS |
| D05 | 搜索完整值、单字段、不区分大小写（696） | `user.repository.test.ts:27` | PASS |
| D06 | nationality OR/hobby AND/维度 AND（697） | `user.repository.test.ts:39,66` | PASS |
| D07 | Top 20 全条件（698） | `user.repository.test.ts:151` | PASS |
| D08 | Top 20 排序/上限/0 空（699） | `user.repository.test.ts:164,177` | PASS |
| D09 | 默认排序与 ID tie-breaker（700） | `users.http.test.ts:20`；`user.repository.test.ts:110` | PASS |
| D10 | 跨页无重复遗漏（701） | `user.repository.test.ts:110`；Q7 | PASS |
| D11 | URL 与当前条件一致（705） | `directoryQueryState.test.ts:95`；AB | PASS |
| D12 | 刷新/分享恢复但不恢复 page/scroll/detail（706） | `directoryQueryState.test.ts:84`；`e2e/directory.spec.ts:233,496` | PASS |
| D13 | 无效 URL 独立纠错（707） | `directoryQueryState.test.ts:57`；Q7 | PASS |
| D14 | 条件变化无混合状态（708） | `useDirectoryQuery.test.ts:137`；`e2e/directory.spec.ts:635` | PASS |
| D15 | Top 20 外选择仍可恢复（709） | `SelectedFilters.test.tsx:16`；Q7 | PASS |
| D16 | 关键规则自动回归（713） | Q4/Q7 | PASS |
| D17 | build/test/lint/typecheck（714） | Q2/Q3/Q4/Q5 | PASS |
| D18 | 无高危校验/SQL/XSS/secret/error leak（715） | Q8/Q9/SEC；`users.http.test.ts:185`；hostile text tests | PASS |
| D19 | 有界 DOM且后续错误保留（716） | `UserVirtualList.test.tsx:66,204`；AB | PASS |
| D20 | 键盘与状态反馈（717） | `directory.a11y.spec.ts:50`；Q7 | PASS |
| D21 | 本地命令准确（721） | README；Q1–Q7 | PASS |
| D22 | 全新 Docker 启动（722） | 阶段 9 DKR | PASS |
| D23 | volume 持久且重启不重置（723） | 阶段 9 DKR；保留 volume inspect | PASS |
| D24 | API 404 JSON / SPA refresh（724） | `server/src/app.test.ts:152,178` | PASS |

## 全局验收标准映射（28/28）

| ID | Implementation Plan 全局标准（行） | 证据 | 结论 |
| --- | --- | --- | --- |
| G01 | SQLite/seed/migration（635） | B01–B05 | PASS |
| G02 | API 全查询能力（636） | B06–B22 | PASS |
| G03 | 客户端核心能力（637） | B24–B46 | PASS |
| G04 | 卡片 2 hobby/详情全部（638） | B37–B39 | PASS |
| G05 | 五类状态区分（639） | B35 | PASS |
| G06 | desktop/mobile（640） | B36 | PASS |
| G07 | 搜索规则（644） | B07/B08 | PASS |
| G08 | OR/AND 组合（645） | B11–B13 | PASS |
| G09 | Top 20 全条件排序上限（646） | B19–B22 | PASS |
| G10 | 0 结果/facets/条件恢复（647） | `user.repository.test.ts:177`；`SelectedFilters.test.tsx:16` | PASS |
| G11 | 默认排序/tie-breaker（648） | B14–B17 | PASS |
| G12 | 分页连续性（649） | B17 | PASS |
| G13 | URL 五类状态（653） | B42 | PASS |
| G14 | URL 纠错保留（654） | B44 | PASS |
| G15 | refresh/share page1/top（655） | B43 | PASS |
| G16 | page/scroll/detail 不进 URL（656） | B41/B43 | PASS |
| G17 | 条件切换无混合（657） | B30/B34 | PASS |
| G18 | 规则非仅 E2E 覆盖（661） | Q4：repository/query/component tests | PASS |
| G19 | client URL + server 边界校验（662） | `directoryQueryState.test.ts`；`user-query.validation.test.ts`；`e2e/directory.spec.ts:332` | PASS |
| G20 | SQL 参数化/排序白名单（663） | `user.repository.ts:38-43,65-80,147-187`；SEC | PASS |
| G21 | 文本渲染/安全错误日志（664） | hostile text tests；`app.test.ts:82,114`；`users.http.test.ts:185` | PASS |
| G22 | DOM 与视口相关（665） | B25/AB | PASS |
| G23 | 全质量与 Docker（666） | Q1–Q8/DKR | PASS |
| G24 | README 本地/Docker（670） | B54/B55 | PASS |
| G25 | 全新环境初始化运行（671） | Q1、`cli.int.test.ts:45`、DKR | PASS |
| G26 | Docker volume 不重建数据（672） | DKR | PASS |
| G27 | 非 root/no secrets/no DB artifact（673） | `Dockerfile` `USER node`；SEC | PASS |
| G28 | 全交付物（674） | B50–B55 | PASS |

## Web Interface Guidelines 只读审查

检查范围为 `client/index.html` 与 `client/src/**/*.{ts,tsx,css}`。具体 Minor：

- `client/src/features/directory/components/DirectorySearch.tsx:16`：search input 有 label，但缺有意义的 `name` 与 `autocomplete="off"`。
- `client/src/features/directory/components/SortControls.tsx:20`、`:34`：两个 select 有包裹 label，但缺 `name`。
- `client/src/app/styles.css:463`、`:709`：dialog/drawer 的滚动 panel 有 `overflow:auto`，未设置 `overscroll-behavior: contain`。
- `client/src/app/styles.css:60`：`touch-action: manipulation` 仅覆盖 button/link，未覆盖 checkbox、search input 与 select。
- `client/src/shared/Avatar.tsx:44`：所有头像统一 lazy；首个视口中的头像没有 eager/high-priority 区分。

其余指定项通过：icon/action button 均有可访问名称或可见文字；图片有 alt、width、height 和失败回退；有 skip link；`:focus-visible` 可见且 dialog/drawer 恢复焦点；honor reduced motion；无 `transition: all`；卡片语义有自动测试；无 render 阶段 layout read（测量在 `useLayoutEffect`）；列表已虚拟化；axe desktop/mobile 无 serious/critical。

## 最终判定边界

- 公开只读且无认证是已确认产品边界，不作为漏洞。
- Docker CI 尚未自动化；本地阶段 9 实测与保留 volume 是本次证据，风险已记录。
- 本矩阵证明当前固定只读数据集的 offset 分页；未来引入写入后必须重新设计或隔离分页一致性。
