import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

const CATEGORIES = ["call", "meeting", "follow_up", "general"] as const;

// What list_notes shows. It is saved as KV metadata, which list() returns
// together with the keys, so listing never has to open each note.
type NoteSummary = {
	title: string;
	category: (typeof CATEGORIES)[number];
	createdAt: string;
};

type Note = NoteSummary & { body: string };

// The exact shape newNoteId() makes. A made-up ID is refused before KV is touched.
const noteId = z
	.string()
	.regex(/^note_\d{13}_[0-9a-f]{8}$/)
	.describe(
		"The note's ID, copied exactly from list_notes or create_note, e.g. 'note_8233567890123_a1b2c3d4'.",
	);

// KV always lists keys in sorted order. Counting down from a fixed maximum gives
// newer notes smaller numbers, so they come first. The random part keeps two
// notes made in the same millisecond apart.
function newNoteId(now: Date): string {
	const reversedTime = String(9_999_999_999_999 - now.getTime()).padStart(13, "0");
	return `note_${reversedTime}_${crypto.randomUUID().slice(0, 8)}`;
}

function noteNotFound(id: string) {
	return {
		content: [
			{ type: "text" as const, text: `No note has the ID ${id}. Use list_notes to find valid IDs.` },
		],
		isError: true,
	};
}

// The factory: createMcpHandler calls this once for EVERY request, so each
// request gets its own fresh McpServer. The notes live in KV, never in here.
export function createServer(notes: KVNamespace): McpServer {
	const server = new McpServer({
		name: "learn-mcp-step-02",
		version: "0.1.0",
	});

	// Names, descriptions and schemas are written for the model: they are how
	// it decides which tool to call and what to pass.
	server.registerTool(
		"list_notes",
		{
			title: "List notes",
			description:
				"List saved account notes, newest first. Returns each note's ID, title, category and date, but not its full text; use get_note for that. Use this to browse notes, or to find a note's ID when the user mentions a customer or topic.",
			inputSchema: z.object({
				limit: z
					.number()
					.int()
					.min(1)
					.max(50)
					.default(20)
					.describe("How many notes to return, 1 to 50. Defaults to 20."),
				cursor: z
					.string()
					.min(1)
					.max(1000)
					.optional()
					.describe(
						"Where the next page starts, copied exactly from the previous list_notes result. Leave it out for the first page.",
					),
			}),
		},
		async ({ limit, cursor }) => {
			const page = await notes.list<NoteSummary>({ prefix: "note_", limit, cursor });
			const lines = page.keys.map(({ name, metadata }) =>
				metadata
					? `- ${name} | ${metadata.title} | ${metadata.category} | ${metadata.createdAt}`
					: `- ${name}`,
			);
			if (lines.length === 0) lines.push("No notes found.");
			if (!page.list_complete) {
				lines.push(`More notes are available. For the next page, use cursor: ${page.cursor}`);
			}
			return { content: [{ type: "text", text: lines.join("\n") }] };
		},
	);

	server.registerTool(
		"get_note",
		{
			title: "Read a note",
			description:
				"Read one account note in full by its ID. Returns the title, category, date and full text. Use this when the user wants to know what a note says. If you don't have the ID, find it with list_notes.",
			inputSchema: z.object({ id: noteId }),
		},
		async ({ id }) => {
			const note = await notes.get<Note>(id, "json");
			if (!note) return noteNotFound(id);
			return {
				content: [
					{
						type: "text",
						text: `${note.title}\nCategory: ${note.category}\nCreated: ${note.createdAt}\n\n${note.body}`,
					},
				],
			};
		},
	);

	server.registerTool(
		"create_note",
		{
			title: "Save a new note",
			description:
				"Save a new account note about a customer, such as a call, a meeting or something to follow up. Returns the new note's ID. Use this when the user wants to write down, save or remember something. It can't change an existing note.",
			inputSchema: z.object({
				title: z
					.string()
					.trim()
					.min(1)
					.max(100)
					.describe(
						"A short title that includes the customer's name, e.g. 'Karachi Foods: price list'.",
					),
				body: z
					.string()
					.trim()
					.min(1)
					.max(5000)
					.describe(
						"The full text of the note, e.g. 'Called Ali, wants a price list on Friday.'",
					),
				category: z
					.enum(CATEGORIES)
					.default("general")
					.describe(
						"What the note is about: 'call' for a phone call, 'meeting' for a meeting, 'follow_up' for something still to do, 'general' for anything else. Defaults to 'general'.",
					),
			}),
		},
		async ({ title, body, category }) => {
			const now = new Date();
			const id = newNoteId(now);
			const summary: NoteSummary = { title, category, createdAt: now.toISOString() };
			const note: Note = { ...summary, body };
			await notes.put(id, JSON.stringify(note), { metadata: summary });
			return { content: [{ type: "text", text: `Saved note "${title}" with ID ${id}.` }] };
		},
	);

	server.registerTool(
		"delete_note",
		{
			title: "Delete a note",
			description:
				"Permanently delete one account note by its ID. This can't be undone. Returns the title of the deleted note. Use this only when the user asks to delete or remove a specific note. If you don't have the ID, find it with list_notes.",
			inputSchema: z.object({ id: noteId }),
		},
		async ({ id }) => {
			// KV's delete succeeds even for a missing key, so read the note first
			// to report honestly what was removed.
			const note = await notes.get<Note>(id, "json");
			if (!note) return noteNotFound(id);
			await notes.delete(id);
			return { content: [{ type: "text", text: `Deleted note "${note.title}" (${id}).` }] };
		},
	);

	return server;
}
