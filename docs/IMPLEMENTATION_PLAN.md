# Presight 用户目录应用 Implementation Plan

> **For agentic workers:** REQUIRED: Use `subagent-driven-development`（如可用）或等价的逐任务执行机制实施本计划。步骤使用复选框跟踪；任何阶段开始编码前先使用 `test-driven-development`，遇到失败先使用 `systematic-debugging`，阶段完成后使用 `requesting-code-review`。

**Goal:** 交付一个以 SQLite 为事实来源、支持稳定分页与动态筛选统计、具备虚拟化无限滚动和 URL 状态恢复的公开只读用户目录应用。

**Architecture:** React 客户端通过单一 `GET /api/users` 契约访问 Express 服务端；服务端在同一 SQLite 读事务中返回用户页、分页元数据和两类 Top 20。开发期由 Vite 代理 API，生产及 Docker 环境由一个 Node.js 容器同时提供 API 和构建后的 SPA。

**Tech Stack:** Yarn workspaces、Lerna、TypeScript、Vite、React 19、React Router、TanStack Query、TanStack Virtual、Tailwind CSS 4、Node.js、Express 5、Zod、better-sqlite3、Vitest、Testing Library、vitest-axe、Supertest、Playwright、@axe-core/playwright、Docker Compose。

**Source of Truth:** [BRD](./BRD.md) 与 [Design](./DESIGN.md)。实现不得重新定义其中已确认的业务规则和接口契约。

---

## 执行原则

- 严格按阶段顺序推进；每一阶段通过验证门后才进入下一阶段。
- 功能与缺陷均遵循 RED → GREEN → REFACTOR：先写会失败的行为测试，确认失败原因正确，再写最小实现。
- 每一阶段只提交与该阶段相关的文件，不混入无关重构。
- API、数据库和 URL 规则必须通过确定性 fixture 验证，不能只依赖人工页面检查。
- 客户端不得复制服务端筛选和统计算法；它只序列化条件、调用 API 并展示响应。
- 不通过客户端静默去重掩盖分页重复；重复 ID 必须让自动化验证失败。
- 实施期间若发现 BRD 与 Design 冲突，先停止并更新文档，不自行选择新业务语义。

## 阶段总览与依赖

| 阶段 | 名称 | 依赖 | 完成后状态 |
| --- | --- | --- | --- |
| 0 | 工作区与质量基线 | 无 | 两个工作区可构建、测试、lint、typecheck |
| 1 | SQLite 结构、迁移与种子 | 阶段 0 | 可重复建立并查询确定性数据库 |
| 2 | 用户目录查询 API | 阶段 1 | 完整 `/api/users` 契约可通过集成测试 |
| 3 | 最小可运行全栈闭环 | 阶段 2 | 浏览器可从真实 SQLite 显示首屏用户卡片 |
| 4 | URL、搜索与排序 | 阶段 3 | 分享/刷新可恢复查询状态 |
| 5 | 动态筛选与 Top 20 | 阶段 4 | 组合筛选和当前结果集统计可用 |
| 6 | 虚拟化无限滚动 | 阶段 5 | 多页连续加载且 DOM 有界 |
| 7 | 用户详情、响应式与可访问性 | 阶段 6 | 桌面/移动完整体验可用 |
| 8 | 错误恢复与安全加固 | 阶段 7 | 失败边界、重试和输入安全通过验证 |
| 9 | Docker、运行脚本与说明 | 阶段 8 | 本地与容器交付闭环完成 |
| 10 | 全量验收与最终审查 | 阶段 9 | 所有 BRD 与 Design 标准有证据通过 |

## 最小可运行闭环

最小闭环在阶段 3 完成，范围严格限定为：

1. 全新环境可以安装依赖。
2. 服务端可以迁移 SQLite 并生成确定性种子数据。
3. `GET /api/users` 可以读取真实 SQLite，返回首批用户、分页和 Top 20。
4. React 页面可以通过真实 API 显示用户卡片，并区分加载、空结果和初始错误。
5. 根目录 `dev`、`test`、`typecheck` 和 `build` 在该闭环上可执行。

阶段 3 不以临时 mock 作为完成标准；客户端必须连接真实 Express + SQLite。搜索、筛选、虚拟滚动、详情和 Docker 在后续阶段增量交付，但不能破坏该闭环。

## 文件地图

### 根目录

| 文件 | 操作 | 职责 |
| --- | --- | --- |
| `package.json` | 修改 | 统一 `dev`、`build`、`test`、`lint`、`typecheck` 脚本 |
| `lerna.json` | 修改 | 保持 Yarn 工作区执行策略一致 |
| `tsconfig.base.json` | 新建 | 两个工作区共享 TypeScript 基线 |
| `eslint.config.js` | 新建 | 前后端统一静态检查规则 |
| `.prettierrc.json` | 新建 | 统一格式化规则 |
| `.gitignore` | 修改 | 忽略依赖、构建产物、测试产物、环境文件和 SQLite 运行文件 |
| `vitest.workspace.ts` | 新建 | 聚合两个工作区测试配置 |
| `playwright.config.ts` | 新建 | 端到端测试的服务与浏览器配置 |
| `e2e/directory.spec.ts` | 新建 | 核心浏览器验收流程 |
| `e2e/directory.a11y.spec.ts` | 新建 | 桌面与移动端 axe 可访问性验收 |
| `scripts/verify-api-parity.mjs` | 新建 | 对本地与 Docker 执行同一组确定性 API 查询并比较输出 |
| `Dockerfile` | 新建 | 多阶段构建与非 root Node.js 运行镜像 |
| `docker-compose.yml` | 新建 | 单应用服务、端口和 SQLite 持久卷 |
| `README.md` | 修改 | 安装、迁移、种子、本地、测试和 Docker 运行说明 |
| `docs/ACCEPTANCE_MATRIX.md` | 阶段 10 新建 | BRD/Design 条目到自动化或人工证据的映射 |
| `docs/RESIDUAL_RISKS.md` | 阶段 10 新建 | 残余风险、影响、缓解措施和接受理由 |
| `yarn.lock` | 生成/修改 | 固定依赖解析结果 |

### 客户端

| 文件/目录 | 操作 | 职责 |
| --- | --- | --- |
| `client/package.json` | 修改 | 客户端依赖与脚本 |
| `client/tsconfig.json` | 新建 | 客户端 TypeScript 配置 |
| `client/vite.config.ts` | 新建 | Vite、测试和 `/api` 开发代理 |
| `client/index.html` | 新建 | SPA HTML 入口 |
| `client/src/main.tsx` | 新建 | React 挂载入口 |
| `client/src/app/App.tsx` | 新建 | 应用根组件 |
| `client/src/app/router.tsx` | 新建 | 用户目录路由 |
| `client/src/app/providers.tsx` | 新建 | QueryClient 与全局 Provider |
| `client/src/app/styles.css` | 新建 | Tailwind 入口和全局基础样式 |
| `client/src/pages/user-directory/UserDirectoryPage.tsx` | 新建 | 页面编排与响应式布局 |
| `client/src/pages/user-directory/UserDirectoryPage.a11y.test.tsx` | 新建 | 组件级 axe 可访问性检查 |
| `client/src/features/directory/api/types.ts` | 新建 | 请求和 DTO 类型 |
| `client/src/features/directory/api/client.ts` | 新建 | `/api/users` 请求与响应解析 |
| `client/src/features/directory/query-state/schema.ts` | 新建 | URL 枚举、限制和默认值 |
| `client/src/features/directory/query-state/parse.ts` | 新建 | URL 解析、纠错和规范化 |
| `client/src/features/directory/query-state/serialize.ts` | 新建 | 稳定 URL 序列化 |
| `client/src/features/directory/hooks/useDirectoryQuery.ts` | 新建 | 无限查询和分页获取 |
| `client/src/features/directory/hooks/useDirectoryActions.ts` | 新建 | 搜索、筛选、排序和清除操作 |
| `client/src/features/directory/hooks/useDebouncedSearch.ts` | 新建 | 搜索草稿与防抖提交 |
| `client/src/features/directory/components/DirectorySearch.tsx` | 新建 | 搜索输入和清空操作 |
| `client/src/features/directory/components/SortControls.tsx` | 新建 | 排序字段和方向控件 |
| `client/src/features/directory/components/SelectedFilters.tsx` | 新建 | 已选条件、单项移除和一键清除 |
| `client/src/features/directory/components/FilterSidebar.tsx` | 新建 | 两类 Top 20 与立即筛选操作 |
| `client/src/features/directory/components/MobileFilterDrawer.tsx` | 新建 | 移动端筛选容器，不保存待应用状态 |
| `client/src/features/directory/components/UserVirtualList.tsx` | 新建 | 虚拟列表、触底和下一页编排 |
| `client/src/features/directory/components/UserCard.tsx` | 新建 | 用户摘要和详情触发入口 |
| `client/src/features/directory/components/DirectoryStateView.tsx` | 新建 | 首次加载、空结果和首次错误 |
| `client/src/features/directory/components/NextPageState.tsx` | 新建 | 后续加载、结束和后续错误 |
| `client/src/features/user-detail/UserDetailDialog.tsx` | 新建 | 只读详情弹窗 |
| `client/src/shared/Avatar.tsx` | 新建 | 头像显示和姓名占位回退 |
| `client/src/shared/AsyncStatus.tsx` | 新建 | 可感知的加载和错误状态文本 |
| `client/src/shared/api-error.ts` | 新建 | 前端统一 API 错误模型 |
| `client/src/test/setup.ts` | 新建 | Testing Library 和 DOM 测试配置 |

客户端测试与源文件同目录放置 `*.test.ts` / `*.test.tsx`，便于行为与实现共同维护。

### 服务端

| 文件/目录 | 操作 | 职责 |
| --- | --- | --- |
| `server/package.json` | 修改 | 服务端依赖、数据库和质量脚本 |
| `server/tsconfig.json` | 新建 | 服务端 TypeScript 配置 |
| `server/src/app.ts` | 新建 | 创建 Express 应用并挂载中间件/路由 |
| `server/src/server.ts` | 新建 | 配置、数据库初始化和监听入口 |
| `server/src/config/env.ts` | 新建 | 环境变量运行时校验 |
| `server/src/database/connection.ts` | 新建 | SQLite 连接、PRAGMA 和关闭 |
| `server/src/database/migrate.ts` | 新建 | 迁移发现、执行和记录 |
| `server/src/database/seed.ts` | 新建 | 非破坏性确定性种子入口 |
| `server/src/database/seed-data.ts` | 新建 | 可复现的数据生成与边界样本 |
| `server/src/database/migrations/001_initial.sql` | 新建 | 四表、约束和索引 |
| `server/src/startup/initialize.ts` | 新建 | 监听前迁移与空库条件 seed 编排 |
| `server/src/modules/users/user.types.ts` | 新建 | 内部查询对象和响应 DTO |
| `server/src/modules/users/user.validation.ts` | 新建 | 查询参数校验与规范化 |
| `server/src/modules/users/user.repository.ts` | 新建 | 参数化 SQL、分页和聚合 |
| `server/src/modules/users/user.service.ts` | 新建 | 读事务、查询编排和 DTO 组装 |
| `server/src/modules/users/user.controller.ts` | 新建 | HTTP 输入输出适配 |
| `server/src/modules/users/user.routes.ts` | 新建 | `GET /api/users` 路由 |
| `server/src/middleware/error-handler.ts` | 新建 | 统一安全错误响应 |
| `server/src/middleware/not-found.ts` | 新建 | API JSON 404 |
| `server/src/middleware/request-id.ts` | 新建 | 生成并传播安全请求标识 |
| `server/src/errors/app-error.ts` | 新建 | 可预期应用错误基类和 HTTP 状态 |
| `server/src/errors/error-codes.ts` | 新建 | 稳定错误机器码 |
| `server/src/logging/logger.ts` | 新建 | 仅记录允许字段的结构化错误日志 |
| `server/src/test/database.ts` | 新建 | 临时数据库与 fixture 工具 |

服务端测试与模块同目录放置；数据库集成测试文件使用 `*.int.test.ts` 区分纯单元测试。

---

## Chunk 1：基础设施与后端闭环

### 阶段 0：工作区与质量基线

**目标**

建立可重复的 TypeScript、构建、测试、lint 和 typecheck 基线，使后续每个阶段都能通过同一组质量命令验证。

**产出**

- 根目录统一脚本和两个工作区脚本。
- TypeScript、ESLint、Prettier、Vitest 和 Vite 配置。
- 客户端与服务端最小入口及各自 smoke test。
- 固定依赖锁文件和完整 `.gitignore`。

**实施步骤**

- [ ] 修改根目录与两个工作区 `package.json`，加入 Design 指定依赖与 `dev/build/test/lint/typecheck` 脚本。
- [ ] 新建共享 TypeScript、ESLint、Prettier 和 Vitest workspace 配置。
- [ ] 新建 Vite HTML、客户端挂载入口和最小 `App` smoke test。
- [ ] 新建 Express `app.ts`、`server.ts` 和“应用可由测试进程创建且不会监听固定端口”的 smoke test；结构化 API 404 留到阶段 2 实现。
- [ ] 先运行 smoke test，确认入口尚未实现时失败，再补齐最小入口使其通过。
- [ ] 更新 `.gitignore`，覆盖 `node_modules`、`dist`、coverage、Playwright 产物、`.env*` 和 `*.sqlite*`。
- [ ] 运行全量质量命令，修复配置级错误，不加入业务功能。
- [ ] 提交检查点：`chore: establish workspace quality baseline`。

**验证方式**

- `yarn install`：成功生成锁文件，无 workspace 解析错误。
- `yarn typecheck`：客户端和服务端均无类型错误。
- `yarn lint`：无 lint error。
- `yarn test`：两个 smoke test 通过。
- `yarn build`：生成客户端和服务端产物。

**阶段验收标准**

- 根目录可一条命令调用两个工作区的质量任务。
- 测试失败时返回非零退出码。
- 服务端测试不会占用固定端口或依赖开发数据库。

### 阶段 1：SQLite 结构、迁移与确定性种子

**目标**

建立 SQLite 持久化事实来源，使结构可版本化、种子可重复、边界数据可自动验证。

**产出**

- `users`、`nationalities`、`hobbies`、`user_hobbies` 四表。
- 外键、唯一约束、年龄约束和 Design 指定索引。
- 迁移记录与幂等迁移执行器。
- 非破坏性种子命令和显式重置入口。
- 临时测试数据库工具及数据库集成测试。

**实施步骤**

- [ ] 为迁移重复执行、四表存在、外键开启、约束和索引编写失败测试。
- [ ] 运行数据库测试，确认因 migration/connection 未实现而失败。
- [ ] 实现环境配置和 SQLite 连接，启用 `foreign_keys` 并设置明确数据路径。
- [ ] 编写 `001_initial.sql` 和迁移记录机制，使迁移可重复执行且不会重复建表。
- [ ] 为种子幂等性、爱好数量 0 至 10、超过 20 种国籍/爱好、重复排序值和固定边界样本编写失败测试。
- [ ] 实现固定随机种子或等价确定性生成器；普通 seed 在已有用户时不重复插入。
- [ ] 实现显式 reset 命令，确保命令名称清晰且普通启动不调用它。
- [ ] 固定重置入口为 `db:reset`；只对临时测试数据库验证显式调用后结构和确定性种子被重建，并断言 `dev`、`start`、`db:migrate`、`db:seed` 不会间接触发 reset。
- [ ] 运行数据库测试并检查第二次 migrate/seed 不改变记录总量。
- [ ] 提交检查点：`feat: add sqlite migrations and deterministic seed data`。

**验证方式**

- `yarn workspace presight-server db:migrate`：首次创建结构，第二次无破坏性变化。
- `yarn workspace presight-server db:seed`：空库生成数据，第二次执行不重复插入。
- 对临时测试数据库运行 `yarn workspace presight-server db:reset`：记录总数和固定边界样本恢复为确定性初始状态；该命令只在显式调用时执行。
- `yarn workspace presight-server test --run src/database`：迁移、约束、索引和种子测试全部通过。
- 使用测试查询确认每个用户 0 至 10 个爱好，且 fixture 覆盖 0、1、2、3+ 爱好。

**阶段验收标准**

- SQLite 文件是实际数据源，不从内存数组返回用户。
- 测试数据库与开发数据库隔离。
- 种子分布足以稳定产生多页结果和 Top 20 截断。
- 普通启动、迁移和 seed 均不会隐式删除已有数据。

### 阶段 2：完整用户目录查询 API

**目标**

一次性交付 Design 定义的 `GET /api/users` 契约，包括输入边界、组合筛选、稳定排序、分页、完整 hobbies 和动态 Top 20。

**产出**

- 用户查询参数 schema 与规范化查询对象。
- Repository、Service、Controller 和 Route 四层用户目录模块。
- 统一成功 DTO 和结构化错误响应。
- 规则级数据库集成测试和 HTTP 集成测试。

**实施步骤**

- [ ] 为默认值、重复参数去重、空值 400、长度/数量上限、非法枚举和非法分页编写 validation 失败测试。
- [ ] 实现 `user.validation.ts`，固定 `q`、数组、sort、direction、page、pageSize 的规范化结果。
- [ ] 为不区分大小写完整值包含搜索编写 repository 失败测试，覆盖多词不拆分、不跨字段和 `%`/`_` 按普通文本处理。
- [ ] 为国籍 OR、爱好 AND、三维 AND 和未知但语法有效筛选值 0 结果编写失败测试。
- [ ] 为四字段双方向排序、ID 最终 tie-breaker 和跨页无重复/遗漏编写失败测试。
- [ ] 为分页元数据编写失败测试，覆盖 0 条结果、未满一页、总数恰好为 pageSize 整数倍、最后一页和越界页；精确断言 `total`、`totalPages` 和 `hasNextPage`。
- [ ] 实现参数化基础过滤集合、排序白名单和 offset 分页查询。
- [ ] 为当前结果集 Top 20 编写失败测试，覆盖完整条件、count 降序、名称升序、最多 20 和 0 结果空数组。
- [ ] 实现总数、国籍 facet、爱好 facet 查询，并确保统计不忽略同维度已选条件。
- [ ] 为批量 hobbies 组装编写失败测试，确认无 N+1、无重复爱好且用户原顺序不变。
- [ ] 为响应规范化编写失败测试：`data.query.nationalities`/`hobbies` 去重并按名称升序，`data.query` 不含 page/pageSize，每个 User 的 `hobbies` 按名称升序。
- [ ] 实现 Service 只读事务，一次组装 users、pagination、query 和 facets。
- [ ] 为 200、400、404 和安全 500 编写 Supertest 失败测试。
- [ ] 实现 Controller、Route、not-found 与 error-handler，确保错误不包含 SQL、路径或堆栈。
- [ ] 运行所有服务端测试和静态检查。
- [ ] 提交检查点：`feat: implement user directory query api`。

**验证方式**

- `yarn workspace presight-server test --run src/modules/users`：validation、repository、service 和 API 测试通过。
- 启动服务端后请求默认 `/api/users`：返回 200，默认 `first_name asc`、page 1、pageSize 40。
- 使用固定 fixture 请求两页并合并 ID：无重复、无遗漏、顺序稳定。
- 对 0、未满一页、整数页和最后一页 fixture 检查 `totalPages`/`hasNextPage` 精确值。
- 传入乱序重复筛选值：响应 `data.query` 数组去重且升序，不含 page/pageSize；User hobbies 升序。
- 请求多国籍和多爱好组合：结果分别满足 OR 与 AND。
- 请求 0 结果条件：`users=[]` 且两个 facet 均为空。
- 直接请求 `?hobby=`、非法 sort 或超限 pageSize：返回结构化 400。

**阶段验收标准**

- 响应完整匹配 Design 的 DTO，包括 `data.query` 明确字段。
- 所有动态计数基于完整当前过滤集合，而非全局集合或当前页。
- 所有数据值通过绑定参数进入 SQL，排序字段与方向只通过白名单映射。
- 详情所需全部 hobbies 已随用户 DTO 返回，不存在额外详情接口。

---

## Chunk 2：前端闭环与核心交互

### 阶段 3：最小可运行全栈闭环

**目标**

让浏览器通过真实 `/api/users` 从 SQLite 显示首批用户卡片，形成可持续增量开发的最小全栈闭环。

**产出**

- QueryClient Provider、用户目录路由和页面骨架。
- API DTO、响应解析和第一页查询 hook。
- 用户卡片、首次加载、空结果和首次错误状态。
- 真实 API 联调 smoke test。

**实施步骤**

- [ ] 为 API client 的成功响应、结构错误和 HTTP 错误编写失败测试。
- [ ] 实现 DTO 类型和 `/api/users` 相对路径 client；错误转换为统一前端错误对象。
- [ ] 为默认页面的 loading → cards、empty、error → retry 编写组件失败测试。
- [ ] 实现 Query Provider、路由、`UserDirectoryPage`、`DirectoryStateView` 和基础 `UserCard`。
- [ ] 卡片展示头像、完整姓名、国籍、年龄、最多两个爱好和正确 `+n`；此阶段不打开详情。
- [ ] 配置 Vite `/api` 代理，确保业务代码没有硬编码 `localhost`。
- [ ] 新增最小浏览器 smoke test：启动真实 server/client 后可见种子用户卡片。
- [ ] 运行根目录质量命令并人工确认浏览器网络请求来自 `/api/users`。
- [ ] 提交检查点：`feat: deliver minimum full-stack directory slice`。

**验证方式**

- `yarn dev`：Vite 与 Express 同时启动，无端口冲突。
- 浏览器打开客户端：看到真实 SQLite 用户卡片。
- `yarn workspace presight-client test --run src/pages/user-directory`：加载、卡片、空和错误状态通过。
- `yarn playwright test --grep "minimum directory slice"`：真实全栈 smoke test 通过。
- `yarn build`：前后端生产构建通过。

**阶段验收标准**

- 完成“数据库 → API → React 页面”最小闭环。
- 客户端不依赖 mock 才能运行。
- API 失败不会被显示为空结果。
- 卡片 hobbies 摘要与 API 完整 hobbies 一致。

### 阶段 4：URL 状态、搜索与排序

**目标**

让 URL 成为搜索、筛选占位状态和排序的唯一持久来源，先交付搜索、默认排序、排序切换、刷新恢复和无效参数纠错。

**产出**

- URL schema、解析器、规范化器和序列化器。
- 搜索草稿与防抖提交。
- 排序字段/方向控件。
- 查询变化后的请求隔离、分页重置和滚动复位。
- URL 单元测试与浏览器恢复测试。

**实施步骤**

- [ ] 为默认值、重复值、稳定数组顺序、超长值、未知 sort/direction 和部分有效参数保留编写失败测试。
- [ ] 实现 `schema.ts`、`parse.ts` 和 `serialize.ts`，确保解析后仅在 URL 不规范时 replace。
- [ ] 为数据库中不存在但语法有效的筛选值编写测试，确认保留而非清理。
- [ ] 为搜索防抖、清空立即生效、搜索历史 replace 编写 hook 失败测试。
- [ ] 实现 `DirectorySearch` 和 `useDebouncedSearch`，完整搜索值不拆词。
- [ ] 为排序 push 历史、默认 `first_name asc`、浏览器后退恢复编写失败测试。
- [ ] 实现 `SortControls` 与 `useDirectoryActions` 的排序操作。
- [ ] 把规范化 URL 条件加入查询键；条件变化时取消/隔离旧请求并重置列表到顶部。
- [ ] 新增端到端测试：搜索、排序、刷新、分享 URL、浏览器后退和无效参数逐项清理。
- [ ] 提交检查点：`feat: synchronize search and sort with url state`。

**验证方式**

- `yarn workspace presight-client test --run src/features/directory/query-state`：所有规范化规则通过。
- 连续输入搜索文本：防抖结束后只使用完整值请求，URL 历史不按每次键入增长。
- 打开含非法 sort 但含有效 q 的 URL：sort 回退并清理，q 保留。
- 刷新 URL：恢复相同搜索和排序，从第一页与顶部开始。
- 直接请求 API malformed 参数：仍返回 400，与浏览器先清理的行为边界一致。

**阶段验收标准**

- 页面不存在第二份已生效查询状态。
- URL、控件、查询键和 API 参数始终表达同一条件。
- 弹窗、页码和滚动位置尚未且以后也不得写入 URL。

### 阶段 5：动态筛选、Top 20 与已选条件

**目标**

交付国籍 OR、爱好 AND 的立即筛选体验，并让侧栏严格展示当前完整结果集的 Top 20。

**产出**

- 桌面筛选侧栏基础形态。
- 国籍与爱好 Top 20 列表及计数。
- 独立已选条件区域、单项移除和一键清除。
- 0 结果下的空 facet 与恢复操作。
- 组合筛选组件和端到端测试。

**实施步骤**

- [ ] 为 facet count、排序、选中态和最多 20 项展示编写组件失败测试。
- [ ] 实现 `FilterSidebar`，只显示 API facets，不在客户端重算数量。
- [ ] 为已选值不在 Top 20、未知但语法有效值和 0 结果状态编写失败测试。
- [ ] 实现 `SelectedFilters`，数据只来自 URL；不占用 Top 20 候选位置。
- [ ] 实现国籍/爱好选择与取消的立即 URL push 操作。
- [ ] 实现“清除全部筛选”：清除 q、国籍和爱好，保留排序。
- [ ] 确保每次条件变化同时刷新 users、pagination 和两类 facets，不保留旧条件侧栏。
- [ ] 新增端到端测试：多国籍 OR、多爱好 AND、三维 AND、0 结果、逐项移除和一键清除。
- [ ] 提交检查点：`feat: add dynamic directory filters and facets`。

**验证方式**

- `yarn workspace presight-client test --run src/features/directory/components`：筛选组件测试通过。
- 选择两个国籍：结果包含任一国籍；URL 有两个重复 `nationality` 参数。
- 选择两个爱好：每个结果同时包含两个爱好；URL 有两个 `hobby` 参数。
- 每次筛选后比较 UI count 与 API 响应，完全一致。
- 0 结果时 Top 20 为空，但已选条件仍可见并可清除。

**阶段验收标准**

- 客户端不使用全局静态候选项替代 API facets。
- 已选条件和 Top 20 候选是两个独立展示集合。
- 筛选操作没有额外“应用”状态，桌面和后续移动布局语义一致。

### 阶段 6：虚拟化无限滚动

**目标**

把首屏查询扩展为稳定的多页无限加载，并用虚拟化保证已加载数据增长时 DOM 有界。

**产出**

- `useInfiniteQuery` 页面获取逻辑。
- TanStack Virtual 单列虚拟列表。
- 触底门控、后续加载、结束和后续错误状态。
- 分页重复检测与虚拟 DOM 回归测试。

**实施步骤**

- [ ] 为 `hasNextPage`、下一页参数和查询条件变化重置编写 hook 失败测试。
- [ ] 将第一页查询升级为 `useInfiniteQuery`，只在同一查询键内追加页。
- [ ] 为触底重复触发、请求中状态和无下一页编写失败测试。
- [ ] 实现 `UserVirtualList` 的末端检测，使用 `hasNextPage && !isFetchingNextPage` 门控。
- [ ] 接入 TanStack Virtual，使用稳定估算高度、真实测量和受控 overscan。
- [ ] 增加虚拟化回归测试：列表滚动到后续页后修改 q、筛选或排序，虚拟列表回到顶部且只显示新查询第一页。
- [ ] 增加开发/测试断言：合并页中出现重复用户 ID 时测试失败，不做静默去重。
- [ ] 实现 `NextPageState`，后续错误保留已有卡片并提供原条件重试。
- [ ] 编写端到端测试：滚动加载至少三页、顺序稳定、ID 唯一、结束后不再请求。
- [ ] 增加浏览器检查，确认卡片 DOM 数量不会随已加载总量线性增长。
- [ ] 提交检查点：`feat: add virtualized infinite directory scrolling`。

**验证方式**

- `yarn workspace presight-client test --run useDirectoryQuery`：页参数和重置行为通过。
- Playwright 加载至少三页：收集 ID 后无重复，顺序符合 API。
- 在第三页位置修改任一查询条件：滚动位置回到顶部，首个可见卡片来自新条件第一页。
- 网络面板或测试 spy：同一页不会并发重复请求，无下一页后请求停止。
- 已加载用户增长时，DOM 中卡片数保持在视口加 overscan 的数量级。
- 模拟下一页失败：已有列表保留，点击重试只重试下一页。

**阶段验收标准**

- 列表同时满足“虚拟化”和“无限滚动”，不能只实现其中之一。
- 条件变化不会把旧查询的后续页追加到新查询。
- 客户端不一次请求超过 API pageSize 的用户。

### 阶段 7：用户详情、响应式布局与可访问性

**目标**

完成只读详情弹窗和桌面/移动交互，并让全部核心操作支持键盘和明确焦点行为。

**产出**

- `UserDetailDialog`。
- 桌面双栏与移动筛选抽屉。
- 卡片键盘触发、弹窗焦点管理和头像失败占位。
- 响应式与可访问性组件测试、端到端测试。

**实施步骤**

- [ ] 为卡片点击/Enter/Space 打开详情、全部 hobbies 展示和 URL 不变编写失败测试。
- [ ] 实现受控 HTML `dialog` 组件，直接接收已加载 User DTO，不发详情请求。
- [ ] 固定详情关闭契约为关闭按钮、Escape 和点击 backdrop 均关闭；点击弹窗内容区域不关闭。为三种关闭入口、焦点进入、Tab 约束和关闭后焦点恢复编写失败测试。
- [ ] 实现统一弹窗关闭策略与焦点恢复，不重置列表、查询或滚动状态。
- [ ] 实现头像加载失败时的姓名占位，并覆盖卡片与详情。
- [ ] 实现桌面侧栏/主列表布局和移动筛选抽屉；移动端筛选仍立即生效。
- [ ] 为搜索、排序、筛选、卡片、弹窗和重试增加可识别标签与状态播报。
- [ ] 使用 `vitest-axe` 编写组件级检查，使用 `@axe-core/playwright` 编写 1440×900 桌面和 390×844 移动视口检查；严重度为 serious 或 critical 的 violation 必须为 0。
- [ ] 提交检查点：`feat: add accessible user detail and responsive layout`。

**验证方式**

- `yarn workspace presight-client test --run UserDetailDialog`：详情和焦点测试通过。
- 仅使用键盘完成搜索、排序、筛选、打开详情、关闭详情和重试。
- 打开/关闭详情前后比较 URL：完全不变。
- 详情中显示全部爱好；卡片仍只显示最多两个和 `+n`。
- 移动视口下关键控件无遮挡，筛选抽屉和详情均可关闭。
- `yarn workspace presight-client test --run UserDirectoryPage.a11y`：组件级 axe 检查 serious/critical 为 0。
- `yarn playwright test e2e/directory.a11y.spec.ts`：1440×900 与 390×844 两个视口 serious/critical 为 0。

**阶段验收标准**

- 详情弹窗没有独立 API、路由或 URL 参数。
- 关闭详情后返回原卡片焦点，目录状态保持。
- 桌面与移动只有布局差异，没有筛选业务语义差异。

---

## Chunk 3：加固、交付与验收

### 阶段 8：错误恢复、安全与一致性加固

**目标**

完成首次/后续错误恢复、过期请求隔离、输入攻击面测试和安全错误边界，使应用在异常条件下仍保持可理解状态。

**产出**

- 完整首次错误和后续错误重试行为。
- 请求取消/查询键隔离验证。
- SQL 通配符、注入和内容注入回归测试。
- 安全日志与响应边界。
- 数据一致性回归测试。

**实施步骤**

- [ ] 为快速切换查询时旧响应不得覆盖新视图编写失败测试。
- [ ] 接入 AbortSignal 或 TanStack Query 等价取消机制，并验证过期响应隔离。
- [ ] 为首次请求失败、后续页失败、重试成功和修改条件后恢复编写组件/E2E 测试。
- [ ] 为错误状态优先级编写失败测试：首次 500 只显示首次错误，0 条 200 只显示空结果，后续 500 保留卡片并只显示末端重试；实现后使测试通过。
- [ ] 为 SQL 注入样例、`%`/`_` 字面搜索、超长输入和超多筛选编写服务端回归测试。
- [ ] 为姓名、国籍和爱好中的 HTML/脚本样例编写客户端文本渲染测试。
- [ ] 为 400/404/500 错误 envelope 编写失败测试，断言稳定 `code`、安全 `message`、允许字段和 `requestId`，且响应不含 SQL、路径、堆栈或环境变量。
- [ ] 为安全 HTTP 与日志边界编写失败测试：响应无 `X-Powered-By`；错误日志只允许 requestId、code、method、path 和内部错误类别，不记录查询值、秘密或完整堆栈。
- [ ] 实现 request-id 中间件和受控 logger，使同一错误响应与服务端日志可用 requestId 关联。
- [ ] 运行依赖审计并处理高严重度生产依赖问题；无法处理时记录风险与原因。
- [ ] 提交检查点：`fix: harden directory error and security boundaries`。

**验证方式**

- 快速连续修改 q：最终只显示最后条件结果，旧响应无法覆盖。
- 首次失败后重试：恢复列表；后续页失败时已有列表不消失。
- 服务端安全测试确认注入字符串仅作为普通文本。
- 客户端安全测试确认数据不会作为 HTML 执行。
- API 边界测试确认 400/404/500 envelope、requestId 关联、无 `X-Powered-By` 和日志允许字段全部通过。
- `yarn lint`、`yarn typecheck`、`yarn test`、`yarn build` 四条独立命令全部通过。
- 生产依赖审计无未解释的高严重度问题。

**阶段验收标准**

- 所有外部输入有服务端独立校验。
- SQL 数据值参数化，排序标识符白名单化。
- 客户端和错误响应不泄露内部实现或执行数据内容。
- 异常状态下 URL 和已成功加载数据尽可能保留。

### 阶段 9：Docker、运行脚本与交付文档

**目标**

完成全新环境可复现的本地与 Docker 运行方式，并保证 SQLite 在容器重建和重启时正确持久化。

**产出**

- 多阶段 Dockerfile。
- 单服务 `docker-compose.yml` 与 SQLite 命名卷。
- Express 生产静态资源和 SPA fallback。
- 启动时 migrate → 空库 seed → HTTP listen 的明确顺序。
- 完整 README 运行说明。

**实施步骤**

- [ ] 为生产静态文件、SPA 非 API fallback 和未知 API JSON 404 编写服务端集成测试。
- [ ] 实现 Express 生产静态资源服务，确保 `/api` 路由优先于 SPA fallback。
- [ ] 编写多阶段 Dockerfile：安装、客户端构建、服务端构建、最小非 root 运行镜像。
- [ ] 编写 Compose：单应用端口、`DB_PATH`、命名卷和明确启动命令。
- [ ] 实现容器启动顺序：应用所有尚未执行的迁移后检查 `users` 空表，仅空库 seed，然后监听。
- [ ] 为 `startup/initialize.ts` 编写集成测试：全新库迁移并 seed 一次；已有非空库跳过 seed；已有非空库存在待执行迁移时先迁移且不 reseed；初始化 promise 完成前 HTTP listener 不启动。
- [ ] 验证普通重启不重复迁移、不重建种子、不覆盖 SQLite。
- [ ] 实现 `scripts/verify-api-parity.mjs`，对本地与 Docker 基础 URL 运行同一组默认、搜索、OR/AND、排序、分页和 0 结果查询，规范化后比较 users ID、pagination 和 facets。
- [ ] 更新 README：环境要求、安装、迁移、seed、dev、test、build、生产启动和 Docker Compose。
- [ ] 在全新临时环境按 README 逐条执行，修正文档与实际命令差异。
- [ ] 提交检查点：`chore: add docker delivery and run documentation`。

**验证方式**

- 本地：按 README 从空依赖和空数据库完成安装、迁移、seed、dev 和 build。
- Docker：`docker compose up --build` 后一个端口同时提供 SPA 和 `/api/users`。
- 记录一个已知数据库状态，重启容器后总数与样本 ID 不变。
- `yarn workspace presight-server test --run src/startup`：四类启动顺序测试通过，监听只在初始化成功后开始。
- 先对本地服务、再对 Docker 服务运行 `scripts/verify-api-parity.mjs`：确定性查询输出完全一致。
- 请求未知 `/api/not-found`：JSON 404；刷新客户端非 API 路由：返回 SPA。
- 容器进程以非 root 用户运行，SQLite 卷可正常读写。

**阶段验收标准**

- 全新 Docker 卷无需手工进入容器即可启动完整应用。
- 已有卷重启不丢数据、不重复插入。
- 源码仓库不包含生成的 SQLite 文件、环境秘密或构建产物。
- README 命令与实际脚本完全一致。

### 阶段 10：全量验收、回归与最终审查

**目标**

用自动化和人工检查证明 BRD 与 Design 的全部必须项已实现，并完成正确性、回归、安全和交付风险审查。

**产出**

- 全量单元、集成、组件和 E2E 通过记录。
- BRD/Design 验收矩阵。
- 最终 diff 审查和残余风险说明。
- 可交付的本地与 Docker 构建。

**实施步骤**

- [ ] 新建 `docs/ACCEPTANCE_MATRIX.md`，将 BRD 每个“本期必须做”和 Design 每项验证标准映射到精确测试文件、命令或人工证据。
- [ ] 运行前后端全量测试、lint、typecheck 和生产构建。
- [ ] 运行完整 Playwright 套件，覆盖桌面与移动视口。
- [ ] 使用确定性数据复核搜索、OR/AND、Top 20、排序和跨页连续性。
- [ ] 使用浏览器复核 URL 刷新/分享/纠错、无限滚动、详情和错误重试。
- [ ] 从全新 Docker 卷完成端到端启动与持久化复核，并用 `scripts/verify-api-parity.mjs` 证明本地与 Docker 在相同确定性查询集上的 DTO 完全一致。
- [ ] 审查最终 diff，重点检查未校验输入、动态 SQL、日志泄露、无测试规则和无关范围扩张。
- [ ] 使用 `requesting-code-review` 发起独立最终代码审查，修复阻塞问题后重新运行受影响验证。
- [ ] 新建并更新 `docs/RESIDUAL_RISKS.md`，记录未消除风险、影响、缓解措施和接受理由；不得以“计划后补测试”关闭必须项。
- [ ] 提交检查点：`chore: complete directory acceptance verification`。

**验证方式**

- `yarn lint`：通过。
- `yarn typecheck`：通过。
- `yarn test`：通过，包含数据库与 API 集成测试。
- `yarn build`：客户端与服务端生产构建通过。
- `yarn playwright test`：桌面与移动核心流程通过。
- `docker compose up --build`：全新卷启动成功，真实浏览器流程通过。
- `scripts/verify-api-parity.mjs`：本地与 Docker 的确定性查询输出完全一致。
- 依赖审计和独立代码审查无未解决的高严重度问题。

**阶段验收标准**

- 验收矩阵不存在未覆盖的 BRD 必须项。
- 固定数据和条件下，多页用户无重复、无遗漏，Top 20 数量和顺序正确。
- 刷新/分享恢复查询条件，但不恢复页数、滚动和详情。
- 虚拟列表 DOM 有界，后续页失败保留已有数据。
- 本地和 Docker 的核心业务行为一致。
- 所有阻塞级 review 问题已修复并有回归证据。
- `docs/ACCEPTANCE_MATRIX.md` 无未映射必须项，`docs/RESIDUAL_RISKS.md` 无未解释的高严重度风险。

## 全局验收标准

### 功能验收

- [ ] SQLite 是用户数据唯一事实来源，种子和迁移可重复运行。
- [ ] API 支持文本、国籍、爱好、排序、分页和当前结果集 Top 20。
- [ ] 客户端支持搜索、立即筛选、排序、虚拟无限滚动和详情弹窗。
- [ ] 卡片最多展示两个爱好并正确显示 `+n`，详情展示全部爱好。
- [ ] 首次加载、后续加载、空结果、首次错误和后续错误状态清晰区分。
- [ ] 桌面和移动均可完成全部核心流程。

### 规则验收

- [ ] 搜索不区分大小写，以完整输入分别包含匹配名字或姓氏；不拆词、不跨字段。
- [ ] 多国籍是 OR，多爱好是 AND，文本与两个维度之间是 AND。
- [ ] Top 20 使用全部当前条件，按 count 降序、名称升序，最多 20 项。
- [ ] 0 结果时 users 和两个 facet 为空，已选条件仍可见、可移除。
- [ ] 默认排序为 `first_name asc`，所有排序以 ID 作为最终 tie-breaker。
- [ ] 同一稳定数据和条件下，连续分页无重复、无遗漏。

### 状态验收

- [ ] URL 表达 q、国籍、爱好、排序字段和方向。
- [ ] 无效 URL 参数逐项清理或回退，不破坏其他有效参数。
- [ ] 刷新和分享恢复查询条件并从第一页/顶部开始。
- [ ] 已加载页、滚动位置和详情弹窗不进入 URL。
- [ ] 条件变化时列表、分页和两个 facet 同步刷新，不出现混合状态。

### 质量与安全验收

- [ ] 关键规则有自动化回归测试，不能只由 E2E 或人工覆盖。
- [ ] 外部输入有客户端 URL 纠错和服务端独立校验。
- [ ] SQL 值全部参数化，排序标识符白名单化。
- [ ] 页面以文本渲染外部数据，错误响应与日志不泄露敏感细节。
- [ ] 虚拟化使 DOM 数量与视口相关，而非与已加载总数线性增长。
- [ ] lint、typecheck、test、build、E2E 和 Docker 验证全部通过。

### 交付验收

- [ ] README 包含准确的本地和 Docker 启动说明。
- [ ] 全新环境可以初始化并运行应用。
- [ ] Docker 使用持久卷，重启不重建已有数据。
- [ ] Docker 容器使用非 root 运行，源码不包含秘密或生成数据库。
- [ ] React 源码、Node.js 源码、Dockerfile、Compose 和运行说明全部交付。

## 阶段退出规则

- 任一阶段的目标、产出或验证方式未满足，该阶段不得标记完成。
- 验证失败时不得跳过测试进入下一阶段；先定位根因并补回归测试。
- 阶段审查发现契约或业务规则偏差时，必须回到最近责任阶段修复。
- 推荐项 `/api/health` 不阻塞核心验收；如果实现，必须保持最小响应且不得泄露配置。
- 不得在实施中加入认证、写操作、独立详情路由或其他 BRD 明确不做项。

## 执行交接

本计划获用户确认后才能执行。执行时从阶段 0 开始，首先建立独立工作分支或 worktree，并使用 `subagent-driven-development` 按阶段或独立任务分配工作；每个阶段完成后进行测试和代码审查，再进入下一阶段。

在用户确认前，不运行本计划中的安装、生成、迁移、构建、测试、Docker 或编码步骤。
