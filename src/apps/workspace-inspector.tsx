import { useEffect, useId, useRef } from "react";
import type { Bid } from "../domain/bid.js";
import { formatKnownRequirementLabel } from "../domain/bid-requirements.js";
import { getPriorityDisplay } from "./bid-workspace-view-model.js";
import { applyPopoverPositionFallback } from "./workspace-motion.js";

export interface ToolProgressState {
  phase: "idle" | "streaming_input" | "searching" | "ready";
  partialQuery?: string;
  partialPrefecture?: string;
  partialCategory?: string;
}

export interface AgenticToolStateCardProps {
  progress: ToolProgressState;
  isConnected: boolean;
  isWaitingTooLong: boolean;
  onRetry?: (() => void) | undefined;
}

/**
 * toolinputpartial / toolinput / toolresult に応じた段階的ツール実行状態カード。
 * 単一スピナーを廃止し、現在どの処理段階にあるかを視覚と <progress> で伝える。
 */
export function AgenticToolStateCard({
  progress,
  isConnected,
  isWaitingTooLong,
  onRetry,
}: AgenticToolStateCardProps) {
  const step1Done = progress.phase === "searching" || progress.phase === "ready";
  const step2Active = progress.phase === "searching";
  const step3Done = progress.phase === "ready";

  const statusText = !isConnected
    ? "ホストへ接続中…"
    : progress.phase === "streaming_input"
      ? "検索条件を受信中…"
      : progress.phase === "searching"
        ? "KKJ官公需ポータルから公告を取得中…"
        : "検索結果を受信中…";

  return (
    <section className="tool-state-card" aria-label="検索進行状況" aria-busy={!step3Done}>
      <div className="tool-state-header">
        <span className="tool-state-title">{statusText}</span>
        <progress className="tool-state-progress" aria-label={statusText} />
      </div>
      <ol className="tool-state-steps">
        <li
          className={`tool-step ${step1Done ? "done" : progress.phase === "streaming_input" ? "active" : ""}`}
        >
          <span className="tool-step-mark" aria-hidden="true">
            {step1Done ? "✓" : "1"}
          </span>
          <span>検索条件の受信</span>
        </li>
        <li className={`tool-step ${step3Done ? "done" : step2Active ? "active" : ""}`}>
          <span className="tool-step-mark" aria-hidden="true">
            {step3Done ? "✓" : "2"}
          </span>
          <span>KKJ公開API照会</span>
        </li>
        <li className={`tool-step ${step3Done ? "done" : ""}`}>
          <span className="tool-step-mark" aria-hidden="true">
            {step3Done ? "✓" : "3"}
          </span>
          <span>ワークスペース構築</span>
        </li>
      </ol>
      {(progress.partialQuery || progress.partialPrefecture || progress.partialCategory) && (
        <div className="tool-state-params">
          {progress.partialQuery && <span className="tag">語句: {progress.partialQuery}</span>}
          {progress.partialPrefecture && (
            <span className="tag">地域: {progress.partialPrefecture}</span>
          )}
          {progress.partialCategory && (
            <span className="tag">区分: {progress.partialCategory}</span>
          )}
        </div>
      )}
      {isWaitingTooLong && (
        <div className="waiting-hint">
          <p>ホストからの初期化応答または検索結果の送信に時間がかかっています。</p>
          {onRetry && (
            <button type="button" className="btn-retry" onClick={onRetry}>
              再接続を試す
            </button>
          )}
        </div>
      )}
    </section>
  );
}

export interface ScoreBreakdownPopoverProps {
  score: number;
  priority: "pursue" | "review" | "skip";
  reasons: readonly string[];
}

/**
 * ネイティブ Popover API + CSS Anchor Positioning による評価根拠ポップオーバー。
 * 非対応環境では beforetoggle 時に座標フォールバックを実行する。
 */
export function ScoreBreakdownPopover({ score, priority, reasons }: ScoreBreakdownPopoverProps) {
  const popoverId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLElement>(null);
  const display = getPriorityDisplay(priority);

  useEffect(() => {
    const popoverEl = popoverRef.current;
    if (!popoverEl) return;
    const onBeforeToggle = (event: Event) => {
      const toggleEvent = event as Event & { newState?: string };
      if (toggleEvent.newState === "open") {
        applyPopoverPositionFallback(triggerRef.current, popoverEl);
      }
    };
    popoverEl.addEventListener("beforetoggle", onBeforeToggle);
    return () => {
      popoverEl.removeEventListener("beforetoggle", onBeforeToggle);
    };
  }, []);

  if (reasons.length === 0) {
    return null;
  }

  return (
    <span className="score-popover-wrap">
      <button
        ref={triggerRef}
        type="button"
        className="btn-popover-trigger"
        popoverTarget={popoverId}
        aria-label="サーバー評価の根拠内訳を表示"
      >
        内訳
      </button>
      <section
        ref={popoverRef}
        id={popoverId}
        popover="auto"
        className="score-popover"
        aria-label="サーバー評価の根拠"
      >
        <div className="score-popover-header">
          <span className={`priority-badge ${priority}`}>
            {display.icon} {display.label}
          </span>
          <strong>{score}点 / 100</strong>
        </div>
        <ul className="score-popover-list">
          {reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      </section>
    </span>
  );
}

export interface DocumentTargetItem {
  label: string;
  uri: string;
}

export interface InlineInspectionData {
  bidKey: string;
  projectName: string;
  projectDescription?: string | undefined;
  procedureType?: string | undefined;
  certification?: string | undefined;
  resolution?: string | undefined;
  knownRequirements: ReadonlyArray<{ key: string; value: string }>;
  documentTargets: ReadonlyArray<DocumentTargetItem>;
  missingRequirements: readonly string[];
  extractionWarnings: readonly string[];
  dataSource?: string | undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readOptionalString(record: Record<string, unknown>, key: string): string | undefined {
  const val = record[key];
  return typeof val === "string" && val.length > 0 ? val : undefined;
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.length > 0);
}

function extractBundleFields(
  bidObj: Record<string, unknown>,
  reqContainer: Record<string, unknown> | null,
  resolution?: string,
  dataSource?: string,
): InlineInspectionData | null {
  const bidKey = readOptionalString(bidObj, "key");
  const projectName = readOptionalString(bidObj, "projectName");
  if (!bidKey || !projectName) {
    return null;
  }

  const knownRequirements: Array<{ key: string; value: string }> = [];
  if (reqContainer && isRecord(reqContainer.knownRequirements)) {
    for (const [key, val] of Object.entries(reqContainer.knownRequirements)) {
      if (typeof val === "string" && val.length > 0) {
        knownRequirements.push({ key, value: val });
      }
    }
  }

  const documentTargets: DocumentTargetItem[] = [];
  if (reqContainer && Array.isArray(reqContainer.documentTargets)) {
    for (const item of reqContainer.documentTargets) {
      if (isRecord(item)) {
        const label = readOptionalString(item, "label");
        const uri = readOptionalString(item, "uri");
        if (label && uri) {
          documentTargets.push({ label, uri });
        }
      }
    }
  }

  return {
    bidKey,
    projectName,
    projectDescription: readOptionalString(bidObj, "projectDescription"),
    procedureType: readOptionalString(bidObj, "procedureType"),
    certification: readOptionalString(bidObj, "certification"),
    resolution,
    knownRequirements,
    documentTargets,
    missingRequirements: reqContainer ? readStringArray(reqContainer.missingRequirements) : [],
    extractionWarnings: reqContainer ? readStringArray(reqContainer.extractionWarnings) : [],
    dataSource,
  };
}

/**
 * app_inspect_bid_bundle（1-RPC app-only ツール）の structuredContent を安全に解析する。
 */
export function extractInlineInspectionFromBundle(
  bundleStructured: unknown,
): InlineInspectionData | null {
  if (!isRecord(bundleStructured) || !isRecord(bundleStructured.bid)) {
    return null;
  }
  const attrObj = isRecord(bundleStructured.attribution) ? bundleStructured.attribution : null;
  return extractBundleFields(
    bundleStructured.bid,
    bundleStructured,
    readOptionalString(bundleStructured, "resolution"),
    attrObj ? readOptionalString(attrObj, "dataSource") : undefined,
  );
}

/**
 * get_bid_detail および extract_bid_requirements の構造化結果を安全に統合する。
 */
export function extractInlineInspection(
  detailStructured: unknown,
  reqStructured: unknown,
): InlineInspectionData | null {
  const detailObj = isRecord(detailStructured) ? detailStructured : null;
  const reqObj = isRecord(reqStructured) ? reqStructured : null;

  let detailBid: Record<string, unknown> | null = null;
  if (detailObj && Array.isArray(detailObj.bids) && isRecord(detailObj.bids[0])) {
    detailBid = detailObj.bids[0];
  }

  let reqBid: Record<string, unknown> | null = null;
  if (reqObj && isRecord(reqObj.bid)) {
    reqBid = reqObj.bid;
  }

  const baseBid = detailBid ?? reqBid;
  if (!baseBid) {
    return null;
  }

  const queryObj = detailObj && isRecord(detailObj.query) ? detailObj.query : null;
  const attrObj =
    (reqObj && isRecord(reqObj.attribution) ? reqObj.attribution : null) ??
    (detailObj && isRecord(detailObj.attribution) ? detailObj.attribution : null);

  return extractBundleFields(
    baseBid,
    reqObj,
    queryObj ? readOptionalString(queryObj, "resolution") : undefined,
    attrObj ? readOptionalString(attrObj, "dataSource") : undefined,
  );
}

export interface InlineBidInspectorProps {
  bid: Bid;
  isLoading: boolean;
  data: InlineInspectionData | null;
  errorMessage: string | null;
  onOpenUrl: (url: string) => void;
  onSendToChat: () => void;
  onClose: () => void;
}

/**
 * LLMターンを消費せず callServerTool で取得した詳細・要件データを Workbench 内に即表示する。
 */
export function InlineBidInspector({
  bid,
  isLoading,
  data,
  errorMessage,
  onOpenUrl,
  onSendToChat,
  onClose,
}: InlineBidInspectorProps) {
  return (
    <section
      className="inline-inspector"
      aria-label="インライン詳細・参加要件プレビュー"
      aria-busy={isLoading}
    >
      <div className="inline-inspector-header">
        <div>
          <p className="inline-inspector-eyebrow">⚡ アプリ内クイック確認（LLMターン非消費）</p>
          <h3 className="inline-inspector-title">{bid.projectName}</h3>
        </div>
        <div className="inline-inspector-actions">
          <button type="button" className="btn-link" onClick={onSendToChat}>
            💬 チャットで深掘り
          </button>
          <button type="button" className="btn-link" onClick={onClose}>
            閉じる
          </button>
        </div>
      </div>

      {isLoading && (
        <div className="inline-inspector-loading">
          <span>詳細情報と参加要件チェック項目を取得中…</span>
          <progress className="tool-state-progress" aria-label="詳細情報を取得中" />
        </div>
      )}

      {errorMessage && (
        <div className="notice error compact" role="alert">
          {errorMessage}
        </div>
      )}

      {data && !isLoading && (
        <div className="inline-inspector-grid">
          {data.projectDescription && (
            <div className="inspector-card inspector-card-wide">
              <h4>案件概要</h4>
              <p className="inspector-text">{data.projectDescription}</p>
            </div>
          )}

          <div className="inspector-card">
            <h4>既知の要件・属性</h4>
            <dl className="inspector-dl">
              {data.procedureType && (
                <>
                  <dt>入札方式</dt>
                  <dd>{data.procedureType}</dd>
                </>
              )}
              {data.certification && (
                <>
                  <dt>資格等級</dt>
                  <dd>{data.certification}</dd>
                </>
              )}
              {data.knownRequirements.map((item) => (
                <div key={item.key} className="inspector-kv">
                  <dt>{formatKnownRequirementLabel(item.key)}</dt>
                  <dd>{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="inspector-card">
            <h4>⚠ 不足・要確認項目（未推測）</h4>
            {data.missingRequirements.length === 0 ? (
              <p className="inspector-muted">要確認項目はありません。</p>
            ) : (
              <ul className="inspector-list">
                {data.missingRequirements.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </div>

          {data.documentTargets.length > 0 && (
            <div className="inspector-card inspector-card-wide">
              <h4>確認すべき公式資料リンク</h4>
              <ul className="inspector-links">
                {data.documentTargets.map((doc) => (
                  <li key={`${doc.label}-${doc.uri}`}>
                    <button
                      type="button"
                      className="official-link-btn"
                      onClick={() => onOpenUrl(doc.uri)}
                      title={doc.uri}
                    >
                      {doc.label} →
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
