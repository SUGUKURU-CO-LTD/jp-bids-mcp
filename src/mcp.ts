import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { JquantsClient } from "./api/jquants-client.js";
import { KkjClient, type KkjClientOptions } from "./api/kkj-client.js";
import { registerInvestorRadarApp } from "./apps/register-investor-app.js";
import { registerSearchResultsApp } from "./apps/register-search-app.js";
import type { Tier } from "./lib/auth.js";
import { getBranding } from "./lib/branding.js";
import { assertValidProfile, resolveServerProfile, type ServerProfile } from "./lib/profile.js";
import { VERSION } from "./lib/version.js";
import { registerPrompts } from "./prompts/register-prompts.js";
import { registerResources } from "./resources/register-resources.js";
import { registerTools } from "./tools/register-tools.js";

export interface CreateJpBidsServerOptions {
  kkjClient?: KkjClient;
  kkjClientOptions?: KkjClientOptions;
  jquantsClient?: JquantsClient;
  profile?: ServerProfile;
  /**
   * @deprecated Legacy parameter. Use `profile` instead.
   */
  tier?: Tier;
}

export function createJpBidsServer(options: CreateJpBidsServerOptions = {}): McpServer {
  const profile: ServerProfile =
    options.profile ??
    (options.tier
      ? options.tier === "free"
        ? "public_mvp"
        : "full_local"
      : resolveServerProfile());

  assertValidProfile(profile);

  const branding = getBranding();
  const serverName =
    branding.serviceName === "官公需入札ワークスペース (JP Bids)"
      ? branding.serviceShortName
      : branding.serviceName;
  const server = new McpServer(
    {
      name: serverName,
      title: branding.serviceTitle,
      version: VERSION,
      description:
        "官公需入札ワークスペース (JP Bids) — 中小企業庁KKJの官公需入札公告を検索・比較・要件整理・16列CSV出力できる完全無料・読み取り専用のMCPサーバー（公開7ツール＋AI Bid Workspace）。Free, read-only MCP for Japan's KKJ public procurement notices.",
    },
    {
      capabilities: {
        tools: { listChanged: false },
        resources: { listChanged: false, subscribe: false },
        prompts: { listChanged: false },
        completions: {},
      },
      instructions:
        profile === "public_mvp"
          ? "Use JP Bids to search public Japanese government procurement notices, rank bid opportunities, extract requirements, and export shortlists. Free and read-centric. Use a single core Japanese keyword in query (KKJ AND-combines multiple words) and official prefecture names (e.g. 東京都, 大阪府, 北海道, 鹿児島県). Use search_bids_app when the user wants an interactive card/table UI workspace, carry returned bid_ref tokens forward into get_bid_detail/rank_bids/extract_bid_requirements/export_bid_shortlist without inventing identifiers, never submit bids on the user's behalf, and always show the KKJ attribution included in tool results."
          : "Use JP Bids (full local development profile) to search public Japanese government procurement notices. Use a single core Japanese keyword in query and official prefecture names (e.g. 東京都, 鹿児島県). Investor Radar tools map notices to listed-company tickers and can overlay public daily closes when a J-Quants API key is provided. Never give buy/sell advice or submit bids on the user's behalf. Always show the KKJ attribution included in tool results.",
    },
  );

  const client = options.kkjClient ?? new KkjClient(options.kkjClientOptions);

  if (profile === "public_mvp") {
    registerTools(server, client, profile);
    registerSearchResultsApp(server, client);
    registerPrompts(server, profile);
    registerResources(server, client, profile);
  } else {
    const jquants = options.jquantsClient ?? new JquantsClient();
    registerTools(server, client, profile, jquants);
    registerSearchResultsApp(server, client);
    registerInvestorRadarApp(server, client, jquants);
    registerPrompts(server, profile);
    registerResources(server, client, profile);
  }

  return server;
}

// Smithery / directory scanning sandbox server (defaults to public_mvp)
export function createSandboxServer(): McpServer {
  return createJpBidsServer({ profile: "public_mvp" });
}
