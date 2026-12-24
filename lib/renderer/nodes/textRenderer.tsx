import { TEXT_TYPE_TO_FORMAT, type TextFormatType } from "lexical";
import { memo, type ReactNode, useContext, useMemo } from "react";
import { Text as RNText } from "react-native";
import { twMerge } from "tailwind-merge";
import { NodeContext } from "../context";
import type { ExtractFromPredicate, isTextNode } from "../types";
import { codeFont } from "./codeRenderer";
import {
	EMOJI_TOKEN_REGEXP,
	EmojiText,
	HAS_EMOJI_TOKEN_REGEXP,
	isEmojiToken,
} from "./emojiText";

const formatClassNameMap = new Map<TextFormatType | string, string>([
	["code", "text-[15px] bg-secondary text-accent-foreground"],
	["bold", "font-bold"],
	["underline", "underline"],
	["italic", "italic"],
	[
		"highlight",
		"text-amber-950 bg-amber-100 dark:text-amber-100 dark:bg-amber-900",
	],
	["strikethrough", "line-through"],
	["subscript", "text-xs align-baseline"],
	["superscript", "text-xs align-super"],
	["lowercase", "lowercase"],
	["uppercase", "uppercase"],
	["capitalize", "capitalize"],
]);

const renderTextWithEmojiPlaceholders = (text: string, className?: string) => {
	if (!HAS_EMOJI_TOKEN_REGEXP.test(text)) return text;

	EMOJI_TOKEN_REGEXP.lastIndex = 0;

	const parts: ReactNode[] = [];
	let lastIndex = 0;
	let match = EMOJI_TOKEN_REGEXP.exec(text);

	while (match !== null) {
		const token = match[0];
		const index = match.index;
		const isValidEmojiToken = isEmojiToken(token);

		if (isValidEmojiToken && index > lastIndex) {
			parts.push(text.slice(lastIndex, index));
		}

		if (isValidEmojiToken) {
			parts.push(
				<EmojiText
					key={`${token}-${index}`}
					token={token}
					className={className}
				/>,
			);
			lastIndex = index + token.length;
		}

		match = EMOJI_TOKEN_REGEXP.exec(text);
	}

	if (lastIndex < text.length) {
		parts.push(text.slice(lastIndex));
	}

	return parts;
};

export const TextRenderer = memo(
	({ node }: { node: ExtractFromPredicate<isTextNode> }) => {
		const nodeContext = useContext(NodeContext);

		const styleClassName = useMemo(() => {
			const classNames = [nodeContext.textClassName];

			for (const [textType, format] of Object.entries(TEXT_TYPE_TO_FORMAT)) {
				if ((node.format & format) === 0) {
					continue;
				}

				classNames.push(formatClassNameMap.get(textType) ?? "");
			}

			return twMerge(classNames);
		}, [node.format, nodeContext.textClassName]);

		const isCode = (node.format & TEXT_TYPE_TO_FORMAT.code) !== 0;
		const content = useMemo(
			() =>
				isCode
					? node.text
					: renderTextWithEmojiPlaceholders(node.text, styleClassName),
			[isCode, node.text, styleClassName],
		);

		return (
			<RNText
				className={styleClassName}
				style={isCode ? codeFont : undefined}
				selectable
			>
				{content}
			</RNText>
		);
	},
);
