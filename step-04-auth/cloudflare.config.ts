import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		// Each step deploys as its own Worker, so earlier steps stay live while they are graded.
		name: "learn-mcp-step-04",
		// Step 04 was created on 2026-12-28 (UTC), but the pinned local runtime (workerd)
		// only supports dates up to 2026-12-22, so the tests can't start with a later one.
		// No nodejs_compat flag: Node.js compatibility is on by default from 2026-08-04.
		compatibilityDate: "2026-12-22",
		entrypoint,
		env: {
			// The shared store for notes. The ID names the namespace; it is not a secret.
			// This is learn-mcp-step-04-notes, separate from Step 03's store.
			NOTES: bindings.kv({ id: "56c40030bcff4ab59882b16edbcae5df" }),
			// The sign-in database, learn-mcp-step-04-auth: people, companies and roles, never notes.
			AUTH_DB: bindings.d1({ id: "f68285e8-deaf-45ec-9b19-a22b960b3969" }),
		},
	},
});
