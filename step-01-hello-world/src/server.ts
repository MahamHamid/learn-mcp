import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// The factory: createMcpHandler calls this once for EVERY request, so each
// request gets its own fresh McpServer and no request can see another's state.
// Never create the McpServer at module level.
export function createServer(): McpServer {
	const server = new McpServer({
		name: "learn-mcp-step-01",
		version: "0.1.0",
	});

	// Names, descriptions and schemas are written for the model: they are how
	// it decides which tool to call and what to pass.
	server.registerTool(
		"greet",
		{
			title: "Greet someone",
			description:
				"Greet a person by name with a short, friendly welcome. Use this when the user asks to be greeted or says hello and gives a name.",
			inputSchema: z.object({
				name: z
					.string()
					.trim()
					.min(1)
					.max(100)
					.describe("The person's name, e.g. 'Maham'"),
			}),
			outputSchema: z.object({ greeting: z.string() }),
			annotations: {
				readOnlyHint: true,
				destructiveHint: false,
				idempotentHint: true,
				openWorldHint: false,
			},
		},
		async ({ name }) => {
			const greeting = `Hello, ${name}! Welcome to Stockroom.`;
			return {
				content: [{ type: "text", text: greeting }],
				structuredContent: { greeting },
			};
		},
	);

	server.registerTool(
		"get_time",
		{
			title: "Get the current time",
			description:
				"Get the current date and time. Pass an IANA timezone such as 'Asia/Karachi' or 'America/New_York' for local time; leave it out for UTC. Use this whenever the user asks what time or date it is anywhere.",
			inputSchema: z.object({
				timezone: z
					.string()
					.max(64)
					.optional()
					.describe("IANA timezone name, e.g. 'Asia/Karachi'. Defaults to 'UTC'."),
			}),
			outputSchema: z.object({
				timezone: z.string(),
				localTime: z.string(),
				utcIso: z.string(),
			}),
			annotations: {
				readOnlyHint: true,
				destructiveHint: false,
				// Idempotent means repeat calls have no extra side effects, not
				// that the answer stays the same. get_time changes nothing.
				idempotentHint: true,
				openWorldHint: false,
			},
		},
		async ({ timezone = "UTC" }) => {
			const now = new Date();
			let localTime: string;
			try {
				// Intl throws a RangeError for a timezone it doesn't know.
				localTime = new Intl.DateTimeFormat("en-GB", {
					timeZone: timezone,
					dateStyle: "full",
					timeStyle: "medium",
				}).format(now);
			} catch {
				// A clear, recoverable error the model can read and retry from.
				return {
					content: [
						{
							type: "text",
							text: `Unknown timezone '${timezone}'. Use an IANA name such as 'Asia/Karachi' or 'UTC'.`,
						},
					],
					isError: true,
				};
			}
			const result = { timezone, localTime, utcIso: now.toISOString() };
			return {
				content: [{ type: "text", text: `It is ${localTime} in ${timezone}.` }],
				structuredContent: result,
			};
		},
	);

	return server;
}
