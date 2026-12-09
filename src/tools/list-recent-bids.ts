import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { KkjClient, KkjSearchParams } from "../api/kkj-client.js";
import { BidSearchResultSchema } from "../domain/bid.js";
import { signBidRef } from "../domain/bid-ref.js";
import { categoryCodes, OptionalCategorySchema } from "../domain/codes.js";
import { daysAgoDateJst, formatKkjDateRange, todayDateJst } from "../domain/date-range.js";
import {
  OptionalPrefectureFilterSchema,
  prefectureEntries,
  toLgCode,
} from "../domain/prefectures.js";
import { toolError } from "../lib/tool-result.js";
import { capSearchResult, formatSearchSummary } from "./search-bids.js";

const inputSchema = {
  prefecture: OptionalPrefectureFilterSchema.describe(
    "都道府県名（「東京都」「大阪府」「北海道」「鹿児島県」など正式名称。配列で複数指定可）。省略時は全国対象になります。",
  ),
  category: OptionalCategorySchema.describe("入札区分。物品、工事、役務 のいずれか。"),
  days: z
    .number()
    .int()
    .min(1)
    .max(30)
    .default(7)
    .describe("過去何日分の公告を取得するか。デフォルト7日。"),
  limit: z.number().int().min(1).max(1000).default(50).describe("取得件数の上限。デフォルト50。"),
};

export function registerListRecentBids(server: McpServer, client: KkjClient): void {
  server.registerTool(
    "list_recent_bids",
    {
      title: "直近の官公需入札一覧",
      description:
        "過去1〜30日間に公告された新着官公需入札を一覧する。USE THIS WHEN: 今週・直近の新着公告を公告日で一覧したいとき、毎朝の営業チェックや都道府県別の新着確認をしたいとき。DO NOT USE WHEN: 古い公告やキーワード・発注機関・資格等級による条件検索が必要なとき（search_bids を使う）。List recently published bid notices from the past 1–30 days for daily morning sales checks. Daftar pengumuman tender baru dalam 1–30 hari terakhir untuk cek pagi harian.",
      inputSchema,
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
        const since = daysAgoDateJst(args.days);
        const until = todayDateJst();
        const params: KkjSearchParams = {
          Count: args.limit,
        };
        const issueRange = formatKkjDateRange(since, until);
        if (issueRange) {
          params.CFT_Issue_Date = issueRange;
        }
        if (args.prefecture && (!Array.isArray(args.prefecture) || args.prefecture.length > 0)) {
          params.LG_Code = toLgCode(args.prefecture);
        } else {
          params.LG_Code = prefectureEntries.map((entry) => entry.code).join(",");
        }
        if (args.category) {
          params.Category = categoryCodes[args.category];
        }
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
        });
        return {
          content: [
            {
              type: "text" as const,
              text: [
                `${since} から ${until} までの新着入札: ${result.searchHits}件（取得 ${capped.returnedCount}件）`,
                "",
                formatSearchSummary(capped),
              ].join("\n"),
            },
          ],
          structuredContent: capped,
        };
      } catch (error) {
        return toolError(error, "直近入札一覧の取得で一時的なエラーが発生しました。");
      }
    },
  );
}
