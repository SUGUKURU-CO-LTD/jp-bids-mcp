# ADR-0009: Server Metadata

## Status

Accepted

## Decision

Ship both `server.json` for MCP Registry publishing and a static `.well-known/mcp-server.json` for discovery experiments.

## Rationale

Registry metadata is the official publishing path. The `.well-known` file is cheap, static, and useful for early discovery patterns without becoming business logic.

## Update (2026-12)

To align with **SEP-2127 (MCP Server Cards)** (`https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json`) and Registry schema `2025-12-11` (`websiteUrl`, `icons`), JP Bids MCP `0.10.3` additionally serves the SEP-2127 static Server Card at `/.well-known/mcp-server-card`, `/.well-known/mcp.json`, and `/mcp/server-card` (plus static `public/.well-known/mcp.json`), while preserving `public/.well-known/mcp/server-card.json` and `public/.well-known/mcp-server.json` for backwards compatibility.
