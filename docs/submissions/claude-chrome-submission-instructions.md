# エージェント自動実行指示書 — Claude Connectors Directory 申請・更新ランブック (`v0.10.2`)

> **使い方**:
> - **ブラウザ＋リポジトリ編集できるエージェント（Antigravity / Claude Code + ブラウザ / Cowork 等）**: このファイル全体を渡して「Phase 1〜4 を順に実行してください」と指示してください。
> - **ブラウザ操作専用エージェント（Claude for Chrome 等）**: このファイル全体を渡して「Phase 1〜3 を実行し、最後に Phase 4 用の記録ブロックを出力してください」と指示してください。
> - どちらの場合も、**ログイン・CAPTCHA・最終の Submit / Save ボタン押下だけは人間の承認待ちで必ず停止**します。

---

## 0. エージェントへの役割・絶対厳守ルール / Role & Guardrails

あなたは私の代理として、MCP コネクタ「**官公需入札ワークスペース (JP Bids)**」（`v0.10.2`・`public_mvp`・完全無料7ツール・読み取り専用・1クリック OAuth・`URL slug: jp-bids`）を **Anthropic Connectors Directory** へ申請・更新する全工程（商標事前確認 → 掲載ステータス＆実機確認 → フォーム入力 → 提出後記録）を実行します。

**絶対厳守ルール（違反禁止）**:
1. **OpenAI 審査ロック厳守**: OpenAI ChatGPT Apps（Case ID `C-OhjkNa7dfksZ`、審査完了目安 `2026-12-14`）が審査中のため、`src/`・`package.json`・`server.json`・`public/`・`plugins/`・`docs/submissions/chatgpt-*`・`docs/submissions/OPENAI_*` および本番 Cloud Run / Cloudflare Workers / OAuth 設定には**一切触れない**こと。
2. **文面の勝手な改変禁止**: Phase 3 のフィールド値は**一字一句そのまま**入力すること（要約・翻訳・脚色禁止）。ただし `Tagline` 入力欄が 55 文字制限で弾かれた場合のみ、指定の 41 文字フォールバックへ切り替える。
3. **認証・2FA・CAPTCHA での停止**: ログイン画面・2FA・CAPTCHA・reCAPTCHA・人間確認が出た場合は、絶対に回避や自動突破を試みず、私に「ブラウザ上で認証・CAPTCHA を完了してください」と依頼して**停止**すること。
4. **商標衝突・再審査リスクの事前確認**: Phase 1（J-PlatPat）で同一または高度に類似する登録商標が見つかった場合、または Phase 2 で既に `Live` 公開中のコネクタの `Server name` 変更により再審査が走る状態だった場合は、フォーム送信前に必ず私へ報告して続行確認を取ること。
5. **最終 Submit / Save 停止ゲート**: 全フィールド入力・スクショ添付・チェック完了後、**絶対に自動で Submit / Save ボタンを押さない**こと。入力画面全体のスクショを撮って私に確認を求め、「OK」の返答を得てから押下すること。

---

## Phase 1: J-PlatPat 登録商標照会（自動事前チェック）

1. ブラウザで特許情報プラットフォーム `https://www.j-platpat.inpit.go.jp/` を開く。
2. メニューから **商標 → 商標検索**（または簡易検索）へ進む。
3. 以下の条件で検索する：
   - 検索対象キーワード: `官公需入札ワークスペース`（文字列検索および称呼検索 `カンコウジュニュウサツワークスペース`）
   - 重点確認区分: **第9類**（ソフトウェア）、**第35類**（広告・情報提供）、**第42類**（SaaS / クラウド提供）
4. 検索結果のスクリーンショットを撮って記録する：
   - **ヒット 0 件（または明らかに非類似・異なる区分のみ）**: 「J-PlatPat 照会完了：先行登録商標の衝突なし」と1行報告し、**自動的に Phase 2 へ進む**。
   - **同一または高度に類似する登録商標（特に第9・35・42類）が見つかった場合**: スクリーンショット・登録番号・区分・権利者名を報告し、ここで**停止**して人間の判断を仰ぐ。

---

## Phase 2: `claude.ai/directory/manage` 現状確認 & 実 Claude 動作確認 (`v0.10.2`)

1. ブラウザで `https://claude.ai/directory/manage`（または `https://claude.ai` → Settings → Connectors → Manage / Submit）を開く。
   - 未ログインなら私にログインを依頼して停止する。
   - フォームURLが見つからない場合は `https://www.anthropic.com` の公式ドキュメントから「Submit your MCP server / connector to the directory」リンクを探す。それでも不明なら私に聞いて停止する。
2. `jp-bids` / `JP Bids` の現在の登録状態を確認し、以下を報告する：
   - ステータス（`Live` / `In review` / `Draft` / `未登録`）
   - 現在の `Server name` と `URL slug`
   - ※もし現在すでに `Live`（公開中）の場合は、「公開中コネクタの `Server name` 変更は Anthropic の再審査（Re-review）対象になりますが更新を進めてよいですか？」を Phase 3 の最終確認前またはこの時点で明記して確認する。
3. **実 Claude クライアントでの `v0.10.2` 動作確認（未確認または最新確認が必要な場合）**:
   - Claude.ai の Settings → Connectors でカスタムコネクタ `https://mcp.bid-jp.com/mcp` が接続済みか確認し、未接続なら追加して 1クリック OAuth 同意画面で「許可する / Allow」をクリックする。
   - 公開ツールが正確に以下 **7ツール** であることを確認する：
     `search_bids`, `list_recent_bids`, `get_bid_detail`, `rank_bids`, `extract_bid_requirements`, `export_bid_shortlist`, `search_bids_app`
   - Claude チャットで次のプロンプトを実行する：
     `東京都・役務で、件名に「システム」を含む入札公告を最大3件検索して、AI Bid Workspaceを表示してください`
   - `AI Bid Workspace`（UI）が描画されること、および2件選択して「選択CSV」等から16列CSV出力が動くことを確認し、証跡スクリーンショットを1〜2枚保存する。

---

## Phase 3: Claude ディレクトリフォーム全項目入力（コピペ値一式）

フォームの項目名が少し違っても、意味が一致する欄へ下記の値を**一字一句そのまま**入力し、各セクション入力後に1行ずつ進捗をメモする。

### 3.1 Connection
- **Server URL**: `https://mcp.bid-jp.com/mcp`
- **Transport**: `Streamable HTTP`
- **Users connect to**: Same URL (Universal endpoint for all users)
- **Protocol versions supported**: `2025-11-25`（および `2026-07-28` ステートレスHTTP境界アダプター対応）

### 3.2 Listing
- **Server name (100 chars max)**: `官公需入札ワークスペース (JP Bids)`
- **Tagline (200 chars max / 推奨・まずこちらを入力)**: `全国の官公需入札をClaude画面内で検索・比較・16列CSV整理｜Interactive MCP Apps workspace for Japan government tenders (KKJ).`
- **Tagline (55 chars max 制限で入力できない場合のフォールバック)**: `全国の官公需入札をClaude内で検索・比較・16列CSV出力 (JP Bids)`
- **Categories (1–5)**: `Government & Public Sector`, `Data & Analytics`, `Productivity`
- **Documentation URL**: `https://github.com/sugukurukabe/koko-call-mcp`
- **Privacy Policy URL**: `https://mcp.bid-jp.com/privacy`
- **Terms of Service URL**: `https://mcp.bid-jp.com/terms`
- **Support contact**: `mcp@bid-jp.com`（または GitHub Issues）
- **Icon URL**: `https://mcp.bid-jp.com/favicon.png`
- **URL slug**: `jp-bids`（変更不可・そのまま維持）

> **リポジトリ名・ブランド名の一致説明欄がある場合（任意欄）**:
> ```text
> The product is "JP Bids MCP" (Japanese display name: "官公需入札ワークスペース (JP Bids)", domain mcp.bid-jp.com, npm jp-bids-mcp). "koko-call-mcp" is only the GitHub repository slug; the repository README is titled "JP Bids MCP" and documents the same product.
> ```

### 3.3 Description（2000字以内・そのまま貼り付け）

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

### 3.4 Use cases / What users need / Reads & Writes（記入欄があればそのまま入力）

**Primary use cases**:
```text
1. 日本全国47都道府県の官公需入札公告をキーワード・地域・調達区分で検索し、AI Bid Workspace画面で一覧確認する
2. 選択した複数の候補案件を署名付き参照（bid_ref）で引き継ぎ、自社キーワードと期限余裕で優先度比較する
3. 注目案件の公式公告URL・添付仕様書リンクと、確認すべき参加資格・提出期限のチェックリストを整理する
4. 選択した案件の順序を保持したまま、社内共有・稟議用の16列CSVまたはJSONとして出力する
```

**What users need before connecting**:
```text
事前登録・アカウント作成・APIキー・有料契約は一切不要です。
Claudeの「設定 → コネクタ」から https://mcp.bid-jp.com/mcp を追加し、OAuth同意画面で「許可する / Allow」を1クリックするだけで全7ツールを無料で利用できます。
```

**Reads data / Writes data**:
```text
Reads public Japanese government procurement notice metadata from the official KKJ Search API.
Does NOT write to KKJ or any external system, does NOT submit bids, and does NOT store attachment PDFs.
Maintains only short-lived in-memory search cache (TTL 10 minutes) and OAuth authorization/token state (`mcp:read`).
```

### 3.5 Company / Authentication / Data Handling
- **Company name**: `スグクル株式会社 / Sugukuru Inc.`
- **Company website**: `https://sugu-kuru.co.jp`
- **Service page**: `https://mcp.bid-jp.com`
- **Primary contact**: `info@sugu-kuru.co.jp` / `mcp@bid-jp.com`
- **Auth type**: `OAuth 2.0 (Dynamic Client Registration RFC 7591 + PKCE S256)`
- **OAuth redirect URI**: `https://claude.ai/api/mcp/auth_callback` (DCR対応)
- **PKCE**: `S256 required`
- **Scope**: `mcp:read`
- **Authorization endpoint**: `https://mcp.bid-jp.com/oauth/authorize`
- **Token endpoint**: `https://mcp.bid-jp.com/oauth/token`
- **Protected resource metadata**: `https://mcp.bid-jp.com/.well-known/oauth-protected-resource/mcp`
- **Reviewer credentials**: **不要（No test password or API key needed）**
- **API ownership**: `Third-party MCP server operated by Sugukuru Inc. querying the official public KKJ API (中小企業庁 官公需情報ポータルサイト). Not affiliated with the Small and Medium Enterprise Agency.`
- **Personal health / financial data**: `None`
- **Billing / Commerce**: `None (100% free Public MVP; zero Stripe or subscription calls)`
- **Sponsored content**: `None`

### 3.6 Test & Launch（審査員向け検証手順）

```text
1. In Claude.ai Settings → Connectors, add custom connector: https://mcp.bid-jp.com/mcp
2. Click "Allow / 許可する" on the 1-click OAuth consent screen (no login, email, or API key required).
3. Verify that exactly 7 tools are surfaced: search_bids, list_recent_bids, get_bid_detail, rank_bids, extract_bid_requirements, export_bid_shortlist, search_bids_app.
4. Run: "東京都・役務で、件名に「システム」を含む入札公告を最大3件検索して、AI Bid Workspaceを表示してください" to verify search_bids_app UI rendering.
5. Select 2 notices in the workspace and click "選択CSV" (or ask in chat to rank and export the selected notices using their bid_ref) to verify 16-column CSV export.
```

> ⚠️ `v0.10.2` 公開版（`public_mvp`）は完全無料・パスワード不要のため、テスト用パスワード・APIキー欄がある場合は「Not required（1-click OAuth consent）」とするか空欄仕様に従うこと。

### 3.7 スクリーンショット添付（順番通りに5枚）

ローカルファイル（`docs/submissions/assets/`）をアップロードする。フォームがURL入力型の場合は GitHub raw URL を貼る。

| 順 | ローカルファイル / Local file | GitHub raw URL | キャプション |
|---|---|---|---|
| 1 | `docs/submissions/assets/screenshot-01-welcome.png` | `https://raw.githubusercontent.com/sugukurukabe/koko-call-mcp/main/docs/submissions/assets/screenshot-01-welcome.png` | Welcome workspace with example prompts |
| 2 | `docs/submissions/assets/screenshot-02-search-results.png` | `https://raw.githubusercontent.com/sugukurukabe/koko-call-mcp/main/docs/submissions/assets/screenshot-02-search-results.png` | Search results: bid cards with priority/score/deadline + detail workbench |
| 3 | `docs/submissions/assets/screenshot-03-evidence.png` | `https://raw.githubusercontent.com/sugukurukabe/koko-call-mcp/main/docs/submissions/assets/screenshot-03-evidence.png` | Source & safety panel citing 中小企業庁 官公需情報ポータルサイト |
| 4 | `docs/submissions/assets/screenshot-04-dark.png` | `https://raw.githubusercontent.com/sugukurukabe/koko-call-mcp/main/docs/submissions/assets/screenshot-04-dark.png` | Dark mode |
| 5 | `docs/submissions/assets/screenshot-05-mobile.png` | `https://raw.githubusercontent.com/sugukurukabe/koko-call-mcp/main/docs/submissions/assets/screenshot-05-mobile.png` | Responsive mobile layout |

### 3.8 Compliance チェックボックス / Acknowledgements

次の主旨のチェックボックスがあれば**すべてON**にする（内容に矛盾があれば ON にせず報告する）：
- [ ] Complies with the Anthropic Software Directory Policy
- [ ] Operated by Sugukuru Inc. and queries the public KKJ API; clearly discloses non-affiliation with government agencies
- [ ] Does not facilitate financial transactions, subscriptions, cryptocurrency, or money transfers
- [ ] Does not generate images, video, or audio via AI models
- [ ] Wraps untrusted notice metadata safely and never injects prompts to manipulate Claude's behavior
- [ ] Documented privacy policy (`https://mcp.bid-jp.com/privacy`) and terms (`https://mcp.bid-jp.com/terms`) are live

### 3.9 最終確認 / Final Stop Gate（重要）

1. 全フィールド入力・全スクショ添付・全チェック ON が終わったら、**Submit / Save は絶対に押さない**。
2. フォーム全体が見えるようにスクロールしながらスクリーンショットを2〜3枚撮る。
3. 以下の3点をまとめて報告し、停止する：
   - Phase 1（J-PlatPat 商標照会結果）
   - Phase 2（`claude.ai/directory/manage` の既存状態・再審査有無と実機動作確認結果）
   - Phase 3（入力した各値と、Tagline に 100字版と 41字フォールバックのどちらを使ったか）
   - 「入力完了しました。値とスクショをご確認ください。Submit / Save を押してよいですか？」
4. 私が「OK」と回答したら Submit / Save を押し、完了画面（確認番号・タイムスタンプがあれば控える）のスクリーンショットを撮って報告する。

---

## Phase 4: 提出後のリポジトリ記録更新

### A. リポジトリファイル編集権限があるエージェントの場合
1. `docs/submissions/mcp-directories.md` の **Anthropic Connectors Directory** 行（日本語・English・Bahasa Indonesia）を更新し、提出/更新日（JST）・ステータス（例: `SUBMITTED_IN_REVIEW` または `UPDATED_IN_REVIEW` / `LIVE`）・確認番号・J-PlatPat照会日を記録する（**OpenAI 行や他レジストリ行は絶対に変更しない**）。
2. Phase 2 で実 Claude `v0.10.2` 動作確認を実施した場合は、`docs/VERIFICATION_STATUS.md` と `docs/submissions/anthropic-connector-checklist.md` L20 の状態も記録更新する。
3. `git diff --stat` を報告して完了する（**`git commit` / `git push` は指示があるまで実行しない**）。

### B. ブラウザ操作専用エージェント（ファイル編集不可）の場合
最後に以下の記録用ブロックを埋めて私に出力して完了する（このブロックをリポジトリ担当エージェントへ渡せば Phase 4 を自動反映できます）：

```markdown
### Anthropic Directory 提出・更新結果ログ
- 実行日時 (JST): YYYY-MM-DD HH:MM
- J-PlatPat 照会結果 (`官公需入札ワークスペース`): 衝突なし / 要確認（詳細）
- 更新前ステータス: Live / Draft / 未登録
- 送信後ステータス: In review / Live / Saved
- 使用した Tagline: 100字日英版 / 41字フォールバック版
- 確認番号 / Submission ID（あれば）:
- 実 Claude (`v0.10.2`) 7ツール＋AI Bid Workspace＋16列CSV動作確認: 完了 / 未実施
```

---

## 参考: Phase 5（保留中 — `2026-12-14` OpenAI 審査完了後に別タスクとして実施）

> **⚠️ 厳禁**: 以下は OpenAI 審査（`C-OhjkNa7dfksZ`）が完了するまで**今は実行しない**こと。

OpenAI 審査完了後、別依頼で以下を順次進める：
1. `src/oauth/router.ts` で `getBranding()` を参照し、OAuth 同意画面にも日本語併記・ブランド統一を反映する。
2. `src/apps/search-results.tsx` のヘッダー表示や UI 文言と `官公需入札ワークスペース (JP Bids)` のさらなる統一を検討する。
3. `full_local` の読み取り専用ツール（`create_bid_review_packet`, `draft_bid_questions`, `create_bid_calendar`）の `public_mvp` 段階昇格や、Google Workspace / J-Grants 連携を進める。

---

## 参考 / Single source of truth

全フィールドの正本は `docs/submissions/anthropic-connector-checklist.md`。
矛盾があればそちらを優先し、私に差分を報告すること。
