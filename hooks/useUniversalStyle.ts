import type {
	UniversalDimension,
	UniversalFontWeight,
	UniversalStyle,
	UniversalTextStyle,
} from "@expo/ui";
import { useMemo } from "react";
import type { ColorValue } from "react-native";
import { useResolveClassNames } from "uniwind";

const VALID_FONT_WEIGHTS = new Set<UniversalFontWeight>([
	"normal",
	"bold",
	"100",
	"200",
	"300",
	"400",
	"500",
	"600",
	"700",
	"800",
	"900",
]);

const isDimension = (value: unknown): value is UniversalDimension =>
	typeof value === "number" ||
	(typeof value === "string" && /^(?:\d+(?:\.\d+)?|\.\d+)%$/.test(value));

const isNumber = (value: unknown): value is number =>
	typeof value === "number" && Number.isFinite(value);

const isColor = (value: unknown): value is ColorValue =>
	typeof value === "string" || typeof value === "number";

const toFontWeight = (value: unknown): UniversalFontWeight | undefined => {
	if (value == null) {
		return undefined;
	}
	const str = String(value) as UniversalFontWeight;
	return VALID_FONT_WEIGHTS.has(str) ? str : undefined;
};

const toTextAlign = (
	value: unknown,
): UniversalTextStyle["textAlign"] | undefined => {
	if (value === "left" || value === "right" || value === "center") {
		return value;
	}
	return undefined;
};

type Mutable<T> = {
	-readonly [K in keyof T]: T[K];
};

export const useUniversalStyle = (
	className?: string,
	style?: UniversalStyle,
	textStyle?: UniversalTextStyle,
): {
	style: UniversalStyle | undefined;
	textStyle: UniversalTextStyle | undefined;
} => {
	const resolved = useResolveClassNames(className ?? "") as Record<
		string,
		unknown
	>;

	return useMemo(() => {
		const boxStyle: Mutable<UniversalStyle> = {};
		if (isDimension(resolved.width)) boxStyle.width = resolved.width;
		if (isDimension(resolved.height)) boxStyle.height = resolved.height;
		if (isNumber(resolved.padding)) boxStyle.padding = resolved.padding;
		if (isNumber(resolved.paddingHorizontal))
			boxStyle.paddingHorizontal = resolved.paddingHorizontal;
		if (isNumber(resolved.paddingVertical))
			boxStyle.paddingVertical = resolved.paddingVertical;
		if (isNumber(resolved.paddingTop))
			boxStyle.paddingTop = resolved.paddingTop;
		if (isNumber(resolved.paddingBottom))
			boxStyle.paddingBottom = resolved.paddingBottom;
		if (isNumber(resolved.paddingLeft)) {
			boxStyle.paddingLeft = resolved.paddingLeft;
		} else if (isNumber(resolved.paddingStart)) {
			boxStyle.paddingLeft = resolved.paddingStart;
		}
		if (isNumber(resolved.paddingRight)) {
			boxStyle.paddingRight = resolved.paddingRight;
		} else if (isNumber(resolved.paddingEnd)) {
			boxStyle.paddingRight = resolved.paddingEnd;
		}
		if (isColor(resolved.backgroundColor))
			boxStyle.backgroundColor = resolved.backgroundColor;
		if (isNumber(resolved.borderRadius))
			boxStyle.borderRadius = resolved.borderRadius;
		if (isNumber(resolved.borderWidth))
			boxStyle.borderWidth = resolved.borderWidth;
		if (isColor(resolved.borderColor))
			boxStyle.borderColor = resolved.borderColor;
		if (isNumber(resolved.opacity)) boxStyle.opacity = resolved.opacity;

		const mergedBoxStyle: UniversalStyle = style
			? { ...boxStyle, ...style }
			: boxStyle;

		const resolvedTextStyle: UniversalTextStyle = {};
		if (isNumber(resolved.fontSize))
			resolvedTextStyle.fontSize = resolved.fontSize;
		const fontWeight = toFontWeight(resolved.fontWeight);
		if (fontWeight) resolvedTextStyle.fontWeight = fontWeight;
		if (typeof resolved.fontFamily === "string")
			resolvedTextStyle.fontFamily = resolved.fontFamily;
		if (isColor(resolved.color)) resolvedTextStyle.color = resolved.color;
		if (isNumber(resolved.lineHeight))
			resolvedTextStyle.lineHeight = resolved.lineHeight;
		if (isNumber(resolved.letterSpacing))
			resolvedTextStyle.letterSpacing = resolved.letterSpacing;
		const textAlign = toTextAlign(resolved.textAlign);
		if (textAlign) resolvedTextStyle.textAlign = textAlign;

		const mergedTextStyle: UniversalTextStyle = textStyle
			? { ...resolvedTextStyle, ...textStyle }
			: resolvedTextStyle;

		return {
			style:
				Object.keys(mergedBoxStyle).length > 0 ? mergedBoxStyle : undefined,
			textStyle:
				Object.keys(mergedTextStyle).length > 0 ? mergedTextStyle : undefined,
		};
	}, [resolved, style, textStyle]);
};
