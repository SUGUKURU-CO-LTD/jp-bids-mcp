import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { KkjClient, KkjSearchParams } from "../api/kkj-client.js";
import { type Bid, BidSearchResultSchema } from "../domain/bid.js";
import { signBidRef } from "../domain/bid-ref.js";
import {
  CategorySchema,
  CertificationSchema,
  categoryCodes,
  ProcedureTypeSchema,
  procedureTypeCodes,
} from "../domain/codes.js";
import { formatKkjDateRange } from "../domain/date-range.js";
import { PrefectureNameSchema, toLgCode } from "../domain/prefectures.js";
import { jsonText, toolError } from "../lib/tool-result.js";

export const searchBidsInputSchema = {
  query: z
    .string()
    .min(1)
    .optional()
    .describe(
      "自由記述キーワード。複数キーワードはAND結合で検索されます。query、project_name、organization_name、prefectureのいずれか1つ以上が必要です。categoryやcertificationのみでは検索できません。",
    ),
  project_name: z
    .string()
    .min(1)
    .optional()
    .describe(
      "件名で絞り込む場合に指定します。query、project_name、organization_name、prefectureのいずれか1つ以上が必要です。categoryやcertificationのみでは検索できません。",
    ),
  prefecture: z
    .union([PrefectureNameSchema, z.array(PrefectureNameSchema)])
    .optional()
    .describe(
      "都道府県名で絞り込む。配列で複数指定可。例: 鹿児島県、東京都。query、project_name、organization_name、prefectureのいずれか1つ以上が必要です。categoryやcertificationのみでは検索できません。",
    ),
  category: CategorySchema.optional().describe("入札区分。物品、役務、工事、その他。"),
  procedure_type: ProcedureTypeSchema.optional().describe(
    "公示種別。一般競争入札、指名競争入札、随意契約など。",
  ),
  certification: z
    .array(CertificationSchema)
    .optional()
    .describe("全省庁統一資格の等級。A、B、C、D から複数指定可。"),
  organization_name: z
    .string()
    .min(1)
    .optional()
    .describe(
      "発注機関名で絞り込む。例: 農林水産省、防衛省。query、project_name、organization_name、prefectureのいずれか1つ以上が必要です。categoryやcertificationのみでは検索できません。",
    ),
  issued_after: z.string().optional().describe("公告日 YYYY-MM-DD 以降"),
  issued_before: z.string().optional().describe("公告日 YYYY-MM-DD 以前"),
  due_after: z.string().optional().describe("入札書提出期限 YYYY-MM-DD 以降"),
  due_before: z.string().optional().describe("入札書提出期限 YYYY-MM-DD 以前"),
  opening_after: z.string().optional().describe("開札日 YYYY-MM-DD 以降"),
  opening_before: z.string().optional().describe("開札日 YYYY-MM-DD 以前"),
  period_end_after: z.string().optional().describe("納入期限日 YYYY-MM-DD 以降"),
  period_end_before: z.string().optional().describe("納入期限日 YYYY-MM-DD 以前"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .default(20)
    .describe("取得件数の上限。デフォルト20、最大1000。"),
};
const SearchBidsInputObject = z.object(searchBidsInputSchema);
export type SearchBidsInput = z.infer<typeof SearchBidsInputObject>;

export function registerSearchBids(server: McpServer, client: KkjClient): void {
  server.registerTool(
    "search_bids",
    {
      title: "官公需入札検索",
      description:
        "日本全国の官公需入札情報を検索する。query、project_name、organization_name、prefectureのいずれか1つ以上が必要です。categoryやcertificationのみでは検索できません。USE THIS WHEN: キーワード・件名・発注機関・都道府県・期間で入札候補を探したいとき。DO NOT USE WHEN: 既に Key があり1件の詳細が欲しいとき（get_bid_detail を使う）、追うべき順に並べたいとき（rank_bids を使う）、過去1〜30日の新着公告を一覧したいとき（list_recent_bids を使う）。Search Japanese public procurement bids by keyword, project name, organization, prefecture, or date range. Requires at least one of query, project_name, organization_name, or prefecture. Cari tender pengadaan pemerintah Jepang berdasarkan kata kunci, nama proyek, instansi, prefektur, atau rentang tanggal. Wajib mengisi minimal satu: query, project_name, organization_name, atau prefecture.",
      inputSchema: searchBidsInputSchema,
      outputSchema: BidSearchResultSchema.shape,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      try {
        const params = buildSearchBidsParams(args);
        const result = await client.search(params);
        const bidsWithRef = result.bids.map((bid) => ({
          ...bid,
          bidRef:
            bid.bidRef ??
            signBidRef(bid, {
              fetchedAt:
                (bid as { fetchedAt?: string }).fetchedAt ?? result.attribution?.accessedAt,
            }),
        }));
        const capped = capSearchResult({
          ...result,
          bids: bidsWithRef,
          searchCriteria: args as Record<string, unknown>,
        });
        return {
          content: [{ type: "text" as const, text: formatSearchSummary(capped) }],
          structuredContent: capped,
        };
      } catch (error) {
        return toolError(
          error,
          "官公需入札検索で一時的なエラーが発生しました。条件を絞って再実行してください。",
        );
      }
    },
  );
}

export function buildSearchBidsParams(args: SearchBidsInput): KkjSearchParams {
  const params: KkjSearchParams = {
    Count: args.limit,
  };
  if (args.query) {
    params.Query = args.query;
  }
  if (args.project_name) {
    params.Project_Name = args.project_name;
  }
  if (args.organization_name) {
    params.Organization_Name = args.organization_name;
  }
  if (args.prefecture) {
    params.LG_Code = toLgCode(args.prefecture);
  }
  if (args.category) {
    params.Category = categoryCodes[args.category];
  }
  if (args.procedure_type) {
    params.Procedure_Type = procedureTypeCodes[args.procedure_type];
  }
  if (args.certification && args.certification.length > 0) {
    params.Certification = args.certification.join(",");
  }
  const issueRange = formatKkjDateRange(args.issued_after, args.issued_before);
  if (issueRange) {
    params.CFT_Issue_Date = issueRange;
  }
  const dueRange = formatKkjDateRange(args.due_after, args.due_before);
  if (dueRange) {
    params.Tender_Submission_Deadline = dueRange;
  }
  const openingRange = formatKkjDateRange(args.opening_after, args.opening_before);
  if (openingRange) {
    params.Opening_Tenders_Event = openingRange;
  }
  const periodEndRange = formatKkjDateRange(args.period_end_after, args.period_end_before);
  if (periodEndRange) {
    params.Period_End_Time = periodEndRange;
  }
  return params;
}

export function formatSearchSummary(result: z.infer<typeof BidSearchResultSchema>): string {
  const lines = [
    `${result.searchHits}件ヒット（取得 ${result.returnedCount}件）`,
    `出典: ${result.attribution.dataSource}`,
    `取得時刻: ${result.attribution.accessedAt}`,
    "",
  ];
  for (const bid of result.bids.slice(0, 10)) {
    lines.push(
      `■ ${bid.projectName}`,
      `  機関: ${bid.organizationName ?? "不明"} | 地域: ${bid.prefectureName ?? "不明"}`,
      `  公告日: ${bid.cftIssueDate ?? "不明"} | 提出期限: ${bid.tenderSubmissionDeadline ?? "不明"} | 開札: ${bid.openingTendersEvent ?? "不明"}`,
      `  区分: ${bid.category ?? "不明"} | 種別: ${bid.procedureType ?? "不明"} | 資格: ${bid.certification ?? "不明"}`,
      `  Key: ${bid.key}`,
    );
    if (bid.bidRef) {
      lines.push(`  bid_ref: ${bid.bidRef}`);
    }
    lines.push("");
  }
  if (result.bids.length > 10) {
    lines.push(`他 ${result.bids.length - 10}件は structuredContent を参照してください。`);
  }
  if (result.pagination?.has_more) {
    lines.push(
      "さらに結果があります。KKJ API は cursor 非対応のため、limit を増やすか、都道府県・期間・発注機関で条件を絞ってください。",
    );
  }
  lines.push(jsonText({ attribution: result.attribution }));
  return lines.join("\n");
}

// structuredContentが大きくなりすぎないよう100件でキャップし、一覧では長文のprojectDescriptionを要約長に切り詰める
// Cap structuredContent at 100 bids and truncate long projectDescription in list responses (full text remains in get_bid_detail)
// Batasi structuredContent pada 100 tender dan ringkas projectDescription panjang pada respons daftar
const STRUCTURED_CONTENT_BID_CAP = 100;
export const LIST_PROJECT_DESCRIPTION_MAX_CHARS = 400;
const PROJECT_DESCRIPTION_TRUNCATION_SUFFIX = "…（省略: 全文は get_bid_detail で確認できます）";

function truncateListBidDescription(bid: Bid): Bid {
  const desc = bid.projectDescription;
  if (!desc || desc.length <= LIST_PROJECT_DESCRIPTION_MAX_CHARS) {
    return bid;
  }
  return {
    ...bid,
    projectDescription: `${desc.slice(0, LIST_PROJECT_DESCRIPTION_MAX_CHARS)}${PROJECT_DESCRIPTION_TRUNCATION_SUFFIX}`,
  };
}

export function capSearchResult(
  result: z.infer<typeof BidSearchResultSchema>,
): z.infer<typeof BidSearchResultSchema> {
  const cappedBids = result.bids
    .slice(0, STRUCTURED_CONTENT_BID_CAP)
    .map(truncateListBidDescription);
  if (result.bids.length <= STRUCTURED_CONTENT_BID_CAP) {
    return addPaginationMetadata({
      ...result,
      bids: cappedBids,
    });
  }
  return addPaginationMetadata({
    ...result,
    bids: cappedBids,
    returnedCount: STRUCTURED_CONTENT_BID_CAP,
    query: {
      ...result.query,
      _truncatedAt: STRUCTURED_CONTENT_BID_CAP,
      _totalReturned: result.bids.length,
    },
  });
}

function addPaginationMetadata(
  result: z.infer<typeof BidSearchResultSchema>,
): z.infer<typeof BidSearchResultSchema> {
  const hasMore = result.searchHits > result.returnedCount;
  return {
    ...result,
    pagination: {
      has_more: hasMore,
      next_cursor: null,
      total_count: result.searchHits,
    },
  };
}
