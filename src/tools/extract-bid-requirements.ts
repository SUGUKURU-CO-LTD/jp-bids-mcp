import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { KkjClient } from "../api/kkj-client.js";
import { createAttribution } from "../domain/attribution.js";
import { BidRequirementExtractionSchema } from "../domain/bid.js";
import { extractBidRequirements, formatKnownRequirementLabel } from "../domain/bid-requirements.js";
import { resolveBid } from "../domain/bid-resolver.js";
import { nullToUndefined, OptionalStringSchema } from "../domain/codes.js";
import type { ServerProfile } from "../lib/profile.js";
import { toolError } from "../lib/tool-result.js";
import { enrichWithDocumentExtraction } from "./document-extraction.js";

const inputSchema = {
  bid_ref: OptionalStringSchema.describe(
    "search_bids、rank_bids、またはlist_recent_bidsが返したbid_refトークン（優先）",
  ),
  bid_key: OptionalStringSchema.describe(
    "search_bids、rank_bids、またはlist_recent_bidsが返したKeyフィールド",
  ),
  fetch_documents: z
    .boolean()
    .default(false)
    .describe(
      "既定値はfalse。falseではメタデータから要件・期限・確認資料を整理し、資料本文は未確認として扱います。ユーザーが公式原本や添付資料の直接確認を明示的に求めた場合のみtrueを指定します。trueでも環境の文書取得設定により取得できない場合があります。",
    ),
  target_uris: nullToUndefined(z.array(z.string().url()).max(3)).describe(
    "抽出対象URL。省略時は検索結果の公式公告ページ・添付資料URLから最大3件を使う。",
  ),
};

export function registerExtractBidRequirements(
  server: McpServer,
  client: KkjClient,
  profile: ServerProfile = "public_mvp",
): void {
  server.registerTool(
    "extract_bid_requirements",
    {
      title: "入札要件抽出MVP",
      description:
        "1件の入札の参加条件・期限・確認すべきPDFを構造化する。PDFは保存しない。USE THIS WHEN: bid_ref または Key がある案件の参加条件、提出期限、確認対象資料をレビュー用に整理したいとき。DO NOT USE WHEN: 入札検索だけで十分なとき、または公式PDFの最終解釈を人間レビューなしで確定したいとき。Extract bid requirements, deadlines, and PDF checklist from metadata and attachments without storing files. Ekstrak persyaratan tender, tenggat waktu, dan daftar PDF tanpa menyimpan berkas.",
      inputSchema,
      outputSchema: BidRequirementExtractionSchema.shape,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async (args) => {
      try {
        const resolved = await resolveBid({
          client,
          bid_ref: args.bid_ref,
          bid_key: args.bid_key,
        });
        const baseExtraction = extractBidRequirements(resolved.bid, createAttribution());
        const extracted = args.fetch_documents
          ? await enrichWithDocumentExtraction(
              server,
              baseExtraction,
              args.target_uris,
              undefined,
              profile,
            )
          : baseExtraction;
        return {
          content: [{ type: "text" as const, text: formatRequirementText(extracted) }],
          structuredContent: extracted,
        };
      } catch (error) {
        return toolError(
          error,
          "入札要件抽出で一時的なエラーが発生しました。rank_bids または search_bids で取得した最新のbid_refまたはKeyを指定してください。",
        );
      }
    },
  );
}

function formatRequirementText(extracted: z.infer<typeof BidRequirementExtractionSchema>): string {
  return [
    `■ ${extracted.bid.projectName}`,
    `機関: ${extracted.bid.organizationName ?? "不明"} | 地域: ${extracted.bid.prefectureName ?? "不明"}`,
    `提出期限: ${extracted.bid.tenderSubmissionDeadline ?? "不明"} | 開札: ${extracted.bid.openingTendersEvent ?? "不明"}`,
    `Key: ${extracted.bid.key}`,
    ...(extracted.bid.externalDocumentUri
      ? [`公式公告URL: ${extracted.bid.externalDocumentUri}`]
      : []),
    "",
    "既知の要件:",
    ...Object.entries(extracted.knownRequirements).map(
      ([key, value]) => `- ${formatKnownRequirementLabel(key)}: ${value}`,
    ),
    "",
    "確認すべき資料:",
    ...(extracted.documentTargets.length > 0
      ? extracted.documentTargets.map((target) => `- ${target.label}: ${target.uri}`)
      : ["- 公式公告ページまたは添付資料URLが検索結果にありません"]),
    "",
    "不足・要確認:",
    ...extracted.missingRequirements.map((item) => `- ${item}`),
    "",
    "AI抽出結果:",
    ...(extracted.extractedRequirements
      ? [
          `- 参加資格: ${toInlineList(extracted.extractedRequirements.eligibility)}`,
          `- 提出書類: ${toInlineList(extracted.extractedRequirements.requiredDocuments)}`,
          `- 質問期限: ${extracted.extractedRequirements.questionDeadline ?? "要確認"}`,
          `- 入札書提出期限: ${extracted.extractedRequirements.tenderSubmissionDeadline ?? "要確認"}`,
          `- 開札日時: ${extracted.extractedRequirements.openingDate ?? "要確認"}`,
          `- 説明会: ${extracted.extractedRequirements.briefingDate ?? "要確認"}`,
          `- 連絡先: ${extracted.extractedRequirements.contactPoint ?? "要確認"}`,
          `- 失格条件: ${toInlineList(extracted.extractedRequirements.disqualification)}`,
        ]
      : ["- 未実行または抽出不可"]),
    "",
    "抽出警告:",
    ...(extracted.extractionWarnings.length > 0
      ? extracted.extractionWarnings.map((warning) => `- ${warning}`)
      : ["- なし"]),
    "",
    `出典: ${extracted.attribution.dataSource}`,
  ].join("\n");
}

function toInlineList(values: string[]): string {
  return values.length > 0 ? values.join(" / ") : "要確認";
}
