# MCP Directory Submission Notes (`v0.10.2` Published / OpenAI In Review, Anthropic Live + Update In Review)

> リスティング・掲載拡大ロールアウト計画（全申請先・コピペ用メタデータ）: [`listing-rollout-plan.md`](./listing-rollout-plan.md)  
> Anthropic Connectors Directory チェックリスト: [`anthropic-connector-checklist.md`](./anthropic-connector-checklist.md)  
> OpenAI ChatGPT Apps チェックリスト: [`chatgpt-apps-submission-checklist.md`](./chatgpt-apps-submission-checklist.md)（操作手順: [`chatgpt-app-submission-instructions.md`](./chatgpt-app-submission-instructions.md)）  
> 段階的本番配備・公開ランブック: [`../GO_LIVE_TODAY_RUNBOOK.md`](../GO_LIVE_TODAY_RUNBOOK.md) · Cloudflare エッジ運用: [`../cloudflare-edge-mcp-playbook.md`](../cloudflare-edge-mcp-playbook.md)

---

## 日本語

JP Bids MCP 公開版（**`v0.10.2`**・`JP_BIDS_PROFILE=public_mvp`・公開7ツール＋AI Bid Workspace UI＋Cloudflare エッジゲートウェイ）の各ディレクトリ・レジストリ状況です。`v0.10.2` は Cloud Run 本番配備・Cloudflare エッジ切替・npm 公開・公式 MCP Registry 更新・GitHub Release 作成まで完了しており、OpenAI ChatGPT Apps Directory へは `2026-12-01 JST` に提出済み（**審査中 `In review` / 未公開 `Not published`**）、Anthropic Connectors Directory は既公開（`https://claude.ai/directory/jp-bids-mcp-connector`）のうえ、`2026-12-02 JST` に `v0.10.2`（7ツール＋3プロンプト）および新表示名 `官公需入札ワークスペース (JP Bids)` への更新版を送信し**再審査中（`In review`）**です。

### 基本情報 (`0.10.2` 本番稼働・公開済み)

- Display Name: `JP Bids`（npm パッケージ名: `jp-bids-mcp` / Claude ディレクトリ表示名: `官公需入札ワークスペース (JP Bids)`）
- Live Version: `0.10.2`（`JP_BIDS_PROFILE=public_mvp` 無料公開7ツール・読み取り専用 / Cloudflare エッジ `jp-bids-edge-gateway` + Cloud Run `jp-bids-mcp-00091-jiq` 100% 稼働）
- MCP Registry Name: `io.github.sugukurukabe/jp-bids`（`0.10.2` `active`, `isLatest: true`）
- Remote Endpoint: `https://mcp.bid-jp.com/mcp`（Streamable HTTP + 1クリック OAuth 2.0 DCR / PKCE S256 稼働中）
- Feedback Endpoint: `https://mcp.bid-jp.com/feedback`（Cloudflare Turnstile + D1 日英窓口稼働中）
- GitHub: `https://github.com/SUGUKURU-CO-LTD/jp-bids-mcp`（`PUBLIC`）
- Data Source: 中小企業庁 官公需情報ポータルサイト 検索API（`https://www.kkj.go.jp/s/help/notes/`）

### Submission Targets と現在の正直な状態

| ディレクトリ / 配布チャネル | 現在の状態 (`0.10.2`) | 残課題・次のアクション |
|---|---|---|
| **Anthropic Connectors Directory** | **`LIVE_WITH_EDIT_IN_REVIEW`**（公開 URL: `https://claude.ai/directory/jp-bids-mcp-connector` / 現行公開名: `JP Bid` / `URL slug: jp-bids-mcp-connector` ロック済み）。`2026-12-02 JST` に `v0.10.2`（7ツール＋3プロンプト）・表示名 `官公需入札ワークスペース (JP Bids)`・日本語先頭タグライン＆説明へ更新送信済み（**再審査中 `In review`**、既存審査中編集を上書き。OpenAI 審査中は本番サーバー無変更）。J-PlatPat 商標照会（`2026-12-02 JST`、`官公需入札ワークスペース` / `カンコウジュニュウサツワークスペース`）全区分 0件確認済み | Anthropic 再審査結果待ち（承認されるまで現行 `JP Bid` 掲載は維持）。必要に応じて `docs/VERIFICATION_STATUS.md` へ `v0.10.2` 実 Claude 確認ログを追補 |
| **OpenAI ChatGPT Apps Directory** | **`SUBMITTED_IN_REVIEW`**（パッケージ **`1.0.1`** / 本番 MCP **`0.10.2`** / `2026-12-01 JST` 提出、審査ステータス: **`In review`**・公開状態: **`Not published`** / Case ID: **`C-OhjkNa7dfksZ`** / Plugin ID: `plugin_asdk_app_6ad8e8bdc3a88191936d95c86de9eedf` / Release ID: `pluginrel_ad9063c7be848191a9c186faec457d36` / Submission ID: `appsub_6ad8e8bdc3d881918b903483ed0d1b05`） | 審査結果待ち（審査完了予定目安: `2026-12-14`）。Business Verification (`Verified`)・Domain Verification (`Domain verified`)・MCP Scan (`No findings`)・Skill (`Checks passed`)・`2026-12-01 JST` 本番 ChatGPT Web 実機5シーン動画（`293.07s` / `1440x900` / `SHA-256: 8DC6325C...`、限定リンクは審査情報欄へ非公開登録）完了済み。審査中は本番ツール定義・OAuth 設定を変更しない |
| **npm (`jp-bids-mcp`)** | **`0.10.2` 公開済み**（Sigstore SLSA Provenance v1 付き） | 完了（`npm view jp-bids-mcp@0.10.2` 反映確認済み） |
| **MCP Official Registry** (`io.github.sugukurukabe/jp-bids`) | **`0.10.2` 公開済み** (`status: active`, `isLatest: true`) | 完了 |
| **Smithery** | 既存掲載あり (`listed`, 非プロキシ登録ディレクトリ) / `.smithery/shttp/manifest.json` 同期済み | Smithery は 2026-10-31 にホスト型プロキシ・CLI・SDK を終了し、`https://mcp.bid-jp.com/mcp` への直接リンクディレクトリとして維持 |
| **GitHub Releases (Skills ZIP)** | **`v0.10.2` 公開済み**（`searching-japanese-bids.zip` 添付済み） | 完了 |
| **Antigravity Marketplace** | **`SUBMITTED_2026-12-05`** | Google `Antigravity Plugin Interest Form` 提出済み。Antigravity 準拠プラグインバンドルを [`plugins/antigravity/jp-bids/`](../../plugins/antigravity/jp-bids) に整備済み（審査連絡待ち） |
| **AIエージェントナビ** | **`SUBMITTED_2026-12-05`** | 無料掲載フォーム提出完了（`https://aiagent-navi.com/thanks_mcp/` 確認済み、審査〜掲載目安1週間） |
| **mcpservers.org** | **`SUBMITTED_2026-12-05`**（無料プラン `$0` / ID: `24809`） | 提出完了（`https://mcpservers.org/ja/submit`、審査目安2週間・承認メール待ち） |
| **Glama (`glama.ai`)** | **稼働・認証済み (`LISTED` / Connector `Healthy`)** | Connector (`https://glama.ai/mcp/connectors/io.github.sugukurukabe/jp-bids`): **Claim 完了・Publisher (`Sugukuru Inc.`) & Support (`info@sugu-kuru.co.jp`) 保存済み・Test Profile `Healthy`**（トークン有効期限 `2026-12-05` のため必要時再認証）。Server 側: `glama.json` へ `"kabebe"` を追加（PR後 `https://glama.ai/mcp/servers/sugukurukabe/koko-call-mcp` を Claim・Sync）、新規申請 `https://glama.ai/mcp/servers/SUGUKURU-CO-LTD/jp-bids-mcp-legacy` は審査/Dockerfile 案内待ち |
| **PulseMCP (`pulsemcp.com`)** | **手動申請停止中 (`PAUSED` / 自動反映待ち)** | `/submit` が公式一時停止中（`Last updated: September 3, 2026`）。公式 MCP Registry (`io.github.sugukurukabe/jp-bids@0.10.2`) 公開済みのため再開後に自動取り込み予定 |
| **MCP.so (`mcp.so`)** | **保留 (`PAID_ONLY` / `$39` 買い切り)** | `https://mcp.so/submit` が無料枠なしの有料審査（`$39`）のみのため保留（実施判断待ち） |
| **Awesome MCP Servers (`punkpeye/awesome-mcp-servers`)** | **PR 提出済み (`OPEN` / `CLEAN`)** | `https://github.com/punkpeye/awesome-mcp-servers/pull/21745`（`has-glama` / `valid-name` / `has-emoji`・`check-submission` 全通過、メンテナーマージ待ち） |
| **Awesome Remote MCP Servers (`punkpeye/awesome-remote-mcp-servers`)** | **前提準備中 (`PR_PREP` / Star 済み)** | リポジトリ Star 済み・Glama Connector `Healthy` 確認済み。OpenAI 審査（`2026-12-14` 目安）完了後に `public/index.html`（Glama リンク付き）を `mcp.bid-jp.com` へデプロイして PR 提出 |
| **Cline MCP Marketplace (`cline/mcp-marketplace`)** | **`SUBMITTED_2026-12-05`** | Issue 作成完了: `https://github.com/cline/mcp-marketplace/issues/4464` |
| **LobeHub MCP Marketplace** | **既存掲載あり (`LISTED` / Grade A `96/100`)** | `https://lobehub.com/mcp/sugukuru-co-ltd-jp-bids-mcp`（現在 `v0.9.0`・`Not Claimed by Owner`）。README へ LobeHub バッジ追加または `Refresh Metadata` で所有権認証・`v0.10.2` 同期可 |
| **Cursor Directory (`grok-build.directory`)** | **`SUBMITTED_2026-12-05`（セキュリティスキャン中）** | `https://grok-build.directory/plugins/jp-bids-mcp`（Skill `searching-japanese-bids` + MCP Server `jp-bids` `https://mcp.bid-jp.com/mcp` 登録済み、セキュリティエージェント検査後に公開予定） |

### Short Description

```text
Free, read-only MCP server (7 public_mvp tools + AI Bid Workspace UI) for searching, ranking, inspecting official URLs, and exporting 16-column CSV/JSON shortlists of Japanese government procurement notices (KKJ).
```

---

## English

Directory and registry status for **JP Bids MCP (`0.10.2`)** (`JP_BIDS_PROFILE=public_mvp`, 7 free tools + single-file `AI Bid Workspace` UI + Cloudflare Edge Gateway). Version `0.10.2` is live behind Cloudflare Edge (`jp-bids-edge-gateway`) and Cloud Run (`https://mcp.bid-jp.com/mcp`, revision `jp-bids-mcp-00091-jiq`), published on npm (`jp-bids-mcp@0.10.2` with Sigstore provenance), published on the Official MCP Registry (`io.github.sugukurukabe/jp-bids@0.10.2`), and released on GitHub (`v0.10.2`). The OpenAI ChatGPT Apps submission (package `1.0.1`) was submitted on `2026-12-01 JST` and is currently **`In review`** (`Not published`); the Anthropic Connectors Directory listing is live at `https://claude.ai/directory/jp-bids-mcp-connector` with a `v0.10.2` + rename edit (`官公需入札ワークスペース (JP Bids)`) submitted on `2026-12-02 JST` (**`In review`**).

| Directory / Channel | Current Status (`0.10.2`) | Remaining Prerequisites |
|---|---|---|
| **Anthropic Connectors Directory** | **`LIVE_WITH_EDIT_IN_REVIEW`** (Public URL: `https://claude.ai/directory/jp-bids-mcp-connector`, live name `JP Bid`, locked `URL slug: jp-bids-mcp-connector`). Submitted `v0.10.2` (7 tools + 3 prompts) and Japanese-first listing update (`官公需入札ワークスペース (JP Bids)`) on `2026-12-02 JST` (**`In review`**, replacing prior pending edit; live server/tools/OAuth untouched during OpenAI review). J-PlatPat trademark check (`2026-12-02 JST`, `官公需入札ワークスペース` / `カンコウジュニュウサツワークスペース`): 0 hits across all classes | Await Anthropic re-review outcome (existing `JP Bid` listing remains live until approved) |
| **OpenAI ChatGPT Apps Directory** | **`SUBMITTED_IN_REVIEW`** (package **`1.0.1`** / live MCP **`0.10.2`**; submitted `2026-12-01 JST`, Review status: **`In review`**, Publication: **`Not published`**, Case ID: **`C-OhjkNa7dfksZ`**, Plugin ID: `plugin_asdk_app_6ad8e8bdc3a88191936d95c86de9eedf`, Release ID: `pluginrel_ad9063c7be848191a9c186faec457d36`, Submission ID: `appsub_6ad8e8bdc3d881918b903483ed0d1b05`) | Await review outcome (estimated completion: `2026-12-14`). Completed: Organization Verification (`Verified`), Domain Verification (`Domain verified`), MCP scan (`No findings`), Skill (`Checks passed`), and `2026-12-01 JST` live ChatGPT Web 5-scene demo MP4 (`293.07s`, `1440x900`, `SHA-256: 8DC6325C...`, review URL registered privately in OpenAI Platform). Keep live tools/OAuth unchanged during review |
| **npm (`jp-bids-mcp`)** | **`0.10.2` published** (Sigstore SLSA Provenance v1) | Complete |
| **MCP Official Registry** | **`0.10.2` published** (`active`, `isLatest: true`) | Complete |
| **GitHub Releases (Claude Skill ZIP)** | **`v0.10.2` published** (`searching-japanese-bids.zip` attached) | Complete |
| **Antigravity Marketplace** | **`SUBMITTED_2026-12-05`** | Google `Antigravity Plugin Interest Form` submitted; Antigravity-native bundle prepared at [`plugins/antigravity/jp-bids/`](../../plugins/antigravity/jp-bids) (awaiting Google review) |
| **AI Agent Navi (`aiagent-navi.com`)** | **`SUBMITTED_2026-12-05`** | Submitted via Japanese free listing form (`https://aiagent-navi.com/thanks_mcp/`, ~1 week review) |
| **mcpservers.org** | **`SUBMITTED_2026-12-05`** (Free `$0` / ID `24809`) | Submitted at `https://mcpservers.org/ja/submit` (~2 week review) |
| **Glama (`glama.ai`)** | **Listed & Verified (`LISTED` / Connector `Healthy`)** | Connector (`https://glama.ai/mcp/connectors/io.github.sugukurukabe/jp-bids`): **Claimed**, Publisher (`Sugukuru Inc.`) & Support (`info@sugu-kuru.co.jp`) saved, Test Profile **`Healthy`** (OAuth token expires `2026-12-05`). Server: `"kabebe"` added to `glama.json` for Claim/Sync of `sugukurukabe/koko-call-mcp`; new server `SUGUKURU-CO-LTD/jp-bids-mcp` submitted (`https://glama.ai/mcp/servers/SUGUKURU-CO-LTD/jp-bids-mcp-legacy`, awaiting review/Dockerfile instructions) |
| **PulseMCP (`pulsemcp.com`)** | **Paused (`PAUSED` / auto-ingest pending)** | Manual submissions paused at `/submit`; Official MCP Registry entry (`io.github.sugukurukabe/jp-bids@0.10.2`) is live for automatic pickup |
| **MCP.so (`mcp.so`)** | **Deferred (`PAID_ONLY` `$39` one-time)** | Free submission unavailable on `https://mcp.so/submit`; deferred pending budget decision |
| **Awesome MCP Servers (`punkpeye/awesome-mcp-servers`)** | **PR Open (`OPEN` / `CLEAN`)** | `https://github.com/punkpeye/awesome-mcp-servers/pull/21745` (`has-glama` / `valid-name` / `has-emoji`, `check-submission` passed; awaiting maintainer merge) |
| **Awesome Remote MCP Servers (`punkpeye/awesome-remote-mcp-servers`)** | **Prep (`PR_PREP` / Starred)** | Repo starred & Glama Connector `Healthy`. Deploy `public/index.html` (with Glama backlink) to `mcp.bid-jp.com` and open PR after OpenAI review completes (`~2026-12-14`) |
| **Cline MCP Marketplace (`cline/mcp-marketplace`)** | **`SUBMITTED_2026-12-05`** | Issue opened: `https://github.com/cline/mcp-marketplace/issues/4464` |
| **LobeHub MCP Marketplace** | **Already listed (`LISTED` / Grade A `96/100`)** | `https://lobehub.com/mcp/sugukuru-co-ltd-jp-bids-mcp` (currently `v0.9.0`, `Not Claimed by Owner`; claim via badge or `Refresh Metadata`) |
| **Cursor Directory (`grok-build.directory`)** | **`SUBMITTED_2026-12-05` (Security scan pending)** | `https://grok-build.directory/plugins/jp-bids-mcp` (Skill `searching-japanese-bids` + MCP Server `jp-bids` `https://mcp.bid-jp.com/mcp` submitted; awaiting security agent scan) |

---

## Bahasa Indonesia

Status direktori dan registri untuk **JP Bids MCP (`0.10.2`)** (`JP_BIDS_PROFILE=public_mvp`, 7 alat gratis + UI `AI Bid Workspace` + Cloudflare Edge Gateway). Versi `0.10.2` sudah aktif melalui Cloudflare Edge dan Cloud Run (`https://mcp.bid-jp.com/mcp`, revisi `jp-bids-mcp-00091-jiq`), terbit di npm (`jp-bids-mcp@0.10.2`), MCP Official Registry (`io.github.sugukurukabe/jp-bids@0.10.2`), dan GitHub Release `v0.10.2`. Pengajuan OpenAI ChatGPT Apps (paket `1.0.1`) telah dikirim pada `2026-12-01 JST` dan berstatus **`In review`** (`Not published`); listing Anthropic Connectors Directory sudah aktif di `https://claude.ai/directory/jp-bids-mcp-connector` dengan pembaruan `v0.10.2` + nama tampilan `官公需入札ワークスペース (JP Bids)` dikirim pada `2026-12-02 JST` (**`In review`**).

| Direktori / Kanal | Status Saat Ini (`0.10.2`) | Prasyarat Tersisa |
|---|---|---|
| **Anthropic Connectors Directory** | **`LIVE_WITH_EDIT_IN_REVIEW`** (URL publik: `https://claude.ai/directory/jp-bids-mcp-connector`, nama live `JP Bid`, `URL slug: jp-bids-mcp-connector` terkunci). Pembaruan `v0.10.2` (7 tool + 3 prompt) & nama tampilan `官公需入札ワークスペース (JP Bids)` dikirim `2026-12-02 JST` (**`In review`**, menggantikan edit tertunda sebelumnya; server/tool/OAuth produksi tetap tidak diubah selama tinjauan OpenAI). Cek merek J-PlatPat (`2026-12-02 JST`): 0 temuan di semua kelas | Menunggu hasil tinjauan ulang Anthropic (listing `JP Bid` tetap aktif hingga disetujui) |
| **OpenAI ChatGPT Apps Directory** | **`SUBMITTED_IN_REVIEW`** (paket **`1.0.1`** / MCP **`0.10.2`**; diajukan `2026-12-01 JST`, Review: **`In review`**, Publikasi: **`Not published`**, Case ID: **`C-OhjkNa7dfksZ`**, Plugin ID: `plugin_asdk_app_6ad8e8bdc3a88191936d95c86de9eedf`) | Menunggu hasil tinjauan OpenAI (estimasi: `2026-12-14`). Business Verification (`Verified`), Domain Verification (`Domain verified`), pemindaian MCP/Skill bersih, dan video demo ChatGPT Web `0.10.2` (`293.07s`, `SHA-256: 8DC6325C...`) selesai |
| **npm, MCP Official Registry & GitHub Release** | **`0.10.2` sudah diterbitkan** | Selesai |
| **Antigravity Marketplace** | **`SUBMITTED_2026-12-05`** | Formulir `Antigravity Plugin Interest Form` terkirim; paket plugin Antigravity disiapkan di [`plugins/antigravity/jp-bids/`](../../plugins/antigravity/jp-bids) (menunggu tinjauan Google) |
| **AI Agent Navi (`aiagent-navi.com`)** | **`SUBMITTED_2026-12-05`** | Terkirim via formulir listing gratis berbahasa Jepang (`https://aiagent-navi.com/thanks_mcp/`, estimasi ~1 minggu) |
| **mcpservers.org** | **`SUBMITTED_2026-12-05`** (Gratis `$0` / ID `24809`) | Terkirim di `https://mcpservers.org/ja/submit` (estimasi ~2 minggu) |
| **Glama (`glama.ai`)** | **Terdaftar & Terverifikasi (`LISTED` / Connector `Healthy`)** | Connector (`https://glama.ai/mcp/connectors/io.github.sugukurukabe/jp-bids`): **Claimed**, Publisher & Support tersimpan, Test Profile **`Healthy`**. Server: `"kabebe"` ditambahkan ke `glama.json` untuk Claim/Sync `sugukurukabe/koko-call-mcp`; server baru `SUGUKURU-CO-LTD/jp-bids-mcp` diajukan (`https://glama.ai/mcp/servers/SUGUKURU-CO-LTD/jp-bids-mcp-legacy`) |
| **PulseMCP (`pulsemcp.com`)** | **Dijeda (`PAUSED` / tunggu sinkronisasi otomatis)** | Pengajuan manual `/submit` dijeda; entri Official MCP Registry (`io.github.sugukurukabe/jp-bids@0.10.2`) sudah aktif |
| **MCP.so (`mcp.so`)** | **Ditunda (`PAID_ONLY` `$39` sekali bayar)** | Tidak tersedia opsi gratis di `https://mcp.so/submit` |
| **Awesome MCP Servers (`punkpeye/awesome-mcp-servers`)** | **PR Terbuka (`OPEN` / `CLEAN`)** | `https://github.com/punkpeye/awesome-mcp-servers/pull/21745` (`has-glama` / `valid-name` / `has-emoji`, `check-submission` lulus) |
| **Awesome Remote MCP Servers (`punkpeye/awesome-remote-mcp-servers`)** | **Persiapan (`PR_PREP` / Starred)** | Repo sudah di-star & Connector `Healthy`; deploy `public/index.html` lalu ajukan PR setelah tinjauan OpenAI selesai (`~2026-12-14`) |
| **Cline MCP Marketplace (`cline/mcp-marketplace`)** | **`SUBMITTED_2026-12-05`** | Issue dibuka: `https://github.com/cline/mcp-marketplace/issues/4464` |
| **LobeHub MCP Marketplace** | **Sudah terdaftar (`LISTED` / Grade A `96/100`)** | `https://lobehub.com/mcp/sugukuru-co-ltd-jp-bids-mcp` (`v0.9.0`, `Not Claimed by Owner`) |
| **Cursor Directory (`grok-build.directory`)** | **`SUBMITTED_2026-12-05` (Pemindaian keamanan)** | `https://grok-build.directory/plugins/jp-bids-mcp` (Skill `searching-japanese-bids` + MCP Server `jp-bids` `https://mcp.bid-jp.com/mcp` terkirim) |
