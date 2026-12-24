import { Platform } from 'react-native';

// What a KeyboardAvoidingView does here. Android's window reaches behind the keyboard too (edge to edge), so without
// this the field being typed in stayed underneath it; a browser moves the page by itself.
export const KEYBOARD_BEHAVIOR = Platform.OS === 'web' ? undefined : 'padding' as const;
