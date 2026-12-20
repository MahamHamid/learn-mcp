https://learn-mcp-step-01.mahamhamid02.workers.dev/mcp

# Step 01 notes: Hello World MCP server

A minimal remote MCP server for Stockroom on Cloudflare Workers, served at `/mcp` over Streamable HTTP with Cloudflare's stateless `createMcpHandler` and MCP SDK v2. It has two read-only tools:

- `greet`: takes a required `name` and returns a friendly greeting.
- `get_time`: takes an optional IANA `timezone` (default `UTC`) and returns the current time. An unknown zone returns a clear `isError` result.

## How it is built

- `src/index.ts` creates the MCP handler **once**, at module level, and passes every request to it.
- `src/server.ts` is the factory. The handler calls it for **every request**, so each request gets a fresh `McpServer` and nothing about a request is kept in module scope.
- Pinned versions: `agents` 0.36.0 with `@modelcontextprotocol/server` 2.4.0 (the exact peer version `agents` lists), `zod` 4.6.7, `cf` 1.1.0 (a local devDependency, not installed globally), `vite` 8.4.2, `typescript` 7.0.2 (type-check only), `vitest` 5.1.2 and `@cloudflare/vitest-plugin` 1.11.3.

## Run it locally

Run every command from inside `step-01-hello-world/`.

```powershell
npm install
npm run dev
```

The server listens at `http://localhost:5173/mcp`. To inspect it, run `npx @modelcontextprotocol/inspector` in a second terminal. Then choose **Streamable HTTP**, enter the URL above and click **Connect**.

## Test it

```powershell
npm run typecheck
npm test
```

- `typecheck` generates the Worker types (`cf workers types`) and then runs `tsc` without emitting any files.
- `test` runs inside the Workers runtime. It sends 20 concurrent `greet` calls with different names and checks that each reply contains only its own name.
- Test requests must set a `Host: localhost` header. Without it, the handler's DNS-rebinding check answers 403.

## Deploy it

```powershell
npx cf auth login
npx cf deploy
```

- I approve the sign-in in the browser myself.
- The Worker is `learn-mcp-step-01`, and its public MCP URL is the first line of this file.
- There are no secrets in this step, so there is no `.dev.vars` and no `.dev.vars.example`.

## Tested in

- Claude:
- ChatGPT:

## Practice

Practice:

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
