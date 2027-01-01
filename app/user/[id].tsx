import { useRoute } from "@react-navigation/native";
import { ScreenName } from "@/stack/screenName";

export interface Params {
	id: number;
}

const Screen = () => {
	const _id = useRoute(ScreenName.User).params?.id;
};

export default Screen;
