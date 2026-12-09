# Changelog

## 日本語

### Unreleased

### 0.10.3

- **日本人向けアプリ・ツール・リソース名統一 (`官公需入札ワークスペース (JP Bids)`)**: `serverInfo.name` は `"JP Bids"` を維持しつつ `serverInfo.title` を `"官公需入札ワークスペース (JP Bids)"`、`search_bids_app` のツールタイトルを `"官公需入札ワークスペース"`、公開4リソース（`attribution://kkj`, `docs://api-reference`, `codes://prefectures`, `prefecture://{lg_code}`）のタイトルをすべて日本語へ統一。
- **厳格サンドボックス (`sandbox="allow-scripts"`) 検索修正・UI UX改善**: ヘッダー検索バーを `<form>` からセマンティックな `<search>` + ボタン/Enter 送信へ変更し、都道府県・調達区分のみの空キーワード検索に対応。引き継がれている詳細条件をバナー表示＋1クリッククリア可能にし、検索欄の古い入力残留や資格等級の重複表示を解消。
- **プロトコル・OAuth・CORS 互換強化**: `POST /mcp` の `Accept: */*` / `Accept: application/*` での `406 Not Acceptable` を修正。`client_secret_post` / `client_secret_basic`、`offline_access` スコープ許容、`/.well-known` および `/oauth/*` のクロスオリジン CORS と同意画面タイトル重複解消を実施。
- **正本URL統一と配布物同期**: npm / `server.json` / `.well-known` / プラグイン / ドキュメントすべての正本リポジトリURLを `https://github.com/SUGUKURU-CO-LTD/jp-bids-mcp` へ統一。

### 0.10.2

- **Cloudflare エッジゲートウェイ本番稼働 (`workers/jp-bids-edge-gateway` / `mcp.bid-jp.com`)**: Cloud Run の前段に Cloudflare Workers を配置し、3区分自己修復（読取専用ステイルキャッシュ配信・KKJ サーキットブレーカー・認証系バイパス）、非 PII の Workers Analytics Engine テレメトリ、日次ソルト付きクライアント IP ハッシュによる OAuth レート制限分離（`X-Jpbids-Edge-Auth` + `X-Jpbids-Client-Ip-Hash`）、および Turnstile + D1 による日英フィードバック窓口（`/feedback`）と毎週月曜 09:00 JST の週次集計 Cron を稼働。運用・再利用プレイブックを [`docs/cloudflare-edge-mcp-playbook.md`](docs/cloudflare-edge-mcp-playbook.md) に整備。
- **Firestore ネイティブ TTL 全5コレクション有効化**: `jp_bids_oauth_refresh_families` に 30 日 TTL 用 `expiresAtDate` を追加し、OAuth 5 コレクションすべてのネイティブ TTL ポリシーを本番 `ACTIVE` 化。
- **ツール案内・日英UI改善**: `search_bids` / `list_recent_bids` / `extract_bid_requirements` の案内を整理し、OAuth 認可画面およびランディングページの日英表記と CSP 安全なフィードバック導線を拡充。
- **本番リリース**: Cloud Run（`jp-bids-mcp-00091-jiq` @ 100%）、npm（`jp-bids-mcp@0.10.2`・Sigstore Provenance 付与）、公式 MCP Registry（`io.github.sugukurukabe/jp-bids@0.10.2`）、GitHub Release `v0.10.2` を公開。

### 0.10.1

- **未公開版 `0.10.1` への候補版数一本化 (`PUBLIC-V0100-F04`)**: npmjs.org に既公開の `jp-bids-mcp@0.10.0` との版数衝突を解消するため、`package.json`、`package-lock.json`、`src/lib/version.ts`、`server.json`、`.well-known`、プラグイン、スキルを含む全候補構成を未公開版 `0.10.1` へ統一し、公開ワークフローに既公開版チェックを追加。
- **`2026-07-28` HTTP アダプタとメソッド別 `Mcp-Name` 検証 (`PUBLIC-V0100-F01`)**: `@modelcontextprotocol/sdk@1.32.2`（`2025-11-25` ネイティブ）の前段に `src/transports/http.ts` ステートレス境界アダプタを実装。`params._meta["io.modelcontextprotocol/protocolVersion"]` と `MCP-Protocol-Version` の一致、`Mcp-Method` 必須、メソッド別 `Mcp-Name`（`tools/call`・`prompts/get` は `params.name`、`resources/read` 等は `params.uri`）、および `2025-11-25` 旧クライアント互換を厳格に検証。
- **2段階 Cloud Run 手順への分離 (`PUBLIC-V0100-F02`)**: `0%` 候補配備・厳格検査（Stage 1）と検証済み候補のトラフィック昇格（Stage 2）を分離し、`traffic[0]` 参照・`ERR` からの盲目的復帰・`latestCreatedRevisionName` 依存を排除。
- **画面受入試験の実描画・故障検出強化 (`PUBLIC-V0100-F03`)**: オフライン構造検査とローカルブラウザ実描画・操作検査を分離し、モジュール起動例外・選択イベント破損・ダウンロード/クリップボード失敗時の検出およびフォールバック検証を追加。

### 0.10.0

- **Public MVP (7ツール・完全無料) バージョン統一**: パッケージ・レジストリ・`.well-known`・OpenAI プラグイン・Smithery マニフェストの公開バージョンを `0.10.0` に統一し、`server.json` の独自拡張情報を `2025-12-11/server.schema.json` 準拠の `_meta["io.github.sugukurukabe/jp-bids"]` 配下へ移動。
- **MCP / OAuth 仕様セキュリティ強化**: `/oauth/token` レスポンスに RFC 6749 §5.1 / OAuth 2.1 必須の `Cache-Control: no-store` と `Pragma: no-cache` を付与。`Mcp-Method` / `Mcp-Name` ヘッダーの厳格検証、`DELETE /mcp` の `405` 応答、ローカルホスト起動時の DNS rebinding 防止 `Host` ヘッダー検証、状態トークン用 HMAC サブキー導出を追加。
- **依存関係と脆弱性ゼロ化**: `@modelcontextprotocol/sdk` を `^1.32.1`、`zod` を `^4.6.7`、`express` を `^5.3.0`、`fast-xml-parser` を `^5.12.1` へ更新し、`npm audit --omit=dev` の脆弱性を 0 件に解消。
- **MCP Apps UI 改善**: 3段階エクスポートフォールバック（`downloadFile` → クリップボード → `ManualExportPanel` 手動取得欄）の非同期競合保護、ワンクリック検索プロンプトチップ、ダークテーマ連携を追加。

### 0.9.0

- **Investor Radar**: 官公需公告を上場企業の銘柄コードへ名寄せする Pro ツール 5本（`map_awards_to_listed` / `get_listed_award_history` / `analyze_award_price_impact` / `watch_listed_awards` / `search_investor_radar_app`）。売買推奨は出さない。株価は J-Quants API キーのパススルー（ADR-0025 / ADR-0026）。
- **公式ロードマップ対応メモ**: SDK 1.29.0 に Tasks / `ttlMs` / `cacheScope` / `server/discover` が無いことを検証し、ADR-0025 と spec-notes に将来課題として記録。

### 0.8.0

- **KKJ APIのリトライ耐性**: 5xx・タイムアウト・ネットワーク断を一時障害として指数バックオフで最大2回再試行（`src/api/kkj-client.ts`）。再試行のたびにレートリミッタを通すため、KKJへの短時間大量アクセスにはならない。`JP_BIDS_KKJ_TIMEOUT_MS` でタイムアウトを調整できる。
- **上流障害を行動に翻訳するエラー文**: タイムアウトとHTTPステータスを見分け、「30秒待って同じ条件で再実行」まで含めた日英のメッセージを返す（`src/lib/tool-result.ts`）。
- **MCP 2026-07-28 対応**: protocol version `2025-11-25` と `2026-07-28` の両方を受理。`Mcp-Method` / `Mcp-Name` header がある場合は JSON-RPC body との不一致を400で拒否し、OAuth authorization response と JWT に RFC 9207 の `iss` を含める（`src/transports/http.ts`、ADR-0023）。
- **MCP Apps UIの持ち帰り機能**: ICSカレンダー・検討メモMarkdown・CSVを `downloadFile` で書き出し、ホストが拒否した場合は clipboard へ退避する（`src/apps/search-results.tsx`）。ダークモードとモバイル幅のレイアウトも追加。
- **prompts 6本に拡充**: `bid_discovery_workspace` / `competitor_radar` / `bid_review_packet_workflow` / `qualification_and_question_draft` を追加（`src/prompts/register-prompts.ts`）。Free ティアでは `morning_bid_briefing` と `bid_due_alert` のみ登録される。
- **ページネーションメタデータ**: `search_bids` / `list_recent_bids` の出力に `has_more` / `next_cursor` / `total_count` を追加（`PaginationMetadataSchema`）。
- **コネクタ表示名を "JP Bids" に統一**: ディレクトリ表示名から "MCP" を除去し、`server.json` / `.well-known` / landing page / branding を揃えた。
- **審査・申請用資料**: Anthropic connector・Claude in Chrome・ChatGPT Apps の各チェックリストと、本番UIをモックホストで撮影する手順（`docs/submissions/screenshot-howto.md`）を追加。`tests/review-grade.test.ts` で公開面の退行を検出する。
- **ランディングページ**: ユースケースをグラフィカルに表示し、セットアップをタブ切替に変更。
- **ベータ期間を2026年9月末まで延長**: 期日は `src/lib/auth.ts` の `BETA_UNTIL` が単一の定義元となり、検証スクリプトとテストはこの値から導出する。README・landing page・利用規約の表記も揃えた。
- **リモートがOAuth必須であることをREADMEに明記**: `Authorization` なしのリクエストは `401` と `WWW-Authenticate` を返す。認証なしで試す場合は `npx --yes jp-bids-mcp`（stdio）を使う。
- **記事ファイルの二重管理を解消**: Zenn連携が読む `articles/` を唯一の配置先とし、`docs/articles/` と重複していた原稿を統合。`docs/articles/` はZenn以外の草稿のみを置く。
- **ADR-0014と`docs/mcp-apps.md`をEvidence & Safety panelの実装に合わせて訂正**: sourceUri・SHA-256・抽出modeをUIに表示すると書いていたが、これらは文書抽出結果側の値で検索結果のworkspaceには存在しない。実装が表示しているもの（未信頼データ警告・入札key・ファイル種別・サイズ・出典・取得日時）と、なぜ表示していないかを明記した。

### 0.7.2

- **仕様適合監査の修正**: バージョン整合性、ライセンス表示、MCP capability 宣言、tool annotations、公開ドキュメントの表現を見直し。
- **セキュリティ境界の強化**: 本番環境で `JP_BIDS_OAUTH_SECRET`、`ALLOWED_ORIGINS`、`JP_BIDS_PDF_ALLOWED_HOSTS` を必須化し、PDF fetch の予約済み IP 範囲チェックを拡張。
- **公開資料の整理**: 外部公開に不要な内部向け文脈を削除し、Apache-2.0 表記へ統一。

### 0.7.1

- **Jグランツ MCP 連携ドキュメント追加**: デジタル庁の [Jグランツ MCP](https://github.com/digital-go-jp/jgrants-mcp-server) と JP Bids MCP を組み合わせるエンドツーエンドワークフローガイドを公開（`examples/jgrants-integration/`）。日本語・英語・インドネシア語の3言語 README と Claude Desktop / Cursor 用設定ファイルを収録。
- **相互運用セクション**: README 3言語版（英/日/印）に「Interoperability / 相互運用」セクションを追加。
- **docs/integrations/jgrants.md**: 責任分界・ツール対応表・一次情報リンクをまとめた技術リファレンスを追加。
- **server.json**: `interoperability.complementary_servers` フィールドに Jグランツ MCP サーバーを宣言。
- **Zenn草稿**: `docs/articles/zenn-jp-bids-jgrants.md` に連携の意義とデモを解説する記事草稿を追加。
- **freee MCP 連携ドキュメント追加**: freee 会計 / 人事労務 / 請求書 MCP と JP Bids MCP を組み合わせる4つのワークフロー（入札前資金確認・落札後売上登録・請求書生成・費用対効果分析）と設定ファイルを公開（`examples/freee-integration/`）。
- **server.json**: `interoperability.complementary_servers` に freee MCP を追加。
- **品質**: biome format / optional chain 修正、typedoc 再生成、`.well-known` メタデータのバージョン統一。
- **保存検索＋新着通知**: `save_search` / `check_saved_search` / `list_saved_searches` の3ツールを追加（14→17ツール）。Webhook拡張の起点。
- **ホワイトラベル対応**: 環境変数6つでブランド名・URL・組織名を切替可能（`src/lib/branding.ts`）。コード変更不要でOEM提供に対応。
- **利用統計エンドポイント**: `/stats` でリクエスト数・稼働時間を返す。運用者が疎通と負荷傾向を確認可能。
- **プロダクトランディングページ**: `https://mcp.bid-jp.com/` にBefore/After比較・セットアップタブ・会話例・エコシステム図を表示。
- **拡張性ガイド**: `docs/extensibility.md` にツール追加・データソース追加・ティア追加・通知拡張の手順を文書化。
- **GitHub Release v0.7.1**: タグ・リリースノート・Discussions有効化・アナウンス投稿。

### 0.7.0

- **商用化基盤**: Free/Proティア分岐を実装。`Authorization: Bearer jp-bids_xxx` ヘッダーで判定。
- **ベータ期間**: 2026年6月末まで全ユーザーにProティアを無料開放。
- **API Key認証**: `JP_BIDS_PRO_API_KEYS` 環境変数でProキーを管理。Freeは検索/一覧/詳細/ランキングの4ツール。
- **Stripe Meters**: PDF抽出ごとに `jp_bids_pdf_extraction` Meterイベントを送信（fire-and-forget）。`STRIPE_SECRET_KEY` + `STRIPE_DEFAULT_CUSTOMER_ID` で有効化。
- **UIバグ修正**: MCP Apps内に検索バーを追加（`callServerTool`）。2回目の検索でパネルが開かない問題を回避。
- **`toolinput` イベント**: 検索中のローディング状態を表示。古いデータはグレーアウト。
- Stripe SDK（`stripe` v2 Billing Meter Events API）を追加。

### 0.6.2

- `create_bid_calendar` に `fetch_documents` / `target_uris` を追加し、PDF抽出済みの説明会日時をICSカレンダーに追加。
- 検索メタデータに提出期限や開札日がない場合、PDF抽出結果から補完してカレンダーに反映。
- PDF抽出で質問期限・納入期限が確認済みならmissingDatesから除外。
- 全14ツール中、PDF/HTML本文抽出を使えるツールが8ツールに到達。

### 0.6.1

- `explain_bid_fit` に `fetch_documents` / `target_uris` を追加し、PDF抽出済みの参加資格・提出期限・連絡先・曖昧点を追跡判断チェックリストに反映。
- `export_bid_shortlist` に `fetch_documents` を追加し、上位3件のPDF抽出結果をCSVにpdf_eligibility等5列として追加。
- 全14ツールのうち、PDF/HTML本文抽出を使えるツールが7ツールに到達。

### 0.6.0

- MCP Apps UIを「検索結果表」から「AI Bid Workspace」に刷新。
- Priority Lane: 優先度カード（提出期限日数、PDF有無、スコア、追う/要確認/見送り）で案件を一覧。
- Selected Bid Workbench: 選択案件の期限・発注機関・公式URL・スコアを一画面で確認。
- Action Dock: 仕事の言葉で操作（読む / 判定 / まとめる / 聞く / 公式 / CSV出力 / 文脈同期）。各ボタンはsendMessageでAI Bid Radarツール名とJSON引数をchatへ送信。
- Evidence & Safety Panel: sourceUri、ファイル種別、サイズ、出典、未信頼データ警告を表示。
- ViewModelを追加し、deadline urgency / hasPdf / quickScore / priorityLabel をReact外で計算。
- ダークモード対応CSS。
- 4ペルソナに基づくUX設計: 営業責任者 / 入札事務担当 / 経営者 / 新人担当者。

### 0.5.4

- `assess_bid_qualification` に `fetch_documents` / `target_uris` を追加し、PDF/HTML抽出済みの参加資格・提出書類・期限を資格判定に反映。
- 検索メタデータに資格条件がない案件でも、PDF本文の「全省庁統一資格」「等級」「営業品目」から自社資格との一致候補を判定できるようにした。
- 資格判定結果に `requirementsUsed` を追加し、どの抽出modeと参加資格・提出書類・期限を判定に使ったかを返すようにした。

### 0.5.3

- `create_bid_review_packet` に `fetch_documents` / `target_uris` を追加し、PDF/HTML抽出済みの参加資格・提出書類・期限・連絡先・失格条件を社内検討メモへ自動反映。
- `draft_bid_questions` に `fetch_documents` / `target_uris` を追加し、PDF抽出で解決済みの質問を減らし、曖昧点だけを質問案に残せるようにした。
- PDF/HTML抽出処理をtool共通helperへ切り出し、`extract_bid_requirements`、`create_bid_review_packet`、`draft_bid_questions` で同じ安全な一時取得・Vertex AI経路を使うようにした。

### 0.5.2

- PDF抽出結果に `tenderSubmissionDeadline`、`openingDate`、`briefingDate`、`contactPoint` を追加し、提出期限・開札日時・説明会・連絡先を `rawNotes` ではなく構造化して返せるようにした。
- `extract_bid_requirements` のテキスト要約に提出期限、開札日時、説明会、連絡先を表示。
- PDF/HTML処理の安全メモを「一時取得・非保存」の実装に合わせて修正。
- `remote:extraction` のverbose出力で新しい構造化項目を確認できるようにした。

### 0.5.1

- Streamable HTTP transportで`KkjClient`をプロセス内共有に変更し、`search_bids`後の`extract_bid_requirements` / `get_bid_detail` がremote環境でも直近bid cacheを参照できるようにした。
- v0.5.0向けのremote extraction smoke script `remote:extraction` を追加。
- MCP server factoryのversion表示を最新化。

### 0.5.0

- `extract_bid_requirements` に `fetch_documents` と `target_uris` を追加し、公式公告ページ・添付資料を一時取得して要件抽出できるようにした。
- PDF/HTML取得基盤を追加し、サイズ上限、MIME検証、timeout、redirect上限、SSRF対策、host allowlist、メモリ内LRU cacheを実装。
- MCP sampling経由の要件抽出を追加。PDF本文は標準samplingの制約により直接埋め込まず、HTML本文のみtext化する。
- `JP_BIDS_VERTEX_AI=1` でVertex AI Gemini direct modeを有効化し、PDF bytesを`inlineData`としてGeminiへ渡す本番向け抽出経路を追加。
- 抽出結果にsource URI、final URI、SHA-256、サイズ、MIME、抽出mode、警告、raw textを含めるようにした。
- Vertex AIのin-memory daily budget guardとテスト用モックを追加。

### 0.4.0

- `search_bids_app` toolを追加。
- `rank_bids` toolを追加し、AI Bid Radar MVPとして入札候補を追うべき順にスコアリング。
- `explain_bid_fit` toolを追加し、1件ごとの追跡判断理由、リスク、確認チェックリストを返す。
- `assess_bid_qualification` toolを追加し、自社地域・カテゴリ・資格との適合性をMVP判定。
- `extract_bid_requirements` toolを追加し、PDF/Document AI連携前の安全な要件整理を返す。
- `export_bid_shortlist` toolを追加し、スコア・理由・リスク付きの社内検討用CSVを返す。
- `create_bid_calendar` toolを追加し、提出期限・開札日などをICS形式で返す。
- `create_bid_review_packet` toolを追加し、1案件の社内検討メモMarkdownを返す。
- `draft_bid_questions` toolを追加し、発注者へ確認する質問書ドラフトを返す。
- `analyze_past_awards` toolを追加し、過去公告から発注機関頻度・カテゴリ偏り・月次トレンドを集計する競合レーダーを提供。
- `due_*` 入力の説明を「入札書提出期限」に修正し、`bid_due_alert` プロンプトに日付フィルタ示唆を追加。
- `docs://agentic-cloud-roadmap` resourceを追加し、Google-managed MCP / Gemini Enterprise / Agentic Data Cloud準拠の拡張方針を公開。
- `docs://agentic-security-storage-readiness` resourceを追加し、Cloud Storage Smart Storage / Fraud Defense / Agent Platform security準拠のreadinessを公開。
- MCP Apps対応クライアント向けに入札検索結果のReactテーブルUIを追加。
- 非対応クライアント向けのテキスト要約とstructuredContent fallbackを維持。

### 0.3.4

- `jp-bids-export` CLIを追加。
- 入札候補をCSV/JSONで標準出力へ出力。
- Google Sheets / Excel向けのCSVカラムを追加。

### 0.3.3

- `jp-bids-slack-briefing` CLIを追加。
- Slack Bot tokenによる入札ブリーフィング投稿に対応。
- Slack briefingのdry-run、設定、メッセージ整形、APIエラー処理をテスト。

### 0.3.2

- Cloud Run remote endpoint `https://mcp.bid-jp.com/mcp` を追加。
- custom domain向けの `/readyz` を追加。
- README、`.well-known`、MCP Registry metadataへremote情報を反映。

### 0.3.1

- `org://{organization_name}` Resource Template を追加。
- Resource metadata/annotations と `agents.json` を追加。
- Tasks、Sampling、OAuth、Cloud Run remoteの導入条件をADR化。

### 0.3.0

- 公開パッケージ名を `jp-bids-mcp` に変更。
- MCPサーバー名、CLI、Registry metadataを JP Bids MCP に統一。
- 旧環境変数 `KOKO_CALL_RATE_LIMIT_PER_SECOND` は互換aliasとして維持。

### 0.2.0

- 検索条件に開札日・納入期限日を追加。
- `bid_key` 詳細取得を直近検索キャッシュ優先に改善。
- fixtureと契約テストを拡充し、実API検証・Registry検証をrelease gateに追加。

### 0.1.0

- 初期実装。Tools、Prompts、Resources、Resource Templates、Completion、Logging、stdio、Streamable HTTPを追加。

## English

### Unreleased

### 0.10.3

- **日本人向けアプリ・ツール・リソース名統一 (`官公需入札ワークスペース (JP Bids)`)**: `serverInfo.name` は `"JP Bids"` を維持しつつ `serverInfo.title` を `"官公需入札ワークスペース (JP Bids)"`、`search_bids_app` のツールタイトルを `"官公需入札ワークスペース"`、公開4リソース（`attribution://kkj`, `docs://api-reference`, `codes://prefectures`, `prefecture://{lg_code}`）のタイトルをすべて日本語へ統一。
- **厳格サンドボックス (`sandbox="allow-scripts"`) 検索修正・UI UX改善**: ヘッダー検索バーを `<form>` からセマンティックな `<search>` + ボタン/Enter 送信へ変更し、都道府県・調達区分のみの空キーワード検索に対応。引き継がれている詳細条件をバナー表示＋1クリッククリア可能にし、検索欄の古い入力残留や資格等級の重複表示を解消。
- **プロトコル・OAuth・CORS 互換強化**: `POST /mcp` の `Accept: */*` / `Accept: application/*` での `406 Not Acceptable` を修正。`client_secret_post` / `client_secret_basic`、`offline_access` スコープ許容、`/.well-known` および `/oauth/*` のクロスオリジン CORS と同意画面タイトル重複解消を実施。
- **正本URL統一と配布物同期**: npm / `server.json` / `.well-known` / プラグイン / ドキュメントすべての正本リポジトリURLを `https://github.com/SUGUKURU-CO-LTD/jp-bids-mcp` へ統一。

### 0.10.2

- **Cloudflare Edge Gateway live cutover (`workers/jp-bids-edge-gateway` / `mcp.bid-jp.com`)**: Deployed a Cloudflare Worker in front of Cloud Run with 3-class self-healing (read-only stale fallback, KKJ circuit breaker, zero-cache auth pass-through), non-PII Workers Analytics Engine telemetry, daily-salted client IP-hash OAuth rate-limit isolation (`X-Jpbids-Edge-Auth` + `X-Jpbids-Client-Ip-Hash`), a bilingual `/feedback` form backed by Turnstile and D1, and a weekly Monday 09:00 JST summary cron. Documented the architecture and reusable rollout checklist in [`docs/cloudflare-edge-mcp-playbook.md`](docs/cloudflare-edge-mcp-playbook.md).
- **Firestore Native TTL active across all 5 OAuth collections**: Added 30-day `expiresAtDate` to `jp_bids_oauth_refresh_families` and enabled Native TTL across all 5 OAuth Firestore collections in production.
- **Tool guidance & bilingual UX polish**: Refined guidance for `search_bids`, `list_recent_bids`, and `extract_bid_requirements`, added bilingual copy to OAuth consent and landing pages, and added a CSP-safe Feedback link in `AI Bid Workspace`.
- **Production release**: Shipped Cloud Run (`jp-bids-mcp-00091-jiq` @ 100%), npm (`jp-bids-mcp@0.10.2` with Sigstore Provenance), Official MCP Registry (`io.github.sugukurukabe/jp-bids@0.10.2`), and GitHub Release `v0.10.2`.

### 0.10.1

- **Unified unpublished `0.10.1` release candidate (`PUBLIC-V0100-F04`)**: Bumped all package, lockfile, registry, `.well-known`, plugin, and skill manifests to unpublished `0.10.1` to prevent collision with the already-published `jp-bids-mcp@0.10.0` on npmjs.org, and added a pre-publish npm registry guard to `release.yml`.
- **`2026-07-28` HTTP boundary adapter & method-aware `Mcp-Name` validation (`PUBLIC-V0100-F01`)**: Implemented a stateless `2026-07-28` HTTP / `_meta` adapter in `src/transports/http.ts` over `@modelcontextprotocol/sdk@1.32.2`, enforcing `MCP-Protocol-Version` and `params._meta["io.modelcontextprotocol/protocolVersion"]` parity, mandatory `Mcp-Method`, method-aware `Mcp-Name` (`params.name` for `tools/call`/`prompts/get`; `params.uri` for `resources/read`), and `2025-11-25` client regression compatibility.
- **Two-stage Cloud Run promotion runbook (`PUBLIC-V0100-F02`)**: Separated Stage 1 `0%` candidate deploy/verification from Stage 2 traffic promotion, eliminating `traffic[0]` rollback assumptions, blind `ERR` traps, and `latestCreatedRevisionName` selection.
- **Browser-executed UI acceptance & fault-injection gates (`PUBLIC-V0100-F03`)**: Separated static bundle checks from real loopback browser DOM/host-bridge execution and fault-injection negative controls.

### 0.10.0

- **Public MVP (7 tools, completely free) version unification**: Unified the release version to `0.10.0` across npm, MCP Registry, `.well-known` discovery files, the OpenAI plugin bundle, and the Smithery manifest, and moved custom interoperability metadata in `server.json` under `_meta["io.github.sugukurukabe/jp-bids"]` per `2025-12-11/server.schema.json`.
- **MCP & OAuth specification hardening**: Added RFC 6749 §5.1 / OAuth 2.1 `Cache-Control: no-store` and `Pragma: no-cache` headers on `/oauth/token`, strict `Mcp-Method` / `Mcp-Name` validation, `405` on `DELETE /mcp`, localhost `Host` header DNS-rebinding defense, and domain-separated HMAC subkey derivation for state tokens.
- **Dependency & vulnerability closure**: Upgraded `@modelcontextprotocol/sdk` to `^1.32.1`, `zod` to `^4.6.7`, `express` to `^5.3.0`, and `fast-xml-parser` to `^5.12.1`, achieving `0` vulnerabilities in `npm audit --omit=dev`.
- **MCP Apps UI polish**: Added async race protection for the 3-tier export fallback (`downloadFile` -> clipboard -> `ManualExportPanel`), interactive 1-click example prompt chips, and host theme parity.

### 0.9.0

- **Investor Radar**: five Pro tools that map KKJ notices to listed-company tickers. No buy/sell advice. Prices use J-Quants API key passthrough (ADR-0025 / ADR-0026).
- **Official roadmap note**: verified that SDK 1.29.0 lacks Tasks / `ttlMs` / `cacheScope` / `server/discover`; recorded as future work in ADR-0025.

### 0.8.0

- **KKJ API retry resilience**: 5xx responses, timeouts, and network drops are treated as transient and retried up to twice with exponential backoff (`src/api/kkj-client.ts`). Every attempt passes through the rate limiter, so retries never turn into a burst against KKJ. `JP_BIDS_KKJ_TIMEOUT_MS` configures the per-request timeout.
- **Upstream failures translated into next actions**: timeouts and HTTP statuses are distinguished, and the returned message tells the user to wait about 30 seconds and retry the same query (`src/lib/tool-result.ts`).
- **MCP 2026-07-28 support**: both `2025-11-25` and `2026-07-28` protocol versions are accepted. When `Mcp-Method` / `Mcp-Name` headers are present, a mismatch with the JSON-RPC body is rejected with 400, and OAuth authorization responses and JWTs carry the RFC 9207 `iss` claim (`src/transports/http.ts`, ADR-0023).
- **Take-home exports in the MCP Apps UI**: ICS calendars, review-memo Markdown, and CSV are written out through `downloadFile`, falling back to the clipboard when the host declines (`src/apps/search-results.tsx`). Dark mode and mobile-width layouts were added.
- **Six prompts**: added `bid_discovery_workspace`, `competitor_radar`, `bid_review_packet_workflow`, and `qualification_and_question_draft` (`src/prompts/register-prompts.ts`). Free tier registers only `morning_bid_briefing` and `bid_due_alert`.
- **Pagination metadata**: `search_bids` and `list_recent_bids` now return `has_more`, `next_cursor`, and `total_count` (`PaginationMetadataSchema`).
- **Connector display name unified as "JP Bids"**: dropped "MCP" from the directory display name and aligned `server.json`, `.well-known`, the landing page, and branding.
- **Submission material**: added Anthropic connector, Claude in Chrome, and ChatGPT Apps checklists, plus a procedure for photographing the production UI against a mock host (`docs/submissions/screenshot-howto.md`). `tests/review-grade.test.ts` guards the public surface against regressions.
- **Landing page**: use cases are now shown graphically and setup moved to tabbed panels.
- **Beta extended through end of September 2026**: `BETA_UNTIL` in `src/lib/auth.ts` is the single source of truth; verification scripts and tests derive from it. README, landing page, and terms of service wording were aligned.
- **README states that the remote endpoint requires OAuth**: requests without `Authorization` receive `401` plus `WWW-Authenticate`. Use `npx --yes jp-bids-mcp` (stdio) to try without authentication.
- **Article files de-duplicated**: `articles/`, which the Zenn integration reads, is now the single location; drafts that were duplicated in `docs/articles/` were consolidated. `docs/articles/` keeps non-Zenn drafts only.
- **ADR-0014 and `docs/mcp-apps.md` corrected to match the Evidence & Safety panel implementation**: they claimed the UI shows source URI, SHA-256, and extraction mode, but those belong to document extraction results and do not exist in a search workspace. The docs now state what is actually rendered (untrusted-data warning, bid key, file type, file size, attribution, accessed-at) and why the rest is deferred.

### 0.7.2

- **Spec-alignment audit fixes**: tightened version consistency, license display, MCP capability declarations, tool annotations, and public documentation wording.
- **Security boundary hardening**: production now requires `JP_BIDS_OAUTH_SECRET`, `ALLOWED_ORIGINS`, and `JP_BIDS_PDF_ALLOWED_HOSTS`; PDF fetch reserved-IP blocking was expanded.
- **Public documentation cleanup**: removed internal-only positioning from public tracked docs and standardized Apache-2.0 wording.

### 0.7.1

- **J-Grants MCP integration docs**: Published an end-to-end workflow guide combining JP Bids MCP with the Digital Agency's [J-Grants MCP](https://github.com/digital-go-jp/jgrants-mcp-server) (`examples/jgrants-integration/`). Includes trilingual READMEs (EN/JA/ID) and ready-to-use Claude Desktop / Cursor configuration files.
- **Interoperability section**: Added "Interoperability / 相互運用" section to all three README language variants.
- **docs/integrations/jgrants.md**: Added technical reference with responsibility boundary, tool mapping, and primary-source links.
- **server.json**: Declared J-Grants MCP in `interoperability.complementary_servers`.
- **Zenn draft**: Added integration article draft at `docs/articles/zenn-jp-bids-jgrants.md`.
- **freee MCP integration docs**: Published 4 procurement-to-accounting workflows (financial readiness check, post-award deal entry, invoice generation, bid expense ROI analysis) with config files (`examples/freee-integration/`).
- **server.json**: Added freee MCP to `interoperability.complementary_servers`.
- **Quality**: biome format fixes, optional chain lint fix, typedoc regeneration, `.well-known` metadata version alignment.
- **Saved Search + Alerts**: Added `save_search` / `check_saved_search` / `list_saved_searches` (14→17 tools). Foundation for Webhook notifications.
- **White-label support**: 6 environment variables to switch brand name, URL, and organization (`src/lib/branding.ts`). OEM-ready without code changes.
- **Usage stats endpoint**: `/stats` returns request count and uptime for operators to verify service health and traffic trends.
- **Product landing page**: `https://mcp.bid-jp.com/` with Before/After comparison, setup tabs, conversation examples, ecosystem diagram.
- **Extensibility guide**: `docs/extensibility.md` documenting tool/data source/tier/notification extension patterns.
- **GitHub Release v0.7.1**: Tag, release notes, Discussions enabled, announcement posted.

### 0.7.0

- **Commercialization foundation**: Free/Pro tier split via `Authorization: Bearer jp-bids_xxx` header.
- **Beta period**: All users get Pro tier free through end of June 2026.
- **API Key auth**: `JP_BIDS_PRO_API_KEYS` env var manages Pro keys. Free tier: 4 tools (search/list/detail/rank).
- **Stripe Meters**: Fires `jp_bids_pdf_extraction` meter event per PDF extraction (fire-and-forget). Enable with `STRIPE_SECRET_KEY` + `STRIPE_DEFAULT_CUSTOMER_ID`.
- **UI bug fix**: Added in-app search bar (`callServerTool`) to work around hosts not reopening the panel on 2nd search.
- **`toolinput` event**: Shows loading state and dims stale results during new searches.
- Added Stripe SDK (v2 Billing Meter Events API).

### 0.6.2

- Added `fetch_documents` / `target_uris` to `create_bid_calendar`, adding PDF-extracted briefing dates to the ICS calendar.
- When search metadata lacks submission or opening dates, PDF extraction results fill in the calendar events.
- If PDF extraction confirms question or delivery deadlines, they are removed from missingDates.
- 8 out of 14 tools now support PDF/HTML document extraction.

### 0.6.1

- Added `fetch_documents` / `target_uris` to `explain_bid_fit`, injecting PDF-extracted eligibility, submission deadline, contact point, and ambiguous points into the confirmation checklist.
- Added `fetch_documents` to `export_bid_shortlist`, appending five PDF extraction columns (eligibility, required documents, submission deadline, opening date, contact point) for the top 3 bids.
- 7 out of 14 tools now support PDF/HTML document extraction.

### 0.6.0

- Redesigned the MCP Apps UI from a search-results table into an AI Bid Workspace.
- Priority Lane: bid cards with deadline countdown, PDF availability, quick score, and pursue/review/skip labels.
- Selected Bid Workbench: view deadlines, organization, official URL, and score for the selected bid.
- Action Dock: task-oriented buttons (Read / Assess / Summarize / Ask / Official / CSV / Context Sync) that send AI Bid Radar tool names and JSON arguments to chat via sendMessage.
- Evidence & Safety Panel: displays source URI, file type, size, attribution, and untrusted-data warnings.
- Added a ViewModel layer that computes deadline urgency, hasPdf, quickScore, and priorityLabel outside React.
- Dark mode CSS support.
- UX designed for four personas: sales manager, bid administrator, executive, junior staff.

### 0.5.4

- Added `fetch_documents` / `target_uris` to `assess_bid_qualification`, feeding PDF/HTML-extracted eligibility, required documents, and deadlines into qualification assessment.
- When bid search metadata lacks certification requirements, the tool can now use PDF text such as unified government qualification, grade, and business category to find matching company credentials.
- Added `requirementsUsed` to qualification results so callers can see which extraction mode and extracted requirements were used.

### 0.5.3

- Added `fetch_documents` / `target_uris` to `create_bid_review_packet`, automatically injecting PDF/HTML-extracted eligibility, documents, deadlines, contact points, and disqualification rules into the internal review memo.
- Added `fetch_documents` / `target_uris` to `draft_bid_questions`, reducing questions already answered by PDF extraction and keeping ambiguous points as clarification drafts.
- Moved PDF/HTML extraction into a shared tool helper so `extract_bid_requirements`, `create_bid_review_packet`, and `draft_bid_questions` use the same safe ephemeral fetch and Vertex AI path.

### 0.5.2

- Added `tenderSubmissionDeadline`, `openingDate`, `briefingDate`, and `contactPoint` to PDF extraction results so submission/opening/briefing/contact details are returned as structured fields instead of only `rawNotes`.
- Added those fields to the `extract_bid_requirements` text summary.
- Updated safety notes to match the implemented ephemeral-fetch / no-storage policy.
- Extended `remote:extraction` verbose output to show the new structured fields.

### 0.5.1

- Changed the Streamable HTTP transport to share one process-local `KkjClient`, so `extract_bid_requirements` / `get_bid_detail` can read the recent bid cache after `search_bids` in remote deployments.
- Added the v0.5 remote extraction smoke script: `remote:extraction`.
- Updated the MCP server factory version string.

### 0.5.0

- Added `fetch_documents` and `target_uris` to `extract_bid_requirements` so official notice pages and attachments can be fetched ephemerally for requirement extraction.
- Added a PDF/HTML fetcher with size limits, MIME validation, timeout, redirect limit, SSRF protection, host allowlist, and in-memory LRU caching.
- Added MCP sampling-based requirement extraction. Because standard sampling does not directly support PDF content blocks, HTML is converted to text while PDF native understanding is handled by Vertex AI mode.
- Added opt-in Vertex AI Gemini direct mode via `JP_BIDS_VERTEX_AI=1`, passing PDF bytes as Gemini `inlineData`.
- Added extraction provenance fields: source URI, final URI, SHA-256, size, MIME, extraction mode, warnings, and raw text.
- Added an in-memory Vertex AI daily budget guard and mockable tests.

### 0.4.0

- Added the `search_bids_app` tool.
- Added the `rank_bids` tool to score bid candidates by follow-up priority as the AI Bid Radar MVP.
- Added the `explain_bid_fit` tool to explain one bid's follow-up rationale, risks, and confirmation checklist.
- Added the `assess_bid_qualification` tool to assess fit against company regions, categories, and qualifications.
- Added the `extract_bid_requirements` tool for safe requirement triage before PDF / Document AI integration.
- Added the `export_bid_shortlist` tool to return internal-review CSV with scores, reasons, and risks.
- Added the `create_bid_calendar` tool to return submission and opening dates as ICS.
- Added the `create_bid_review_packet` tool to return a Markdown internal-review memo for one bid.
- Added the `draft_bid_questions` tool to return draft clarification questions for the buyer.
- Added the `analyze_past_awards` tool as a competitor radar that aggregates past notices by buyer frequency, category bias, and monthly trends.
- Clarified the `due_*` filters as bid submission deadline and added explicit date hints to the `bid_due_alert` prompt.
- Added the `docs://agentic-cloud-roadmap` resource for Google-managed MCP / Gemini Enterprise / Agentic Data Cloud-aligned expansion.
- Added the `docs://agentic-security-storage-readiness` resource for Cloud Storage Smart Storage / Fraud Defense / Agent Platform security readiness.
- Added a React table UI for bid search results in MCP Apps-compatible clients.
- Kept the text summary and structuredContent fallback for non-UI clients.

### 0.3.4

- Added the `jp-bids-export` CLI.
- Export bid candidates as CSV/JSON to stdout.
- Added CSV columns designed for Google Sheets and Excel.

### 0.3.3

- Added the `jp-bids-slack-briefing` CLI.
- Added bid briefing posts through Slack Bot tokens.
- Tested Slack briefing dry-run, configuration, formatting, and API error handling.

### 0.3.2

- Added Cloud Run remote endpoint `https://mcp.bid-jp.com/mcp`.
- Added `/readyz` for custom-domain readiness checks.
- Reflected remote metadata in README, `.well-known`, and MCP Registry metadata.

### 0.3.1

- Added the `org://{organization_name}` Resource Template.
- Added Resource metadata/annotations and `agents.json`.
- Documented introduction criteria for Tasks, Sampling, OAuth, and Cloud Run remote metadata in an ADR.

### 0.3.0

- Renamed the public package to `jp-bids-mcp`.
- Unified the MCP server name, CLI, and Registry metadata under JP Bids MCP.
- Kept `KOKO_CALL_RATE_LIMIT_PER_SECOND` as a backward-compatible alias.

### 0.2.0

- Added opening date and delivery/end date search filters.
- Improved `bid_key` detail lookup by using the recent search cache first.
- Expanded fixtures and contract tests, and added live API and Registry validation gates.

### 0.1.0

- Initial implementation with Tools, Prompts, Resources, Resource Templates, Completion, Logging, stdio, and Streamable HTTP.

## Bahasa Indonesia

### Unreleased

### 0.10.3

- **日本人向けアプリ・ツール・リソース名統一 (`官公需入札ワークスペース (JP Bids)`)**: `serverInfo.name` は `"JP Bids"` を維持しつつ `serverInfo.title` を `"官公需入札ワークスペース (JP Bids)"`、`search_bids_app` のツールタイトルを `"官公需入札ワークスペース"`、公開4リソース（`attribution://kkj`, `docs://api-reference`, `codes://prefectures`, `prefecture://{lg_code}`）のタイトルをすべて日本語へ統一。
- **厳格サンドボックス (`sandbox="allow-scripts"`) 検索修正・UI UX改善**: ヘッダー検索バーを `<form>` からセマンティックな `<search>` + ボタン/Enter 送信へ変更し、都道府県・調達区分のみの空キーワード検索に対応。引き継がれている詳細条件をバナー表示＋1クリッククリア可能にし、検索欄の古い入力残留や資格等級の重複表示を解消。
- **プロトコル・OAuth・CORS 互換強化**: `POST /mcp` の `Accept: */*` / `Accept: application/*` での `406 Not Acceptable` を修正。`client_secret_post` / `client_secret_basic`、`offline_access` スコープ許容、`/.well-known` および `/oauth/*` のクロスオリジン CORS と同意画面タイトル重複解消を実施。
- **正本URL統一と配布物同期**: npm / `server.json` / `.well-known` / プラグイン / ドキュメントすべての正本リポジトリURLを `https://github.com/SUGUKURU-CO-LTD/jp-bids-mcp` へ統一。

### 0.10.2

- **Cloudflare Edge Gateway aktif di produksi (`workers/jp-bids-edge-gateway` / `mcp.bid-jp.com`)**: Menempatkan Cloudflare Worker di depan Cloud Run dengan self-healing 3 kelas (fallback cache stale read-only, pemutus sirkuit KKJ, pass-through auth tanpa cache), telemetri non-PII Workers Analytics Engine, isolasi rate-limit OAuth berbasis hash IP harian (`X-Jpbids-Edge-Auth` + `X-Jpbids-Client-Ip-Hash`), formulir umpan balik dwibahasa `/feedback` dengan Turnstile + D1, serta cron ringkasan mingguan Senin 09:00 JST. Panduan operasional dan daftar periksa reusable disimpan di [`docs/cloudflare-edge-mcp-playbook.md`](docs/cloudflare-edge-mcp-playbook.md).
- **Firestore Native TTL aktif pada seluruh 5 koleksi OAuth**: Menambahkan `expiresAtDate` 30 hari pada `jp_bids_oauth_refresh_families` dan mengaktifkan Native TTL pada kelima koleksi OAuth produksi.
- **Penyempurnaan panduan alat & UX dwibahasa**: Menyempurnakan panduan `search_bids`, `list_recent_bids`, dan `extract_bid_requirements`, menambah teks dwibahasa pada halaman persetujuan OAuth & landing page, serta tautan Feedback aman-CSP di `AI Bid Workspace`.
- **Rilis produksi**: Merilis Cloud Run (`jp-bids-mcp-00091-jiq` @ 100%), npm (`jp-bids-mcp@0.10.2` dengan Sigstore Provenance), Official MCP Registry (`io.github.sugukurukabe/jp-bids@0.10.2`), dan GitHub Release `v0.10.2`.

### 0.10.1

- **Penyatuan kandidat rilis `0.10.1` yang belum dipublikasikan (`PUBLIC-V0100-F04`)**: Menaikkan seluruh manifes paket, lockfile, registri, `.well-known`, plugin, dan skill ke `0.10.1` agar tidak bentrok dengan `jp-bids-mcp@0.10.0` yang sudah terbit di npmjs.org.
- **Adapter batas HTTP `2026-07-28` & validasi `Mcp-Name` sesuai metode (`PUBLIC-V0100-F01`)**: Menambahkan adapter stateless `2026-07-28` di `src/transports/http.ts` di atas `@modelcontextprotocol/sdk@1.32.2`, dengan pemeriksaan `_meta`, `Mcp-Method`, dan `Mcp-Name` (`params.name` vs `params.uri`), serta kompatibilitas regresi `2025-11-25`.
- **Pemisahan promosi Cloud Run 2 tahap (`PUBLIC-V0100-F02`)**: Memisahkan deploy kandidat `0%` (Stage 1) dari promosi trafik (Stage 2) tanpa asumsi `traffic[0]` atau `latestCreatedRevisionName`.
- **Uji penerimaan UI berbasis browser & injeksi kesalahan (`PUBLIC-V0100-F03`)**: Memisahkan pemeriksaan bundel statis dari eksekusi DOM/interaksi browser lokal dan kontrol negatif injeksi kesalahan.

### 0.10.0

- **Penyatuan versi Public MVP (7 alat, sepenuhnya gratis)**: Menyeragamkan versi rilis ke `0.10.0` di npm, MCP Registry, berkas `.well-known`, bundel plugin OpenAI, dan manifes Smithery, serta memindahkan metadata interoperabilitas di `server.json` ke bawah `_meta["io.github.sugukurukabe/jp-bids"]` sesuai `2025-12-11/server.schema.json`.
- **Penguatan spesifikasi MCP & OAuth**: Menambahkan header `Cache-Control: no-store` dan `Pragma: no-cache` (RFC 6749 §5.1 / OAuth 2.1) pada `/oauth/token`, validasi ketat `Mcp-Method` / `Mcp-Name`, respons `405` pada `DELETE /mcp`, validasi header `Host` localhost untuk pencegahan DNS rebinding, serta subkunci HMAC terpisah untuk token status.
- **Pembaruan dependensi & nol kerentanan**: Memperbarui `@modelcontextprotocol/sdk` ke `^1.32.1`, `zod` ke `^4.6.7`, `express` ke `^5.3.0`, dan `fast-xml-parser` ke `^5.12.1` hingga `npm audit --omit=dev` melaporkan `0` kerentanan.
- **Peningkatan UI MCP Apps**: Menambahkan perlindungan kondisi balapan asinkron pada fallback ekspor 3 tingkat, tombol contoh prompt 1-klik interaktif, dan paritas tema host.

### 0.9.0

- **Investor Radar**: lima alat Pro yang memetakan pengumuman KKJ ke ticker. Bukan nasihat beli/jual. Harga memakai passthrough kunci API J-Quants (ADR-0025 / ADR-0026).
- **Catatan peta jalan resmi**: SDK 1.29.0 tidak memiliki Tasks / `ttlMs` / `cacheScope` / `server/discover`; dicatat sebagai pekerjaan masa depan di ADR-0025.

### 0.8.0

- **Ketahanan retry API KKJ**: respons 5xx, timeout, dan putus jaringan diperlakukan sebagai gangguan sementara dan dicoba ulang hingga dua kali dengan exponential backoff (`src/api/kkj-client.ts`). Setiap percobaan melewati rate limiter, jadi retry tidak pernah menjadi lonjakan permintaan ke KKJ. `JP_BIDS_KKJ_TIMEOUT_MS` mengatur batas waktu per permintaan.
- **Kegagalan upstream diterjemahkan menjadi tindakan**: timeout dan status HTTP dibedakan, dan pesan yang dikembalikan meminta pengguna menunggu sekitar 30 detik lalu mengulang kueri yang sama (`src/lib/tool-result.ts`).
- **Dukungan MCP 2026-07-28**: versi protokol `2025-11-25` dan `2026-07-28` keduanya diterima. Jika header `Mcp-Method` / `Mcp-Name` ada, ketidaksesuaian dengan body JSON-RPC ditolak dengan 400, dan response OAuth serta JWT menyertakan klaim `iss` RFC 9207 (`src/transports/http.ts`, ADR-0023).
- **Ekspor bawa-pulang di UI MCP Apps**: kalender ICS, memo review Markdown, dan CSV ditulis melalui `downloadFile`, dengan fallback ke clipboard jika host menolak (`src/apps/search-results.tsx`). Mode gelap dan tata letak lebar mobile ditambahkan.
- **Enam prompt**: menambahkan `bid_discovery_workspace`, `competitor_radar`, `bid_review_packet_workflow`, dan `qualification_and_question_draft` (`src/prompts/register-prompts.ts`). Tier Free hanya mendaftarkan `morning_bid_briefing` dan `bid_due_alert`.
- **Metadata paginasi**: `search_bids` dan `list_recent_bids` kini mengembalikan `has_more`, `next_cursor`, dan `total_count` (`PaginationMetadataSchema`).
- **Nama tampilan konektor diseragamkan menjadi "JP Bids"**: menghapus "MCP" dari nama direktori dan menyelaraskan `server.json`, `.well-known`, landing page, serta branding.
- **Materi pengajuan**: menambahkan checklist konektor Anthropic, Claude in Chrome, dan ChatGPT Apps, serta prosedur memotret UI production dengan host tiruan (`docs/submissions/screenshot-howto.md`). `tests/review-grade.test.ts` menjaga permukaan publik dari regresi.
- **Landing page**: kasus penggunaan kini ditampilkan secara grafis dan pengaturan dipindah ke panel bertab.
- **Beta diperpanjang sampai akhir September 2026**: `BETA_UNTIL` di `src/lib/auth.ts` menjadi satu-satunya sumber kebenaran; skrip verifikasi dan tes diturunkan darinya. Redaksi README, landing page, dan syarat layanan diselaraskan.
- **README menyatakan endpoint jarak jauh memerlukan OAuth**: permintaan tanpa `Authorization` menerima `401` beserta `WWW-Authenticate`. Gunakan `npx --yes jp-bids-mcp` (stdio) untuk mencoba tanpa autentikasi.
- **Duplikasi berkas artikel dihilangkan**: `articles/`, yang dibaca integrasi Zenn, kini menjadi satu-satunya lokasi; draf yang terduplikasi di `docs/articles/` telah digabungkan. `docs/articles/` hanya menyimpan draf non-Zenn.
- **ADR-0014 dan `docs/mcp-apps.md` dikoreksi agar sesuai implementasi panel Evidence & Safety**: sebelumnya disebut UI menampilkan source URI, SHA-256, dan mode ekstraksi, padahal nilai-nilai itu milik hasil ekstraksi dokumen dan tidak ada di workspace pencarian. Dokumen kini menyatakan apa yang benar-benar dirender dan alasan sisanya ditunda.

### 0.7.2

- **Perbaikan audit kesesuaian spesifikasi**: memperketat konsistensi versi, tampilan lisensi, deklarasi capability MCP, anotasi tool, dan redaksi dokumen publik.
- **Penguatan batas keamanan**: production kini mewajibkan `JP_BIDS_OAUTH_SECRET`, `ALLOWED_ORIGINS`, dan `JP_BIDS_PDF_ALLOWED_HOSTS`; pemblokiran rentang IP reserved pada PDF fetch diperluas.
- **Pembersihan dokumentasi publik**: menghapus konteks internal dari dokumen publik dan menyeragamkan lisensi Apache-2.0.

### 0.7.1

- **Dokumentasi integrasi J-Grants MCP**: Menerbitkan panduan alur kerja end-to-end yang menggabungkan JP Bids MCP dengan [J-Grants MCP](https://github.com/digital-go-jp/jgrants-mcp-server) dari Badan Digital Jepang (`examples/jgrants-integration/`). Termasuk README tiga bahasa (EN/JA/ID) dan file konfigurasi Claude Desktop / Cursor yang siap pakai.
- **Bagian interoperabilitas**: Menambahkan bagian "Interoperabilitas / Interoperability / 相互運用" ke tiga varian bahasa README.
- **docs/integrations/jgrants.md**: Menambahkan referensi teknis dengan batasan tanggung jawab, pemetaan alat, dan tautan sumber primer.
- **server.json**: Mendeklarasikan J-Grants MCP di `interoperability.complementary_servers`.
- **Draf Zenn**: Menambahkan draf artikel integrasi di `docs/articles/zenn-jp-bids-jgrants.md`.
- **Dokumentasi integrasi freee MCP**: Menerbitkan 4 alur kerja pengadaan-ke-akuntansi (pemeriksaan kesiapan keuangan, pencatatan transaksi, pembuatan faktur, analisis ROI biaya tender) dengan file konfigurasi (`examples/freee-integration/`).
- **server.json**: Menambahkan freee MCP ke `interoperability.complementary_servers`.
- **Kualitas**: Perbaikan format biome, perbaikan lint optional chain, regenerasi typedoc, penyelarasan versi metadata `.well-known`.
- **Pencarian Tersimpan + Peringatan**: Menambahkan `save_search` / `check_saved_search` / `list_saved_searches` (14→17 alat). Fondasi untuk notifikasi Webhook.
- **Dukungan white-label**: 6 variabel lingkungan untuk mengganti nama merek, URL, dan organisasi (`src/lib/branding.ts`). Siap OEM tanpa perubahan kode.
- **Endpoint statistik penggunaan**: `/stats` mengembalikan jumlah permintaan dan waktu aktif.
- **Halaman landing produk**: `https://mcp.bid-jp.com/` dengan perbandingan Before/After, tab pengaturan, contoh percakapan, diagram ekosistem.
- **Panduan perluasan**: `docs/extensibility.md` mendokumentasikan pola perluasan alat/sumber data/tier/notifikasi.
- **GitHub Release v0.7.1**: Tag, catatan rilis, Discussions diaktifkan, pengumuman diposting.

### 0.7.0

- **Fondasi komersialisasi**: Pemisahan tier Free/Pro via header `Authorization: Bearer jp-bids_xxx`.
- **Periode beta**: Semua pengguna mendapatkan tier Pro gratis hingga akhir Juni 2026.
- **Autentikasi API Key**: Variabel lingkungan `JP_BIDS_PRO_API_KEYS` mengelola kunci Pro. Tier Free: 4 alat (search/list/detail/rank).
- **Stripe Meters**: Mengirim acara meter `jp_bids_pdf_extraction` per ekstraksi PDF (fire-and-forget). Aktifkan dengan `STRIPE_SECRET_KEY` + `STRIPE_DEFAULT_CUSTOMER_ID`.
- **Perbaikan bug UI**: Menambahkan bilah pencarian dalam aplikasi (`callServerTool`) untuk mengatasi host yang tidak membuka ulang panel pada pencarian ke-2.
- **Acara `toolinput`**: Menampilkan status pemuatan dan meredupkan hasil lama selama pencarian baru.
- Menambahkan Stripe SDK (v2 Billing Meter Events API).

### 0.6.2

- Menambahkan `fetch_documents` / `target_uris` ke `create_bid_calendar`, menambahkan tanggal briefing hasil ekstraksi PDF ke kalender ICS.
- Jika metadata pencarian tidak memiliki deadline pengajuan atau pembukaan, hasil ekstraksi PDF mengisi event kalender.
- Jika ekstraksi PDF mengonfirmasi deadline pertanyaan atau pengiriman, item tersebut dihapus dari missingDates.
- 8 dari 14 tool kini mendukung ekstraksi dokumen PDF/HTML.

### 0.6.1

- Menambahkan `fetch_documents` / `target_uris` ke `explain_bid_fit`, sehingga eligibility, deadline pengajuan, kontak, dan poin ambigu hasil ekstraksi PDF masuk ke checklist konfirmasi.
- Menambahkan `fetch_documents` ke `export_bid_shortlist`, menambahkan lima kolom ekstraksi PDF (eligibility, dokumen wajib, deadline pengajuan, tanggal pembukaan, kontak) untuk 3 tender teratas.
- 7 dari 14 tool kini mendukung ekstraksi dokumen PDF/HTML.

### 0.6.0

- Mendesain ulang UI MCP Apps dari tabel hasil pencarian menjadi AI Bid Workspace.
- Priority Lane: kartu tender dengan hitung mundur deadline, ketersediaan PDF, skor cepat, dan label kejar/review/lewati.
- Selected Bid Workbench: melihat deadline, organisasi, URL resmi, dan skor untuk tender yang dipilih.
- Action Dock: tombol berbasis tugas (Baca / Nilai / Rangkum / Tanya / Resmi / CSV / Sinkronisasi Konteks) yang mengirim nama tool AI Bid Radar dan argumen JSON ke chat melalui sendMessage.
- Evidence & Safety Panel: menampilkan source URI, tipe file, ukuran, atribusi, dan peringatan data tidak tepercaya.
- Menambahkan layer ViewModel yang menghitung deadline urgency, hasPdf, quickScore, dan priorityLabel di luar React.
- Dukungan CSS dark mode.
- UX dirancang untuk empat persona: manajer penjualan, admin tender, eksekutif, staf junior.

### 0.5.4

- Menambahkan `fetch_documents` / `target_uris` ke `assess_bid_qualification`, sehingga eligibility, dokumen wajib, dan deadline hasil ekstraksi PDF/HTML ikut dipakai dalam penilaian kualifikasi.
- Ketika metadata pencarian tidak memiliki syarat sertifikasi, tool kini dapat memakai teks PDF seperti kualifikasi pemerintah terpadu, grade, dan kategori usaha untuk mencari kecocokan dengan kualifikasi perusahaan.
- Menambahkan `requirementsUsed` ke hasil penilaian agar caller dapat melihat mode ekstraksi dan requirement yang digunakan.

### 0.5.3

- Menambahkan `fetch_documents` / `target_uris` ke `create_bid_review_packet`, sehingga eligibility, dokumen, deadline, kontak, dan aturan diskualifikasi hasil ekstraksi PDF/HTML otomatis masuk ke memo review internal.
- Menambahkan `fetch_documents` / `target_uris` ke `draft_bid_questions`, sehingga pertanyaan yang sudah terjawab oleh ekstraksi PDF dikurangi dan hanya poin ambigu yang tetap menjadi draft klarifikasi.
- Memindahkan ekstraksi PDF/HTML ke helper tool bersama agar `extract_bid_requirements`, `create_bid_review_packet`, dan `draft_bid_questions` memakai jalur ephemeral fetch dan Vertex AI yang sama.

### 0.5.2

- Menambahkan `tenderSubmissionDeadline`, `openingDate`, `briefingDate`, dan `contactPoint` ke hasil ekstraksi PDF agar tenggat pengajuan, pembukaan, briefing, dan kontak dikembalikan sebagai field terstruktur, bukan hanya `rawNotes`.
- Menambahkan field tersebut ke ringkasan teks `extract_bid_requirements`.
- Memperbarui catatan keamanan agar sesuai dengan kebijakan pengambilan sementara dan tanpa penyimpanan.
- Memperluas output verbose `remote:extraction` untuk menampilkan field terstruktur baru.

### 0.5.1

- Mengubah Streamable HTTP transport agar memakai satu `KkjClient` bersama di dalam proses, sehingga `extract_bid_requirements` / `get_bid_detail` dapat membaca cache tender terbaru setelah `search_bids` pada deployment remote.
- Menambahkan script smoke extraction remote v0.5: `remote:extraction`.
- Memperbarui string versi di MCP server factory.

### 0.5.0

- Menambahkan `fetch_documents` dan `target_uris` ke `extract_bid_requirements` agar halaman pengumuman resmi dan lampiran dapat diambil sementara untuk ekstraksi requirement.
- Menambahkan fetcher PDF/HTML dengan batas ukuran, validasi MIME, timeout, batas redirect, perlindungan SSRF, allowlist host, dan cache LRU in-memory.
- Menambahkan ekstraksi requirement melalui MCP sampling. Karena sampling standar tidak mendukung content block PDF secara langsung, HTML dikonversi menjadi teks dan pemahaman PDF native ditangani oleh mode Vertex AI.
- Menambahkan mode Vertex AI Gemini direct yang aktif lewat `JP_BIDS_VERTEX_AI=1`, dengan PDF bytes dikirim sebagai `inlineData` Gemini.
- Menambahkan provenance ekstraksi: source URI, final URI, SHA-256, ukuran, MIME, mode ekstraksi, peringatan, dan raw text.
- Menambahkan daily budget guard in-memory untuk Vertex AI dan test yang dapat dimock.

### 0.4.0

- Menambahkan tool `search_bids_app`.
- Menambahkan tool `rank_bids` untuk memberi skor kandidat tender berdasarkan prioritas tindak lanjut sebagai MVP AI Bid Radar.
- Menambahkan tool `explain_bid_fit` untuk menjelaskan alasan tindak lanjut, risiko, dan checklist konfirmasi untuk satu tender.
- Menambahkan tool `assess_bid_qualification` untuk menilai kecocokan dengan wilayah, kategori, dan kualifikasi perusahaan.
- Menambahkan tool `extract_bid_requirements` untuk triase requirement yang aman sebelum integrasi PDF / Document AI.
- Menambahkan tool `export_bid_shortlist` untuk mengembalikan CSV review internal dengan skor, alasan, dan risiko.
- Menambahkan tool `create_bid_calendar` untuk mengembalikan tenggat pengajuan dan tanggal pembukaan dalam format ICS.
- Menambahkan tool `create_bid_review_packet` untuk mengembalikan memo review internal Markdown untuk satu tender.
- Menambahkan tool `draft_bid_questions` untuk mengembalikan draft pertanyaan klarifikasi kepada pembeli.
- Menambahkan tool `analyze_past_awards` sebagai radar pesaing yang merangkum pengumuman lampau berdasarkan frekuensi instansi, bias kategori, dan tren bulanan.
- Memperjelas filter `due_*` sebagai tenggat penyerahan tender dan menambahkan petunjuk tanggal eksplisit pada prompt `bid_due_alert`.
- Menambahkan resource `docs://agentic-cloud-roadmap` untuk ekspansi yang selaras dengan Google-managed MCP / Gemini Enterprise / Agentic Data Cloud.
- Menambahkan resource `docs://agentic-security-storage-readiness` untuk readiness Cloud Storage Smart Storage / Fraud Defense / keamanan Agent Platform.
- Menambahkan UI tabel React untuk hasil pencarian tender di klien yang kompatibel dengan MCP Apps.
- Mempertahankan ringkasan teks dan fallback structuredContent untuk klien tanpa UI.

### 0.3.4

- Menambahkan CLI `jp-bids-export`.
- Mengekspor kandidat tender sebagai CSV/JSON ke stdout.
- Menambahkan kolom CSV yang cocok untuk Google Sheets dan Excel.

### 0.3.3

- Menambahkan CLI `jp-bids-slack-briefing`.
- Menambahkan posting briefing tender melalui Slack Bot token.
- Menguji dry-run, konfigurasi, formatting, dan penanganan error API untuk Slack briefing.

### 0.3.2

- Menambahkan endpoint remote Cloud Run `https://mcp.bid-jp.com/mcp`.
- Menambahkan `/readyz` untuk pemeriksaan readiness custom domain.
- Memperbarui metadata remote di README, `.well-known`, dan MCP Registry metadata.

### 0.3.1

- Menambahkan Resource Template `org://{organization_name}`.
- Menambahkan metadata/annotations Resource dan `agents.json`.
- Mendokumentasikan kriteria pengenalan Tasks, Sampling, OAuth, dan metadata remote Cloud Run dalam ADR.

### 0.3.0

- Mengubah nama package publik menjadi `jp-bids-mcp`.
- Menyatukan nama server MCP, CLI, dan metadata Registry sebagai JP Bids MCP.
- Mempertahankan `KOKO_CALL_RATE_LIMIT_PER_SECOND` sebagai alias kompatibilitas.

### 0.2.0

- Menambahkan filter tanggal pembukaan dan tanggal akhir pengiriman.
- Meningkatkan pencarian detail `bid_key` dengan cache pencarian terbaru.
- Menambah fixture dan contract test, serta gate validasi API live dan Registry.

### 0.1.0

- Implementasi awal dengan Tools, Prompts, Resources, Resource Templates, Completion, Logging, stdio, dan Streamable HTTP.
