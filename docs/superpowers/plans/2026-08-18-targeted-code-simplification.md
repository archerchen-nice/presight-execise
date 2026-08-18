# Targeted Code Simplification Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reduce manual error and cache lifecycle code without changing any public API, URL, database, UI, or runtime behavior.

**Architecture:** Keep the existing Express, TanStack Query, and React boundaries. Delegate already-started responses to Express, rely on Express for synchronous route errors, and attempt to replace manual directory cache eviction with TanStack Query's inactive-query garbage collection only if characterization tests prove exact equivalence. Use the canonical URL serializer as the page's single query identity.

**Tech Stack:** TypeScript, Express 5, React 19, TanStack Query 5, React Router 7, Vitest, Testing Library, Playwright.

**Design:** `docs/superpowers/specs/2026-08-18-targeted-code-simplification-design.md`

---

## Chunk 1: Behavior-preserving simplification

### Task 1: Harden and simplify the Express error path

**Files:**

- Create: `server/src/middleware/error-handler.test.ts`
- Modify: `server/src/middleware/error-handler.ts:7-42`
- Modify: `server/src/modules/users/user.controller.ts:9-20`
- Modify: `server/src/modules/health/health.routes.ts:4-20`
- Verify: `server/src/app.test.ts`
- Verify: `server/src/modules/users/users.http.test.ts`

- [ ] **Step 1: Write the failing `headersSent` regression test**

Instantiate `createErrorHandler` with an injected logger and call it with an Express-compatible response double whose `headersSent` is `true`. The test must prove that the current implementation is wrong by asserting:

```ts
expect(next).toHaveBeenCalledOnce();
expect(next).toHaveBeenCalledWith(error);
expect(response.status).not.toHaveBeenCalled();
expect(response.json).not.toHaveBeenCalled();
```

The response double must include `locals.requestId`, `headersSent`, `status`, and `json`; the request double must include only `method` and `path`. Do not add a new mocking library.

- [ ] **Step 2: Run the focused test and record RED**

Run:

```bash
corepack yarn workspace presight-server test --run src/middleware/error-handler.test.ts
```

Expected: non-zero exit because `next(error)` is not called and the handler attempts to write a JSON response.

- [ ] **Step 3: Implement the minimum error-handler fix**

At the start of the returned error middleware, before custom logging or JSON output, add:

```ts
if (response.headersSent) {
  next(error);
  return;
}
```

Remove `void next`. Keep all safe logging and envelope logic byte-for-byte equivalent for responses that have not started.

- [ ] **Step 4: Remove redundant synchronous route `try/catch` blocks**

In `createListUsersController`, return a synchronous handler that parses the query and sends the directory response directly. In `createHealthRouter`, execute `SELECT 1` and send the health response directly. Do not convert either handler to `async`, add wrappers, or change response payloads.

Expected controller shape:

```ts
return (request, response) => {
  const query = parseUserQuery(request.query as Record<string, unknown>);
  response.json({ data: directoryQuery(database, query) });
};
```

- [ ] **Step 5: Run backend focused tests and confirm GREEN**

Run:

```bash
corepack yarn workspace presight-server test --run \
  src/middleware/error-handler.test.ts \
  src/app.test.ts \
  src/modules/users/users.http.test.ts
```

Expected: all tests pass; existing database failure and health failure cases still return the safe `INTERNAL_ERROR` envelope.

- [ ] **Step 6: Run backend static checks**

Run:

```bash
corepack yarn workspace presight-server typecheck
corepack yarn workspace presight-server lint
```

Expected: both commands exit 0.

- [ ] **Step 7: Commit the backend change**

```bash
git add \
  server/src/middleware/error-handler.test.ts \
  server/src/middleware/error-handler.ts \
  server/src/modules/users/user.controller.ts \
  server/src/modules/health/health.routes.ts
git commit -m "refactor: simplify express error propagation"
```

### Task 2: Lock down query-lifecycle characterization

**Files:**

- Modify: `client/src/features/directory/hooks/useDirectoryQuery.test.ts:1-285`

- [ ] **Step 1: Add the Strict Mode baseline test**

Add a wrapper that nests the existing `QueryClientProvider` inside `StrictMode`. Use a deferred fetch mock that listens to each request's AbortSignal. The test must reflect the measured current Chromium baseline:

```ts
expect(fetcher).toHaveBeenCalledTimes(2);
expect(requests[0]?.signal?.aborted).toBe(true);
expect(requests[1]?.signal?.aborted).toBe(false);
expect(successfulResponses).toBe(1);
```

The first aborted promise must reject with an `AbortError`; only the second request resolves with page 1. Do not assert that Strict Mode issues a single request.

- [ ] **Step 2: Add the in-flight next-page condition-change test**

Exercise this exact sequence:

1. Resolve A page 1 with `hasNextPage: true`.
2. Call `fetchNextPage()` and leave A page 2 unresolved.
3. Rerender with B (`sort: age`).
4. Assert A page 2's AbortSignal is aborted.
5. Resolve B page 1 and assert the selected data contains only B.
6. Attempt to resolve A page 2 late and assert B remains unchanged.
7. Rerender A and assert a fresh A page 1 request occurs and the old page stack is not restored.
8. Assert `client.getQueryData(['unrelated'])` remains unchanged.

- [ ] **Step 3: Run the characterization tests against the current implementation**

Run:

```bash
corepack yarn workspace presight-client test --run \
  src/features/directory/hooks/useDirectoryQuery.test.ts
```

Expected: all tests, including both new characterization cases, pass before production code changes. If either new test fails because the test does not accurately model the observed browser lifecycle, correct the test fixture rather than changing implementation in this task.

- [ ] **Step 4: Commit the characterization tests**

```bash
git add client/src/features/directory/hooks/useDirectoryQuery.test.ts
git commit -m "test: characterize directory query lifecycle"
```

### Task 3: Simplify directory cache and page identity

**Files:**

- Modify: `client/src/features/directory/hooks/useDirectoryQuery.ts:1-93`
- Modify: `client/src/features/directory/hooks/useDirectoryQuery.test.ts:54-74`
- Modify: `client/src/pages/user-directory/UserDirectoryPage.tsx:1-32,96-98`
- Modify only if required by an existing assertion: `client/src/pages/user-directory/UserDirectoryPage.test.tsx`
- Verify: `e2e/directory.spec.ts`

- [ ] **Step 1: Simplify the query key**

Represent all normalized directory conditions as one serializable object in the query key:

```ts
export function directoryQueryKey(query: DirectoryQuery) {
  return ['directory', 'users', query] as const;
}
```

Update the exact query-key unit test accordingly. Page remains excluded because it is an infinite-query page parameter.

- [ ] **Step 2: Attempt the minimum TanStack Query lifecycle implementation**

In `useDirectoryQuery`:

- remove `useQueryClient`, `useEffect`, `useMemo`, and `useRef`;
- remove JSON stringify/parse cloning and previous-query tracking;
- use `directoryQueryKey(query)` directly;
- keep `initialPageParam`, `queryFn` AbortSignal forwarding, `getNextPageParam`, and `select` unchanged;
- set `gcTime: 0` for this directory query only.

Do not change global QueryClient defaults and do not remove or limit loaded pages while a query is active.

- [ ] **Step 3: Run query lifecycle tests immediately**

Run:

```bash
corepack yarn workspace presight-client test --run \
  src/features/directory/hooks/useDirectoryQuery.test.ts
```

Expected: all tests pass, including:

- Strict Mode remains exactly one aborted request followed by one successful request;
- page 1 in-flight cancellation still works;
- page 2 in-flight cancellation and late-response isolation work;
- A -> B -> A returns to fresh page 1;
- unrelated cache remains present.

If `gcTime: 0` fails any of these behaviors, do not weaken the tests. Restore explicit `cancelQueries`/`removeQueries`, then simplify only the query identity and move the previous-key eviction into a small private hook or function in the same file. No timer delay or arbitrary non-zero `gcTime` is allowed as a workaround.

- [ ] **Step 4: Use the canonical URL serialization as page identity**

In `UserDirectoryPage`, replace `JSON.stringify(actions.query)` with:

```ts
const queryIdentity = serializeDirectoryQuery(actions.query);
```

Use `queryIdentity` for the previous-query ref, scroll-reset effect dependency, and `UserVirtualList` key. Import the existing serializer; do not add another identity helper.

- [ ] **Step 5: Run focused page and URL tests**

Run:

```bash
corepack yarn workspace presight-client test --run \
  src/features/directory/hooks/useDirectoryQuery.test.ts \
  src/features/directory/query-state/directoryQueryState.test.ts \
  src/pages/user-directory/UserDirectoryPage.test.tsx
```

Expected: all tests pass; condition changes still clear old content, request page 1, and scroll to the top.

- [ ] **Step 6: Review the diff for actual simplification**

Run:

```bash
git diff --stat
git diff -- client/src/features/directory/hooks/useDirectoryQuery.ts \
  client/src/pages/user-directory/UserDirectoryPage.tsx
```

Acceptance: runtime code is shorter and contains fewer lifecycle primitives. Do not modify `useDirectoryActions.ts`; its explicit callbacks are currently clearer than introducing a generic patch helper.

- [ ] **Step 7: Commit the frontend simplification**

```bash
git add \
  client/src/features/directory/hooks/useDirectoryQuery.ts \
  client/src/features/directory/hooks/useDirectoryQuery.test.ts \
  client/src/pages/user-directory/UserDirectoryPage.tsx \
  client/src/pages/user-directory/UserDirectoryPage.test.tsx
git commit -m "refactor: simplify directory query lifecycle"
```

Only add `UserDirectoryPage.test.tsx` if it actually changed.

### Task 4: Full verification and final review

**Files:**

- Verify only; do not add features or unrelated cleanup.

- [ ] **Step 1: Run the full local quality gate**

```bash
corepack yarn install --frozen-lockfile
corepack yarn lint
corepack yarn typecheck
corepack yarn test
corepack yarn build
corepack yarn format:check
git diff --check HEAD~2..HEAD
```

Expected: install exits 0; lint, typecheck, build, and format exit 0; all previous 186 tests plus the new tests pass.

- [ ] **Step 2: Run the complete functional browser suite**

```bash
corepack yarn test:e2e
```

Expected: all 15 Chromium tests pass, especially infinite scrolling, query changes, Back navigation, request isolation, loading, and retry.

- [ ] **Step 3: Run production dependency security audit**

```bash
corepack yarn audit --groups dependencies --level high
```

Expected: exit 0 with no unresolved high or critical production vulnerability.

- [ ] **Step 4: Review scope and runtime code delta**

```bash
git status --short
git diff --stat efcb669..HEAD
git diff --check efcb669..HEAD
```

Confirm:

- no API, URL, database, CSS, dependency, Docker, or README change;
- no new runtime file or dependency;
- runtime code delta is zero or negative;
- only the planned tests and implementation files changed.

- [ ] **Step 5: Request independent code review**

Provide the reviewer with base `efcb669`, final HEAD, this plan, and the design document. Require findings ordered by Critical, Important, Minor and specifically ask for checks on Express `headersSent`, synchronous error forwarding, Strict Mode cancellation, in-flight page 2 isolation, cache scope, and behavior equivalence.

- [ ] **Step 6: Resolve review findings and rerun affected gates**

Fix every Critical or Important issue with a regression test. Re-run focused tests plus the complete quality gate for any runtime change. Minor findings may be deferred only when they are outside the approved scope and are explicitly reported.

- [ ] **Step 7: Report the result**

Report commit SHAs, deleted versus added runtime lines, RED/GREEN evidence, full command results, browser results, review findings, and any deliberately unchanged items. Do not claim a simplification if runtime code grew without a documented correctness reason.
