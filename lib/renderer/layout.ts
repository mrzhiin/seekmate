import type { SerializedLexicalNode } from "lexical";
import {
	type ExtractFromPredicate,
	isLineBreakNode,
	isLinkNode,
	isTextNode,
} from "./types";

export const blockSpacing = (
	previous: string | undefined,
	current: string,
	size: "base" | "lg",
) => {
	if (!previous) return 0;
	if (previous === "heading") return size === "lg" ? 8 : 6;
	if (current === "heading") return size === "lg" ? 18 : 14;
	return size === "lg" ? 12 : 8;
};

export type TextGroup = (
	| ExtractFromPredicate<isTextNode>
	| ExtractFromPredicate<isLinkNode>
	| ExtractFromPredicate<isLineBreakNode>
)[];

export const groupConsecutiveTextNodes = (
	children: SerializedLexicalNode[],
): (SerializedLexicalNode | TextGroup)[] => {
	const result: (SerializedLexicalNode | TextGroup)[] = [];
	let textGroup: TextGroup = [];

	for (let i = 0; i < children.length; i++) {
		const child = children[i];
		// Images already occupy a separate row with paragraph spacing.
		if (
			isLineBreakNode(child) &&
			(children[i - 1]?.type === "image" || children[i + 1]?.type === "image")
		)
			continue;

		const isText =
			isTextNode(child) || isLinkNode(child) || isLineBreakNode(child);

		if (isText) {
			textGroup.push(child);
		} else {
			if (textGroup.length > 0) {
				result.push(textGroup);
				textGroup = [];
			}
			result.push(child);
		}
	}

	if (textGroup.length > 0) {
		result.push(textGroup);
	}

	return result;
};

export const codeText = (children: SerializedLexicalNode[]) =>
	children
		.map((child) => {
			if (isLineBreakNode(child)) return "\n";
			return "text" in child && typeof child.text === "string"
				? child.text
				: "";
		})
		.join("");
