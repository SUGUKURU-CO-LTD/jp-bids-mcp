import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { KkjClient, KkjSearchParams } from "../api/kkj-client.js";
import { type Bid, BidSearchResultSchema } from "../domain/bid.js";
import { signBidRef } from "../domain/bid-ref.js";
import {
  categoryCodes,
  OptionalCategorySchema,
  OptionalCertificationArraySchema,
  OptionalProcedureTypeSchema,
  OptionalStringSchema,
  procedureTypeCodes,
} from "../domain/codes.js";
import { formatKkjDateRange } from "../domain/date-range.js";
import {
  OptionalPrefectureFilterSchema,
  prefectureEntries,
  toLgCode,
} from "../domain/prefectures.js";
import { jsonText, toolError } from "../lib/tool-result.js";

const ALL_PREFECTURE_LG_CODES = prefectureEntries.map((entry) => entry.code).join(",");

export const searchBidsInputSchema = {
  query: OptionalStringSchema.describe(
    "自由記述キーワード（単一キーワード推奨。複数語はAND結合となるため、ヒットしにくい場合は「システム」「保守」「清掃」など1語に絞ってください）。少なくとも1つ以上の検索条件（query、project_name、organization_name、prefecture、category、procedure_type、certification、または日付範囲）を指定してください。",
  ),
  project_name: OptionalStringSchema.describe(
    "件名（公告タイトル）に含まれる語句で絞り込む場合に指定します。幅広く探す場合は query を使ってください。",
  ),
  prefecture: OptionalPrefectureFilterSchema.describe(
    "都道府県名（「東京都」「大阪府」「北海道」「鹿児島県」など正式名称。配列で複数指定可）。省略時は全国対象になります。",
  ),
  category: OptionalCategorySchema.describe("入札区分。物品、工事、役務 のいずれか。"),
  procedure_type: OptionalProcedureTypeSchema.describe(
    "公示種別。一般競争入札、簡易公募型競争入札、簡易公募型指名競争入札 のいずれか。",
  ),
  certification: OptionalCertificationArraySchema.describe(
    "全省庁統一資格の等級。A、B、C、D から複数指定可。",
  ),
  organization_name: OptionalStringSchema.describe(
    "発注機関名で絞り込む。例: 農林水産省、防衛省、デジタル庁。",
  ),
  issued_after: OptionalStringSchema.describe("公告日 YYYY-MM-DD 以降"),
  issued_before: OptionalStringSchema.describe("公告日 YYYY-MM-DD 以前"),
  due_after: OptionalStringSchema.describe("入札書提出期限 YYYY-MM-DD 以降"),
  due_before: OptionalStringSchema.describe("入札書提出期限 YYYY-MM-DD 以前"),
  opening_after: OptionalStringSchema.describe("開札日 YYYY-MM-DD 以降"),
  opening_before: OptionalStringSchema.describe("開札日 YYYY-MM-DD 以前"),
  period_end_after: OptionalStringSchema.describe("納入期限日 YYYY-MM-DD 以降"),
  period_end_before: OptionalStringSchema.describe("納入期限日 YYYY-MM-DD 以前"),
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
        "日本全国の官公需入札情報を検索する。query、project_name、organization_name、prefecture、category、procedure_type、certification、または日付範囲のいずれか1つ以上を指定してください。USE THIS WHEN: キーワード・件名・発注機関・都道府県・区分・資格等級・期間で入札候補を探したいとき。DO NOT USE WHEN: 既に bid_ref や Key があり1件の詳細が欲しいとき（get_bid_detail を使う）、追うべき順に採点・優先度評価したいとき（rank_bids を使う）、過去1〜30日の新着公告を一覧したいとき（list_recent_bids を使う）。Search Japanese public procurement bids by keyword, project name, organization, prefecture, category, qualification grade, or date range. Cari tender pengadaan pemerintah Jepang berdasarkan kata kunci, nama proyek, instansi, prefektur, kategori, kualifikasi, atau rentang tanggal.",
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

export const SEARCH_FILTER_PARAM_KEYS = [
  "query",
  "project_name",
  "organization_name",
  "prefecture",
  "category",
  "procedure_type",
  "certification",
  "issued_after",
  "issued_before",
  "due_after",
  "due_before",
  "opening_after",
  "opening_before",
  "period_end_after",
  "period_end_before",
] as const;

export function hasActiveSearchFilterParams(args: Record<string, unknown>): boolean {
  return SEARCH_FILTER_PARAM_KEYS.some((key) => {
    const val = args[key];
    if (val === undefined || val === null) return false;
    if (typeof val === "string") return val.trim().length > 0;
    if (Array.isArray(val)) return val.length > 0;
    return true;
  });
}

export function buildSearchBidsParams(args: SearchBidsInput): KkjSearchParams {
  const params: KkjSearchParams = {
    Count: args.limit,
  };
  const trimmedQuery = args.query?.trim();
  if (trimmedQuery) {
    params.Query = trimmedQuery;
  }
  const trimmedProjectName = args.project_name?.trim();
  if (trimmedProjectName) {
    params.Project_Name = trimmedProjectName;
  }
  const trimmedOrgName = args.organization_name?.trim();
  if (trimmedOrgName) {
    params.Organization_Name = trimmedOrgName;
  }
  if (args.prefecture && (!Array.isArray(args.prefecture) || args.prefecture.length > 0)) {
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
  const issueRange = formatKkjDateRange(
    args.issued_after?.trim() || undefined,
    args.issued_before?.trim() || undefined,
    "issued_after",
    "issued_before",
  );
  if (issueRange) {
    params.CFT_Issue_Date = issueRange;
  }
  const dueRange = formatKkjDateRange(
    args.due_after?.trim() || undefined,
    args.due_before?.trim() || undefined,
    "due_after",
    "due_before",
  );
  if (dueRange) {
    params.Tender_Submission_Deadline = dueRange;
  }
  const openingRange = formatKkjDateRange(
    args.opening_after?.trim() || undefined,
    args.opening_before?.trim() || undefined,
    "opening_after",
    "opening_before",
  );
  if (openingRange) {
    params.Opening_Tenders_Event = openingRange;
  }
  const periodEndRange = formatKkjDateRange(
    args.period_end_after?.trim() || undefined,
    args.period_end_before?.trim() || undefined,
    "period_end_after",
    "period_end_before",
  );
  if (periodEndRange) {
    params.Period_End_Time = periodEndRange;
  }

  const hasPrimaryCondition = Boolean(
    params.Query || params.Project_Name || params.Organization_Name || params.LG_Code,
  );
  const hasSecondaryFilter =
    params.Category !== undefined ||
    params.Procedure_Type !== undefined ||
    Boolean(params.Certification) ||
    Boolean(params.CFT_Issue_Date) ||
    Boolean(params.Tender_Submission_Deadline) ||
    Boolean(params.Opening_Tenders_Event) ||
    Boolean(params.Period_End_Time);

  if (!hasPrimaryCondition && hasSecondaryFilter) {
    params.LG_Code = ALL_PREFECTURE_LG_CODES;
  }

  return params;
}

function buildZeroHitsGuidance(result: z.infer<typeof BidSearchResultSchema>): string[] {
  const hints: string[] = [];
  const rawQuery =
    typeof result.query.Query === "string"
      ? result.query.Query
      : typeof result.searchCriteria?.query === "string"
        ? result.searchCriteria.query
        : "";
  if (/[\s　,、・/]/.test(rawQuery.trim())) {
    hints.push(
      "ヒント: KKJ検索は複数キーワードがAND結合になります。「システム」「保守」「AI」など最も重要な1語だけに絞って再検索してください。",
    );
  }
  if (result.query.Project_Name || result.searchCriteria?.project_name) {
    hints.push(
      "ヒント: project_name（件名一致）ではなく query（全文検索）に変えるとヒットしやすくなります。",
    );
  }
  if (hints.length === 0) {
    hints.push(
      "ヒント: 条件に一致する公告が0件でした。キーワードをより一般的な1語にするか、都道府県・区分・期間条件を広げて再検索してください。",
    );
  }
  return hints;
}

export function formatSearchSummary(result: z.infer<typeof BidSearchResultSchema>): string {
  const lines = [
    `${result.searchHits}件ヒット（取得 ${result.returnedCount}件）`,
    `出典: ${result.attribution.dataSource}`,
    `取得時刻: ${result.attribution.accessedAt}`,
    "",
  ];
  if (result.bids.length === 0) {
    lines.push(...buildZeroHitsGuidance(result), "");
  }
  for (const bid of result.bids.slice(0, 10)) {
    lines.push(
      `■ ${bid.projectName}`,
      `  機関: ${bid.organizationName ?? "不明"} | 地域: ${bid.prefectureName ?? "不明"}`,
      `  公告日: ${bid.cftIssueDate ?? "不明"} | 提出期限: ${bid.tenderSubmissionDeadline ?? "不明"} | 開札: ${bid.openingTendersEvent ?? "不明"}`,
      `  区分: ${bid.category ?? "不明"} | 種別: ${bid.procedureType ?? "不明"} | 資格: ${bid.certification ?? "不明"}`,
      `  Key: ${bid.key}`,
    );
    if (bid.externalDocumentUri) {
      lines.push(`  公式URL: ${bid.externalDocumentUri}`);
    }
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
