import IconSearch from "@tabler/icons-react-native/IconSearch";
import IconX from "@tabler/icons-react-native/IconX";
import { type ComponentRef, type Ref, useRef } from "react";
import {
	type InputModeOptions,
	type TextInputChangeEvent,
	View,
} from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { TextInput } from "@/components/ui/textInput";
import { useCSSVariableString } from "@/hooks/useStyle";

export const SearchBar = (props: {
	autoFocus?: boolean;
	onFocus?: () => void;
	onSubmitEditing?: (e: string) => void;
	placeholder?: string;
	value?: string;
	onChange?: (e: TextInputChangeEvent) => void;
	onChangeText?: (e: string) => void;
	inputMode?: InputModeOptions;
	ref?: Ref<ComponentRef<typeof TextInput>>;
}) => {
	const textInputRef = useRef<ComponentRef<typeof TextInput>>(null);
	const placeholderColo = useCSSVariableString("--color-muted-foreground");

	return (
		<View className="bg-secondary rounded-3xl items-center gap-2 px-4 flex-row overflow-hidden h-12">
			<TextInput
				ref={props.ref}
				autoFocus={props.autoFocus}
				value={props.value}
				placeholder={props.placeholder}
				placeholderTextColor={placeholderColo}
				focusable={false}
				className="text-secondary-foreground flex-1 h-full py-0"
				onChangeText={props.onChangeText}
				onChange={props.onChange}
				onFocus={props.onFocus}
				onSubmitEditing={(e) => {
					const text = e.nativeEvent.text;
					props.onSubmitEditing?.(text);
				}}
				inputMode={props.inputMode}
			/>
			<Pressable
				rippleBorderless
				onPress={() => {
					if (props.value) {
						textInputRef.current?.clear();
						textInputRef.current?.blur();
						props.onSubmitEditing?.("");
					}
				}}
				className="size-6 items-center justify-center"
			>
				{props.value ? <IconX size={20} /> : <IconSearch size={20} />}
			</Pressable>
		</View>
	);
};
