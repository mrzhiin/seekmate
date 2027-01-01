import { cn } from "cnfast";
import { memo, useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { Text } from "@/components/ui/text";
import type { ExtractFromPredicate, isTabsNode } from "../types";
import { RootRenderer } from "./rootRenderer";

export const TabsRenderer = memo(
	({ node }: { node: ExtractFromPredicate<isTabsNode> }) => {
		const [activeTabIndex, setActiveTabIndex] = useState(0);

		useEffect(() => {
			setActiveTabIndex((current) => {
				if (node.tabs.length === 0) return 0;
				return Math.min(current, node.tabs.length - 1);
			});
		}, [node.tabs]);

		const activeTab = node.tabs[activeTabIndex] ?? node.tabs[0];

		if (!activeTab) {
			return null;
		}

		return (
			<View className="gap-3">
				<ScrollView
					horizontal
					showsHorizontalScrollIndicator={false}
					showsVerticalScrollIndicator={false}
				>
					<View className="flex-row gap-5">
						{node.tabs.map((tab, index) => {
							const isActive = index === activeTabIndex;
							const label = tab.title?.trim() || `Tab ${index + 1}`;
							const tabKey = `${label}-${tab.children.length}-${tab.children[0]?.type ?? "empty"}`;

							return (
								<Pressable
									key={tabKey}
									onPress={() => setActiveTabIndex(index)}
									accessibilityRole="tab"
									accessibilityState={{ selected: isActive }}
									className={cn(
										"justify-center border-b-2 px-3 py-2",
										isActive ? "border-primary" : "border-transparent",
									)}
								>
									<Text
										className={cn(
											"text-sm",
											isActive ? "text-foreground" : "text-muted-foreground",
										)}
										numberOfLines={1}
									>
										{label}
									</Text>
								</Pressable>
							);
						})}
					</View>
				</ScrollView>
				<RootRenderer nodes={activeTab.children} />
			</View>
		);
	},
);
