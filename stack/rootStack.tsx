import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { type RootScreenName, ScreenOrder, Screens } from "./screen";
import { ScreenName } from "./screenName";
import type { ScreenParams } from "./screenParams";

const RootStack = createNativeStackNavigator<ScreenParams>();

const renderScreen = <Name extends RootScreenName>(name: Name) => (
	<RootStack.Screen
		key={name}
		name={name}
		component={Screens[name].component}
		options={{
			title: Screens[name].title,
			headerShown: name !== ScreenName.Tabs,
		}}
	/>
);

export const RootStackComponent = () => {
	return (
		<RootStack.Navigator
			initialRouteName={ScreenName.Tabs}
			screenOptions={{
				headerShadowVisible: false,
			}}
		>
			{ScreenOrder.map(renderScreen)}
		</RootStack.Navigator>
	);
};

type RootStackType = typeof RootStack;

declare module "@react-navigation/native" {
	interface RootNavigator extends RootStackType {}
}
