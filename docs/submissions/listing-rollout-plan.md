# JP Bids MCP リスティング・掲載拡大ロールアウト計画 (`v0.10.2`)

> 関連ドキュメント: [`mcp-directories.md`](./mcp-directories.md) · [`anthropic-connector-checklist.md`](./anthropic-connector-checklist.md) · [`chatgpt-apps-submission-checklist.md`](./chatgpt-apps-submission-checklist.md)  
> 対象バージョン: **`v0.10.2`**（`JP_BIDS_PROFILE=public_mvp` / 無料・読み取り専用・公開7ツール + `AI Bid Workspace` + Cloudflare Edge Gateway）

---

## 0. 共通ベース情報（全ディレクトリ共通マスターデータ）

各ディレクトリ・フォームへ申請する際は、以下の正規メタデータ（Canonical URL 統一済み）をコピーして使用します。

| 項目 | 値 |
|---|---|
| **Display Name** | `JP Bids`（または `JP Bids MCP`） |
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
- **現在状態**: **既存掲載あり (`LISTED`)**
  - Server Listing: `https://glama.ai/mcp/servers/sugukurukabe/koko-call-mcp`（License `A` / Maintenance `A`）
  - Remote Connector: `https://glama.ai/mcp/connectors/io.github.sugukurukabe/jp-bids`（TDQS `A` `4.1/5.0`）
- **残タスク（オーナー操作・推奨）**:
  1. Server / Connector 管理画面で GitHub ログインし **Claim**（作成者認証）を実施
  2. `Admin → Repository` で **Sync Server** を実行（最新コミット同期）
  3. Connector `Admin → Test Profile` で OAuth テスト設定を行いヘルスチェックを通過させる（現在 `Unhealthy` 表示）
  - ※ `README.md` と `public/index.html` への Glama バッジ／バックリンクは追加済み。

### 4. PulseMCP（`https://www.pulsemcp.com/`）
- **現在状態**: **手動申請一時停止中 (`PAUSED`)** — `/submit` が「Submissions and changes are temporarily paused」表示（`Last updated: September 3, 2026`）。
- **対応**: 公式 MCP Registry（`io.github.sugukurukabe/jp-bids@0.10.2`）へ公開済みのため、再開時の自動取り込み対象となる。

### 5. mcpservers.org & MCP.so
- **mcpservers.org（`https://mcpservers.org/ja/submit`）**: **提出済み (`SUBMITTED_2026-12-05`)** — 無料プラン（`$0`・Submission ID: `24809` / カテゴリ: `search` / 審査目安2週間）。
- **MCP.so（`https://mcp.so/submit`）**: **保留 (`PAID_ONLY`)** — 無料提出枠がなく `$39` 買い切り決済のみのため保留。

---

## Phase 2: GitHub PR & エディタ / エージェント マーケットプレイス（2〜3日以内）

### 6. `punkpeye/awesome-remote-mcp-servers`（GitHub PR — 要件あり）
`CONTRIBUTING.md` により **(1) 製品公式サイト（GitHub README 以外）からの Glama Connector バックリンク**、**(2) Glama Connector の公開稼働 & バッジ**、**(3) リポジトリへの Star** が必須。`public/index.html` に Glama リンクを追加したため、**`mcp.bid-jp.com` へデプロイ＋Glama Connector Claim/ヘルス回復後** に以下 3 行形式で PR を出す。

```markdown
- [JP Bids](https://mcp.bid-jp.com) `https://mcp.bid-jp.com/mcp`
  [![JP Bids MCP connector](https://glama.ai/mcp/connectors/io.github.sugukurukabe/jp-bids/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.sugukurukabe/jp-bids)
  🔐 - Search, rank, verify official URLs, and export 16-column CSV shortlists of Japanese government tenders.
```

### 7. `punkpeye/awesome-mcp-servers`（GitHub PR）
`CONTRIBUTING.md` により **リポジトリ README への Glama Server バッジ／バックリンク** が必須。`README.md` へ Glama スコアバッジとリンクを追加済みのため、`main` マージ後に以下書式で PR を出す（PR 本文に Glama 掲載 URL とバックリンク確認先を明記）。

```markdown
- [SUGUKURU-CO-LTD/jp-bids-mcp](https://github.com/SUGUKURU-CO-LTD/jp-bids-mcp) 📇 ☁️ - Search, rank, verify official URLs, and export 16-column CSV shortlists of Japanese government procurement notices (KKJ).
```

### 8. `modelcontextprotocol/servers`（Community Servers PR 可否確認）
公式リポジトリの Community Servers 追加基準（README 整備・npm/remote 公開・再現性）を確認し、基準を満たしていれば PR を提出する。

### 9. Cursor Directory（`https://cursor.directory/`）
GitHub ログイン後、以下の MCP 設定 JSON（stdio 版・リモート版）を添えて投稿する。

```json
{
  "mcpServers": {
    "jp-bids": {
      "command": "npx",
      "args": ["-y", "jp-bids-mcp"],
      "env": {
        "JP_BIDS_PROFILE": "public_mvp"
      }
    }
  }
}
```

### 10. Cline MCP Marketplace / MCP Market（`https://mcpmarket.com/`）
- Cline 向け MCP Marketplace リポジトリの Issue テンプレートから申請（GitHub URL、`plugins/jp-bids-mcp/assets/logo.png`、ツール一覧と `public_mvp` 設定を記載）。

### 11. LobeHub MCP Marketplace & Smithery 同期確認
- **LobeHub MCP Marketplace**: 多言語ユーザー向けに `jp-bids-mcp`（日本語・英語・インドネシア語対応）を申請。
- **Smithery（`https://smithery.ai/servers/a-kabe-1qio/jp-bids-mcp`）**: 既存掲載が `v0.10.2` と `.smithery/shttp/manifest.json` に同期されているか確認。

---

## Phase 3: 2大公式プラットフォーム審査提出（1〜2週間）

### 12. Anthropic Connectors Directory（Claude）
- **手順書**: [`anthropic-connector-checklist.md`](./anthropic-connector-checklist.md)
- **残タスク**: 実 Claude.ai 上での `v0.10.2` 動作確認・画面録画の取得 → Claude Admin / Directory ポータルから提出。

### 13. OpenAI ChatGPT Apps Directory
- **手順書**: [`chatgpt-apps-submission-checklist.md`](./chatgpt-apps-submission-checklist.md) / [`chatgpt-app-submission-instructions.md`](./chatgpt-app-submission-instructions.md)
- **残タスク**: `CORE_MCP_OPENAI_EXTENSION_MISMATCH` 警告の解消 → 実 ChatGPT 画面・動画取得 → ポータル上のドメインチャレンジ照合・Business Verification → 提出と Case ID 記録。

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
| Phase 1 | **Glama** | 既存掲載あり (Server + Connector) | GitHub Claim・Sync・Test Profile 設定推奨 | 既存掲載あり (`LISTED`) |
| Phase 1 | **PulseMCP** | 公式 Registry 自動取込 | `/submit` 一時停止中（`io.github.sugukurukabe/jp-bids` 公開済み） | 自動反映待ち (`PAUSED`) |
| Phase 1 | **MCP.so** | Web Submit (`$39` 買い切り) | 無料枠なし・予算判断待ち | 保留 (`PAID_ONLY`) |
| Phase 2 | **awesome-remote-mcp-servers** | GitHub PR | `mcp.bid-jp.com` デプロイ＋Glama Claim 後 PR | 前提準備中 (`PR_PREP`) |
| Phase 2 | **awesome-mcp-servers** | GitHub PR | `README.md` Glama バッジ `main` 反映後 PR | PR 準備中 (`PR_READY`) |
| Phase 2 | **modelcontextprotocol/servers** | GitHub PR | 掲載基準確認後 PR 作成 | 計画済み (`PLANNED`) |
| Phase 2 | **Cursor Directory** | Web Submit (GitHub認証) | MCP 設定 JSON 投稿 | 計画済み (`PLANNED`) |
| Phase 2 | **Cline / MCP Market** | GitHub Issue | Issue 作成＋ロゴ添付 | 計画済み (`PLANNED`) |
| Phase 2 | **LobeHub / Smithery同期** | Web Submit / 管理画面 | LobeHub 登録 & Smithery `0.10.2` 確認 | 計画済み (`PLANNED`) |
| Phase 3 | **Anthropic Connectors** | Claude Portal | `v0.10.2` 更新再審査中 (`claude.ai/directory/jp-bids-mcp-connector`) | 再審査中 (`LIVE_WITH_EDIT_IN_REVIEW`) |
| Phase 3 | **OpenAI ChatGPT Apps** | OpenAI Portal | Case ID `C-OhjkNa7dfksZ`（完了目安 `2026-12-14`） | 審査中 (`SUBMITTED_IN_REVIEW`) |
| Phase 4 | **Zenn / Qiita / note** | 記事公開 | `docs/marketing/` 下書き仕上げ | 準備中 |
| Phase 4 | **Product Hunt / Show HN / Reddit** | コミュニティ投稿 | `docs/marketing/hn-devto.md` 仕上げ | 準備中 |
