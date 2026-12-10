import { defineConfig, devices } from "@playwright/test";

// PLAYWRIGHT_PORT: for when another project already holds port 3000.
const port = Number(process.env.PLAYWRIGHT_PORT) || 3000;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
	testDir: "./e2e",
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	workers: process.env.CI ? 1 : undefined,
	reporter: "list",
	use: {
		baseURL,
		trace: "on-first-retry",
		screenshot: "only-on-failure",
	},
	projects: [
		{
			name: "chromium",
			use: { ...devices["Desktop Chrome"] },
		},
	],
	webServer: {
		command: `pnpm build && pnpm start --port ${port}`,
		url: baseURL,
		reuseExistingServer: !process.env.CI,
		timeout: 120_000,
		env: {
			RESEND_API_KEY: "re_playwright_test",
			UPSTASH_REDIS_REST_URL: "https://playwright-test.upstash.io",
			UPSTASH_REDIS_REST_TOKEN: "playwright-test-token",
			// /calma-listesi-olustur with built-in songs and an in-memory store, plus a made-up owner key.
			DJ_DEMO: "1",
			DJ_ADMIN_TOKEN: "playwright-owner-key-0123456789abcdef",
		},
	},
});
