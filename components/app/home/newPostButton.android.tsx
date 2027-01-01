import {
	FloatingActionButton,
	Host,
	RNHostView,
} from "@expo/ui/jetpack-compose";
import { clip, Shapes } from "@expo/ui/jetpack-compose/modifiers";
import { useNavigation } from "@react-navigation/native";
import IconFilePlus from "@tabler/icons-react-native/IconFilePlus";
import { useResolveClassNames } from "uniwind";
import { useStore } from "zustand";
import { useCSSVariableString } from "@/hooks/useStyle";
import { ScreenName } from "@/stack/screenName";
import { userStore } from "@/store/userStore";

export const NewPostButton = () => {
	const navigation = useNavigation(ScreenName.Home);
	const fabHostStyle = useResolveClassNames("absolute bottom-6 right-6");
	const primaryColor = useCSSVariableString("--color-primary");
	const primaryForegroundColor = useCSSVariableString(
		"--color-primary-foreground",
	);
	const userId = useStore(userStore, (s) => s.id);

	if (!userId) {
		return null;
	}

	return (
		<Host matchContents pointerEvents="box-only" style={fabHostStyle}>
			<FloatingActionButton
				containerColor={primaryColor}
				modifiers={[clip(Shapes.Circle)]}
				onClick={() => {
					navigation.navigate(ScreenName.PostNew);
				}}
			>
				<FloatingActionButton.Icon>
					<RNHostView matchContents>
						<IconFilePlus
							size={24}
							color={primaryForegroundColor}
							strokeWidth={1.7}
						/>
					</RNHostView>
				</FloatingActionButton.Icon>
			</FloatingActionButton>
		</Host>
	);
};
