import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test, { type TestContext } from "node:test";
import type { Session } from "@seekmate/native";

const require = createRequire(import.meta.url);
const StorageKey = { SessionDataOwner: "session:data-owner" };

function setup(t: TestContext) {
	const data = new Map<string, string>();
	let session: Session = { status: "guest" };
	const verifySession = t.mock.fn(async (): Promise<Session> => session);
	const signOut = t.mock.fn(async () => {
		session = { status: "guest" };
	});
	const clear = t.mock.fn(() => {});
	const removeClient = t.mock.fn(async () => {});
	const reset = t.mock.fn(() => {});
	const clearViewedPosts = t.mock.fn(() => {});
	t.mock.module(require.resolve("@seekmate/native"), {
		exports: { getSession: () => session, verifySession, signOut },
	});
	t.mock.module(require.resolve("@/lib/storage"), {
		exports: {
			StorageKey,
			mmkvStorage: {
				getString: (key: string) => data.get(key),
				set: (key: string, value: string) => data.set(key, value),
				remove: (key: string) => data.delete(key),
			},
		},
	});
	t.mock.module(require.resolve("@/lib/userData/viewedPosts"), {
		exports: { clearViewedPosts },
	});
	t.mock.module(require.resolve("@/lib/query"), {
		exports: {
			queryClient: { clear, cancelQueries: async () => {} },
			asyncStoragePersister: { removeClient },
		},
	});
	t.mock.module(require.resolve("@/store/userDataStore"), {
		exports: { userDataStore: { getState: () => ({ reset }) } },
	});
	delete require.cache[require.resolve("@/lib/auth/session")];
	const api: typeof import("@/lib/auth/session") = require("@/lib/auth/session");
	return {
		api,
		data,
		clear,
		reset,
		removeClient,
		clearViewedPosts,
		verifySession,
		signOut,
		setSession(next: Session) {
			session = next;
		},
	};
}

test("only a confirmed session with the same data owner can reuse local data", async (t) => {
	const h = setup(t);
	h.setSession({ status: "unknown" });
	assert.equal(h.api.getUserId(), undefined);
	await h.api.prepareSession(h.api.getSession());
	assert.equal(h.data.has(StorageKey.SessionDataOwner), false);
	assert.equal(h.reset.mock.callCount(), 0);
	h.setSession({ status: "authenticated", userId: 42 });
	await h.api.prepareSession(h.api.getSession());
	assert.equal(h.reset.mock.callCount(), 1);
	assert.equal(h.data.get(StorageKey.SessionDataOwner), "42");
	h.setSession({ status: "mismatch", userId: 43 });
	assert.equal(h.api.getUserId(), undefined);
	await assert.rejects(h.api.waitForSessionCleanup());
	h.setSession({ status: "authenticated", userId: 43 });
	await h.api.prepareSession(h.api.getSession());
	await h.api.prepareSession(h.api.getSession());
	for (const fn of [h.reset, h.clearViewedPosts, h.removeClient, h.clear])
		assert.equal(fn.mock.callCount(), 2);
});

test("cancelled sign-in leaves the current session untouched", async (t) => {
	const h = setup(t);
	const old = h.api.getSessionSignal();
	await assert.rejects(h.api.signInUserSession(AbortSignal.abort()), {
		name: "AbortError",
	});
	assert.equal(h.verifySession.mock.callCount(), 0);
	assert.ok(!old.aborted);
});

test("sign-in requires a fresh native verification even for the same account", async (t) => {
	const h = setup(t);
	h.setSession({ status: "authenticated", userId: 42 });
	const old = h.api.getSessionSignal();
	await h.api.signInUserSession(new AbortController().signal);
	assert.deepEqual(h.verifySession.mock.calls[0].arguments, []);
	assert.ok(old.aborted);
	assert.equal(h.api.getUserId(), 42);
	h.verifySession.mock.mockImplementation(async () => ({ status: "unknown" }));
	await assert.rejects(
		h.api.signInUserSession(new AbortController().signal),
		/Login not confirmed/,
	);
	assert.equal(h.api.getUserId(), 42);
	assert.ok(!h.api.getSessionSignal().aborted);
	assert.equal(h.signOut.mock.callCount(), 0);
});

test("a superseded cache cleanup cannot release tasks for the old account", async (t) => {
	const h = setup(t);
	const pending = Promise.withResolvers<void>();
	h.removeClient.mock.mockImplementationOnce(() => pending.promise);
	h.setSession({ status: "authenticated", userId: 42 });
	h.api.stopSessionTasks();
	const first = h.api.prepareSession(h.api.getSession());
	h.setSession({ status: "authenticated", userId: 43 });
	pending.resolve();
	await assert.rejects(first, { name: "AbortError" });
	assert.ok(h.api.getSessionSignal().aborted);
	await h.api.prepareSession(h.api.getSession());
	assert.ok(!h.api.getSessionSignal().aborted);
});

test("failed cache removal blocks sign-in until the guest cache is prepared", async (t) => {
	const h = setup(t);
	h.setSession({ status: "authenticated", userId: 42 });
	h.removeClient.mock.mockImplementationOnce(async () => {
		throw new Error("Cache cleanup failed");
	});
	await assert.rejects(h.api.signOutUserSession(), /Cache cleanup failed/);
	await assert.rejects(h.api.signInUserSession(new AbortController().signal));
	assert.equal(h.verifySession.mock.callCount(), 0);
	await h.api.prepareSession(h.api.getSession());
	await h.api.waitForSessionCleanup();
	assert.equal(h.removeClient.mock.callCount(), 2);
});

test("sign-out waits for both cleanups and blocks work until a successful retry", async (t) => {
	const h = setup(t);
	const disk = Promise.withResolvers<void>();
	h.removeClient.mock.mockImplementation(() => disk.promise);
	h.signOut.mock.mockImplementationOnce(async () => {
		h.setSession({ status: "unknown", cleanupFailed: true });
		throw new Error("Cookie cleanup failed");
	});
	const first = h.api.signOutUserSession();
	assert.equal(h.reset.mock.callCount(), 1);
	assert.equal(h.clear.mock.callCount(), 1);
	await Promise.resolve();
	assert.ok(h.api.getSessionSignal().aborted);
	assert.equal(first, h.api.signOutUserSession());
	disk.resolve();
	await assert.rejects(first, /Cookie cleanup failed/);
	await assert.rejects(h.api.waitForSessionCleanup());
	await h.api.signOutUserSession();
	await h.api.prepareSession(h.api.getSession());
	await h.api.waitForSessionCleanup();
	assert.equal(h.signOut.mock.callCount(), 2);
});
