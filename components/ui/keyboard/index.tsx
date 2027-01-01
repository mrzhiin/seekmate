import {
	KeyboardAvoidingView as NativeKeyboardAvoidingView,
	KeyboardAwareScrollView as NativeKeyboardAwareScrollView,
	KeyboardChatScrollView as NativeKeyboardChatScrollView,
	KeyboardStickyView as NativeKeyboardStickyView,
} from "react-native-keyboard-controller";
import { withUniwind } from "uniwind";

export const KeyboardAvoidingView = withUniwind(NativeKeyboardAvoidingView);
export const KeyboardAwareScrollView = withUniwind(
	NativeKeyboardAwareScrollView,
);
export const KeyboardChatScrollView = withUniwind(NativeKeyboardChatScrollView);
export const KeyboardStickyView = withUniwind(NativeKeyboardStickyView);
