import assert from "node:assert/strict";
import test from "node:test";
import type { Session } from "../src";
import type { NativeSession } from "../src/SeekMate.nitro";

test("session reads and notifications share a stable, immutable snapshot", async (t) => {
	let state: NativeSession = {
		generation: 0,
		status: "unknown",
		cleanupFailed: false,
	};
	const verify = t.mock.fn(async () => ({ ...state }));
	t.mock.module("react-native-nitro-modules", {
		exports: {
			NitroModules: {
				createHybridObject: () => ({
					session: () => ({ ...state }),
					verifySession: verify,
				}),
			},
		},
	});
	const { getSession, onSessionChange, verifySession } = await import("../src");
	const initial = getSession();
	assert.deepEqual(initial, { status: "unknown" });
	assert.equal(getSession(), initial);
	assert.ok(Object.isFrozen(initial));
	assert.equal(verify.mock.callCount(), 0);

	const events: Session[] = [];
	const unsubscribe = onSessionChange((session) => events.push(session));
	state = { ...state, status: "authenticated", userId: 42 };
	const pending = verifySession();
	const early = getSession();
	assert.notEqual(early, initial);
	assert.equal(events.length, 0);
	await pending;
	assert.equal(events[0], early);
	assert.equal(getSession(), early);

	state.generation++;
	await verifySession();
	assert.equal(getSession(), early);
	assert.equal(events.length, 1);
	state.userId = 43;
	await verifySession();
	assert.notEqual(getSession(), early);
	assert.equal(events[1], getSession());

	unsubscribe();
	state = { generation: 2, status: "unknown", cleanupFailed: false };
	const unknown = getSession();
	state.cleanupFailed = true;
	await verifySession();
	assert.notEqual(getSession(), unknown);
	assert.deepEqual(getSession(), { status: "unknown", cleanupFailed: true });
	assert.equal(events.length, 2);
});
