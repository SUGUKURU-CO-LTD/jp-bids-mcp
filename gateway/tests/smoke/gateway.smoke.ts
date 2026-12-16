// Gateway smoke test — MCP Inspector 相当の基本動作確認
// Gateway smoke test — Basic operation check equivalent to MCP Inspector
// Uji asap Gateway — Pemeriksaan operasi dasar setara MCP Inspector

import request from "supertest";
import { describe, expect, it } from "vitest";
import { createHttpApp } from "../../src/server.js";

describe("Gateway smoke test", () => {
  it("GET / returns gateway discovery summary", async () => {
    const app = createHttpApp();
    const res = await request(app).get("/");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.endpoints?.mcp).toBe("/mcp");
    expect(res.body.endpoints?.serverCard).toBe("/.well-known/mcp.json");
  });

  it("GET /health returns 200 with ok: true", async () => {
    const app = createHttpApp();
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, service: "Public MCP JP Gateway" });
  });

  it("GET /readyz returns 200 with connected_servers", async () => {
    const app = createHttpApp();
    const res = await request(app).get("/readyz");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.connected_servers)).toBe(true);
    expect(res.body.connected_servers).toContain("jp-bids");
    expect(res.body.connected_servers).toContain("jgrants");
    expect(res.body.connected_servers).toContain("agriops");
    expect(res.body.connected_servers).toContain("freee");
    expect(res.body.connected_servers).toContain("moneyforward-ca");
    expect(res.body.connected_servers).toContain("houjin-bangou");
    expect(res.body.connected_servers).toContain("real-estate-intel");
    expect(res.body.connected_servers).not.toContain("gmo-bank");
  });

  it("GET /mcp returns 405", async () => {
    const app = createHttpApp();
    const res = await request(app).get("/mcp");
    expect(res.status).toBe(405);
  });

  it("POST /mcp with initialize returns server info", async () => {
    const app = createHttpApp();
    const res = await request(app)
      .post("/mcp")
      .set("Content-Type", "application/json")
      .set("Accept", "application/json, text/event-stream")
      .set("MCP-Protocol-Version", "2025-11-25")
      .send({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-11-25",
          capabilities: {},
          clientInfo: { name: "smoke-test", version: "0.0.1" },
        },
      });
    expect(res.status).toBe(200);
    expect(res.body.result).toBeDefined();
    expect(res.body.result.serverInfo.name).toBe("Public MCP JP Gateway");
  });

  it("POST /mcp tools/list without auth returns only free gateway tools", async () => {
    const app = createHttpApp();

    const toolsRes = await request(app)
      .post("/mcp")
      .set("Content-Type", "application/json")
      .set("Accept", "application/json, text/event-stream")
      .set("MCP-Protocol-Version", "2025-11-25")
      .send({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list",
        params: {},
      });
    expect(toolsRes.status).toBe(200);
    const toolNames = (toolsRes.body.result?.tools ?? []).map((t: { name: string }) => t.name);
    expect(toolNames).toContain("get_gateway_demo");
    expect(toolNames).toContain("list_connected_servers");
    expect(toolNames).toContain("search_public_opportunities");
    expect(toolNames).toContain("suggest_next_actions");
    expect(toolNames).not.toContain("analyze_funding_fit");
    expect(toolNames).not.toContain("call_registered_mcp");
    expect(toolNames).not.toContain("get_audit_events");
  });

  it("POST /mcp tools/list with Pro auth returns all gateway tools", async () => {
    const originalKeys = process.env.GATEWAY_PRO_API_KEYS;
    process.env.GATEWAY_PRO_API_KEYS = "test-pro-key";
    const app = createHttpApp();

    const toolsRes = await request(app)
      .post("/mcp")
      .set("Content-Type", "application/json")
      .set("Accept", "application/json, text/event-stream")
      .set("MCP-Protocol-Version", "2025-11-25")
      .set("Authorization", "Bearer test-pro-key")
      .send({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list",
        params: {},
      });
    process.env.GATEWAY_PRO_API_KEYS = originalKeys;

    expect(toolsRes.status).toBe(200);
    const toolNames = (toolsRes.body.result?.tools ?? []).map((t: { name: string }) => t.name);
    expect(toolNames).toContain("get_gateway_demo");
    expect(toolNames).toContain("list_connected_servers");
    expect(toolNames).toContain("search_public_opportunities");
    expect(toolNames).toContain("analyze_funding_fit");
    expect(toolNames).toContain("call_registered_mcp");
    expect(toolNames).toContain("get_audit_events");
    expect(toolNames).toContain("issue_approval_token");
  });

  it("POST /mcp tools/list with Pro auth includes issue_approval_token", async () => {
    const originalKeys = process.env.GATEWAY_PRO_API_KEYS;
    process.env.GATEWAY_PRO_API_KEYS = "test-pro-key";
    const app = createHttpApp();

    const toolsRes = await request(app)
      .post("/mcp")
      .set("Content-Type", "application/json")
      .set("Accept", "application/json, text/event-stream")
      .set("MCP-Protocol-Version", "2025-11-25")
      .set("Authorization", "Bearer test-pro-key")
      .send({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list",
        params: {},
      });
    process.env.GATEWAY_PRO_API_KEYS = originalKeys;

    expect(toolsRes.status).toBe(200);
    const toolNames = (toolsRes.body.result?.tools ?? []).map((t: { name: string }) => t.name);
    expect(toolNames).toContain("issue_approval_token");
    expect(toolNames).not.toContain("gmo_bank_transfer");
  });

  it("GET /.well-known/mcp-server-card returns server card metadata", async () => {
    const app = createHttpApp();
    const res = await request(app).get("/.well-known/mcp-server-card");
    expect(res.status).toBe(200);
    expect(res.body.name).toBe("jp.mcp-gateway/public-mcp-jp-gateway");
    expect(res.body.title).toBe("Public MCP JP Gateway");
    expect(Array.isArray(res.body.remotes)).toBe(true);
    expect(res.body.remotes[0].transportType).toBe("streamable-http");
    expect(res.body.remotes[0].url).toContain("/mcp");
  });

  it("GET /.well-known/mcp.json returns same server card metadata", async () => {
    const app = createHttpApp();
    const res = await request(app).get("/.well-known/mcp.json");
    expect(res.status).toBe(200);
    expect(res.body.name).toBe("jp.mcp-gateway/public-mcp-jp-gateway");
  });

  it("POST /mcp get_gateway_demo returns guided monthly close flow", async () => {
    const app = createHttpApp();

    const res = await request(app)
      .post("/mcp")
      .set("Content-Type", "application/json")
      .set("Accept", "application/json, text/event-stream")
      .set("MCP-Protocol-Version", "2025-11-25")
      .send({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "get_gateway_demo",
          arguments: { scenario: "monthly_close" },
        },
      });

    expect(res.status).toBe(200);
    const text = res.body.result?.content?.[0]?.text;
    expect(text).toContain("MoneyForward Cloud Accounting");
    expect(text).toContain("search_public_opportunities");
    expect(text).toContain("issue_approval_token");
  });

  it("forwards jp-bids schema-compliant arguments (query, preferred_keywords, shortlist_limit) in search_public_opportunities and analyze_funding_fit", async () => {
    const mcpProxy = await import("../../src/proxy/mcp-proxy.js");
    const calls: Array<{
      serverId: string;
      toolName: string;
      toolArguments: Record<string, unknown>;
    }> = [];
    const spy = (await import("vitest")).vi
      .spyOn(mcpProxy, "proxyToolCall")
      .mockImplementation(async (opts) => {
        calls.push({
          serverId: opts.server.id,
          toolName: opts.toolName,
          toolArguments: opts.toolArguments,
        });
        return {
          content: [{ type: "text", text: "{}" }],
          structuredContent: {
            searchHits: 1,
            returnedCount: 1,
            rankedCount: 1,
            bids: [],
            rankedBids: [],
          },
        };
      });

    const originalKeys = process.env.GATEWAY_PRO_API_KEYS;
    process.env.GATEWAY_PRO_API_KEYS = "test-pro-key";
    try {
      const app = createHttpApp();

      // 1. search_public_opportunities without prefecture omits prefecture and maps keyword -> query
      const searchRes = await request(app)
        .post("/mcp")
        .set("Content-Type", "application/json")
        .set("Accept", "application/json, text/event-stream")
        .set("MCP-Protocol-Version", "2025-11-25")
        .send({
          jsonrpc: "2.0",
          id: 10,
          method: "tools/call",
          params: {
            name: "search_public_opportunities",
            arguments: { keyword: "クラウド", max_results_per_source: 4 },
          },
        });
      expect(searchRes.status).toBe(200);
      const jpBidsSearchCall = calls.find(
        (c) => c.serverId === "jp-bids" && c.toolName === "search_bids",
      );
      expect(jpBidsSearchCall?.toolArguments).toEqual({
        query: "クラウド",
        limit: 4,
      });

      // 2. analyze_funding_fit maps industry + focus_keywords -> query, preferred_keywords, shortlist_limit
      const fitRes = await request(app)
        .post("/mcp")
        .set("Content-Type", "application/json")
        .set("Accept", "application/json, text/event-stream")
        .set("MCP-Protocol-Version", "2025-11-25")
        .set("Authorization", "Bearer test-pro-key")
        .send({
          jsonrpc: "2.0",
          id: 11,
          method: "tools/call",
          params: {
            name: "analyze_funding_fit",
            arguments: {
              bid_keyword: "AI クラウド",
              company_profile: {
                industry: "情報通信",
                prefecture: "鹿児島県",
              },
            },
          },
        });
      expect(fitRes.status).toBe(200);
      const jpBidsRankCall = calls.find(
        (c) => c.serverId === "jp-bids" && c.toolName === "rank_bids",
      );
      expect(jpBidsRankCall?.toolArguments).toEqual({
        query: "AI クラウド",
        preferred_keywords: ["情報通信"],
        prefecture: "鹿児島県",
        shortlist_limit: 5,
      });
    } finally {
      spy.mockRestore();
      process.env.GATEWAY_PRO_API_KEYS = originalKeys;
    }
  });
});
