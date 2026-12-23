import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// BAD ON PURPOSE. This is create_note designed badly, to compare with the good
// version in server.ts (see TOOL-COMPARISON.md). Nothing imports this file, so
// the real server never offers this tool. Don't copy it.
export function registerBadTool(server: McpServer, notes: KVNamespace): void {
	server.registerTool(
		// Vague name: process what? It shares no words with "save a note".
		"process",
		{
			// No title, description, output schema or annotations.
			// Loose schema: one box that accepts any text, even an empty one.
			inputSchema: z.object({ data: z.string() }),
		},
		async ({ data }) => {
			// A random key and no metadata, so list_notes could never show it.
			await notes.put(crypto.randomUUID(), data);
			// Doesn't say what was saved, or under which ID.
			return { content: [{ type: "text", text: "ok" }] };
		},
	);
}
