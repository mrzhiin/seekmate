import "../global.css";
import { ReanimatedTrueSheetProvider } from "@lodev09/react-native-true-sheet/reanimated";
import { View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { DropProvider } from "react-native-reanimated-dnd";
import {
	initialWindowMetrics,
	SafeAreaProvider,
} from "react-native-safe-area-context";
import { Sentry } from "@/lib/sentry";
import { Toaster } from "@/lib/toast";
import { RootStackComponent } from "@/stack/rootStack";
import { CategoriesProvider } from "@/state/categories";
import { LocalizationProvider } from "@/state/localization";
import { NavigationProvider } from "@/state/navigation";
import { QueryProvider } from "@/state/query";
import { SessionProvider } from "@/state/session";
import { ThemeProvider } from "@/state/theme";
import { WebServiceProvider } from "@/state/web";

export const App = Sentry.wrap(() => {
	return (
		<GestureHandlerRootView style={{ flex: 1 }}>
			<SafeAreaProvider initialMetrics={initialWindowMetrics}>
				<DropProvider>
					<KeyboardProvider>
						<ReanimatedTrueSheetProvider>
							<LocalizationProvider>
								<ThemeProvider>
									<SessionProvider>
										<QueryProvider>
											<CategoriesProvider />
											<WebServiceProvider>
												{/* TODO: Bug? */}
												<View
													style={{
														display: "none",
													}}
												/>
												<NavigationProvider>
													<RootStackComponent />
												</NavigationProvider>
												<Toaster />
											</WebServiceProvider>
										</QueryProvider>
									</SessionProvider>
								</ThemeProvider>
							</LocalizationProvider>
						</ReanimatedTrueSheetProvider>
					</KeyboardProvider>
				</DropProvider>
			</SafeAreaProvider>
		</GestureHandlerRootView>
	);
});
