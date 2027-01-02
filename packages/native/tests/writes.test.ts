import assert from "node:assert/strict";
import test from "node:test";
import type { NativeSession } from "../src/SeekMate.nitro";

test("writes require a live session, never replay, and discard obsolete completions", async (t) => {
	let session: NativeSession = {
		generation: 1,
		status: "guest",
		cleanupFailed: false,
	};
	const calls: unknown[][] = [];
	const cancel = t.mock.fn();
	let failure: string | undefined;
	const record =
		(name: string) =>
		async (...args: unknown[]) => {
			calls.push([name, ...args]);
			if (failure) throw new Error(failure);
		};
	const createHybridObject = () => ({
		session: () => session,
		cancel,
		checkIn: record("checkIn"),
		setCollection: record("setCollection"),
		upvote: record("upvote"),
		appreciate: record("appreciate"),
		blockMember: record("blockMember"),
		createComment: record("createComment"),
		createPost: record("createPost"),
	});
	t.mock.module("react-native-nitro-modules", {
		exports: { NitroModules: { createHybridObject } },
	});
	const api = await import("../src");
	const aborted = { name: "AbortError" };
	for (const status of ["guest", "unknown", "mismatch"] as const) {
		session = { ...session, status };
		await assert.rejects(api.checkIn(false), /Authentication required/);
	}
	session = { ...session, status: "authenticated", userId: 42 };
	await assert.rejects(api.upvote(1, AbortSignal.abort()), aborted);
	assert.equal(calls.length, 0);

	const auto = api.checkIn(true);
	await assert.rejects(api.checkIn(false), aborted);
	await auto;
	await api.setCollection(42, "remove");
	await api.upvote(11);
	await api.appreciate(12);
	await api.blockMember("用户");
	await api.createComment({ postId: 42, content: "😀" });
	await api.createPost({
		title: "标题",
		content: "内容",
		category: "daily",
		rank: 255,
	});
	assert.deepEqual(calls, [
		["checkIn", true],
		["setCollection", 42, "remove"],
		["upvote", 11],
		["appreciate", 12],
		["blockMember", "用户"],
		["createComment", 42, "😀"],
		["createPost", "标题", "内容", "daily", 255],
	]);

	const controller = new AbortController();
	const comment = api.createComment(
		{ postId: 42, content: "reply" },
		controller.signal,
	);
	controller.abort();
	await assert.rejects(comment, aborted);
	assert.equal(cancel.mock.callCount(), 1);
	const old = api.checkIn(false);
	session = { ...session, generation: 2 };
	const current = api.checkIn(true);
	await assert.rejects(old, aborted);
	await current;
	const stale = api.upvote(11);
	failure = "Network error";
	const rejected = api.setCollection(42, "add");
	session = { ...session, generation: 3, userId: 43 };
	await assert.rejects(stale, aborted);
	await assert.rejects(rejected, aborted);

	for (const [message, code] of [
		["Timeout", "TIMEOUT"],
		["Network error", "NETWORK"],
		["Site verification: HTTP 403", "VERIFICATION"],
	]) {
		failure = message;
		const before: number = calls.length;
		await assert.rejects(api.createComment({ postId: 42, content: "reply" }), {
			code,
		});
		assert.equal(calls.length, before + 1);
	}

	const info = t.mock.method(console, "info", () => {});
	Reflect.set(globalThis, "__DEV__", true);
	t.after(() => {
		Reflect.deleteProperty(globalThis, "__DEV__");
	});
	for (const code of ["UPVOTE_SELF", "UPVOTE_QUOTA", "UPVOTE_AUTH"]) {
		failure = `${code}: Business error: HTTP 200, status 403`;
		await assert.rejects(api.upvote(11), { code });
		assert.deepEqual(info.mock.calls.at(-1)?.arguments, [
			`[SeekMate/upvote] ${code} HTTP=200 status=403`,
		]);
	}
	failure = "Business error: HTTP 200, status 403 private text";
	await assert.rejects(api.upvote(11));
	assert.deepEqual(info.mock.calls.at(-1)?.arguments, [
		"[SeekMate/upvote] unknown HTTP=- status=-",
	]);
});
