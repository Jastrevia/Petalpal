import { useEffect } from 'react';
import { Platform, StatusBar, useWindowDimensions } from 'react-native';

/** A phone held sideways hides its status bar, as iOS does by itself. Android keeps it: an eighth of the height on a phone
 * 360 tall, which crowded every page, and it took the taps of whatever stood under it. Upright, and on tablets, it stays.
 * (A swipe from the edge still brings it down; modals follow the app's own window.) */
export default function SidewaysStatusBar() {
  const { width, height } = useWindowDimensions();
  const hidden = Platform.OS === 'android' && width > height && height < 600;
  useEffect(() => { if (Platform.OS === 'android') StatusBar.setHidden(hidden, 'fade'); }, [hidden]);
  return null;
}
