// Gateway HTTP サーバーエントリポイント
// Gateway HTTP server entry point
// Titik masuk server HTTP Gateway

import { randomBytes } from "node:crypto";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import cors from "cors";
import express, { type Request, type Response } from "express";
import { createRequestId, recordAuditEvent } from "./audit/audit-logger.js";
import { stats as cacheStats } from "./cache/tool-cache.js";
import { extractBearerToken, hashActor, parseProApiKeys, parseTier } from "./lib/auth.js";
import { parsePortEnv } from "./lib/env.js";
import { verifyJwt } from "./lib/jwt.js";
import { VERSION } from "./lib/version.js";
import { createGatewayServer } from "./mcp.js";
import { getRegistryDeploymentStatus, loadRegistry } from "./registry/loader.js";
import { addToAuditBuffer } from "./tools/get-audit-events.js";

const SUPPORTED_PROTOCOL_VERSIONS = new Set(["2025-11-25", "2026-07-28"]);

function readJsonRpcMethod(body: unknown): string | undefined {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return undefined;
  const method = (body as { method?: unknown }).method;
  return typeof method === "string" ? method : undefined;
}

function readJsonRpcName(body: unknown): string | undefined {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return undefined;
  const params = (body as { params?: unknown }).params;
  if (typeof params !== "object" || params === null || Array.isArray(params)) return undefined;
  const name = (params as { name?: unknown }).name;
  return typeof name === "string" ? name : undefined;
}

function validateRoutableMcpHeaders(req: Request, res: Response): boolean {
  const headerMethod = req.header("Mcp-Method");
  const headerName = req.header("Mcp-Name");
  if (!headerMethod && !headerName) return true;

  const bodyMethod = readJsonRpcMethod(req.body);
  const bodyName = readJsonRpcName(req.body);
  if (headerMethod && bodyMethod && headerMethod !== bodyMethod) {
    res.status(400).json({
      error: "Mcp-Method header does not match JSON-RPC method",
      header_method: headerMethod,
      body_method: bodyMethod,
    });
    return false;
  }
  if (headerName && bodyName && headerName !== bodyName) {
    res.status(400).json({
      error: "Mcp-Name header does not match JSON-RPC params.name",
      header_name: headerName,
      body_name: bodyName,
    });
    return false;
  }
  return true;
}

function resolveGatewaySecret(): string {
  const explicit = process.env.GATEWAY_JWT_SECRET;
  if (explicit) return explicit;
  if (process.env.K_SERVICE) {
    throw new Error(
      "GATEWAY_JWT_SECRET is required in production. Refusing to start with an ephemeral signing key.",
    );
  }
  const generated = randomBytes(32).toString("hex");
  console.error("[info] GATEWAY_JWT_SECRET is unset. Generated an ephemeral local-dev key.");
  return generated;
}

export function createHttpApp(): express.Express {
  const app = express();
  const gatewaySecret = resolveGatewaySecret();
  const proApiKeys = parseProApiKeys(process.env.GATEWAY_PRO_API_KEYS);
  if (process.env.K_SERVICE && proApiKeys.size === 0) {
    throw new Error("GATEWAY_PRO_API_KEYS is required in production.");
  }

  // gateway 起動時に registry を検証する
  // Validate registry at gateway startup
  // Validasi registry saat startup gateway
  loadRegistry();

  app.use(express.json({ limit: "1mb" }));
  app.use(
    cors({
      origin: process.env.ALLOWED_ORIGINS
        ? process.env.ALLOWED_ORIGINS.split(",").map((o) => o.trim())
        : true,
    }),
  );

  app.get("/", (_req, res) => {
    res.status(200).json({
      ok: true,
      service: "Public MCP JP Gateway",
      version: VERSION,
      endpoints: {
        mcp: "/mcp",
        readyz: "/readyz",
        health: "/health",
        metrics: "/metrics",
        serverCard: "/.well-known/mcp.json",
      },
    });
  });

  app.get("/health", (_req, res) => {
    res.status(200).json({ ok: true, service: "Public MCP JP Gateway", version: VERSION });
  });

  app.get("/readyz", (_req, res) => {
    const registry = loadRegistry();
    const deployment = getRegistryDeploymentStatus();
    res.status(200).json({
      ok: true,
      service: "Public MCP JP Gateway",
      version: VERSION,
      connected_servers: registry.servers.map((s) => s.id),
      configured_server_count: deployment.configured_server_count,
      active_server_count: deployment.active_server_ids.length,
      omitted_local_servers: deployment.omitted_local_servers,
      required_endpoint_env_keys: deployment.required_endpoint_env_keys,
      production_ready:
        !deployment.production ||
        deployment.allow_local_child_endpoints ||
        deployment.omitted_local_servers.length === 0,
    });
  });

  // Performance metrics endpoint（キャッシュヒット率・レイテンシ・子MCP到達性）
  // Performance metrics endpoint (cache hit rate, latency, child MCP reachability)
  // Endpoint metrik performa (tingkat hit cache, latensi, jangkauan MCP anak)
  app.get("/metrics", (_req, res) => {
    const registry = loadRegistry();
    const deployment = getRegistryDeploymentStatus();
    const cache = cacheStats();

    res.status(200).json({
      timestamp: new Date().toISOString(),
      cache: {
        hits: cache.hits,
        misses: cache.misses,
        hit_rate: cache.hitRate,
        entries: cache.size,
      },
      servers: {
        configured: deployment.configured_server_count,
        active: deployment.active_server_ids.length,
        omitted_local: deployment.omitted_local_servers.length,
        list: registry.servers.map((s) => ({
          id: s.id,
          risk_level: s.risk_level,
          auth_type: s.auth_type,
        })),
      },
      production_ready: deployment.omitted_local_servers.length === 0,
    });
  });

  // MCP Server Card discovery endpoint（SEP-2127 Draft / server.json 互換）
  // MCP Server Card discovery endpoint (SEP-2127 Draft / server.json compatible)
  // Endpoint penemuan MCP Server Card (SEP-2127 Draft / kompatibel server.json)
  const serverCard = {
    $schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
    name: "jp.mcp-gateway/public-mcp-jp-gateway",
    version: VERSION,
    title: "Public MCP JP Gateway",
    description:
      "日本の公的データMCP（入札・補助金・法人番号・農業統計・不動産・会計）を1回の接続で使えるFederation Gateway。7子MCPを統合。Japan public-data MCP federation gateway — JP Bids, J-Grants, Corporate Number, AgriOps, Real Estate Intel, MoneyForward Cloud Accounting, freee.",
    websiteUrl: "https://mcp-gateway.jp",
    repository: {
      url: "https://github.com/SUGUKURU-CO-LTD/jp-bids-mcp",
      source: "github",
      subfolder: "gateway",
    },
    remotes: [
      {
        type: "streamable-http",
        transportType: "streamable-http",
        url: "https://mcp-gateway.jp/mcp",
        headers: {
          Authorization: "Bearer {api_key}",
        },
        supportedProtocolVersions: ["2025-11-25", "2026-07-28"],
      },
    ],
  };

  app.get("/.well-known/mcp-server-card", (_req, res) => {
    res.status(200).json(serverCard);
  });

  app.get("/.well-known/mcp.json", (_req, res) => {
    res.status(200).json(serverCard);
  });

  app.get("/mcp", (_req, res) => {
    res.status(405).json({ error: "SSE GET is not supported. Use POST /mcp." });
  });

  app.post("/mcp", async (req, res) => {
    const requestId = createRequestId();
    const startedAt = Date.now();

    const protocolVersion = req.header("MCP-Protocol-Version");
    if (protocolVersion && !SUPPORTED_PROTOCOL_VERSIONS.has(protocolVersion)) {
      res.status(400).json({
        error: "Unsupported MCP protocol version",
        supported: [...SUPPORTED_PROTOCOL_VERSIONS],
      });
      return;
    }
    if (!validateRoutableMcpHeaders(req, res)) return;

    const authHeader = req.header("Authorization");
    const token = extractBearerToken(authHeader);
    const jwtPayload = token?.includes(".") ? verifyJwt(token, gatewaySecret) : null;
    const isOAuthAuthenticated = jwtPayload?.type === "access_token";
    const tier = isOAuthAuthenticated ? "pro" : parseTier(authHeader, proApiKeys);
    const actorHash =
      typeof jwtPayload?.sub === "string"
        ? hashActor(jwtPayload.sub)
        : token
          ? hashActor(token)
          : hashActor("anonymous");

    // X-Mcp-Child-Authorization-{server-id} ヘッダを抽出して子MCPのOAuthトークンを取得する
    // Extract X-Mcp-Child-Authorization-{server-id} headers for child MCP OAuth tokens
    // Ekstrak header X-Mcp-Child-Authorization-{server-id} untuk token OAuth MCP anak
    const childAuthHeaders: Record<string, string> = {};
    const prefix = "x-mcp-child-authorization-";
    for (const [headerName, headerValue] of Object.entries(req.headers)) {
      if (typeof headerName === "string" && headerName.toLowerCase().startsWith(prefix)) {
        const serverId = headerName.toLowerCase().slice(prefix.length);
        const childToken = extractBearerToken(
          Array.isArray(headerValue) ? headerValue[0] : headerValue,
        );
        if (serverId && childToken) {
          childAuthHeaders[serverId] = childToken;
        }
      }
    }

    const context = { tier, isOAuthAuthenticated, actorHash, childAuthHeaders };

    const gatewayServer = createGatewayServer({ context });
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    } as unknown as ConstructorParameters<typeof StreamableHTTPServerTransport>[0]);

    res.on("close", () => {
      void transport.close();
      void gatewayServer.close();
    });

    try {
      await gatewayServer.connect(transport as Transport);
      await transport.handleRequest(req, res, req.body);

      // 完了後に監査ログを記録する
      // Record audit log after completion
      // Catat log audit setelah selesai
      const body = req.body as Record<string, unknown>;
      const toolName =
        typeof body.method === "string" && body.method === "tools/call"
          ? ((body.params as Record<string, unknown>)?.name as string | undefined)
          : undefined;

      if (toolName) {
        const event = recordAuditEvent({
          requestId,
          actorHash,
          selectedServer: "gateway",
          toolName,
          decision: "allowed",
          startedAt,
        });
        addToAuditBuffer({
          request_id: event.request_id,
          timestamp: event.timestamp,
          actor_hash: event.actor_hash,
          selected_server: event.selected_server,
          tool_name: event.tool_name,
          decision: event.decision,
          latency_ms: event.latency_ms,
        });

        // MCP Logging primitive: ツール呼び出し成功をクライアントに通知
        // MCP Logging primitive: Notify client of successful tool call
        try {
          gatewayServer.sendLoggingMessage({
            level: "info",
            data: {
              message: "Tool call completed",
              tool: toolName,
              latency_ms: Date.now() - startedAt,
            },
          });
        } catch {
          // クライアント切断時などは無視
        }
      }
    } catch (error) {
      console.error("[gateway] MCP request error:", error);
      // MCP Logging primitive: エラー発生時にクライアントに通知
      // MCP Logging primitive: Notify client on error occurrence
      try {
        gatewayServer.sendLoggingMessage({
          level: "error",
          data: {
            message: "MCP request failed",
            method: (req.body as Record<string, unknown>)?.method,
            error: error instanceof Error ? error.message : String(error),
          },
        });
      } catch {
        // クライアント切断時などは無視
      }
      if (!res.headersSent) {
        res.status(500).json({ error: "Gateway MCP request failed" });
      }
    }
  });

  return app;
}

export async function startHttpServer(): Promise<void> {
  const app = createHttpApp();
  const port = parsePortEnv(process.env.PORT, 8090);
  const host = process.env.HTTP_HOST ?? (process.env.K_SERVICE ? "0.0.0.0" : "127.0.0.1");

  app.listen(port, host, () => {
    console.error(`Public MCP JP Gateway listening on http://${host}:${port}/mcp`);
    console.error(
      `Registry: ${loadRegistry()
        .servers.map((s) => s.id)
        .join(", ")}`,
    );
  });
}

startHttpServer().catch((e) => {
  console.error("[gateway] Fatal startup error:", e);
  process.exit(1);
});
