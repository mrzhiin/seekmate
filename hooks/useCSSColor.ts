import { useCSSVariable } from "uniwind";

export type CSSColorVariable =
	| "--background"
	| "--foreground"
	| "--card"
	| "--card-foreground"
	| "--popover"
	| "--popover-foreground"
	| "--primary"
	| "--primary-foreground"
	| "--secondary"
	| "--secondary-foreground"
	| "--muted"
	| "--muted-foreground"
	| "--accent"
	| "--accent-foreground"
	| "--destructive"
	| "--destructive-foreground"
	| "--border"
	| "--input"
	| "--ring"
	| "--chart-1"
	| "--chart-2"
	| "--chart-3"
	| "--chart-4"
	| "--chart-5"
	| "--sidebar"
	| "--sidebar-foreground"
	| "--sidebar-primary"
	| "--sidebar-primary-foreground"
	| "--sidebar-accent"
	| "--sidebar-accent-foreground"
	| "--sidebar-border"
	| "--sidebar-ring"
	| "--shadow-color"
	| "--surface"
	| "--surface-foreground"
	| "--surface-secondary"
	| "--surface-secondary-foreground"
	| "--surface-tertiary"
	| "--surface-tertiary-foreground"
	| "--overlay"
	| "--overlay-foreground"
	| "--backdrop"
	| "--default"
	| "--default-foreground"
	| "--fill"
	| "--fill-hover"
	| "--field-background"
	| "--field-foreground"
	| "--field-placeholder"
	| "--field-border"
	| "--success"
	| "--success-foreground"
	| "--warning"
	| "--warning-foreground"
	| "--danger"
	| "--danger-foreground"
	| "--segment"
	| "--segment-foreground"
	| "--separator"
	| "--focus"
	| "--link"
	| (`--${string}` & {});

type ColorTuple<T extends readonly CSSColorVariable[]> = {
	[K in keyof T]: string | undefined;
};

export const asColor = (value: string | number | undefined) =>
	typeof value === "string" ? value : undefined;

export const withColorAlpha = (
	color: string | undefined,
	alpha: number,
): string => {
	if (!color) {
		return "transparent";
	}

	const clamped = Math.max(0, Math.min(1, alpha));
	const trimmed = color.trim();

	if (trimmed.startsWith("#")) {
		const raw = trimmed.slice(1);
		const hex6 =
			raw.length === 3 || raw.length === 4
				? raw
						.slice(0, 3)
						.split("")
						.map((ch) => ch + ch)
						.join("")
				: raw.length === 6 || raw.length === 8
					? raw.slice(0, 6)
					: null;

		if (hex6) {
			const alphaHex = Math.round(clamped * 255)
				.toString(16)
				.padStart(2, "0");
			return `#${hex6}${alphaHex}`;
		}
	}

	const rgbMatch = trimmed.match(
		/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i,
	);
	if (rgbMatch) {
		const [, r, g, b] = rgbMatch;
		return `rgba(${r}, ${g}, ${b}, ${clamped})`;
	}

	return trimmed;
};

export function useCSSColor(name: CSSColorVariable): string | undefined;

export function useCSSColor<const T extends readonly CSSColorVariable[]>(
	names: T,
): ColorTuple<T>;

export function useCSSColor(
	names: CSSColorVariable | readonly CSSColorVariable[],
): string | undefined | Array<string | undefined> {
	const isSingle = typeof names === "string";
	const values = useCSSVariable(isSingle ? [names] : [...names]);

	return isSingle ? asColor(values[0]) : values.map(asColor);
}
