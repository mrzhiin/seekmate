import IconBan from "@tabler/icons-react-native/IconBan";
import IconExternalLink from "@tabler/icons-react-native/IconExternalLink";
import { Image } from "expo-image";
import * as Linking from "expo-linking";
import {
	memo,
	type Ref,
	useCallback,
	useContext,
	useMemo,
	useRef,
} from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useStore } from "zustand";
import { Text } from "@/components/ui/text";
import { useRashUserQuery } from "@/hooks/services/useUserQuery";
import { config } from "@/lib/config";
import { toast } from "@/lib/toast";
import { WebServiceContext } from "@/state/web";
import { createBanScript } from "@/state/web/scripts";
import { userStore } from "@/store/userStore";
import { UserItem } from "../post/userItem";
import { Pressable } from "../pressable";
import { TrueSheetMenu } from "../trueSheet";

export const AvatarMenu = ({
	uid,
	ref,
}: {
	uid?: number;
	ref?: Ref<TrueSheetMenu>;
}) => {
	const user = useRashUserQuery(uid || 0, Boolean(uid));
	const { t } = useTranslation();
	const webServiceContext = useContext(WebServiceContext);
	const isBlockingRef = useRef(false);
	const userId = useStore(userStore, (s) => s.id);

	return (
		<TrueSheetMenu
			ref={ref}
			menus={[
				userId && userId !== uid
					? {
							key: "ban",
							icon: IconBan,
							label: t("avatar.menu.blockUser"),
							onPress: async () => {
								if (user.data?.name && !isBlockingRef.current) {
									isBlockingRef.current = true;
									webServiceContext
										.run(
											createBanScript({
												block_member_name: user.data.name,
											}),
										)
										?.then((res) => {
											if (res?.success) {
												toast.success(t("avatar.block.success"));
											} else {
												toast.error(t("avatar.block.failed"));
											}
										})
										.catch((_) => {
											toast.error(t("avatar.block.failed"));
										})
										.finally(() => {
											isBlockingRef.current = false;
										});
								} else {
									toast.error(t("avatar.block.failed"));
								}
							},
						}
					: null,
				{
					key: "open",
					icon: IconExternalLink,
					label: t("post.menu.openInBrowser"),
					onPress: async () => {
						if (!uid) {
							return;
						}

						const url = new URL(`space/${uid}`, config.siteUrl);
						Linking.openURL(url.toString());
					},
				},
			].filter((x) => x !== null)}
		>
			{uid ? <UserItem uid={uid} enableMenu={false} /> : null}
		</TrueSheetMenu>
	);
};

const AVATAR_PRESSABLE_STYLE = { flex: 1, padding: 1 } as const;
const RANK_BADGE_STYLE = {
	position: "absolute",
	bottom: 0,
	right: 0,
	height: 12,
	aspectRatio: 1,
} as const;
const RANK_TEXT_STYLE = {
	fontSize: 8,
	lineHeight: 8,
} as const;

export const Avatar = memo(
	({
		uid,
		size = 32,
		showRank = false,
		enableMenu = true,
		onPress,
	}: {
		uid?: number;
		size?: number;
		showRank?: boolean;
		enableMenu?: boolean;
		onPress?: () => void;
	}) => {
		const avatarHref = useMemo(() => {
			return uid
				? new URL(`avatar/${uid}.png`, config.apiBaseUrl).toString()
				: null;
		}, [uid]);
		const containerStyle = useMemo(
			() => ({ width: size, height: size }),
			[size],
		);
		const imageStyle = useMemo(() => ({ flex: 1, borderRadius: size }), [size]);
		const trueSheetMenuRef = useRef<TrueSheetMenu>(null);
		const user = useRashUserQuery(uid || 0, Boolean(uid && showRank));

		const handlePress = useCallback(() => {
			onPress?.();

			if (enableMenu && !onPress) {
				trueSheetMenuRef.current?.present();
			}
		}, [enableMenu, onPress]);

		if (!avatarHref) {
			return null;
		}

		return (
			<>
				<View style={containerStyle}>
					<View className="flex-1 rounded-full overflow-hidden">
						<Pressable
							className="bg-muted rounded-full"
							style={AVATAR_PRESSABLE_STYLE}
							onPress={handlePress}
						>
							<Image
								source={avatarHref}
								recyclingKey={String(uid)}
								cachePolicy="memory-disk"
								transition={0}
								style={imageStyle}
							/>
						</Pressable>
					</View>
					{typeof user.data?.rank === "number" && showRank && (
						<View
							pointerEvents="none"
							style={RANK_BADGE_STYLE}
							className="bg-primary-foreground rounded-full justify-center items-center border border-border"
						>
							<Text
								className="text-primary font-semibold"
								style={RANK_TEXT_STYLE}
							>
								{user.data.rank}
							</Text>
						</View>
					)}
				</View>
				{enableMenu && <AvatarMenu ref={trueSheetMenuRef} uid={uid} />}
			</>
		);
	},
);
