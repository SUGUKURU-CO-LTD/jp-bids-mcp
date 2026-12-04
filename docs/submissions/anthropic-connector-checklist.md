# Anthropic Connectors Directory 申請・更新チェックリスト (v0.10.2 本番稼働済み)
# Anthropic Connectors Directory Submission Checklist (v0.10.2 Live)
# Daftar Periksa Pengajuan Anthropic Connectors Directory (v0.10.2 Aktif)

> 申請・管理ポータル: Claude.ai Admin / Settings → Connectors → Submit / Manage  
> 対象タイプ: Remote MCP server + MCP App (`AI Bid Workspace`)  
> 対象公開バージョン: **`0.10.2`** (`JP_BIDS_PROFILE=public_mvp`・完全無料・公開7ツール / Cloudflare エッジ `mcp.bid-jp.com` + Cloud Run `jp-bids-mcp-00091-jiq`・npm `jp-bids-mcp@0.10.2`・MCP Registry `0.10.2` 公開済み)

---

## Pre-submission ゲートチェック / Pre-submission Gate (`0.10.2`)

| 項目 | 状態 | 備考 |
|---|---|---|
| `npm run check`（lint + typecheck:all + build + test）全通過 | ✅ 完了 | `0.10.2` CI / gateway-check / semgrep-ce 合格 |
| Gate 1 ローカル受入ランナー（35条件・外部通信0件・VM＋模擬ブラウザUI 13項目） | ✅ 完了 | `node --import ./tests/acceptance/net-guard.mjs tests/acceptance/gate1-runner.mjs` |
| `npm run registry:validate` & `npm run release:parity` 通過 | ✅ 完了 | `package.json`, `server.json`, `server-card.json`, `.smithery/shttp/manifest.json`, `plugin.json` すべて `0.10.2` で一致 |
| Cloud Run + Cloudflare エッジ `0.10.2` 本番稼働（`100%`） | ✅ 完了 | Cloud Run `jp-bids-mcp-00091-jiq` + Cloudflare Workers `jp-bids-edge-gateway` (`mcp.bid-jp.com`) 稼働中、Firestore TTL 全5コレクション `ACTIVE` |
| Documentation URL (GitHub repo) 公開・1クリック導入案内整備 | ✅ 完了 | `https://github.com/SUGUKURU-CO-LTD/jp-bids-mcp` (`README.md`, `README.ja.md`, `docs/USER_GUIDE.ja.md`) |
| 実 Claude クライアントでの `0.10.2` バンドル実機録画確認 | ⚠️ 未実施 | 過去版（2026-10-21 JST）の実績は `docs/VERIFICATION_STATUS.md` に参考保持。提出前に `0.10.2` 本番での実 Claude 画面確認・録画を行う |

---

## 1. Connection — サーバーURL・トランスポート

| フィールド | 値 |
|---|---|
| Server URL | `https://mcp.bid-jp.com/mcp` |
| Transport | Streamable HTTP |
| Users connect to | Same URL (Universal endpoint for all users) |
| Protocol versions supported | `2025-11-25` (`@modelcontextprotocol/sdk@1.32.2` ネイティブ) / `2026-07-28` (`src/transports/http.ts` ステートレスHTTP境界アダプター経由: `Mcp-Method`・メソッド別 `Mcp-Name`・`_meta` 検証対応) |

---

## 2. Tools — 公開7ツール一覧と annotations 確認 (`public_mvp`)

全7ツールすべて完全無料・読み取り専用。`title`, `inputSchema`, `outputSchema`, および4種の `annotations` (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) を明示定義済み（リポジトリ内にはローカル `full_local` 開発用に `src/lib/billing.ts` と `stripe` 依存が残存するが、`public_mvp` では課金ツール・Proキー判定・外部書き込みツールは登録されず実行時 Stripe 通信はゼロ）。

| # | ツール名 | readOnlyHint | destructiveHint | idempotentHint | openWorldHint | title | 料金区分 |
|---|---|---|---|---|---|---|---|
| 1 | `search_bids` | `true` | `false` | `true` | `true` | 官公需入札検索 | 無料 (Free) |
| 2 | `list_recent_bids` | `true` | `false` | `true` | `true` | 直近の官公需入札一覧 | 無料 (Free) |
| 3 | `get_bid_detail` | `true` | `false` | `true` | `true` | 官公需入札詳細 | 無料 (Free) |
| 4 | `rank_bids` | `true` | `false` | `true` | `true` | 追うべき入札ランキング | 無料 (Free) |
| 5 | `extract_bid_requirements` | `true` | `false` | `false` | `true` | 入札要件抽出MVP | 無料 (Free) |
| 6 | `export_bid_shortlist` | `true` | `false` | `false` | `true` | 入札検討shortlist CSV | 無料 (Free) |
| 7 | `search_bids_app` | `true` | `false` | `true` | `true` | AI Bid Workspace | 無料 (Free) |

---

## 2.5. Prompts / Resources / Tasks (`public_mvp`)

`public_mvp` プロファイルでは、公開7ツールのみを使用する3本のPromptと4つの固定Resource＋1つのResource Templateを公開します（停止機能への誘導はゼロ）：

| 種別 | 識別子 | 用途 |
|---|---|---|
| Prompt | `morning_bid_briefing` | 地域・カテゴリごとの朝会用入札ブリーフィング |
| Prompt | `bid_due_alert` | 提出期限が近い案件の確認・優先度整理 |
| Prompt | `bid_discovery_workspace` | `search_bids_app` を使った AI Bid Workspace 探索起動 |
| Resource | `attribution://kkj` | 中小企業庁 官公需情報ポータルサイト 出典情報 |
| Resource | `docs://api-reference` | パラメータ・スキーマリファレンス |
| Resource | `codes://prefectures` | 47都道府県コード（`lg_code`）一覧 |
| Resource | `ui://jp-bids/search-results.html` | AI Bid Workspace 単一ファイルHTMLバンドル (`text/html;profile=mcp-app`) |
| Template | `prefecture://{lg_code}` | 都道府県別メタデータテンプレート（`01`〜`47`） |

Tasks capabilityは広告しません（すべての検索・比較・CSV出力が短時間の同期 `tools/call` で完結するため）。

---

## 3. Listing — ディレクトリ表示情報

| フィールド | 値 |
|---|---|
| Server name (100 chars max) | `官公需入札ワークスペース (JP Bids)` |
| Tagline (200 chars max / 推奨) | `全国の官公需入札をClaude画面内で検索・比較・16列CSV整理｜Interactive MCP Apps workspace for Japan government tenders (KKJ).` |
| Tagline フォールバック (55 chars max 制限時) | `全国の官公需入札をClaude内で検索・比較・16列CSV出力 (JP Bids)` |
| Description (2000 chars max) | 下記参照 |
| Categories (1–5) | `Data & Analytics`, `Productivity`（ポータル選択肢に `Government & Public Sector` が存在しないことを実画面で確認済み） |
| Documentation URL | `https://github.com/SUGUKURU-CO-LTD/jp-bids-mcp` |
| Privacy Policy URL | `https://mcp.bid-jp.com/privacy` |
| Terms of Service URL | `https://mcp.bid-jp.com/terms`（公開済みサーバーでは審査用リンク欄がロックされている場合あり） |
| Support contact | `mcp@bid-jp.com` (または GitHub Issues) |
| Icon | `https://mcp.bid-jp.com/favicon.png` |
| URL slug | `jp-bids-mcp-connector`（公開済みのためロック済み・公開URL: `https://claude.ai/directory/jp-bids-mcp-connector`） |

> **命名・表示境界メモ**:
> - `(JP Bids)` 併記により、Claude ディレクトリ（日本語表示名）→ OAuth 同意画面（`JP Bids`）→ Claude 内 MCP App UI（`JP Bids MCP` / `AI Bid Workspace`）→ 公式サイト（`mcp.bid-jp.com`）の4画面の整合性と、英語検索ヒットの両立を図ります。
> - `URL slug`（`jp-bids-mcp-connector`）は既公開コネクタでロック済みのため変更不可・そのまま維持します。
> - OpenAI ChatGPT Apps 審査（`C-OhjkNa7dfksZ`、完了目安 `2026-12-14`）完了までは本番サーバー・OAuth設定・ツール定義を変更せず、Claude ディレクトリ表示項目のみ更新します。

### Description (2000文字以内)

```text
官公需入札ワークスペース (JP Bids) は、中小企業庁 官公需情報ポータルサイト (KKJ) の公開入札公告を Claude の会話と対話型サイドパネル（AI Bid Workspace）で検索・比較・要件確認・16列CSV出力まで完結できる、完全無料・読み取り専用のMCPコネクタ（v0.10.2）です。KKJや外部システムへの書き込み・代理入札・課金処理は一切行いません。

主な機能（全7ツール・完全無料）:
- 官公需入札検索 (`search_bids` / `list_recent_bids`) — 全国47都道府県・調達区分（物品/工事/役務）・キーワード・公告日/締切日で検索
- 対話型AI Bid Workspace (`search_bids_app`) — Claude画面内に単一HTMLバンドル（外部通信ゼロCSP）のワークスペースを表示し、案件選択・比較・CSV出力を実行
- 同一候補の比較・優先度評価 (`rank_bids`) — 署名付き参照 (`bid_ref`) により選択した候補を入れ替えずに0〜100点で優先順位付け
- 詳細・公式資料URL・要件整理 (`get_bid_detail` / `extract_bid_requirements`) — 発注機関の公式公告URLや確認すべき参加要件を構造化（公開版では外部PDF本文取得は既定OFF・原本非保存）
- 16列CSV / JSON出力 (`export_bid_shortlist`) — 選択順序を保ったまま社内検討・Excel用の16列CSVまたはJSONを生成（保存・クリップボード・手動取得欄の3段階フォールバック対応）

データ出典・免責: 中小企業庁 官公需情報ポータルサイト (https://www.kkj.go.jp/s/help/notes/)。スグクル株式会社が運営する民間サービスであり、政府機関の公式製品ではありません。入札判断前に必ず発注機関の公式原本をご確認ください。

認証: リモートエンドポイント (https://mcp.bid-jp.com/mcp) は OAuth 2.0 (Dynamic Client Registration + PKCE S256) に対応しており、会員登録・パスワード・APIキー不要の1クリック同意画面で即座に接続できます。

---
English Summary (JP Bids v0.10.2):
Free, read-only MCP server and interactive MCP Apps workspace ("AI Bid Workspace") for searching, ranking, inspecting official notice links/requirements, and exporting ordered 16-column CSV/JSON shortlists from Japan's official KKJ government procurement API across all 47 prefectures. Operated independently by Sugukuru Inc. (not affiliated with the Japanese government). Connects via 1-click OAuth 2.0 (DCR + PKCE S256) with no account signup, no writes, no bid submission, and no PDF storage.
```

---

## 4. Use Cases — ユースケース

### Primary use cases

```text
1. 日本全国47都道府県の官公需入札公告をキーワード・地域・調達区分で検索し、AI Bid Workspace画面で一覧確認する
2. 選択した複数の候補案件を署名付き参照（bid_ref）で引き継ぎ、自社キーワードと期限余裕で優先度比較する
3. 注目案件の公式公告URL・添付仕様書リンクと、確認すべき参加資格・提出期限のチェックリストを整理する
4. 選択した案件の順序を保持したまま、社内共有・稟議用の16列CSVまたはJSONとして出力する
```

### What users need before connecting

```text
事前登録・アカウント作成・APIキー・有料契約は一切不要です。
Claudeの「設定 → コネクタ」から https://mcp.bid-jp.com/mcp を追加し、OAuth同意画面で「許可する / Allow」を1クリックするだけで全7ツールを無料で利用できます。
```

### Reads data / Writes data

```text
中小企業庁 官公需情報ポータルサイト (KKJ) の公開検索APIから入札公告メタデータのみを読み取ります。KKJや外部システムへの書き込み・代理入札・添付PDFの保存は一切行わず、一時検索キャッシュ（TTL 10分）と OAuth 認可状態 (`mcp:read`) のみを保持します。

Reads public Japanese government procurement notice metadata from the official KKJ Search API.
Does NOT write to KKJ or any external system, does NOT submit bids, and does NOT store attachment PDFs.
Maintains only short-lived in-memory search cache (TTL 10 minutes) and OAuth authorization/token state (`mcp:read`).
```

---

## 5. Company

| フィールド | 値 |
|---|---|
| Company name | スグクル株式会社 / Sugukuru Inc. |
| Company website | `https://sugu-kuru.co.jp` |
| Service page | `https://mcp.bid-jp.com` |
| Primary contact | `info@sugu-kuru.co.jp` / `mcp@bid-jp.com` |

---

## 6. Authentication

| フィールド | 値 |
|---|---|
| Auth type | OAuth 2.0 (Dynamic Client Registration RFC 7591 + PKCE S256) |
| OAuth redirect URI | `https://claude.ai/api/mcp/auth_callback` (DCR対応) |
| PKCE | `S256` required |
| Scope | `mcp:read` |
| Authorization endpoint | `https://mcp.bid-jp.com/oauth/authorize` (1-click Allow/Deny consent, no password/signup) |
| Token endpoint | `https://mcp.bid-jp.com/oauth/token` (`Cache-Control: no-store`) |
| Protected resource metadata | `https://mcp.bid-jp.com/.well-known/oauth-protected-resource/mcp` |
| Reviewer credentials | **不要（No test password or API key needed）** — 審査員も一般ユーザーと同じ1クリックOAuth同意のみで全7ツール・AI Bid Workspaceを利用可能 |

---

## 7. Data Handling

| フィールド | 値 |
|---|---|
| API ownership | Third-party MCP server operated by Sugukuru Inc. querying the official public KKJ API (`中小企業庁 官公需情報ポータルサイト`). Not affiliated with the Small and Medium Enterprise Agency. |
| Personal health / financial data | None |
| Billing / Commerce | None (100% free Public MVP; zero Stripe or subscription calls) |
| Sponsored content | None |

---

## 8. Test & Launch — 審査員向け検証手順（アカウント不要）

```text
1. In Claude.ai Settings → Connectors, add custom connector: https://mcp.bid-jp.com/mcp
2. Click "Allow / 許可する" on the 1-click OAuth consent screen (no login, email, or API key required).
3. Verify that exactly 7 tools are surfaced: search_bids, list_recent_bids, get_bid_detail, rank_bids, extract_bid_requirements, export_bid_shortlist, search_bids_app.
4. Run: "東京都・役務で、件名に「システム」を含む入札公告を最大3件検索して、AI Bid Workspaceを表示してください" to verify search_bids_app UI rendering.
5. Select 2 notices in the workspace and click "選択CSV" (or ask in chat to rank and export the selected notices using their bid_ref) to verify 16-column CSV export.
```

### Representative Tool Inputs

| ツール | テスト入力例 |
|---|---|
| `search_bids` | `{"query": "システム", "prefecture": "鹿児島県", "category": "役務", "limit": 3}` |
| `list_recent_bids` | `{"prefecture": "東京都", "category": "役務", "days": 7, "limit": 3}` |
| `get_bid_detail` | `{"bid_ref": "<bidRef from search_bids result>"}` |
| `rank_bids` | `{"bid_refs": ["<bidRef1>", "<bidRef2>"], "preferred_keywords": ["クラウド", "保守"]}` |
| `extract_bid_requirements` | `{"bid_ref": "<bidRef>", "fetch_documents": false}` |
| `export_bid_shortlist` | `{"bid_refs": ["<bidRef1>", "<bidRef2>"], "format": "csv"}` |
| `search_bids_app` | `{"query": "システム", "prefecture": "東京都", "category": "役務", "limit": 3}` |

---

## 9. Compliance Acknowledgements

- [x] This connector complies with the Anthropic Software Directory Policy
- [x] Operated by Sugukuru Inc. and queries the public KKJ API; clearly discloses non-affiliation with government agencies
- [x] Does not facilitate financial transactions, subscriptions, cryptocurrency, or money transfers
- [x] Does not generate images, video, or audio via AI models
- [x] Wraps untrusted notice metadata safely and never injects prompts to manipulate Claude's behavior
- [x] Documented privacy policy (`https://mcp.bid-jp.com/privacy`) and terms (`https://mcp.bid-jp.com/terms`) are live

---

## 10. MCP App — スクリーンショット・CSP仕様

- **CSP**: `_meta.ui.csp = { connectDomains: [], resourceDomains: [] }`（単一HTMLインラインバンドル・外部CDN通信ゼロ）
- **準備済みスクリーンショット**: `docs/submissions/assets/` に5枚配置済み（Welcome画面、検索結果＆優先度バッジ、出典・安全性情報、ダークモード、モバイル幅レスポンシブ表示）。さらに `npm run apps:capture` で最新の9画面決定論キャプチャも生成可能。

---

## 11. Allowed Link URIs

```text
https://www.kkj.go.jp
https://mcp.bid-jp.com
```

---

## Final Submission / Update Steps

1. ✅（完了済み）Cloud Run 本番 (`jp-bids-mcp-00091-jiq`) および Cloudflare エッジゲートウェイ (`mcp.bid-jp.com`) を `v0.10.2` で稼働済み。
2. ✅（`2026-12-02 JST` 完了）`https://claude.ai/directory/manage/jp-bids-mcp-connector/edit` で実ステータス確認（`公開済み` / `URL slug: jp-bids-mcp-connector` ロック済み / 現行名 `JP Bid`）。
3. ✅（`2026-12-02 JST` 完了）特許情報プラットフォーム（J-PlatPat）で `官公需入札ワークスペース` および称呼 `カンコウジュニュウサツワークスペース`（文字列・称呼単純・称呼類似）を照会し、全区分 **0件** を確認。
4. ✅（`2026-12-02 JST` 完了）OpenAI 審査（`C-OhjkNa7dfksZ`、目安 `2026-12-14`）中の本番ロックを維持したまま、Claude Directory 編集画面で `官公需入札ワークスペース (JP Bids)`・日英タグライン・日英説明・ドキュメント/サポートURL・最新スクショ5枚を保存送信し、**`In review`（`最新の編集はレビュー中`）** へ移行済み。
5. ✅（`2026-12-02 JST` 完了）提出日・ステータスを `docs/submissions/mcp-directories.md` に記録済み。
6. ⏭️（任意・再審査完了後または別作業）実 Claude.ai カスタムコネクタで `0.10.2` の公開7ツールと `AI Bid Workspace` の動作確認を行い、`docs/VERIFICATION_STATUS.md` に追補する。
