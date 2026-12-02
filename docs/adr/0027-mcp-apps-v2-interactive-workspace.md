# ADR-0027: MCP Apps v2 Interactive Workspace (`v0.11.0`) & Zero-JS Motion Architecture

## Status

Accepted — **Track A and Track B** implemented locally for `v0.11.0` (preserving the exact 7 model-visible tools in `public_mvp` while adding the read-only `visibility: ["app"]` helper `app_inspect_bid_bundle` and wiring `getBranding()` into OAuth consent). Production deployment and `v0.11.0` version bump remain held until OpenAI (`C-OhjkNa7dfksZ`) and Anthropic (`jp-bids-mcp-connector`) reviews complete.

## Context

Extending [ADR-0014](./0014-mcp-apps-host-actions.md), `官公需入札ワークスペース (JP Bids)` renders `ui://jp-bids/search-results.html` as a single-file bundle inside a sandboxed host `iframe` (`connectDomains: []`, `resourceDomains: []`). An audit of `v0.10.2` identified opportunities to modernize the workspace to 2026 Web Platform and Agentic UI standards without increasing bundle footprint or adding external dependencies:

1. `.bid-card` previously nested an `<input type="checkbox">` inside a `<button>`, creating an invalid interactive nesting pattern for keyboard and screen reader users.
2. Responsive layout relied on viewport `@media (max-width: 640px)` rather than CSS Container Queries (`@container`), which cannot adapt cleanly when hosted in narrow Claude side panels vs. full-screen mode.
3. Inspection actions (`📄 要件抽出`, `🔍 詳細取得`) always consumed an LLM turn via `sendMessage`, whereas `callServerTool` allows instant in-workbench previewing without consuming model context.
4. Modern CSS primitives (`scroll-state`, `animation-timeline: scroll()`, `element.startViewTransition()`, `@starting-style`, native `[popover]` + `position-area`, `forced-colors: active`, `prefers-reduced-motion`) eliminate heavy JS animation dependencies when paired with deterministic fallbacks.

## Decision

### 1. Track A — Zero-JS Motion, WCAG 2.2 AA Semantics, and Inline Agentic Inspector (7-Tool Contract Unchanged)

- **Semantic Non-Nested Cards & Keyboard Navigation**:
  - Render `.lane-cards` as `<ul role="list">` containing `<li class="bid-card">` with sibling `<label><input type="checkbox" /></label>` and `<button class="bid-card-trigger" aria-pressed="...">`, preserving `.bid-card input[type=checkbox]` selector compatibility for automated harnesses and Gate 1 (`T08-D`).
  - Support `ArrowUp` / `ArrowDown` list navigation and `Escape` dismissal for overlays/panels, centralized `role="status"` (`aria-live="polite"`) and `role="alert"` live regions, `:focus-visible` outlines, WCAG 2.5.8 target sizing, `@media (forced-colors: active)`, and case-by-case `@media (prefers-reduced-motion: reduce)` overrides.
- **Zero-JS Motion & Container-Query Bento 2.0**:
  - Use `@container workspace` and `@container workbench` (split into an outer `.workbench-container` for `inline-size` and inner `.workbench` for `scroll-state` so container types do not collide).
  - Use sticky `::before` / `::after` scroll shadows via `@container scroll-state(...)` with progressive fallbacks to `animation-timeline: scroll()` and `local`/`scroll` background attachments.
  - Use `element.startViewTransition()` (feature-detected strictly on `Element.prototype`, never falling back to `document.startViewTransition()`), `@starting-style` + separate `transition-behavior: allow-discrete`, and native `[popover]` (`ScoreBreakdownPopover`) with `beforetoggle` coordinate fallback when `position-area` is unsupported.
  - Use `color-mix(in oklab, ...)` for tints (never `in oklch` with neutrals to avoid Chromium's low-chroma hue bug).
- **Agentic Tool-State & Inline Inspector**:
  - Subscribe to `toolinputpartial` alongside `toolinput`/`toolresult` to show 3-step search progress (`AgenticToolStateCard`) with native `<progress>`.
  - Add `⚡ インライン確認` (`handleInlineInspect`) to invoke existing `get_bid_detail` and `extract_bid_requirements({ fetch_documents: false })` directly via `callServerTool` (with stale-sequence guards), rendering `<InlineBidInspector />` inside the workbench while retaining `📄 要件抽出` / `🔍 詳細取得` and a `"💬 チャットで深掘り"` escape hatch.

### 2. Track B — Post-Review `_meta.ui.visibility: ["app"]` & Brand Unification

Once OpenAI (`C-OhjkNa7dfksZ`) and Anthropic (`jp-bids-mcp-connector`) reviews conclude:
- Register `app_inspect_bid_bundle` (`readOnlyHint: true`, `_meta: { ui: { visibility: ["app"] } }`) in `src/apps/register-search-app.ts` to collapse inline detail + metadata requirement inspection into a single app-only RPC round-trip without exposing extra tools to the LLM prompt.
- Update `tools/list` acceptance assertions (`tests/public-mvp/profile.test.ts` and `tests/acceptance/gate1-runner.mjs`) to verify model-visible tools (`!isToolVisibilityAppOnly`) remain strictly 7 while app-only tools are read-only.
- Wire `getBranding()` into `src/oauth/router.ts` so the OAuth consent page displays `官公需入札ワークスペース (JP Bids)`.

### 3. Future Hook — A2UI 1.0 over MCP Hybrid Readiness

Keep `BidCardViewModel`, `WorkspaceViewModel`, and `filterAndSortCards` in `src/apps/bid-workspace-view-model.ts` as pure, transport-agnostic TypeScript modules so future A2UI 1.0 custom catalogs can reuse the same domain models for native mobile/web renderers without rewriting business logic.

---

## 日本語

[ADR-0014](./0014-mcp-apps-host-actions.md) を拡張し、`官公需入札ワークスペース (JP Bids)` の MCP Apps UI（`v0.11.0`）を 2026 年水準のインタラクティブ UI へ刷新する設計決定です。

- **Track A（OpenAI・Anthropic 両審査中の公開 7 ツール契約を完全維持）**:
  - `.bid-card` の `<button>` 内 `<input type="checkbox">` 入れ子を解消し（`<li class="bid-card">` 内でチェックボックスと詳細ボタンを兄弟配置）、Gate 1 (`T08-D`) の `.bid-card input[type=checkbox]` 互換を保ったまま WCAG 2.2 AA（`role="status"` / `role="alert"`、`ArrowUp`/`ArrowDown`/`Escape`、`@media (forced-colors: active)`、`prefers-reduced-motion: reduce`）へ適合。
  - `@container` による Context-Adaptive Bento 2.0、Zero-JS スクロールシャドウ（`scroll-state` → `animation-timeline: scroll()` → `background-attachment` 3 段フォールバック）、`element.startViewTransition()`（`Element.prototype` 限定機能検出）、`@starting-style`＋別行 `transition-behavior: allow-discrete`、ネイティブ `[popover]`＋`position-area`（`beforetoggle` 座標フォールバック）を外部依存ゼロで実装。
  - `toolinputpartial` 連動の `AgenticToolStateCard` と、LLM ターンを消費せず `callServerTool` で詳細・要件を即時展開する `InlineBidInspector`（`⚡ インライン確認`）を追加。
- **Track B（審査承認後に着手）**: `visibility: ["app"]` 専用読み取りツール `app_inspect_bid_bundle` の追加および `src/oauth/router.ts` の `getBranding()` 統合を実施する。
- **将来拡張**: `src/apps/bid-workspace-view-model.ts` を純粋データ層として維持し、将来の A2UI 1.0 over MCP ハイブリッド描画へ無理なく接続できるようにする。

---

## Bahasa Indonesia

Memperluas [ADR-0014](./0014-mcp-apps-host-actions.md) untuk memodernisasi UI MCP Apps `官公需入札ワークスペース (JP Bids)` menuju rilis `v0.11.0`:

- **Track A (kontrak 7 tool publik tetap tidak berubah selama peninjauan OpenAI/Anthropic)**: memperbaiki hierarki semantik `.bid-card` tanpa `<input>` bersarang di dalam `<button>` sambil menjaga kompatibilitas Gate 1 (`T08-D`), menerapkan `@container`, bayangan gulir Zero-JS (`scroll-state` dengan fallback bertingkat), `element.startViewTransition()`, `@starting-style`, `[popover]` + Anchor Positioning, `prefers-reduced-motion`, `forced-colors: active`, `AgenticToolStateCard` (`toolinputpartial`), dan `InlineBidInspector` via `callServerTool` tanpa menghabiskan giliran LLM.
- **Track B (setelah peninjauan selesai)**: menambahkan tool khusus UI `app_inspect_bid_bundle` (`visibility: ["app"]`, `readOnlyHint: true`) serta menyelaraskan layar OAuth dengan `getBranding()`.
