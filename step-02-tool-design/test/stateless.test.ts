import { exports } from "cloudflare:workers";
import { expect, it } from "vitest";

// The 2026-07-28 spec has no handshake: every request carries its own
// protocol version, client info and capabilities in _meta.
const META = {
	"io.modelcontextprotocol/protocolVersion": "2026-07-28",
	"io.modelcontextprotocol/clientInfo": { name: "stateless-test", version: "0.0.1" },
	"io.modelcontextprotocol/clientCapabilities": {},
};

function greetRequest(id: number, name: string): Request {
	return new Request("http://localhost/mcp", {
		method: "POST",
		headers: {
			// A real HTTP client always sends Host. The handler checks it against
			// localhost/workers.dev (DNS-rebinding protection) and answers 403 without it.
			Host: "localhost",
			"Content-Type": "application/json",
			Accept: "application/json, text/event-stream",
			"MCP-Protocol-Version": "2026-07-28",
			"Mcp-Method": "tools/call",
			"Mcp-Name": "greet",
		},
		body: JSON.stringify({
			jsonrpc: "2.0",
			id,
			method: "tools/call",
			params: { name: "greet", arguments: { name }, _meta: META },
		}),
	});
}

it("keeps 20 concurrent greet calls separate", async () => {
	const names = Array.from({ length: 20 }, (_, i) => `User-${String(i + 1).padStart(2, "0")}`);

	// Fire all 20 at once, so they overlap inside the same Worker isolate.
	// Shared state between requests would show up here as a wrong name.
	const responses = await Promise.all(
		names.map((name, i) => exports.default.fetch(greetRequest(i + 1, name))),
	);

	for (const [i, response] of responses.entries()) {
		const name = names[i];
		expect(response.status).toBe(200);
		const body = (await response.json()) as {
			id: number;
			result: { isError?: boolean; structuredContent: { greeting: string } };
		};
		expect(body.id).toBe(i + 1);
		expect(body.result.isError).toBeFalsy();
		expect(body.result.structuredContent.greeting).toBe(`Hello, ${name}! Welcome to Stockroom.`);
		// No other user's name may leak into this reply.
		for (const other of names) {
			if (other !== name) expect(body.result.structuredContent.greeting).not.toContain(other);
		}
	}
});
