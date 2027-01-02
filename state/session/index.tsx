import {
	type PropsWithChildren,
	useEffect,
	useLayoutEffect,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Spinner } from "@/components/spinner";
import { Pressable } from "@/components/ui/pressable";
import { Text } from "@/components/ui/text";
import { useSession } from "@/hooks/useSession";
import {
	onSessionChange,
	prepareSession,
	type Session,
	signOutUserSession,
	stopSessionTasks,
	verifySession,
} from "@/lib/auth/session";

export function SessionProvider({ children }: PropsWithChildren) {
	const session = useSession();
	const key =
		session.status === "authenticated" ? session.userId : session.status;

	useLayoutEffect(() => onSessionChange(stopSessionTasks), []);

	return (
		<SessionGate key={key} session={session}>
			{children}
		</SessionGate>
	);
}

function SessionGate({
	session,
	children,
}: PropsWithChildren<{ session: Session }>) {
	const { t } = useTranslation();
	const mismatch = session.status === "mismatch";
	const failedCleanup = session.status === "unknown" && session.cleanupFailed;
	const [phase, setPhase] = useState<"start" | "logout" | "ready" | "retry">(
		mismatch || failedCleanup ? "retry" : "start",
	);

	useEffect(() => {
		if (phase === "ready" || phase === "retry") return;

		let active = true;

		async function start() {
			if (phase === "logout") {
				await signOutUserSession();
			} else if (session.status === "unknown" || mismatch) {
				await verifySession();
			} else {
				await prepareSession(session);
				if (active) setPhase("ready");
				return;
			}

			if (active) setPhase("retry");
		}

		start().catch(() => {
			if (active) setPhase("retry");
		});

		return () => {
			active = false;
		};
	}, [phase, session, mismatch]);

	if (phase === "ready") return children;

	return (
		<View className="flex-1 items-center justify-center gap-4 bg-background px-6">
			{phase !== "retry" ? (
				<Spinner />
			) : (
				<>
					<Text className="text-center">
						{mismatch
							? t("auth.mismatch", { id: session.userId })
							: failedCleanup
								? t("settings.user.logoutFailed")
								: t("auth.sessionFailed")}
					</Text>
					<Pressable
						accessibilityRole="button"
						className="rounded-full bg-muted px-5 py-3"
						onPress={() => setPhase(failedCleanup ? "logout" : "start")}
					>
						<Text>{mismatch ? t("common.confirm") : t("common.retry")}</Text>
					</Pressable>
					{mismatch && (
						<Pressable
							accessibilityRole="button"
							className="px-5 py-3"
							onPress={() => setPhase("logout")}
						>
							<Text>{t("settings.user.logout")}</Text>
						</Pressable>
					)}
				</>
			)}
		</View>
	);
}
