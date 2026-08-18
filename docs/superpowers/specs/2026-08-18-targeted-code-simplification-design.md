# Targeted Code Simplification Design

## 结论

本次采用小范围、行为等价的减法式重构。只处理错误中间件健壮性、Express 同步错误流、目录查询缓存生命周期和查询身份重复表达；不改变业务功能、API、URL、数据库、UI 或部署方式。

## 目标

结论：以更少的手工状态和样板代码维持当前全部行为，并补齐一个错误处理边界。

具体目标：

- 已发送响应发生后续错误时，交回 Express 默认错误处理器，避免二次写响应。
- 让 Express 直接捕获同步路由异常，删除重复的 `try/catch -> next(error)`。
- 使用 TanStack Query 自身的 query key 和垃圾回收语义重置无限查询，不再手工追踪、取消和删除上一个目录查询。
- 页面只使用一种规范化查询身份，避免 URL 序列化与 JSON fingerprint 漂移。
- 只有在调用代码和总代码行数确实减少时，才合并重复的查询更新逻辑。

## 不变契约

结论：重构不得产生任何用户可观察的功能变化。

- `GET /api/users`、`GET /api/health` 的路径、状态码和 JSON 结构不变。
- 安全错误 envelope、request ID 和日志字段不变。
- 搜索、筛选、排序、facet、分页语义不变。
- URL 参数名称、默认值省略规则、规范化顺序、Back/刷新/分享行为不变。
- 任一目录条件变化后滚动回顶部，并且只从第一页重新加载。
- A 已加载多页后切换到 B，再 Back 到 A 时，不得同步恢复 A 的旧多页缓存。
- React Strict Mode 的首次 mount -> unmount -> remount 保持当前请求生命周期：第一次 page 1 请求被取消，第二次成功；不得产生更多请求或多个成功响应。
- A 的后续页请求仍在飞行时切换到 B，旧请求必须被取消；旧响应不得污染 B，Back 到 A 也不得恢复旧页栈。
- 无限滚动、虚拟化、loading/empty/error/retry 和移动端行为不变。

## 后端方案

结论：保留现有模块边界，只简化错误传播。

在错误处理中，若 `response.headersSent` 为真，则调用 `next(error)` 并立即返回；否则继续使用现有安全日志和 JSON envelope。

用户列表 controller 和健康检查 route 中的操作均为同步操作。删除局部 `try/catch`，由 Express 捕获同步异常并送入现有错误中间件。不新增 controller 基类、异步包装器或通用路由抽象。

## 前端方案

结论：用 TanStack Query 的既有语义替代手工缓存生命周期管理。

目录 query key 直接包含规范化、可序列化的查询条件。优先验证由 `useInfiniteQuery` 的失活缓存回收策略替代手工清理：条件切换后旧目录查询退出活动状态并被清除，返回旧条件时从 `initialPageParam = 1` 重新开始。

该替代方案必须同时通过 Strict Mode 基线和后续页在途取消测试。如果立即回收会在当前“一次取消、一次成功”之外增加请求、改变取消时序或造成旧页污染，则不采用 `gcTime: 0`；保留显式取消/删除语义，只对其身份计算和封装做减法。减少代码不能优先于行为等价。

删除仅为手工缓存清理服务的 `useQueryClient`、JSON 序列化/反序列化、previous-query ref 和 effect。取消信号仍由 TanStack Query 传给 `getUsers`，分页展平和重复 ID 防护不变。

页面的列表重建和滚动复位改用现有 `serializeDirectoryQuery` 产生的规范化字符串作为唯一查询身份，不再另行 `JSON.stringify`。

`useDirectoryActions` 仅允许增加文件内私有的小型 patch helper；如果 helper 不能减少重复或让调用更清楚，则不改该文件。

## 数据流与错误流

结论：数据流不变，只减少中间控制代码。

1. URL 被解析为规范化目录查询。
2. 完整查询进入 query key，并由第一页开始请求。
3. 条件变化产生新 key，旧 key 被取消和清除；具体由通过回归测试的最简单机制完成。
4. HTTP AbortSignal、响应校验、分页展平和 UI 状态沿用现状。
5. 后端同步异常直接进入统一错误中间件；已发送响应的异常交给 Express 默认处理器。

## 测试策略

结论：一个行为修复采用 RED -> GREEN，其余重构依靠既有特征测试证明等价。

- 先新增 `headersSent` 回归测试，证明当前错误处理器会尝试二次响应或未调用 `next`，再实现修复。
- 新增 Strict Mode 特征测试：首次双重挂载期间，同一条件发出两个第一页请求，第一次 AbortSignal 被触发且只有第二次成功。该基线已通过真实 Chromium 观测确认，重构后不得增加请求或成功响应。
- 新增后续页在途切换测试：A 的 `fetchNextPage` 未完成时切到 B，断言 A 的 AbortSignal 已触发、B 只含自身第一页；随后 Back 到 A，断言重新请求 A 第一页且不恢复旧页栈。
- 保留并运行现有 A -> B -> Back A、第一页在途取消、第一页重置和无关缓存保留测试。
- 保留并运行后端 HTTP 安全 envelope、健康检查失败和数据库查询失败测试。
- 运行全部 Vitest、Chromium E2E、lint、typecheck、build 和 format check。
- 最终 diff 必须不包含 API、URL、数据库 schema、CSS、依赖或 Docker 变更。

## 预期变更范围

结论：优先控制在现有文件内，不新增运行时代码文件或依赖。

预计涉及：

- `server/src/middleware/error-handler.ts` 及其测试。
- `server/src/modules/users/user.controller.ts`。
- `server/src/modules/health/health.routes.ts`。
- `client/src/features/directory/hooks/useDirectoryQuery.ts` 及其测试。
- `client/src/pages/user-directory/UserDirectoryPage.tsx` 及其测试。
- 可选的 `client/src/features/directory/hooks/useDirectoryActions.ts` 及其测试。

明确不涉及：数据库、API contract、样式、Docker、依赖升级、共享 workspace、新状态管理或新抽象层。

## 验收标准

结论：只有代码更少或职责更清晰且全部行为保持不变，优化才算完成。

- 新增的 `headersSent` 回归测试通过。
- 当前 186 个 Vitest 测试及新增测试全部通过。
- 当前 15 个核心 Chromium E2E 全部通过。
- lint、typecheck、build、format check 和 `git diff --check` 全部通过。
- 除测试外，净新增运行时代码应为零或负数。
- 不新增依赖、不新增业务能力、不改变公开契约。
