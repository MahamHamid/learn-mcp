import { env } from "cloudflare:workers";
import { createMcpHandler } from "agents/mcp/server";
import { createServer } from "./server.ts";

// Built once, when the Worker starts. The handler holds no request data:
// it only knows to call createServer for each request that reaches /mcp.
// env.NOTES is a connection to the shared KV store, not a copy of the notes.
const mcpHandler = createMcpHandler(() => createServer(env.NOTES), { route: "/mcp" });

// Cloudflare wants an object with a fetch() method as the default export,
// not the handler itself.
export default {
	fetch(request, env, ctx) {
		return mcpHandler(request, env, ctx);
	},
} satisfies ExportedHandler;
