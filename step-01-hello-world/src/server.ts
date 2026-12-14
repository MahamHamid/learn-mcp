import { McpServer } from "@modelcontextprotocol/server";

// The factory: createMcpHandler calls this once for EVERY request, so each
// request gets its own fresh McpServer and no request can see another's state.
// Never create the McpServer at module level.
export function createServer(): McpServer {
	const server = new McpServer({
		name: "learn-mcp-step-01",
		version: "0.1.0",
	});

	// Tools (greet, get_time) are registered here in Prompt 3.

	return server;
}
