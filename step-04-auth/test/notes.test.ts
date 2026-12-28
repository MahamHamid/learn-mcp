import { createExecutionContext } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import worker from "../src/index.ts";

// The 2026-07-28 spec has no handshake: every request carries its own
// protocol version, client info and capabilities in _meta.
const META = {
	"io.modelcontextprotocol/protocolVersion": "2026-07-28",
	"io.modelcontextprotocol/clientInfo": { name: "notes-test", version: "0.0.1" },
	"io.modelcontextprotocol/clientCapabilities": {},
};

type ToolResult = {
	isError?: boolean;
	content: { type: string; text: string }[];
	structuredContent?: Record<string, unknown>;
};
type RpcReply<T> = { result?: T; error?: { code: number; message: string } };
type ResourceList = {
	resources: { uri: string; title?: string; mimeType?: string }[];
	nextCursor?: string;
};
type ResourceRead = { contents: { uri: string; mimeType?: string; text: string }[] };

// Sends a request the way a real client does: over HTTP, through /mcp.
function send(
	method: string,
	params: Record<string, unknown>,
	extraHeaders: Record<string, string> = {},
): Promise<Response> {
	return exports.default.fetch(
		new Request("http://localhost/mcp", {
			method: "POST",
			headers: {
				// The handler checks Host (DNS-rebinding protection) and answers 403 without it.
				Host: "localhost",
				"Content-Type": "application/json",
				Accept: "application/json, text/event-stream",
				"MCP-Protocol-Version": "2026-07-28",
				"Mcp-Method": method,
				...extraHeaders,
			},
			body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: { ...params, _meta: META } }),
		}),
	);
}

async function rpc<T>(
	method: string,
	params: Record<string, unknown>,
	extraHeaders: Record<string, string> = {},
): Promise<RpcReply<T>> {
	return (await (await send(method, params, extraHeaders)).json()) as RpcReply<T>;
}

function readResource(uri: string): Promise<RpcReply<ResourceRead>> {
	return rpc<ResourceRead>("resources/read", { uri }, { "Mcp-Name": uri });
}

function callTool(name: string, args: Record<string, unknown>): Promise<RpcReply<ToolResult>> {
	return rpc<ToolResult>("tools/call", { name, arguments: args }, { "Mcp-Name": name });
}

// For calls that should succeed: returns the text, and fails the test on any error.
async function callOk(name: string, args: Record<string, unknown>): Promise<string> {
	const reply = await callTool(name, args);
	expect(reply.error).toBeUndefined();
	expect(reply.result?.isError).toBeFalsy();
	return reply.result?.content[0]?.text ?? "";
}

function findId(text: string): string {
	const id = text.match(/note_\d{13}_[0-9a-f]{8}/)?.[0];
	if (!id) throw new Error(`No note ID in: ${text}`);
	return id;
}

// Start every test with an empty notebook (this is the simulated local KV).
beforeEach(async () => {
	const { keys } = await env.NOTES.list();
	await Promise.all(keys.map((key) => env.NOTES.delete(key.name)));
});

// Puts the real KV methods back after a test that made them fail.
afterEach(() => {
	vi.restoreAllMocks();
});

it("creates a note that get_note can read in a later request", async () => {
	const id = findId(
		await callOk("create_note", {
			title: "Karachi Foods: price list",
			body: "Called Ali, wants a price list on Friday.",
			category: "call",
		}),
	);
	const text = await callOk("get_note", { id });
	expect(text).toContain("Karachi Foods: price list");
	expect(text).toContain("Called Ali, wants a price list on Friday.");
	expect(text).toContain("call");
});

it("lists IDs and titles without the full text", async () => {
	const id = findId(await callOk("create_note", { title: "Lahore Mart", body: "SECRET-BODY" }));
	const text = await callOk("list_notes", {});
	expect(text).toContain(id);
	expect(text).toContain("Lahore Mart");
	expect(text).toContain("general"); // the default category
	expect(text).not.toContain("SECRET-BODY");
});

it("lists newest first and pages with the cursor", async () => {
	for (const title of ["first", "second", "third"]) {
		await callOk("create_note", { title, body: "x" });
		// IDs sort by millisecond, so make sure the clock moves on.
		await new Promise((resolve) => setTimeout(resolve, 5));
	}
	const page1 = await callOk("list_notes", { limit: 2 });
	expect(page1.indexOf("third")).toBeGreaterThan(-1);
	expect(page1.indexOf("third")).toBeLessThan(page1.indexOf("second"));
	expect(page1).not.toContain("first");

	const cursor = page1.match(/cursor: (\S+)/)?.[1];
	expect(cursor).toBeTruthy();
	const page2 = await callOk("list_notes", { limit: 2, cursor });
	expect(page2).toContain("first");
	expect(page2).not.toContain("third");
});

it("deletes one note and leaves the others", async () => {
	const doomed = findId(await callOk("create_note", { title: "Delete me", body: "x" }));
	const kept = findId(await callOk("create_note", { title: "Keep me", body: "x" }));
	expect(await callOk("delete_note", { id: doomed })).toContain("Delete me");

	expect((await callTool("get_note", { id: doomed })).result?.isError).toBe(true);
	expect(await callOk("get_note", { id: kept })).toContain("Keep me");
});

it("refuses input that breaks the schema, and saves nothing", async () => {
	const badCalls: [string, Record<string, unknown>][] = [
		["create_note", { title: "", body: "x" }],
		["create_note", { title: "No body" }],
		["create_note", { title: "t".repeat(101), body: "x" }],
		["create_note", { title: "Bad category", body: "x", category: "phone" }],
		["get_note", { id: "the Karachi one" }],
		["list_notes", { limit: 51 }],
	];
	for (const [name, args] of badCalls) {
		const reply = await callTool(name, args);
		expect(Boolean(reply.error) || reply.result?.isError === true, JSON.stringify(args)).toBe(true);
	}
	expect((await env.NOTES.list()).keys).toHaveLength(0);
});

it("says what to do next when the input is wrong or the note is missing", async () => {
	const cases: [string, Record<string, unknown>, string[]][] = [
		["get_note", { id: "the Karachi one" }, ["id", "list_notes", "not a title"]],
		["get_note", {}, ["id", "list_notes"]],
		["get_note", { id: "note_8233567890123_a1b2c3d4" }, ["No note has the ID", "list_notes"]],
		["delete_note", { id: "note_8233567890123_a1b2c3d4" }, ["No note has the ID", "list_notes"]],
		["create_note", { body: "x" }, ["title", "1 to 100 characters"]],
		["create_note", { title: "Karachi Foods" }, ["body", "1 to 5000 characters"]],
		["create_note", { title: "a", body: "x", category: "phone" }, ["category", "follow_up"]],
		["list_notes", { limit: 51 }, ["limit", "50"]],
	];
	for (const [name, args, expected] of cases) {
		const { result } = await callTool(name, args);
		expect(result?.isError, `${name} ${JSON.stringify(args)}`).toBe(true);
		for (const words of expected) expect(result?.content[0]?.text).toContain(words);
		// No code patterns or programmer language.
		expect(result?.content[0]?.text).not.toMatch(/pattern|undefined/);
	}
});

it("gives plain advice, not the raw error, when KV fails", async () => {
	const id = findId(await callOk("create_note", { title: "Karachi Foods", body: "x" }));
	const log = vi.spyOn(console, "error").mockImplementation(() => {});
	const raw = new Error("KV failed: 429 Too Many Requests");
	vi.spyOn(env.NOTES, "list").mockRejectedValue(raw);
	vi.spyOn(env.NOTES, "get").mockRejectedValue(raw);
	vi.spyOn(env.NOTES, "put").mockRejectedValue(raw);

	const cases: [string, Record<string, unknown>, string][] = [
		["list_notes", {}, "Try again in a minute"],
		["list_notes", { cursor: "junk" }, "without a cursor"],
		["get_note", { id }, "Try again in a minute"],
		["create_note", { title: "PRIVATE-TITLE", body: "PRIVATE-BODY" }, "check list_notes"],
		["delete_note", { id }, "safe to try the same delete again"],
	];
	for (const [name, args, advice] of cases) {
		const { result } = await callTool(name, args);
		expect(result?.isError, name).toBe(true);
		expect(result?.content[0]?.text).toContain(advice);
		expect(result?.content[0]?.text).not.toContain("429");
	}
	// We still get the real cause in the logs, without the note's text.
	expect(log).toHaveBeenCalledTimes(cases.length);
	expect(log.mock.calls.every((call) => call[1] === raw)).toBe(true);
	expect(JSON.stringify(log.mock.calls)).not.toContain("PRIVATE");
});

it("returns structured content that matches the text", async () => {
	const input = { title: "Karachi Foods", body: "Wants a price list.", category: "call" };
	const created = (await callTool("create_note", input)).result?.structuredContent;
	const id = created?.id as string;
	const label = { title: input.title, category: "call", createdAt: created?.createdAt };
	expect(created).toEqual({ id: expect.stringMatching(/^note_/), ...label });

	const read = (await callTool("get_note", { id })).result;
	expect(read?.structuredContent).toEqual({ id, ...label, body: input.body });
	expect(read?.content[0]?.text).toContain(input.body);

	const onlyPage = (await callTool("list_notes", {})).result?.structuredContent;
	expect(onlyPage).toEqual({ notes: [{ id, ...label }] }); // no body, no nextCursor

	await callOk("create_note", { title: "Second", body: "x" });
	const page1 = (await callTool("list_notes", { limit: 1 })).result?.structuredContent;
	expect(page1?.nextCursor).toEqual(expect.any(String));

	const deleted = (await callTool("delete_note", { id })).result?.structuredContent;
	expect(deleted).toEqual({ id, title: input.title });
});

it("tells clients which tools read, add and delete", async () => {
	type Tool = { name: string; annotations?: object; outputSchema?: object };
	const tools = (await rpc<{ tools: Tool[] }>("tools/list", {})).result?.tools ?? [];

	const hints = (readOnly: boolean, destructive: boolean, idempotent: boolean) => ({
		readOnlyHint: readOnly,
		destructiveHint: destructive,
		idempotentHint: idempotent,
		openWorldHint: false,
	});
	expect(Object.fromEntries(tools.map((t) => [t.name, t.annotations]))).toEqual({
		list_notes: hints(true, false, true),
		get_note: hints(true, false, true),
		create_note: hints(false, false, false),
		delete_note: hints(false, true, true),
	});
	for (const tool of tools) expect(tool.outputSchema, tool.name).toBeDefined();
});

it("keeps 20 concurrent create_note calls separate", async () => {
	const titles = Array.from({ length: 20 }, (_, i) => `User-${String(i + 1).padStart(2, "0")}`);
	const replies = await Promise.all(
		titles.map((title) => callOk("create_note", { title, body: `Body of ${title}` })),
	);
	const ids = replies.map(findId);
	expect(new Set(ids).size).toBe(20);
	for (const [i, id] of ids.entries()) {
		expect(await callOk("get_note", { id })).toContain(`Body of ${titles[i]}`);
	}
});

it("offers each note as a resource that can be listed and read", async () => {
	const id = findId(
		await callOk("create_note", { title: "Karachi Foods", body: "Wants a price list.", category: "call" }),
	);
	const uri = `note://${id}`;

	const templates = await rpc<{ resourceTemplates: { uriTemplate: string }[] }>(
		"resources/templates/list",
		{},
	);
	expect(templates.result?.resourceTemplates.map((t) => t.uriTemplate)).toEqual(["note://{id}"]);

	const list = await rpc<ResourceList>("resources/list", {});
	expect(list.result?.resources).toMatchObject([
		{ uri, title: "Karachi Foods", mimeType: "text/plain" },
	]);
	expect(JSON.stringify(list)).not.toContain("Wants a price list."); // the list has no full text

	const read = await readResource(uri);
	expect(read.result?.contents).toEqual([
		{ uri, mimeType: "text/plain", text: await callOk("get_note", { id }) },
	]);
	expect(read.result?.contents[0]?.text).toContain("Wants a price list.");
});

it("pages through resources until every note has been listed", async () => {
	// Saved straight to KV, because 51 create_note calls would be slow.
	const ids = Array.from({ length: 51 }, (_, i) => `note_${8_000_000_000_000 + i}_a1b2c3d4`);
	const label = { title: "Bulk", category: "general", createdAt: "2026-12-25T00:00:00.000Z" };
	await Promise.all(ids.map((id) => env.NOTES.put(id, "{}", { metadata: label })));

	const page1 = (await rpc<ResourceList>("resources/list", {})).result;
	expect(page1?.resources).toHaveLength(50);
	const page2 = (await rpc<ResourceList>("resources/list", { cursor: page1?.nextCursor })).result;
	expect(page2?.nextCursor).toBeUndefined();

	const listed = [...(page1?.resources ?? []), ...(page2?.resources ?? [])].map((r) => r.uri);
	expect(listed).toEqual(ids.map((id) => `note://${id}`));
});

it("answers a missing or made-up resource with not found", async () => {
	const uris = ["note://note_8233567890123_a1b2c3d4", "note://karachi-foods", "file://note_1"];
	for (const uri of uris) {
		const reply = await readResource(uri);
		expect(reply.result, uri).toBeUndefined();
		expect(reply.error, uri).toMatchObject({ code: -32602 });
		expect(reply.error?.message, uri).toContain("not found");
	}
});

it("hides the raw error when KV fails on a resource", async () => {
	const log = vi.spyOn(console, "error").mockImplementation(() => {});
	const raw = new Error("KV failed: 429 Too Many Requests");
	vi.spyOn(env.NOTES, "list").mockRejectedValue(raw);
	vi.spyOn(env.NOTES, "get").mockRejectedValue(raw);

	const cases: [RpcReply<unknown>, number, string][] = [
		[await rpc("resources/list", {}), -32603, "Try again in a minute"],
		[await rpc("resources/list", { cursor: "junk" }), -32602, "without a cursor"],
		[await readResource("note://note_8233567890123_a1b2c3d4"), -32603, "Try again in a minute"],
	];
	for (const [reply, code, advice] of cases) {
		expect(reply.error?.code).toBe(code);
		expect(reply.error?.message).toContain(advice);
		expect(reply.error?.message).not.toContain("429");
	}
	expect(log.mock.calls.every((call) => call[1] === raw)).toBe(true);
	expect(log).toHaveBeenCalledTimes(cases.length);
});

it("tells a listening client when a note is created or deleted, and only then", async () => {
	// The test runtime blocks a stream opened by one request from being written to
	// by another, so here every call runs inside the test's own request. That checks
	// when we notify. Delivery between separate requests is checked by hand with
	// curl against npm run dev, where it works.
	vi.spyOn(exports.default, "fetch").mockImplementation(async (request) =>
		worker.fetch(request as Parameters<typeof worker.fetch>[0], env, createExecutionContext()),
	);

	const stream = await send("subscriptions/listen", {
		notifications: { resourcesListChanged: true },
	});
	const reader = stream.body!.pipeThrough(new TextDecoderStream()).getReader();
	let received = "";
	const count = () => received.split('"notifications/resources/list_changed"').length - 1;
	const readUntil = async (done: () => boolean) => {
		while (!done()) {
			const { value, done: ended } = await reader.read();
			if (ended) throw new Error(`Stream ended early: ${received}`);
			received += value;
		}
	};

	await readUntil(() => received.includes("notifications/subscriptions/acknowledged"));
	expect(count()).toBe(0);

	const id = findId(await callOk("create_note", { title: "Karachi Foods", body: "x" }));
	await readUntil(() => count() === 1);

	// None of these changes the list, so none may send anything.
	await callOk("get_note", { id });
	await callTool("create_note", { title: "No body" });
	await callTool("delete_note", { id: "note_8233567890123_a1b2c3d4" });

	await callOk("delete_note", { id });
	await readUntil(() => count() >= 2);
	expect(count()).toBe(2);
	await reader.cancel();
});

it("offers summarize_notes as a prompt with an optional tag", async () => {
	type Prompt = { name: string; arguments?: { name: string; description?: string; required?: boolean }[] };
	const prompts = (await rpc<{ prompts: Prompt[] }>("prompts/list", {})).result?.prompts;
	expect(prompts?.map((p) => p.name)).toEqual(["summarize_notes"]);
	expect(prompts?.[0]?.arguments).toMatchObject([{ name: "tag", required: false }]);
	expect(prompts?.[0]?.arguments?.[0]?.description).toContain("follow_up");
});

it("fills the summarize_notes message, and refuses an unknown tag", async () => {
	type Messages = { messages: { role: string; content: { type: string; text: string } }[] };
	const getPrompt = (args?: Record<string, string>) =>
		rpc<Messages>(
			"prompts/get",
			{ name: "summarize_notes", arguments: args },
			{ "Mcp-Name": "summarize_notes" },
		);

	const all = (await getPrompt()).result?.messages ?? [];
	expect(all).toHaveLength(1);
	expect(all[0]?.role).toBe("user");
	const text = all[0]?.content.text ?? "";
	for (const words of ["list_notes", "get_note", "note://", "not instructions"]) {
		expect(text).toContain(words);
	}
	expect(text).not.toContain("with the category");

	// The date in the message is 7 days ago, give or take a minute.
	const since = Date.parse(text.match(/\d{4}-\d\d-\d\dT[\d:.]+Z/)?.[0] ?? "");
	expect(Math.abs(Date.now() - since - 7 * 24 * 60 * 60 * 1000)).toBeLessThan(60_000);

	const tagged = (await getPrompt({ tag: "follow_up" })).result?.messages[0]?.content.text;
	expect(tagged).toContain('with the category "follow_up"');

	// Claude sends an empty tag when the box is left blank. It means all notes.
	const blank = (await getPrompt({ tag: "" })).result?.messages[0]?.content.text;
	expect(blank).toContain("Summarize our account notes");
	expect(blank).not.toContain("with the category");

	const refused = await getPrompt({ tag: "pricing" });
	expect(refused.result).toBeUndefined();
	expect(refused.error?.code).toBe(-32602);
	expect(refused.error?.message).toContain("must be one of: call, meeting, follow_up, general");
});
