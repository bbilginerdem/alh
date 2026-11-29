import { afterEach, describe, expect, it, vi } from "vitest";

function stubValidEnvironment() {
	vi.stubEnv("NODE_ENV", "production");
	vi.stubEnv("RESEND_API_KEY", "re_test");
	vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://test.upstash.io");
	vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test-token");
}

afterEach(() => {
	vi.unstubAllEnvs();
	vi.resetModules();
});

describe("server environment", () => {
	it("accepts valid credentials", async () => {
		stubValidEnvironment();

		const { env } = await import("./env.mts");

		expect(env.RESEND_API_KEY).toBe("re_test");
		expect(env.UPSTASH_REDIS_REST_URL).toBe("https://test.upstash.io");
		expect(env.UPSTASH_REDIS_REST_TOKEN).toBe("test-token");
	});

	it("rejects missing credentials", async () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		vi.stubEnv("NODE_ENV", "production");
		vi.stubEnv("RESEND_API_KEY", "");
		vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
		vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");

		await expect(import("./env.mts")).rejects.toThrow();
	});

	it("rejects invalid Upstash URLs", async () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		stubValidEnvironment();
		vi.stubEnv("UPSTASH_REDIS_REST_URL", "not-a-url");

		await expect(import("./env.mts")).rejects.toThrow();
	});
});
