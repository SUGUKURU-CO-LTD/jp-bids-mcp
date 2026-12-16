import { getBranding } from "./branding.js";
import { VERSION } from "./version.js";

export const SEP_2127_SERVER_CARD_SCHEMA_URL =
  "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json";

export const PRIMARY_ADVERTISED_PROTOCOL_VERSIONS = ["2025-11-25", "2026-07-28"] as const;

export interface Sep2127ServerCard {
  $schema: string;
  name: string;
  version: string;
  title: string;
  description: string;
  websiteUrl: string;
  icons: Array<{
    src: string;
    mimeType: string;
    sizes: string[];
  }>;
  repository: {
    url: string;
    source: string;
  };
  remotes: Array<{
    type: "streamable-http";
    url: string;
    supportedProtocolVersions: string[];
  }>;
}

/**
 * Build a SEP-2127 static Server Card document for HTTP and .well-known discovery.
 */
export function buildSep2127ServerCard(origin?: string): Sep2127ServerCard {
  const branding = getBranding();
  const baseOrigin = (origin ?? branding.serviceUrl).replace(/\/+$/, "");
  return {
    $schema: SEP_2127_SERVER_CARD_SCHEMA_URL,
    name: "io.github.sugukurukabe/jp-bids",
    version: VERSION,
    title: branding.serviceTitle,
    description:
      "官公需入札を検索・比較・要件整理・16列CSV出力できる無料・読み取り専用MCPサーバー（7ツール＋AI Bid Workspace）。",
    websiteUrl: baseOrigin,
    icons: [
      {
        src: `${baseOrigin}/favicon.png`,
        mimeType: "image/png",
        sizes: ["128x128"],
      },
    ],
    repository: {
      url: "https://github.com/SUGUKURU-CO-LTD/jp-bids-mcp",
      source: "github",
    },
    remotes: [
      {
        type: "streamable-http",
        url: `${baseOrigin}/mcp`,
        supportedProtocolVersions: [...PRIMARY_ADVERTISED_PROTOCOL_VERSIONS],
      },
    ],
  };
}
