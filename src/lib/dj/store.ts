import { Redis } from "@upstash/redis";

/** The few Redis commands the voting logic needs, so tests and local runs can use memory. */
export interface DjStore {
	get(key: string): Promise<string | null>;
	/** Returns false when `nx` is set and the key already exists. */
	set(key: string, value: string, options?: { nx?: boolean; ex?: number }): Promise<boolean>;
	del(key: string): Promise<void>;
	incr(key: string): Promise<number>;
	hgetall(key: string): Promise<Record<string, string>>;
	hget(key: string, field: string): Promise<string | null>;
	hset(key: string, fields: Record<string, string>): Promise<void>;
	/** Returns false when the field already exists. */
	hsetnx(key: string, field: string, value: string): Promise<boolean>;
	hincrby(key: string, field: string, by: number): Promise<number>;
	/** Returns false when the field wasn't there. */
	hdel(key: string, field: string): Promise<boolean>;
	hlen(key: string): Promise<number>;
	sadd(key: string, member: string): Promise<void>;
	smembers(key: string): Promise<string[]>;
	rpush(key: string, value: string): Promise<void>;
	lpush(key: string, value: string): Promise<void>;
	llen(key: string): Promise<number>;
	lrange(key: string, start: number, stop: number): Promise<string[]>;
	ltrim(key: string, start: number, stop: number): Promise<void>;
	expire(key: string, seconds: number): Promise<void>;
}

/** HGETALL reply → object of strings. Accepts Redis' flat list and, defensively, an object. */
export function hashFromReply(reply: unknown): Record<string, string> {
	const hash: Record<string, string> = {};
	if (Array.isArray(reply)) {
		for (let i = 0; i + 1 < reply.length; i += 2) hash[String(reply[i])] = String(reply[i + 1]);
	} else if (reply && typeof reply === "object") {
		for (const [field, value] of Object.entries(reply)) {
			hash[field] = typeof value === "string" ? value : JSON.stringify(value);
		}
	}
	return hash;
}

export function createUpstashStore(url: string, token: string): DjStore {
	const redis = new Redis({ url, token, automaticDeserialization: false });
	return {
		get: (key) => redis.get<string>(key),
		async set(key, value, options = {}) {
			const { nx, ex } = options;
			const send = () => {
				if (nx && ex) return redis.set(key, value, { nx: true, ex });
				if (nx) return redis.set(key, value, { nx: true });
				if (ex) return redis.set(key, value, { ex });
				return redis.set(key, value);
			};
			return (await send()) !== null;
		},
		async del(key) {
			await redis.del(key);
		},
		incr: (key) => redis.incr(key),
		async hgetall(key) {
			// With automaticDeserialization off, Upstash returns HGETALL the way Redis does: a flat
			// [field, value, field, value, …] list ([] or null when the hash doesn't exist), not an
			// object. Reading it as an object made every round look empty in production.
			return hashFromReply(await redis.hgetall(key));
		},
		hget: (key, field) => redis.hget<string>(key, field),
		async hset(key, fields) {
			await redis.hset(key, fields);
		},
		async hsetnx(key, field, value) {
			return (await redis.hsetnx(key, field, value)) === 1;
		},
		hincrby: (key, field, by) => redis.hincrby(key, field, by),
		async hdel(key, field) {
			return (await redis.hdel(key, field)) === 1;
		},
		hlen: (key) => redis.hlen(key),
		async sadd(key, member) {
			await redis.sadd(key, member);
		},
		smembers: (key) => redis.smembers<string[]>(key),
		async rpush(key, value) {
			await redis.rpush(key, value);
		},
		async lpush(key, value) {
			await redis.lpush(key, value);
		},
		llen: (key) => redis.llen(key),
		lrange: (key, start, stop) => redis.lrange<string>(key, start, stop),
		async ltrim(key, start, stop) {
			await redis.ltrim(key, start, stop);
		},
		async expire(key, seconds) {
			await redis.expire(key, seconds);
		},
	};
}

/** In-process store for tests and local development. Not shared between server instances. */
export function createMemoryStore(now: () => number = Date.now): DjStore {
	const strings = new Map<string, string>();
	const hashes = new Map<string, Map<string, string>>();
	const sets = new Map<string, Set<string>>();
	const lists = new Map<string, string[]>();
	const expiries = new Map<string, number>();

	const remove = (key: string) => {
		strings.delete(key);
		hashes.delete(key);
		sets.delete(key);
		lists.delete(key);
		expiries.delete(key);
	};
	/** Drops the key if its TTL has passed; every command calls this first, like Redis. */
	const live = (key: string) => {
		const at = expiries.get(key);
		if (at !== undefined && at <= now()) remove(key);
		return key;
	};
	const exists = (key: string) =>
		strings.has(key) || hashes.has(key) || sets.has(key) || lists.has(key);
	const getOrCreate = <T>(map: Map<string, T>, key: string, create: () => T): T => {
		const existing = map.get(key);
		if (existing) return existing;
		const created = create();
		map.set(key, created);
		return created;
	};
	const hash = (key: string) => getOrCreate(hashes, live(key), () => new Map<string, string>());
	const list = (key: string) => getOrCreate(lists, live(key), () => [] as string[]);
	// Redis LRANGE/LTRIM index rules: negative counts from the end, stop is inclusive.
	const span = (length: number, start: number, stop: number) => {
		const from = start < 0 ? Math.max(length + start, 0) : start;
		const to = stop < 0 ? length + stop : Math.min(stop, length - 1);
		return [from, to] as const;
	};

	return {
		async get(key) {
			return strings.get(live(key)) ?? null;
		},
		async set(key, value, options = {}) {
			if (options.nx && exists(live(key))) return false;
			remove(key);
			strings.set(key, value);
			if (options.ex) expiries.set(key, now() + options.ex * 1000);
			return true;
		},
		async del(key) {
			remove(key);
		},
		async incr(key) {
			const next = Number(strings.get(live(key)) ?? 0) + 1;
			strings.set(key, String(next));
			return next;
		},
		async hgetall(key) {
			return Object.fromEntries(hashes.get(live(key)) ?? []);
		},
		async hget(key, field) {
			return hashes.get(live(key))?.get(field) ?? null;
		},
		async hset(key, fields) {
			const h = hash(key);
			for (const [field, value] of Object.entries(fields)) h.set(field, value);
		},
		async hsetnx(key, field, value) {
			const h = hash(key);
			if (h.has(field)) return false;
			h.set(field, value);
			return true;
		},
		async hincrby(key, field, by) {
			const h = hash(key);
			const next = Number(h.get(field) ?? 0) + by;
			h.set(field, String(next));
			return next;
		},
		async hdel(key, field) {
			return hashes.get(live(key))?.delete(field) ?? false;
		},
		async hlen(key) {
			return hashes.get(live(key))?.size ?? 0;
		},
		async sadd(key, member) {
			getOrCreate(sets, live(key), () => new Set<string>()).add(member);
		},
		async smembers(key) {
			return [...(sets.get(live(key)) ?? [])];
		},
		async rpush(key, value) {
			list(key).push(value);
		},
		async lpush(key, value) {
			list(key).unshift(value);
		},
		async llen(key) {
			return lists.get(live(key))?.length ?? 0;
		},
		async lrange(key, start, stop) {
			const l = lists.get(live(key)) ?? [];
			const [from, to] = span(l.length, start, stop);
			return l.slice(from, to + 1);
		},
		async ltrim(key, start, stop) {
			const l = lists.get(live(key)) ?? [];
			const [from, to] = span(l.length, start, stop);
			lists.set(key, l.slice(from, to + 1));
		},
		async expire(key, seconds) {
			if (exists(live(key))) expiries.set(key, now() + seconds * 1000);
		},
	};
}
