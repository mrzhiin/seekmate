import { CodeHighlightNode, CodeNode } from "@lexical/code";
import { LinkNode } from "@lexical/link";
import { ListItemNode, ListNode } from "@lexical/list";
import {
	$convertFromMarkdownString,
	$convertToMarkdownString,
	TEXT_FORMAT_TRANSFORMERS,
	TEXT_MATCH_TRANSFORMERS,
	TRANSFORMERS,
} from "@lexical/markdown";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import {
	createEditor,
	LineBreakNode,
	type SerializedEditorState,
	type SerializedLexicalNode,
	TextNode,
} from "lexical";
import { IMAGE, parseMarkdownSegments } from "@/lib/renderer/markdown";
import { ImageNode } from "@/lib/renderer/nodes/imageNode";
import {
	isTableNode,
	isTabsNode,
	type SerializedTableNode,
	type SerializedTabsNode,
} from "@/lib/renderer/types";
import { formatMarkdownTable } from "./markdownTable";

const CUSTOM_TRANSFORMERS = [IMAGE, ...TRANSFORMERS];
const INLINE_TRANSFORMERS = [
	IMAGE,
	...TEXT_FORMAT_TRANSFORMERS,
	...TEXT_MATCH_TRANSFORMERS,
];

const createMarkdownEditor = () => {
	return createEditor({
		nodes: [
			HeadingNode,
			LineBreakNode,
			QuoteNode,
			TextNode,
			LinkNode,
			ListNode,
			ListItemNode,
			CodeNode,
			CodeHighlightNode,
			ImageNode,
		],
	});
};

const convertStandardMarkdownToState = (
	markdown: string,
	inlineOnly = false,
): SerializedEditorState => {
	const editor = createMarkdownEditor();

	editor.update(
		() => {
			$convertFromMarkdownString(
				markdown,
				inlineOnly ? INLINE_TRANSFORMERS : CUSTOM_TRANSFORMERS,
				undefined,
				inlineOnly,
			);
		},
		{ discrete: true },
	);

	return editor.getEditorState().toJSON();
};

const convertStandardChildrenToMarkdown = (
	children: SerializedLexicalNode[],
	state: SerializedEditorState,
	inlineOnly = false,
) => {
	const editor = createMarkdownEditor();
	const temporaryState = editor.parseEditorState({
		...state,
		root: { ...state.root, children },
	});
	editor.setEditorState(temporaryState);
	return editor
		.getEditorState()
		.read(() =>
			$convertToMarkdownString(
				inlineOnly ? INLINE_TRANSFORMERS : CUSTOM_TRANSFORMERS,
				undefined,
				inlineOnly,
			),
		);
};

const convertChildrenToMarkdown = (
	children: SerializedLexicalNode[],
	state: SerializedEditorState,
): string => {
	const segments: string[] = [];
	let standardChildren: SerializedLexicalNode[] = [];

	const flushStandardChildren = () => {
		if (standardChildren.length === 0) return;

		segments.push(convertStandardChildrenToMarkdown(standardChildren, state));
		standardChildren = [];
	};

	for (const child of children) {
		if (isTableNode(child)) {
			flushStandardChildren();
			const cells = convertStandardChildrenToMarkdown(
				child.rows.flat(),
				state,
				true,
			).split("\n");
			const width = child.alignments.length;
			segments.push(
				formatMarkdownTable({
					...child,
					rows: child.rows.map((_, i) =>
						cells.slice(i * width, (i + 1) * width),
					),
				}),
			);
			continue;
		}
		if (!isTabsNode(child)) {
			standardChildren.push(child);
			continue;
		}

		flushStandardChildren();
		const tabs = child.tabs
			.map((tab) => {
				const content = convertChildrenToMarkdown(tab.children, state);
				return `::: tab-item ${tab.title}\n${content}\n:::`;
			})
			.join("\n");
		segments.push(`:::: tabs\n${tabs}\n::::`);
	}

	flushStandardChildren();
	return segments.join("\n\n");
};

export const convertFromMarkdownToState = (
	markdown: string,
): SerializedEditorState => {
	const segments = parseMarkdownSegments(markdown);
	const state = convertStandardMarkdownToState("");
	const children: SerializedLexicalNode[] = [];

	for (const segment of segments) {
		if (segment.type === "markdown") {
			if (!segment.content) continue;

			children.push(
				...convertStandardMarkdownToState(segment.content).root.children,
			);
			continue;
		}

		if (segment.type === "table") {
			// One inline-only Lexical pass per table, preserving one paragraph per cell.
			const cells = convertStandardMarkdownToState(
				segment.rows.flat().join("\n"),
				true,
			).root.children;
			const width = segment.alignments.length;
			const table: SerializedTableNode = {
				...segment,
				version: 1,
				rows: segment.rows.map((_, i) =>
					cells.slice(i * width, (i + 1) * width),
				),
			};
			children.push(table);
			continue;
		}

		const tabsNode: SerializedTabsNode = {
			type: "tabs",
			version: 1,
			tabs: segment.tabs.map((tab) => ({
				title: tab.title,
				children: convertFromMarkdownToState(tab.content).root.children,
			})),
		};

		children.push(tabsNode);
	}

	state.root.children = children;

	return state;
};

export const convertFromStateToMarkdown = (
	state: SerializedEditorState,
): string => convertChildrenToMarkdown(state.root.children, state);
