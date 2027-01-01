import { useNavigation } from "@react-navigation/native";
import {
	createContext,
	type ReactNode,
	type RefObject,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import type { LayoutChangeEvent } from "react-native";
import {
	Easing,
	type SharedValue,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { PostListRef } from "@/components/post/postList";
import { ScreenName } from "@/stack/screenName";

const DEFAULT_HEADER_CONTENT_HEIGHT = 100;
const SCROLL_TOP_THRESHOLD = 4;

type HomeHeaderContextValue = {
	headerHeight: number;
	headerHeightSV: SharedValue<number>;
	headerTranslateY: SharedValue<number>;
	scrollProgress: SharedValue<number>;
	isProgrammaticScrolling: SharedValue<boolean>;
	showHeader: () => void;
	handleHeaderLayout: (event: LayoutChangeEvent) => void;
	handleHomeTabRepeatPress: () => void;
	registerActiveList: (listRef: RefObject<PostListRef | null>) => void;
	unregisterActiveList: (listRef: RefObject<PostListRef | null>) => void;
};

const HomeHeaderContext = createContext<HomeHeaderContextValue | null>(null);

export const useHomeHeader = () => {
	const context = useContext(HomeHeaderContext);
	if (!context) {
		throw new Error("useHomeHeader must be used within HomeHeaderProvider");
	}
	return context;
};

export const HomeHeaderProvider = ({ children }: { children: ReactNode }) => {
	const navigation = useNavigation(ScreenName.Home);
	const insets = useSafeAreaInsets();
	const activeListRef = useRef<RefObject<PostListRef | null> | null>(null);
	const initialHeaderHeight = Math.round(
		insets.top + DEFAULT_HEADER_CONTENT_HEIGHT,
	);
	const [headerHeight, setHeaderHeight] = useState(initialHeaderHeight);
	const headerHeightSV = useSharedValue(initialHeaderHeight);
	const headerTranslateY = useSharedValue(0);
	const scrollProgress = useSharedValue(0);
	const isProgrammaticScrolling = useSharedValue(false);

	const showHeader = useCallback(() => {
		headerTranslateY.value = withTiming(0, {
			duration: 240,
			easing: Easing.out(Easing.cubic),
		});
	}, [headerTranslateY]);

	const registerActiveList = useCallback(
		(listRef: RefObject<PostListRef | null>) => {
			activeListRef.current = listRef;
		},
		[],
	);

	const unregisterActiveList = useCallback(
		(listRef: RefObject<PostListRef | null>) => {
			if (activeListRef.current === listRef) {
				activeListRef.current = null;
			}
		},
		[],
	);

	const handleHomeTabRepeatPress = useCallback(() => {
		const activeList = activeListRef.current?.current;

		if (!activeList) {
			showHeader();
			return;
		}

		if (activeList.getScrollOffset() > SCROLL_TOP_THRESHOLD) {
			isProgrammaticScrolling.value = true;
			showHeader();
			activeList.scrollToTop();
		} else {
			isProgrammaticScrolling.value = false;
			showHeader();
			activeList.refresh();
		}
	}, [isProgrammaticScrolling, showHeader]);

	useEffect(() => {
		return navigation.addListener("tabPress", () => {
			if (navigation.isFocused()) {
				handleHomeTabRepeatPress();
			}
		});
	}, [handleHomeTabRepeatPress, navigation]);

	const handleHeaderLayout = useCallback(
		(event: LayoutChangeEvent) => {
			const measuredHeight = Math.round(event.nativeEvent.layout.height);
			if (measuredHeight > 0 && measuredHeight !== headerHeight) {
				setHeaderHeight(measuredHeight);
				headerHeightSV.value = measuredHeight;
			}
		},
		[headerHeight, headerHeightSV],
	);

	const homeHeaderContextValue = useMemo<HomeHeaderContextValue>(
		() => ({
			headerHeight,
			headerHeightSV,
			headerTranslateY,
			scrollProgress,
			isProgrammaticScrolling,
			showHeader,
			handleHeaderLayout,
			handleHomeTabRepeatPress,
			registerActiveList,
			unregisterActiveList,
		}),
		[
			headerHeight,
			headerHeightSV,
			headerTranslateY,
			scrollProgress,
			isProgrammaticScrolling,
			showHeader,
			handleHeaderLayout,
			handleHomeTabRepeatPress,
			registerActiveList,
			unregisterActiveList,
		],
	);

	return (
		<HomeHeaderContext.Provider value={homeHeaderContextValue}>
			{children}
		</HomeHeaderContext.Provider>
	);
};
