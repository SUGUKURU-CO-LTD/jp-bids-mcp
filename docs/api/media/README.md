# JP Bids — Antigravity Plugin

Search, rank, inspect official notice URLs, and export 16-column CSV/JSON shortlists of Japanese government procurement notices (KKJ — 中小企業庁 官公需情報ポータルサイト) directly inside Antigravity.

## What's Included

- **Remote MCP Server (`mcp_config.json`)**: Connects over Streamable HTTP to `https://mcp.bid-jp.com/mcp` (1-click OAuth 2.0 DCR + PKCE S256, `mcp:read`, 100% free & read-only, 7 public tools + interactive AI Bid Workspace UI).
- **Skill (`skills/search-bids/SKILL.md`)**: Guides Japanese procurement searches across 47 prefectures and categories (`物品` / `工事` / `役務`), `bid_ref` selection preservation, requirement organization, and 16-column CSV verification.

## Data Source & Policies

- **Data Source**: Small and Medium Enterprise Agency KKJ Portal Search API (`https://www.kkj.go.jp/s/help/notes/`). Provided by Sugukuru Inc. (not an official government agency product).
- **Privacy Policy**: `https://mcp.bid-jp.com/privacy`
- **Terms of Service**: `https://mcp.bid-jp.com/terms`
- **Support / Feedback**: `https://mcp.bid-jp.com/feedback` · `mcp@bid-jp.com` · `https://github.com/SUGUKURU-CO-LTD/jp-bids-mcp/issues`
