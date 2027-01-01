import type { MaterialColors, RgbaHex } from "@expo/ui/jetpack-compose";
import { createContext, useContext } from "react";
import type { ColorValue } from "react-native";

export interface ExpoUITheme {
	colorScheme: "light" | "dark";
	seedColor?: ColorValue;
	colorOverrides?: Partial<MaterialColors>;
}

export const ExpoUIThemeContext = createContext<ExpoUITheme>({
	colorScheme: "light",
});

export const useExpoUITheme = () => useContext(ExpoUIThemeContext);

export const asRgbaHex = (color: string | undefined): RgbaHex | undefined =>
	color?.startsWith("#") ? (color as RgbaHex) : undefined;
