import { describe, expect, it, vi } from "vitest";
import { EXPECTED_BASE_COLUMNS } from "../../src/apps/export-diagnostics.js";
import {
  applyHostTheme,
  EXAMPLE_PROMPTS,
  extractToolResultErrorText,
  formatModelContextSummary,
  handleExportBids,
  handleInAppSearch,
  handleOpenOfficialLink,
  handleRankSelected,
  handleSyncModelContext,
  isAllowedBidOfficialUrl,
  resolveExampleSearchQuery,
} from "../../src/apps/search-results.js";
import type { Bid } from "../../src/domain/bid.js";
import { prefectureEntries } from "../../src/domain/prefectures.js";

type SearchApp = Parameters<typeof handleInAppSearch>[0];
type RankingApp = Parameters<typeof handleRankSelected>[0];
type RankingSetter = Parameters<typeof handleRankSelected>[2];

describe("K1-a: searchCriteria preservation and in-app search handlers", () => {
  it("preserves certification, prefecture array, date ranges, and limit on in-app re-search", async () => {
    let calledToolName = "";
    let calledArgs: Record<string, unknown> = {};

    const mockApp = {
      getHostCapabilities: () => ({ serverTools: true }),
      callServerTool: vi.fn(async ({ name, arguments: args }) => {
        calledToolName = name;
        calledArgs = args;
        return {
          isError: false,
          structuredContent: {
            searchHits: 1,
            returnedCount: 1,
            bids: [],
          },
        };
      }),
    };

    let searchResultContent: unknown = null;
    let isSearching = false;
    let errorMessage = "";

    await handleInAppSearch(
      mockApp as unknown as SearchApp,
      "AIシステム保守",
      {
        certification: ["A", "B"],
        prefecture: ["東京都", "神奈川県"],
        category: "役務",
        procedure_type: "一般競争入札",
        issued_after: "2026-05-01",
        issued_before: "2026-05-15",
        due_after: "2026-05-20",
        due_before: "2026-06-01",
        limit: 30,
      },
      (content) => {
        searchResultContent = content;
      },
      (v) => {
        isSearching = v;
      },
      (msg) => {
        errorMessage = msg;
      },
    );

    expect(calledToolName).toBe("search_bids_app");
    expect(calledArgs.query).toBe("AIシステム保守");
    expect(calledArgs.certification).toEqual(["A", "B"]);
    expect(calledArgs.prefecture).toEqual(["東京都", "神奈川県"]);
    expect(calledArgs.category).toBe("役務");
    expect(calledArgs.procedure_type).toBe("一般競争入札");
    expect(calledArgs.issued_after).toBe("2026-05-01");
    expect(calledArgs.issued_before).toBe("2026-05-15");
    expect(calledArgs.due_after).toBe("2026-05-20");
    expect(calledArgs.due_before).toBe("2026-06-01");
    expect(calledArgs.limit).toBe(30);
    expect(errorMessage).toBe("");
    expect(searchResultContent).toBeDefined();
    expect(isSearching).toBe(false);
  });

  it("converts upstream KKJ style parameters (Certification, LG_Code, CFT_Issue_Date) to MCP search format", async () => {
    let calledArgs: Record<string, unknown> = {};

    const mockApp = {
      getHostCapabilities: () => ({ serverTools: true }),
      callServerTool: vi.fn(async ({ arguments: args }) => {
        calledArgs = args;
        return { isError: false, structuredContent: { bids: [] } };
      }),
    };

    await handleInAppSearch(
      mockApp as unknown as SearchApp,
      "新案件",
      {
        Certification: "A, B, C",
        LG_Code: "13, 14",
        Category: "3",
        Procedure_Type: "1",
        CFT_Issue_Date: "2026-04-01/2026-04-10",
        Tender_Submission_Deadline: "2026-04-20/2026-04-30",
        Count: "25",
      },
      vi.fn(),
      vi.fn(),
      vi.fn(),
    );

    expect(calledArgs.query).toBe("新案件");
    expect(calledArgs.certification).toEqual(["A", "B", "C"]);
    expect(calledArgs.prefecture).toEqual(["東京都", "神奈川県"]);
    expect(calledArgs.category).toBe("役務");
    expect(calledArgs.procedure_type).toBe("一般競争入札");
    expect(calledArgs.issued_after).toBe("2026-04-01");
    expect(calledArgs.issued_before).toBe("2026-04-10");
    expect(calledArgs.due_after).toBe("2026-04-20");
    expect(calledArgs.due_before).toBe("2026-04-30");
    expect(calledArgs.limit).toBe(25);
  });

  it("handles rank_bids and export_bid_shortlist with valid bid_refs and updates state", async () => {
    const bids: Bid[] = [
      {
        resultId: 1,
        key: "BID-1",
        projectName: "案件1",
        bidRef: "token_bid_1",
      },
      {
        resultId: 2,
        key: "BID-2",
        projectName: "案件2",
        bidRef: "token_bid_2",
      },
    ];

    const header16 = EXPECTED_BASE_COLUMNS.join(",");
    const rowValues1 = [
      "pursue",
      "85",
      "BID-1",
      "案件1",
      "デジタル庁",
      "東京都",
      "千代田区",
      "役務",
      "一般競争入札",
      "2026-07-21",
      "2026-08-03T17:00:00+09:00",
      "2026-08-07T14:00:00+09:00",
      "適合要件あり",
      "特になし",
      "参加要件の確認",
      "https://www.digital.go.jp/bids/1.html",
    ];
    const rowValues2 = [
      "review",
      "45",
      "BID-2",
      "案件2",
      "総務省",
      "東京都",
      "千代田区",
      "役務",
      "一般競争入札",
      "2026-07-22",
      "2026-08-10T17:00:00+09:00",
      "2026-08-14T14:00:00+09:00",
      "納期要確認",
      "期限近接",
      "質問書の検討",
      "https://www.soumu.go.jp/bids/2.html",
    ];
    const toRecord = (vals: string[]): Record<string, string> =>
      Object.fromEntries(EXPECTED_BASE_COLUMNS.map((col, idx) => [col, vals[idx] ?? ""]));

    const mockApp = {
      getHostCapabilities: () => ({ serverTools: true, downloadFile: true }),
      downloadFile: vi.fn(async () => ({ isError: false })),
      callServerTool: vi.fn(async ({ name, arguments: args }) => {
        if (name === "rank_bids") {
          return {
            isError: false,
            structuredContent: {
              rankedCount: 2,
              rankedBids: [
                {
                  bid: { key: "BID-1" },
                  score: 85,
                  priority: "pursue",
                  reasons: ["適合要件あり"],
                },
                {
                  bid: { key: "BID-2" },
                  score: 45,
                  priority: "review",
                  reasons: ["納期要確認"],
                },
              ],
            },
          };
        }
        if (name === "export_bid_shortlist") {
          if ((args as { format?: string } | undefined)?.format === "json") {
            return {
              isError: false,
              structuredContent: {
                format: "json",
                filename: "jp-bids-shortlist.json",
                rankedCount: 2,
                columns: [...EXPECTED_BASE_COLUMNS],
                jsonContent: [toRecord(rowValues1), toRecord(rowValues2)],
              },
            };
          }
          return {
            isError: false,
            structuredContent: {
              format: "csv",
              filename: "jp-bids-shortlist.csv",
              rankedCount: 2,
              columns: [...EXPECTED_BASE_COLUMNS],
              csv: `${header16}\n${rowValues1.join(",")}\n${rowValues2.join(",")}\n`,
            },
          };
        }
        return { isError: true };
      }),
    };

    let actionMessage = "";
    type ScoreEntry = { score: number; priority: "pursue" | "review" | "skip"; reasons: string[] };
    let scores = new Map<string, ScoreEntry>();
    const setRankingScores: RankingSetter = (fn) => {
      scores = typeof fn === "function" ? fn(scores) : fn;
    };

    await handleRankSelected(
      mockApp as unknown as RankingApp,
      bids,
      setRankingScores,
      vi.fn(),
      (msg) => {
        actionMessage = msg;
      },
    );

    expect(scores.get("BID-1")?.score).toBe(85);
    expect(scores.get("BID-1")?.priority).toBe("pursue");
    expect(actionMessage).toContain("2件の案件をサーバー評価で比較採点しました");

    // Test export CSV
    actionMessage = "";
    await handleExportBids(
      mockApp as unknown as RankingApp,
      bids,
      "選択CSV",
      (msg) => {
        actionMessage = msg;
      },
      "csv",
    );
    expect(mockApp.callServerTool).toHaveBeenCalledWith({
      name: "export_bid_shortlist",
      arguments: { bid_refs: ["token_bid_1", "token_bid_2"], format: "csv" },
    });
    expect(actionMessage).toBe("CSV出力をHostへリクエストしました。");

    // Test export JSON
    actionMessage = "";
    await handleExportBids(
      mockApp as unknown as RankingApp,
      bids,
      "選択JSON",
      (msg) => {
        actionMessage = msg;
      },
      "json",
    );
    expect(mockApp.callServerTool).toHaveBeenCalledWith({
      name: "export_bid_shortlist",
      arguments: { bid_refs: ["token_bid_1", "token_bid_2"], format: "json" },
    });
    expect(actionMessage).toBe("JSON出力をHostへリクエストしました。");
  });

  it("syncs model context including active bid and multi-select shortlist keys", async () => {
    let syncedContent: unknown = null;
    const mockApp = {
      getHostCapabilities: () => ({ updateModelContext: { text: {} } }),
      updateModelContext: vi.fn(async (payload: unknown) => {
        syncedContent = payload;
        return {};
      }),
    };

    const bid: Bid = {
      resultId: 1,
      key: "KKJ-2026-001",
      projectName: "基幹システム更新業務",
    };
    const card = {
      key: "KKJ-2026-001",
      projectName: "基幹システム更新業務",
      organizationName: "デジタル庁",
      prefectureName: "東京都",
      category: "役務",
      submissionDeadline: "2026-11-15",
      openingDate: "2026-11-20",
      cftIssueDate: "2026-10-20",
      daysUntilDeadline: 14,
      deadlineUrgency: "normal" as const,
      hasPdf: true,
      officialUrl: "https://www.digital.go.jp/bids/001.html",
      quickScore: 88,
      actionState: "unread" as const,
      serverScore: 88,
      priorityLabel: "pursue" as const,
    };
    const workspace = {
      totalHits: 2,
      returnedCount: 2,
      cards: [card],
      dataSource: "官公需情報ポータルサイト",
      accessedAt: "2026-11-01T12:00:00Z",
    };

    const summaryWithoutSelection = formatModelContextSummary(bid, card, workspace, null, []);
    expect(summaryWithoutSelection).toContain("Key: KKJ-2026-001");
    expect(summaryWithoutSelection).toContain("Priority: pursue (88)");
    expect(summaryWithoutSelection).not.toContain("Selected count:");

    let actionMessage = "";
    await handleSyncModelContext(
      mockApp as unknown as SearchApp,
      bid,
      card,
      workspace,
      { score: 92, priority: "pursue", reasons: ["高適合"] },
      (msg) => {
        actionMessage = msg;
      },
      ["KKJ-2026-001", "KKJ-2026-002"],
    );

    expect(actionMessage).toBe("検索結果をHostの文脈へ同期しました。");
    expect(mockApp.updateModelContext).toHaveBeenCalledTimes(1);
    const text = (syncedContent as { content: Array<{ text: string }> }).content[0]?.text ?? "";
    expect(text).toContain("Priority: pursue (92)");
    expect(text).toContain("Selected count: 2 (KKJ-2026-001, KKJ-2026-002)");
  });

  it("applies host theme to document.documentElement.dataset.theme when available", () => {
    const originalDoc = globalThis.document;
    const mockDoc = {
      documentElement: {
        dataset: {} as Record<string, string | undefined>,
      },
    };
    Object.defineProperty(globalThis, "document", {
      value: mockDoc,
      configurable: true,
    });

    try {
      applyHostTheme("dark");
      expect(mockDoc.documentElement.dataset.theme).toBe("dark");

      applyHostTheme("light");
      expect(mockDoc.documentElement.dataset.theme).toBe("light");

      applyHostTheme(undefined);
      expect(mockDoc.documentElement.dataset.theme).toBeUndefined();
    } finally {
      Object.defineProperty(globalThis, "document", {
        value: originalDoc,
        configurable: true,
      });
    }
  });

  it("drops unsupported days field and sanitizes raw KKJ codes / invalid enum values on in-app re-search", async () => {
    let calledArgs: Record<string, unknown> = {};
    const mockApp = {
      getHostCapabilities: () => ({ serverTools: true }),
      callServerTool: vi.fn(async ({ arguments: args }) => {
        calledArgs = args;
        return {
          isError: false,
          structuredContent: { searchHits: 0, returnedCount: 0, bids: [] },
        };
      }),
    };

    // Case A: valid numeric KKJ codes + mixed valid/invalid certification + unsupported days
    await handleInAppSearch(
      mockApp as unknown as SearchApp,
      "ネットワーク更新",
      {
        days: 7,
        Category: 3,
        Procedure_Type: 1,
        certification: ["役務の提供等 A・B等級", "A", "D"],
        LG_Code: "46",
      },
      () => {},
      () => {},
      () => {},
    );

    expect(calledArgs).toEqual({
      query: "ネットワーク更新",
      limit: 20,
      prefecture: "鹿児島県",
      category: "役務",
      procedure_type: "一般競争入札",
      certification: ["A", "D"],
    });
    expect("days" in calledArgs).toBe(false);

    // Case B: completely invalid category / procedure_type / certification are omitted rather than forwarded
    await handleInAppSearch(
      mockApp as unknown as SearchApp,
      "クラウド基盤",
      {
        category: "不正カテゴリ",
        procedure_type: "公募型プロポーザル",
        certification: ["役務の提供等 A・B等級"],
      },
      () => {},
      () => {},
      () => {},
    );

    expect(calledArgs).toEqual({
      query: "クラウド基盤",
      limit: 20,
    });
  });

  it("omits old project_name/Project_Name and 47-prefecture nationwide LG_Code on in-app re-search, and surfaces server error text", async () => {
    let calledArgs: Record<string, unknown> = {};
    let shouldFail = false;

    const mockApp = {
      getHostCapabilities: () => ({ serverTools: true }),
      callServerTool: vi.fn(async ({ arguments: args }) => {
        calledArgs = args;
        if (shouldFail) {
          return {
            isError: true,
            content: [{ type: "text", text: "官公需情報ポータルの応答が遅延しています。" }],
          };
        }
        return {
          isError: false,
          structuredContent: { searchHits: 1, returnedCount: 1, bids: [] },
        };
      }),
    };

    // 1. Old project_name / Project_Name must NOT constrain new keyword query; 47-code LG_Code must be treated as nationwide
    const all47Codes = prefectureEntries.map((e) => e.code).join(",");
    await handleInAppSearch(
      mockApp as unknown as SearchApp,
      "清掃",
      {
        project_name: "システム",
        Project_Name: "旧タイトル条件",
        LG_Code: all47Codes,
        category: "役務",
      },
      () => {},
      () => {},
      () => {},
    );

    expect(calledArgs).toEqual({
      query: "清掃",
      limit: 20,
      category: "役務",
    });
    expect("project_name" in calledArgs).toBe(false);
    expect("prefecture" in calledArgs).toBe(false);

    // 2. Empty array prefecture: [] or 47-element prefecture array also omitted, while short/English aliases normalize cleanly
    await handleInAppSearch(
      mockApp as unknown as SearchApp,
      "セキュリティ",
      {
        prefecture: [],
      },
      () => {},
      () => {},
      () => {},
    );
    expect("prefecture" in calledArgs).toBe(false);

    await handleInAppSearch(
      mockApp as unknown as SearchApp,
      "セキュリティ",
      {
        prefecture: ["東京", "Osaka"],
      },
      () => {},
      () => {},
      () => {},
    );
    expect(calledArgs.prefecture).toEqual(["東京都", "大阪府"]);

    // 3. When callServerTool returns isError: true with content text, setError receives the actual Japanese message and isSearching resets to false
    shouldFail = true;
    let searching = false;
    let capturedErr = "";
    await handleInAppSearch(
      mockApp as unknown as SearchApp,
      "保守",
      { category: "役務" },
      () => {},
      (v) => {
        searching = v;
      },
      (msg) => {
        capturedErr = msg;
      },
    );
    expect(searching).toBe(false);
    expect(capturedErr).toBe("官公需情報ポータルの応答が遅延しています。");

    // 4. When callServerTool returns isError: false without structuredContent, applyResult still receives content text as fallbackErrorMessage
    const fallbackApp = {
      getHostCapabilities: () => ({ serverTools: true }),
      callServerTool: vi.fn(async () => ({
        isError: false,
        content: [{ type: "text", text: "構造化データなしの案内メッセージ" }],
      })),
    };
    let receivedFallback: string | null | undefined;
    await handleInAppSearch(
      fallbackApp as unknown as SearchApp,
      "保守",
      {},
      (_sc, fallbackMsg) => {
        receivedFallback = fallbackMsg;
      },
      () => {},
      () => {},
    );
    expect(receivedFallback).toBe("構造化データなしの案内メッセージ");
  });

  it("extracts tool error text safely and uses a single high-hit keyword for EXAMPLE_PROMPTS[2]", () => {
    expect(extractToolResultErrorText(null)).toBeNull();
    expect(extractToolResultErrorText({ content: [] })).toBeNull();
    expect(
      extractToolResultErrorText({
        isError: true,
        content: [
          { type: "image", data: "ignored" },
          { type: "text", text: "  検索条件を1つ以上指定してください。  " },
        ],
      }),
    ).toBe("検索条件を1つ以上指定してください。");

    const overlong = "あ".repeat(600);
    const truncated = extractToolResultErrorText({
      isError: true,
      content: [{ type: "text", text: overlong }],
    });
    expect(truncated?.length).toBe(501);
    expect(truncated?.endsWith("…")).toBe(true);

    const example3 = resolveExampleSearchQuery(EXAMPLE_PROMPTS[2]);
    expect(example3).toEqual({
      query: "保守",
      criteria: { organization_name: "防衛省" },
    });
    expect(example3.query).not.toMatch(/\s/);
  });

  it("blocks unassociated and unsafe URLs in handleOpenOfficialLink without copying, while allowing associated http:// clipboard fallback", async () => {
    const originalClipboard = globalThis.navigator?.clipboard;
    const copiedStrings: string[] = [];
    Object.defineProperty(globalThis.navigator, "clipboard", {
      value: {
        writeText: vi.fn(async (text: string) => {
          copiedStrings.push(text);
        }),
      },
      configurable: true,
    });

    try {
      const openedUrls: string[] = [];
      const mockApp = {
        getHostCapabilities: () => ({ openLinks: {} }),
        openLink: vi.fn(async ({ url }: { url: string }) => {
          openedUrls.push(url);
          return { isError: false };
        }),
      };

      const bid: Bid = {
        resultId: 1,
        key: "KKJ-URL-001",
        projectName: "テスト調達",
        externalDocumentUri: "https://www.city.kirishima.lg.jp/bids/001.html",
        attachments: [
          { name: "legacy-http.pdf", uri: "http://www.city.kirishima.lg.jp/docs/001.pdf" },
          { name: "xss-attempt", uri: "javascript:alert(document.domain)" },
        ],
      };

      // 1. Associated HTTPS URL: opens via host openLink, does NOT touch clipboard
      let msg = "";
      await handleOpenOfficialLink(
        mockApp as unknown as SearchApp,
        "https://www.city.kirishima.lg.jp/bids/001.html",
        bid,
        null,
        (m) => {
          msg = m;
        },
      );
      expect(openedUrls).toEqual(["https://www.city.kirishima.lg.jp/bids/001.html"]);
      expect(copiedStrings).toEqual([]);
      expect(msg).toBe("");

      // 2. Associated HTTP (non-HTTPS) URL: isAllowedBidOfficialUrl stays false, openLink is NOT called, clipboard fallback runs with non-HTTPS explanation
      const legacyHttpUrl = "http://www.city.kirishima.lg.jp/docs/001.pdf";
      expect(isAllowedBidOfficialUrl(legacyHttpUrl, bid)).toBe(false);
      await handleOpenOfficialLink(
        mockApp as unknown as SearchApp,
        legacyHttpUrl,
        bid,
        null,
        (m) => {
          msg = m;
        },
      );
      expect(openedUrls).toHaveLength(1);
      expect(copiedStrings).toEqual([legacyHttpUrl]);
      expect(msg).toContain("非HTTPS (http://)");

      // 3. Unassociated external HTTPS/HTTP URLs and unsafe schemes (even if attached to bid): blocked WITHOUT copying to clipboard!
      copiedStrings.length = 0;
      for (const unsafeOrUnassociated of [
        "https://attacker.example.com/phish",
        "http://attacker.example.com/phish",
        "javascript:alert(document.domain)",
        "data:text/html,<script>alert(1)</script>",
      ]) {
        msg = "";
        await handleOpenOfficialLink(
          mockApp as unknown as SearchApp,
          unsafeOrUnassociated,
          bid,
          null,
          (m) => {
            msg = m;
          },
        );
        expect(openedUrls).toHaveLength(1);
        expect(copiedStrings).toEqual([]);
        expect(msg).toContain("開くこともコピーすることもできません");
      }

      // 4. Verified InlineBidInspector extraTargets: opens https:, copies http:, and still blocks javascript:
      const inspectorTargets = [
        { uri: "https://www.city.kirishima.lg.jp/docs/attachment-11.pdf" },
        { uri: "http://www.city.kirishima.lg.jp/docs/attachment-12.pdf" },
        { uri: "javascript:alert(1)" },
      ];
      await handleOpenOfficialLink(
        mockApp as unknown as SearchApp,
        "https://www.city.kirishima.lg.jp/docs/attachment-11.pdf",
        bid,
        null,
        (m) => {
          msg = m;
        },
        inspectorTargets,
      );
      expect(openedUrls).toContain("https://www.city.kirishima.lg.jp/docs/attachment-11.pdf");

      await handleOpenOfficialLink(
        mockApp as unknown as SearchApp,
        "http://www.city.kirishima.lg.jp/docs/attachment-12.pdf",
        bid,
        null,
        (m) => {
          msg = m;
        },
        inspectorTargets,
      );
      expect(copiedStrings).toEqual(["http://www.city.kirishima.lg.jp/docs/attachment-12.pdf"]);

      copiedStrings.length = 0;
      await handleOpenOfficialLink(
        mockApp as unknown as SearchApp,
        "javascript:alert(1)",
        bid,
        null,
        (m) => {
          msg = m;
        },
        inspectorTargets,
      );
      expect(copiedStrings).toEqual([]);
      expect(msg).toContain("開くこともコピーすることもできません");
    } finally {
      Object.defineProperty(globalThis.navigator, "clipboard", {
        value: originalClipboard,
        configurable: true,
      });
    }
  });

  it("allows blank query in-app search when prefecture or category override is provided", async () => {
    let calledArgs: Record<string, unknown> = {};
    const mockApp = {
      getHostCapabilities: () => ({ serverTools: true }),
      callServerTool: vi.fn(async ({ arguments: args }) => {
        calledArgs = args;
        return {
          isError: false,
          structuredContent: {
            bids: [],
            searchCriteria: args,
          },
        };
      }),
    };

    let applied = false;
    let searching = false;
    let errorMsg = "";

    await handleInAppSearch(
      mockApp as unknown as SearchApp,
      "",
      { query: "旧キーワード", prefecture: "東京都", limit: 15 },
      () => {
        applied = true;
      },
      (v) => {
        searching = v;
      },
      (msg) => {
        errorMsg = msg;
      },
      { prefecture: "鹿児島県", category: "役務" },
    );

    expect(mockApp.callServerTool).toHaveBeenCalledTimes(1);
    expect(calledArgs.query).toBeUndefined();
    expect(calledArgs.prefecture).toBe("鹿児島県");
    expect(calledArgs.category).toBe("役務");
    expect(calledArgs.limit).toBe(15);
    expect(applied).toBe(true);
    expect(searching).toBe(false);
    expect(errorMsg).toBe("");
  });
});
