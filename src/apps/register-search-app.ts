import { readFile } from "node:fs/promises";
import {
  RESOURCE_MIME_TYPE,
  registerAppResource,
  registerAppTool,
} from "@modelcontextprotocol/ext-apps/server";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { KkjClient } from "../api/kkj-client.js";
import { AttributionSchema, createAttribution } from "../domain/attribution.js";
import { BidRequirementExtractionSchema, BidSchema, BidSearchResultSchema } from "../domain/bid.js";
import { signBidRef } from "../domain/bid-ref.js";
import { extractBidRequirements, formatKnownRequirementLabel } from "../domain/bid-requirements.js";
import { resolveBid } from "../domain/bid-resolver.js";
import { OptionalStringSchema } from "../domain/codes.js";
import { toolError } from "../lib/tool-result.js";
import {
  buildSearchBidsParams,
  capSearchResult,
  formatSearchSummary,
  searchBidsInputSchema,
} from "../tools/search-bids.js";

const SEARCH_RESULTS_APP_URI = "ui://jp-bids/search-results.html";

export function registerSearchResultsApp(server: McpServer, client: KkjClient): void {
  registerAppTool(
    server,
    "search_bids_app",
    {
      title: "AI Bid Workspace",
      description:
        "日本全国の官公需入札情報を検索し、MCP Apps対応クライアントでは官公需入札ワークスペース（AI Bid Workspace）として検索結果を表示する。query、project_name、organization_name、prefecture、category、procedure_type、certification、または日付範囲のいずれか1つ以上を指定してください。USE THIS WHEN: 対応クライアントで入札検索結果をカード/ワークスペースUIとして確認・選択・CSV出力したいとき。DO NOT USE WHEN: テキストと structuredContent だけで十分なとき（search_bids を使う）。非対応クライアントでも通常のテキスト要約と structuredContent を返す。Search Japanese public tenders and render the interactive MCP Apps workspace UI (or return text + structuredContent fallback). Cari tender pengadaan pemerintah Jepang dan tampilkan ruang kerja UI interaktif MCP Apps.",
      inputSchema: searchBidsInputSchema,
      outputSchema: BidSearchResultSchema.shape,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
      _meta: {
        ui: {
          resourceUri: SEARCH_RESULTS_APP_URI,
        },
      },
    },
    async (args) => {
      try {
        const raw = await client.search(buildSearchBidsParams(args));
        const bidsWithRef = raw.bids.map((bid) => ({
          ...bid,
          bidRef:
            bid.bidRef ??
            signBidRef(bid, {
              fetchedAt: (bid as { fetchedAt?: string }).fetchedAt ?? raw.attribution?.accessedAt,
            }),
        }));
        const result = capSearchResult({
          ...raw,
          bids: bidsWithRef,
          searchCriteria: args as Record<string, unknown>,
        });
        return {
          content: [{ type: "text" as const, text: formatSearchSummary(result) }],
          structuredContent: result,
        };
      } catch (error) {
        return toolError(
          error,
          "官公需入札検索テーブルで一時的なエラーが発生しました。条件を絞って再実行してください。",
        );
      }
    },
  );

  registerAppTool(
    server,
    "app_inspect_bid_bundle",
    {
      title: "アプリ内入札詳細・要件一括取得",
      description:
        "MCP Apps UI（官公需入札ワークスペース）専用の読み取り専用ヘルパー。1回の呼び出しで bid_ref または bid_key から詳細・参加要件チェックリスト・不足項目を返す（PDF本文は取得・保存しない）。DO NOT USE FROM CHAT: UI内部専用ヘルパーです。会話からは get_bid_detail と extract_bid_requirements を使用してください。App-only read-only helper returning bid detail and metadata requirement checklist in one RPC (do not call from chat; use get_bid_detail and extract_bid_requirements instead). Alat khusus UI (read-only) untuk detail tender dan daftar persyaratan metadata dalam satu panggilan.",
      inputSchema: {
        bid_ref: OptionalStringSchema.describe(
          "search_bids_app / rank_bids が返した署名付き bid_ref トークン（優先）",
        ),
        bid_key: OptionalStringSchema.describe("search_bids_app が返した入札 Key"),
      },
      outputSchema: {
        bid: BidSchema,
        resolution: z.enum(["snapshot", "cache", "fulltext_exact", "upstream"]),
        fetchedAt: z.string().optional(),
        knownRequirements: BidRequirementExtractionSchema.shape.knownRequirements,
        documentTargets: BidRequirementExtractionSchema.shape.documentTargets,
        missingRequirements: BidRequirementExtractionSchema.shape.missingRequirements,
        extractionWarnings: BidRequirementExtractionSchema.shape.extractionWarnings,
        attribution: AttributionSchema,
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
      _meta: {
        ui: {
          resourceUri: SEARCH_RESULTS_APP_URI,
          visibility: ["app"],
        },
      },
    },
    async (args) => {
      try {
        const resolved = await resolveBid({
          client,
          bid_ref: args.bid_ref,
          bid_key: args.bid_key,
        });
        const extraction = extractBidRequirements(resolved.bid, createAttribution());
        const bundle = {
          bid: resolved.bid,
          resolution: resolved.resolution,
          ...(resolved.fetchedAt ? { fetchedAt: resolved.fetchedAt } : {}),
          knownRequirements: extraction.knownRequirements,
          documentTargets: extraction.documentTargets,
          missingRequirements: extraction.missingRequirements,
          extractionWarnings: extraction.extractionWarnings,
          attribution: extraction.attribution,
        };
        return {
          content: [
            {
              type: "text" as const,
              text: [
                `■ ${resolved.bid.projectName}`,
                `機関: ${resolved.bid.organizationName ?? "不明"} | 地域: ${resolved.bid.prefectureName ?? "不明"}`,
                `提出期限: ${resolved.bid.tenderSubmissionDeadline ?? "不明"} | Key: ${resolved.bid.key}`,
                ...(resolved.bid.externalDocumentUri
                  ? [`公式公告URL: ${resolved.bid.externalDocumentUri}`]
                  : []),
                `既知の要件: ${
                  Object.entries(extraction.knownRequirements)
                    .map(([k, v]) => `${formatKnownRequirementLabel(k)}=${v}`)
                    .join(", ") || "なし"
                }`,
                `要確認 (${extraction.missingRequirements.length}件): ${extraction.missingRequirements.join(" / ") || "なし"}`,
                `取得方式: ${resolved.resolution} | 出典: ${extraction.attribution.dataSource}`,
              ].join("\n"),
            },
          ],
          structuredContent: bundle,
        };
      } catch (error) {
        return toolError(error, "アプリ内詳細・要件の一括取得でエラーが発生しました。");
      }
    },
  );

  registerAppResource(
    server,
    "JP Bids Search Results App",
    SEARCH_RESULTS_APP_URI,
    {
      title: "官公需入札ワークスペース (JP Bids)",
      description:
        "官公需入札ワークスペース (JP Bids) — 検索・比較・公式リンク確認・16列CSV出力を行う対話型 MCP Apps UI。Interactive MCP Apps workspace for Japanese public procurement notices.",
      _meta: {
        ui: {
          csp: {
            connectDomains: [],
            resourceDomains: [],
          },
          // CSV/ICS/Markdownをダウンロード不可の場合にクリップボードへコピーするために必要
          // Required so CSV/ICS/Markdown can fall back to clipboard copy when downloadFile is unsupported
          // Diperlukan agar CSV/ICS/Markdown bisa disalin ke clipboard saat downloadFile tidak didukung
          permissions: {
            clipboardWrite: {},
          },
        },
      },
    },
    async () => ({
      contents: [
        {
          uri: SEARCH_RESULTS_APP_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: await readSearchResultsAppHtml(),
          _meta: {
            ui: {
              csp: {
                connectDomains: [],
                resourceDomains: [],
              },
              permissions: {
                clipboardWrite: {},
              },
            },
          },
        },
      ],
    }),
  );
}

async function readSearchResultsAppHtml(): Promise<string> {
  const candidateUrls = [
    new URL("./search-results.html", import.meta.url),
    new URL("../../dist/apps/search-results.html", import.meta.url),
  ];
  for (const url of candidateUrls) {
    try {
      return await readFile(url, "utf8");
    } catch (error) {
      if (!isFileNotFound(error)) {
        throw error;
      }
    }
  }
  throw new Error("MCP Apps HTML is missing. Run npm run build:ui before reading the UI resource.");
}

function isFileNotFound(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "ENOENT"
  );
}
