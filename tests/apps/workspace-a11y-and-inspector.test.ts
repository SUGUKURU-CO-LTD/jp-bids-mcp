import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { handleInlineInspect } from "../../src/apps/search-results.js";
import {
  AgenticToolStateCard,
  extractInlineInspection,
  InlineBidInspector,
  ScoreBreakdownPopover,
} from "../../src/apps/workspace-inspector.js";
import type { Bid } from "../../src/domain/bid.js";

type InspectApp = Parameters<typeof handleInlineInspect>[0];

const sampleBid: Bid = {
  resultId: 1,
  key: "KKJ-2026-13000-001",
  projectName: "行政システムクラウド移行支援",
  organizationName: "デジタル庁",
  prefectureName: "東京都",
  category: "役務",
  procedureType: "一般競争入札",
  certification: "A等級",
  bidRef: "signed_ref_001",
  externalDocumentUri: "https://example.go.jp/notice/001",
};

describe("MCP Apps v0.11.0 Interactive UI, A11y & Inline Inspector", () => {
  it("renders AgenticToolStateCard with native progress and streaming partial params", () => {
    const html = renderToStaticMarkup(
      createElement(AgenticToolStateCard, {
        progress: {
          phase: "streaming_input",
          partialQuery: "クラウド",
          partialPrefecture: "東京都",
          partialCategory: "役務",
        },
        isConnected: true,
        isWaitingTooLong: false,
      }),
    );

    expect(html).toContain("<progress");
    expect(html).toContain("検索条件を受信中");
    expect(html).toContain("語句: クラウド");
    expect(html).toContain("地域: 東京都");
    expect(html).toContain("区分: 役務");
  });

  it("renders ScoreBreakdownPopover using native popover attributes and non-color badge", () => {
    const html = renderToStaticMarkup(
      createElement(ScoreBreakdownPopover, {
        score: 88,
        priority: "pursue",
        reasons: ["自社キーワード一致", "提出期限まで14日"],
      }),
    );

    expect(html).toMatch(/popovertarget=/i);
    expect(html).toContain('popover="auto"');
    expect(html).toContain("★ 追う");
    expect(html).toContain("88点 / 100");
    expect(html).toContain("自社キーワード一致");
  });

  it("extracts detail and requirements safely without any unsafe fields", () => {
    const parsed = extractInlineInspection(
      {
        bids: [
          {
            key: "KKJ-2026-13000-001",
            projectName: "行政システムクラウド移行支援",
            projectDescription: "業務システムのクラウド基盤移行支援一式",
            procedureType: "一般競争入札",
            certification: "A等級",
          },
        ],
        query: { resolution: "snapshot" },
        attribution: { dataSource: "中小企業庁 官公需情報ポータルサイト" },
      },
      {
        bid: {
          key: "KKJ-2026-13000-001",
          projectName: "行政システムクラウド移行支援",
        },
        knownRequirements: {
          調達区分: "役務",
          資格等級: "A等級",
        },
        documentTargets: [{ label: "公式公告", uri: "https://example.go.jp/notice/001" }],
        missingRequirements: ["参加資格の詳細は仕様書PDFの原本確認が必要"],
        extractionWarnings: [],
        attribution: { dataSource: "中小企業庁 官公需情報ポータルサイト" },
      },
    );

    expect(parsed).not.toBeNull();
    expect(parsed?.projectDescription).toBe("業務システムのクラウド基盤移行支援一式");
    expect(parsed?.knownRequirements).toEqual([
      { key: "調達区分", value: "役務" },
      { key: "資格等級", value: "A等級" },
    ]);
    expect(parsed?.missingRequirements).toEqual(["参加資格の詳細は仕様書PDFの原本確認が必要"]);

    const inspectorHtml = renderToStaticMarkup(
      createElement(InlineBidInspector, {
        bid: sampleBid,
        isLoading: false,
        data: parsed,
        errorMessage: null,
        onOpenUrl: vi.fn(),
        onSendToChat: vi.fn(),
        onClose: vi.fn(),
      }),
    );
    expect(inspectorHtml).toContain("⚠ 不足・要確認項目（未推測）");
    expect(inspectorHtml).toContain("公式公告 →");
  });

  it("executes handleInlineInspect via 1-RPC app_inspect_bid_bundle and falls back to 2-tool path when unsupported", async () => {
    let inspectingStates: boolean[] = [];
    const dataBox: { value: ReturnType<typeof extractInlineInspection> } = { value: null };
    let capturedError: string | null = null;

    // 1. Track B 1-RPC fast path (app_inspect_bid_bundle)
    const bundleApp = {
      getHostCapabilities: () => ({ serverTools: true }),
      callServerTool: vi.fn(async ({ name }: { name: string }) => {
        if (name === "app_inspect_bid_bundle") {
          return {
            isError: false,
            structuredContent: {
              bid: {
                ...sampleBid,
                projectDescription: "1回のRPCで取得した詳細説明",
              },
              resolution: "snapshot",
              knownRequirements: { 調達区分: "役務" },
              documentTargets: [],
              missingRequirements: ["1-RPC仕様書確認要"],
              extractionWarnings: [],
              attribution: { dataSource: "KKJ" },
            },
          };
        }
        return { isError: true };
      }),
    };

    await handleInlineInspect(
      bundleApp as unknown as InspectApp,
      sampleBid,
      (v) => {
        inspectingStates.push(v);
      },
      (d) => {
        dataBox.value = d;
      },
      (e) => {
        capturedError = e;
      },
    );

    expect(inspectingStates).toEqual([true, false]);
    expect(capturedError).toBeNull();
    expect(dataBox.value?.projectDescription).toBe("1回のRPCで取得した詳細説明");
    expect(dataBox.value?.missingRequirements).toEqual(["1-RPC仕様書確認要"]);
    expect(bundleApp.callServerTool).toHaveBeenCalledTimes(1);

    // 2. Fallback to 2-tool path when app_inspect_bid_bundle returns error
    inspectingStates = [];
    const fallbackDataBox: { value: ReturnType<typeof extractInlineInspection> } = { value: null };
    capturedError = null;
    const mockApp = {
      getHostCapabilities: () => ({ serverTools: true }),
      callServerTool: vi.fn(async ({ name }: { name: string }) => {
        if (name === "app_inspect_bid_bundle") {
          return { isError: true };
        }
        if (name === "get_bid_detail") {
          return {
            isError: false,
            structuredContent: {
              bids: [sampleBid],
              attribution: { dataSource: "KKJ" },
            },
          };
        }
        return {
          isError: false,
          structuredContent: {
            bid: sampleBid,
            knownRequirements: { 調達区分: "役務" },
            documentTargets: [],
            missingRequirements: ["仕様書確認要"],
            extractionWarnings: [],
          },
        };
      }),
    };

    await handleInlineInspect(
      mockApp as unknown as InspectApp,
      sampleBid,
      (v) => {
        inspectingStates.push(v);
      },
      (d) => {
        fallbackDataBox.value = d;
      },
      (e) => {
        capturedError = e;
      },
    );

    expect(inspectingStates).toEqual([true, false]);
    expect(capturedError).toBeNull();
    expect(fallbackDataBox.value?.bidKey).toBe(sampleBid.key);
    expect(fallbackDataBox.value?.missingRequirements).toEqual(["仕様書確認要"]);
    expect(mockApp.callServerTool).toHaveBeenCalledTimes(3);

    // 3. Fallback when serverTools is unavailable
    inspectingStates = [];
    capturedError = null;
    await handleInlineInspect(
      { getHostCapabilities: () => ({}) } as unknown as InspectApp,
      sampleBid,
      (v) => {
        inspectingStates.push(v);
      },
      vi.fn(),
      (e) => {
        capturedError = e;
      },
    );
    expect(inspectingStates).toEqual([false]);
    expect(capturedError).toContain("アプリ内ツール直接呼び出しに対応していません");
  });

  it("preserves non-nested card markup, modern CSS primitives, and zero-match invariants in source/CSS", async () => {
    const tsx = await readFile("src/apps/search-results.tsx", "utf8");
    const css = await readFile("src/apps/search-results.css", "utf8");

    expect(tsx).toContain('className="bid-card-trigger"');
    expect(tsx).toContain('role="status"');
    expect(tsx).toContain('role="alert"');
    expect(tsx).toContain("該当する入札公告はありません（0件）");
    expect(tsx).not.toContain("締切ICS");
    expect(tsx).not.toContain("メモ保存");

    expect(css).toContain("@container workspace");
    expect(css).toContain("@container workbench");
    expect(css).toContain("scroll-state");
    expect(css).toContain("@starting-style");
    expect(css).toContain("transition-behavior: allow-discrete");
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).toContain("forced-colors: active");
    expect(css).toContain(":focus-visible");
    expect(css).not.toContain("animation-duration: 0.01ms");
    expect(css).not.toMatch(/color-mix\([^)]*in\s+oklch/);
  });
});
