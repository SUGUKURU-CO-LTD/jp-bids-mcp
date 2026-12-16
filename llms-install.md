# JP Bids MCP — Agent & Cline Installation Guide (`llms-install.md`)

Use this guide to install and verify **JP Bids MCP** (`jp-bids-mcp`) in Cline or other MCP-compatible coding agents.

## Prerequisites

- **Node.js 20+** (for local `stdio` via `npx`) — or zero local dependencies if connecting to the hosted remote endpoint.
- **No API key, account registration, or paid plan is required.** All 7 public tools (`JP_BIDS_PROFILE=public_mvp`) are 100% free and read-only.

## Option 1: Recommended for Cline (Local `stdio` — Zero Auth)

Add the following entry to your Cline MCP settings file (`cline_mcp_settings.json`):

```json
{
  "mcpServers": {
    "jp-bids": {
      "command": "npx",
      "args": ["-y", "jp-bids-mcp"],
      "env": {
        "JP_BIDS_PROFILE": "public_mvp"
      },
      "disabled": false,
      "autoApprove": []
    }
  }
}
```

> **Windows note:** If Cline cannot spawn `npx` directly in your Windows environment, use `cmd` as the command:
>
> ```json
> {
>   "mcpServers": {
>     "jp-bids": {
>       "command": "cmd",
>       "args": ["/c", "npx", "-y", "jp-bids-mcp"],
>       "env": {
>         "JP_BIDS_PROFILE": "public_mvp"
>       },
>       "disabled": false,
>       "autoApprove": []
>     }
>   }
> }
> ```

## Option 2: Hosted Remote Streamable HTTP (1-Click OAuth 2.0)

If your MCP client supports remote Streamable HTTP with OAuth 2.0 Dynamic Client Registration (RFC 7591 DCR + PKCE `S256`; `client_id_metadata_document_supported: false`):

- **URL:** `https://mcp.bid-jp.com/mcp`
- **Discovery (SEP-2127 Server Card):** `https://mcp.bid-jp.com/.well-known/mcp.json`, `https://mcp.bid-jp.com/.well-known/mcp-server-card`, `https://mcp.bid-jp.com/mcp/server-card`
- **Transport in Cline:** `streamableHttp`
- **Authentication:** OAuth 2.0 DCR + PKCE `S256` (`scope: mcp:read`) — 1-click Allow/Deny consent screen with no signup or API key required.

```json
{
  "mcpServers": {
    "jp-bids": {
      "type": "streamableHttp",
      "url": "https://mcp.bid-jp.com/mcp",
      "disabled": false,
      "autoApprove": []
    }
  }
}
```

## Other Official Client Configurations (Streamable HTTP)

- **Claude Code CLI:**
  ```bash
  claude mcp add --transport http jp-bids https://mcp.bid-jp.com/mcp
  ```
- **Claude Code / Portable Project Config (`.mcp.json`):** `{ "mcpServers": { "jp-bids": { "type": "http", "url": "https://mcp.bid-jp.com/mcp" } } }`
- **VS Code / GitHub Copilot (`.vscode/mcp.json`):** `{ "servers": { "jp-bids": { "type": "http", "url": "https://mcp.bid-jp.com/mcp" } } }`
- **Cursor (`.cursor/mcp.json`):** `{ "mcpServers": { "jp-bids": { "url": "https://mcp.bid-jp.com/mcp" } } }`
- **Windsurf (`mcp_config.json`):** `{ "mcpServers": { "jp-bids": { "serverUrl": "https://mcp.bid-jp.com/mcp" } } }`

## Verification Steps

Avoid sending high-volume bursts to the upstream KKJ API during verification.

1. Confirm the package downloads and prints its version (e.g., `0.10.3`):
   ```bash
   npx -y jp-bids-mcp --version
   ```
2. Confirm the 7 read-only public tools are registered (`tools/list`):
   - `search_bids`
   - `list_recent_bids`
   - `get_bid_detail`
   - `rank_bids`
   - `extract_bid_requirements`
   - `export_bid_shortlist`
   - `search_bids_app`
3. Optional single smoke query (calls KKJ once):
   - Tool: `list_recent_bids`
   - Arguments: `{ "prefecture": "東京都", "days": 7, "limit": 3 }`

## Safety & Data Policy

- **Read-only & Free (`public_mvp`):** Queries public Japanese government procurement metadata from the Small and Medium Enterprise Agency KKJ Search API (`https://www.kkj.go.jp/s/help/notes/`).
- **No external writes or bid submission:** Never modifies external systems, never submits bids or applications on the user's behalf, never stores attachment PDFs server-side, and executes zero runtime Stripe/billing calls in `public_mvp`.
- **Independent operator:** Developed and operated by Sugukuru Inc. (スグクル株式会社); not an official service of, or affiliated with, the Japanese Government or the Small and Medium Enterprise Agency (KKJ).
