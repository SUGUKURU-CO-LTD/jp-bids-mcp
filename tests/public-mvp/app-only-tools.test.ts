import { isToolVisibilityAppOnly } from "@modelcontextprotocol/ext-apps/app-bridge";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KkjClient } from "../../src/api/kkj-client.js";
import { signBidRef } from "../../src/domain/bid-ref.js";
import { resetBrandingCache } from "../../src/lib/branding.js";
import { createJpBidsServer } from "../../src/mcp.js";
import { createHttpApp } from "../../src/transports/http.js";

describe("Track B: App-only helper tool & OAuth Branding Alignment", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    resetBrandingCache();
    vi.restoreAllMocks();
  });

  it("registers app_inspect_bid_bundle as read-only app-only helper and resolves signed bid_ref with 0 KKJ fetches", async () => {
    const fetchImpl = vi.fn(async () => new Response("<Results />", { status: 200 }));
    const kkjClient = new KkjClient({ fetchImpl });
    const server = createJpBidsServer({ profile: "public_mvp", kkjClient });
    const client = new Client({ name: "app-only-test", version: "1.0.0" });
    const [ct, st] = InMemoryTransport.createLinkedPair();

    await Promise.all([server.connect(st), client.connect(ct)]);

    const { tools } = await client.listTools();
    const appBundleTool = tools.find((t) => t.name === "app_inspect_bid_bundle");
    expect(appBundleTool).toBeDefined();
    expect(isToolVisibilityAppOnly(appBundleTool ?? {})).toBe(true);
    expect(appBundleTool?.annotations?.readOnlyHint).toBe(true);
    expect(appBundleTool?.annotations?.destructiveHint).toBe(false);

    const signedRef = signBidRef({
      resultId: 1,
      key: "KKJ-2026-13000-0999",
      projectName: "クラウドセキュリティ監査支援",
      organizationName: "デジタル庁",
      prefectureName: "東京都",
      category: "役務",
      procedureType: "一般競争入札",
      certification: "A",
      cftIssueDate: "2026-07-01",
      tenderSubmissionDeadline: "2026-08-20",
      externalDocumentUri: "https://example.go.jp/bids/0999.html",
      projectDescription: "クラウド環境に対するセキュリティ監査業務一式",
    });

    const result = await client.callTool({
      name: "app_inspect_bid_bundle",
      arguments: { bid_ref: signedRef },
    });

    expect(result.isError).toBeFalsy();
    expect(fetchImpl).toHaveBeenCalledTimes(0);

    const sc = result.structuredContent as
      | {
          bid?: { key?: string; projectName?: string };
          resolution?: string;
          knownRequirements?: Record<string, string>;
          documentTargets?: Array<{ label: string; uri: string }>;
          missingRequirements?: string[];
          attribution?: { dataSource?: string };
        }
      | undefined;

    expect(sc?.resolution).toBe("snapshot");
    expect(sc?.bid?.key).toBe("KKJ-2026-13000-0999");
    expect(sc?.knownRequirements?.category).toBe("役務");
    expect(sc?.documentTargets?.[0]?.uri).toBe("https://example.go.jp/bids/0999.html");
    expect((sc?.missingRequirements ?? []).length).toBeGreaterThan(0);
    expect(sc?.attribution?.dataSource).toContain("中小企業庁");

    const invalidRefResult = await client.callTool({
      name: "app_inspect_bid_bundle",
      arguments: { bid_ref: "forged.invalid.token" },
    });
    expect(invalidRefResult.isError).toBe(true);

    await client.close();
    await server.close();
  });

  it("renders getBranding() serviceName and shortName dynamically on /oauth/authorize consent screen", async () => {
    process.env.JP_BIDS_BASE_URL = "https://mcp.test";
    process.env.JP_BIDS_OAUTH_SECRET = "test-secret-with-at-least-32-bytes-long";
    process.env.JP_BIDS_BRAND_NAME = "官公需入札ワークスペース (JP Bids)";
    process.env.JP_BIDS_BRAND_SHORT_NAME = "JP Bids";
    resetBrandingCache();

    const app = createHttpApp();
    const dcr = await request(app)
      .post("/oauth/register")
      .send({
        client_name: "Test MCP Host",
        redirect_uris: ["https://claude.ai/api/mcp/auth_callback"],
      });
    expect(dcr.status).toBe(201);

    const authPage = await request(app)
      .get("/oauth/authorize")
      .query({
        response_type: "code",
        client_id: (dcr.body as { client_id: string }).client_id,
        redirect_uri: "https://claude.ai/api/mcp/auth_callback",
        state: "state-123",
        scope: "mcp:read",
        code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
        code_challenge_method: "S256",
      });

    expect(authPage.status).toBe(200);
    expect(authPage.text).toContain("Authorize — 官公需入札ワークスペース (JP Bids)");
    expect(authPage.text).toContain("<h1>官公需入札ワークスペース (JP Bids)</h1>");
    expect(authPage.text).toContain(
      "官公需入札ワークスペース (JP Bids) へのアクセスを求めています",
    );
  });
});
