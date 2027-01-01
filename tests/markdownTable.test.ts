import assert from "node:assert/strict";
import test from "node:test";
import { TEXT_TYPE_TO_FORMAT } from "lexical";
import { parseMarkdownSegments } from "@/lib/renderer/markdownSegments";
import {
	isLinkNode,
	isParagraphNode,
	isTableNode,
	isTabsNode,
	isTextNode,
} from "@/lib/renderer/types";
import {
	convertFromMarkdownToState,
	convertFromStateToMarkdown,
} from "@/lib/renderer/utils";

test("tables accept optional edge pipes, alignment and uneven rows", () => {
	const source = [
		"before",
		"Name | Left | Middle | Right",
		"- | :--- | :---: | ---:",
		"| A | B |",
		"C | | D | E | extra",
		"after",
	].join("\r\n");
	assert.deepEqual(parseMarkdownSegments(source), [
		{ type: "markdown", content: "before" },
		{
			type: "table",
			alignments: [null, "left", "center", "right"],
			rows: [
				["Name", "Left", "Middle", "Right"],
				["A", "B", "", ""],
				["C", "", "D", "E"],
			],
		},
		{ type: "markdown", content: "after" },
	]);
});

test("ordinary pipes, malformed delimiters and code stay in the original block", () => {
	for (const source of [
		"before\na | b\nafter",
		"a \\| b\n| --- |",
		"a | b\n| --- |\n1 | 2",
		"a | b\n--- | :\n1 | 2",
		"    | a | b |\n    | --- | --- |",
		"```md\nA | B\n---|---\n```",
		"~~~\n| A |\n| --- |\n~~~",
	]) {
		assert.deepEqual(parseMarkdownSegments(source), [
			{ type: "markdown", content: source },
		]);
	}
});

test("table cells preserve rich text, escaped pipes and empty cells on round trip", () => {
	const source = [
		"# Example",
		"",
		"| A | B | C |",
		"| :--- | :---: | ---: |",
		"| **粗体** | [link](https://example.com) | `a\\|b` |",
		"| # literal | | A\\|B |",
		String.raw`| a\\\|b | ![pic](/image.png) | |`,
		"",
		"after",
	].join("\n");
	const state = convertFromMarkdownToState(source);
	const [heading, table, after] = state.root.children;
	assert.equal(heading.type, "heading");
	assert.equal(after.type, "paragraph");
	assert.ok(isTableNode(table));
	const [bold, link, code] = table.rows[1];
	assert.ok(isParagraphNode(bold) && isTextNode(bold.children[0]));
	assert.ok(bold.children[0].format & TEXT_TYPE_TO_FORMAT.bold);
	assert.ok(isParagraphNode(link) && isLinkNode(link.children[0]));
	assert.equal(link.children[0].url, "https://example.com");
	assert.ok(isParagraphNode(code) && isTextNode(code.children[0]));
	assert.equal(code.children[0].text, "a|b");
	assert.ok(code.children[0].format & TEXT_TYPE_TO_FORMAT.code);
	assert.ok(isParagraphNode(table.rows[2][0]));
	const empty = table.rows[2][1];
	assert.ok(isParagraphNode(empty) && !empty.children.length);
	assert.deepEqual(
		convertFromMarkdownToState(convertFromStateToMarkdown(state)),
		state,
	);
});

test("large sparse grids fall back to Markdown without losing rows", () => {
	const header = Array(128).fill("A").join("|");
	const source = [
		header,
		header.replaceAll("A", "---"),
		...Array(32).fill("| B |"),
	].join("\n");
	assert.deepEqual(parseMarkdownSegments(source), [
		{ type: "markdown", content: source },
	]);
});

test("a table inside a tab does not consume the next tab", () => {
	const source =
		":::: tabs\n::: tab-item A\n| Title |\n| --- |\n| 1 |\n:::\n::: tab-item B\ntext\n:::\n::::";
	const state = convertFromMarkdownToState(source);
	const [tabs] = state.root.children;
	assert.ok(isTabsNode(tabs));
	assert.equal(tabs.tabs[0].children[0].type, "table");
	assert.equal(tabs.tabs[1].children[0].type, "paragraph");
	assert.equal(convertFromStateToMarkdown(state), source);
});
