import IconArrowUp from "@tabler/icons-react-native/IconArrowUp";
import IconKeyboardHide from "@tabler/icons-react-native/IconKeyboardHide";
import IconMessageCircle from "@tabler/icons-react-native/IconMessageCircle";
import { LinearGradient } from "expo-linear-gradient";
import {
	memo,
	type Ref,
	useContext,
	useEffect,
	useImperativeHandle,
	useRef,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { KeyboardEvents } from "react-native-keyboard-controller";
import Animated, {
	Easing,
	interpolate,
	useAnimatedStyle,
	useDerivedValue,
	withTiming,
} from "react-native-reanimated";
import * as v from "valibot";
import { Pressable } from "@/components/ui/pressable";
import { Text } from "@/components/ui/text";
import { TextInput, type TextInputRef } from "@/components/ui/textInput";
import { useCSSColor, withColorAlpha } from "@/hooks/useCSSColor";
import { longToastOptions, toast } from "@/lib/toast";
import { WebServiceContext } from "@/state/web";
import { createPostCommentScript } from "@/state/web/scripts";

const easing = Easing.out(Easing.cubic);

const useInputBarMotion = (expanded: boolean, canSend: boolean) => {
	const progress = useDerivedValue(() =>
		withTiming(expanded ? 1 : 0, { duration: 300, easing }),
	);
	const card = useAnimatedStyle(() => ({
		width: `${interpolate(progress.value, [0, 1], [70, 100])}%` as const,
		borderRadius: interpolate(progress.value, [0, 1], [23, 22]),
		paddingBottom: 44 * progress.value,
	}));
	const field = useAnimatedStyle(() => ({
		minHeight: interpolate(progress.value, [0, 1], [56, 44]),
		paddingTop: interpolate(progress.value, [0, 1], [6, 10]),
		paddingHorizontal: interpolate(progress.value, [0, 1], [50, 14]),
	}));
	const actions = useAnimatedStyle(() => ({
		height: interpolate(progress.value, [0, 1], [56, 44]),
		paddingHorizontal: interpolate(progress.value, [0, 1], [6, 2]),
	}));
	const send = useAnimatedStyle(() => ({
		opacity: withTiming(canSend ? 1 : 0, { duration: 150, easing }),
	}));
	return { card, field, actions, send };
};

export type InputBar = {
	appendText: (text: string) => void;
};

export const InputBar = memo(
	({
		postId,
		bottomInset,
		onPost,
		ref,
	}: {
		postId: number;
		bottomInset: number;
		onPost: () => void;
		ref?: Ref<InputBar>;
	}) => {
		const { t } = useTranslation();
		const { run } = useContext(WebServiceContext);
		const [background, border, muted, primaryForeground] = useCSSColor([
			"--background",
			"--border",
			"--muted-foreground",
			"--primary-foreground",
		]);
		const inputRef = useRef<TextInputRef>(null);
		const [text, setText] = useState("");
		const [focused, setFocused] = useState(false);
		const [isLoading, setIsLoading] = useState(false);
		const expanded = focused || text.length > 0;
		const canSend = !isLoading && text.trim().length > 0;
		const motion = useInputBarMotion(expanded, canSend);

		useEffect(() => {
			const subscription = KeyboardEvents.addListener("keyboardDidHide", () => {
				inputRef.current?.blur();
			});
			return () => subscription.remove();
		}, []);

		useImperativeHandle(
			ref,
			() => ({
				appendText(value) {
					if (isLoading) return;
					setText((draft) => (draft ? `${draft} ${value}` : value));
					inputRef.current?.focus();
				},
			}),
			[isLoading],
		);

		const createComment = async () => {
			if (!canSend) return;
			setIsLoading(true);
			try {
				const message = await run(
					createPostCommentScript({
						content: text.trim(),
						mode: "new-comment",
						postId,
					}),
				);
				if (!message.success) {
					toast.error(t("post.inputBar.failed"));
					return;
				}
				setText("");
				onPost();
				toast.success(t("post.inputBar.success"));
			} catch (error) {
				const timedOut = v.is(v.object({ code: v.literal("TIMEOUT") }), error);
				toast.error(
					t(timedOut ? "post.inputBar.timeout" : "post.inputBar.failed"),
					longToastOptions,
				);
			} finally {
				setIsLoading(false);
			}
		};

		return (
			<View
				pointerEvents="box-none"
				className="items-center px-4"
				style={{ paddingBottom: bottomInset + 12 }}
			>
				{background && (
					<LinearGradient
						pointerEvents="none"
						colors={[
							withColorAlpha(background, 0),
							withColorAlpha(background, 0.85),
							background,
						]}
						locations={[0, 0.45, 1]}
						style={StyleSheet.absoluteFill}
					/>
				)}
				<Animated.View
					className="overflow-hidden border border-secondary bg-background"
					style={[
						border
							? {
									boxShadow: [
										{ offsetX: 0, offsetY: 8, blurRadius: 32, color: border },
									],
								}
							: undefined,
						motion.card,
					]}
				>
					<Pressable
						accessible={false}
						feedback={false}
						onPress={() => inputRef.current?.focus()}
					>
						<Animated.View
							style={motion.field}
							className="justify-center pb-1.5"
						>
							<View className="justify-center">
								<TextInput
									ref={inputRef}
									value={text}
									onChangeText={setText}
									onFocus={() => setFocused(true)}
									onBlur={() => setFocused(false)}
									accessibilityLabel={t("post.inputBar.write")}
									accessibilityHint={t("post.inputBar.placeholder")}
									multiline
									scrollEnabled
									readOnly={isLoading}
									className="min-h-5.5 max-h-27.5 p-0 leading-5.5"
								/>
								{/* Keep the hint from wrapping and changing the height during expansion. */}
								{!text && (
									<Text
										accessible={false}
										pointerEvents="none"
										numberOfLines={1}
										className="absolute inset-x-0 text-[15px] font-normal leading-5.5 text-muted-foreground"
										style={{ textAlign: expanded ? "left" : "center" }}
									>
										{t(
											expanded
												? "post.inputBar.placeholder"
												: "post.inputBar.write",
										)}
									</Text>
								)}
							</View>
						</Animated.View>
					</Pressable>
					<Animated.View
						style={motion.actions}
						pointerEvents={expanded ? "box-none" : "none"}
						importantForAccessibility={
							expanded ? "auto" : "no-hide-descendants"
						}
						className="absolute inset-x-0 bottom-0 flex-row items-center justify-between"
					>
						<Pressable
							feedback={false}
							accessible={expanded}
							accessibilityRole="button"
							accessibilityLabel={t(
								focused ? "post.inputBar.hideKeyboard" : "post.inputBar.write",
							)}
							disabled={isLoading}
							onPress={() =>
								focused ? inputRef.current?.blur() : inputRef.current?.focus()
							}
							className="size-11 items-center justify-center rounded-full"
						>
							{focused ? (
								<IconKeyboardHide size={20} strokeWidth={1.75} color={muted} />
							) : (
								<IconMessageCircle size={20} strokeWidth={1.75} color={muted} />
							)}
						</Pressable>
						<Pressable
							feedback={false}
							onPress={createComment}
							disabled={!canSend}
							accessibilityRole="button"
							accessibilityLabel={t("post.inputBar.send")}
							accessibilityState={{ disabled: !canSend, busy: isLoading }}
							className="size-11 items-center justify-center rounded-full"
						>
							<View className="size-9 items-center justify-center overflow-hidden rounded-full bg-secondary">
								<Animated.View
									style={motion.send}
									className="absolute inset-0 bg-primary"
								/>
								{isLoading ? (
									<ActivityIndicator size="small" color={muted} />
								) : (
									<IconArrowUp
										size={18}
										strokeWidth={2}
										color={canSend ? primaryForeground : muted}
									/>
								)}
							</View>
						</Pressable>
					</Animated.View>
				</Animated.View>
			</View>
		);
	},
);
