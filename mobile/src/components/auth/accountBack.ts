import { useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';

export type AccountPage = 'signIn' | 'register' | 'welcome' | 'forgotPassword' | 'forgotName';
// Where Android's back key leads from an account page: the same place as the page's own way back.
// Without this it left the app from every one of them.
export function accountBackTarget(page: AccountPage): AccountPage | 'garden' {
  if (page === 'welcome') return 'register';
  return page === 'signIn' ? 'garden' : 'signIn';
}
// `handler` is null while there is nothing to go back to (the key then does what Android does by default).
export function useAndroidBack(handler: (() => void) | null) {
  const latest = useRef(handler);
  useEffect(() => { latest.current = handler; });
  const listening = handler !== null;
  useEffect(() => {
    if (Platform.OS !== 'android' || !listening) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { latest.current?.(); return true; });
    return () => subscription.remove();
  }, [listening]);
}
