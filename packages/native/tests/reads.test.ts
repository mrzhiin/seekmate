import assert from "node:assert/strict";
import test from "node:test";
import type { NativeSession } from "../src/SeekMate.nitro";

test("reads cancel independently and never return superseded session data", async (t) => {
	let session: NativeSession = {
		generation: 1,
		status: "authenticated",
		userId: 42,
		cleanupFailed: false,
	};
	const cancels: Array<ReturnType<typeof t.mock.fn>> = [];
	const createHybridObject = t.mock.fn(() => {
		const cancel = t.mock.fn();
		cancels.push(cancel);
		return {
			cancel,
			session: () => session,
			getCategories: async () => [{ nameZh: "日常", slug: "general" }],
			getAttendance: async () => null,
			getUser: async (uid: number) => ({ uid }),
			getPost: async (id: number, page: number) => ({ id, page }),
			searchPosts: async (q: string, page: number) => ({ q, page }),
			getPosts: async () => {
				throw new Error("Timeout");
			},
			getUnreadCount: async () => {
				session = { generation: 3, status: "guest", cleanupFailed: false };
				throw new Error("HTTP 500");
			},
		};
	});
	t.mock.module("react-native-nitro-modules", {
		exports: { NitroModules: { createHybridObject } },
	});
	const api = await import("../src");
	const aborted = { name: "AbortError" };
	await assert.rejects(api.getUser(42, AbortSignal.abort()), aborted);
	assert.equal(createHybridObject.mock.callCount(), 0);
	const controller = new AbortController();
	const categories = api.getCategories(controller.signal);
	const other = new AbortController();
	const attendance = api.getAttendance(other.signal);
	controller.abort();
	await assert.rejects(categories, aborted);
	assert.equal(await attendance, null);
	other.abort();
	assert.deepEqual(
		cancels.map((fn) => fn.mock.callCount()),
		[1, 0],
	);
	assert.deepEqual(await api.getPost(10, 2), { id: 10, page: 2 });
	assert.deepEqual(await api.searchPosts("中文 &", 3), {
		q: "中文 &",
		page: 3,
	});
	await assert.rejects(api.getPosts({ currentPage: 1 }), /Timeout/);
	const pending = api.getUser(42);
	session = { ...session, generation: 2 };
	await assert.rejects(pending, aborted);
	const changed = t.mock.fn();
	const unsubscribe = api.onSessionChange(changed);
	await assert.rejects(api.getUnreadCount(), aborted);
	assert.deepEqual(changed.mock.calls[0].arguments, [{ status: "guest" }]);
	unsubscribe();
});
