import assert from "node:assert/strict";
import test from "node:test";
import { isTrustedAuthUrl } from "../lib/auth/validation";

const origins = ["https://api.example.com", "https://www.example.com"];
for (const [url, expected] of [
	["https://api.example.com/signIn.html", true],
	["https://www.example.com/space/1", true],
	["https://www.example.com:443/", true],
	["https://www.example.com.evil.test/", false],
	["https://evil.test/?next=https://www.example.com", false],
	["https://www.example.com@evil.test/", false],
	["https://attacker@www.example.com/", false],
	["https://www.example.com:8443/", false],
	["http://www.example.com/", false],
	["javascript:alert(1)", false],
	["about:blank", false],
	["not a URL", false],
] as const) {
	test(`validate auth message origin: ${url}`, () => {
		assert.equal(isTrustedAuthUrl(url, origins), expected);
	});
}
