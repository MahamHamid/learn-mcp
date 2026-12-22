import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// config: true reads cloudflare.config.ts, so tests run inside the real
// Workers runtime (workerd) with the same Worker the server deploys.
export default defineConfig({
	plugins: [cloudflareTest({ config: true })],
});
