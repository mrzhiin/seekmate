import {
	TrueSheet as RNTrueSheet,
	type TrueSheetProps as RNTrueSheetProps,
} from "@lodev09/react-native-true-sheet";
import type { Icon as TablerIcon } from "@tabler/icons-react-native";
import { type ComponentRef, type Ref, useRef } from "react";
import { ScrollView, View } from "react-native";
import { useResolveClassNames } from "uniwind";
import { Icon } from "@/components/ui/icon";
import { Pressable } from "../pressable";
import { Text } from "../ui/text";

type TrueSheetProps = RNTrueSheetProps & {
	ref?: Ref<RNTrueSheet>;
};

export const TrueSheet = ({ children, ref, ...props }: TrueSheetProps) => {
	const backgroundStyle = useResolveClassNames("bg-card");

	return (
		<RNTrueSheet
			{...props}
			ref={ref}
			headerStyle={{
				...backgroundStyle,
				...props.headerStyle,
			}}
			style={{
				...backgroundStyle,
				...props.style,
			}}
		>
			{children}
		</RNTrueSheet>
	);
};

export type TrueSheetMenu = RNTrueSheet;

export const TrueSheetMenu = ({
	children,
	menus,
	ref,
	...rest
}: TrueSheetProps & {
	menus: {
		key: string;
		icon?: TablerIcon;
		label: string;
		checked?: boolean;
		onPress: () => void;
	}[];
}) => {
	const scrollableRef = useRef<ComponentRef<typeof ScrollView>>(null);

	return (
		<TrueSheet
			ref={ref}
			detents={["auto"]}
			{...rest}
			scrollableRef={scrollableRef}
		>
			<ScrollView
				ref={scrollableRef}
				style={{
					flexGrow: 0,
					flexShrink: 1,
				}}
				showsVerticalScrollIndicator={false}
			>
				<View className="pt-8 pb-6">
					{children}
					{menus.map((x) => {
						return (
							<Pressable
								key={x.key}
								className="flex-row items-center gap-4 py-3.5 px-6"
								onPress={x.onPress}
							>
								{x.icon && (
									<Icon
										as={x.icon}
										size={24}
										className={
											x.checked ? "text-primary" : "text-secondary-foreground"
										}
									/>
								)}
								<Text className="text-base text-secondary-foreground">
									{x.label}
								</Text>
							</Pressable>
						);
					})}
				</View>
			</ScrollView>
		</TrueSheet>
	);
};
