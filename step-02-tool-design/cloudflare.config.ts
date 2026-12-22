import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		// Each step deploys as its own Worker, so earlier steps stay live while they are graded.
		name: "learn-mcp-step-02",
		// Today's date in UTC. A local date ahead of UTC is rejected as "in the future".
		// No nodejs_compat flag: Node.js compatibility is on by default from 2026-08-04.
		compatibilityDate: "2026-12-22",
		entrypoint,
		env: {
			// The shared store for notes. The ID names the namespace; it is not a secret.
			NOTES: bindings.kv({ id: "c64ac30e4f354cd1ac9ff0e695e0c7ab" }),
		},
	},
});
