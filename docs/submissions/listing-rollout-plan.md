# JP Bids MCP リスティング・掲載拡大ロールアウト計画 (`v0.10.2`)

> 関連ドキュメント: [`mcp-directories.md`](./mcp-directories.md) · [`anthropic-connector-checklist.md`](./anthropic-connector-checklist.md) · [`chatgpt-apps-submission-checklist.md`](./chatgpt-apps-submission-checklist.md)  
> 対象バージョン: **`v0.10.2`**（`JP_BIDS_PROFILE=public_mvp` / 無料・読み取り専用・公開7ツール + `AI Bid Workspace` + Cloudflare Edge Gateway）

---

## 0. 共通ベース情報（全ディレクトリ共通マスターデータ）

各ディレクトリ・フォームへ申請する際は、以下の正規メタデータ（Canonical URL 統一済み）をコピーして使用します。

| 項目 | 値 |
|---|---|
| **Display Name** | `官公需入札ワークスペース (JP Bids)`（英語短縮名: `JP Bids`） |
| **npm Package** | `jp-bids-mcp@0.10.2`（`npx -y jp-bids-mcp`） |
| **Canonical GitHub Repo** | `https://github.com/SUGUKURU-CO-LTD/jp-bids-mcp` |
| **Official MCP Registry ID** | `io.github.sugukurukabe/jp-bids`（`0.10.2`, `active`） |
| **Remote MCP Endpoint** | `https://mcp.bid-jp.com/mcp`（Streamable HTTP + OAuth 2.0 DCR + PKCE S256 / 1クリック同意・会員登録不要） |
| **Service Landing Page** | `https://mcp.bid-jp.com` |
| **Privacy Policy** | `https://mcp.bid-jp.com/privacy` |
| **Terms of Service** | `https://mcp.bid-jp.com/terms` |
| **Feedback / Support** | `https://mcp.bid-jp.com/feedback` / `mcp@bid-jp.com` / `info@sugu-kuru.co.jp` / GitHub Issues |
| **Operator** | スグクル株式会社 / Sugukuru Inc.（`https://sugu-kuru.co.jp`） |
| **License / Pricing** | `Apache-2.0` / 完全無料・読み取り専用（公開7ツール + `AI Bid Workspace` UI / クレジットカード不要） |
| **Data Source / Attribution** | 中小企業庁 官公需情報ポータルサイト（KKJ）検索API（`https://www.kkj.go.jp/s/help/notes/`）※民間運営であり政府公式製品ではありません |
| **Logo / Icon** | `https://mcp.bid-jp.com/favicon.png` / [`plugins/jp-bids-mcp/assets/logo.png`](../../plugins/jp-bids-mcp/assets/logo.png) |

### コピペ用テキスト（英語 / 日本語）

#### Short Description — English (179 chars)
```text
Free, read-only MCP server (7 public tools + AI Bid Workspace UI) to search, rank, verify official URLs, and export 16-column CSV shortlists of Japanese government tenders (KKJ).
```

#### Short Description — 日本語 (112文字)
```text
中小企業庁「官公需情報ポータルサイト（KKJ）」の入札公告をAIから検索・順位付け・公式URL確認・16列CSV出力できる完全無料・読み取り専用のMCPサーバー（公開7ツール＋AI Bid Workspace）。
```

#### Long Description — English
```text
JP Bids MCP (v0.10.2) connects Claude, ChatGPT, Cursor, Antigravity, and other MCP clients to Japan's Small and Medium Enterprise Agency public procurement portal (KKJ Search API). Operated by Sugukuru Inc. as an independent, 100% free, read-only service (7 public_mvp tools + single-file MCP Apps UI "AI Bid Workspace" behind Cloudflare Edge Gateway).

Key Features:
- Search & Recent Listings (`search_bids`, `list_recent_bids`): Filter across all 47 Japanese prefectures, procurement categories (Goods / Construction / Services), keywords, and dates.
- Interactive UI (`search_bids_app`): Renders the AI Bid Workspace (`ui://jp-bids/search-results.html`) for visual selection and 3-tier CSV/JSON export.
- Deterministic Ranking (`rank_bids`): Scores selected bids (0-100) using signed `bid_ref` tokens without substituting user selections.
- Official Notice Verification (`get_bid_detail`, `extract_bid_requirements`): Restores official notice/attachment URLs and organizes eligibility/deadline checklists (no attachment PDF storage).
- 16-Column Export (`export_bid_shortlist`): Exports selected bids in exact selection order as 16-column CSV or JSON.
- 1-Click Remote Connect: Hosted Streamable HTTP at `https://mcp.bid-jp.com/mcp` with OAuth 2.0 (Dynamic Client Registration + PKCE S256) requiring zero signup, or local stdio via `npx -y jp-bids-mcp`.
```

#### Long Description — 日本語
```text
JP Bids MCP（v0.10.2）は、中小企業庁「官公需情報ポータルサイト（KKJ）」の公開入札公告を、普段お使いのAI（Claude / ChatGPT / Cursor / Antigravity 等）から検索・比較・公式リンク確認・16列CSV出力できる完全無料・読み取り専用のMCPサーバーです。

主な特徴（公開7ツール・登録不要・完全無料）:
- 全国47都道府県の官公需公告検索（`search_bids` / `list_recent_bids`）: キーワード・地域コード・調達区分（物品/工事/役務）・公告日で絞り込み。
- 対話型UIワークスペース（`search_bids_app`）: MCP Apps UI（AI Bid Workspace）上で案件の比較・選択・CSV出力を完結。
- 選択候補の入れ替え防止ランキング（`rank_bids`）: 署名付き `bid_ref` により選んだ案件だけを0〜100点で優先度評価。
- 公式公告URL・要件整理（`get_bid_detail` / `extract_bid_requirements`）: 発注機関の公式URL・確認すべき参加要件をチェックリスト化（添付PDFのサーバー保存なし）。
- 16列CSV/JSON出力（`export_bid_shortlist`）: 選択順序を保ったまま社内稟議・Excel用の16列CSVを出力。
- 1クリック接続: リモートエンドポイント `https://mcp.bid-jp.com/mcp`（OAuth 2.0 DCR + PKCE S256、会員登録不要）とローカル `npx -y jp-bids-mcp` の両対応。
```

---

## Phase 1: 即日申請（フォーム提出・国内＋主要グローバルディレクトリ）

### 1. Antigravity Marketplace（Google `Antigravity Plugin Interest Form`）
- **申請URL**: `https://docs.google.com/forms/d/e/1FAIpQLSeZ2uC5T-2cCYZ9qzQqhs74mm84AjmsUmzoWnZE1dMHOdq90Q/viewform`
- **現在状態**: **提出済み (`SUBMITTED_2026-12-05`)** — Page 1〜4 すべて入力・提出完了（連絡待ち）。
- **プラグイン構成整備済み**:
  - 既存の [`plugins/jp-bids-mcp/`](../../plugins/jp-bids-mcp)（OpenAI 審査用）には触れず、Antigravity Marketplace 準拠のプラグインバンドルを [`plugins/antigravity/jp-bids/`](../../plugins/antigravity/jp-bids) に整備済み（`plugin.json` + `mcp_config.json` + `skills/search-bids/SKILL.md` + `assets/logo.png` + `README.md`）。

### 2. AIエージェントナビ（国内ビジネス層・検索流入の最優先）
- **申請URL**: `https://aiagent-navi.com/listing/`（完了URL: `https://aiagent-navi.com/thanks_mcp/`）
- **現在状態**: **提出済み (`SUBMITTED_2026-12-05`)** — 審査〜掲載目安1週間。
- **期待効果**: カオスマップ・Excel一覧・MCPサーバーまとめ一覧・カテゴリ比較記事の4面への同時掲載と、国内企業・自治体案件担当者の検索流入獲得。
- **申請入力シート（コピペ用）**:
  - **ツール / サービス名**: `JP Bids MCP（ジェイピー・ビズ MCP）`
  - **運営会社名**: `スグクル株式会社`（`https://sugu-kuru.co.jp`）
  - **公式サイト / ランディングページ**: `https://mcp.bid-jp.com`
  - **GitHub / セットアップガイドURL**: `https://github.com/SUGUKURU-CO-LTD/jp-bids-mcp`（日本語ガイド: `https://github.com/SUGUKURU-CO-LTD/jp-bids-mcp/blob/main/README.ja.md`）
  - **接続方式 / エンドポイント**: リモート Streamable HTTP（`https://mcp.bid-jp.com/mcp`）および ローカル stdio（`npx -y jp-bids-mcp`）
  - **認証方式**: `OAuth 2.0（DCR + PKCE S256、会員登録・APIキー不要の1クリック同意）` / ローカル stdio は認証不要
  - **料金体系**: `完全無料（公開7ツール・読み取り専用）`
  - **対象カテゴリ**: `官公需・公共調達・入札検索 / 情報収集 / 業務効率化`
  - **強み・ユースケース**:
    - 中小企業庁「官公需情報ポータルサイト（KKJ）」の公式検索APIを47都道府県・物品/工事/役務で横断検索し、16列CSVで即出力
    - デジタル庁「J-Grants MCP（補助金検索）」や「freee MCP（会計）」と1つの会話内で併用可能（`examples/jgrants-integration/`）
    - 代理入札や外部書き込みを行わない読み取り専用設計・Cloudflare Edge保護・添付PDF非保存

### 3. Glama（`https://glama.ai/mcp/servers`）
- **現在状態**: **Connector 認証＆`Healthy` 化完了 / Server 新規登録済み (`2026-12-05`)**
  - Remote Connector: `https://glama.ai/mcp/connectors/io.github.sugukurukabe/jp-bids`（**Claim 完了** / TDQS `A` `4.1/5.0` / Publisher `Sugukuru Inc.` & Support `info@sugu-kuru.co.jp` 保存済み / Test Profile **`Healthy`** — OAuth トークン期限 `2026-12-05` のため必要に応じて再認証）
  - 既存 Server Listing: `https://glama.ai/mcp/servers/sugukurukabe/koko-call-mcp`（License `A` / Maintenance `A`）。[`glama.json`](../../glama.json) に `"kabebe"` を追加済みのため、`main` マージ後に `@kabebe` で Claim・Sync Server 可能。
  - 新規 Server 申請: `https://github.com/SUGUKURU-CO-LTD/jp-bids-mcp` を追加申請済み → `https://glama.ai/mcp/servers/SUGUKURU-CO-LTD/jp-bids-mcp-legacy`（審査/Dockerfile 案内メール待ち）。

### 4. PulseMCP（`https://www.pulsemcp.com/`）
- **現在状態**: **手動申請一時停止中 (`PAUSED`)** — `/submit` が「Submissions and changes are temporarily paused」表示（`Last updated: September 3, 2026`）。
- **対応**: 公式 MCP Registry（`io.github.sugukurukabe/jp-bids@0.10.2`）へ公開済みのため、再開時の自動取り込み対象となる。

### 5. mcpservers.org & MCP.so
- **mcpservers.org（`https://mcpservers.org/ja/submit`）**: **提出済み (`SUBMITTED_2026-12-05`)** — 無料プラン（`$0`・Submission ID: `24809` / カテゴリ: `search` / 審査目安2週間）。
- **MCP.so（`https://mcp.so/submit`）**: **保留 (`PAID_ONLY`)** — 無料提出枠がなく `$39` 買い切り決済のみのため保留。

---

## Phase 2: GitHub PR & エディタ / エージェント マーケットプレイス（2〜3日以内）

### 6. `punkpeye/awesome-remote-mcp-servers`（GitHub PR — 前提凍結解除後に提出）
`CONTRIBUTING.md` により **(1) 製品公式サイト（GitHub README 以外）からの Glama Connector バックリンク**、**(2) Glama Connector の公開稼働 & バッジ**、**(3) リポジトリへの Star** が必須。**(2) `Healthy` 化** と **(3) Star** は完了済み。`public/index.html` に追加した Glama リンクの本番 `mcp.bid-jp.com` デプロイは **OpenAI 審査（`C-OhjkNa7dfksZ`、完了目安 `2026-12-14`）終了後** に実施し、その後以下 3 行形式で PR を出す。

```markdown
- [JP Bids](https://mcp.bid-jp.com) `https://mcp.bid-jp.com/mcp`
  [![JP Bids MCP connector](https://glama.ai/mcp/connectors/io.github.sugukurukabe/jp-bids/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.sugukurukabe/jp-bids)
  🔐 - Search, rank, verify official URLs, and export 16-column CSV shortlists of Japanese government tenders.
```

### 7. `punkpeye/awesome-mcp-servers`（GitHub PR — 提出済み `OPEN`）
- **PR URL**: `https://github.com/punkpeye/awesome-mcp-servers/pull/21745`（`has-glama` / `valid-name` / `has-emoji`・`check-submission` 全通過 `CLEAN`、メンテナーマージ待ち）

### 8. `modelcontextprotocol/servers`（Community Servers PR 可否確認）
公式リポジトリの Community Servers 追加基準（README 整備・npm/remote 公開・再現性）を確認し、基準を満たしていれば PR を提出する。

### 9. Cursor Directory（現 `https://grok-build.directory/` — 提出済み `SUBMITTED_2026-12-05`）
- **Listing URL**: `https://grok-build.directory/plugins/jp-bids-mcp`（1 Skill `searching-japanese-bids` + 1 MCP Server `jp-bids`: `{"url": "https://mcp.bid-jp.com/mcp"}` を登録完了）。
- **現在状態**: セキュリティスキャン実行中（完了後にディレクトリへ自動公開）。

### 10. Cline MCP Marketplace（提出済み `SUBMITTED_2026-12-05`）
- **Issue URL**: `https://github.com/cline/mcp-marketplace/issues/4464`（`SUGUKURU-CO-LTD/jp-bids-mcp`・512x512 ロゴ・導入手順確認済みとして提出完了）。

### 11. LobeHub MCP Marketplace（既存掲載あり） & Smithery 同期確認
- **LobeHub MCP Marketplace**: **`https://lobehub.com/mcp/sugukuru-co-ltd-jp-bids-mcp`** に既存掲載あり（**Grade A · PREMIUM · 96/100 点**、現在 `v0.9.0`・`Not Claimed by Owner`）。README へ LobeHub バッジを追加するか `Refresh Metadata` で最新化・Claim 可能。
- **Smithery（`https://smithery.ai/servers/a-kabe-1qio/jp-bids-mcp`）**: Smithery は 2026-10-31 にホスト型プロキシ（`server.smithery.ai`）・CLI・SDK を終了し公開ディレクトリとして運用中のため、既存掲載から `https://mcp.bid-jp.com/mcp` 直結・`.smithery/shttp/manifest.json` とのメタデータ整合のみ維持。

---

## Phase 3: 2大公式プラットフォーム審査提出（提出済み・審査中）

### 12. Anthropic Connectors Directory（Claude）
- **手順書**: [`anthropic-connector-checklist.md`](./anthropic-connector-checklist.md)
- **現在状態**: 既公開（`https://claude.ai/directory/jp-bids-mcp-connector`、現行公開名 `JP Bid`）のうえ、`2026-12-02 JST` に `v0.10.2`・新表示名 `官公需入札ワークスペース (JP Bids)` への更新版を提出済み（**`LIVE_WITH_EDIT_IN_REVIEW`**）。再審査結果待ち。

### 13. OpenAI ChatGPT Apps Directory
- **手順書**: [`chatgpt-apps-submission-checklist.md`](./chatgpt-apps-submission-checklist.md) / [`chatgpt-app-submission-instructions.md`](./chatgpt-app-submission-instructions.md)
- **現在状態**: `2026-12-01 JST` に提出済み（**`SUBMITTED_IN_REVIEW`** / Case ID: `C-OhjkNa7dfksZ` / Business Verification & Domain Verification 通過済み / 完了目安 `2026-12-14`）。審査中は本番ツール定義・OAuth・Cloud Run デプロイを変更しない。

---

## Phase 4: コンテンツ・コミュニティ露出ブースト（2週間目〜）

### 14. 日本語技術記事・実務記事公開（Zenn / Qiita / note）
- [`docs/marketing/`](../marketing) 内の下書き（`zenn-jp-bids-connector-scenarios.md`, `note-article.md`, `note-4s-article.md`, `note-gateway-article.md`）をベースに公開。
- **推奨フック**: 「デジタル庁 J-Grants MCP（補助金）× JP Bids MCP（官公需入札）を Claude で1つの会話につなぐ」実務デモ。

### 15. 英語圏ローンチ投稿（Product Hunt / Show HN / Reddit `r/mcp`・`r/ClaudeAI`）
- [`docs/marketing/hn-devto.md`](../marketing/hn-devto.md) をベースに、`v0.10.2` の「MCP Apps UI（単一HTMLバンドル）＋ Cloudflare Edge + 1クリック OAuth DCR」の技術解説を兼ねて投稿。

---

## 実行管理チェックリスト

| Phase | 掲載先 | 提出方法 | 主担当 / ブロッカー | 状態 |
|---|---|---|---|---|
| Phase 1 | **Antigravity Marketplace** | Google Form（マルチページ） | フォーム提出済み・`plugins/antigravity/jp-bids/` 整備済み | 提出済み (`SUBMITTED_2026-12-05`) |
| Phase 1 | **AIエージェントナビ** | Web 無料掲載フォーム | `thanks_mcp` 確認済み（審査〜掲載目安1週間） | 提出済み (`SUBMITTED_2026-12-05`) |
| Phase 1 | **mcpservers.org** | Web Submit (無料 `$0`) | Submission ID `24809`（審査目安2週間） | 提出済み (`SUBMITTED_2026-12-05`) |
| Phase 1 | **Glama** | Connector 認証＋Server 申請 | Connector `Healthy` 化済み / Server 審査＆`glama.json` 同期待ち | 稼働・認証済み (`LISTED` / `Healthy`) |
| Phase 1 | **PulseMCP** | 公式 Registry 自動取込 | `/submit` 一時停止中（`io.github.sugukurukabe/jp-bids` 公開済み） | 自動反映待ち (`PAUSED`) |
| Phase 1 | **MCP.so** | Web Submit (`$39` 買い切り) | 無料枠なし・予算判断待ち | 保留 (`PAID_ONLY`) |
| Phase 2 | **awesome-remote-mcp-servers** | GitHub PR | Star＆Connector `Healthy` 済み / OpenAI 審査後デプロイ→PR | 前提準備中 (`PR_PREP`) |
| Phase 2 | **awesome-mcp-servers** | GitHub PR | `punkpeye/awesome-mcp-servers#21745` (`CLEAN`・マージ待ち) | PR 提出済み (`OPEN`) |
| Phase 2 | **modelcontextprotocol/servers** | GitHub PR | 掲載基準確認後 PR 作成 | 計画済み (`PLANNED`) |
| Phase 2 | **Cursor Directory (`grok-build.directory`)** | Web Submit (GitHub自動＋MCP設定) | `https://grok-build.directory/plugins/jp-bids-mcp`（セキュリティスキャン中） | 提出済み (`SUBMITTED_2026-12-05`) |
| Phase 2 | **Cline MCP Marketplace** | GitHub Issue | `cline/mcp-marketplace#4464` 作成済み | 提出済み (`SUBMITTED_2026-12-05`) |
| Phase 2 | **LobeHub / Smithery同期** | 既存掲載あり | LobeHub (`sugukuru-co-ltd-jp-bids-mcp` 96/100) Claim 可 & Smithery ディレクトリ掲載維持（プロキシは 2026-10-31 終了済み） | 既存掲載あり (`LISTED`) |
| Phase 3 | **Anthropic Connectors** | Claude Portal | `v0.10.2` 更新再審査中 (`claude.ai/directory/jp-bids-mcp-connector`) | 再審査中 (`LIVE_WITH_EDIT_IN_REVIEW`) |
| Phase 3 | **OpenAI ChatGPT Apps** | OpenAI Portal | Case ID `C-OhjkNa7dfksZ`（完了目安 `2026-12-14`） | 審査中 (`SUBMITTED_IN_REVIEW`) |
| Phase 4 | **Zenn / Qiita / note** | 記事公開 | `docs/marketing/` 下書き仕上げ | 準備中 |
| Phase 4 | **Product Hunt / Show HN / Reddit** | コミュニティ投稿 | `docs/marketing/hn-devto.md` 仕上げ | 準備中 |
