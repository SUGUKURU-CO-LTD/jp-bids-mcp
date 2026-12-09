// OAuth 2.0 エンドポイント（RFC 8414 / RFC 9728 / RFC 7591 / PKCE）
// OAuth 2.0 endpoints (RFC 8414 / RFC 9728 / RFC 7591 / PKCE)
// Endpoint OAuth 2.0 (RFC 8414 / RFC 9728 / RFC 7591 / PKCE)

import { createHash, timingSafeEqual } from "node:crypto";
import express, { type NextFunction, type Request, type Response, Router } from "express";
import { getBranding } from "../lib/branding.js";
import { resolveOAuthRateLimitKey } from "../lib/edge-telemetry.js";
import { generateId, signJwt, verifyJwt, verifyPkceS256 } from "./jwt.js";
import {
  MemoryOAuthStore,
  type OAuthClientRecord,
  type OAuthStore,
  type TokenEndpointAuthMethod,
} from "./store.js";

function getBaseUrl(req: Request): string {
  if (process.env.JP_BIDS_BASE_URL) return process.env.JP_BIDS_BASE_URL.replace(/\/+$/, "");
  const proto = req.header("x-forwarded-proto") || req.protocol;
  const host = req.header("x-forwarded-host") || req.header("host") || "localhost:8080";
  return `${proto}://${host}`;
}

const DISALLOWED_REDIRECT_SCHEMES = new Set([
  "http:",
  "javascript:",
  "data:",
  "vbscript:",
  "file:",
  "about:",
  "blob:",
  "ftp:",
  "ws:",
  "wss:",
  "mailto:",
  "tel:",
  "urn:",
  "view-source:",
]);

const ALLOWED_OAUTH_SCOPES = new Set(["mcp:read", "offline_access"]);
const SUPPORTED_TOKEN_ENDPOINT_AUTH_METHODS: ReadonlyArray<TokenEndpointAuthMethod> = [
  "none",
  "client_secret_post",
  "client_secret_basic",
];
const SUPPORTED_TOKEN_AUTH_METHOD_SET = new Set<string>(SUPPORTED_TOKEN_ENDPOINT_AUTH_METHODS);
const STRICT_UTF8_DECODER = new TextDecoder("utf-8", { fatal: true });

function hashClientSecret(secret: string): string {
  return createHash("sha256").update(secret, "utf8").digest("hex");
}

function verifyClientSecretHash(candidate: string, expectedHexHash: string): boolean {
  const candidateBuf = createHash("sha256").update(candidate, "utf8").digest();
  const expectedBuf = Buffer.from(expectedHexHash, "hex");
  if (candidateBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(candidateBuf, expectedBuf);
}

function asPlainRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/**
 * Reads an optional single string field from req.query or req.body.
 * Returns { ok: false } when the value is a repeated array or non-string primitive/object.
 */
function readOptionalStringParam(
  record: Record<string, unknown>,
  key: string,
): { ok: true; value: string | undefined } | { ok: false } {
  const raw = record[key];
  if (raw === undefined) {
    return { ok: true, value: undefined };
  }
  if (typeof raw === "string") {
    return { ok: true, value: raw };
  }
  return { ok: false };
}

function isValidRedirectUri(uri: string): boolean {
  try {
    const url = new URL(uri);
    if (url.hash !== "") return false;
    const protocol = url.protocol.toLowerCase();
    if (protocol === "https:") {
      return url.hostname.length > 0;
    }
    if (protocol === "http:") {
      return (
        url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]"
      );
    }
    if (DISALLOWED_REDIRECT_SCHEMES.has(protocol)) {
      return false;
    }
    // RFC 8252 §7.1: native desktop/mobile private-use URI schemes (e.g. cursor://, vscode://, claude://)
    return (
      /^[a-z][a-z0-9+.-]*:$/.test(protocol) && (url.hostname.length > 0 || url.pathname.length > 0)
    );
  } catch {
    return false;
  }
}

function resolveCanonicalResource(resource: string | undefined, base: string): string | null {
  const normalizedBase = base.replace(/\/+$/, "");
  const canonical = `${normalizedBase}/mcp`;
  if (!resource || resource.trim() === "") {
    return canonical;
  }
  const trimmed = resource.trim().replace(/\/+$/, "");
  if (trimmed === canonical || trimmed === normalizedBase) {
    return canonical;
  }
  return null;
}

function normalizeAcceptedScope(scope: string | undefined): string | null {
  if (!scope || scope.trim() === "") {
    return "mcp:read";
  }
  const scopes = scope
    .trim()
    .split(/\s+/)
    .filter((item) => item.length > 0);
  if (scopes.length === 0) {
    return "mcp:read";
  }
  for (const item of scopes) {
    if (!ALLOWED_OAUTH_SCOPES.has(item)) {
      return null;
    }
  }
  return "mcp:read";
}

type BasicClientAuthResult =
  | {
      ok: true;
      hasBasicHeader: false;
      clientId?: undefined;
      rawClientId?: undefined;
      clientSecret?: undefined;
      rawClientSecret?: undefined;
    }
  | {
      ok: true;
      hasBasicHeader: true;
      clientId: string;
      rawClientId: string;
      clientSecret?: string;
      rawClientSecret?: string;
    }
  | { ok: false };

function decodeBasicAuthComponent(raw: string): string {
  try {
    return decodeURIComponent(raw.replace(/\+/g, " "));
  } catch {
    return raw;
  }
}

function extractBasicAuthCredentials(req: Request): BasicClientAuthResult {
  const header = req.header("Authorization");
  if (!header) return { ok: true, hasBasicHeader: false };
  const match = /^Basic\s+([A-Za-z0-9+/]+=*)$/i.exec(header.trim());
  const encoded = match?.[1];
  if (!encoded || encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    return { ok: false };
  }
  const decodedBuffer = Buffer.from(encoded, "base64");
  if (decodedBuffer.toString("base64").replace(/=+$/, "") !== encoded.replace(/=+$/, "")) {
    return { ok: false };
  }
  try {
    const decoded = STRICT_UTF8_DECODER.decode(decodedBuffer);
    const colonIndex = decoded.indexOf(":");
    if (colonIndex <= 0) return { ok: false };
    const rawClientId = decoded.slice(0, colonIndex);
    const rawClientSecret = decoded.slice(colonIndex + 1);
    const clientId = decodeBasicAuthComponent(rawClientId);
    const clientSecret = decodeBasicAuthComponent(rawClientSecret);
    if (clientId.length === 0) return { ok: false };
    return {
      ok: true,
      hasBasicHeader: true,
      clientId,
      rawClientId,
      ...(clientSecret.length > 0 ? { clientSecret } : {}),
      ...(rawClientSecret.length > 0 ? { rawClientSecret } : {}),
    };
  } catch {
    return { ok: false };
  }
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function consentHtml(p: {
  clientId: string;
  clientName: string;
  redirectUri: string;
  state: string;
  scope: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  resource: string;
}): string {
  const brand = getBranding();
  const displayName = brand.serviceName === "JP Bids" ? brand.serviceTitle : brand.serviceName;
  const subLine = displayName.includes("官公需入札ワークスペース")
    ? "日本の官公需入札検索 MCP サーバー<br>Japanese Government Procurement MCP Server"
    : `官公需入札ワークスペース (${esc(brand.serviceShortName)}) — 日本の官公需入札検索 MCP サーバー<br>Japanese Government Procurement MCP Server`;
  return `<!DOCTYPE html>
<html lang="ja">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Authorize — ${esc(displayName)}</title>
<style>
body{font-family:system-ui,sans-serif;max-width:400px;margin:4rem auto;padding:0 1rem;color:#1a1a1a}
h1{font-size:1.3rem;margin-bottom:.3rem}.sub{color:#666;font-size:.85rem;margin-bottom:1.5rem}
.card{background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:1.2rem;margin:1rem 0}
.scope{display:inline-block;background:#dbeafe;color:#1d4ed8;padding:2px 8px;border-radius:4px;font-size:.85rem}
.actions{display:flex;gap:.5rem;margin-top:1.5rem}
button{padding:.6rem 1.4rem;border-radius:6px;border:1px solid #d1d5db;cursor:pointer;font-size:.95rem}
.allow{background:#2563eb;color:#fff;border:none}.allow:hover{background:#1d4ed8}
.deny{background:#fff}.deny:hover{background:#f3f4f6}
</style></head>
<body>
<h1>${esc(displayName)}</h1>
<p class="sub">${subLine}</p>
<div class="card">
<p><strong>${esc(p.clientName)}</strong> が ${esc(displayName)} へのアクセスを求めています。<br>
<strong>${esc(p.clientName)}</strong> is requesting access to ${esc(displayName)}.</p>
<p style="margin:.8rem 0 0"><span class="scope">${esc(p.scope)}</span></p>
<p style="color:#666;font-size:.85rem;margin-top:.8rem">入札情報への読み取り専用アクセスを許可します。個人情報は収集しません。<br>
Read-only access to Japanese government procurement bid data. No personal data is collected.</p>
<p style="color:#666;font-size:.78rem;margin-top:.6rem">※スグクル株式会社による独立運営サービスであり、日本国政府・中小企業庁（KKJ）の公式サービスではありません。<br>
Independently operated by Sugukuru Inc.; not an official government or SME Agency (KKJ) service.</p>
</div>
<form method="POST" action="/oauth/authorize">
<input type="hidden" name="client_id" value="${esc(p.clientId)}">
<input type="hidden" name="redirect_uri" value="${esc(p.redirectUri)}">
<input type="hidden" name="state" value="${esc(p.state)}">
<input type="hidden" name="scope" value="${esc(p.scope)}">
<input type="hidden" name="code_challenge" value="${esc(p.codeChallenge)}">
<input type="hidden" name="code_challenge_method" value="${esc(p.codeChallengeMethod)}">
<input type="hidden" name="resource" value="${esc(p.resource)}">
<div class="actions">
<button type="submit" name="action" value="allow" class="allow">許可する / Allow</button>
<button type="submit" name="action" value="deny" class="deny">拒否 / Deny</button>
</div></form></body></html>`;
}

/**
 * OAuth 2.0ルーターを生成する
 * Create OAuth 2.0 Express router
 * Buat router Express OAuth 2.0
 */
export function createOAuthRouter(secret: string): Router {
  return createOAuthRouterWithStore(secret, new MemoryOAuthStore());
}

export function createOAuthRouterWithStore(secret: string, store: OAuthStore): Router {
  const router = Router();
  router.use("/oauth", oauthRateLimit(store));
  router.use("/oauth", express.json({ limit: "64kb" }));
  router.use("/oauth", express.urlencoded({ extended: false }));

  // --- Protected Resource Metadata (RFC 9728) ---
  const resourceMeta = (req: Request, res: Response) => {
    const base = getBaseUrl(req);
    res.json({
      resource: `${base}/mcp`,
      authorization_servers: [base],
      scopes_supported: ["mcp:read"],
      bearer_methods_supported: ["header"],
    });
  };
  router.get("/.well-known/oauth-protected-resource/mcp", resourceMeta);
  router.get("/.well-known/oauth-protected-resource", resourceMeta);

  // --- Authorization Server Metadata (RFC 8414) ---
  router.get("/.well-known/oauth-authorization-server", (req: Request, res: Response) => {
    const base = getBaseUrl(req);
    res.json({
      issuer: base,
      authorization_endpoint: `${base}/oauth/authorize`,
      token_endpoint: `${base}/oauth/token`,
      registration_endpoint: `${base}/oauth/register`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      token_endpoint_auth_methods_supported: [...SUPPORTED_TOKEN_ENDPOINT_AUTH_METHODS],
      code_challenge_methods_supported: ["S256"],
      scopes_supported: ["mcp:read"],
      client_id_metadata_document_supported: false,
    });
  });

  // --- Dynamic Client Registration (RFC 7591) ---
  router.post("/oauth/register", async (req: Request, res: Response) => {
    if (typeof req.body !== "object" || req.body === null || Array.isArray(req.body)) {
      res.status(400).json({
        error: "invalid_client_metadata",
        error_description: "JSON object body is required",
      });
      return;
    }
    const body = asPlainRecord(req.body);
    if (body.client_name !== undefined && typeof body.client_name !== "string") {
      res.status(400).json({
        error: "invalid_client_metadata",
        error_description: "client_name must be a string",
      });
      return;
    }
    const clientName =
      typeof body.client_name === "string" && body.client_name.trim().length > 0
        ? body.client_name.trim()
        : "MCP Client";
    const rawRedirectUris = body.redirect_uris;

    if (clientName.length > 120) {
      res.status(400).json({
        error: "invalid_client_metadata",
        error_description: "client_name is too long",
      });
      return;
    }
    if (
      !Array.isArray(rawRedirectUris) ||
      rawRedirectUris.length === 0 ||
      rawRedirectUris.length > 10
    ) {
      res
        .status(400)
        .json({ error: "invalid_client_metadata", error_description: "redirect_uris is required" });
      return;
    }
    const redirectUris: string[] = [];
    for (const uri of rawRedirectUris) {
      if (typeof uri !== "string" || uri.length > 2048 || !isValidRedirectUri(uri)) {
        res.status(400).json({
          error: "invalid_redirect_uri",
          error_description: "Invalid redirect URI",
        });
        return;
      }
      redirectUris.push(uri);
    }

    let authMethod: TokenEndpointAuthMethod = "none";
    if (body.token_endpoint_auth_method !== undefined) {
      if (
        typeof body.token_endpoint_auth_method !== "string" ||
        !SUPPORTED_TOKEN_AUTH_METHOD_SET.has(body.token_endpoint_auth_method)
      ) {
        res.status(400).json({
          error: "invalid_client_metadata",
          error_description: "Unsupported token_endpoint_auth_method",
        });
        return;
      }
      authMethod = body.token_endpoint_auth_method as TokenEndpointAuthMethod;
    }

    if (body.grant_types !== undefined) {
      if (
        !Array.isArray(body.grant_types) ||
        body.grant_types.length === 0 ||
        !body.grant_types.every((g) => g === "authorization_code" || g === "refresh_token") ||
        !body.grant_types.includes("authorization_code")
      ) {
        res.status(400).json({
          error: "invalid_client_metadata",
          error_description: "Unsupported grant_types",
        });
        return;
      }
    }

    if (body.response_types !== undefined) {
      if (
        !Array.isArray(body.response_types) ||
        body.response_types.length === 0 ||
        !body.response_types.every((r) => r === "code")
      ) {
        res.status(400).json({
          error: "invalid_client_metadata",
          error_description: "Unsupported response_types",
        });
        return;
      }
    }

    if (body.scope !== undefined) {
      if (typeof body.scope !== "string" || normalizeAcceptedScope(body.scope) === null) {
        res.status(400).json({
          error: "invalid_client_metadata",
          error_description: "Unsupported scope",
        });
        return;
      }
    }

    const rawClientSecret =
      authMethod === "client_secret_post" || authMethod === "client_secret_basic"
        ? generateId()
        : undefined;
    const client = await store.registerClient({
      clientName,
      redirectUris,
      tokenEndpointAuthMethod: authMethod,
      ...(rawClientSecret ? { clientSecretHash: hashClientSecret(rawClientSecret) } : {}),
    });
    if (rawClientSecret) {
      res.set("Cache-Control", "no-store").set("Pragma", "no-cache");
    }
    res.status(201).json({
      client_id: client.clientId,
      ...(rawClientSecret
        ? {
            client_secret: rawClientSecret,
            client_secret_expires_at: client.expiresAt,
          }
        : {}),
      client_name: client.clientName,
      redirect_uris: client.redirectUris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: authMethod,
      client_id_issued_at: client.issuedAt,
      client_id_expires_at: client.expiresAt,
    });
  });

  // --- Authorization Endpoint ---
  router.get("/oauth/authorize", async (req: Request, res: Response) => {
    const q = asPlainRecord(req.query);
    const clientIdP = readOptionalStringParam(q, "client_id");
    const redirectUriP = readOptionalStringParam(q, "redirect_uri");
    const stateP = readOptionalStringParam(q, "state");
    const scopeP = readOptionalStringParam(q, "scope");
    const challengeP = readOptionalStringParam(q, "code_challenge");
    const methodP = readOptionalStringParam(q, "code_challenge_method");
    const responseTypeP = readOptionalStringParam(q, "response_type");
    const resourceP = readOptionalStringParam(q, "resource");

    if (
      !clientIdP.ok ||
      !redirectUriP.ok ||
      !stateP.ok ||
      !scopeP.ok ||
      !challengeP.ok ||
      !methodP.ok ||
      !responseTypeP.ok ||
      !resourceP.ok
    ) {
      res.status(400).json({
        error: "invalid_request",
        error_description: "Duplicate or malformed query parameter",
      });
      return;
    }

    const client_id = clientIdP.value;
    const redirect_uri = redirectUriP.value;
    const state = stateP.value;
    const scope = scopeP.value;
    const code_challenge = challengeP.value;
    const code_challenge_method = methodP.value;
    const response_type = responseTypeP.value;
    const resource = resourceP.value;

    const base = getBaseUrl(req);
    const canonicalResource = resolveCanonicalResource(resource, base);
    const normalizedScope = normalizeAcceptedScope(scope);

    if (response_type !== "code") {
      res.status(400).json({ error: "unsupported_response_type" });
      return;
    }
    const client = await validateRegisteredClient(store, client_id, redirect_uri);
    if (!client) {
      res.status(400).json({ error: "invalid_client" });
      return;
    }
    if (!redirect_uri || !isValidRedirectUri(redirect_uri)) {
      res.status(400).json({ error: "invalid_request", error_description: "Invalid redirect_uri" });
      return;
    }
    if (!code_challenge || code_challenge_method !== "S256") {
      res
        .status(400)
        .json({ error: "invalid_request", error_description: "PKCE with S256 is required" });
      return;
    }
    if (!normalizedScope || !canonicalResource) {
      res
        .status(400)
        .json({ error: "invalid_request", error_description: "Invalid scope or resource" });
      return;
    }

    res.type("html").send(
      consentHtml({
        clientId: client.clientId,
        clientName: client.clientName,
        redirectUri: redirect_uri,
        state: state || "",
        scope: normalizedScope,
        codeChallenge: code_challenge,
        codeChallengeMethod: code_challenge_method,
        resource: canonicalResource,
      }),
    );
  });

  router.post("/oauth/authorize", async (req: Request, res: Response) => {
    const body = asPlainRecord(req.body);
    const clientIdP = readOptionalStringParam(body, "client_id");
    const redirectUriP = readOptionalStringParam(body, "redirect_uri");
    const stateP = readOptionalStringParam(body, "state");
    const scopeP = readOptionalStringParam(body, "scope");
    const challengeP = readOptionalStringParam(body, "code_challenge");
    const methodP = readOptionalStringParam(body, "code_challenge_method");
    const actionP = readOptionalStringParam(body, "action");
    const resourceP = readOptionalStringParam(body, "resource");

    if (
      !clientIdP.ok ||
      !redirectUriP.ok ||
      !stateP.ok ||
      !scopeP.ok ||
      !challengeP.ok ||
      !methodP.ok ||
      !actionP.ok ||
      !resourceP.ok
    ) {
      res.status(400).json({ error: "invalid_request" });
      return;
    }

    const client_id = clientIdP.value;
    const redirect_uri = redirectUriP.value;
    const state = stateP.value;
    const scope = scopeP.value;
    const code_challenge = challengeP.value;
    const code_challenge_method = methodP.value;
    const action = actionP.value;
    const resource = resourceP.value;

    const base = getBaseUrl(req);
    const canonicalResource = resolveCanonicalResource(resource, base);
    const normalizedScope = normalizeAcceptedScope(scope);
    const client = await validateRegisteredClient(store, client_id, redirect_uri);
    if (!client) {
      res.status(400).json({ error: "invalid_client" });
      return;
    }

    if (!redirect_uri || !isValidRedirectUri(redirect_uri)) {
      res.status(400).json({ error: "invalid_request" });
      return;
    }
    if (code_challenge_method !== "S256" || !code_challenge) {
      res.status(400).json({ error: "invalid_request" });
      return;
    }
    if (!normalizedScope || !canonicalResource) {
      res.status(400).json({ error: "invalid_request" });
      return;
    }

    if (action === "deny") {
      const url = new URL(redirect_uri);
      url.searchParams.set("error", "access_denied");
      url.searchParams.set("iss", base);
      if (state) url.searchParams.set("state", state);
      res.redirect(url.toString());
      return;
    }
    if (action !== "allow") {
      res
        .status(400)
        .json({ error: "invalid_request", error_description: "Invalid consent action" });
      return;
    }

    const codeJti = generateId();
    await store.storeAuthorizationCode({
      jti: codeJti,
      clientId: client.clientId,
      redirectUri: redirect_uri,
      scope: normalizedScope,
      resource: canonicalResource,
      codeChallenge: code_challenge,
      codeChallengeMethod: "S256",
      expiresAt: Math.floor(Date.now() / 1000) + 300,
      consumedAt: null,
    });
    const code = signJwt(
      {
        iss: base,
        aud: `${base}/oauth/token`,
        jti: codeJti,
        type: "authorization_code",
        client_id: client.clientId,
        redirect_uri: redirect_uri || "",
        scope: normalizedScope,
        code_challenge: code_challenge || "",
        code_challenge_method: code_challenge_method || "S256",
        resource: canonicalResource,
      },
      secret,
      300,
    );

    const url = new URL(redirect_uri);
    url.searchParams.set("code", code);
    url.searchParams.set("iss", base);
    if (state) url.searchParams.set("state", state);
    res.redirect(url.toString());
  });

  // --- Token Endpoint ---
  router.post("/oauth/token", async (req: Request, res: Response) => {
    const body = asPlainRecord(req.body);
    const grantTypeP = readOptionalStringParam(body, "grant_type");
    if (!grantTypeP.ok) {
      res.status(400).json({ error: "invalid_request" });
      return;
    }
    const grantType = grantTypeP.value;

    if (grantType === "authorization_code") {
      await handleAuthCodeGrant(req, res, body, secret, store);
    } else if (grantType === "refresh_token") {
      await handleRefreshGrant(req, res, body, secret, store);
    } else {
      res.status(400).json({ error: "unsupported_grant_type" });
    }
  });

  return router;
}

function oauthRateLimit(store: OAuthStore) {
  const windowMs = parsePositiveInteger(process.env.JP_BIDS_OAUTH_RATE_LIMIT_WINDOW_MS, 60_000);
  const maxRequests = parsePositiveInteger(process.env.JP_BIDS_OAUTH_RATE_LIMIT_MAX, 60);
  return async (req: Request, res: Response, next: NextFunction) => {
    const rateKey = resolveOAuthRateLimitKey(req);
    const allowed = await store.consumeRateLimit(rateKey, windowMs, maxRequests);
    if (!allowed) {
      res.status(429).json({ error: "rate_limited" });
      return;
    }
    next();
  };
}

function parsePositiveInteger(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

async function verifyTokenEndpointClientCredentials(params: {
  res: Response;
  store: OAuthStore;
  expectedClientId: string;
  bodyClientId: string | undefined;
  bodyClientSecret: string | undefined;
  basicAuth: Extract<BasicClientAuthResult, { ok: true }>;
}): Promise<boolean> {
  const { res, store, expectedClientId, bodyClientId, bodyClientSecret, basicAuth } = params;
  if (!expectedClientId) {
    res.status(400).json({ error: "invalid_grant", error_description: "Missing client_id" });
    return false;
  }

  const resolvedBasicClientId = basicAuth.hasBasicHeader
    ? basicAuth.clientId === expectedClientId
      ? basicAuth.clientId
      : basicAuth.rawClientId === expectedClientId
        ? basicAuth.rawClientId
        : basicAuth.clientId
    : undefined;
  const effectiveClientId = bodyClientId || resolvedBasicClientId;

  if (effectiveClientId && effectiveClientId !== expectedClientId) {
    res.status(400).json({ error: "invalid_grant", error_description: "client_id mismatch" });
    return false;
  }

  const registeredClient = await store.getClient(expectedClientId);
  if (!registeredClient) {
    if (basicAuth.hasBasicHeader) {
      res.set("WWW-Authenticate", 'Basic realm="oauth"');
    }
    res.status(401).json({
      error: "invalid_client",
      error_description: "Unknown or expired client",
    });
    return false;
  }

  const nonEmptyBodySecret =
    bodyClientSecret && bodyClientSecret.length > 0 ? bodyClientSecret : undefined;
  const providedSecret = basicAuth.clientSecret ?? nonEmptyBodySecret;

  if (registeredClient.clientSecretHash) {
    const matchesDecoded =
      Boolean(providedSecret) &&
      verifyClientSecretHash(providedSecret as string, registeredClient.clientSecretHash);
    const matchesRawBasic =
      basicAuth.hasBasicHeader &&
      basicAuth.rawClientId === registeredClient.clientId &&
      Boolean(basicAuth.rawClientSecret) &&
      verifyClientSecretHash(
        basicAuth.rawClientSecret as string,
        registeredClient.clientSecretHash,
      );
    if (
      !effectiveClientId ||
      effectiveClientId !== registeredClient.clientId ||
      (!matchesDecoded && !matchesRawBasic)
    ) {
      if (
        basicAuth.hasBasicHeader ||
        registeredClient.tokenEndpointAuthMethod === "client_secret_basic"
      ) {
        res.set("WWW-Authenticate", 'Basic realm="oauth"');
      }
      res.status(401).json({
        error: "invalid_client",
        error_description: "Client authentication failed",
      });
      return false;
    }
    return true;
  }

  if (providedSecret !== undefined || basicAuth.rawClientSecret !== undefined) {
    if (basicAuth.hasBasicHeader) {
      res.set("WWW-Authenticate", 'Basic realm="oauth"');
    }
    res.status(401).json({
      error: "invalid_client",
      error_description: "Client was not issued a client_secret",
    });
    return false;
  }

  return true;
}

async function handleAuthCodeGrant(
  req: Request,
  res: Response,
  body: Record<string, unknown>,
  secret: string,
  store: OAuthStore,
): Promise<void> {
  const codeP = readOptionalStringParam(body, "code");
  const verifierP = readOptionalStringParam(body, "code_verifier");
  const clientIdP = readOptionalStringParam(body, "client_id");
  const clientSecretP = readOptionalStringParam(body, "client_secret");
  const redirectUriP = readOptionalStringParam(body, "redirect_uri");
  const resourceP = readOptionalStringParam(body, "resource");
  if (
    !codeP.ok ||
    !verifierP.ok ||
    !clientIdP.ok ||
    !clientSecretP.ok ||
    !redirectUriP.ok ||
    !resourceP.ok
  ) {
    res.status(400).json({ error: "invalid_request" });
    return Promise.resolve();
  }
  const code = codeP.value;
  const code_verifier = verifierP.value;
  const client_id = clientIdP.value;
  const client_secret = clientSecretP.value;
  const redirect_uri = redirectUriP.value;
  const resource = resourceP.value;

  const basicAuth = extractBasicAuthCredentials(req);
  if (!basicAuth.ok) {
    res.status(401).set("WWW-Authenticate", 'Basic realm="oauth"').json({
      error: "invalid_client",
      error_description: "Malformed HTTP Basic client credentials",
    });
    return Promise.resolve();
  }
  if (
    basicAuth.hasBasicHeader &&
    client_id &&
    basicAuth.clientId !== client_id &&
    basicAuth.rawClientId !== client_id
  ) {
    res.status(400).json({
      error: "invalid_request",
      error_description: "client_id mismatch between Authorization header and body",
    });
    return Promise.resolve();
  }
  if (basicAuth.clientSecret && client_secret && client_secret.length > 0) {
    res.status(400).json({
      error: "invalid_request",
      error_description: "Multiple client authentication mechanisms must not be used",
    });
    return Promise.resolve();
  }

  if (!code || !code_verifier) {
    res
      .status(400)
      .json({ error: "invalid_request", error_description: "code and code_verifier are required" });
    return Promise.resolve();
  }

  const payload = verifyJwt(code, secret);
  if (!payload || payload.type !== "authorization_code") {
    res
      .status(400)
      .json({ error: "invalid_grant", error_description: "Invalid or expired authorization code" });
    return Promise.resolve();
  }

  const payloadClientId = typeof payload.client_id === "string" ? payload.client_id : "";
  if (
    !(await verifyTokenEndpointClientCredentials({
      res,
      store,
      expectedClientId: payloadClientId,
      bodyClientId: client_id,
      bodyClientSecret: client_secret,
      basicAuth,
    }))
  ) {
    return;
  }
  const effectiveClientId =
    client_id ||
    (basicAuth.hasBasicHeader && basicAuth.rawClientId === payloadClientId
      ? basicAuth.rawClientId
      : basicAuth.clientId);

  const jti = typeof payload.jti === "string" ? payload.jti : "";
  const storedCode = await store.consumeAuthorizationCode(jti);
  if (!storedCode) {
    res
      .status(400)
      .json({ error: "invalid_grant", error_description: "Authorization code is invalid or used" });
    return;
  }

  if (!verifyPkceS256(code_verifier, storedCode.codeChallenge)) {
    res.status(400).json({ error: "invalid_grant", error_description: "PKCE verification failed" });
    return;
  }

  if (redirect_uri && redirect_uri !== storedCode.redirectUri) {
    res.status(400).json({ error: "invalid_grant", error_description: "redirect_uri mismatch" });
    return;
  }
  if (effectiveClientId && effectiveClientId !== storedCode.clientId) {
    res.status(400).json({ error: "invalid_grant", error_description: "client_id mismatch" });
    return;
  }

  const base = getBaseUrl(req);
  if (resource && resolveCanonicalResource(resource, base) !== storedCode.resource) {
    res.status(400).json({ error: "invalid_target", error_description: "resource mismatch" });
    return;
  }
  if (payload.iss !== base || payload.aud !== `${base}/oauth/token`) {
    res
      .status(400)
      .json({ error: "invalid_grant", error_description: "issuer or audience mismatch" });
    return;
  }
  const sub = storedCode.clientId;
  const scope = storedCode.scope;
  const accessJti = generateId();
  const refreshJti = generateId();
  const refreshFamilyId = generateId();

  const accessToken = signJwt(
    {
      iss: base,
      sub,
      aud: storedCode.resource,
      scope,
      type: "access_token",
      jti: accessJti,
      resource: storedCode.resource,
    },
    secret,
    3600,
  );
  await store.storeRefreshToken({
    jti: refreshJti,
    familyId: refreshFamilyId,
    clientId: storedCode.clientId,
    subject: sub,
    scope,
    resource: storedCode.resource,
    expiresAt: Math.floor(Date.now() / 1000) + 30 * 24 * 3600,
    consumedAt: null,
  });
  const refreshToken = signJwt(
    {
      iss: base,
      sub,
      aud: storedCode.resource,
      scope,
      type: "refresh_token",
      jti: refreshJti,
      family_id: refreshFamilyId,
      resource: storedCode.resource,
    },
    secret,
    30 * 24 * 3600,
  );

  res.set("Cache-Control", "no-store").set("Pragma", "no-cache").json({
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: 3600,
    refresh_token: refreshToken,
    scope,
  });
  return Promise.resolve();
}

async function handleRefreshGrant(
  req: Request,
  res: Response,
  body: Record<string, unknown>,
  secret: string,
  store: OAuthStore,
): Promise<void> {
  const refreshP = readOptionalStringParam(body, "refresh_token");
  const clientIdP = readOptionalStringParam(body, "client_id");
  const clientSecretP = readOptionalStringParam(body, "client_secret");
  const resourceP = readOptionalStringParam(body, "resource");
  if (!refreshP.ok || !clientIdP.ok || !clientSecretP.ok || !resourceP.ok) {
    res.status(400).json({ error: "invalid_request" });
    return Promise.resolve();
  }
  const refresh_token = refreshP.value;
  const client_id = clientIdP.value;
  const client_secret = clientSecretP.value;
  const resource = resourceP.value;

  const basicAuth = extractBasicAuthCredentials(req);
  if (!basicAuth.ok) {
    res.status(401).set("WWW-Authenticate", 'Basic realm="oauth"').json({
      error: "invalid_client",
      error_description: "Malformed HTTP Basic client credentials",
    });
    return Promise.resolve();
  }
  if (
    basicAuth.hasBasicHeader &&
    client_id &&
    basicAuth.clientId !== client_id &&
    basicAuth.rawClientId !== client_id
  ) {
    res.status(400).json({
      error: "invalid_request",
      error_description: "client_id mismatch between Authorization header and body",
    });
    return Promise.resolve();
  }
  if (basicAuth.clientSecret && client_secret && client_secret.length > 0) {
    res.status(400).json({
      error: "invalid_request",
      error_description: "Multiple client authentication mechanisms must not be used",
    });
    return Promise.resolve();
  }

  if (!refresh_token) {
    res
      .status(400)
      .json({ error: "invalid_request", error_description: "refresh_token is required" });
    return Promise.resolve();
  }

  const payload = verifyJwt(refresh_token, secret);
  if (!payload || payload.type !== "refresh_token") {
    res
      .status(400)
      .json({ error: "invalid_grant", error_description: "Invalid or expired refresh token" });
    return Promise.resolve();
  }
  const base = getBaseUrl(req);
  if (payload.iss !== base || typeof payload.aud !== "string") {
    res
      .status(400)
      .json({ error: "invalid_grant", error_description: "issuer or audience mismatch" });
    return Promise.resolve();
  }

  const payloadClientId = typeof payload.sub === "string" ? payload.sub : "";
  if (
    !(await verifyTokenEndpointClientCredentials({
      res,
      store,
      expectedClientId: payloadClientId,
      bodyClientId: client_id,
      bodyClientSecret: client_secret,
      basicAuth,
    }))
  ) {
    return Promise.resolve();
  }
  const effectiveClientId =
    client_id ||
    (basicAuth.hasBasicHeader && basicAuth.rawClientId === payloadClientId
      ? basicAuth.rawClientId
      : basicAuth.clientId);

  const jti = typeof payload.jti === "string" ? payload.jti : "";
  const consumed = await store.consumeRefreshToken(jti);
  if (consumed.status !== "ok") {
    res.status(400).json({
      error: "invalid_grant",
      error_description:
        consumed.status === "reused"
          ? "Refresh token reuse detected"
          : "Invalid or expired refresh token",
    });
    return Promise.resolve();
  }
  if (effectiveClientId && effectiveClientId !== consumed.record.clientId) {
    res.status(400).json({ error: "invalid_grant", error_description: "client_id mismatch" });
    return Promise.resolve();
  }
  if (resource && resolveCanonicalResource(resource, base) !== consumed.record.resource) {
    res.status(400).json({ error: "invalid_target", error_description: "resource mismatch" });
    return Promise.resolve();
  }

  const sub = consumed.record.subject;
  const scope = consumed.record.scope;
  const accessJti = generateId();
  const refreshJti = generateId();

  const accessToken = signJwt(
    {
      iss: base,
      sub,
      aud: consumed.record.resource,
      scope,
      type: "access_token",
      jti: accessJti,
      resource: consumed.record.resource,
    },
    secret,
    3600,
  );
  await store.storeRefreshToken({
    jti: refreshJti,
    familyId: consumed.record.familyId,
    clientId: consumed.record.clientId,
    subject: sub,
    scope,
    resource: consumed.record.resource,
    expiresAt: Math.floor(Date.now() / 1000) + 30 * 24 * 3600,
    consumedAt: null,
  });
  const newRefresh = signJwt(
    {
      iss: base,
      sub,
      aud: consumed.record.resource,
      scope,
      type: "refresh_token",
      jti: refreshJti,
      family_id: consumed.record.familyId,
      resource: consumed.record.resource,
    },
    secret,
    30 * 24 * 3600,
  );

  res.set("Cache-Control", "no-store").set("Pragma", "no-cache").json({
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: 3600,
    refresh_token: newRefresh,
    scope,
  });
  return Promise.resolve();
}

async function validateRegisteredClient(
  store: OAuthStore,
  clientId: string | undefined,
  redirectUri: string | undefined,
): Promise<OAuthClientRecord | null> {
  if (!clientId || !redirectUri) return null;
  const client = await store.getClient(clientId);
  if (!client) return null;
  return client.redirectUris.includes(redirectUri) ? client : null;
}
