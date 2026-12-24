import assert from "node:assert/strict";
import test from "node:test";
import {
	blockSpacing,
	codeText,
	groupConsecutiveTextNodes,
} from "@/lib/renderer/layout";
import { isCodeNode, isParagraphNode } from "@/lib/renderer/types";
import { convertFromMarkdownToState } from "@/lib/renderer/utils";

test("forum posts and replies keep headings closer to the text that follows", () => {
	const blocks = ["heading", "paragraph", "paragraph", "heading", "paragraph"];
	const gaps = (size: "base" | "lg") =>
		blocks.map((type, index) => blockSpacing(blocks[index - 1], type, size));
	assert.deepEqual(gaps("lg"), [0, 8, 12, 18, 8]);
	assert.deepEqual(gaps("base"), [0, 6, 8, 14, 6]);
});

test("images get their own rows without extra blank lines or lost text breaks", () => {
	const [paragraph] = convertFromMarkdownToState(
		"第一行\n第二行\n![图一](/a.png)\n![图二](/b.png)\n图注",
	).root.children;
	assert.ok(isParagraphNode(paragraph));
	const rows = groupConsecutiveTextNodes(paragraph.children);
	assert.deepEqual(
		rows.map((row) =>
			Array.isArray(row) ? row.map((node) => node.type) : row.type,
		),
		[["text", "linebreak", "text"], "image", "image", ["text"]],
	);
});

test("code keeps indentation, newlines and literal emoji tokens", () => {
	const source = "function example() {\n\treturn ':smile1:';\n}";
	const [block] = convertFromMarkdownToState(`\`\`\`js\n${source}\n\`\`\``).root
		.children;
	assert.ok(isCodeNode(block));
	assert.equal(codeText(block.children), source);
});
