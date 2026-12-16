import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { buildSep2127ServerCard } from "../src/lib/server-card.js";
import { VERSION } from "../src/lib/version.js";
import { createJpBidsServer } from "../src/mcp.js";

const outputPath = "public/.well-known/mcp/server-card.json";
const smitheryManifestPath = ".smithery/shttp/manifest.json";

const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
const server = createJpBidsServer({ profile: "public_mvp" });
const client = new Client({ name: "server-card-generator", version: VERSION });

await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
const [tools, resources, prompts] = await Promise.all([
  client.listTools(),
  client.listResources(),
  client.listPrompts(),
]);
await client.close();
await server.close();

const serverDescription =
  "官公需入札ワークスペース (JP Bids) — 中小企業庁KKJの官公需入札公告を検索・比較・要件整理・16列CSV出力できる完全無料・読み取り専用のMCPサーバー（公開7ツール＋AI Bid Workspace）。Free, read-only MCP for Japan's KKJ public procurement notices.";

const card = {
  serverInfo: {
    name: "JP Bids",
    title: "官公需入札ワークスペース (JP Bids)",
    version: VERSION,
    description: serverDescription,
  },
  authentication: {
    required: true,
    schemes: ["oauth2"],
    transports: {
      stdio: { required: false },
      streamable_http: { required: true },
    },
  },
  tools: tools.tools.map((tool) => ({
    name: tool.name,
    title: tool.title,
    description: tool.description,
    inputSchema: tool.inputSchema,
    outputSchema: tool.outputSchema ?? null,
    annotations: tool.annotations ?? {},
    _meta: tool._meta ?? {},
  })),
};

function formatBiomeCompatibleJson(rawJson: string): string {
  // Match Biome's compact single-line array formatting within lineWidth: 100
  return rawJson.replace(
    /(^|\n)(\s*"[^"]+": )\[\n\s+("(?:[^"\\]|\\.)*"(?:,\n\s+"(?:[^"\\]|\\.)*")*)\n\s*\](,?)/g,
    (full, lead: string, prefix: string, body: string, comma: string) => {
      const items = [...body.matchAll(/"(?:[^"\\]|\\.)*"/g)].map((hit) => hit[0]);
      const inline = `[${items.join(", ")}]`;
      const candidateLine = `${prefix}${inline}${comma}`;
      return candidateLine.length <= 100 ? `${lead}${candidateLine}` : full;
    },
  );
}

await writeFile(
  outputPath,
  `${formatBiomeCompatibleJson(JSON.stringify(card, null, 2))}\n`,
  "utf8",
);

const sep2127Card = buildSep2127ServerCard();
await writeFile(
  "public/.well-known/mcp.json",
  `${formatBiomeCompatibleJson(JSON.stringify(sep2127Card, null, 2))}\n`,
  "utf8",
);

try {
  const existingSmithery = JSON.parse(await readFile(smitheryManifestPath, "utf8")) as {
    payload?: {
      type?: string;
      stateful?: boolean;
      hasAuthAdapter?: boolean;
      serverCard?: Record<string, unknown>;
      source?: Record<string, unknown>;
    };
    artifacts?: Record<string, unknown>;
  };
  if (existingSmithery.payload) {
    existingSmithery.payload.serverCard = {
      serverInfo: card.serverInfo,
      tools: card.tools,
      resources: resources.resources,
      prompts: prompts.prompts,
    };
    await writeFile(
      smitheryManifestPath,
      `${formatBiomeCompatibleJson(JSON.stringify(existingSmithery, null, 2))}\n`,
      "utf8",
    );
  }
} catch {
  console.error(`[warn] Skipped syncing ${smitheryManifestPath}`);
}

try {
  execFileSync(
    process.execPath,
    [
      "node_modules/@biomejs/biome/bin/biome",
      "format",
      "--write",
      outputPath,
      smitheryManifestPath,
    ],
    { stdio: "inherit" },
  );
} catch {
  console.error("[warn] Biome native binary unavailable on this host; kept pre-formatted JSON.");
}
console.error(`Generated ${outputPath} and synced ${smitheryManifestPath}`);
