import type { ComponentRef, Ref } from "react";
import type {
	Pressable as RNPressable,
	PressableProps as RNPressableProps,
} from "react-native";

export type PressableRef = ComponentRef<typeof RNPressable>;

export interface PressableProps extends RNPressableProps {
	ref?: Ref<PressableRef>;
	/**
	 * 是否启用平台默认按压反馈：
	 * - Android：Material Ripple（颜色自动取自全局 `--fill-hover`）
	 * - iOS：按压态透明度反馈（opacity: 0.65）
	 * @default true
	 */
	feedback?: boolean;
	/**
	 * Android Ripple 是否无边界扩散（常用于图标按钮）
	 * @default false
	 */
	rippleBorderless?: boolean;
	/**
	 * Android Ripple 扩散半径
	 */
	rippleRadius?: number;
}
