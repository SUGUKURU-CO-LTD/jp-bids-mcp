import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import type { Firestore } from "@google-cloud/firestore";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import express from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { KkjClient } from "../src/api/kkj-client.js";
import { formatKnownRequirementLabel } from "../src/domain/bid-requirements.js";
import { parseExportBidsConfig } from "../src/jobs/export-bids.js";
import { resetBrandingCache } from "../src/lib/branding.js";
import { createJpBidsServer } from "../src/mcp.js";
import { signJwt } from "../src/oauth/jwt.js";
import { createOAuthRouterWithStore } from "../src/oauth/router.js";
import {
  FirestoreOAuthStore,
  MemoryOAuthStore,
  type OAuthClientRecord,
} from "../src/oauth/store.js";
import { createHttpApp } from "../src/transports/http.js";

const BASE_URL = "https://mcp.test";
const TEST_SECRET = "test-oauth-secret-with-at-least-32-bytes";

function challengeFor(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

function firstText(result: Awaited<ReturnType<Client["callTool"]>>): string {
  if (!Array.isArray(result.content)) return "";
  const block = result.content.find(
    (item): item is { type: "text"; text: string } =>
      typeof item === "object" &&
      item !== null &&
      "type" in item &&
      item.type === "text" &&
      "text" in item &&
      typeof item.text === "string",
  );
  return block?.text ?? "";
}

describe("UX, OAuth, Protocol & Directory Review Hardening", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      JP_BIDS_BASE_URL: BASE_URL,
      JP_BIDS_OAUTH_SECRET: TEST_SECRET,
      JP_BIDS_OAUTH_STORE: "memory",
      JP_BIDS_PRO_API_KEYS: "jp-bids.test.key",
      JP_BIDS_OAUTH_RATE_LIMIT_MAX: "200",
      JP_BIDS_PROFILE: "public_mvp",
      JP_BIDS_DOCUMENT_EXTRACTION: "off",
    };
  });

  afterEach(() => {
    process.env = originalEnv;
    resetBrandingCache();
  });

  it("allows same-origin OAuth consent and cross-origin discovery/PKCE under ALLOWED_ORIGINS", async () => {
    process.env.ALLOWED_ORIGINS = "https://claude.ai";
    const app = createHttpApp();

    // 1. Cross-origin OAuth discovery from ChatGPT Web
    const prm = await request(app)
      .get("/.well-known/oauth-protected-resource/mcp")
      .set("Origin", "https://chatgpt.com")
      .expect(200);
    expect(prm.headers["access-control-allow-origin"]).toBe("https://chatgpt.com");

    const asm = await request(app)
      .get("/.well-known/oauth-authorization-server")
      .set("Origin", "https://platform.openai.com")
      .expect(200);
    expect(asm.headers["access-control-allow-origin"]).toBe("https://platform.openai.com");

    // 2. Cross-origin DCR from ChatGPT / OpenAI Platform
    const reg = await request(app)
      .post("/oauth/register")
      .set("Origin", "https://chatgpt.com")
      .send({
        client_name: "ChatGPT Connector",
        redirect_uris: ["https://chatgpt.com/connector_platform_oauth_redirect"],
      })
      .expect(201);
    const clientId = (reg.body as { client_id: string }).client_id;

    // 3. Cross-site CSRF attempt on POST /oauth/authorize from untrusted origin must fail with 403
    const verifier = "browser-consent-pkce-verifier-1234567890";
    await request(app)
      .post("/oauth/authorize")
      .set("Origin", "https://evil.attacker.example")
      .type("form")
      .send({
        action: "allow",
        client_id: clientId,
        redirect_uri: "https://chatgpt.com/connector_platform_oauth_redirect",
        state: "csrf-test",
        scope: "mcp:read",
        code_challenge: challengeFor(verifier),
        code_challenge_method: "S256",
        resource: `${BASE_URL}/mcp`,
      })
      .expect(403);

    // 4. Same-origin browser form POST /oauth/authorize (Origin === JP_BIDS_BASE_URL) succeeds with 302
    const authRes = await request(app)
      .post("/oauth/authorize")
      .set("Origin", BASE_URL)
      .type("form")
      .send({
        action: "allow",
        client_id: clientId,
        redirect_uri: "https://chatgpt.com/connector_platform_oauth_redirect",
        state: "ok-state",
        scope: "mcp:read offline_access",
        code_challenge: challengeFor(verifier),
        code_challenge_method: "S256",
        resource: `${BASE_URL}/mcp/`,
      })
      .expect(302);

    const code = new URL(authRes.headers.location ?? "").searchParams.get("code") ?? "";
    expect(code.length).toBeGreaterThan(10);

    // 5. Cross-origin PKCE token exchange with HTTP Basic client_id succeeds
    const basicCreds = Buffer.from(`${clientId}:`, "utf8").toString("base64");
    const tokenRes = await request(app)
      .post("/oauth/token")
      .set("Origin", "https://chatgpt.com")
      .set("Authorization", `Basic ${basicCreds}`)
      .type("form")
      .send({
        grant_type: "authorization_code",
        code,
        code_verifier: verifier,
        redirect_uri: "https://chatgpt.com/connector_platform_oauth_redirect",
        resource: BASE_URL,
      })
      .expect(200);

    const accessToken = (tokenRes.body as { access_token: string; scope: string }).access_token;
    expect((tokenRes.body as { scope: string }).scope).toBe("mcp:read");

    // 6. Browser cross-origin 401 on /mcp exposes WWW-Authenticate & MCP-Protocol-Version via CORS
    const corsChallenge = await request(app)
      .post("/mcp")
      .set("Origin", "https://claude.ai")
      .send({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} })
      .expect(401);
    expect(corsChallenge.headers["access-control-allow-origin"]).toBe("https://claude.ai");
    expect(corsChallenge.headers["access-control-expose-headers"]).toContain("WWW-Authenticate");
    expect(corsChallenge.headers["access-control-expose-headers"]).toContain(
      "MCP-Protocol-Version",
    );

    // 7. Untrusted browser Origin on POST /mcp is still blocked with 403
    await request(app)
      .post("/mcp")
      .set("Origin", "https://evil.attacker.example")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} })
      .expect(403);

    // 8. Same-origin POST /oauth/authorize still works when JP_BIDS_BASE_URL is unset
    delete process.env.JP_BIDS_BASE_URL;
    const dynamicApp = createHttpApp();
    const dynReg = await request(dynamicApp)
      .post("/oauth/register")
      .set("Host", "localhost:8080")
      .send({
        client_name: "Staging Client",
        redirect_uris: ["https://claude.ai/api/mcp/auth_callback"],
      })
      .expect(201);
    const dynClientId = (dynReg.body as { client_id: string }).client_id;
    await request(dynamicApp)
      .post("/oauth/authorize")
      .set("Host", "localhost:8080")
      .set("Origin", "http://localhost:8080")
      .type("form")
      .send({
        action: "allow",
        client_id: dynClientId,
        redirect_uri: "https://claude.ai/api/mcp/auth_callback",
        state: "dyn-state",
        scope: "mcp:read",
        code_challenge: challengeFor(verifier),
        code_challenge_method: "S256",
      })
      .expect(302);
  });

  it("accepts negotiated legacy MCP versions and JSON-only Accept headers on POST /mcp", async () => {
    const app = createHttpApp();
    const token = signJwt(
      {
        sub: "proto-user",
        iss: BASE_URL,
        aud: `${BASE_URL}/mcp`,
        scope: "mcp:read",
        type: "access_token",
      },
      TEST_SECRET,
      300,
    );

    for (const version of ["2025-06-18", "2025-03-26", "2024-11-05"]) {
      const initRes = await request(app)
        .post("/mcp")
        .set("Authorization", `Bearer ${token}`)
        .set("Accept", "application/json")
        .send({
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: {
            protocolVersion: version,
            capabilities: {},
            clientInfo: { name: "compat-client", version: "1.0.0" },
          },
        })
        .expect(200);
      const initBody = initRes.body as { result?: { protocolVersion?: string } };
      expect(initBody.result?.protocolVersion).toBe(version);

      const listRes = await request(app)
        .post("/mcp")
        .set("Authorization", `Bearer ${token}`)
        .set("MCP-Protocol-Version", version)
        .set("Accept", "application/json")
        .send({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} })
        .expect(200);
      expect(
        Array.isArray((listRes.body as { result?: { tools?: unknown[] } }).result?.tools),
      ).toBe(true);
    }

    // Accept with quality parameter (application/json;q=0.9) succeeds
    await request(app)
      .post("/mcp")
      .set("Authorization", `Bearer ${token}`)
      .set("Accept", "application/json;q=0.9, text/plain;q=0.1")
      .send({ jsonrpc: "2.0", id: 3, method: "tools/list", params: {} })
      .expect(200);

    // Explicitly incompatible Accept headers (text/html, q=0, or application/jsonl) return 406
    for (const badAccept of [
      "text/html",
      "application/json;q=0, text/html",
      "*/*;q=0",
      "application/jsonl",
    ]) {
      await request(app)
        .post("/mcp")
        .set("Authorization", `Bearer ${token}`)
        .set("Accept", badAccept)
        .send({ jsonrpc: "2.0", id: 4, method: "tools/list", params: {} })
        .expect(406);
    }
  });

  it("supports RFC 8252 desktop redirect URIs and rejects dangerous schemes or resources", async () => {
    const app = createHttpApp();

    // Valid native app & IPv6 loopback redirect URIs
    const okReg = await request(app)
      .post("/oauth/register")
      .send({
        client_name: "Desktop MCP Host",
        redirect_uris: [
          "cursor://anysphere.cursor-mcp/oauth/callback",
          "vscode://mcp/oauth-callback",
          "http://[::1]:54321/callback",
        ],
      })
      .expect(201);
    const clientId = (okReg.body as { client_id: string }).client_id;

    // Dangerous schemes, non-loopback HTTP, and URI fragments are rejected
    for (const badUri of [
      "javascript:alert(1)",
      "data:text/html,evil",
      "http://evil.example.com/callback",
      "https://claude.ai/api/mcp/auth_callback#fragment",
      "file:///etc/passwd",
    ]) {
      await request(app)
        .post("/oauth/register")
        .send({ client_name: "Bad Client", redirect_uris: [badUri] })
        .expect(400);
    }

    // Foreign resource and unauthorized scopes are rejected on /oauth/authorize
    await request(app)
      .get("/oauth/authorize")
      .query({
        response_type: "code",
        client_id: clientId,
        redirect_uri: "cursor://anysphere.cursor-mcp/oauth/callback",
        code_challenge: challengeFor("v12345"),
        code_challenge_method: "S256",
        scope: "mcp:write",
      })
      .expect(400);

    await request(app)
      .get("/oauth/authorize")
      .query({
        response_type: "code",
        client_id: clientId,
        redirect_uri: "cursor://anysphere.cursor-mcp/oauth/callback",
        code_challenge: challengeFor("v12345"),
        code_challenge_method: "S256",
        scope: "mcp:read",
        resource: "https://other.example/mcp",
      })
      .expect(400);

    // Conflicting Basic vs body client_id on /oauth/token is rejected
    const wrongBasic = Buffer.from("other-client-id:", "utf8").toString("base64");
    await request(app)
      .post("/oauth/token")
      .set("Authorization", `Basic ${wrongBasic}`)
      .type("form")
      .send({
        grant_type: "authorization_code",
        code: "dummy",
        code_verifier: "dummy",
        client_id: clientId,
      })
      .expect(400);

    // Malformed Basic headers (bad padding / invalid UTF-8) return 401 with RFC 6749 §5.2 WWW-Authenticate
    const invalidUtf8Basic = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(":")]).toString(
      "base64",
    );
    for (const badAuth of ["Basic ====", "Basic not_base64!", `Basic ${invalidUtf8Basic}`]) {
      const badBasicRes = await request(app)
        .post("/oauth/token")
        .set("Authorization", badAuth)
        .type("form")
        .send({ grant_type: "authorization_code", code: "dummy", code_verifier: "dummy" })
        .expect(401);
      expect(badBasicRes.headers["www-authenticate"]).toContain("Basic");
    }

    // Malformed OAuth bodies & duplicate query params return 400 instead of 500 TypeError
    await request(app)
      .post("/oauth/register")
      .set("Content-Type", "text/plain")
      .send("not json")
      .expect(400);
    await request(app)
      .post("/oauth/register")
      .send({ client_name: 12345, redirect_uris: ["http://localhost/cb"] })
      .expect(400);
    await request(app)
      .post("/oauth/register")
      .send({ client_name: "Bad Array", redirect_uris: [null] })
      .expect(400);
    await request(app)
      .post("/oauth/register")
      .send({ client_name: "OOB URN", redirect_uris: ["urn:ietf:wg:oauth:2.0:oob"] })
      .expect(400);
    await request(app)
      .get(
        `/oauth/authorize?response_type=code&client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent("cursor://anysphere.cursor-mcp/oauth/callback")}&code_challenge=${challengeFor("v12345")}&code_challenge_method=S256&scope=mcp:read&scope=mcp:read`,
      )
      .expect(400);
    await request(app)
      .post("/oauth/token")
      .set("Content-Type", "text/plain")
      .send("raw-text")
      .expect(400);
  });

  it("prevents app_inspect_bid_bundle outputSchema crash on stateless fulltext_exact", async () => {
    const xml = await readFile("tests/fixtures/kkj-search.xml", "utf8");
    const kkjClient = new KkjClient({
      rateLimitPerSecond: 1000,
      rememberRecentBids: false,
      fetchImpl: async () => new Response(xml, { status: 200 }),
    });
    const server = createJpBidsServer({ kkjClient, profile: "public_mvp" });
    const client = new Client({ name: "stateless-bundle-test", version: "1.0.0" });
    const [ct, st] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(st), client.connect(ct)]);

    const res = await client.callTool({
      name: "app_inspect_bid_bundle",
      arguments: { bid_key: "KKJ-TEST-001", bid_ref: "" },
    });

    expect(res.isError).toBeFalsy();
    expect(res.structuredContent).toMatchObject({
      bid: { key: "KKJ-TEST-001" },
      resolution: "fulltext_exact",
    });
    const bundleText = firstText(res);
    expect(bundleText).toContain("機関:");
    expect(bundleText).toContain("公式公告URL:");
    expect(bundleText).toContain("既知の要件:");

    await client.close();
    await server.close();
  });

  it("supports nationwide secondary-filter searches, date hints, and rich text outputs", async () => {
    const searchXml = await readFile("tests/fixtures/kkj-search.xml", "utf8");
    const emptyXml = await readFile("tests/fixtures/kkj-empty.xml", "utf8");
    const capturedUrls: string[] = [];

    const kkjClient = new KkjClient({
      rateLimitPerSecond: 1000,
      fetchImpl: async (input) => {
        const urlStr = typeof input === "string" ? input : input.toString();
        capturedUrls.push(urlStr);
        const decoded = decodeURIComponent(urlStr);
        if (decoded.includes("AI") && decoded.includes("チャットボット")) {
          return new Response(emptyXml, { status: 200 });
        }
        return new Response(searchXml, { status: 200 });
      },
    });

    const server = createJpBidsServer({ kkjClient, profile: "public_mvp" });
    const client = new Client({ name: "ux-flow-test", version: "1.0.0" });
    const [ct, st] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(st), client.connect(ct)]);

    // 1. Nationwide secondary-filter search (matches eval case certification-c-goods)
    const certSearch = await client.callTool({
      name: "search_bids",
      arguments: {
        category: "物品",
        procedure_type: "一般競争入札",
        certification: ["C"],
        limit: 5,
      },
    });
    expect(certSearch.isError).toBeFalsy();
    const lastUrl = new URL(capturedUrls[capturedUrls.length - 1] ?? "");
    expect(lastUrl.searchParams.get("LG_Code")?.split(",")).toHaveLength(47);
    expect(lastUrl.searchParams.get("Category")).toBe("1");
    expect(lastUrl.searchParams.get("Procedure_Type")).toBe("1");
    expect(lastUrl.searchParams.get("Certification")).toBe("C");

    // 2. Empty search or whitespace-only query still returns UserInputError (isError: true)
    const whitespaceOnly = await client.callTool({
      name: "search_bids",
      arguments: { query: "   " },
    });
    expect(whitespaceOnly.isError).toBe(true);

    // 3. Inverted date range returns actionable field-specific UserInputError
    const invertedDates = await client.callTool({
      name: "search_bids",
      arguments: {
        query: "システム",
        due_after: "2026-12-31",
        due_before: "2026-12-01",
      },
    });
    expect(invertedDates.isError).toBe(true);
    expect(firstText(invertedDates)).toContain("due_after");
    expect(firstText(invertedDates)).toContain("due_before");

    // 4. Multi-keyword 0-hit search returns actionable AND-combination recovery guidance
    const zeroHit = await client.callTool({
      name: "search_bids",
      arguments: { query: "AI チャットボット 生成AI", prefecture: "東京都" },
    });
    expect(zeroHit.isError).toBeFalsy();
    expect(firstText(zeroHit)).toContain("AND結合");

    // 5. list_recent_bids includes actual bid details, Key, official URL, and bid_ref in text content
    const recent = await client.callTool({
      name: "list_recent_bids",
      arguments: { prefecture: "鹿児島県", days: 7, limit: 3 },
    });
    expect(recent.isError).toBeFalsy();
    const recentText = firstText(recent);
    expect(recentText).toContain("鹿児島市システム保守業務委託");
    expect(recentText).toContain("KKJ-TEST-001");
    expect(recentText).toContain("bid_ref:");

    // 6. rank_bids includes Key, deadline, official URL, and bid_ref in text content, and handles padded bid_refs
    const ranked = await client.callTool({
      name: "rank_bids",
      arguments: { query: "システム", prefecture: "鹿児島県", preferred_keywords: ["保守"] },
    });
    expect(ranked.isError).toBeFalsy();
    const rankedText = firstText(ranked);
    expect(rankedText).toContain("KKJ-TEST-001");
    expect(rankedText).toContain("提出期限:");
    expect(rankedText).toContain("bid_ref:");

    const rankedSc = ranked.structuredContent as {
      rankedBids: Array<{ bid: { bidRef?: string } }>;
    };
    const bidRef = rankedSc.rankedBids[0]?.bid.bidRef ?? "";
    expect(bidRef.split(".")).toHaveLength(3);

    // 7. get_bid_detail & extract_bid_requirements tolerate unused empty bid_key="" alongside bid_ref
    const detailFromRef = await client.callTool({
      name: "get_bid_detail",
      arguments: { bid_ref: `  ${bidRef}\n`, bid_key: "" },
    });
    expect(detailFromRef.isError).toBeFalsy();
    const detailRefText = firstText(detailFromRef);
    expect(detailRefText).toContain("提出期限: 2026-05-15");
    expect(detailRefText).toContain("公式公告URL:");
    expect(detailRefText).toContain("仕様書.pdf");

    const reqFromRef = await client.callTool({
      name: "extract_bid_requirements",
      arguments: { bid_ref: bidRef, bid_key: "" },
    });
    expect(reqFromRef.isError).toBeFalsy();
    expect(firstText(reqFromRef)).toContain("機関:");
    expect(firstText(reqFromRef)).toContain("提出期限:");

    // Selection-mode rank_bids & export_bid_shortlist tolerate empty optional search fields ("" / [])
    const selectionRank = await client.callTool({
      name: "rank_bids",
      arguments: {
        bid_refs: [bidRef],
        query: "",
        prefecture: [],
        certification: [],
        preferred_keywords: ["保守", "  "],
      },
    });
    expect(selectionRank.isError).toBeFalsy();

    const selectionExport = await client.callTool({
      name: "export_bid_shortlist",
      arguments: {
        bid_refs: [bidRef],
        query: "",
        certification: [],
        format: "csv",
      },
    });
    expect(selectionExport.isError).toBeFalsy();

    // search_bids tolerates empty query="" when another filter (prefecture) is supplied
    const prefWithEmptyQuery = await client.callTool({
      name: "search_bids",
      arguments: { query: "", prefecture: "東京都", category: "役務", limit: 3 },
    });
    expect(prefWithEmptyQuery.isError).toBeFalsy();

    const detailFromKey = await client.callTool({
      name: "get_bid_detail",
      arguments: { bid_key: "  KKJ-TEST-001  " },
    });
    expect(detailFromKey.isError).toBeFalsy();
    expect(firstText(detailFromKey)).toContain("概要:");

    // 8. MCP prompts work with wire-level string arguments (days, limit), blank UI fields, and completions
    const prompt = await client.getPrompt({
      name: "bid_due_alert",
      arguments: { days: "14", prefecture: "", category: "", query: "" },
    });
    const promptText =
      prompt.messages[0]?.content.type === "text" ? prompt.messages[0].content.text : "";
    expect(promptText).toContain("due_after=");
    expect(promptText).toContain("due_before=");
    expect(promptText).toContain("14日以内");
    expect(promptText).not.toContain("自社に関係しそうな");

    const morningPrompt = await client.getPrompt({
      name: "morning_bid_briefing",
      arguments: { days: "7", prefecture: "", category: "" },
    });
    const morningText =
      morningPrompt.messages[0]?.content.type === "text"
        ? morningPrompt.messages[0].content.text
        : "";
    expect(morningText).toContain("days=7");
    expect(morningText).toContain("省略してください");

    const workspacePrompt = await client.getPrompt({
      name: "bid_discovery_workspace",
      arguments: { query: "システム", limit: "5", prefecture: "", category: "" },
    });
    const workspaceText =
      workspacePrompt.messages[0]?.content.type === "text"
        ? workspacePrompt.messages[0].content.text
        : "";
    expect(workspaceText).toContain("表示件数: 5");

    const prefCompletion = await client.complete({
      ref: { type: "ref/prompt", name: "morning_bid_briefing" },
      argument: { name: "prefecture", value: "東" },
    });
    expect(prefCompletion.completion.values).toContain("東京都");

    await expect(
      client.getPrompt({ name: "morning_bid_briefing", arguments: { days: "99" } }),
    ).rejects.toThrow();

    await client.close();
    await server.close();
  });

  it("keeps parameter descriptions aligned with enums and public URLs canonical", async () => {
    const server = createJpBidsServer({ profile: "public_mvp" });
    const client = new Client({ name: "schema-audit-test", version: "1.0.0" });
    const [ct, st] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(st), client.connect(ct)]);

    const { tools } = await client.listTools();
    for (const tool of tools) {
      const props = (tool.inputSchema?.properties ?? {}) as Record<
        string,
        { description?: string }
      >;
      if (props.category?.description) {
        expect(props.category.description).not.toContain("その他");
      }
      if (props.procedure_type?.description) {
        expect(props.procedure_type.description).not.toContain("随意契約");
        expect(props.procedure_type.description).not.toContain("指名競争入札、");
      }
    }

    await client.close();
    await server.close();

    for (const publicFile of [
      "public/privacy.html",
      "public/terms.html",
      "public/llms.txt",
      "public/llms-full.txt",
    ]) {
      const content = await readFile(publicFile, "utf8");
      expect(content, `${publicFile} still contains legacy repo URL`).not.toContain(
        "github.com/sugukurukabe/koko-call-mcp",
      );
      expect(content).toContain("https://github.com/SUGUKURU-CO-LTD/jp-bids-mcp");
    }
  });

  it("normalizes empty optional enums, short/English prefecture aliases, list_recent_bids arrays, and profile-aware fetch_documents descriptions while preserving JSON Schema enums", async () => {
    const searchXml = await readFile("tests/fixtures/kkj-search.xml", "utf8");
    const capturedUrls: string[] = [];

    const kkjClient = new KkjClient({
      rateLimitPerSecond: 1000,
      cacheTtlMs: 1,
      fetchImpl: async (input) => {
        capturedUrls.push(typeof input === "string" ? input : input.toString());
        return new Response(searchXml, { status: 200 });
      },
    });

    const server = createJpBidsServer({ kkjClient, profile: "public_mvp" });
    const client = new Client({ name: "enum-normalization-test", version: "1.0.0" });
    const [ct, st] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(st), client.connect(ct)]);

    // 1. JSON Schema enum discovery & profile-aware export_bid_shortlist description
    const { tools } = await client.listTools();
    const exportTool = tools.find((t) => t.name === "export_bid_shortlist");
    const exportProps = (exportTool?.inputSchema?.properties ?? {}) as Record<
      string,
      {
        description?: string;
        enum?: string[];
        anyOf?: Array<{ type?: string; enum?: string[]; items?: { enum?: string[] } }>;
      }
    >;
    expect(exportProps.fetch_documents?.description).toContain("Public MVP");
    expect(exportProps.fetch_documents?.description).toContain("無効");
    expect(exportProps.fetch_documents?.description).toContain("false");
    expect(exportProps.category?.enum).toEqual(["物品", "工事", "役務"]);
    expect(exportProps.procedure_type?.enum).toEqual([
      "一般競争入札",
      "簡易公募型競争入札",
      "簡易公募型指名競争入札",
    ]);
    expect(exportProps.prefecture?.anyOf?.[0]?.enum).toHaveLength(47);
    expect(exportProps.prefecture?.anyOf?.[1]?.items?.enum).toHaveLength(47);

    // full_local profile keeps the document-enrichment description on export_bid_shortlist
    const fullServer = createJpBidsServer({ kkjClient, profile: "full_local" });
    const fullClient = new Client({ name: "full-schema-test", version: "1.0.0" });
    const [fct, fst] = InMemoryTransport.createLinkedPair();
    await Promise.all([fullServer.connect(fst), fullClient.connect(fct)]);
    const fullTools = await fullClient.listTools();
    const fullExportProps = (fullTools.tools.find((t) => t.name === "export_bid_shortlist")
      ?.inputSchema?.properties ?? {}) as Record<string, { description?: string }>;
    expect(fullExportProps.fetch_documents?.description).toContain(
      "trueの場合、上位案件のPDF/HTML抽出結果",
    );
    await fullClient.close();
    await fullServer.close();

    // 2. list_recent_bids accepts string[], short/English prefecture aliases, [] and ""
    const recentArray = await client.callTool({
      name: "list_recent_bids",
      arguments: { prefecture: ["東京", "Osaka"], category: "", days: 7, limit: 3 },
    });
    expect(recentArray.isError).toBeFalsy();
    const recentArrayUrl = new URL(capturedUrls[capturedUrls.length - 1] ?? "");
    expect(recentArrayUrl.searchParams.get("LG_Code")).toBe("13,27");
    expect(recentArrayUrl.searchParams.has("Category")).toBe(false);

    const recentEmptyArr = await client.callTool({
      name: "list_recent_bids",
      arguments: { prefecture: [], days: 3, limit: 2 },
    });
    expect(recentEmptyArr.isError).toBeFalsy();
    const recentEmptyUrl = new URL(capturedUrls[capturedUrls.length - 1] ?? "");
    expect(recentEmptyUrl.searchParams.get("LG_Code")?.split(",")).toHaveLength(47);

    // 3. search_bids & search_bids_app accept empty optional enum strings and short/English aliases
    const aliasSearch = await client.callTool({
      name: "search_bids",
      arguments: {
        query: "システム",
        prefecture: "Kagoshima Prefecture",
        category: "  ",
        procedure_type: "",
        certification: [""],
        limit: 3,
      },
    });
    expect(aliasSearch.isError).toBeFalsy();
    const aliasUrl = new URL(capturedUrls[capturedUrls.length - 1] ?? "");
    expect(aliasUrl.searchParams.get("LG_Code")).toBe("46");
    expect(aliasUrl.searchParams.has("Category")).toBe(false);
    expect(aliasUrl.searchParams.has("Procedure_Type")).toBe(false);
    expect(aliasUrl.searchParams.has("Certification")).toBe(false);

    const appAliasSearch = await client.callTool({
      name: "search_bids_app",
      arguments: {
        query: "保守",
        prefecture: ["京都", "Hokkaido", "Tōkyō-to", ""],
        category: "役務",
        procedure_type: "",
        limit: 3,
      },
    });
    expect(appAliasSearch.isError).toBeFalsy();
    const appAliasUrl = new URL(capturedUrls[capturedUrls.length - 1] ?? "");
    expect(appAliasUrl.searchParams.get("LG_Code")).toBe("26,01,13");
    const appSc = appAliasSearch.structuredContent as {
      bids: Array<{ bidRef?: string }>;
      searchCriteria?: { prefecture?: string[] };
    };
    expect(appSc.searchCriteria?.prefecture).toEqual(["京都府", "北海道", "東京都"]);
    const bidRef = appSc.bids[0]?.bidRef ?? "";
    expect(bidRef.split(".")).toHaveLength(3);

    // 4. Selection-mode rank_bids & export_bid_shortlist tolerate empty optional enum strings ("")
    const selRankEmptyEnums = await client.callTool({
      name: "rank_bids",
      arguments: {
        bid_refs: [bidRef],
        query: "",
        prefecture: "",
        category: "",
        procedure_type: "",
        certification: "",
      },
    });
    expect(selRankEmptyEnums.isError).toBeFalsy();

    const selExportEmptyEnums = await client.callTool({
      name: "export_bid_shortlist",
      arguments: {
        bid_refs: [bidRef],
        query: "",
        prefecture: "",
        category: "",
        procedure_type: "",
        format: "csv",
      },
    });
    expect(selExportEmptyEnums.isError).toBeFalsy();

    // 5. Invalid enum values are still rejected cleanly
    for (const badArgs of [
      { query: "システム", prefecture: "Atlantis" },
      { query: "システム", prefecture: "全国" },
      { query: "システム", category: "不正区分" },
      { query: "システム", procedure_type: "随意契約" },
    ]) {
      const badRes = await client.callTool({ name: "search_bids", arguments: badArgs });
      expect(badRes.isError).toBe(true);
    }

    // 6. Prompts keep optional arguments non-required, accept short/English aliases, and complete English prefixes
    const { prompts } = await client.listPrompts();
    const morningDef = prompts.find((p) => p.name === "morning_bid_briefing");
    expect(morningDef?.arguments?.find((a) => a.name === "prefecture")?.required).toBe(false);
    expect(morningDef?.arguments?.find((a) => a.name === "category")?.required).toBe(false);

    const aliasPrompt = await client.getPrompt({
      name: "morning_bid_briefing",
      arguments: { prefecture: "Tokyo", category: "" },
    });
    const aliasPromptText =
      aliasPrompt.messages[0]?.content.type === "text" ? aliasPrompt.messages[0].content.text : "";
    expect(aliasPromptText).toContain('prefecture="東京都"');

    const enCompletion = await client.complete({
      ref: { type: "ref/prompt", name: "morning_bid_briefing" },
      argument: { name: "prefecture", value: "tok" },
    });
    expect(enCompletion.completion.values).toContain("東京都");
    expect(enCompletion.completion.values).toContain("徳島県");

    await client.close();
    await server.close();
  });

  it("supports confidential DCR client_secret_post and client_secret_basic alongside PKCE S256", async () => {
    const app = createHttpApp();
    const redirectUri = "https://chatgpt.com/connector_platform_oauth_redirect";

    // 1. Metadata advertises none, client_secret_post, and client_secret_basic
    const asm = await request(app).get("/.well-known/oauth-authorization-server").expect(200);
    expect(
      (asm.body as { token_endpoint_auth_methods_supported: string[] })
        .token_endpoint_auth_methods_supported,
    ).toEqual(["none", "client_secret_post", "client_secret_basic"]);

    // 2. Unsupported auth method or grant_types rejected with 400 invalid_client_metadata
    await request(app)
      .post("/oauth/register")
      .send({
        client_name: "Unsupported Auth",
        redirect_uris: [redirectUri],
        token_endpoint_auth_method: "private_key_jwt",
      })
      .expect(400);
    await request(app)
      .post("/oauth/register")
      .send({
        client_name: "Unsupported Grant",
        redirect_uris: [redirectUri],
        grant_types: ["client_credentials"],
      })
      .expect(400);

    // 3. client_secret_post full DCR -> Authorize -> Token -> Refresh flow
    const postReg = await request(app)
      .post("/oauth/register")
      .send({
        client_name: "OpenAI Confidential Post Client",
        redirect_uris: [redirectUri],
        token_endpoint_auth_method: "client_secret_post",
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        scope: "mcp:read",
      })
      .expect(201);
    expect(postReg.headers["cache-control"]).toBe("no-store");
    const postClient = postReg.body as {
      client_id: string;
      client_secret: string;
      client_secret_expires_at: number;
      token_endpoint_auth_method: string;
    };
    expect(postClient.token_endpoint_auth_method).toBe("client_secret_post");
    expect(postClient.client_secret.length).toBeGreaterThan(16);
    expect(postClient.client_secret_expires_at).toEqual(expect.any(Number));

    const verifier1 = "confidential-post-pkce-verifier-1234567890";
    const auth1 = await request(app)
      .post("/oauth/authorize")
      .set("Origin", BASE_URL)
      .type("form")
      .send({
        action: "allow",
        client_id: postClient.client_id,
        redirect_uri: redirectUri,
        state: "s1",
        scope: "mcp:read",
        code_challenge: challengeFor(verifier1),
        code_challenge_method: "S256",
        resource: `${BASE_URL}/mcp`,
      })
      .expect(302);
    const code1 = new URL(auth1.headers.location ?? "").searchParams.get("code") ?? "";

    // Missing or wrong client_secret fails with 401 invalid_client and does NOT burn the authorization code
    await request(app)
      .post("/oauth/token")
      .type("form")
      .send({
        grant_type: "authorization_code",
        code: code1,
        code_verifier: verifier1,
        client_id: postClient.client_id,
        redirect_uri: redirectUri,
      })
      .expect(401);

    await request(app)
      .post("/oauth/token")
      .type("form")
      .send({
        grant_type: "authorization_code",
        code: code1,
        code_verifier: verifier1,
        client_id: postClient.client_id,
        client_secret: "wrong-secret",
        redirect_uri: redirectUri,
      })
      .expect(401);

    // Valid client_secret_post succeeds
    const postTokenRes = await request(app)
      .post("/oauth/token")
      .type("form")
      .send({
        grant_type: "authorization_code",
        code: code1,
        code_verifier: verifier1,
        client_id: postClient.client_id,
        client_secret: postClient.client_secret,
        redirect_uri: redirectUri,
      })
      .expect(200);
    const postRefresh = (postTokenRes.body as { refresh_token: string }).refresh_token;

    // Refresh requires valid client_secret too (wrong secret fails without compromising family)
    await request(app)
      .post("/oauth/token")
      .type("form")
      .send({
        grant_type: "refresh_token",
        refresh_token: postRefresh,
        client_id: postClient.client_id,
        client_secret: "wrong-secret",
      })
      .expect(401);

    await request(app)
      .post("/oauth/token")
      .type("form")
      .send({
        grant_type: "refresh_token",
        refresh_token: postRefresh,
        client_id: postClient.client_id,
        client_secret: postClient.client_secret,
      })
      .expect(200);

    // 4. client_secret_basic full DCR -> Authorize -> Token -> Refresh flow
    const basicReg = await request(app)
      .post("/oauth/register")
      .send({
        client_name: "OpenAI Confidential Basic Client",
        redirect_uris: [redirectUri],
        token_endpoint_auth_method: "client_secret_basic",
      })
      .expect(201);
    const basicClient = basicReg.body as {
      client_id: string;
      client_secret: string;
      token_endpoint_auth_method: string;
    };
    expect(basicClient.token_endpoint_auth_method).toBe("client_secret_basic");

    const verifier2 = "confidential-basic-pkce-verifier-1234567890";
    const auth2 = await request(app)
      .post("/oauth/authorize")
      .set("Origin", BASE_URL)
      .type("form")
      .send({
        action: "allow",
        client_id: basicClient.client_id,
        redirect_uri: redirectUri,
        state: "s2",
        scope: "mcp:read",
        code_challenge: challengeFor(verifier2),
        code_challenge_method: "S256",
        resource: `${BASE_URL}/mcp`,
      })
      .expect(302);
    const code2 = new URL(auth2.headers.location ?? "").searchParams.get("code") ?? "";

    // Sending both Basic secret and body client_secret simultaneously is rejected per RFC 6749 §2.3
    const validBasicHeader = `Basic ${Buffer.from(
      `${encodeURIComponent(basicClient.client_id)}:${encodeURIComponent(basicClient.client_secret)}`,
      "utf8",
    ).toString("base64")}`;
    await request(app)
      .post("/oauth/token")
      .set("Authorization", validBasicHeader)
      .type("form")
      .send({
        grant_type: "authorization_code",
        code: code2,
        code_verifier: verifier2,
        client_secret: basicClient.client_secret,
        redirect_uri: redirectUri,
      })
      .expect(400);

    // Wrong Basic secret returns 401 with WWW-Authenticate: Basic
    const wrongBasicHeader = `Basic ${Buffer.from(`${basicClient.client_id}:bad`, "utf8").toString("base64")}`;
    const badBasicAuth = await request(app)
      .post("/oauth/token")
      .set("Authorization", wrongBasicHeader)
      .type("form")
      .send({
        grant_type: "authorization_code",
        code: code2,
        code_verifier: verifier2,
        redirect_uri: redirectUri,
      })
      .expect(401);
    expect(badBasicAuth.headers["www-authenticate"]).toContain("Basic");

    // Valid Basic header succeeds
    const basicTokenRes = await request(app)
      .post("/oauth/token")
      .set("Authorization", validBasicHeader)
      .type("form")
      .send({
        grant_type: "authorization_code",
        code: code2,
        code_verifier: verifier2,
        redirect_uri: redirectUri,
      })
      .expect(200);
    expect((basicTokenRes.body as { access_token: string }).access_token).toEqual(
      expect.any(String),
    );
  });

  it("includes live Claude Directory onboarding and bilingual government non-affiliation disclaimers on landing page and READMEs", async () => {
    const [indexHtml, readmeJa, readmeEn, readmeId, llmsTxt, llmsFullTxt] = await Promise.all([
      readFile("public/index.html", "utf8"),
      readFile("README.ja.md", "utf8"),
      readFile("README.md", "utf8"),
      readFile("README.id.md", "utf8"),
      readFile("public/llms.txt", "utf8"),
      readFile("public/llms-full.txt", "utf8"),
    ]);

    const claudeDirUrl = "https://claude.ai/directory/jp-bids-mcp-connector";
    expect(indexHtml).toContain(claudeDirUrl);
    expect(readmeJa).toContain(claudeDirUrl);
    expect(readmeEn).toContain(claudeDirUrl);
    expect(readmeId).toContain(claudeDirUrl);
    expect(llmsTxt).toContain(claudeDirUrl);
    expect(llmsFullTxt).toContain(claudeDirUrl);
    expect(llmsFullTxt).not.toContain('"mcp-remote"');

    // Bilingual government non-affiliation disclaimer on websiteURL (public/index.html) & llms.txt
    expect(indexHtml).toContain("スグクル株式会社");
    expect(indexHtml).toContain("Sugukuru Inc.");
    expect(indexHtml).toContain("公式サービス・提携事業・推奨製品ではありません");
    expect(indexHtml).toContain("not");
    expect(indexHtml).toContain("Government of Japan");
    expect(indexHtml).toContain("Small and Medium Enterprise Agency");
    expect(llmsTxt).toContain("Independently operated by Sugukuru Inc.");
    expect(llmsFullTxt).toContain("Independently operated by Sugukuru Inc.");

    // Accessible setup tabs for Claude, ChatGPT, Cursor, and Remote/CLI (including tabindex management for non-focusable panels)
    expect(indexHtml).toContain('role="tablist"');
    expect(indexHtml).toContain('id="tab-claude"');
    expect(indexHtml).toContain('id="tab-chatgpt"');
    expect(indexHtml).toContain('id="tab-cursor"');
    expect(indexHtml).toContain('id="tab-remote"');
    expect(indexHtml).toContain("syncPanelTabIndex");
  });

  it("blocks expired/revoked confidential clients on /oauth/token, accepts raw +/% Basic secrets, and enforces strict no-undefined FirestoreOAuthStore persistence", async () => {
    const store = new MemoryOAuthStore();
    const oauthApp = express();
    oauthApp.use(createOAuthRouterWithStore(TEST_SECRET, store));
    const redirectUri = "https://chatgpt.com/connector_platform_oauth_redirect";

    // 1. Confidential client that later expires/is revoked cannot bypass client_secret by omitting it
    const reg = await request(oauthApp)
      .post("/oauth/register")
      .send({
        client_name: "Expiring Confidential Client",
        redirect_uris: [redirectUri],
        token_endpoint_auth_method: "client_secret_post",
      })
      .expect(201);
    const { client_id: clientId, client_secret: clientSecret } = reg.body as {
      client_id: string;
      client_secret: string;
    };

    const verifier = "expiring-client-pkce-verifier-1234567890";
    const authRes = await request(oauthApp)
      .post("/oauth/authorize")
      .type("form")
      .send({
        action: "allow",
        client_id: clientId,
        redirect_uri: redirectUri,
        state: "exp-1",
        scope: "mcp:read",
        code_challenge: challengeFor(verifier),
        code_challenge_method: "S256",
        resource: `${BASE_URL}/mcp`,
      })
      .expect(302);
    const code = new URL(authRes.headers.location ?? "").searchParams.get("code") ?? "";

    const tokenRes = await request(oauthApp)
      .post("/oauth/token")
      .type("form")
      .send({
        grant_type: "authorization_code",
        code,
        code_verifier: verifier,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
      })
      .expect(200);
    const refreshToken = (tokenRes.body as { refresh_token: string }).refresh_token;

    // Simulate client expiry / admin deletion in store
    const internalClients = (store as unknown as { clients: Map<string, OAuthClientRecord> })
      .clients;
    internalClients.delete(clientId);

    // Refresh attempt without client_secret (or even with old client_secret) MUST fail with 401 invalid_client
    await request(oauthApp)
      .post("/oauth/token")
      .type("form")
      .send({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      })
      .expect(401);

    await request(oauthApp)
      .post("/oauth/token")
      .type("form")
      .send({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: clientId,
        client_secret: clientSecret,
      })
      .expect(401);

    // 2. Non-URL-encoded HTTP Basic auth header containing raw '+' and '%' characters succeeds when matching clientSecretHash
    const specialId = "client+raw%id";
    const specialSecret = "sec+ret%99!raw";
    const specialSecretHash = createHash("sha256").update(specialSecret, "utf8").digest("hex");
    const nowSec = Math.floor(Date.now() / 1000);
    internalClients.set(specialId, {
      clientId: specialId,
      clientName: "Special Char Basic Client",
      redirectUris: [redirectUri],
      tokenEndpointAuthMethod: "client_secret_basic",
      clientSecretHash: specialSecretHash,
      issuedAt: nowSec,
      expiresAt: nowSec + 3600,
    });

    const verifier2 = "special-basic-pkce-verifier-1234567890";
    const authRes2 = await request(oauthApp)
      .post("/oauth/authorize")
      .type("form")
      .send({
        action: "allow",
        client_id: specialId,
        redirect_uri: redirectUri,
        state: "sp-1",
        scope: "mcp:read",
        code_challenge: challengeFor(verifier2),
        code_challenge_method: "S256",
        resource: `${BASE_URL}/mcp`,
      })
      .expect(302);
    const code2 = new URL(authRes2.headers.location ?? "").searchParams.get("code") ?? "";

    // Raw unencoded Base64(clientId + ":" + clientSecret) with '+' and literal '%'
    const rawBasicHeader = `Basic ${Buffer.from(`${specialId}:${specialSecret}`, "utf8").toString("base64")}`;
    await request(oauthApp)
      .post("/oauth/token")
      .set("Authorization", rawBasicHeader)
      .type("form")
      .send({
        grant_type: "authorization_code",
        code: code2,
        code_verifier: verifier2,
        redirect_uri: redirectUri,
      })
      .expect(200);

    // 3. FirestoreOAuthStore strict no-undefined document check + legacy/expired client reads
    const docs = new Map<string, Record<string, unknown>>();
    const assertNoUndefined = (obj: unknown, path = "root"): void => {
      if (obj === undefined) {
        throw new Error(`Firestore rejects undefined values at ${path}`);
      }
      if (typeof obj === "object" && obj !== null && !(obj instanceof Date)) {
        for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
          assertNoUndefined(v, `${path}.${k}`);
        }
      }
    };
    const fakeDb = {
      collection: (colName: string) => ({
        doc: (docId: string) => ({
          set: async (data: Record<string, unknown>) => {
            assertNoUndefined(data);
            docs.set(`${colName}/${docId}`, structuredClone(data));
          },
          get: async () => {
            const found = docs.get(`${colName}/${docId}`);
            return {
              exists: Boolean(found),
              data: () => (found ? structuredClone(found) : undefined),
            };
          },
        }),
      }),
    } as unknown as Firestore;

    const fsStore = new FirestoreOAuthStore({ db: fakeDb, prefix: "test_oauth" });
    const pubClient = await fsStore.registerClient({
      clientName: "Public FS Client",
      redirectUris: [redirectUri],
      tokenEndpointAuthMethod: "none",
    });
    expect(await fsStore.getClient(pubClient.clientId)).toMatchObject({
      clientId: pubClient.clientId,
      tokenEndpointAuthMethod: "none",
    });
    expect((await fsStore.getClient(pubClient.clientId))?.clientSecretHash).toBeUndefined();

    const confClient = await fsStore.registerClient({
      clientName: "Confidential FS Client",
      redirectUris: [redirectUri],
      tokenEndpointAuthMethod: "client_secret_basic",
      clientSecretHash: specialSecretHash,
    });
    expect(await fsStore.getClient(confClient.clientId)).toMatchObject({
      clientId: confClient.clientId,
      tokenEndpointAuthMethod: "client_secret_basic",
      clientSecretHash: specialSecretHash,
    });

    // Legacy document without tokenEndpointAuthMethod or clientSecretHash
    docs.set("test_oauth_clients/legacy-1", {
      clientId: "legacy-1",
      clientName: "Legacy Client",
      redirectUris: [redirectUri],
      issuedAt: nowSec - 100,
      expiresAt: nowSec + 3600,
    });
    expect(await fsStore.getClient("legacy-1")).toMatchObject({
      clientId: "legacy-1",
      clientName: "Legacy Client",
    });

    // Expired document returns null
    docs.set("test_oauth_clients/expired-1", {
      clientId: "expired-1",
      clientName: "Expired Client",
      redirectUris: [redirectUri],
      issuedAt: nowSec - 7200,
      expiresAt: nowSec - 1,
    });
    expect(await fsStore.getClient("expired-1")).toBeNull();
  });

  it("tolerates null optional tool fields, NFD/space/Hokkai-do prefecture aliases, category synonyms, string certification, and uppercase/empty export format", async () => {
    const searchXml = await readFile("tests/fixtures/kkj-search.xml", "utf8");
    const capturedUrls: string[] = [];

    const kkjClient = new KkjClient({
      rateLimitPerSecond: 1000,
      cacheTtlMs: 1,
      fetchImpl: async (input) => {
        capturedUrls.push(typeof input === "string" ? input : input.toString());
        return new Response(searchXml, { status: 200 });
      },
    });

    const server = createJpBidsServer({ kkjClient, profile: "public_mvp" });
    const client = new Client({ name: "null-and-alias-test", version: "1.0.0" });
    const [ct, st] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(st), client.connect(ct)]);

    // 1. Null optional fields + NFD macron + space-separated -ken/-to/-fu + Hokkai-do + string certification + category synonym
    const res1 = await client.callTool({
      name: "search_bids",
      arguments: {
        query: "システム",
        project_name: null,
        prefecture: ["Hokkai-do", "Kagoshima ken", "To\u0304kyo\u0304", "Ｔｏｋｙｏ", null],
        category: "役務の提供等",
        procedure_type: null,
        certification: "c, a",
        organization_name: null,
        issued_after: null,
        due_after: null,
        limit: 3,
      } as unknown as Record<string, unknown>,
    });
    expect(res1.isError).toBeFalsy();
    const url1 = new URL(capturedUrls[capturedUrls.length - 1] ?? "");
    expect(url1.searchParams.get("LG_Code")).toBe("01,46,13,13");
    expect(url1.searchParams.get("Category")).toBe("3");
    expect(url1.searchParams.get("Certification")).toBe("C,A");

    const sc1 = res1.structuredContent as { bids: Array<{ bidRef?: string }> };
    const bidRef = sc1.bids[0]?.bidRef ?? "";
    expect(bidRef.split(".")).toHaveLength(3);

    // 2. get_bid_detail, extract_bid_requirements, rank_bids, and export_bid_shortlist tolerate null optional fields and uppercase/empty format
    const detailNull = await client.callTool({
      name: "get_bid_detail",
      arguments: { bid_ref: bidRef, bid_key: null } as unknown as Record<string, unknown>,
    });
    expect(detailNull.isError).toBeFalsy();

    const reqNull = await client.callTool({
      name: "extract_bid_requirements",
      arguments: {
        bid_ref: bidRef,
        bid_key: null,
        target_uris: null,
      } as unknown as Record<string, unknown>,
    });
    expect(reqNull.isError).toBeFalsy();

    const rankNull = await client.callTool({
      name: "rank_bids",
      arguments: {
        bid_refs: [bidRef],
        query: null,
        prefecture: null,
        category: null,
        preferred_keywords: null,
        avoid_keywords: null,
        shortlist_limit: null,
      } as unknown as Record<string, unknown>,
    });
    expect(rankNull.isError).toBeFalsy();

    const exportUpper = await client.callTool({
      name: "export_bid_shortlist",
      arguments: {
        bid_refs: [bidRef],
        format: "CSV",
        preferred_keywords: null,
        avoid_keywords: null,
        shortlist_limit: null,
      } as unknown as Record<string, unknown>,
    });
    expect(exportUpper.isError).toBeFalsy();

    const exportBlank = await client.callTool({
      name: "export_bid_shortlist",
      arguments: {
        bid_refs: [bidRef],
        format: "",
      },
    });
    expect(exportBlank.isError).toBeFalsy();

    // 3. CLI export-bids config parser also normalizes short/English prefecture and category aliases
    const cliConfig = parseExportBidsConfig(
      ["--prefecture", "東京,Osaka fu,Hokkai-do", "--category", "建設工事"],
      {},
    );
    expect(cliConfig.prefectures).toEqual(["東京都", "大阪府", "北海道"]);
    expect(cliConfig.category).toBe("工事");

    await client.close();
    await server.close();
  });

  it("normalizes trailing slashes in JP_BIDS_BASE_URL and rejects invalid POST /oauth/authorize actions", async () => {
    process.env.JP_BIDS_OAUTH_SECRET = TEST_SECRET;
    process.env.JP_BIDS_BASE_URL = "https://mcp.test///";

    const app = createHttpApp();

    const prm = await request(app).get("/.well-known/oauth-protected-resource").expect(200);
    expect((prm.body as { resource: string }).resource).toBe("https://mcp.test/mcp");
    expect((prm.body as { authorization_servers: string[] }).authorization_servers).toEqual([
      "https://mcp.test",
    ]);

    const reg = await request(app)
      .post("/oauth/register")
      .send({
        client_name: "Validation Client",
        redirect_uris: ["https://claude.ai/api/mcp/auth_callback"],
      })
      .expect(201);
    const clientId = (reg.body as { client_id: string }).client_id;

    const invalidRes = await request(app)
      .post("/oauth/authorize")
      .set("Origin", "https://mcp.test")
      .type("form")
      .send({
        action: "approve",
        client_id: clientId,
        redirect_uri: "https://claude.ai/api/mcp/auth_callback",
        state: "bad-action",
        scope: "mcp:read",
        code_challenge: challengeFor("verifier-for-invalid-action-123456"),
        code_challenge_method: "S256",
      })
      .expect(400);

    expect((invalidRes.body as { error: string }).error).toBe("invalid_request");
  });

  it("exposes Japanese-first server title/description and Japanese requirement labels", async () => {
    const kkjClient = new KkjClient({
      fetchImpl: async () =>
        new Response(
          `<?xml version="1.0" encoding="UTF-8"?>
<Results><SearchResults>
  <SearchResult>
    <ResultId>1</ResultId>
    <Key>202607100001</Key>
    <ExternalDocumentUri>https://www.city.kirishima.lg.jp/bid/1.html</ExternalDocumentUri>
    <ProjectName>庁舎清掃業務委託</ProjectName>
    <Date>2026-07-10T00:00:00+09:00</Date>
    <PrefectureName>鹿児島県</PrefectureName>
    <CityName>霧島市</CityName>
    <OrganizationName>霧島市役所</OrganizationName>
    <Category>役務</Category>
    <ProcedureType>一般競争入札</ProcedureType>
    <Certification>C</Certification>
    <TenderSubmissionDeadline>2026-07-24T17:00:00+09:00</TenderSubmissionDeadline>
  </SearchResult>
</SearchResults></Results>`,
          { status: 200, headers: { "Content-Type": "application/xml" } },
        ),
      rateLimitPerSecond: 100,
    });

    const server = createJpBidsServer({ kkjClient });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "jp-label-test", version: "1.0.0" });
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    const serverVersion = client.getServerVersion() as
      | { name?: string; title?: string; description?: string }
      | undefined;
    expect(serverVersion?.name).toBe("JP Bids");
    expect(serverVersion?.title).toBe("官公需入札ワークスペース (JP Bids)");
    expect(serverVersion?.description).toContain("官公需");

    expect(formatKnownRequirementLabel("organizationName")).toBe("発注機関");
    expect(formatKnownRequirementLabel("tenderSubmissionDeadline")).toBe("提出期限");
    expect(formatKnownRequirementLabel("customUnknownKey")).toBe("customUnknownKey");

    const searchRes = await client.callTool({
      name: "search_bids",
      arguments: { query: "清掃", prefecture: "鹿児島県" },
    });
    const bids = (searchRes.structuredContent as { bids: Array<{ bidRef?: string }> }).bids;
    const bidRef = bids[0]?.bidRef;
    expect(bidRef).toBeTruthy();

    const reqRes = await client.callTool({
      name: "extract_bid_requirements",
      arguments: { bid_ref: bidRef },
    });
    const reqText = firstText(reqRes);
    expect(reqText).toContain("発注機関: 霧島市役所");
    expect(reqText).toContain("都道府県: 鹿児島県");
    expect(reqText).toContain("提出期限:");

    const bundleRes = await client.callTool({
      name: "app_inspect_bid_bundle",
      arguments: { bid_ref: bidRef },
    });
    const bundleText = firstText(bundleRes);
    expect(bundleText).toContain("発注機関=霧島市役所");
    expect(bundleText).toContain("都道府県=鹿児島県");

    await client.close();
    await server.close();
  });

  it("keeps serverInfo.name as JP Bids when JP_BIDS_BRAND_NAME is set to Japanese title and accepts Accept: */* on POST /mcp", async () => {
    process.env.JP_BIDS_BRAND_NAME = "官公需入札ワークスペース (JP Bids)";
    process.env.JP_BIDS_BRAND_SHORT_NAME = "JP Bids";
    resetBrandingCache();

    const server = createJpBidsServer({ profile: "public_mvp" });
    const [ct, st] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "brand-parity-test", version: "1.0.0" });
    await Promise.all([server.connect(st), client.connect(ct)]);

    const serverVersion = client.getServerVersion() as
      | { name?: string; title?: string; description?: string }
      | undefined;
    expect(serverVersion?.name).toBe("JP Bids");
    expect(serverVersion?.title).toBe("官公需入札ワークスペース (JP Bids)");

    // Expected-tools reference matches live public_mvp tools + app-only helper
    const expectedRef = JSON.parse(
      await readFile("docs/submissions/expected-tools-reference.json", "utf8"),
    ) as {
      tools: Array<{ name: string; title: string; annotations: Record<string, unknown> }>;
      app_only_helper_tools: Array<{
        name: string;
        title: string;
        annotations: Record<string, unknown>;
      }>;
    };
    const liveTools = await client.listTools();
    const expectedAll = [...expectedRef.tools, ...expectedRef.app_only_helper_tools];
    expect(liveTools.tools).toHaveLength(expectedAll.length);
    for (const exp of expectedAll) {
      const actual = liveTools.tools.find((t) => t.name === exp.name);
      expect(actual, `Missing tool ${exp.name}`).toBeDefined();
      expect(actual?.title).toBe(exp.title);
      expect(actual?.annotations).toEqual(exp.annotations);
    }

    await client.close();
    await server.close();

    // OAuth consent screen renders non-duplicated Japanese heading
    const app = createHttpApp();
    const dcr = await request(app)
      .post("/oauth/register")
      .send({
        client_name: "Curl Client",
        redirect_uris: ["https://claude.ai/api/mcp/auth_callback"],
      })
      .expect(201);
    const consent = await request(app)
      .get("/oauth/authorize")
      .query({
        response_type: "code",
        client_id: (dcr.body as { client_id: string }).client_id,
        redirect_uri: "https://claude.ai/api/mcp/auth_callback",
        state: "s1",
        scope: "mcp:read",
        code_challenge: challengeFor("verifier-for-consent-check-123456"),
        code_challenge_method: "S256",
      })
      .expect(200);
    expect(consent.text).toContain("<h1>官公需入札ワークスペース (JP Bids)</h1>");
    expect(consent.text).not.toContain('<p class="sub">官公需入札ワークスペース (JP Bids)');

    // POST /mcp accepts Accept: */* and Accept: application/* without returning 406
    const token = signJwt(
      {
        sub: "accept-wildcard-user",
        iss: BASE_URL,
        aud: `${BASE_URL}/mcp`,
        scope: "mcp:read",
        type: "access_token",
      },
      TEST_SECRET,
      300,
    );
    for (const acceptHeader of ["*/*", "application/*", "application/json;q=0.9, text/*"]) {
      const res = await request(app)
        .post("/mcp")
        .set("Authorization", `Bearer ${token}`)
        .set("Accept", acceptHeader)
        .send({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} })
        .expect(200);
      expect(Array.isArray((res.body as { result?: { tools?: unknown[] } }).result?.tools)).toBe(
        true,
      );
    }
  });
});
