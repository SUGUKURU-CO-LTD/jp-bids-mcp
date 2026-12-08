# GPT PR Review v2

GitHubの **Actions → GPT PR Review v2 (manual) → Run workflow** から `main` を選んで実行します。公開PRの番号、レビュー対象の40桁のhead SHA、送信を認めた変更ファイルのパスをカンマ区切りで指定します。差分を先に確認し、公開に適さない情報を含むファイルは指定から外してください。

結果は実行ページのSummaryと7日間保存されるJSONに出力されます。新しい指摘は人が差分と照合して判断します。`needs_context` は仕様確認が必要です。根拠の引用を指定した追加行に照合できなかった指摘は件数だけを表示します。PRブランチのコードは実行せず、PRへの投稿やマージ判定も行いません。

Workflowは `main` の手動実行時だけ動作します。GitHub ActionsのOIDCからOpenAIの短命トークンを取得するため、GitHub SecretsにAPIキーを置く必要はありません。リポジトリのActions変数 `OPENAI_IDENTITY_PROVIDER_ID` と `OPENAI_SERVICE_ACCOUNT_ID` を、モデル呼び出し権限だけを持つ専用のOpenAIマッピングに合わせて設定します。

OpenAI側のissuerは `https://token.actions.githubusercontent.com`、audienceは `https://api.openai.com/v1/jp-bids-pr-review` です。マッピングの条件は `repository=SUGUKURU-CO-LTD/jp-bids-mcp`、`ref=refs/heads/main`、`event_name=workflow_dispatch`、`workflow_ref=SUGUKURU-CO-LTD/jp-bids-mcp/.github/workflows/gpt-pr-review-v2.yml@refs/heads/main`。既存のマージ保護と必須チェックには設定を追加しません。

Responses APIを `store: false` で1回だけ呼び出し、自動再試行はしません。送信前の見積もりが $0.20 を超える場合は対象を減らしてから実行してください。
